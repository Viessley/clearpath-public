"""Fix the 2 real bugs found in audit: case_105 and case_153."""
import os, re, json, time, psycopg2, requests

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)
VOYAGE_KEY = os.environ["VOYAGE_API_KEY"]


def embed_batch(texts):
    r = requests.post(
        "https://api.voyageai.com/v1/embeddings",
        headers={"Authorization": f"Bearer {VOYAGE_KEY}", "Content-Type": "application/json"},
        data=json.dumps({"model": "voyage-3", "input": texts, "input_type": "document"}),
        timeout=60,
    )
    if r.status_code == 429:
        print("  rate-limited, sleeping 60s")
        time.sleep(60)
        return embed_batch(texts)
    r.raise_for_status()
    return [d["embedding"] for d in r.json()["data"]]


def vec_to_str(v):
    return "[" + ",".join(str(x) for x in v) + "]"


def extract_section(body, marker):
    """Extract section content until next ## or 【 or --- or EOF."""
    m = re.search(
        rf"【{re.escape(marker)}】[^\n]*\n(.*?)(?=\n##\s|\n【|\n---|\Z)",
        body, re.DOTALL,
    )
    return m.group(1).strip() if m else ""


def extract_urls(body):
    urls = re.findall(r"https?://[^\s)>\],]+", body)
    urls = [u.rstrip(".,);:") for u in urls]
    seen, out = set(), []
    for u in urls:
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out


# ──────────────────────────────────────────────────────────────
# FIX 1: case_105 — restore from cases_v2.md + apply rural fix
# ──────────────────────────────────────────────────────────────
def fix_105(cur):
    print("\n=== Fixing case_105 ===")
    with open("knowledge_base_content/cases_v2.md", encoding="utf-8") as f:
        text = f.read()
    # Find Case #105
    m = re.search(r"##\s*Case\s*#105\s*[—\-:]?\s*(.*?)\n(.*?)(?=\n##\s*Case|\Z)", text, re.DOTALL)
    title = m.group(1).strip()
    body = m.group(2).strip()

    official = extract_section(body, "官方规则")
    reality = extract_section(body, "实际情况")
    recs = extract_section(body, "ClearPath建议")
    urls = extract_urls(body)

    # Apply the rural-centre correction to recs
    rural_note = (
        "\n\n**Note on rural centres (corrected from earlier guidance):** rural test centres "
        "(Lindsay, Owen Sound, Orangeville, Peterborough) have **earlier slots, not easier tests** "
        "— the scoring rubric is identical Ontario-wide. The real benefit is timing (less compounding-"
        "mistake risk in simpler intersections), not lower standards. Practice the local route at "
        "least once before testing there."
    )
    recs = recs.rstrip() + rural_note

    summary = f"{title}. {(reality or recs)[:350]}"
    sources_json = json.dumps(urls)

    cur.execute("""
        UPDATE knowledge_base
        SET content=%s, official_rule=%s, tips=%s, steps=%s,
            sources=%s::jsonb, summary=%s, subtopic=%s, source_url=%s
        WHERE tags='case_105'
        RETURNING id
    """, (body, official, reality, recs, sources_json, summary,
          title[:100], urls[0] if urls else None))
    kb_id = cur.fetchone()[0]
    print(f"  updated kb_id={kb_id}, official={len(official)} reality={len(reality)} recs={len(recs)}")
    return kb_id


# ──────────────────────────────────────────────────────────────
# FIX 2: case_153 — improved parser for nested H4 sections
# ──────────────────────────────────────────────────────────────
def fix_153(cur):
    print("\n=== Fixing case_153 ===")
    with open("knowledge_base_content/cases_v3_updates.md", encoding="utf-8") as f:
        text = f.read()
    m = re.search(r"##\s*Case\s*#153\s*[—\-:]?\s*(.*?)\n(.*?)(?=\n##\s*Case|\Z)", text, re.DOTALL)
    title = m.group(1).strip()
    body = m.group(2).strip()

    # Original extract_section stops at \n## but here #### is also "##" prefix
    # need to require space after ##: \n## (with whitespace)
    official = extract_section(body, "官方规则")

    # For 实际情况, the content contains nested #### India / #### China etc.
    # We want everything from 【实际情况】 to the next 【ClearPath建议】
    m = re.search(
        r"【实际情况】[^\n]*\n(.*?)\n【ClearPath建议】", body, re.DOTALL,
    )
    reality = m.group(1).strip() if m else ""

    recs = extract_section(body, "ClearPath建议")
    urls = extract_urls(body)

    summary = f"{title}. {(reality or recs)[:350]}"
    sources_json = json.dumps(urls)

    cur.execute("""
        UPDATE knowledge_base
        SET content=%s, official_rule=%s, tips=%s, steps=%s,
            sources=%s::jsonb, summary=%s, subtopic=%s, source_url=%s
        WHERE tags='case_153'
        RETURNING id
    """, (body, official, reality, recs, sources_json, summary,
          title[:100], urls[0] if urls else None))
    kb_id = cur.fetchone()[0]
    print(f"  updated kb_id={kb_id}, official={len(official)} reality={len(reality)} recs={len(recs)}")
    return kb_id


def rebuild_chunks(cur, kb_ids):
    """Delete old chunks for kb_ids, rebuild + embed + insert."""
    cur.execute("DELETE FROM knowledge_chunks WHERE knowledge_base_id = ANY(%s)", (kb_ids,))
    print(f"\nDeleted {cur.rowcount} old chunks for {len(kb_ids)} cases")

    cur.execute("""
        SELECT id, topic, subtopic, summary, official_rule, source_quote,
               steps, documents, tips, fees, overview, source_url
        FROM knowledge_base
        WHERE id = ANY(%s)
        ORDER BY id
    """, (kb_ids,))

    new_chunks = []
    for r in cur.fetchall():
        kb_id, topic, subtopic, summary, official, quote, steps, docs, tips, fees, overview, url = r
        prefix = f"{topic or ''} > {subtopic or ''} —"

        def joiner(*parts):
            body = " ".join(p.strip() for p in parts if p and p.strip())
            return f"{prefix} {body}".strip() if body else ""

        core = joiner(summary, official, quote)
        if core: new_chunks.append((kb_id, core, "core", topic, url))
        st = joiner(steps, docs)
        if st: new_chunks.append((kb_id, st, "steps", topic, url))
        tp = joiner(tips, fees, overview)
        if tp: new_chunks.append((kb_id, tp, "tips", topic, url))

    print(f"Built {len(new_chunks)} chunks to embed")

    if not new_chunks:
        return

    texts = [c[1] for c in new_chunks]
    vecs = embed_batch(texts)

    for (kb_id, content, label, topic, url), vec in zip(new_chunks, vecs):
        cur.execute("""
            INSERT INTO knowledge_chunks (knowledge_base_id, content, embedding,
                source_label, source_url, topic)
            VALUES (%s, %s, CAST(%s AS vector(1024)), %s, %s, %s)
        """, (kb_id, content, vec_to_str(vec), label, url, topic))

    print(f"Inserted {len(new_chunks)} chunks")


def main():
    conn = psycopg2.connect(**DB)
    cur = conn.cursor()

    kb_ids = []
    kb_ids.append(fix_105(cur))
    kb_ids.append(fix_153(cur))
    conn.commit()

    rebuild_chunks(cur, kb_ids)
    conn.commit()

    cur.close()
    conn.close()
    print("\nDone.")


if __name__ == "__main__":
    main()
