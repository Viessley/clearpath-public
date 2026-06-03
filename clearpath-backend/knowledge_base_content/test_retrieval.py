"""
Run a real RAG retrieval test against the embedded knowledge base.

Steps:
  1. Embed the query via Voyage-3 (input_type=query)
  2. pgvector cosine-distance search against knowledge_chunks
  3. Print top-K results with metadata for human inspection
"""
import os
import json
import sys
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


def embed_query(text: str):
    r = requests.post(
        VOYAGE_URL,
        headers={"Content-Type": "application/json",
                 "Authorization": f"Bearer {VOYAGE_KEY}"},
        data=json.dumps({"model": "voyage-3", "input": [text], "input_type": "query"}),
        timeout=60,
    )
    r.raise_for_status()
    return r.json()["data"][0]["embedding"]


def vec_to_str(v):
    return "[" + ",".join(str(x) for x in v) + "]"


def retrieve(query: str, top_k: int = 8):
    qvec = embed_query(query)
    conn = psycopg2.connect(**DB)
    cur = conn.cursor()
    # cosine distance (1 - cosine similarity); smaller = closer
    cur.execute("""
        SELECT
            c.id AS chunk_id,
            c.knowledge_base_id AS kb_id,
            c.source_label,
            c.topic,
            c.content,
            c.source_url,
            kb.tags AS case_tag,
            kb.subtopic AS case_title,
            kb.category,
            (c.embedding <=> CAST(%s AS vector(1024))) AS distance
        FROM knowledge_chunks c
        JOIN knowledge_base kb ON kb.id = c.knowledge_base_id
        ORDER BY c.embedding <=> CAST(%s AS vector(1024))
        LIMIT %s
    """, (vec_to_str(qvec), vec_to_str(qvec), top_k))
    rows = cur.fetchall()
    cur.close()
    conn.close()
    return rows


def main():
    if len(sys.argv) < 2:
        print("usage: python test_retrieval.py \"your query here\"")
        sys.exit(1)
    query = sys.argv[1]
    top_k = int(sys.argv[2]) if len(sys.argv) > 2 else 8

    print("=" * 80)
    print("QUERY:")
    print(f"  {query}")
    print("=" * 80)

    rows = retrieve(query, top_k)

    print(f"\nTop {len(rows)} chunks (cosine distance — smaller is closer):\n")
    for i, r in enumerate(rows, 1):
        chunk_id, kb_id, label, topic, content, url, case_tag, case_title, category, dist = r
        # truncate content for readability
        preview = content[:300].replace("\n", " ").strip()
        print(f"#{i}  dist={dist:.4f}  {case_tag}  [{label}]  topic={topic}")
        print(f"     category={category}  title={case_title[:80]}")
        print(f"     {preview}...")
        print()


if __name__ == "__main__":
    main()
