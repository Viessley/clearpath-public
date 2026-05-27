import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'
import { getAllProgress, normalizeBackendProgress, TOPIC_TOTALS } from '../utils/studyProgress'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'

const TOPICS = [
  { tag: 'top20_must_know',   emoji: '🎯', title: 'Top 20 must-know rules',       sub: 'Exam essential · road essential' },
  { tag: 'top10_tickets',     emoji: '🚔', title: 'Top 10 ticket mistakes',        sub: 'Police favourites · instant points' },
  { tag: 'exam_traps',        emoji: '🪤', title: 'Exam traps',                    sub: 'One wrong answer, half day wasted' },
  { tag: 'newcomer_traps',    emoji: '🌐', title: 'Newcomer traps',                sub: "Rules you didn't learn back home" },
  { tag: 'police_favorites',  emoji: '👮', title: 'Police favourites',             sub: 'DUI · G1 violations · stunt driving' },
  { tag: 'sharing_road',      emoji: '🚲', title: 'Sharing the road',              sub: 'Cyclists · pedestrians · trucks' },
  { tag: 'highway_rules',     emoji: '🛣️', title: 'Highway rules',                 sub: 'On-ramps · exits · HOV · breakdowns' },
  { tag: 'bad_weather',       emoji: '🌧️', title: 'Bad weather driving',           sub: 'Fog · snow · skids · flooded roads' },
  { tag: 'intersection_rules',emoji: '🚦', title: 'Intersection rules',            sub: 'Who goes first — every scenario' },
  { tag: 'parking_rules',     emoji: '🅿️', title: 'Parking rules',                sub: 'Hill parking · no-park zones' },
  { tag: 'speed_limits',      emoji: '⚡', title: 'Speed limits',                  sub: 'City · highway · school zone' },
  { tag: 'aggressive_driving',emoji: '😤', title: 'Aggressive driving',            sub: 'Road rage · tailgating · cutting off' },
  { tag: 'distracted_driving',emoji: '📱', title: 'Distracted driving',            sub: 'Phones, fatigue — both get you fined' },
  { tag: 'vehicle_safety',    emoji: '🔧', title: 'Vehicle safety',                sub: 'Registration · insurance · lights' },
]

// Accent blue matching homepage G1 Practice section
const ACCENT = '#5B8EA8'
const ACCENT_BG = 'rgba(91,142,168,0.12)'
const DONE_COLOR = '#4caf82'
const DONE_BG = 'rgba(76,175,130,0.12)'

function ProgressBar({ pct, completedRuns }) {
  const color = completedRuns > 0 ? DONE_COLOR : ACCENT
  return (
    <div style={{ height: 3, background: 'var(--border-light)', borderRadius: 99, overflow: 'hidden', marginTop: 6 }}>
      <div style={{ height: '100%', width: `${Math.min(pct, 100)}%`, background: color, borderRadius: 99, transition: 'width 0.4s ease' }} />
    </div>
  )
}

function AccuracyBadge({ bestAccuracy }) {
  if (bestAccuracy < 0) return null
  if (bestAccuracy < 60) {
    return <span style={{ fontSize: 10, color: '#f59e0b' }}>📖 keep going</span>
  }
  return <span style={{ fontSize: 10, color: DONE_COLOR }}>{bestAccuracy}% acc</span>
}

function ProgressLabel({ pct, completedRuns }) {
  if (pct === 0) return <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>0%</span>
  if (completedRuns === 0) return <span style={{ fontSize: 10, color: ACCENT, fontWeight: 600 }}>{pct}%</span>
  const label = completedRuns === 1 ? 'Accomplished' : `Accomplished ×${completedRuns}`
  return <span style={{ fontSize: 10, color: DONE_COLOR, fontWeight: 600 }}>{label}</span>
}

export default function StudyModePage() {
  const navigate = useNavigate()
  const [progress, setProgress] = useState({})
  const [loading, setLoading] = useState(true)

  const userId = localStorage.getItem('userId') ? parseInt(localStorage.getItem('userId')) : null

  useEffect(() => {
    async function fetchProgress() {
      // Always load localStorage first (instant)
      const local = getAllProgress()
      setProgress(local)
      setLoading(false)

      // If logged in, fetch from backend and merge (backend is source of truth)
      if (userId) {
        try {
          const res = await fetch(`${API_BASE}/topic-progress?userId=${userId}`)
          const data = await res.json()
          if (Array.isArray(data) && data.length > 0) {
            setProgress(normalizeBackendProgress(data))
          }
        } catch (e) {
          // keep localStorage data
        }
      }
    }
    fetchProgress()
  }, [])

  const go = (tag) => {
    const total = TOPIC_TOTALS[tag] || 20
    navigate(`/quiz?mode=normal&type=road_rule&topicTag=${tag}&limit=${total}`)
  }

  // Overall progress: how many topics have completedRuns >= 1
  const totalTopics = TOPICS.length
  const doneTopics = TOPICS.filter(t => (progress[t.tag]?.completedRuns || 0) >= 1).length

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col" style={{ background: 'var(--bg-page)' }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-4">

        {/* Header */}
        <div>
          <button
            onClick={() => navigate('/quiz-hub')}
            className="text-xs font-medium mb-3 flex items-center gap-1 active:opacity-60"
            style={{ color: 'var(--text-muted)' }}>
            ← Back
          </button>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Study Mode</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Pick a topic. Work through the handbook one set at a time.
          </p>
        </div>

        {/* Overall progress bar */}
        <div className="rounded-2xl px-4 py-3 flex items-center gap-4"
          style={{ backgroundColor: 'var(--bg-card)', border: `1.5px solid ${ACCENT}` }}>
          <div className="flex-1">
            <p className="text-xs font-semibold mb-1.5" style={{ color: ACCENT }}>Overall progress</p>
            <div style={{ height: 5, background: 'var(--border-light)', borderRadius: 99, overflow: 'hidden' }}>
              <div style={{
                height: '100%',
                width: `${Math.round((doneTopics / totalTopics) * 100)}%`,
                background: doneTopics === totalTopics ? DONE_COLOR : ACCENT,
                borderRadius: 99,
                transition: 'width 0.5s ease'
              }} />
            </div>
          </div>
          <span className="text-sm font-bold flex-shrink-0" style={{ color: ACCENT }}>
            {doneTopics} / {totalTopics}
          </span>
        </div>

        {/* 2-col topic grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          {TOPICS.map((t) => {
            const p = progress[t.tag] || { pct: 0, completedRuns: 0, bestAccuracy: -1 }
            const isStarted = p.pct > 0
            const isDone = p.completedRuns > 0
            const borderColor = isDone ? DONE_COLOR : isStarted ? ACCENT : 'var(--border-color)'
            const bgColor = isDone ? DONE_BG : isStarted ? ACCENT_BG : 'var(--bg-card)'

            return (
              <button
                key={t.tag}
                onClick={() => go(t.tag)}
                className="text-left rounded-2xl active:opacity-75 transition-opacity"
                style={{
                  backgroundColor: bgColor,
                  border: `1.5px solid ${borderColor}`,
                  padding: '10px 10px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}>

                <span style={{ fontSize: 22, lineHeight: 1 }}>{t.emoji}</span>

                <p style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  margin: 0,
                  lineHeight: 1.35,
                }}>
                  {t.title}
                </p>

                <p style={{ fontSize: 10, color: 'var(--text-muted)', margin: 0, lineHeight: 1.3 }}>
                  {t.sub}
                </p>

                <ProgressBar pct={p.pct} completedRuns={p.completedRuns} />

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <ProgressLabel pct={p.pct} completedRuns={p.completedRuns} />
                  <AccuracyBadge bestAccuracy={p.bestAccuracy} />
                </div>

              </button>
            )
          })}
        </div>

      </main>

      <BottomBar />
    </div>
  )
}
