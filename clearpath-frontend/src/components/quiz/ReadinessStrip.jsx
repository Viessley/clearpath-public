import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getReadiness, readinessLine, ringColor, getTopicCoverage, getWeakSpots,
  READINESS_WINDOW, PASS_PCT,
} from '../../utils/readiness'
import { getDrillCount } from '../../utils/drillSet'

// Small progress ring. Warm: accuracy% in tier colour. Cold: gray progress toward 40.
function Ring({ section, label }) {
  const warm = section.status === 'estimate'
  const pct = warm ? section.accuracy : Math.round((section.answered / READINESS_WINDOW) * 100)
  const color = warm ? ringColor(section.accuracy) : '#9aa0a6'
  const size = 38, R = 15
  const circ = 2 * Math.PI * R
  return (
    <div style={{ textAlign: 'center', flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="var(--border-light)" strokeWidth={3.5} />
        <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke={color} strokeWidth={3.5}
          strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.min(pct, 100) / 100)}
          strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <text x={size / 2} y={size / 2 + 4} textAnchor="middle"
          style={{ fontSize: 11, fontWeight: 700, fill: warm ? color : 'var(--text-muted)' }}>
          {warm ? section.accuracy : section.answered}
        </text>
      </svg>
      <p style={{ margin: '1px 0 0', fontSize: 8.5, color: 'var(--text-muted)', lineHeight: 1.2 }}>{label}</p>
    </div>
  )
}

// Compact "how far am I from passing?" strip — Study Mode only.
// Collapsed: two rings + one line. Expanded: weak spots + second-look drill link.
export default function ReadinessStrip() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [r]          = useState(() => getReadiness())
  const [coverage]   = useState(() => getTopicCoverage())
  const [weakSpots]  = useState(() => getWeakSpots(3))
  const [drillCount] = useState(() => getDrillCount())

  // Guests get nudged to register before drilling — their record can't
  // follow them (or feed future AI reports) without an account.
  function goSecondLook() {
    if (!localStorage.getItem('token')) {
      if (window.confirm('Create a free account so your progress on these questions is saved? It takes a minute.')) {
        navigate('/auth')
      }
      return
    }
    navigate('/quiz?mode=normal&drill=mistakes')
  }

  const signsWarm = r.signs.status === 'estimate'
  const rulesWarm = r.rules.status === 'estimate'

  let headline
  if (!signsWarm && !rulesWarm) {
    headline = `Answer ${READINESS_WINDOW} in each section to unlock an estimate.`
  } else if (signsWarm && rulesWarm) {
    headline = r.signs.accuracy <= r.rules.accuracy
      ? readinessLine('Signs', r.signs.accuracy)
      : readinessLine('Rules', r.rules.accuracy)
  } else if (signsWarm) {
    headline = readinessLine('Signs', r.signs.accuracy)
  } else {
    headline = readinessLine('Rules', r.rules.accuracy)
  }

  return (
    <div style={{
      borderRadius: 16,
      border: '1.5px solid var(--border-color)',
      backgroundColor: 'var(--bg-card)',
    }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 11,
          padding: '9px 12px', background: 'none', border: 'none',
          cursor: 'pointer', textAlign: 'left',
        }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <Ring section={r.signs} label="Signs" />
          <Ring section={r.rules} label="Rules" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.4 }}>
            {headline}
          </p>
          <p style={{ margin: '2px 0 0', fontSize: 9.5, color: 'var(--text-muted)', lineHeight: 1.4 }}>
            Pass needs {PASS_PCT}% · covered {coverage.covered} of {coverage.total} exam topics
          </p>
        </div>
        <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            {open ? <polyline points="18,15 12,9 6,15" /> : <polyline points="6,9 12,15 18,9" />}
          </svg>
        </span>
      </button>

      {open && (
        <div style={{ padding: '0 12px 11px', borderTop: '1px solid var(--border-light)' }}>
          <p style={{ margin: '9px 0 5px', fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)' }}>
            Worth your attention
          </p>
          {weakSpots.length > 0 ? (
            weakSpots.map(w => (
              <p key={w.chapter} style={{ margin: '0 0 3px', fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                {w.chapter} — wrong {w.wrongQs} of {w.seen} seen
              </p>
            ))
          ) : (
            <p style={{ margin: 0, fontSize: 10.5, color: 'var(--text-muted)' }}>
              Nothing stands out yet — keep practising and patterns will show here.
            </p>
          )}
          <button
            onClick={() => navigate('/feedback')}
            style={{
              marginTop: 9, width: '100%',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: 'var(--bg-page)', border: 'none', borderRadius: 10,
              padding: '8px 11px', cursor: 'pointer',
            }}>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-primary)' }}>
              Read my coach's feedback
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9,6 15,12 9,18" />
              </svg>
            </span>
          </button>
          {drillCount > 0 && (
            <button
              onClick={goSecondLook}
              style={{
                marginTop: 9, width: '100%',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'var(--bg-page)', border: 'none', borderRadius: 10,
                padding: '8px 11px', cursor: 'pointer',
              }}>
              <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-primary)' }}>
                Give them a second look · {drillCount}q
              </span>
              <span style={{ color: 'var(--text-muted)' }}>
                <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="9,6 15,12 9,18" />
                </svg>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
