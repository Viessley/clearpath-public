"""Restore case #132 from cases_v2.md (was wiped by apply_v3 because the v3 snippet was empty)."""
import os, re, json, time, psycopg2, requests

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)
VOYAGE_KEY = os.environ["VOYAGE_API_KEY"]

def extract(body, marker):
    m = re.search(rf"【{re.escape(marker)}】[^\n]*\n(.*?)(?=\n##|\n【|\n---|\Z)", body, re.DOTALL)
    return m.group(1).strip() if m else ""

with open("knowledge_base_content/cases_v2.md", encoding="utf-8") as f:
    text = f.read()

# Find case #132
m = re.search(r"##\s*Case\s*#132\s*[—\-:]?\s*(.*?)\n(.*?)(?=\n##\s*Case|\Z)", text, re.DOTALL)
title = m.group(1).strip()
body = m.group(2).strip()
print("Found case 132:", title)

official = extract(body, "官方规则")
reality = extract(body, "实际情况")
recs = extract(body, "ClearPath建议")
urls = re.findall(r"https?://[^\s)>\],]+", body)
urls = [u.rstrip(".,);:") for u in urls]
seen, dedup = set(), []
for u in urls:
    if u not in seen: seen.add(u); dedup.append(u)

# Append the rural-centre correction to recs
recs = recs.rstrip() + "\n\n6. **Note on rural centres**: rural test centres (Lindsay, Owen Sound, Orangeville) have earlier slots but the SAME scoring rubric — not easier tests. Use them for timing, but practice the local route first.\n7. **Always ask the examiner for your score sheet** at the end of a failed test. You have the right to it under MTO policy; it lists every marked item."

summary = f"{title}. {(reality or recs)[:350]}"

conn = psycopg2.connect(**DB)
cur = conn.cursor()

cur.execute("""
    UPDATE knowledge_base
    SET content = %s, official_rule = %s, tips = %s, steps = %s,
        sources = %s::jsonb, summary = %s, subtopic = %s,
        source_url = %s
    WHERE tags = %s
""", (body, official, reality, recs, json.dumps(dedup), summary, title[:100],
      dedup[0] if dedup else None, "case_132"))
print(f"Updated {cur.rowcount} row(s)")

# Delete old chunks for this kb
cur.execute("SELECT id FROM knowledge_base WHERE tags = %s", ("case_132",))
kb_id = cur.fetchone()[0]
cur.execute("DELETE FROM knowledge_chunks WHERE knowledge_base_id = %s", (kb_id,))
print(f"Deleted {cur.rowcount} old chunks")

conn.commit()

# Build chunks
prefix = f"licence_pain > {title} —"
chunks = []
core = " ".join(p.strip() for p in [summary, official, ""] if p and p.strip())
if core: chunks.append((core, "core"))
steps_text = " ".join(p.strip() for p in [recs] if p and p.strip())
if steps_text: chunks.append((f"{prefix} {steps_text}".strip(), "steps"))
tips_text = " ".join(p.strip() for p in [reality] if p and p.strip())
if tips_text: chunks.append((f"{prefix} {tips_text}".strip(), "tips"))
if core:
    chunks[0] = (f"{prefix} {core}".strip(), "core")
print(f"Built {len(chunks)} chunks")

# Embed
r = requests.post("https://api.voyageai.com/v1/embeddings",
    headers={"Authorization": f"Bearer {VOYAGE_KEY}", "Content-Type": "application/json"},
    data=json.dumps({"model": "voyage-3", "input": [c[0] for c in chunks], "input_type": "document"}),
    timeout=60)
if r.status_code == 429:
    print("rate-limited, sleep 60s")
    time.sleep(60)
    r = requests.post("https://api.voyageai.com/v1/embeddings",
        headers={"Authorization": f"Bearer {VOYAGE_KEY}", "Content-Type": "application/json"},
        data=json.dumps({"model": "voyage-3", "input": [c[0] for c in chunks], "input_type": "document"}),
        timeout=60)
r.raise_for_status()
vecs = [d["embedding"] for d in r.json()["data"]]

url = dedup[0] if dedup else None
for (content, label), vec in zip(chunks, vecs):
    vstr = "[" + ",".join(str(x) for x in vec) + "]"
    cur.execute("""
        INSERT INTO knowledge_chunks (knowledge_base_id, content, embedding, source_label, source_url, topic)
        VALUES (%s, %s, CAST(%s AS vector(1024)), %s, %s, %s)
    """, (kb_id, content, vstr, label, url, "licence_pain"))
conn.commit()
print(f"Inserted {len(chunks)} chunks for case_132")
cur.close()
conn.close()
