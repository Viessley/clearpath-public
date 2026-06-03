"""
Comprehensive audit of knowledge_base + knowledge_chunks tables.
Surfaces any data bugs that should be fixed.
"""
import psycopg2
import re
import json

DB = dict(
    host="aws-1-ca-central-1.pooler.supabase.com",
    port=6543,
    dbname="postgres",
    user="postgres.psqntujrvsotqsqpujwi",
    password="Wzd080822Fat925",
)


def main():
    conn = psycopg2.connect(**DB)
    cur = conn.cursor()
    bugs = []

    # ── 1. Pull all our rag_* rows ───────────────────────────────
    cur.execute("""
        SELECT id, tags, category, topic, subtopic, summary,
               official_rule, tips, steps, content, source_url, sources
        FROM knowledge_base
        WHERE category LIKE 'rag_%%'
        ORDER BY id
    """)
    rows = cur.fetchall()
    print(f"Audit: {len(rows)} rag_* rows in knowledge_base")
    print()

    by_tag = {}

    # ── 2. Per-row content checks ───────────────────────────────
    for r in rows:
        kb_id, tag, cat, topic, sub, summ, off, tips, steps, content, url, sources = r
        if tag in by_tag:
            bugs.append(("DUPLICATE_TAG", kb_id, tag, f"Tag {tag} appears twice (kb_id {by_tag[tag]} and {kb_id})"))
        by_tag[tag] = kb_id

        case_id_match = re.match(r"^case_(\d+)$", tag or "")
        if not case_id_match:
            bugs.append(("BAD_TAG", kb_id, tag, f"Tag '{tag}' doesn't match case_N pattern"))
        case_id = int(case_id_match.group(1)) if case_id_match else None

        # length checks
        if not off or len(off.strip()) < 50:
            bugs.append(("SHORT_OFFICIAL", kb_id, tag, f"official_rule is {len(off or '')} chars"))
        if not tips or len(tips.strip()) < 50:
            bugs.append(("SHORT_TIPS", kb_id, tag, f"tips (实际情况) is {len(tips or '')} chars"))
        if not steps or len(steps.strip()) < 50:
            bugs.append(("SHORT_STEPS", kb_id, tag, f"steps (ClearPath建议) is {len(steps or '')} chars"))
        if not summ or len(summ.strip()) < 20:
            bugs.append(("SHORT_SUMMARY", kb_id, tag, f"summary is {len(summ or '')} chars"))
        if not content or len(content) < 200:
            bugs.append(("SHORT_CONTENT", kb_id, tag, f"content is {len(content or '')} chars"))
        if not url:
            bugs.append(("MISSING_URL", kb_id, tag, "source_url is NULL"))

        # title sanity: subtopic shouldn't end in "-" or "—" or be obviously truncated
        if sub and (sub.endswith("-") or sub.endswith("—") or len(sub) > 90 and not sub.endswith((".", "?", ")"))):
            bugs.append(("TRUNCATED_TITLE", kb_id, tag, f"subtopic '{sub}' looks truncated"))

        # sources jsonb sanity
        if sources is None or sources == "[]" or sources == []:
            bugs.append(("EMPTY_SOURCES", kb_id, tag, "sources jsonb is empty"))

        # detect swapped fields (heuristic: tips section text starts with "###" or "1." — suggests it might be recs)
        if tips and tips.lstrip().startswith(("###", "1.", "* ", "- ")) and not tips.lstrip().startswith(("- The", "- Most", "- Many", "- This")):
            # likely a recommendation, not reality
            if "recommend" in tips.lower()[:200] or tips.lstrip().startswith("1. "):
                bugs.append(("POSSIBLE_SWAP", kb_id, tag, "tips field looks like recommendations"))

        # detect very stale year mentions
        if re.search(r"\b201[5-9]\b", off or "") or re.search(r"\b201[5-9]\b", tips or ""):
            bugs.append(("STALE_YEAR", kb_id, tag, "mentions year 2015-2019, may be outdated"))

        # detect topic/category mismatch
        if cat == "rag_basic" and (case_id is None or not (100 < case_id <= 130 or case_id in (151, 152, 154))):
            bugs.append(("CATEGORY_MISMATCH", kb_id, tag, f"category rag_basic for case_id {case_id}"))
        if cat == "rag_pain" and (case_id is None or not (130 < case_id <= 150)):
            bugs.append(("CATEGORY_MISMATCH", kb_id, tag, f"category rag_pain for case_id {case_id}"))

    # ── 3. Chunk-side checks ─────────────────────────────────────
    cur.execute("""
        SELECT kb.id, kb.tags, COUNT(c.id)
        FROM knowledge_base kb
        LEFT JOIN knowledge_chunks c ON c.knowledge_base_id = kb.id
        WHERE kb.category LIKE 'rag_%%'
        GROUP BY kb.id, kb.tags
        HAVING COUNT(c.id) != 3
        ORDER BY kb.id
    """)
    odd = cur.fetchall()
    for kb_id, tag, cnt in odd:
        bugs.append(("CHUNK_COUNT", kb_id, tag, f"has {cnt} chunks (expected 3)"))

    # ── 4. Find chunks pointing to nothing or orphaned ────────────
    cur.execute("""
        SELECT c.id, c.knowledge_base_id
        FROM knowledge_chunks c
        LEFT JOIN knowledge_base kb ON kb.id = c.knowledge_base_id
        WHERE kb.id IS NULL
    """)
    for chunk_id, kb_id in cur.fetchall():
        bugs.append(("ORPHAN_CHUNK", chunk_id, None, f"chunk {chunk_id} points to non-existent kb_id {kb_id}"))

    # ── 5. Look for case_id gaps in our intended set ──────────────
    intended = set([2, 3, 6, 10, 15, 16, 18, 20, 24, 26, 32, 33, 34, 38, 42, 46, 47, 51, 53, 55] +
                   list(range(101, 131)) + list(range(131, 151)) + [151, 152, 153, 154, 155])
    present = set()
    for tag in by_tag:
        m = re.match(r"^case_(\d+)$", tag or "")
        if m:
            present.add(int(m.group(1)))
    missing = intended - present
    extra = present - intended
    for cid in sorted(missing):
        bugs.append(("MISSING_CASE", None, f"case_{cid}", "expected case not in DB"))
    for cid in sorted(extra):
        bugs.append(("UNEXPECTED_CASE", None, f"case_{cid}", "case in DB but not in intended set"))

    # ── 6. Specific check: investigate why #46 came up for address-change query ───
    print("=" * 80)
    print("DEEP DIVE: case_46 vs case_134 chunk overlap")
    print("=" * 80)
    cur.execute("""
        SELECT c.content
        FROM knowledge_chunks c
        JOIN knowledge_base kb ON kb.id = c.knowledge_base_id
        WHERE kb.tags = 'case_46'
        ORDER BY c.source_label
    """)
    print("\n--- case_46 chunks ---")
    for r in cur.fetchall():
        text = r[0][:400]
        print(text + "...")
        print()
    cur.execute("""
        SELECT c.content
        FROM knowledge_chunks c
        JOIN knowledge_base kb ON kb.id = c.knowledge_base_id
        WHERE kb.tags = 'case_134'
        ORDER BY c.source_label
    """)
    print("\n--- case_134 chunks ---")
    for r in cur.fetchall():
        text = r[0][:400]
        print(text + "...")
        print()

    # ── 7. Print report ─────────────────────────────────────────
    print()
    print("=" * 80)
    print(f"AUDIT REPORT — {len(bugs)} issues found")
    print("=" * 80)
    from collections import Counter
    by_kind = Counter(b[0] for b in bugs)
    print("\nBy bug type:")
    for kind, n in by_kind.most_common():
        print(f"  {n:3d}  {kind}")
    print()
    for kind, kb_id, tag, msg in bugs:
        print(f"  [{kind}] kb_id={kb_id} tag={tag} — {msg}")

    cur.close()
    conn.close()


if __name__ == "__main__":
    main()
