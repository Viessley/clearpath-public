"""
Apply v3 updates: rewrite 4 existing cases + insert 5 new cases.
Then re-embed only the affected case_ids.
"""
import os
import re
import json
import time
import psycopg2
import requests

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)
VOYAGE_KEY = os.environ["VOYAGE_API_KEY"]
VOYAGE_URL = "https://api.voyageai.com/v1/embeddings"

V3 = "knowledge_base_content/cases_v3_updates.md"

# Topic mapping for new cases
NEW_TOPIC_MAP = {
    151: ("car_purchase_basics", "rag_basic"),  # actually licence_exchange domain but use new
    152: ("licence_basics", "rag_basic"),
    153: ("licence_exchange", "rag_edge_case"),
    154: ("licence_basics", "rag_basic"),
    155: ("immigration_status_driving", "rag_edge_case"),
}
# Override case #151 to its actual domain
NEW_TOPIC_MAP[151] = ("licence_exchange", "rag_basic")


def parse_v3(path):
    """Extract case_id → (title, official, reality, recs, sources_list, raw_body)."""
    with open(path, encoding="utf-8") as f:
        text = f.read()

    # Find case headings: "## Case #N (REVISED) — Title"  or  "## Case #N — Title"
    pattern = re.compile(
        r"^##\s*Case\s*#(\d+)\s*(?:\([^)]*\))?\s*[—\-:]?\s*(.*)$",
        re.MULTILINE,
    )
    matches = list(pattern.finditer(text))
    print(f"Found {len(matches)} case headings in v3")

    cases = {}
    for i, m in enumerate(matches):
        cid = int(m.group(1))
        title = m.group(2).strip()
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[start:end].strip()

        official = re_extract(body, "官方规则")
        reality = re_extract(body, "实际情况")
        recs = re_extract(body, "ClearPath建议")
        urls = re.findall(r"https?://[^\s)>\],]+", body)
        urls = [u.rstrip(".,);:") for u in urls]
        # dedupe
        seen, dedup = set(), []
        for u in urls:
            if u not in seen:
                seen.add(u)
                dedup.append(u)

        cases[cid] = dict(
            case_id=cid,
            title=title[:200],
            content=body,
            official=official,
            reality=reality,
            recs=recs,
            urls=dedup,
        )
    return cases


def re_extract(body, marker):
    pat = re.compile(
        rf"【{re.escape(marker)}】[^\n]*\n(.*?)(?=\n##|\n【|\n---|\Z)",
        re.DOTALL,
    )
    m = pat.search(body)
    return m.group(1).strip() if m else ""


def build_summary(title, official, reality):
    base = official or reality or ""
    base = re.sub(r"^#+\s.*$", "", base, flags=re.MULTILINE).strip()
    para = base.split("\n\n")[0]
    para = re.sub(r"\s+", " ", para).strip()
    if len(para) > 350:
        para = para[:350] + "..."
    return f"{title}. {para}"


def embed_batch(texts):
    r = requests.post(
        VOYAGE_URL,
        headers={"Content-Type": "application/json",
                 "Authorization": f"Bearer {VOYAGE_KEY}"},
        data=json.dumps({"model": "voyage-3", "input": texts, "input_type": "document"}),
        timeout=60,
    )
    if r.status_code == 429:
        print("  rate-limited, sleeping 60s and retrying...")
        time.sleep(60)
        return embed_batch(texts)
    r.raise_for_status()
    return [item["embedding"] for item in r.json()["data"]]


def vec_to_str(v):
    return "[" + ",".join(str(x) for x in v) + "]"


def main():
    cases = parse_v3(V3)
    print(f"Parsed {len(cases)} cases from v3:")
    for cid in sorted(cases):
        c = cases[cid]
        print(f"  #{cid}: {c['title'][:60]}  (official={len(c['official'])}, reality={len(c['reality'])}, recs={len(c['recs'])})")

    conn = psycopg2.connect(**DB)
    cur = conn.cursor()

    affected_kb_ids = []

    # UPDATE existing cases (revisions) — identify by tags = case_N
    EXISTING = {3, 6, 105, 132}
    for cid in EXISTING:
        if cid not in cases:
            print(f"  WARN: #{cid} marked as revision but not found in v3 markdown")
            continue
        c = cases[cid]
        summary = build_summary(c["title"], c["official"], c["reality"])
        sources_json = json.dumps(c["urls"])
        # Find existing row
        cur.execute("SELECT id FROM knowledge_base WHERE tags = %s", (f"case_{cid}",))
        row = cur.fetchone()
        if not row:
            print(f"  WARN: existing row for case_{cid} not found, will INSERT")
            new_row = True
        else:
            new_row = False
            kb_id = row[0]
        if new_row:
            # Determine topic from prior mapping in parse_and_load.py
            cur.execute("""
                INSERT INTO knowledge_base
                    (category, topic, subtopic, content, source_url, tags,
                     summary, official_rule, tips, steps, sources)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                RETURNING id
            """, (
                "rag_edge_case", "immigration_status_driving", c["title"][:100],
                c["content"], c["urls"][0] if c["urls"] else None, f"case_{cid}",
                summary, c["official"], c["reality"], c["recs"], sources_json,
            ))
            kb_id = cur.fetchone()[0]
        else:
            cur.execute("""
                UPDATE knowledge_base
                SET content = %s,
                    source_url = %s,
                    summary = %s,
                    official_rule = %s,
                    tips = %s,
                    steps = %s,
                    sources = %s::jsonb,
                    subtopic = %s
                WHERE id = %s
            """, (
                c["content"], c["urls"][0] if c["urls"] else None,
                summary, c["official"], c["reality"], c["recs"],
                sources_json, c["title"][:100], kb_id,
            ))
        affected_kb_ids.append(kb_id)
        print(f"  {'INSERT' if new_row else 'UPDATE'} case_{cid} (kb_id={kb_id})")

    # INSERT new cases #151-#155
    NEW = {151, 152, 153, 154, 155}
    for cid in NEW:
        if cid not in cases:
            print(f"  WARN: new case #{cid} not found in v3 markdown")
            continue
        c = cases[cid]
        topic, category = NEW_TOPIC_MAP[cid]
        summary = build_summary(c["title"], c["official"], c["reality"])
        sources_json = json.dumps(c["urls"])
        # remove any prior insert with same tag
        cur.execute("DELETE FROM knowledge_base WHERE tags = %s", (f"case_{cid}",))
        cur.execute("""
            INSERT INTO knowledge_base
                (category, topic, subtopic, content, source_url, tags,
                 summary, official_rule, tips, steps, sources)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
            RETURNING id
        """, (
            category, topic, c["title"][:100],
            c["content"], c["urls"][0] if c["urls"] else None, f"case_{cid}",
            summary, c["official"], c["reality"], c["recs"], sources_json,
        ))
        kb_id = cur.fetchone()[0]
        affected_kb_ids.append(kb_id)
        print(f"  INSERT case_{cid} (kb_id={kb_id})")

    conn.commit()

    # Delete chunks for affected kb_ids
    cur.execute(
        "DELETE FROM knowledge_chunks WHERE knowledge_base_id = ANY(%s)",
        (affected_kb_ids,)
    )
    print(f"\nDeleted {cur.rowcount} old chunks for affected rows")
    conn.commit()

    # Rebuild chunks for affected rows
    cur.execute("""
        SELECT id, topic, subtopic, summary, official_rule, source_quote,
               steps, documents, tips, fees, overview, source_url
        FROM knowledge_base
        WHERE id = ANY(%s)
        ORDER BY id
    """, (affected_kb_ids,))
    rows = cur.fetchall()

    new_chunks = []
    for r in rows:
        kb_id, topic, subtopic, summary, official, quote, steps, docs, tips, fees, overview, url = r
        prefix = f"{topic or ''} > {subtopic or ''} —"

        def joiner(*parts):
            body = " ".join(p.strip() for p in parts if p and p.strip())
            return f"{prefix} {body}".strip() if body else ""

        core = joiner(summary, official, quote)
        if core:
            new_chunks.append((kb_id, core, "core", topic, url))
        steps_text = joiner(steps, docs)
        if steps_text:
            new_chunks.append((kb_id, steps_text, "steps", topic, url))
        tips_text = joiner(tips, fees, overview)
        if tips_text:
            new_chunks.append((kb_id, tips_text, "tips", topic, url))

    print(f"Built {len(new_chunks)} new chunks to embed")

    # Embed in batches of 15 with 22-second sleep (free tier)
    BATCH = 15
    SLEEP = 22
    vectors = []
    n_batches = (len(new_chunks) + BATCH - 1) // BATCH
    for i in range(0, len(new_chunks), BATCH):
        bn = i // BATCH + 1
        texts = [c[1] for c in new_chunks[i:i + BATCH]]
        t0 = time.time()
        vecs = embed_batch(texts)
        dt = time.time() - t0
        vectors.extend(vecs)
        print(f"  embed batch {bn}/{n_batches}: {len(vecs)} vecs in {dt:.1f}s")
        if bn < n_batches:
            time.sleep(SLEEP)

    assert len(vectors) == len(new_chunks)

    # Insert chunks
    for (kb_id, content, label, topic, url), vec in zip(new_chunks, vectors):
        cur.execute("""
            INSERT INTO knowledge_chunks
                (knowledge_base_id, content, embedding, source_label, source_url, topic)
            VALUES (%s, %s, CAST(%s AS vector(1024)), %s, %s, %s)
        """, (kb_id, content, vec_to_str(vec), label, url, topic))

    conn.commit()
    cur.execute("SELECT COUNT(*) FROM knowledge_chunks")
    total = cur.fetchone()[0]
    print(f"\nDone. knowledge_chunks total = {total}")

    cur.close()
    conn.close()


if __name__ == "__main__":
    main()
