"""
Real RAG test: run all 20 social-listening pain-point queries
against the knowledge_chunks vector index. Score top-1 / top-3 / top-5 hit rates
against expected case_ids.
"""
import os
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

# (group, pain_id, query, expected_case_ids, notes)
QUERIES = [
    # ── Group 1: Testing pain ──
    ("G1", 1, "G2 road test wait time in Brampton is 4 months, how can I find an earlier slot?",
     [105], "wait-time strategy"),
    ("G1", 2, "I'm from India, failed my G1 written test twice — the road signs section is killing me. Any help?",
     [152, 104, 131], "ESL G1 prep"),
    ("G1", 3, "My G2 expires in 1 month and I never took the G test. What happens?",
     [135], "5-year trap"),
    ("G1", 4, "Failed my G2 road test for shoulder check and rolling stop. What exactly does the examiner score?",
     [132, 107], "rubric opacity"),
    ("G1", 5, "I drove 90 minutes to Lindsay for my G2 and they refused me because my friend's car has a small windshield crack. Lost the fee.",
     [154], "vehicle disqualification"),
    ("G1", 6, "Is BDE worth $700 for me as a 30-year-old newcomer? Will insurance really drop?",
     [106], "BDE value"),
    ("G1", 7, "Should I take my G2 road test in Lindsay or Brampton? People online say rural is easier.",
     [105, 132], "rural centre myth"),

    # ── Group 2: Foreign licence exchange pain ──
    ("EX", 1, "I'm from India with 5 years driving experience. India isn't on Ontario's reciprocal list — do I really start from zero?",
     [6, 153], "non-reciprocal start"),
    ("EX", 2, "I have 18 months of driving experience in Pakistan. Do I really have to wait until I hit 24 months?",
     [6], "experience calculator"),
    ("EX", 3, "I asked the RTO in Mumbai for an authentication letter and they only gave me a digitally-signed extract. DriveTest rejected it.",
     [153, 6], "India RTO playbook"),
    ("EX", 4, "I got my driving licence translated by a Chinese translator I found in Toronto. DriveTest said it wasn't accepted. Who can I use?",
     [151], "ATIO-only translation"),
    ("EX", 5, "I'm from the UK with 5+ years of full driving experience but DriveTest only gave me a G2 instead of a full G. Why?",
     [6], "reciprocal G2 surprise"),
    ("EX", 6, "Which countries are on Ontario's reciprocal exchange list right now in 2026? I see different lists everywhere.",
     [6], "country list confusion"),
    ("EX", 7, "Does DriveTest permanently take my original foreign driver's licence on exchange? I want to keep it for when I visit home.",
     [6, 130], "original licence surrender"),

    # ── Group 3: Bureaucracy pain ──
    ("SO", 1, "My work permit expires in 2 months. I went to ServiceOntario to renew my driver's licence and they refused. What now?",
     [3, 155], "<6mo permit refusal"),
    ("SO", 2, "I'm on maintained status — my study permit expired last week but I applied for extension before. Can I renew my driver's licence with just my IRCC acknowledgment receipt?",
     [3], "maintained status renewal"),
    ("SO", 3, "My Chinese-to-English translation from a translator back home was rejected by ServiceOntario. Which translators does Ontario actually accept?",
     [151], "translation rules"),
    ("SO", 4, "I'm a refugee claimant with my new RPID document and the ServiceOntario counter staff didn't know whether to accept it.",
     [15], "RPID at counter"),
    ("SO", 5, "What is Bill 60 and how will it affect newcomers renewing their driver's licence in 2026?",
     [155, 3], "Bill 60 explainer"),
    ("SO", 6, "I moved last month from Toronto to Mississauga but didn't update MTO yet. Can I be fined?",
     [134], "address change 6-day"),
]


def embed_queries_batch(texts):
    r = requests.post(
        VOYAGE_URL,
        headers={"Content-Type": "application/json",
                 "Authorization": f"Bearer {VOYAGE_KEY}"},
        data=json.dumps({"model": "voyage-3", "input": texts, "input_type": "query"}),
        timeout=60,
    )
    if r.status_code == 429:
        print("rate-limited, sleeping 60s and retrying...")
        time.sleep(60)
        return embed_queries_batch(texts)
    r.raise_for_status()
    return [item["embedding"] for item in r.json()["data"]]


def vec_to_str(v):
    return "[" + ",".join(str(x) for x in v) + "]"


def retrieve_top_k(cur, qvec, k=5):
    cur.execute("""
        SELECT
            kb.tags AS case_tag,
            kb.id   AS kb_id,
            c.source_label,
            c.topic,
            (c.embedding <=> CAST(%s AS vector(1024))) AS distance,
            kb.subtopic AS title
        FROM knowledge_chunks c
        JOIN knowledge_base kb ON kb.id = c.knowledge_base_id
        ORDER BY c.embedding <=> CAST(%s AS vector(1024))
        LIMIT %s
    """, (vec_to_str(qvec), vec_to_str(qvec), k))
    return cur.fetchall()


def case_tag_to_id(tag):
    """case_3 -> 3, case_151 -> 151"""
    if tag and tag.startswith("case_"):
        try:
            return int(tag.split("_")[1])
        except (ValueError, IndexError):
            return None
    return None


def dedup_by_case(rows):
    """Collapse multiple chunks of the same case to single hit (keep best distance)."""
    seen = {}
    out = []
    for r in rows:
        case_tag = r[0]
        if case_tag not in seen:
            seen[case_tag] = True
            out.append(r)
    return out


def main():
    print(f"Embedding {len(QUERIES)} queries in one batch...")
    qtexts = [q[2] for q in QUERIES]
    qvecs = embed_queries_batch(qtexts)
    print(f"Got {len(qvecs)} query embeddings")

    conn = psycopg2.connect(**DB)
    cur = conn.cursor()

    results = []  # (group, pain_id, query, expected, top5, top1_hit, top3_hit, top5_hit, top1_dist)
    print("\nRunning retrievals...")
    for (group, pid, query, expected, notes), qvec in zip(QUERIES, qvecs):
        rows = retrieve_top_k(cur, qvec, k=15)
        # Dedupe by case (collapse 3 chunks/case → 1 hit)
        deduped = dedup_by_case(rows)[:5]
        top5_cases = [case_tag_to_id(r[0]) for r in deduped]
        top1 = top5_cases[0] if top5_cases else None
        top3 = set(top5_cases[:3])
        top5 = set(top5_cases)

        expected_set = set(expected)
        top1_hit = top1 in expected_set
        top3_hit = bool(top3 & expected_set)
        top5_hit = bool(top5 & expected_set)
        top1_dist = deduped[0][4] if deduped else None
        results.append((group, pid, query, expected, deduped, top1_hit, top3_hit, top5_hit, top1_dist, top5_cases, notes))

    # Per-query report
    print("\n" + "=" * 90)
    print("PER-QUERY RESULTS")
    print("=" * 90)
    for r in results:
        group, pid, query, expected, deduped, t1, t3, t5, dist, top5_ids, notes = r
        flag = "✅" if t1 else ("🟡" if t3 else ("🟠" if t5 else "❌"))
        print(f"\n{flag} [{group}#{pid}] {notes}")
        print(f"   Q: {query[:100]}")
        print(f"   expected case_id(s): {expected}")
        print(f"   top-5 retrieved:     {top5_ids}  (top-1 dist={dist:.3f})" if dist else f"   top-5: {top5_ids}")
        print(f"   top-1 hit={t1}   top-3 hit={t3}   top-5 hit={t5}")
        # show titles of top-3
        for i, row in enumerate(deduped[:3], 1):
            ct = row[0]
            title = row[5][:60] if row[5] else ""
            d = row[4]
            print(f"     {i}. dist={d:.3f}  {ct}  {title}")

    # Aggregate
    n = len(results)
    t1_count = sum(1 for r in results if r[5])
    t3_count = sum(1 for r in results if r[6])
    t5_count = sum(1 for r in results if r[7])

    print("\n" + "=" * 90)
    print("AGGREGATE COVERAGE")
    print("=" * 90)
    print(f"  Total queries: {n}")
    print(f"  Top-1 hit rate: {t1_count}/{n} = {t1_count/n*100:.0f}%")
    print(f"  Top-3 hit rate: {t3_count}/{n} = {t3_count/n*100:.0f}%")
    print(f"  Top-5 hit rate: {t5_count}/{n} = {t5_count/n*100:.0f}%")

    print("\nBy group:")
    for g in ("G1", "EX", "SO"):
        gr = [r for r in results if r[0] == g]
        if not gr:
            continue
        t1g = sum(1 for r in gr if r[5])
        t3g = sum(1 for r in gr if r[6])
        t5g = sum(1 for r in gr if r[7])
        print(f"  {g}: {len(gr)} queries — top1={t1g}/{len(gr)}  top3={t3g}/{len(gr)}  top5={t5g}/{len(gr)}")

    cur.close()
    conn.close()


if __name__ == "__main__":
    main()
