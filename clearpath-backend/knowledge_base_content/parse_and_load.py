"""
Parse edge_cases_v1.md + cases_v2.md into structured rows,
insert into knowledge_base table.

Schema mapping:
  case_id (#N)       → tags
  case_title         → subtopic (truncated to 100)
  category           → 'rag_edge_case'  (v1)  /  'rag_basic'  (v2 #101-130)  /  'rag_pain'  (v2 #131-150)
  topic              → derived from content section (immigration_status_driving, insurance, etc.)
  Official Rules     → official_rule
  Practical Reality  → tips
  Recommendations    → steps
  Sources            → source_url (first) + sources (jsonb array)
  full case text     → content (for redundant retrieval coverage)
  one-line summary   → summary
"""
import re
import json
import psycopg2

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)

V1 = "knowledge_base_content/edge_cases_v1.md"
V2 = "knowledge_base_content/cases_v2.md"

# topic taxonomy: assign each case_id its topic
TOPIC_MAP = {
    # v1 edge cases
    2: "immigration_status_driving",
    3: "immigration_status_driving",
    6: "licence_exchange",
    10: "licence_exchange",
    15: "immigration_status_driving",
    16: "immigration_status_driving",
    18: "car_financing",
    20: "car_financing",
    24: "car_disposal",
    26: "used_car_purchase",
    32: "auto_insurance",
    33: "auto_insurance",
    34: "auto_insurance",
    38: "auto_insurance",
    42: "auto_insurance",
    46: "legal_consequences",
    47: "legal_consequences",
    51: "cross_province_combo",
    53: "immigration_status_driving",
    55: "legal_consequences",
    # v2 basic
    101: "licence_basics", 102: "licence_basics", 103: "licence_basics",
    104: "licence_basics", 105: "licence_basics", 106: "licence_basics",
    107: "licence_basics", 108: "licence_basics", 109: "licence_basics",
    110: "licence_basics",
    111: "immigration_paperwork", 112: "immigration_paperwork",
    113: "immigration_paperwork", 114: "immigration_paperwork",
    115: "immigration_paperwork", 116: "immigration_paperwork",
    117: "insurance_basics", 118: "insurance_basics",
    119: "insurance_basics", 120: "insurance_basics",
    121: "car_purchase_basics", 122: "car_purchase_basics",
    123: "car_purchase_basics", 124: "car_purchase_basics",
    125: "car_purchase_basics",
    126: "driving_record", 127: "driving_record", 128: "driving_record",
    129: "cross_province", 130: "international_driving_permit",
    # v2 pain
    131: "licence_pain", 132: "licence_pain", 133: "licence_pain",
    134: "licence_pain", 135: "licence_pain",
    136: "insurance_pain", 137: "insurance_pain", 138: "insurance_pain",
    139: "insurance_pain", 140: "insurance_pain",
    141: "car_purchase_pain", 142: "car_purchase_pain", 143: "car_purchase_pain",
    144: "car_purchase_pain", 145: "car_purchase_pain",
    146: "car_financing_pain", 147: "car_financing_pain", 148: "car_financing_pain",
    149: "car_financing_pain", 150: "car_financing_pain",
}


def category_for(case_id: int) -> str:
    if case_id < 100:
        return "rag_edge_case"
    if 100 < case_id < 131:
        return "rag_basic"
    return "rag_pain"


def parse_cases(path: str):
    """
    Split a markdown file into individual cases.
    A case starts at a line matching:  ## Case #N  or  ## Case N: ...  or  # Case #N
    """
    with open(path, encoding="utf-8") as f:
        text = f.read()

    # Find every heading like "## Case #N" or "## Case N" or "# Case #N"
    pattern = re.compile(r"^#{1,3}\s*Case\s*#?(\d+)\s*[:\-—]?\s*(.*)$", re.MULTILINE)
    matches = list(pattern.finditer(text))

    cases = []
    for i, m in enumerate(matches):
        case_id = int(m.group(1))
        title = m.group(2).strip()
        start = m.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(text)
        body = text[start:end].strip()
        cases.append((case_id, title, body))
    return cases


def extract_section(body: str, marker: str) -> str:
    """
    Extract content between a 【marker】 line and the next ##/【 boundary.
    Accepts both 【...】 patterns and ## subheaders.
    """
    pattern = re.compile(
        rf"【{re.escape(marker)}】[^\n]*\n(.*?)(?=\n##|\n【|\n---|\Z)",
        re.DOTALL,
    )
    m = pattern.search(body)
    return m.group(1).strip() if m else ""


def extract_sources(body: str) -> list:
    """Pull URLs from a Sources or ### Sources block."""
    pattern = re.compile(r"###?\s*Sources\s*\n(.*?)(?=\n##|\n---|\Z)", re.DOTALL)
    m = pattern.search(body)
    if not m:
        return []
    block = m.group(1)
    urls = re.findall(r"https?://\S+", block)
    # strip trailing punctuation
    cleaned = [u.rstrip(").,;") for u in urls]
    # dedupe preserving order
    seen, out = set(), []
    for u in cleaned:
        if u not in seen:
            seen.add(u)
            out.append(u)
    return out


def build_summary(body: str, title: str, official: str, tips: str) -> str:
    """First sentence from official_rule or a snippet of body if missing."""
    base = official or tips or body
    # strip markdown headers
    base = re.sub(r"^#+\s.*$", "", base, flags=re.MULTILINE)
    base = base.strip()
    # take first paragraph
    para = base.split("\n\n")[0]
    para = re.sub(r"\s+", " ", para).strip()
    if len(para) > 400:
        para = para[:400] + "..."
    return f"{title}. {para}" if title else para


def main():
    all_cases = []
    for path in (V1, V2):
        for cid, title, body in parse_cases(path):
            official = extract_section(body, "官方规则")
            reality = extract_section(body, "实际情况")
            recs = extract_section(body, "ClearPath建议")
            sources = extract_sources(body)
            summary = build_summary(body, title, official, reality)
            topic = TOPIC_MAP.get(cid, "uncategorized")
            category = category_for(cid)
            row = dict(
                case_id=cid,
                title=title,
                topic=topic,
                category=category,
                subtopic=title[:100],
                content=body,            # full markdown — best raw text for embedding
                official_rule=official,
                tips=reality,
                steps=recs,
                source_url=sources[0] if sources else None,
                sources=json.dumps(sources),
                tags=f"case_{cid}",
                summary=summary,
            )
            all_cases.append(row)

    print(f"Parsed {len(all_cases)} cases total.")
    # distribution
    from collections import Counter
    by_cat = Counter(r["category"] for r in all_cases)
    by_topic = Counter(r["topic"] for r in all_cases)
    print("By category:", dict(by_cat))
    print()
    print("By topic:")
    for t, n in sorted(by_topic.items(), key=lambda x: -x[1]):
        print(f"  {n:3d}  {t}")

    # Insert
    conn = psycopg2.connect(**DB)
    cur = conn.cursor()

    # First, clean any prior loads of these case_ids
    case_ids = [r["case_id"] for r in all_cases]
    tag_list = [f"case_{cid}" for cid in case_ids]
    cur.execute(
        "DELETE FROM knowledge_base WHERE tags = ANY(%s)",
        (tag_list,)
    )
    print(f"\nCleaned {cur.rowcount} pre-existing rows with our tags.")

    inserted = 0
    for r in all_cases:
        cur.execute("""
            INSERT INTO knowledge_base
                (category, topic, subtopic, content, source_url, tags,
                 summary, official_rule, tips, steps, sources)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
        """, (
            r["category"], r["topic"], r["subtopic"], r["content"],
            r["source_url"], r["tags"], r["summary"],
            r["official_rule"], r["tips"], r["steps"], r["sources"],
        ))
        inserted += 1
    conn.commit()
    cur.close()
    conn.close()
    print(f"\nInserted {inserted} rows into knowledge_base.")


if __name__ == "__main__":
    main()
