/**
 * drillSet.js — "Worth a second look" set (the questions that keep coming back)
 *
 * Built live from qStats, deliberately anxiety-proof:
 *   - capped at 13 questions (the badge number never grows past 13, and
 *     never shows the user's total mistake count)
 *   - EASIEST WINS FIRST: questions the user is closest to clearing lead
 *     the set — one more correct answer needed, then fewest wrongs, then
 *     sign questions before rules before scenarios. Hard knots sink to the
 *     bottom and only surface once the quick wins are cleared.
 *   - a question LEAVES the set after 2 correct answers in a row since its
 *     last wrong — the number visibly shrinks as the user improves
 *   - empty set → callers hide the section entirely
 */

import { getQStats } from './quizStats'

export const DRILL_CAP = 13
const EXIT_STREAK = 2

const TYPE_RANK = { road_sign: 0, road_rule: 1 }
const typeRank = s => TYPE_RANK[s?.data?.type] ?? 2   // scenarios and unknowns last

// Question snapshots ready for the quiz runner, easiest to clear first
export function getDrillSet() {
  const stats = getQStats()
  return Object.values(stats)
    .filter(s =>
      s && s.wrong >= 1 &&
      (s.correctStreak || 0) < EXIT_STREAK &&
      s.data && s.data.question
    )
    .sort((a, b) =>
      ((b.correctStreak || 0) - (a.correctStreak || 0)) ||   // one correct away first
      (a.wrong - b.wrong) ||                                  // fewest wrongs next
      (typeRank(a) - typeRank(b))                             // recognition before reasoning
    )
    .slice(0, DRILL_CAP)
    .map(s => s.data)
}

export function getDrillCount() {
  return getDrillSet().length
}
