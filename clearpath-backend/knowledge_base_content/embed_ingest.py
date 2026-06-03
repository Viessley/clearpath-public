"""
Embed every knowledge_base row into knowledge_chunks via Voyage-3.
Mirrors the IngestionService.java chunking logic:
  - core  = topic > subtopic — summary + official_rule + source_quote
  - steps = topic > subtopic — steps + documents
  - tips  = topic > subtopic — tips + fees + overview
"""
import os
import sys
import json
import psycopg2
import requests
import time

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)
VOYAGE_KEY = os.environ["VOYAGE_API_KEY"]
VOYAGE_URL = "https://api.voyageai.com/v1/embeddings"
MODEL = "voyage-3"
BATCH = 15        # free tier: 3 RPM / 10K TPM — keep tokens-per-call small
SLEEP_SEC = 22    # one request every 22 sec to stay under 3 RPM


def join_chunk(prefix, *parts):
    body = " ".join(p.strip() for p in parts if p and p.strip())
    if not body:
        return ""
    return f"{prefix} {body}".strip()


def build_chunks(kb_id, topic, subtopic, fields):
    """Return list of (content, label) tuples for one KB row."""
    prefix = f"{topic} > {subtopic} —"
    chunks = []

    core = join_chunk(prefix,
                      fields.get("summary"),
                      fields.get("official_rule"),
                      fields.get("source_quote"))
    if core:
        chunks.append((core, "core"))

    steps = join_chunk(prefix,
                       fields.get("steps"),
                       fields.get("documents"))
    if steps:
        chunks.append((steps, "steps"))

    tips = join_chunk(prefix,
                      fields.get("tips"),
                      fields.get("fees"),
                      fields.get("overview"))
    if tips:
        chunks.append((tips, "tips"))

    return chunks


def embed_batch(texts):
    """Call Voyage; return list of vectors."""
    r = requests.post(
        VOYAGE_URL,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {VOYAGE_KEY}",
        },
        data=json.dumps({
            "model": MODEL,
            "input": texts,
            "input_type": "document",
        }),
        timeout=60,
    )
    if r.status_code != 200:
        raise RuntimeError(f"Voyage {r.status_code}: {r.text[:500]}")
    return [item["embedding"] for item in r.json()["data"]]


def vec_to_str(v):
    return "[" + ",".join(str(x) for x in v) + "]"


def main():
    conn = psycopg2.connect(**DB)
    cur = conn.cursor()

    # Only embed our new 70 cases (rag_* categories) — skip legacy 49
    cur.execute("""
        SELECT id, topic, subtopic, summary, official_rule, source_quote,
               steps, documents, tips, fees, overview, source_url
        FROM knowledge_base
        WHERE category LIKE 'rag_%%'
        ORDER BY id
    """)
    rows = cur.fetchall()
    print(f"Loaded {len(rows)} KB rows (rag_* categories only)")

    all_chunks = []  # (kb_id, content, label, topic, source_url)
    for r in rows:
        kb_id, topic, subtopic, summary, official, quote, steps, docs, tips, fees, overview, url = r
        fields = dict(
            summary=summary, official_rule=official, source_quote=quote,
            steps=steps, documents=docs, tips=tips, fees=fees, overview=overview,
        )
        for content, label in build_chunks(kb_id, topic or "", subtopic or "", fields):
            all_chunks.append((kb_id, content, label, topic, url))

    print(f"Built {len(all_chunks)} chunks total")
    by_label = {}
    for _, _, lbl, _, _ in all_chunks:
        by_label[lbl] = by_label.get(lbl, 0) + 1
    print(f"  by label: {by_label}")

    # batch embed (rate-limited for free tier)
    total_batches = (len(all_chunks) + BATCH - 1) // BATCH
    print(f"\nEmbedding {len(all_chunks)} chunks in {total_batches} batches of {BATCH}, sleeping {SLEEP_SEC}s between calls...")
    vectors = []
    for i in range(0, len(all_chunks), BATCH):
        batch_texts = [c[1] for c in all_chunks[i:i + BATCH]]
        batch_num = i // BATCH + 1
        t0 = time.time()
        try:
            vecs = embed_batch(batch_texts)
        except RuntimeError as e:
            if "429" in str(e):
                print(f"  batch {batch_num}: rate-limited, sleeping 60s and retrying...")
                time.sleep(60)
                vecs = embed_batch(batch_texts)
            else:
                raise
        dt = time.time() - t0
        vectors.extend(vecs)
        print(f"  batch {batch_num}/{total_batches}: {len(vecs)} vecs in {dt:.1f}s  (total: {len(vectors)})")
        if batch_num < total_batches:
            time.sleep(SLEEP_SEC)

    assert len(vectors) == len(all_chunks)
    print(f"Got {len(vectors)} vectors, dim={len(vectors[0])}")

    # Wipe only chunks belonging to our new KB rows; preserve any legacy chunks
    new_kb_ids = list({c[0] for c in all_chunks})
    cur.execute(
        "DELETE FROM knowledge_chunks WHERE knowledge_base_id = ANY(%s)",
        (new_kb_ids,)
    )
    print(f"Deleted {cur.rowcount} pre-existing chunks for our KB rows")

    for (kb_id, content, label, topic, url), vec in zip(all_chunks, vectors):
        cur.execute("""
            INSERT INTO knowledge_chunks
                (knowledge_base_id, content, embedding, source_label, source_url, topic)
            VALUES (%s, %s, CAST(%s AS vector(1024)), %s, %s, %s)
        """, (kb_id, content, vec_to_str(vec), label, url, topic))

    conn.commit()
    cur.execute("SELECT COUNT(*) FROM knowledge_chunks")
    final = cur.fetchone()[0]
    print(f"\nInserted. knowledge_chunks now has {final} rows.")

    cur.close()
    conn.close()


if __name__ == "__main__":
    main()
