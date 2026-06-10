/**
 * mistakeBank.js — Cumulative "Mistake Bank" built from qStats
 *
 * Reads the silent per-question tracking store ('qStats', see quizStats.js)
 * and merges every question the user has EVER answered wrong, across all
 * practice sessions since day one.
 *
 * Old qStats entries may predate snapshot fields (mtoQuote/mtoPage/
 * officialRule/topicTag) — every field here is read defensively.
 */

import { getQStats } from './quizStats'

// Every question with at least one wrong answer, merged across all sessions.
// Sorted: wrong count desc, then wrong rate desc.
export function getMistakeBank() {
  const stats = getQStats()
  return Object.entries(stats)
    .filter(([, s]) => s && s.wrong >= 1)
    .map(([id, s]) => {
      const d = s.data || {}
      const attempts = s.attempts || 0
      return {
        id: d.id ?? id,
        question: d.question || null,
        type: s.type || d.type || null,
        imageUrl: d.imageUrl || null,
        handbookChapter: d.handbookChapter || null,
        topicTag: d.topicTag || null,
        attempts,
        wrong: s.wrong,
        wrongRate: attempts > 0 ? s.wrong / attempts : 0,
        lastWrongAt: s.lastWrongAt || null,
        correctOption: d.correctOption || null,
        options: {
          A: d.optionA || null,
          B: d.optionB || null,
          C: d.optionC || null,
          D: d.optionD || null,
        },
        plainExplanation: d.plainExplanation || null,
        mtoQuote: d.mtoQuote || null,
        mtoPage: d.mtoPage || null,
      }
    })
    .sort((a, b) => (b.wrong - a.wrong) || (b.wrongRate - a.wrongRate))
}

// Aggregate the bank by handbook chapter → [{ chapter, totalWrong, questionCount }]
// sorted by totalWrong desc.
export function getWeakChapters() {
  const map = {}
  getMistakeBank().forEach(m => {
    const ch = m.handbookChapter || 'Uncategorized'
    if (!map[ch]) map[ch] = { chapter: ch, totalWrong: 0, questionCount: 0 }
    map[ch].totalWrong += m.wrong
    map[ch].questionCount += 1
  })
  return Object.values(map).sort((a, b) => b.totalWrong - a.totalWrong)
}
