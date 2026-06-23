/**
 * quizStats.js — Silent performance tracking for G1 quiz
 *
 * What it tracks (localStorage key: 'qStats'):
 *   Per-question: attempts, wrong, type, lastSeenAt, full question snapshot
 *
 * What it does NOT do:
 *   - It does not flag on a single wrong answer
 *   - It does not count "wrongs" as the metric — it tracks error RATE over time
 *   - Nothing surfaces to the user until there is enough data to be meaningful
 *
 * Focused practice is flagged when:
 *   attempts >= MIN_SAMPLE  AND  (wrong / attempts) >= ERROR_RATE_THRESHOLD
 */

const LS_KEY = 'qStats'
const MIN_SAMPLE = 4          // need at least 4 encounters before flagging
const ERROR_THRESHOLD = 0.40  // 40%+ wrong rate over those encounters

export function getQStats() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') } catch { return {} }
}

function saveQStats(stats) {
  localStorage.setItem(LS_KEY, JSON.stringify(stats))
}

// Record every attempt — called after every answer (correct or wrong)
export function recordAttempt(q, wasWrong) {
  const stats = getQStats()
  const prev  = stats[q.id] || { attempts: 0, wrong: 0, type: q.type || null }
  stats[q.id] = {
    ...prev,
    attempts:    prev.attempts + 1,
    wrong:       prev.wrong + (wasWrong ? 1 : 0),
    correctStreak: wasWrong ? 0 : (prev.correctStreak || 0) + 1,
    lastSeenAt:  Date.now(),
    lastWrongAt: wasWrong ? Date.now() : (prev.lastWrongAt || null),
    data:        snapQ(q),   // always keep latest snapshot
  }
  saveQStats(stats)
}

function snapQ(q) {
  return {
    id: q.id, question: q.question, type: q.type || null,
    imageUrl: q.imageUrl || null, correctOption: q.correctOption,
    optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD,
    handbookChapter: q.handbookChapter || null,
    plainExplanation: q.plainExplanation || null,
    topicTag: q.topicTag || null,
    confusionKey: q.confusionKey || null,
    officialRule: q.officialRule || null,
    mtoQuote: q.mtoQuote || null,
    mtoPage: q.mtoPage || null,
  }
}

// Questions that statistically warrant focused practice
export function getFocusQuestions() {
  const stats = getQStats()
  return Object.values(stats)
    .filter(s => s.attempts >= MIN_SAMPLE && s.data && (s.wrong / s.attempts) >= ERROR_THRESHOLD)
    .sort((a, b) => (b.wrong / b.attempts) - (a.wrong / a.attempts))   // worst rate first
}

// Category-level stats (road_sign / road_rule / mixed)
export function getCategoryStats() {
  const stats = getQStats()
  const cats  = {}
  Object.values(stats).forEach(s => {
    const t = s.type || 'unknown'
    if (!cats[t]) cats[t] = { attempts: 0, wrong: 0 }
    cats[t].attempts += s.attempts
    cats[t].wrong    += s.wrong
  })
  return cats   // { road_sign: { attempts, wrong }, road_rule: { ... } }
}

// Whether to show the focused-practice prompt on the hub
export function shouldShowFocusPrompt() {
  return getFocusQuestions().length >= 1
}

// Error rate as a 0-100 percentage (capped, for display)
export function errorRate(stat) {
  if (!stat || stat.attempts === 0) return 0
  return Math.round((stat.wrong / stat.attempts) * 100)
}

// Calm colour tier based on error rate — never alarming red
// Green → sky → indigo → deep indigo (calm progression)
export function focusTierStyle(stat) {
  const rate = errorRate(stat)
  if (rate >= 75) return { bg: '#ede9fe', border: '#7c3aed', text: '#4c1d95', label: 'Take a closer look' }
  if (rate >= 55) return { bg: '#e0e7ff', border: '#6366f1', text: '#3730a3', label: 'Worth revisiting'    }
  if (rate >= 40) return { bg: '#e0f2fe', border: '#0284c7', text: '#0c4a6e', label: 'A bit tricky'        }
  return               { bg: '#f0fdf4', border: '#22c55e', text: '#14532d', label: 'Looking good'         }
}
