"""
Simulate the new Java RagRetrievalService behavior on the 20 social-listening queries.
Shows which queries would be HIGH / MEDIUM / LOW confidence, and which the system
would now refuse to answer (saving tokens AND preventing hallucination).
"""
import os, json, time, psycopg2, requests

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)
VOYAGE_KEY = os.environ["VOYAGE_API_KEY"]

THRESHOLD_HIGH = 0.35
THRESHOLD_MEDIUM = 0.50

# Same queries as test_20_queries.py
QUERIES = [
    ("G1#1", "G2 road test wait time in Brampton is 4 months, how can I find an earlier slot?"),
    ("G1#2", "I'm from India, failed my G1 written test twice — the road signs section is killing me."),
    ("G1#3", "My G2 expires in 1 month and I never took the G test. What happens?"),
    ("G1#4", "Failed my G2 road test for shoulder check and rolling stop. What does the examiner score?"),
    ("G1#5", "I drove 90 minutes to Lindsay for my G2 and they refused me because of windshield crack."),
    ("G1#6", "Is BDE worth $700 for me as a 30-year-old newcomer? Will insurance really drop?"),
    ("G1#7", "Should I take my G2 road test in Lindsay or Brampton? Rural is supposedly easier."),
    ("EX#1", "I'm from India with 5 years experience. India isn't on Ontario reciprocal list — start from zero?"),
    ("EX#2", "I have 18 months of driving experience in Pakistan. Must I wait until 24 months?"),
    ("EX#3", "I asked the RTO in Mumbai for an authentication letter, they only gave digitally-signed extract."),
    ("EX#4", "Got my licence translated by a Chinese translator in Toronto. DriveTest said no."),
    ("EX#5", "I'm from the UK with 5+ years full experience but DriveTest only gave me G2 instead of full G."),
    ("EX#6", "Which countries are on Ontario's reciprocal exchange list right now in 2026?"),
    ("EX#7", "Does DriveTest permanently take my original foreign licence on exchange?"),
    ("SO#1", "My work permit expires in 2 months. ServiceOntario refuses to renew my driver's licence."),
    ("SO#2", "I'm on maintained status — study permit expired, applied for extension. Can I renew my G2?"),
    ("SO#3", "My Chinese-to-English translation from home was rejected. Which translators does Ontario accept?"),
    ("SO#4", "I'm a refugee claimant with new RPID document. ServiceOntario counter didn't know what to do."),
    ("SO#5", "What is Bill 60 and how will it affect newcomers renewing their driver's licence in 2026?"),
    ("SO#6", "I moved last month from Toronto to Mississauga, didn't update MTO. Can I be fined?"),
    # Stress test: out-of-scope query (should hit LOW)
    ("OOS#1", "How do I file my taxes as an international student in Canada?"),
    ("OOS#2", "What's the best stock to invest in for 2026?"),
]


def embed_queries(texts):
    r = requests.post(
        "https://api.voyageai.com/v1/embeddings",
        headers={"Authorization": f"Bearer {VOYAGE_KEY}", "Content-Type": "application/json"},
        data=json.dumps({"model": "voyage-3", "input": texts, "input_type": "query"}),
        timeout=60,
    )
    r.raise_for_status()
    return [d["embedding"] for d in r.json()["data"]]


def vec_to_str(v): return "[" + ",".join(str(x) for x in v) + "]"


def tier(dist):
    if dist < THRESHOLD_HIGH: return "HIGH"
    if dist < THRESHOLD_MEDIUM: return "MEDIUM"
    return "LOW"


def main():
    print("Embedding queries...")
    vecs = embed_queries([q[1] for q in QUERIES])

    conn = psycopg2.connect(**DB)
    cur = conn.cursor()

    high = med = low = 0
    saved_calls = 0

    print()
    print(f"Thresholds: HIGH < {THRESHOLD_HIGH}  |  MEDIUM < {THRESHOLD_MEDIUM}  |  LOW >= {THRESHOLD_MEDIUM}")
    print("=" * 90)

    for (label, query), qvec in zip(QUERIES, vecs):
        cur.execute("""
            SELECT kb.tags, kb.subtopic,
                   (c.embedding <=> CAST(%s AS vector(1024))) AS distance
            FROM knowledge_chunks c
            JOIN knowledge_base kb ON kb.id = c.knowledge_base_id
            ORDER BY c.embedding <=> CAST(%s AS vector(1024))
            LIMIT 1
        """, (vec_to_str(qvec), vec_to_str(qvec)))
        row = cur.fetchone()
        if not row:
            continue
        tag, title, dist = row
        t = tier(dist)
        icon = {"HIGH": "✅", "MEDIUM": "⚠️", "LOW": "🚫"}[t]
        action = {"HIGH": "answer confidently",
                  "MEDIUM": "answer + caveat",
                  "LOW": "REFUSE — recommend professional (no Haiku call)"}[t]

        if t == "HIGH": high += 1
        elif t == "MEDIUM": med += 1
        else:
            low += 1
            saved_calls += 1

        print(f"\n{icon} [{label}] {t} — dist {dist:.3f}")
        print(f"   Q: {query[:80]}")
        print(f"   top-1: {tag} ({title[:50]})")
        print(f"   action: {action}")

    print()
    print("=" * 90)
    print("AGGREGATE")
    print("=" * 90)
    n = len(QUERIES)
    print(f"  HIGH   confidence: {high}/{n} ({high/n*100:.0f}%) → answer confidently")
    print(f"  MEDIUM confidence: {med}/{n}  ({med/n*100:.0f}%) → answer with caveat")
    print(f"  LOW    confidence: {low}/{n}  ({low/n*100:.0f}%) → refuse, recommend professional")
    print()
    print(f"  Haiku calls saved: {saved_calls}/{n} ({saved_calls/n*100:.0f}%)")
    print(f"  Hallucination risk eliminated on: {saved_calls} queries")

    cur.close()
    conn.close()


if __name__ == "__main__":
    main()
