/**
 * quizReports.js — G1 quiz session report store
 *
 * localStorage key: 'cp_g1_quiz_reports'
 * NOTE: this is the *G1 quiz* report store — distinct from any general
 * "ClearPath report". Every report carries kind: 'G1_QUIZ'.
 *
 * Report shape:
 * { id, kind: 'G1_QUIZ', date (ISO), runOfDay, mode, type, topicTag,
 *   score, total, accuracy, durationSec,
 *   wrongQuestions: [{ id, question, selected, correct, handbookChapter, topicTag, imageUrl,
 *                      mtoQuote, mtoPage, officialRule, plainExplanation }],
 *     — selected/correct are full option TEXT ("B. Stop fully"); selected null ⇒ skipped/timeout/see-answer.
 *     Older saved reports may lack the quote/explanation fields; renderers must treat them as optional.
 *   chapterBreakdown: [{ chapter, total, wrong }],
 *   summary: string }
 */

const LS_KEY = 'cp_g1_quiz_reports'
const MAX_REPORTS = 50

export function getQuizReports() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LS_KEY) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function persist(reports) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(reports)) } catch {}
}

function localDateKey(isoDate) {
  const d = new Date(isoDate)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Appends a report. Fills in id, kind, date, runOfDay. Caps at MAX_REPORTS (drops oldest).
export function saveQuizReport(report) {
  const reports = getQuizReports()
  const nowIso = new Date().toISOString()
  const todayKey = localDateKey(nowIso)
  const runOfDay = reports.filter(r => localDateKey(r.date) === todayKey).length + 1

  const full = {
    id: `g1r_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    kind: 'G1_QUIZ',
    date: nowIso,
    runOfDay,
    ...report,
  }

  const next = [...reports, full].slice(-MAX_REPORTS)
  persist(next)
  return full
}

export function deleteQuizReport(id) {
  persist(getQuizReports().filter(r => r.id !== id))
}

// ── Report-building helpers (used by QuizPage on the results screen) ──────

// Group answered questions by handbookChapter → [{ chapter, total, wrong }]
export function buildChapterBreakdown(answeredQuestions, wrongQuestions) {
  const wrongIds = new Set(wrongQuestions.map(w => w.id))
  const map = {}
  answeredQuestions.forEach(q => {
    const ch = q.handbookChapter || 'Uncategorized'
    if (!map[ch]) map[ch] = { chapter: ch, total: 0, wrong: 0 }
    map[ch].total += 1
    if (wrongIds.has(q.id)) map[ch].wrong += 1
  })
  return Object.values(map).sort((a, b) => b.wrong - a.wrong)
}

// Plain-English summary: chapters with mistakes, strongest/weakest area, study tip.
export function buildSummary({ score, total, chapterBreakdown }) {
  const pct = total > 0 ? Math.round((score / total) * 100) : 0
  const parts = [`You scored ${score}/${total} (${pct}%).`]

  const withMistakes = chapterBreakdown.filter(c => c.wrong > 0)
  const clean = chapterBreakdown.filter(c => c.wrong === 0)

  if (withMistakes.length === 0) {
    parts.push('No mistakes — every chapter covered this session was solid. Keep it up!')
    return parts.join(' ')
  }

  parts.push(
    'Mistakes were in: ' +
    withMistakes.map(c => `${c.chapter} (${c.wrong}/${c.total} wrong)`).join(', ') + '.'
  )

  if (clean.length > 0) {
    const strongest = [...clean].sort((a, b) => b.total - a.total)[0]
    parts.push(`Strongest area: ${strongest.chapter} (${strongest.total}/${strongest.total} correct).`)
  }
  const weakest = withMistakes[0] // already sorted by wrong count desc
  parts.push(`Weakest area: ${weakest.chapter}.`)

  const toReview = withMistakes.map(c => c.chapter)
  parts.push(
    toReview.length === 1
      ? `Study tip: review "${toReview[0]}" in the MTO handbook before your next run.`
      : `Study tip: review these handbook chapters before your next run — ${toReview.join(', ')}.`
  )
  return parts.join(' ')
}
