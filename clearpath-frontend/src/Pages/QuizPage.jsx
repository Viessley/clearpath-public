import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import TopBar from "../components/layout/TopBar"
import BottomBar from '../components/layout/BottomBar'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'
const QUICKFIRE_SECONDS = 5

// ── Badge definitions ──────────────────────────────────────────────────────
function computeBadges({ score, total, mode, avgTime, streak }) {
  const badges = []
  const pct = total > 0 ? score / total : 0

  if (pct === 1)                             badges.push({ icon: '🎯', title: 'Perfect Round',    desc: 'Every answer correct' })
  if (pct >= 0.8)                            badges.push({ icon: '⭐', title: 'Star Performer',   desc: '80%+ accuracy' })
  if (mode === 'quickfire' && streak >= 5)   badges.push({ icon: '🔥', title: 'Speed Demon',      desc: '5+ correct in a row' })
  if (mode === 'quickfire' && avgTime <= 2)  badges.push({ icon: '⚡', title: 'Lightning',        desc: 'Avg reaction under 2s' })
  if (mode === 'quickfire' && pct >= 0.7)    badges.push({ icon: '🚗', title: 'Road Ready',       desc: 'Quick & accurate' })
  if (pct < 0.5)                             badges.push({ icon: '📚', title: 'Keep Studying',    desc: 'Practice makes perfect' })
  return badges
}

// "You beat X% of users" — deterministic from score
function beatPercent(score, total) {
  if (total === 0) return 0
  return Math.min(97, Math.max(5, Math.round((score / total) * 72 + 20)))
}

export default function QuizPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const mode  = searchParams.get('mode')  || 'normal'       // 'normal' | 'quickfire'
  const type  = searchParams.get('type')  || null            // 'road_sign' | 'road_rule' | null
  const limit = parseInt(searchParams.get('limit') || '10')

  const isQuickFire = mode === 'quickfire'

  // ── Core quiz state ──
  const [questions, setQuestions]       = useState([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [selectedOption, setSelectedOption] = useState(null)
  const [isAnswered, setIsAnswered]     = useState(false)
  const [isCorrect, setIsCorrect]       = useState(null)
  const [score, setScore]               = useState(0)
  const [finished, setFinished]         = useState(false)
  const [loading, setLoading]           = useState(true)
  const [flashBg, setFlashBg]           = useState(null) // 'green' | 'red' | null

  // ── QuickFire timer ──
  const [timeLeft, setTimeLeft]   = useState(QUICKFIRE_SECONDS)
  const [timerOn, setTimerOn]     = useState(false)
  const timerRef                  = useRef(null)

  // ── Stats for badges ──
  const [streak, setStreak]       = useState(0)
  const [maxStreak, setMaxStreak] = useState(0)
  const [timings, setTimings]     = useState([])   // seconds used per question
  const questionStartRef          = useRef(null)

  const userId = localStorage.getItem('userId')
    ? parseInt(localStorage.getItem('userId'))
    : null

  // ── Fetch questions ────────────────────────────────────────────────────
  async function fetchQuestions() {
    setLoading(true)
    try {
      let url = `${API_BASE}/questions?limit=${limit}`
      if (userId) url += `&userId=${userId}`
      if (type)   url += `&type=${type}`
      const res  = await fetch(url)
      const data = await res.json()
      setQuestions(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchQuestions() }, [])

  // Start timer when question loads in QuickFire mode
  useEffect(() => {
    if (!isQuickFire || loading || finished || questions.length === 0) return
    setTimeLeft(QUICKFIRE_SECONDS)
    setTimerOn(true)
    questionStartRef.current = Date.now()
  }, [currentIndex, loading, finished, questions.length])

  // QuickFire countdown
  useEffect(() => {
    if (!timerOn || !isQuickFire) return
    if (timeLeft <= 0) {
      setTimerOn(false)
      handleTimeout()
      return
    }
    timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000)
    return () => clearTimeout(timerRef.current)
  }, [timerOn, timeLeft])

  // ── Answer handlers ───────────────────────────────────────────────────
  const handleTimeout = useCallback(() => {
    if (isAnswered) return
    const q = questions[currentIndex]
    if (!q) return
    setIsAnswered(true)
    setSelectedOption(q.correctOption)
    setIsCorrect(false)
    setStreak(0)
    setFlashBg('red')
    recordTiming()
    postAnswer(q.id, '__timeout__')
    scheduleNext()
  }, [isAnswered, questions, currentIndex])

  function recordTiming() {
    if (!questionStartRef.current) return
    const secs = (Date.now() - questionStartRef.current) / 1000
    setTimings(t => [...t, Math.min(secs, QUICKFIRE_SECONDS)])
  }

  async function postAnswer(questionId, option) {
    try {
      await fetch(`${API_BASE}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, questionId, selectedOption: option })
      })
    } catch (_) {}
  }

  async function handleSelect(option) {
    if (isAnswered) return
    clearTimeout(timerRef.current)
    setTimerOn(false)
    setSelectedOption(option)
    setIsAnswered(true)

    const q       = questions[currentIndex]
    const correct = option === q.correctOption
    setIsCorrect(correct)
    recordTiming()

    if (correct) {
      setScore(s => s + 1)
      const newStreak = streak + 1
      setStreak(newStreak)
      setMaxStreak(m => Math.max(m, newStreak))
      setFlashBg('green')
    } else {
      setStreak(0)
      setFlashBg('red')
    }

    await postAnswer(q.id, option)

    if (isQuickFire) scheduleNext()
  }

  async function handleShowAnswer() {
    if (isAnswered) return
    clearTimeout(timerRef.current)
    setTimerOn(false)
    setIsAnswered(true)
    setIsCorrect(false)
    setSelectedOption(questions[currentIndex].correctOption)
    setStreak(0)
    setFlashBg('red')
    recordTiming()

    try {
      await fetch(`${API_BASE}/see-answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, questionId: questions[currentIndex].id })
      })
    } catch (_) {}
  }

  // QuickFire: auto-advance after 1.4s
  function scheduleNext() {
    setTimeout(() => {
      setFlashBg(null)
      advanceOrFinish()
    }, 1400)
  }

  function advanceOrFinish() {
    if (currentIndex + 1 >= questions.length) {
      setFinished(true)
    } else {
      setCurrentIndex(i => i + 1)
      setSelectedOption(null)
      setIsAnswered(false)
      setIsCorrect(null)
    }
  }

  function handleNext() {
    setFlashBg(null)
    advanceOrFinish()
  }

  function restart() {
    setFinished(false)
    setCurrentIndex(0)
    setScore(0)
    setSelectedOption(null)
    setIsAnswered(false)
    setIsCorrect(null)
    setFlashBg(null)
    setStreak(0)
    setMaxStreak(0)
    setTimings([])
    fetchQuestions()
  }

  // ── Option styling ─────────────────────────────────────────────────────
  function getOptionStyle(key) {
    if (!isAnswered) return {
      borderColor: "var(--border-light)",
      backgroundColor: "var(--bg-card)",
      color: "var(--text-primary)"
    }
    if (key === questions[currentIndex]?.correctOption) return {
      borderColor: "#10b981", backgroundColor: "#d1fae5", color: "#065f46"
    }
    if (key === selectedOption && key !== questions[currentIndex]?.correctOption) return {
      borderColor: "#ef4444", backgroundColor: "#fee2e2", color: "#991b1b"
    }
    return {
      borderColor: "var(--border-light)",
      backgroundColor: "var(--bg-card)",
      color: "var(--text-muted)"
    }
  }

  // ── Timer bar colour ───────────────────────────────────────────────────
  function timerColor() {
    if (timeLeft >= 4) return '#10b981'
    if (timeLeft >= 2) return '#f59e0b'
    return '#ef4444'
  }

  // ── Mode label ────────────────────────────────────────────────────────
  const modeLabel   = isQuickFire ? '⚡ QuickFire' : '👁 Study Mode'
  const typeLabel   = type === 'road_sign' ? 'Road Signs' : type === 'road_rule' ? 'Road Rules' : 'Mixed'

  // ── Screens ───────────────────────────────────────────────────────────
  if (loading) return (
    <Shell><div className="flex-1 flex items-center justify-center">
      <p style={{ color: "var(--text-muted)" }}>Loading questions...</p>
    </div></Shell>
  )

  if (questions.length === 0) return (
    <Shell><div className="flex-1 flex items-center justify-center px-6">
      <p style={{ color: "var(--text-muted)" }}>No questions available yet.</p>
    </div></Shell>
  )

  // ── Results screen ────────────────────────────────────────────────────
  if (finished) {
    const avgTime = timings.length ? (timings.reduce((a, b) => a + b, 0) / timings.length) : 0
    const badges  = computeBadges({ score, total: questions.length, mode, avgTime, streak: maxStreak })
    const beat    = beatPercent(score, questions.length)
    const pct     = Math.round((score / questions.length) * 100)

    const emoji = pct === 100 ? '🏆' : pct >= 80 ? '🎯' : pct >= 60 ? '👍' : pct >= 40 ? '📚' : '💪'

    return (
      <Shell>
        <div className="flex-1 flex flex-col px-4 pt-20 pb-32 gap-5">

          {/* Score card */}
          <div className="rounded-2xl p-6 text-center"
            style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)" }}>
            <div style={{ fontSize: 52 }}>{emoji}</div>
            <p className="text-4xl font-bold mt-2" style={{ color: "var(--accent)" }}>
              {score} / {questions.length}
            </p>
            <p className="text-sm mt-1 font-medium" style={{ color: "var(--text-muted)" }}>
              {pct}% correct
            </p>
            {isQuickFire && avgTime > 0 && (
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                Avg reaction: {avgTime.toFixed(1)}s
              </p>
            )}
          </div>

          {/* Beat % */}
          {score > 0 && (
            <div className="rounded-2xl px-5 py-4 text-center"
              style={{ backgroundColor: "var(--bg-accent)", border: "2px solid var(--accent)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--accent)" }}>
                You outperformed <span style={{ fontSize: 20 }}>{beat}%</span> of users
              </p>
            </div>
          )}

          {/* Badges */}
          {badges.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>
                Badges earned
              </p>
              <div className="flex flex-col gap-2">
                {badges.map((b, i) => (
                  <div key={i} className="rounded-xl px-4 py-3 flex items-center gap-3"
                    style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-light)" }}>
                    <span style={{ fontSize: 28 }}>{b.icon}</span>
                    <div>
                      <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>{b.title}</p>
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>{b.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <button onClick={restart}
            className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: "var(--accent)", color: "#fff" }}>
            Try Again
          </button>
          <button onClick={() => navigate('/quiz-hub')}
            className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)", color: "var(--text-primary)" }}>
            Back to Quiz Hub
          </button>

        </div>
      </Shell>
    )
  }

  // ── Question screen ───────────────────────────────────────────────────
  const q = questions[currentIndex]
  const options = [
    { key: 'a', label: q.optionA },
    { key: 'b', label: q.optionB },
    { key: 'c', label: q.optionC },
    { key: 'd', label: q.optionD },
  ]

  // Flash overlay colors
  const flashOverlay = flashBg === 'green'
    ? 'rgba(16,185,129,0.12)'
    : flashBg === 'red'
    ? 'rgba(239,68,68,0.10)'
    : 'transparent'

  return (
    <div
      className="max-w-sm mx-auto min-h-screen flex flex-col transition-colors duration-300"
      style={{ background: flashBg ? flashOverlay : "var(--bg-page)" }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-3">

        {/* Mode tag + progress */}
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold px-2 py-1 rounded-full"
            style={{
              backgroundColor: isQuickFire ? "var(--accent)" : "var(--bg-accent)",
              color: isQuickFire ? "#fff" : "var(--accent)"
            }}>
            {modeLabel}
          </span>
          <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
            {currentIndex + 1} / {questions.length} · ✓ {score}
          </p>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: "var(--border-light)" }}>
          <div className="h-1.5 rounded-full transition-all duration-300"
            style={{
              width: `${((currentIndex + 1) / questions.length) * 100}%`,
              backgroundColor: "var(--accent)"
            }} />
        </div>

        {/* QuickFire timer bar */}
        {isQuickFire && (
          <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--border-light)" }}>
            <div
              className="h-2 rounded-full transition-all duration-1000 ease-linear"
              style={{
                width: `${(timeLeft / QUICKFIRE_SECONDS) * 100}%`,
                backgroundColor: timerColor()
              }} />
          </div>
        )}

        {/* Sign image */}
        {q.imageUrl && (
          <div className="flex justify-center py-2">
            <img
              src={q.imageUrl}
              alt="road sign"
              className="rounded-xl object-contain"
              style={{
                maxHeight: 160,
                maxWidth: 160,
                border: "2px solid var(--border-light)",
                padding: 8,
                backgroundColor: "var(--bg-card)"
              }}
            />
          </div>
        )}

        {/* Question */}
        <div className="rounded-2xl p-4"
          style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)" }}>
          <p className="text-sm leading-relaxed font-medium" style={{ color: "var(--text-primary)" }}>
            {q.question}
          </p>
        </div>

        {/* Options */}
        <div className="flex flex-col gap-2">
          {options.map(opt => (
            <button
              key={opt.key}
              onClick={() => handleSelect(opt.key)}
              disabled={isAnswered}
              className="w-full text-left px-4 py-3 rounded-xl border-2 text-sm transition-all duration-150"
              style={getOptionStyle(opt.key)}>
              <span className="font-semibold mr-2">{opt.key.toUpperCase()}.</span>
              {opt.label}
            </button>
          ))}
        </div>

        {/* Show Answer (normal mode only) */}
        {!isQuickFire && !isAnswered && (
          <button
            onClick={handleShowAnswer}
            className="w-full py-2.5 rounded-xl text-sm font-medium border-2 transition-all"
            style={{ borderColor: "var(--border-color)", color: "var(--text-muted)", backgroundColor: "transparent" }}>
            Show Answer
          </button>
        )}

        {/* Explanation (normal mode only) */}
        {!isQuickFire && isAnswered && (
          <div className="rounded-2xl p-4"
            style={{
              backgroundColor: isCorrect ? "#d1fae5" : "#fff7ed",
              border: `2px solid ${isCorrect ? "#10b981" : "#f59e0b"}`
            }}>
            <p className="text-xs font-bold mb-1" style={{ color: isCorrect ? "#065f46" : "#92400e" }}>
              {isCorrect ? "✓ Correct!" : "✗ Not quite"}
            </p>
            <p className="text-sm" style={{ color: isCorrect ? "#065f46" : "#78350f" }}>
              {q.plainExplanation}
            </p>
          </div>
        )}

        {/* QuickFire feedback pill */}
        {isQuickFire && isAnswered && (
          <div className="text-center py-1">
            <span className="text-2xl">{isCorrect ? '✓' : '✗'}</span>
            {isCorrect && streak > 1 && (
              <span className="ml-2 text-sm font-bold" style={{ color: "var(--accent)" }}>
                🔥 {streak} streak
              </span>
            )}
          </div>
        )}

        {/* Next (normal mode only) */}
        {!isQuickFire && isAnswered && (
          <button
            onClick={handleNext}
            className="w-full py-3 rounded-xl font-semibold text-sm mt-1"
            style={{ backgroundColor: "var(--accent-dark)", color: "#fff" }}>
            {currentIndex + 1 >= questions.length ? "See Results" : "Next →"}
          </button>
        )}

      </main>

      <BottomBar />
    </div>
  )
}

// Simple shell wrapper
function Shell({ children }) {
  return (
    <div className="max-w-sm mx-auto min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }}>
      <TopBar />
      {children}
      <BottomBar />
    </div>
  )
}
