"""Inspect the existing knowledge_base and knowledge_chunks tables."""
import psycopg2

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)

conn = psycopg2.connect(**DB)
cur = conn.cursor()

print("=" * 70)
print("TABLES")
print("=" * 70)
cur.execute("""
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN ('knowledge_base', 'knowledge_chunks')
""")
for row in cur.fetchall():
    print(" ", row[0])

for tbl in ("knowledge_base", "knowledge_chunks"):
    print()
    print("=" * 70)
    print(f"COLUMNS — {tbl}")
    print("=" * 70)
    cur.execute("""
        SELECT column_name, data_type, character_maximum_length
        FROM information_schema.columns
        WHERE table_name = %s
        ORDER BY ordinal_position
    """, (tbl,))
    for r in cur.fetchall():
        print(f"  {r[0]:30} {r[1]}{' ('+str(r[2])+')' if r[2] else ''}")

    cur.execute(f"SELECT COUNT(*) FROM {tbl}")
    cnt = cur.fetchone()[0]
    print(f"  → row count: {cnt}")

print()
print("=" * 70)
print("DISTINCT topics in knowledge_base (current)")
print("=" * 70)
cur.execute("SELECT DISTINCT topic FROM knowledge_base ORDER BY topic")
for r in cur.fetchall():
    print(" ", r[0])

print()
print("=" * 70)
print("Sample row from knowledge_base (first)")
print("=" * 70)
cur.execute("SELECT id, topic, subtopic, summary FROM knowledge_base LIMIT 3")
for r in cur.fetchall():
    print(f"  id={r[0]}  topic={r[1]}  subtopic={r[2]}")
    print(f"  summary: {(r[3] or '')[:200]}")
    print()

print("=" * 70)
print("knowledge_chunks vector check")
print("=" * 70)
cur.execute("""
    SELECT id, source_label, topic, length(content)
    FROM knowledge_chunks LIMIT 3
""")
for r in cur.fetchall():
    print(f"  chunk_id={r[0]}  label={r[1]}  topic={r[2]}  content_len={r[3]}")

cur.close()
conn.close()
