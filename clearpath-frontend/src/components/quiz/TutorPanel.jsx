import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getQStats } from '../../utils/quizStats'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'

// Plain, deterministic guest header — NO Haiku. Honest about being a local read,
// with a soft funnel nudge. (Logged-in users get the Haiku narration instead.)
const GUEST_NARRATION =
  "From your answers so far, here are the mix-ups worth a closer look. " +
  "Make a free account and I'll keep track of these for you and tailor what comes next."

// Guest-side mirror of the backend's deterministic detection: read the silent
// qStats library, flag a cluster when a tagged question is missed (wrong more
// than right), and collect topic-level weak spots for UNtagged misses (>=2).
function detectFromQStats() {
  const stats = getQStats()
  const hitKeys = new Set()
  const topicMissed = {}
  for (const s of Object.values(stats)) {
    const d = s && s.data
    if (!d) continue
    const wrong = s.wrong || 0
    const correct = (s.attempts || 0) - wrong
    if (wrong <= correct) continue            // not shaky -> skip
    if (d.confusionKey) hitKeys.add(d.confusionKey)
    else if (d.topicTag) topicMissed[d.topicTag] = (topicMissed[d.topicTag] || 0) + 1
  }
  const topicSignals = Object.entries(topicMissed)
    .filter(([, n]) => n >= 2)
    .map(([topicTag, missed]) => ({ topicTag, missed, total: missed }))
  return { hitKeys: [...hitKeys], topicSignals }
}

// ── Thin icon ──────────────────────────────────────────────────────────────
function Ic({ size = 14, children }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
      {children}
    </svg>
  )
}

// One grounded contrast card (Tier 1). Everything shown traces to the reviewed
// confusion_cards row — facts, why, and the verbatim source quote.
function ContrastCard({ c }) {
  const facts = Array.isArray(c?.facts) ? c.facts : []
  const sources = Array.isArray(c?.sources) ? c.sources : []
  const src = sources[0]
  return (
    <div style={{
      borderRadius: 12, border: '1px solid var(--border-light)',
      background: 'var(--bg-page)', padding: '10px 11px',
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>{c?.title}</span>
        {Number.isFinite(c?.missed) && Number.isFinite(c?.total) && c.total > 0 && (
          <span style={{ fontSize: 9.5, color: 'var(--text-muted)', flexShrink: 0 }}>
            missed {c.missed} of {c.total}
          </span>
        )}
      </div>

      {c?.learnersConfuse && (
        <p style={{ margin: '4px 0 0', fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
          {c.learnersConfuse}
        </p>
      )}

      {facts.length > 0 && (
        <div style={{ marginTop: 7, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {facts.map((f, i) => (
            <p key={i} style={{ margin: 0, fontSize: 10.5, color: 'var(--text-primary)', lineHeight: 1.45 }}>
              <span style={{ fontWeight: 700 }}>{f?.item}:</span>{' '}
              <span style={{ color: 'var(--text-muted)' }}>{f?.rule}</span>
            </p>
          ))}
        </div>
      )}

      {c?.newcomerNote && (
        <p style={{ margin: '7px 0 0', fontSize: 10, fontStyle: 'italic', color: 'var(--text-muted)', lineHeight: 1.45 }}>
          {c.newcomerNote}
        </p>
      )}

      {src?.quote && (
        <p style={{
          margin: '7px 0 0', paddingLeft: 8, fontSize: 9.5, color: 'var(--text-muted)',
          lineHeight: 1.45, borderLeft: '2px solid var(--border-color)',
        }}>
          "{src.quote}"{src.cite ? <span style={{ display: 'block', marginTop: 2, opacity: 0.8 }}>— {src.cite}</span> : null}
        </p>
      )}
    </div>
  )
}

// ── AI diagnostic tutor panel — Study Mode ─────────────────────────────────
// Logged-in only (v1). Shows the tutor's plain-language read of the learner's
// actual answers, the grounded contrast cards behind it, and a SOFT (opt-in)
// review entry. No charts, no pressure — an invitation, not a command.
export default function TutorPanel() {
  const navigate = useNavigate()
  const userId = localStorage.getItem('userId') ? parseInt(localStorage.getItem('userId')) : null

  const isGuest = !userId

  const [data, setData]   = useState(null)
  const [due, setDue]     = useState(0)
  const [loading, setLoading] = useState(true)
  const [open, setOpen]   = useState(false)

  useEffect(() => {
    let alive = true
    async function load() {
      if (userId) {
        // Logged-in: backend deterministic detection + grounded cards + Haiku narration.
        try {
          const [tRes, dRes] = await Promise.all([
            fetch(`${API_BASE}/tutor?userId=${userId}`),
            fetch(`${API_BASE}/review-due?userId=${userId}`),
          ])
          if (tRes.ok) { const t = await tRes.json(); if (alive && t && typeof t === 'object') setData(t) }
          if (dRes.ok) { const d = await dRes.json(); if (alive && d) setDue(Number(d.dueCount) || 0) }
        } catch (_) { /* offline / cold start — stay quiet */ }
      } else {
        // Guest: detect locally from qStats, fetch the same grounded cards, NO Haiku.
        const { hitKeys, topicSignals } = detectFromQStats()
        if (hitKeys.length === 0 && topicSignals.length === 0) { if (alive) setLoading(false); return }
        let clusters = []
        if (hitKeys.length > 0) {
          try {
            const res = await fetch(`${API_BASE}/confusion-cards?keys=${encodeURIComponent(hitKeys.join(','))}`)
            if (res.ok) { const c = await res.json(); if (Array.isArray(c)) clusters = c }
          } catch (_) { /* offline — fall through with topic signals only */ }
        }
        if (alive) setData({ hasData: true, clusters, topicSignals, narration: GUEST_NARRATION })
      }
      if (alive) setLoading(false)
    }
    load()
    return () => { alive = false }
  }, [userId])

  if (loading) {
    return (
      <div style={{
        borderRadius: 16, border: '1.5px solid var(--border-color)',
        background: 'var(--bg-card)', padding: '12px 14px',
      }}>
        <p style={{ margin: 0, fontSize: 11, color: 'var(--text-muted)' }}>Reading your answers…</p>
      </div>
    )
  }

  // No data / nothing to say -> render nothing rather than nag.
  if (!data || !data.hasData || !data.narration) return null

  const clusters = Array.isArray(data.clusters) ? data.clusters : []
  const topicSignals = Array.isArray(data.topicSignals) ? data.topicSignals : []
  const narration = String(data.narration)

  return (
    <div style={{
      borderRadius: 16, border: '1.5px solid var(--border-color)',
      background: 'var(--bg-card)', overflow: 'hidden',
    }}>
      {/* Tutor voice */}
      <div style={{ padding: '12px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
          <span style={{ color: 'var(--accent)' }}>
            <Ic size={15}><path d="M12 3a4 4 0 0 1 4 4c0 1.6-1 3-2.5 3.5V12a1.5 1.5 0 0 1-3 0v-1.5C9 10 8 8.6 8 7a4 4 0 0 1 4-4z" /><path d="M9 21h6M10 18h4" /></Ic>
          </span>
          <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-primary)' }}>Your study coach</span>
        </div>
        {narration.split('\n').filter(Boolean).map((para, i) => (
          <p key={i} style={{ margin: i ? '7px 0 0' : 0, fontSize: 12, color: 'var(--text-primary)', lineHeight: 1.6 }}>
            {para}
          </p>
        ))}
      </div>

      {/* Grounded cards behind the read (Tier 1) */}
      {clusters.length > 0 && (
        <>
          <button
            onClick={() => setOpen(o => !o)}
            style={{
              width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              gap: 8, padding: '9px 14px', background: 'none', cursor: 'pointer',
              border: 'none', borderTop: '1px solid var(--border-light)',
            }}>
            <span style={{ fontSize: 10.5, fontWeight: 700, color: 'var(--text-muted)' }}>
              See the official difference {open ? '' : `(${clusters.length})`}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              <Ic size={13}>{open ? <polyline points="18,15 12,9 6,15" /> : <polyline points="6,9 12,15 18,9" />}</Ic>
            </span>
          </button>
          {open && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 14px 12px' }}>
              {clusters.map(c => <ContrastCard key={c?.confusionKey || c?.title} c={c} />)}
              {topicSignals.length > 0 && (
                <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Also worth more practice:{' '}
                  {topicSignals.map(t => String(t?.topicTag || '').replace(/_/g, ' ')).filter(Boolean).join(', ')}.
                </p>
              )}
            </div>
          )}
        </>
      )}

      {/* Soft, opt-in review entry — never a command */}
      {due > 0 && (
        <button
          onClick={() => navigate('/quiz?mode=normal&drill=mistakes')}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: 8, padding: '10px 14px', cursor: 'pointer',
            background: 'var(--bg-page)', border: 'none', borderTop: '1px solid var(--border-light)',
          }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
            {due} {due === 1 ? 'question is' : 'questions are'} worth a quick look today
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            <Ic size={13}><polyline points="9,6 15,12 9,18" /></Ic>
          </span>
        </button>
      )}

      {/* Guests: soft funnel — their local read can't follow them without an account */}
      {isGuest && (
        <button
          onClick={() => navigate('/auth')}
          style={{
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            gap: 8, padding: '10px 14px', cursor: 'pointer',
            background: 'var(--bg-page)', border: 'none', borderTop: '1px solid var(--border-light)',
          }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)' }}>
            Make a free account to save these
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            <Ic size={13}><polyline points="9,6 15,12 9,18" /></Ic>
          </span>
        </button>
      )}
    </div>
  )
}
