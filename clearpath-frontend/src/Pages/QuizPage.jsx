import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import TopBar from "../components/layout/TopBar"
import BottomBar from '../components/layout/BottomBar'
import { recordAttempt, getFocusQuestions, focusTierStyle, getQStats } from '../utils/quizStats'
import { saveSession, TOPIC_TOTALS } from '../utils/studyProgress'
import { saveQuizReport, buildChapterBreakdown, buildSummary } from '../utils/quizReports'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'
const QUICKFIRE_SECONDS = 5

// ── Badge definitions ──────────────────────────────────────────────────────
function computeBadges({ score, total, mode, avgTime, streak }) {
  const badges = []
  const pct = total > 0 ? score / total : 0
  if (pct === 1)                             badges.push({ icon: '🎯', title: 'Perfect Round',  desc: 'Every answer correct' })
  if (pct >= 0.8)                            badges.push({ icon: '⭐', title: 'Star Performer', desc: '80%+ accuracy' })
  if (mode === 'quickfire' && streak >= 5)   badges.push({ icon: '🔥', title: 'Speed Demon',    desc: '5+ correct in a row' })
  if (mode === 'quickfire' && avgTime <= 2)  badges.push({ icon: '⚡', title: 'Lightning',      desc: 'Avg reaction under 2s' })
  if (mode === 'quickfire' && pct >= 0.7)    badges.push({ icon: '🚗', title: 'Road Ready',     desc: 'Quick & accurate' })
  if (pct < 0.5)                             badges.push({ icon: '📚', title: 'Keep Studying',  desc: 'Practice makes perfect' })
  return badges
}

function beatPercent(score, total) {
  if (total === 0) return 0
  return Math.min(97, Math.max(5, Math.round((score / total) * 72 + 20)))
}

function snapQ(q) {
  return {
    id: q.id, question: q.question, type: q.type || null,
    imageUrl: q.imageUrl || null, correctOption: q.correctOption,
    optionA: q.optionA, optionB: q.optionB, optionC: q.optionC, optionD: q.optionD,
    handbookChapter: q.handbookChapter || null,
    plainExplanation: q.plainExplanation || null,
    mtoPage: q.mtoPage || null,
    mtoQuote: q.mtoQuote || null,
  }
}

export default function QuizPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const mode      = searchParams.get('mode')     || 'normal'
  const type      = searchParams.get('type')     || null
  const topicTag  = searchParams.get('topicTag') || null
  const limit     = parseInt(searchParams.get('limit') || '10')
  const drillFocus = searchParams.get('drill') === 'focus'

  const isQuickFire = mode === 'quickfire'

  // ── Core quiz state ──
  const [questions, setQuestions]           = useState([])
  const [currentIndex, setCurrentIndex]     = useState(0)
  const [selectedOption, setSelectedOption] = useState(null)
  const [isAnswered, setIsAnswered]         = useState(false)
  const [isCorrect, setIsCorrect]           = useState(null)
  const [score, setScore]                   = useState(0)
  const [finished, setFinished]             = useState(false)
  const [loading, setLoading]               = useState(true)
  const [flashBg, setFlashBg]               = useState(null)
  const [showReview, setShowReview]         = useState(false)

  // ── Session report panel state: 'offer' | 'saved' | 'dismissed' ──
  const [reportState, setReportState]       = useState('offer')
  const sessionStartRef                     = useRef(null)

  // In-session wrong list (for review screen only — not persisted)
  const [wrongQuestions, setWrongQuestions] = useState([])

  // ── Skip ──
  const [skippedQuestions, setSkippedQuestions] = useState([])

  // ── Wrong-answer reinforcement (max 3 injected per session) ──
  const injectedCountRef = useRef(0)

  // ── QuickFire timer ──
  const [timeLeft, setTimeLeft] = useState(QUICKFIRE_SECONDS)
  const [timerOn, setTimerOn]   = useState(false)
  const timerRef                = useRef(null)

  // ── Stats ──
  const [streak, setStreak]       = useState(0)
  const [maxStreak, setMaxStreak] = useState(0)
  const [timings, setTimings]     = useState([])
  const questionStartRef          = useRef(null)

  const userId = localStorage.getItem('userId')
    ? parseInt(localStorage.getItem('userId'))
    : null

  // ── Fetch questions ────────────────────────────────────────────────────
  async function fetchQuestions() {
    setLoading(true)
    try {
      if (drillFocus) {
        // Load statistically flagged questions from the silent stats library
        const focusQs = getFocusQuestions().map(s => s.data)
        setQuestions(focusQs.slice(0, limit))
        setLoading(false)
        return
      }
      let url = `${API_BASE}/questions?limit=${limit}`
      if (userId)   url += `&userId=${userId}`
      if (type)     url += `&type=${type}`
      if (topicTag) url += `&topicTag=${topicTag}`
      const res  = await fetch(url)
      const data = await res.json()
      setQuestions(data)
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
      sessionStartRef.current = Date.now()
    }
  }

  useEffect(() => { fetchQuestions() }, [])

  // ── Preload all sign images up front so they're cached before the user
  //    reaches each question (sign images were loading cold, one at a time) ──
  useEffect(() => {
    questions.forEach(q => {
      if (q.imageUrl) {
        const img = new Image()
        img.decoding = 'async'
        img.src = q.imageUrl
      }
    })
  }, [questions])

  // ── Start timer on new question ──
  useEffect(() => {
    if (!isQuickFire || loading || finished || questions.length === 0) return
    setTimeLeft(QUICKFIRE_SECONDS)
    setTimerOn(true)
    questionStartRef.current = Date.now()
  }, [currentIndex, loading, finished, questions.length])

  // ── QuickFire countdown ──
  useEffect(() => {
    if (!timerOn || !isQuickFire || isAnswered) return
    if (timeLeft <= 0) {
      setTimerOn(false)
      const q = questions[currentIndex]
      if (q) {
        setIsAnswered(true)
        setSelectedOption(null)
        setIsCorrect(false)
        setStreak(0)
        setFlashBg('red')
        recordTiming()
        postAnswer(q.id, '__timeout__')
        recordAttempt(q, true)
        addWrongToSession(q)
      }
      return
    }
    timerRef.current = setTimeout(() => setTimeLeft(t => t - 1), 1000)
    return () => clearTimeout(timerRef.current)
  }, [timerOn, timeLeft, isAnswered])

  // ── Helpers ───────────────────────────────────────────────────────────
  function recordTiming() {
    if (!questionStartRef.current) return
    const secs = (Date.now() - questionStartRef.current) / 1000
    setTimings(t => [...t, Math.min(secs, QUICKFIRE_SECONDS)])
  }

  function addWrongToSession(q, selected = null) {
    setWrongQuestions(prev =>
      prev.some(x => x.id === q.id) ? prev : [...prev, { ...snapQ(q), selected }]
    )
  }

  // Silently fetch 1 same-category question after a wrong answer and slot it
  // a few positions ahead — study/normal mode only, no chains, capped at 3.
  async function injectReinforcement(wrongQ) {
    if (isQuickFire || wrongQ._reinforced || injectedCountRef.current >= 3) return
    try {
      let url = `${API_BASE}/questions?limit=5`
      if (userId) url += `&userId=${userId}`
      if (wrongQ.topicTag)  url += `&topicTag=${wrongQ.topicTag}`
      else if (wrongQ.type) url += `&type=${wrongQ.type}`
      const res  = await fetch(url)
      const data = await res.json()
      setQuestions(prev => {
        if (injectedCountRef.current >= 3) return prev
        const seen = new Set(prev.map(x => x.id))
        const pick = Array.isArray(data) ? data.find(x => !seen.has(x.id)) : null
        if (!pick) return prev
        injectedCountRef.current += 1
        const next = [...prev]
        next.splice(Math.min(currentIndex + 3, prev.length), 0, { ...pick, _reinforced: true })
        return next
      })
    } catch (_) {}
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

  // ── Select answer ────────────────────────────────────────────────────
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
    recordAttempt(q, !correct)   // silently log to stats library

    if (correct) {
      setScore(s => s + 1)
      const ns = streak + 1
      setStreak(ns)
      setMaxStreak(m => Math.max(m, ns))
      setFlashBg('green')
    } else {
      setStreak(0)
      setFlashBg('red')
      addWrongToSession(q, option)
      injectReinforcement(q)
    }
    await postAnswer(q.id, option)
  }

  // ── Skip question ────────────────────────────────────────────────────
  function handleSkip() {
    clearTimeout(timerRef.current)
    setTimerOn(false)
    setFlashBg(null)
    const q = questions[currentIndex]
    setSkippedQuestions(prev => prev.some(x => x.id === q.id) ? prev : [...prev, snapQ(q)])
    if (currentIndex + 1 >= questions.length) {
      setFinished(true)
    } else {
      setCurrentIndex(i => i + 1)
      setSelectedOption(null)
      setIsAnswered(false)
      setIsCorrect(null)
    }
  }

  // ── Show answer without guessing ──────────────────────────────────────
  async function handleShowAnswer() {
    if (isAnswered) return
    clearTimeout(timerRef.current)
    setTimerOn(false)
    const q = questions[currentIndex]
    setIsAnswered(true)
    setIsCorrect(false)
    setSelectedOption(q.correctOption)
    setStreak(0)
    setFlashBg('red')
    recordTiming()
    recordAttempt(q, true)
    addWrongToSession(q)
    try {
      await fetch(`${API_BASE}/see-answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, questionId: q.id })
      })
    } catch (_) {}
  }

  // ── Navigation ────────────────────────────────────────────────────────
  function handleNext() {
    setFlashBg(null)
    if (currentIndex + 1 >= questions.length) {
      setFinished(true)
      // Save topic session if this was a Study Mode run
      if (topicTag) {
        const totalInTopic = TOPIC_TOTALS[topicTag] || questions.length
        const finalScore = score + (isCorrect ? 1 : 0)
        // Save to localStorage (always)
        saveSession(topicTag, questions.length, totalInTopic, finalScore)
        // Save to backend (logged-in users)
        if (userId) {
          fetch(`${API_BASE}/topic-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId,
              topicTag,
              questionsSeen: questions.length,
              questionsTotal: totalInTopic,
              correctCount: finalScore,
            }),
          }).catch(() => {})
        }
      }
    } else {
      setCurrentIndex(i => i + 1)
      setSelectedOption(null)
      setIsAnswered(false)
      setIsCorrect(null)
    }
  }

  function handleExit() { navigate(-1) }

  function restart() {
    setFinished(false); setShowReview(false)
    setCurrentIndex(0); setScore(0)
    setSelectedOption(null); setIsAnswered(false); setIsCorrect(null)
    setFlashBg(null); setStreak(0); setMaxStreak(0)
    setTimings([]); setWrongQuestions([])
    setSkippedQuestions([])
    setReportState('offer')
    injectedCountRef.current = 0
    fetchQuestions()
  }

  // ── Option styling ─────────────────────────────────────────────────────
  function getOptionStyle(key) {
    const q = questions[currentIndex]
    if (!isAnswered) return { borderColor: "var(--border-light)", backgroundColor: "var(--bg-card)", color: "var(--text-primary)" }
    if (key === q?.correctOption) return { borderColor: "#10b981", backgroundColor: "#d1fae5", color: "#065f46" }
    if (key === selectedOption && key !== q?.correctOption) return { borderColor: "#ef4444", backgroundColor: "#fee2e2", color: "#991b1b" }
    return { borderColor: "var(--border-light)", backgroundColor: "var(--bg-card)", color: "var(--text-muted)", opacity: 0.45 }
  }

  function timerColor() {
    if (timeLeft >= 4) return '#10b981'
    if (timeLeft >= 2) return '#f59e0b'
    return '#ef4444'
  }

  // Colour tier for in-session wrong review — uses running stats for this question
  function wrongCardStyle(wq) {
    const stats = getQStats()
    const s = stats[wq.id]
    return s ? focusTierStyle(s) : { bg: '#f0fdf4', border: '#22c55e', text: '#14532d', label: 'First time' }
  }

  const modeLabel = isQuickFire ? '⚡ QuickFire' : '👁 Study Mode'

  // ── Screens ───────────────────────────────────────────────────────────
  if (loading) return (
    <Shell>
      <div className="flex-1 flex items-center justify-center">
        <p style={{ color: "var(--text-muted)" }}>Loading questions...</p>
      </div>
    </Shell>
  )

  if (questions.length === 0) return (
    <Shell>
      <div className="flex-1 flex flex-col items-center justify-center px-6 gap-4 text-center">
        <p style={{ color: "var(--text-muted)" }}>
          {drillFocus
            ? "Nothing flagged yet — keep practising and we'll spot the patterns."
            : "No questions available."}
        </p>
        <button onClick={() => navigate(-1)}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold"
          style={{ backgroundColor: "var(--accent)", color: "#fff" }}>
          ← Back
        </button>
      </div>
    </Shell>
  )

  // ── Results ───────────────────────────────────────────────────────────
  if (finished) {
    const avgTime = timings.length ? timings.reduce((a, b) => a + b, 0) / timings.length : 0
    const badges  = computeBadges({ score, total: questions.length, mode, avgTime, streak: maxStreak })
    const beat    = beatPercent(score, questions.length)
    const pct     = Math.round((score / questions.length) * 100)
    const emoji   = pct === 100 ? '🏆' : pct >= 80 ? '🎯' : pct >= 60 ? '👍' : pct >= 40 ? '📚' : '💪'

    // Wrong answer review panel
    if (showReview) {
      return (
        <Shell>
          <div className="flex-1 flex flex-col px-4 pt-20 pb-32 gap-4">
            <div className="flex items-center justify-between">
              <p className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
                This round · {wrongQuestions.length} to review
              </p>
              <button onClick={() => setShowReview(false)}
                className="text-sm font-medium px-3 py-1 rounded-full"
                style={{ color: "var(--accent)", backgroundColor: "var(--bg-accent)" }}>
                ← Back
              </button>
            </div>

            {wrongQuestions.map((wq, i) => {
              const { bg, border, text, label } = wrongCardStyle(wq)
              return (
                <div key={wq.id} className="rounded-2xl p-4 flex flex-col gap-2"
                  style={{ backgroundColor: bg, border: `2px solid ${border}` }}>

                  {wq.imageUrl && (
                    <div className="flex justify-center mb-1">
                      <img src={wq.imageUrl} alt="sign" className="rounded-xl object-contain"
                        style={{ maxHeight: 88, maxWidth: 88, border: `1px solid ${border}`, padding: 4, backgroundColor: "#fff" }} />
                    </div>
                  )}

                  <p className="text-sm font-medium" style={{ color: "var(--text-primary)" }}>
                    {i + 1}. {wq.question}
                  </p>

                  <div className="rounded-xl px-3 py-2" style={{ backgroundColor: "#d1fae5" }}>
                    <p className="text-xs font-bold" style={{ color: "#065f46" }}>
                      ✓ {wq.correctOption.toUpperCase()}. {wq[`option${wq.correctOption.toUpperCase()}`]}
                    </p>
                  </div>

                  {wq.plainExplanation && (
                    <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                      {wq.plainExplanation}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-1">
                    {wq.handbookChapter && (
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
                        style={{ backgroundColor: "rgba(255,255,255,0.7)", color: text, border: `1px solid ${border}` }}>
                        📖 {wq.handbookChapter}
                      </span>
                    )}
                    <span className="text-xs ml-auto" style={{ color: text, opacity: 0.8 }}>{label}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </Shell>
      )
    }

    // Learning report data
    const coveredChapters = [...new Set(questions.map(q => q.handbookChapter).filter(Boolean))]

    // ── G1 session report (cp_g1_quiz_reports store) ──
    const answeredQs    = questions.filter(q => !skippedQuestions.some(s => s.id === q.id))
    const canSaveReport = answeredQs.length > 0
    const reportBreakdown = buildChapterBreakdown(answeredQs, wrongQuestions)
    const reportSummary   = buildSummary({ score, total: questions.length, chapterBreakdown: reportBreakdown })

    function handleSaveReport() {
      const durationSec = sessionStartRef.current
        ? Math.round((Date.now() - sessionStartRef.current) / 1000)
        : null
      saveQuizReport({
        mode, type, topicTag,
        score,
        total: questions.length,
        accuracy: pct,
        durationSec,
        wrongQuestions: wrongQuestions.map(wq => {
          const corr = wq.correctOption ? wq.correctOption.toUpperCase() : null
          const sel  = wq.selected ? wq.selected.toUpperCase() : null
          return {
            id: wq.id,
            question: wq.question,
            selected: sel ? `${sel}. ${wq[`option${sel}`]}` : null,
            correct: corr ? `${corr}. ${wq[`option${corr}`]}` : null,
            handbookChapter: wq.handbookChapter,
            topicTag,
            imageUrl: wq.imageUrl,
          }
        }),
        chapterBreakdown: reportBreakdown,
        summary: reportSummary,
      })
      setReportState('saved')
    }

    return (
      <Shell>
        <div className="flex-1 flex flex-col px-4 pt-20 pb-32 gap-5">

          <div className="rounded-2xl p-6 text-center"
            style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)" }}>
            <div style={{ fontSize: 52 }}>{emoji}</div>
            <p className="text-4xl font-bold mt-2" style={{ color: "var(--accent)" }}>{score} / {questions.length}</p>
            <p className="text-sm mt-1 font-medium" style={{ color: "var(--text-muted)" }}>{pct}% correct</p>
            {skippedQuestions.length > 0 && (
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{skippedQuestions.length} skipped</p>
            )}
            {isQuickFire && avgTime > 0 && (
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>Avg reaction: {avgTime.toFixed(1)}s</p>
            )}
          </div>

          {/* ── Save session report panel ── */}
          {canSaveReport && reportState !== 'dismissed' && (
            <div className="rounded-2xl p-4 flex flex-col gap-3"
              style={{ backgroundColor: 'var(--bg-card)', border: '2px solid var(--accent)' }}>
              {reportState === 'saved' ? (
                <>
                  <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>✅ Report saved</p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Find it any time under G1 Practice Reports.
                  </p>
                  <button onClick={() => navigate('/quiz-reports')}
                    className="w-full py-2.5 rounded-xl text-sm font-semibold"
                    style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
                    View my reports →
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>📊 Save session report</p>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    {reportSummary}
                  </p>
                  <div className="flex gap-2">
                    <button onClick={handleSaveReport}
                      className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                      style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
                      Save report
                    </button>
                    <button onClick={() => setReportState('dismissed')}
                      className="px-4 py-2.5 rounded-xl text-sm font-medium"
                      style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)' }}>
                      Dismiss
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── Learning Report ── */}
          {coveredChapters.length > 0 && (
            <div className="rounded-2xl p-4 flex flex-col gap-2"
              style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid var(--border-light)' }}>
              <p className="text-xs font-bold uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>
                📖 Topics covered this session
              </p>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {coveredChapters.map(ch => (
                  <span key={ch} className="text-xs px-2.5 py-1 rounded-full font-medium"
                    style={{ backgroundColor: 'var(--bg-accent)', color: 'var(--accent)' }}>
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Skipped stats */}
          {skippedQuestions.length > 0 && (
            <div className="rounded-2xl px-4 py-3 text-center"
              style={{ backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-light)' }}>
              <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{skippedQuestions.length}</p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Skipped this session</p>
            </div>
          )}

          {score > 0 && (
            <div className="rounded-2xl px-5 py-4 text-center"
              style={{ backgroundColor: "var(--bg-accent)", border: "2px solid var(--accent)" }}>
              <p className="text-sm font-bold" style={{ color: "var(--accent)" }}>
                You outperformed <span style={{ fontSize: 20 }}>{beat}%</span> of users
              </p>
            </div>
          )}

          {badges.length > 0 && (
            <div>
              <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>Badges earned</p>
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

          {wrongQuestions.length > 0 && (
            <button onClick={() => setShowReview(true)}
              className="w-full py-3 rounded-xl font-semibold text-sm flex items-center justify-between px-5"
              style={{ backgroundColor: "#eef2ff", border: "2px solid #818cf8", color: "#3730a3" }}>
              <span>📋 Review This Round</span>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full" style={{ backgroundColor: "#818cf8", color: "#fff" }}>
                {wrongQuestions.length}
              </span>
            </button>
          )}

          <button onClick={restart} className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: "var(--accent)", color: "#fff" }}>
            Try Again
          </button>
          <button onClick={() => navigate('/quiz-reports')} className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)", color: "var(--text-primary)" }}>
            📊 My reports
          </button>
          <button onClick={() => navigate(-1)} className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)", color: "var(--text-primary)" }}>
            ← Back
          </button>

        </div>
      </Shell>
    )
  }

  // ── Question screen ───────────────────────────────────────────────────
  const q = questions[currentIndex]
  const options = [
    { key: 'a', label: q.optionA }, { key: 'b', label: q.optionB },
    { key: 'c', label: q.optionC }, { key: 'd', label: q.optionD },
  ]
  const isTimeout    = isAnswered && selectedOption === null
  const flashOverlay = flashBg === 'green' ? 'rgba(16,185,129,0.09)' : flashBg === 'red' ? 'rgba(239,68,68,0.07)' : 'transparent'

  return (
    <div className="max-w-sm mx-auto min-h-screen flex flex-col transition-colors duration-300"
      style={{ background: flashBg ? flashOverlay : "var(--bg-page)" }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-3">

        {/* Mode + progress + exit */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold px-2 py-1 rounded-full"
              style={{ backgroundColor: isQuickFire ? "var(--accent)" : "var(--bg-accent)", color: isQuickFire ? "#fff" : "var(--accent)" }}>
              {modeLabel}
            </span>
            {q._reinforced && (
              <span className="text-xs font-semibold px-2 py-1 rounded-full"
                style={{ backgroundColor: "var(--bg-accent)", color: "var(--accent)", border: "1px solid var(--accent)" }}>
                🔁 Reinforcement practice
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              {currentIndex + 1} / {questions.length} · ✓ {score}
            </p>
            <button onClick={handleExit} title="Quit"
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold active:opacity-60"
              style={{ backgroundColor: "var(--bg-card)", border: "1.5px solid var(--border-color)", color: "var(--text-muted)" }}>
              ✕
            </button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: "var(--border-light)" }}>
          <div className="h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${((currentIndex + 1) / questions.length) * 100}%`, backgroundColor: "var(--accent)" }} />
        </div>

        {/* QuickFire timer */}
        {isQuickFire && (
          <>
            <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--border-light)" }}>
              <div className="h-2 rounded-full transition-all duration-1000 ease-linear"
                style={{
                  width: isAnswered ? '100%' : `${(timeLeft / QUICKFIRE_SECONDS) * 100}%`,
                  backgroundColor: isAnswered ? (isCorrect ? '#10b981' : '#ef4444') : timerColor()
                }} />
            </div>
            {!isAnswered && (
              <div className="flex justify-center">
                <span className="text-3xl font-black tabular-nums leading-none" style={{ color: timerColor() }}>
                  {timeLeft}
                </span>
              </div>
            )}
          </>
        )}

        {/* Sign image */}
        {q.imageUrl && (
          <div className="flex justify-center py-2">
            <img src={q.imageUrl} alt="road sign" className="rounded-xl object-contain"
              decoding="async"
              style={{ maxHeight: 160, maxWidth: 160, border: "2px solid var(--border-light)", padding: 8, backgroundColor: "var(--bg-card)" }} />
          </div>
        )}

        {/* Question */}
        <div className="rounded-2xl p-4" style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)" }}>
          <p className="text-sm leading-relaxed font-medium" style={{ color: "var(--text-primary)" }}>{q.question}</p>
        </div>

        {/* Options */}
        <div className="flex flex-col gap-2">
          {options.map(opt => (
            <button key={opt.key} onClick={() => handleSelect(opt.key)} disabled={isAnswered}
              className="w-full text-left px-4 py-3 rounded-xl border-2 text-sm transition-all duration-150"
              style={getOptionStyle(opt.key)}>
              <span className="font-semibold mr-2">{opt.key.toUpperCase()}.</span>{opt.label}
            </button>
          ))}
        </div>

        {/* ── Action row: See Answer / Skip ── (normal mode, before answering) */}
        {!isQuickFire && !isAnswered && (
          <div className="flex gap-2">
            <button
              onClick={handleShowAnswer}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)' }}>
              See Answer
            </button>
            <button
              onClick={handleSkip}
              className="flex-1 py-2.5 rounded-xl text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)' }}>
              Skip →
            </button>
          </div>
        )}

        {/* Answer reveal panel — both modes, always has handbook ref */}
        {isAnswered && (
          <div className="rounded-2xl p-4 flex flex-col gap-2"
            style={{ backgroundColor: isCorrect ? "#d1fae5" : "#fff7ed", border: `2px solid ${isCorrect ? "#10b981" : "#f59e0b"}` }}>

            <p className="text-sm font-bold" style={{ color: isCorrect ? "#065f46" : "#92400e" }}>
              {isCorrect ? `✓ Correct!${streak > 1 ? `  🔥 ${streak} streak` : ''}` : isTimeout ? "⏱ Time's up!" : "✗ Not quite"}
            </p>

            {!isCorrect && (
              <div className="rounded-xl px-3 py-2" style={{ backgroundColor: "rgba(255,255,255,0.65)" }}>
                <p className="text-xs font-bold" style={{ color: "#065f46" }}>
                  ✓ {q.correctOption.toUpperCase()}. {q[`option${q.correctOption.toUpperCase()}`]}
                </p>
              </div>
            )}

            {q.plainExplanation && (
              <p className="text-xs leading-relaxed" style={{ color: isCorrect ? "#065f46" : "#78350f" }}>
                {q.plainExplanation}
              </p>
            )}

            {/* MTO quote block */}
            {q.mtoQuote && (
              <div className="rounded-xl p-3"
                style={{ backgroundColor: 'rgba(255,255,255,0.55)', border: '1px solid rgba(91,142,168,0.25)' }}>
                <p className="text-xs italic leading-relaxed" style={{ color: '#374151' }}>
                  "{q.mtoQuote}"
                </p>
                <p className="text-xs font-semibold mt-1" style={{ color: '#5B8EA8' }}>
                  — MTO Handbook{q.mtoPage ? `, p.${q.mtoPage}` : ''}{q.handbookChapter ? ` · ${q.handbookChapter}` : ''}
                </p>
              </div>
            )}

            {/* Handbook chips (when no mtoQuote) */}
            {!q.mtoQuote && (
              <div className="flex flex-wrap items-center gap-2 mt-1">
                {q.handbookChapter && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
                    style={{
                      backgroundColor: isCorrect ? "rgba(16,185,129,0.18)" : "rgba(245,158,11,0.18)",
                      color: isCorrect ? "#065f46" : "#92400e"
                    }}>
                    📖 {q.handbookChapter}
                  </span>
                )}
                {q.mtoPage && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
                    style={{
                      backgroundColor: isCorrect ? "rgba(16,185,129,0.12)" : "rgba(245,158,11,0.12)",
                      color: isCorrect ? "#065f46" : "#92400e",
                      border: `1px solid ${isCorrect ? "rgba(16,185,129,0.3)" : "rgba(245,158,11,0.3)"}`
                    }}>
                    p.{q.mtoPage}
                  </span>
                )}
              </div>
            )}

          </div>
        )}

        {/* Manual Next — both modes */}
        {isAnswered && (
          <button onClick={handleNext} className="w-full py-3 rounded-xl font-semibold text-sm mt-1 active:opacity-80"
            style={{ backgroundColor: "var(--accent)", color: "#fff" }}>
            {currentIndex + 1 >= questions.length ? "See Results" : "Next →"}
          </button>
        )}

      </main>
      <BottomBar />
    </div>
  )
}

function Shell({ children }) {
  return (
    <div className="max-w-sm mx-auto min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }}>
      <TopBar />{children}<BottomBar />
    </div>
  )
}
