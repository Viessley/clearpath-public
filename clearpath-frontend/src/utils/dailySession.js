/**
 * dailySession.js — "Today's practice": two 7-question groups per local day
 *
 * State (localStorage):
 *   cp_daily_session       { date:'YYYY-MM-DD', signs:{ids,done,score,total}, rules:{...} }
 *   cp_daily_queue_<group> composed question snapshots the quiz runner reads
 *   cp_daily_last          { date, accuracy, prevAccuracy } — last completed day
 *   cp_daily_badge         { kind:'medal'|'flame', date } — shown until re-settled
 *
 * Pool logic switches on TOTAL questions ever answered (sum of qStats attempts):
 *   < 60  → public most-missed pool: curated tags (exam_traps, police_favorites,
 *           newcomer_traps, top20_must_know), sampled; signs group keeps only
 *           road_sign questions and falls back to random signs
 *   >= 60 → personalized per group: up to 3 from the mistake bank (highest
 *           wrong count), up to 2 due-for-review (the backend serves due
 *           questions first for logged-in users; guests skip), the rest
 *           never-seen questions of that type, random fill as last resort
 */

import { getQStats } from './quizStats'
import { getMistakeBank } from './mistakeBank'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'
export const DAILY_GROUP_SIZE = 7
const PERSONAL_THRESHOLD = 60
const SESSION_KEY = 'cp_daily_session'
const LAST_KEY = 'cp_daily_last'
const BADGE_KEY = 'cp_daily_badge'

function todayStr() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback } catch { return fallback }
}

export function getDailySession() {
  let s = readJSON(SESSION_KEY, null)
  if (!s || s.date !== todayStr()) {
    s = {
      date: todayStr(),
      signs: { ids: [], done: false, score: null, total: DAILY_GROUP_SIZE },
      rules: { ids: [], done: false, score: null, total: DAILY_GROUP_SIZE },
    }
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)) } catch {}
  }
  return s
}

export function totalAnswered() {
  return Object.values(getQStats()).reduce((n, s) => n + (s?.attempts || 0), 0)
}

export function isPersonalized() {
  return totalAnswered() >= PERSONAL_THRESHOLD
}

export function dailyTagline() {
  return isPersonalized()
    ? "Your usual suspects. We've been taking notes."
    : 'The questions 90% of drivers get wrong. Your turn.'
}

async function fetchQs(params) {
  try {
    const res = await fetch(`${API_BASE}/questions?${params}`)
    const data = await res.json()
    return Array.isArray(data) ? data : []
  } catch { return [] }
}

const isSign = q => (q?.type || null) === 'road_sign'

// Shuffle-sample n unique-by-id questions, skipping excluded ids
function sample(arr, n, excludeIds = new Set()) {
  const seen = new Set(excludeIds)
  const uniq = []
  for (const q of arr) {
    if (!q || q.id == null || seen.has(q.id)) continue
    seen.add(q.id)
    uniq.push(q)
  }
  for (let i = uniq.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[uniq[i], uniq[j]] = [uniq[j], uniq[i]]
  }
  return uniq.slice(0, Math.max(n, 0))
}

// Compose, persist and return the queue for 'signs' | 'rules'
export async function composeDailyQueue(group) {
  const userId = localStorage.getItem('userId') ? parseInt(localStorage.getItem('userId')) : null
  const wantSign = group === 'signs'
  const type = wantSign ? 'road_sign' : 'road_rule'
  const matches = q => (wantSign ? isSign(q) : !isSign(q))
  let picked = []
  const ids = () => new Set(picked.map(q => q.id))

  if (!isPersonalized()) {
    const pools = (await Promise.all(
      ['exam_traps', 'police_favorites', 'newcomer_traps', 'top20_must_know']
        .map(tag => fetchQs(`limit=30&topicTag=${tag}`))
    )).flat()
    picked = sample(pools.filter(matches), DAILY_GROUP_SIZE)
    if (picked.length < DAILY_GROUP_SIZE) {
      const extra = await fetchQs(`limit=20&type=${type}`)
      picked = picked.concat(sample(extra.filter(matches), DAILY_GROUP_SIZE - picked.length, ids()))
    }
  } else {
    const stats = getQStats()
    const mistakes = getMistakeBank()
      .filter(m => (wantSign ? m.type === 'road_sign' : m.type !== 'road_sign'))
      .slice(0, 3)
      .map(m => stats[m.id]?.data)
      .filter(q => q && q.question)
    picked = sample(mistakes, 3)

    if (userId) {
      // Backend serves due-for-review questions first for logged-in users
      const due = await fetchQs(`limit=2&type=${type}&userId=${userId}`)
      picked = picked.concat(sample(due.filter(matches), 2, ids()))
    }

    const fresh = await fetchQs(`limit=30&type=${type}`)
    const neverSeen = fresh.filter(q => matches(q) && !stats[q.id])
    picked = picked.concat(sample(neverSeen, DAILY_GROUP_SIZE - picked.length, ids()))
    if (picked.length < DAILY_GROUP_SIZE) {
      picked = picked.concat(sample(fresh.filter(matches), DAILY_GROUP_SIZE - picked.length, ids()))
    }
  }

  picked = picked.slice(0, DAILY_GROUP_SIZE)
  try { localStorage.setItem(`cp_daily_queue_${group}`, JSON.stringify(picked)) } catch {}
  const session = getDailySession()
  session[group] = { ...session[group], ids: picked.map(q => q.id) }
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)) } catch {}
  return picked
}

export function getDailyQueue(group) {
  return readJSON(`cp_daily_queue_${group}`, [])
}

// Write back a finished run; the best score of the day sticks.
// When both groups are done, settle today's badge against the previous
// completed day: better accuracy → 'medal', otherwise → 'flame'.
export function markDailyDone(group, score, total) {
  const session = getDailySession()
  const g = session[group] || { ids: [] }
  g.done = true
  g.total = total
  g.score = g.score == null ? score : Math.max(g.score, score)
  session[group] = g
  try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)) } catch {}

  if (!session.signs.done || !session.rules.done) return

  const totalQ = (session.signs.total || 0) + (session.rules.total || 0)
  if (totalQ === 0) return
  const acc = (session.signs.score + session.rules.score) / totalQ

  const last = readJSON(LAST_KEY, null)
  // Baseline = the most recent day BEFORE today (kept as prevAccuracy on redos)
  const baseline = last
    ? (last.date === session.date ? last.prevAccuracy : last.accuracy)
    : null

  if (typeof baseline === 'number') {
    const kind = acc > baseline ? 'medal' : 'flame'
    try { localStorage.setItem(BADGE_KEY, JSON.stringify({ kind, date: session.date })) } catch {}
  }
  const accuracy = last && last.date === session.date ? Math.max(last.accuracy, acc) : acc
  try {
    localStorage.setItem(LAST_KEY, JSON.stringify({
      date: session.date,
      accuracy,
      prevAccuracy: typeof baseline === 'number' ? baseline : null,
    }))
  } catch {}
}

// { kind: 'medal' | 'flame', date } or null — stays lit until the next settle
export function getDailyBadge() {
  const b = readJSON(BADGE_KEY, null)
  return b && b.kind ? b : null
}
