import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getDailySession, composeDailyQueue, dailyTagline, getDailyBadge,
  DAILY_GROUP_SIZE,
} from '../../utils/dailySession'
import { getAttemptLog } from '../../utils/attemptLog'

// ── Thin SVG icons (match the app's stroke icon language) ────────────────
function MedalIc({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: -1.5 }}>
      <circle cx="12" cy="15" r="4.5" />
      <path d="M9.2 11 6.5 3h4l1.5 4.5L13.5 3h4l-2.7 8" />
    </svg>
  )
}

function FlameIc({ size = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: -1.5 }}>
      <path d="M12 12c2-3 1-7-1-8 0 3-2 5-3 6-1 1-2 3-2 5a6 6 0 0 0 12 0c0-2-1-4-2-5-2 3-3 3-4 2z" />
    </svg>
  )
}

// Done-state tiers: 7/7 gold, 6/7 silver, 5/7 bronze, below that a quiet ✓
function doneStyle(score, total) {
  if (score >= total)     return { border: '#E3C172', bg: '#FDF9EE', text: '#9A7A1F', medal: true }
  if (score === total - 1) return { border: '#C9C7BF', bg: '#F8F8F6', text: '#6E6D67', medal: true }
  if (score === total - 2) return { border: '#DBA98C', bg: '#FBF3ED', text: '#9C5A33', medal: true }
  return { border: '#4caf82', bg: 'rgba(76,175,130,0.07)', text: '#15803d', medal: false }
}

const BADGES = {
  medal: { label: 'Beat your last run', color: '#854F0B', bg: '#FAEEDA', Icon: MedalIc },
  flame: { label: 'Still in the fight', color: '#185FA5', bg: '#E6F1FB', Icon: FlameIc },
}

// One-tap daily practice: tap a group → queue is composed → straight into the quiz
export default function DailyPracticeCard({ onPassed }) {
  const navigate = useNavigate()
  const [session] = useState(() => getDailySession())
  const [badge]   = useState(() => getDailyBadge())
  const [busy, setBusy]   = useState(null)
  const [error, setError] = useState(false)
  const [hasHistory]      = useState(() => getAttemptLog().length > 0)

  async function start(group) {
    if (busy) return
    setBusy(group)
    setError(false)
    const queue = await composeDailyQueue(group)
    if (queue.length === 0) {
      setBusy(null)
      setError(true)
      return
    }
    navigate(`/quiz?mode=normal&drill=daily&group=${group}`)
  }

  const B = badge ? BADGES[badge.kind] : null

  function GroupButton({ group, label }) {
    const g = session[group] || {}
    const total = g.total || DAILY_GROUP_SIZE
    const d = g.done ? doneStyle(g.score ?? 0, total) : null
    return (
      <button
        onClick={() => start(group)}
        disabled={!!busy}
        style={{
          flex: 1, textAlign: 'center', cursor: 'pointer',
          borderRadius: 13,
          border: `1.5px solid ${d ? d.border : 'transparent'}`,
          backgroundColor: d ? d.bg : 'var(--bg-accent-blue)',
          padding: '9px 6px',
          opacity: busy && busy !== group ? 0.6 : 1,
        }}>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
          {label} · {total}
        </p>
        <p style={{ margin: '3px 0 0', fontSize: 10, fontWeight: d ? 700 : 400, color: d ? d.text : 'var(--text-muted)', lineHeight: 1.3 }}>
          {busy === group
            ? 'Picking questions…'
            : d
              ? (d.medal ? <><MedalIc size={11} /> {g.score}/{total}</> : 'Done today ✓')
              : 'Not started'}
        </p>
      </button>
    )
  }

  return (
    <div style={{
      borderRadius: 14,
      border: '1.5px solid #5B8EA8',
      backgroundColor: 'var(--bg-card)',
      padding: '11px 12px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
          Today's practice
        </p>
        {B && (
          <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            fontSize: 9, fontWeight: 700, color: B.color, background: B.bg,
            padding: '3px 8px', borderRadius: 99, flexShrink: 0,
          }}>
            <B.Icon size={11} />{B.label}
          </span>
        )}
      </div>
      <p style={{ margin: '3px 0 10px', fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.45 }}>
        {dailyTagline()}
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        <GroupButton group="signs" label="Signs" />
        <GroupButton group="rules" label="Rules" />
      </div>
      {error && (
        <p style={{ margin: '7px 0 0', fontSize: 10, color: 'var(--text-muted)', textAlign: 'center' }}>
          Couldn't load questions — check your connection and tap again.
        </p>
      )}
      {(hasHistory || onPassed) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
          {onPassed ? (
            <button onClick={onPassed}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                fontSize: 10, color: 'var(--text-muted)',
              }}>
              Passed my G1? 🎉
            </button>
          ) : <span />}
          {hasHistory ? (
            <button onClick={() => navigate('/feedback')}
              style={{
                background: 'none', border: 'none', cursor: 'pointer', padding: 0,
                fontSize: 10.5, fontWeight: 700, color: '#5B8EA8',
              }}>
              Coach's feedback →
            </button>
          ) : <span />}
        </div>
      )}
    </div>
  )
}
