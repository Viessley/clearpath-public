/**
 * drillSet.js — "Worth a second look" set (the questions that keep coming back)
 *
 * Built live from qStats, deliberately anxiety-proof:
 *   - capped at 13 questions, ranked by wrong count (the badge number never
 *     grows past 13, and never shows the user's total mistake count)
 *   - a question LEAVES the set after 2 correct answers in a row since its
 *     last wrong — the number visibly shrinks as the user improves
 *   - empty set → callers hide the section entirely
 */

import { getQStats } from './quizStats'

export const DRILL_CAP = 13
const EXIT_STREAK = 2

// Question snapshots ready for the quiz runner, worst offenders first
export function getDrillSet() {
  const stats = getQStats()
  return Object.values(stats)
    .filter(s =>
      s && s.wrong >= 1 &&
      (s.correctStreak || 0) < EXIT_STREAK &&
      s.data && s.data.question
    )
    .sort((a, b) => (b.wrong - a.wrong) || ((b.lastWrongAt || 0) - (a.lastWrongAt || 0)))
    .slice(0, DRILL_CAP)
    .map(s => s.data)
}

export function getDrillCount() {
  return getDrillSet().length
}
