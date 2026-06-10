import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'
import { getAttemptLog } from '../utils/attemptLog'
import { getReadiness, getWeakSpots, PASS_PCT } from '../utils/readiness'
import { getDrillCount } from '../utils/drillSet'
import { getDailySession, composeDailyQueue, DAILY_GROUP_SIZE } from '../utils/dailySession'

/**
 * Feedback — ONE dynamic page, regenerated from live practice data on every
 * visit. This is the product's voice: a coach who read your week, names the
 * rough spot without judgement, shows you real progress, and points at the
 * next move. Deliberately NOT an archive — no lists of mistakes, no history
 * to scroll, nothing to feel bad about.
 *
 * v1 composes the note from local data with template rules; phase 3 swaps
 * the note body for an AI-written one (Haiku 4.5) behind the same layout.
 * It also primes users for the main-feature Cheatsheet: same card language,
 * same "here's what I noticed → here's your next step" rhythm.
 */

const DAY = 24 * 60 * 60 * 1000
const SESSION_GAP = 30 * 60 * 1000   // 30 min of silence = a new session

function localDate(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function accuracy(items) {
  if (items.length === 0) return null
  return Math.round((items.filter(a => a.correct).length / items.length) * 100)
}

// { sessions, acc7d, trend ('up'|'flat'|'down'|null), streak }
function buildSnapshot(log) {
  const now = Date.now()
  const week = log.filter(a => a.ts >= now - 7 * DAY)
  const prevWeek = log.filter(a => a.ts >= now - 14 * DAY && a.ts < now - 7 * DAY)

  let sessions = 0
  let lastTs = 0
  week.forEach(a => {
    if (a.ts - lastTs > SESSION_GAP) sessions += 1
    lastTs = a.ts
  })

  const acc7d = accuracy(week)
  const accPrev = accuracy(prevWeek)
  let trend = null
  if (acc7d != null && accPrev != null) {
    trend = acc7d - accPrev > 2 ? 'up' : accPrev - acc7d > 2 ? 'down' : 'flat'
  }

  const days = new Set(log.map(a => localDate(a.ts)))
  let streak = 0
  let cursor = days.has(localDate(now)) ? now : now - DAY   // allow "yesterday" anchors
  while (days.has(localDate(cursor))) {
    streak += 1
    cursor -= DAY
  }

  return { sessions, acc7d, trend, streak, weekCount: week.length }
}

// Accuracy climb within a section: second half of its attempts vs first half
function sectionClimb(log, wantSign) {
  const items = log.filter(a => (a.type === 'road_sign') === wantSign)
  if (items.length < 16) return null
  const half = Math.floor(items.length / 2)
  const climb = accuracy(items.slice(half)) - accuracy(items.slice(0, half))
  return climb
}

// Three sentences: name the rough spot kindly → real progress → the road ahead
function buildCoachNote(log, r, weakSpot, drillCount) {
  if (log.length === 0) {
    return "We haven't met yet — I have no data on you, which technically makes you flawless. Do one short run below and I'll have something genuinely useful to say."
  }
  if (log.length < 20) {
    return "Early days — you've started, which is the step most people never take. Keep the runs short and regular; after a few more I'll start spotting your patterns for you."
  }

  const parts = []

  parts.push(weakSpot
    ? `${weakSpot.chapter} tripped you up a few times recently — and honestly, that one trips everyone.`
    : 'No single topic is giving you real trouble right now — your misses are scattered, which is the good kind of miss.')

  const facts = []
  if (r.signs.status === 'estimate' && r.signs.accuracy >= PASS_PCT) facts.push('your signs are already past the pass line')
  if (r.rules.status === 'estimate' && r.rules.accuracy >= PASS_PCT) facts.push('your rules are already past the pass line')
  const signClimb = sectionClimb(log, true)
  const ruleClimb = sectionClimb(log, false)
  if (facts.length < 2 && ruleClimb >= 3) facts.push(`rules climbed ${ruleClimb} points since you started this stretch`)
  if (facts.length < 2 && signClimb >= 3) facts.push(`signs climbed ${signClimb} points since you started this stretch`)
  if (facts.length === 0) facts.push(`you've put in ${log.filter(a => a.ts >= Date.now() - 7 * DAY).length} answers this week — consistency is the whole game`)
  parts.push(`Meanwhile ${facts.join(', and ')}.`)

  parts.push(drillCount > 0
    ? `There are ${drillCount === 1 ? 'a quick win' : 'a few quick wins'} waiting in your second-look pile — clear two or three and today's rough spot stops being a thing. Victory is closer than it looks.`
    : "Nothing is waiting in your second-look pile, so it's pure forward motion from here. Keep the daily runs coming.")

  return parts.join(' ')
}

function Section({ title, accent, children }) {
  return (
    <div style={{
      backgroundColor: 'var(--bg-card)',
      border: `1.5px solid ${accent || 'var(--border-color)'}`,
      borderRadius: 16,
      padding: '16px 16px',
    }}>
      <h3 style={{
        fontSize: 11, fontWeight: 700, color: accent || 'var(--accent)',
        letterSpacing: '0.06em', textTransform: 'uppercase', margin: '0 0 10px',
      }}>
        {title}
      </h3>
      {children}
    </div>
  )
}

function Tile({ value, label, color }) {
  return (
    <div style={{ flex: 1, background: 'var(--bg-page)', borderRadius: 11, padding: '9px 6px', textAlign: 'center' }}>
      <p style={{ margin: 0, fontSize: 17, fontWeight: 700, color: color || 'var(--text-primary)' }}>{value}</p>
      <p style={{ margin: '2px 0 0', fontSize: 9, color: 'var(--text-muted)', lineHeight: 1.3 }}>{label}</p>
    </div>
  )
}

export default function FeedbackPage() {
  const navigate = useNavigate()
  const [log]        = useState(() => getAttemptLog())
  const [r]          = useState(() => getReadiness())
  const [weakSpot]   = useState(() => getWeakSpots(1)[0] || null)
  const [drillCount] = useState(() => getDrillCount())
  const [daily]      = useState(() => getDailySession())
  const [busy, setBusy] = useState(false)

  const snap = buildSnapshot(log)
  const note = buildCoachNote(log, r, weakSpot, drillCount)

  const nextGroup = !daily.signs.done ? 'signs' : !daily.rules.done ? 'rules' : null

  async function startDaily(group) {
    if (busy) return
    setBusy(true)
    const queue = await composeDailyQueue(group)
    if (queue.length === 0) { setBusy(false); return }
    navigate(`/quiz?mode=normal&drill=daily&group=${group}`)
  }

  function goSecondLook() {
    if (!localStorage.getItem('token')) {
      if (window.confirm('Create a free account so your progress on these questions is saved? It takes a minute.')) {
        navigate('/auth')
      }
      return
    }
    navigate('/quiz?mode=normal&drill=mistakes')
  }

  const trendArrow = snap.trend === 'up' ? ' ↗' : snap.trend === 'down' ? ' ·' : snap.trend === 'flat' ? ' →' : ''
  const trendColor = snap.trend === 'up' ? '#4caf82' : undefined

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col" style={{ background: 'var(--bg-page)' }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-3">

        {/* ── [Back]  Feedback ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 2, paddingBottom: 6 }}>
          <button
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
            style={{
              display: 'flex', alignItems: 'center', gap: 3,
              color: 'var(--text-muted)', background: 'none',
              border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 500, padding: 0, flexShrink: 0,
            }}>
            <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15,18 9,12 15,6" />
            </svg>
            Back
          </button>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <p className="font-bold" style={{ margin: 0, fontSize: 16, color: 'var(--text-primary)', lineHeight: 1.25 }}>
              Feedback
            </p>
            <p style={{ margin: 0, fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>
              Your G1 practice, read by your coach
            </p>
          </div>
          <span style={{ width: 38, flexShrink: 0 }} />
        </div>

        {/* ── This week ── */}
        {log.length > 0 && (
          <Section title="This week" accent="var(--border-color)">
            <div style={{ display: 'flex', gap: 8 }}>
              <Tile value={snap.sessions} label={snap.sessions === 1 ? 'session this week' : 'sessions this week'} />
              <Tile
                value={snap.acc7d != null ? `${snap.acc7d}%${trendArrow}` : '—'}
                label="accuracy, last 7 days"
                color={trendColor}
              />
              <Tile value={snap.streak} label={snap.streak === 1 ? 'day streak' : 'day streak'} />
            </div>
          </Section>
        )}

        {/* ── Coach's note ── */}
        <Section title="Coach's note · today" accent="#5B8EA8">
          <p style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.7, margin: 0 }}>
            {note}
          </p>
          <p style={{ fontSize: 10, color: 'var(--text-muted)', margin: '10px 0 0' }}>
            Read from your practice data · refreshes after every session
          </p>
        </Section>

        {/* ── A good next move ── */}
        <Section title="A good next move" accent="var(--accent)">
          <div style={{ display: 'flex', gap: 8 }}>
            {nextGroup && (
              <button onClick={() => startDaily(nextGroup)} disabled={busy}
                style={{
                  flex: 1, textAlign: 'center', cursor: 'pointer',
                  border: '1.5px solid #5B8EA8', borderRadius: 12,
                  background: 'var(--bg-card)', padding: '10px 8px',
                }}>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--section-blue-title)' }}>Today's practice</p>
                <p style={{ margin: '3px 0 0', fontSize: 10, color: 'var(--text-muted)' }}>
                  {busy ? 'Picking questions…' : `${nextGroup === 'signs' ? 'Signs' : 'Rules'} · ${DAILY_GROUP_SIZE} not started`}
                </p>
              </button>
            )}
            {drillCount > 0 && (
              <button onClick={goSecondLook}
                style={{
                  flex: 1, textAlign: 'center', cursor: 'pointer',
                  border: '1.5px solid var(--border-color)', borderRadius: 12,
                  background: 'var(--bg-card)', padding: '10px 8px',
                }}>
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>Second look</p>
                <p style={{ margin: '3px 0 0', fontSize: 10, color: 'var(--text-muted)' }}>
                  {drillCount === 1 ? '1 quick win waiting' : `${drillCount} quick wins waiting`}
                </p>
              </button>
            )}
            {!nextGroup && drillCount === 0 && (
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                All clear for today — both daily sets done and nothing waiting. Go touch grass; the pass line isn't going anywhere.
              </p>
            )}
          </div>
        </Section>

      </main>
      <BottomBar />
    </div>
  )
}
