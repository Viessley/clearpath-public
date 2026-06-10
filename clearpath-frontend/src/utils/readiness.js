/**
 * readiness.js — "How far am I from passing?" estimates for the Study Mode strip
 *
 * Sections: signs (type=road_sign) vs rules (everything else).
 * Accuracy is computed over the LAST 40 attempts of that section (rolling
 * window from cp_attempt_log) so old history can't drag the number forever.
 *
 * Status per section:
 *   < 40 attempts  → 'warming'  (show progress toward 40, never a percentage)
 *   >= 40 attempts → 'estimate' (show percentage + encouragement tier)
 *
 * Topic coverage deliberately avoids the raw question count (558 scares
 * people): a topic counts as covered once the user has met at least 3 of its
 * questions (or all of them for tiny topics).
 */

import { getAttemptLog } from './attemptLog'
import { getQStats } from './quizStats'
import { TOPIC_TOTALS } from './studyProgress'

export const READINESS_WINDOW = 40
export const PASS_PCT = 80

export function getReadiness() {
  const log = getAttemptLog()
  const section = (match) => {
    const items = log.filter(match).slice(-READINESS_WINDOW)
    const answered = items.length
    const correct = items.filter(a => a.correct).length
    return {
      answered,
      accuracy: answered > 0 ? Math.round((correct / answered) * 100) : 0,
      status: answered >= READINESS_WINDOW ? 'estimate' : 'warming',
    }
  }
  return {
    signs: section(a => a.type === 'road_sign'),
    rules: section(a => a.type !== 'road_sign'),
  }
}

// Encouragement tier for a confident estimate — honest about the gap, never grim
export function readinessLine(label, accuracy) {
  if (accuracy >= PASS_PCT) return `${label}: past the pass line. The examiner should be nervous.`
  if (accuracy >= 70) return `${label}: so close the pass line can hear you breathing.`
  if (accuracy >= 55) return `${label}: real progress — ${PASS_PCT - accuracy} points from the pass line.`
  if (accuracy >= 40) return `${label}: on the right road. Wrong lane sometimes, but the right road.`
  return `${label}: everyone starts somewhere. You just did.`
}

export function ringColor(accuracy) {
  if (accuracy >= PASS_PCT) return '#4caf82'
  if (accuracy >= 70) return '#f59e0b'
  return '#9aa0a6'
}

// { covered, total } — topics where the user has met >=3 questions
export function getTopicCoverage() {
  const stats = getQStats()
  const seenByTag = {}
  Object.values(stats).forEach(s => {
    const tag = s?.data?.topicTag
    if (!tag) return
    seenByTag[tag] = (seenByTag[tag] || 0) + 1
  })
  const tags = Object.keys(TOPIC_TOTALS)
  const covered = tags.filter(t =>
    (seenByTag[t] || 0) >= Math.min(3, TOPIC_TOTALS[t] || 3)
  ).length
  return { covered, total: tags.length }
}

// Top chapters that most need review: [{ chapter, seen, wrongQs, totalWrong }]
// Only chapters with at least 2 total wrongs qualify — one slip isn't a weak spot.
export function getWeakSpots(limit = 3) {
  const stats = getQStats()
  const map = {}
  Object.values(stats).forEach(s => {
    const ch = s?.data?.handbookChapter
    if (!ch) return
    if (!map[ch]) map[ch] = { chapter: ch, seen: 0, wrongQs: 0, totalWrong: 0 }
    map[ch].seen += 1
    if (s.wrong >= 1) {
      map[ch].wrongQs += 1
      map[ch].totalWrong += s.wrong
    }
  })
  return Object.values(map)
    .filter(c => c.totalWrong >= 2)
    .sort((a, b) => b.totalWrong - a.totalWrong)
    .slice(0, limit)
}
