/**
 * attemptLog.js — Rolling log of every answered question (localStorage: 'cp_attempt_log')
 *
 * One entry per answer across QuizPage AND MockTestPage:
 *   { qid, type: 'road_sign' | 'other', correct, ts }
 *
 * Capped at 500 entries FIFO. Powers the readiness estimate (readiness.js),
 * which only ever looks at the most recent attempts per section.
 */

const KEY = 'cp_attempt_log'
const CAP = 500

export function getAttemptLog() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] }
}

export function appendAttempt(q, correct) {
  if (!q || q.id == null) return
  try {
    const log = getAttemptLog()
    log.push({
      qid: q.id,
      type: q.type === 'road_sign' ? 'road_sign' : 'other',
      correct: !!correct,
      ts: Date.now(),
    })
    while (log.length > CAP) log.shift()
    localStorage.setItem(KEY, JSON.stringify(log))
  } catch {}
}
