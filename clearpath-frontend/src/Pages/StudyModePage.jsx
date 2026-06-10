import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'
import { getAllProgress, normalizeBackendProgress, TOPIC_TOTALS } from '../utils/studyProgress'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'

// ── Thin SVG icon helper ──────────────────────────────────────────────────
function Ic({ size = 20, children }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
      style={{ display: 'block', flexShrink: 0 }}>
      {children}
    </svg>
  )
}

// ── Progress ring (header top-right) ─────────────────────────────────────
function ProgressRing({ done, total, size = 40 }) {
  const R = (size - 7) / 2
  const circ = 2 * Math.PI * R
  const offset = total > 0 ? circ * (1 - done / total) : circ
  const color = done === total && total > 0 ? '#4caf82' : '#5B8EA8'
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={R}
          fill="none" stroke="var(--border-light)" strokeWidth={3.5} />
        <circle cx={size / 2} cy={size / 2} r={R}
          fill="none" stroke={color} strokeWidth={3.5}
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div style={{
        position: 'absolute', inset: 0,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
      }}>
        <span style={{ fontSize: 11, fontWeight: 700, color, lineHeight: 1 }}>{done}</span>
        <span style={{ fontSize: 8, color: 'var(--text-muted)', lineHeight: 1.2 }}>/{total}</span>
      </div>
    </div>
  )
}

// ── Card progress bar ─────────────────────────────────────────────────────
function Bar({ pct, done }) {
  return (
    <div style={{ height: 2.5, background: 'var(--border-light)', borderRadius: 99, overflow: 'hidden' }}>
      <div style={{
        height: '100%', width: `${Math.min(pct, 100)}%`,
        background: done > 0 ? '#4caf82' : '#5B8EA8',
        borderRadius: 99, transition: 'width 0.4s ease',
      }} />
    </div>
  )
}

// ── Chevron ───────────────────────────────────────────────────────────────
function Chevron({ open }) {
  return (
    <Ic size={15}>
      {open
        ? <polyline points="18,15 12,9 6,15" />
        : <polyline points="6,9 12,15 18,9" />}
    </Ic>
  )
}

// ── Category + topic definitions ──────────────────────────────────────────
const CATEGORIES = [
  {
    id: 'essentials',
    label: 'Exam Essentials',
    color: '#5B8EA8',
    colorBg: 'rgba(91,142,168,0.10)',
    catIcon: <Ic size={15}><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></Ic>,
    topics: [
      {
        tag: 'top20_must_know', title: 'Top 20 Must-Know', sub: "Can't skip these",
        icon: <Ic><polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26" /></Ic>,
      },
      {
        tag: 'exam_traps', title: 'Exam Traps', sub: "They're sneaky",
        icon: <Ic><path d="M12 3L2.5 20.5h19L12 3z" /><line x1="12" y1="9" x2="12" y2="14" /><circle cx="12" cy="17.5" r="0.8" fill="currentColor" stroke="none" /></Ic>,
      },
      {
        tag: 'top10_tickets', title: 'Top 10 Tickets', sub: "Don't pay the cop",
        icon: <Ic><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2" /><line x1="2" y1="10" x2="22" y2="10" /><line x1="2" y1="14" x2="22" y2="14" /></Ic>,
      },
      {
        tag: 'newcomer_traps', title: 'Newcomer Traps', sub: "Not in your manual",
        icon: <Ic><path d="M12 22s-8-8-8-12a8 8 0 0 1 16 0c0 4-8 12-8 12z" /><circle cx="12" cy="10" r="2.5" /></Ic>,
      },
      {
        tag: 'seatbelts_passengers', title: 'Seatbelts & Child Seats', sub: 'Belt up, everyone',
        icon: <Ic><circle cx="12" cy="6" r="2.5" /><path d="M12 9v6" /><path d="M8 11l4 4 4-4" /><line x1="8" y1="18" x2="16" y2="18" /></Ic>,
      },
      {
        tag: 'g1_driver_rules', title: 'G1 Conditions', sub: 'Know your limits',
        icon: <Ic><rect x="3" y="7" width="18" height="13" rx="2" /><circle cx="8.5" cy="13" r="2" /><line x1="13" y1="11" x2="19" y2="11" /><line x1="13" y1="15" x2="17" y2="15" /><path d="M8 4V2M12 4V2M16 4V2" /></Ic>,
      },
    ],
  },
  {
    id: 'signs',
    label: 'Road Signs',
    color: '#CA8A04',
    colorBg: 'rgba(202,138,4,0.10)',
    catIcon: <Ic size={15}><path d="M12 13v9" /><rect x="4" y="3" width="16" height="7" rx="1.5" /><path d="M7.5 6.5h.01M11 6.5h3" /></Ic>,
    topics: [
      {
        tag: 'sign_regulatory', title: 'Regulatory Signs', sub: 'Must / must not', type: 'road_sign',
        icon: <Ic><polygon points="8,2 16,2 22,8 22,16 16,22 8,22 2,16 2,8" /><line x1="8" y1="12" x2="16" y2="12" /></Ic>,
      },
      {
        tag: 'sign_warning', title: 'Warning Signs', sub: 'Hazard ahead', type: 'road_sign',
        icon: <Ic><path d="M12 3L2.5 20.5h19L12 3z" /><line x1="12" y1="9" x2="12" y2="14" /><circle cx="12" cy="17.5" r="0.8" fill="currentColor" stroke="none" /></Ic>,
      },
      {
        tag: 'sign_information', title: 'Info & Direction', sub: 'Where things are', type: 'road_sign',
        icon: <Ic><circle cx="12" cy="12" r="9" /><line x1="12" y1="11" x2="12" y2="16" /><circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none" /></Ic>,
      },
      {
        tag: 'sign_temporary', title: 'Construction Signs', sub: 'Temporary & orange', type: 'road_sign',
        icon: <Ic><path d="M9.5 4h5l3.5 16H6z" /><line x1="4" y1="20" x2="20" y2="20" /><line x1="8.7" y1="10" x2="15.3" y2="10" /></Ic>,
      },
      {
        tag: 'sign_school_pedestrian', title: 'School & Pedestrian', sub: 'Slow down for people', type: 'road_sign',
        icon: <Ic><circle cx="12" cy="4.5" r="2" /><path d="M12 7v6M9 9.5l3-1 3 1M10 21l2-8 2 8" /></Ic>,
      },
    ],
  },
  {
    id: 'road',
    label: 'On the Road',
    color: '#7C6ECA',
    colorBg: 'rgba(124,110,202,0.10)',
    catIcon: <Ic size={15}><path d="M5 19L9 4M15 4l4 15" /><line x1="5" y1="19" x2="19" y2="19" /><line x1="11" y1="13" x2="13" y2="13" /></Ic>,
    topics: [
      {
        tag: 'intersection_rules', title: 'Intersections', sub: 'Who goes first?',
        icon: <Ic><circle cx="12" cy="12" r="3" /><line x1="12" y1="3" x2="12" y2="9" /><line x1="12" y1="15" x2="12" y2="21" /><line x1="3" y1="12" x2="9" y2="12" /><line x1="15" y1="12" x2="21" y2="12" /></Ic>,
      },
      {
        tag: 'right_of_way', title: 'Right-of-Way', sub: 'Who goes first, really',
        icon: <Ic><path d="M3 5h18l-9 15L3 5z" /></Ic>,
      },
      {
        tag: 'roundabout', title: 'Roundabouts', sub: 'Round and round, correctly',
        icon: <Ic><path d="M21 12a9 9 0 1 1-2.64-6.36" /><polyline points="21,3 21,9 15,9" /></Ic>,
      },
      {
        tag: 'highway_rules', title: 'Highway Rules', sub: 'Big speeds, big rules',
        icon: <Ic><path d="M5 19L9 4M15 4l4 15" /><line x1="5" y1="19" x2="19" y2="19" /><line x1="11" y1="11" x2="13" y2="11" /><line x1="10.5" y1="15" x2="13.5" y2="15" /></Ic>,
      },
      {
        tag: 'sharing_road', title: 'Sharing the Road', sub: 'Be a decent human',
        icon: <Ic><circle cx="7" cy="7" r="3" /><path d="M2 21v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Ic>,
      },
      {
        tag: 'parking_rules', title: 'Parking Rules', sub: 'Yes, there are rules',
        icon: <Ic><line x1="9" y1="4" x2="9" y2="20" /><path d="M9 4h5a4 4 0 0 1 0 8H9" /></Ic>,
      },
      {
        tag: 'school_bus', title: 'School Bus Rules', sub: 'Stop. Every time.',
        icon: <Ic><rect x="2" y="7" width="20" height="11" rx="2" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /><line x1="2" y1="12" x2="22" y2="12" /><line x1="9" y1="7" x2="9" y2="12" /><line x1="15" y1="7" x2="15" y2="12" /></Ic>,
      },
      {
        tag: 'move_over', title: 'Move Over Law', sub: 'Flashing lights? Move.',
        icon: <Ic><path d="M4 12h12" /><polyline points="11,7 16,12 11,17" /><line x1="20" y1="5" x2="20" y2="19" /></Ic>,
      },
    ],
  },
  {
    id: 'behavior',
    label: 'Behavior & Safety',
    color: '#D97A52',
    colorBg: 'rgba(217,122,82,0.10)',
    catIcon: <Ic size={15}><path d="M12 3L4 7v5c0 4.4 3.4 8.6 8 9.9C16.6 20.6 20 16.4 20 12V7L12 3z" /></Ic>,
    topics: [
      {
        tag: 'police_favorites', title: 'Police Favourites', sub: 'They notice everything',
        icon: <Ic><path d="M12 3L4 7v5c0 4.4 3.4 8.6 8 9.9C16.6 20.6 20 16.4 20 12V7L12 3z" /><polyline points="9,12 11,14 15,10" /></Ic>,
      },
      {
        tag: 'bad_weather', title: 'Bad Weather', sub: "Tires ≠ magical grip",
        icon: <Ic><path d="M8 19a4 4 0 0 1 0-8h.5A5.5 5.5 0 0 1 17 15a3 3 0 0 1 0 4H8z" /><line x1="8" y1="22" x2="7" y2="24" /><line x1="12" y1="22" x2="11" y2="24" /><line x1="16" y1="22" x2="15" y2="24" /></Ic>,
      },
      {
        tag: 'skid', title: 'Skids & Recovery', sub: 'When grip gives up',
        icon: <Ic><path d="M3 8c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0" /><path d="M3 16c2-2.5 4-2.5 6 0s4 2.5 6 0 4-2.5 6 0" /></Ic>,
      },
      {
        tag: 'blind_spot', title: 'Blind Spots', sub: 'Check before you move',
        icon: <Ic><path d="M17.94 17.94A10 10 0 0 1 12 20c-7 0-10-8-10-8a17.5 17.5 0 0 1 4.06-5.06" /><path d="M9.9 4.24A9.4 9.4 0 0 1 12 4c7 0 10 8 10 8a17.6 17.6 0 0 1-1.67 2.68" /><line x1="2" y1="2" x2="22" y2="22" /></Ic>,
      },
      {
        tag: 'hand_signal', title: 'Hand Signals', sub: 'When signals fail',
        icon: <Ic><path d="M7 11V7a2 2 0 0 1 4 0v4" /><path d="M11 10V5a2 2 0 0 1 4 0v5" /><path d="M15 10.5V7a2 2 0 0 1 4 0v7a7 7 0 0 1-7 7h-1c-3 0-5-1.5-6.5-4L3 14.5a2 2 0 0 1 3-2.5L7 13" /></Ic>,
      },
      {
        tag: 'aggressive_driving', title: 'Aggressive Driving', sub: 'Chill out, fr',
        icon: <Ic><path d="M12 12c2-3 1-7-1-8 0 3-2 5-3 6-1 1-2 3-2 5a6 6 0 0 0 12 0c0-2-1-4-2-5-2 3-3 3-4 2z" /></Ic>,
      },
      {
        tag: 'distracted_driving', title: 'Distracted Driving', sub: 'Put. The. Phone. Down.',
        icon: <Ic><rect x="5" y="2" width="14" height="20" rx="2" /><line x1="3" y1="3" x2="21" y2="21" /></Ic>,
      },
      {
        tag: 'alcohol_zero_tolerance', title: 'Alcohol & Zero Tolerance', sub: 'Not one drop',
        icon: <Ic><path d="M8 2h8l1 6H7L8 2z" /><path d="M7 8v4a5 5 0 0 0 10 0V8" /><line x1="5" y1="5" x2="19" y2="19" /></Ic>,
      },
    ],
  },
  {
    id: 'vehicle',
    label: 'Vehicle & Limits',
    color: '#4BAF82',
    colorBg: 'rgba(75,175,130,0.10)',
    catIcon: <Ic size={15}><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.22 4.22l2.12 2.12M17.66 17.66l2.12 2.12M2 12h3M19 12h3M4.22 19.78l2.12-2.12M17.66 6.34l2.12-2.12" /></Ic>,
    topics: [
      {
        tag: 'speed_limits', title: 'Speed Limits', sub: "Faster isn't always faster",
        icon: <Ic><path d="M5 18A7 7 0 0 1 19 18" /><line x1="12" y1="18" x2="15" y2="11" /><circle cx="12" cy="18" r="1" fill="currentColor" stroke="none" /></Ic>,
      },
      {
        tag: 'vehicle_safety', title: 'Vehicle Safety', sub: "Is your car road-legal?",
        icon: <Ic><path d="M5 17H3a1 1 0 0 1-1-1V9L6 4h12l4 5v7a1 1 0 0 1-1 1h-2" /><circle cx="7" cy="17" r="2" /><circle cx="17" cy="17" r="2" /><polyline points="9,11 11,13 15,9" /></Ic>,
      },
    ],
  },
  {
    id: 'scenarios',
    label: 'Picture Scenarios',
    sub: 'Top-down situations, real decisions',
    color: '#C2557E',
    colorBg: 'rgba(194,85,126,0.10)',
    catIcon: <Ic size={15}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></Ic>,
    topics: [
      {
        tag: 'scenario_all', allScenarios: true, type: 'scenario',
        title: 'Road Scenarios', sub: 'What would you do?',
        icon: <Ic><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></Ic>,
      },
    ],
  },
]

const TOTAL_TOPICS = CATEGORIES.reduce((s, c) => s + c.topics.length, 0)

// ── Main ──────────────────────────────────────────────────────────────────
export default function StudyModePage() {
  const navigate = useNavigate()

  const [progress, setProgress] = useState({})
  const [counts, setCounts]     = useState(TOPIC_TOTALS)   // live DB counts, seeded with fallback
  const [openIds, setOpenIds]   = useState(new Set(['essentials']))

  // Resolve a topic's question count: live DB value → hardcoded fallback → 0
  // 'scenario_all' is a synthetic tag: sum every scenario_* topic count (fallback 40)
  const countFor = (tag) => {
    if (tag === 'scenario_all') {
      const sum = Object.entries(counts)
        .filter(([k, v]) => k.startsWith('scenario_') && typeof v === 'number')
        .reduce((s, [, v]) => s + v, 0)
      return sum || 40
    }
    return counts[tag] ?? TOPIC_TOTALS[tag] ?? 0
  }

  const userId = localStorage.getItem('userId')
    ? parseInt(localStorage.getItem('userId'))
    : null

  useEffect(() => {
    async function load() {
      setProgress(getAllProgress())

      // Live per-topic question counts from the DB (falls back to TOPIC_TOTALS on failure)
      try {
        const res = await fetch(`${API_BASE}/topic-counts`)
        if (res.ok) {
          const data = await res.json()
          // Keep only numeric topic counts, then layer over the hardcoded fallback
          if (data && typeof data === 'object' && !Array.isArray(data)) {
            const clean = Object.fromEntries(
              Object.entries(data).filter(([, v]) => typeof v === 'number')
            )
            setCounts({ ...TOPIC_TOTALS, ...clean })
          }
        }
      } catch (_) {}

      if (userId) {
        try {
          const res  = await fetch(`${API_BASE}/topic-progress?userId=${userId}`)
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0)
            setProgress(normalizeBackendProgress(data))
        } catch (_) {}
      }
    }
    load()
  }, [])

  function toggle(id) {
    setOpenIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  function go(topic) {
    // All-scenarios card: no topicTag — backend filters by type alone
    if (topic.allScenarios) {
      navigate('/quiz?mode=normal&type=scenario&limit=15')
      return
    }
    const type = topic.type || 'road_rule'
    navigate(`/quiz?mode=normal&type=${type}&topicTag=${topic.tag}&limit=${countFor(topic.tag) || 20}`)
  }

  const doneTopics = CATEGORIES.flatMap(c => c.topics)
    .filter(t => (progress[t.tag]?.completedRuns || 0) >= 1).length

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col"
      style={{ background: 'var(--bg-page)' }}>

      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-28 flex flex-col gap-3">

        {/* ── [Back]  Study Mode  [ring] ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: 2, paddingBottom: 6 }}>

          {/* Back — light, no fill */}
          <button
            onClick={() => navigate(-1)}
            style={{
              display: 'flex', alignItems: 'center', gap: 3,
              color: 'var(--text-muted)', background: 'none',
              border: 'none', cursor: 'pointer',
              fontSize: 13, fontWeight: 500,
              padding: 0, flexShrink: 0,
            }}>
            <Ic size={14}><polyline points="15,18 9,12 15,6" /></Ic>
            Back
          </button>

          {/* Centre title */}
          <div style={{ flex: 1, textAlign: 'center' }}>
            <p className="font-bold" style={{ margin: 0, fontSize: 16, color: 'var(--text-primary)', lineHeight: 1.25 }}>
              Study Mode
            </p>
            <p style={{ margin: 0, fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.4 }}>
              Ontario G1 Road Rules
            </p>
          </div>

          {/* Progress ring */}
          <ProgressRing done={doneTopics} total={TOTAL_TOPICS} />
        </div>

        {/* ── Mock G1 Test entry ── */}
        <button
          onClick={() => navigate('/mock-test')}
          style={{
            width: '100%', textAlign: 'left', cursor: 'pointer',
            borderRadius: 16,
            border: '1.5px solid var(--accent)',
            backgroundColor: 'var(--bg-card)',
            padding: '12px 14px',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
          <div style={{
            width: 38, height: 38, borderRadius: 12, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'var(--bg-accent)', color: 'var(--accent)',
          }}>
            <Ic size={20}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2.5" /><path d="M9 2h6" /></Ic>
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
              Mock G1 Test
              <span style={{
                marginLeft: 7, fontSize: 9, fontWeight: 700,
                color: '#fff', background: 'var(--accent)',
                padding: '2px 7px', borderRadius: 99,
                verticalAlign: 'middle',
              }}>
                30 min
              </span>
            </p>
            <p style={{ margin: 0, fontSize: 10.5, color: 'var(--text-muted)', lineHeight: 1.4 }}>
              40 questions · 20 signs + 20 rules · 80% per section to pass
            </p>
          </div>
          <span style={{ color: 'var(--accent)', flexShrink: 0 }}>
            <Ic size={15}><polyline points="9,6 15,12 9,18" /></Ic>
          </span>
        </button>

        {CATEGORIES.map(cat => {
          const isOpen  = openIds.has(cat.id)
          const doneCat = cat.topics.filter(t => (progress[t.tag]?.completedRuns || 0) >= 1).length

          return (
            <div key={cat.id} style={{
              borderRadius: 16, overflow: 'hidden',
              border: `1.5px solid ${isOpen ? cat.color + '66' : 'var(--border-color)'}`,
              backgroundColor: 'var(--bg-card)',
            }}>

              {/* Section toggle header */}
              <button
                onClick={() => toggle(cat.id)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', gap: 9,
                  padding: '12px 14px',
                  background: 'none', border: 'none', cursor: 'pointer',
                  borderBottom: isOpen ? '1px solid var(--border-light)' : 'none',
                }}>
                <span style={{ color: cat.color }}>{cat.catIcon}</span>
                <span style={{ flex: 1, textAlign: 'left' }}>
                  <span style={{ display: 'block', fontWeight: 700, fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                    {cat.label}
                  </span>
                  {cat.sub && (
                    <span style={{ display: 'block', fontSize: 10, fontWeight: 400, color: 'var(--text-muted)', lineHeight: 1.3 }}>
                      {cat.sub}
                    </span>
                  )}
                </span>
                {doneCat > 0 && (
                  <span style={{
                    fontSize: 10, fontWeight: 700, color: '#4caf82',
                    background: 'rgba(76,175,130,0.12)',
                    padding: '2px 7px', borderRadius: 99,
                  }}>
                    {doneCat}/{cat.topics.length}
                  </span>
                )}
                <span style={{
                  fontSize: 10, color: 'var(--text-muted)',
                  background: 'var(--bg-page)',
                  padding: '2px 7px', borderRadius: 99, flexShrink: 0,
                }}>
                  {cat.topics.length} topics
                </span>
                <span style={{ color: 'var(--text-muted)', flexShrink: 0 }}>
                  <Chevron open={isOpen} />
                </span>
              </button>

              {/* 2-col grid */}
              {isOpen && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                  gap: 8, padding: 10,
                }}>
                  {cat.topics.map(t => {
                    const p       = progress[t.tag] || { pct: 0, completedRuns: 0, bestAccuracy: -1 }
                    const isDone  = p.completedRuns > 0
                    const started = p.pct > 0
                    const total   = countFor(t.tag)

                    return (
                      <button
                        key={t.tag}
                        onClick={() => go(t)}
                        style={{
                          textAlign: 'left', cursor: 'pointer',
                          borderRadius: 14,
                          border: `1.5px solid ${isDone ? '#4caf82' : started ? cat.color : 'var(--border-color)'}`,
                          backgroundColor: isDone ? 'rgba(76,175,130,0.07)' : started ? cat.colorBg : 'var(--bg-card)',
                          padding: '10px 10px 8px',
                          display: 'flex', flexDirection: 'column', gap: 5,
                        }}>

                        {/* Icon row */}
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                          <span style={{ color: isDone ? '#4caf82' : cat.color }}>
                            {t.icon}
                          </span>
                          <span style={{
                            fontSize: 9, fontWeight: 700,
                            color: isDone ? '#4caf82' : cat.color,
                            background: isDone ? 'rgba(76,175,130,0.12)' : cat.colorBg,
                            padding: '2px 5px', borderRadius: 99,
                          }}>
                            {total}q
                          </span>
                        </div>

                        {/* Title */}
                        <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', margin: 0, lineHeight: 1.35 }}>
                          {t.title}
                        </p>

                        {/* Sub */}
                        <p style={{ fontSize: 10, color: 'var(--text-muted)', margin: 0, lineHeight: 1.3 }}>
                          {t.sub}
                        </p>

                        {/* Progress bar */}
                        <Bar pct={p.pct} done={p.completedRuns} />

                        {/* Labels */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {p.pct === 0 ? (
                            <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>Not started</span>
                          ) : isDone ? (
                            <span style={{ fontSize: 9, fontWeight: 700, color: '#4caf82' }}>
                              {p.completedRuns === 1 ? 'Done ✓' : `Done ×${p.completedRuns}`}
                            </span>
                          ) : (
                            <span style={{ fontSize: 9, fontWeight: 700, color: cat.color }}>{p.pct}%</span>
                          )}
                          {p.bestAccuracy >= 60 && (
                            <span style={{ fontSize: 9, color: '#4caf82' }}>{p.bestAccuracy}%</span>
                          )}
                          {p.bestAccuracy >= 0 && p.bestAccuracy < 60 && (
                            <span style={{ fontSize: 9, color: '#f59e0b' }}>keep going</span>
                          )}
                        </div>

                      </button>
                    )
                  })}
                </div>
              )}

            </div>
          )
        })}

      </main>

      <BottomBar />
    </div>
  )
}
