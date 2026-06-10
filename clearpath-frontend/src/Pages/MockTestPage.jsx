import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'
import { saveQuizReport, buildChapterBreakdown, buildSummary, getQuizReports } from '../utils/quizReports'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'
const TEST_SECONDS = 30 * 60   // 30-minute overall countdown
const PASS_RATIO = 0.8         // ≥80% in EACH section to pass

function fmtClock(totalSec) {
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export default function MockTestPage() {
  const navigate = useNavigate()

  // ── Data: two sections — A: signs, B: rules ──
  const [sections, setSections] = useState([])   // [{ key, name, short, questions }]
  const [loading, setLoading]   = useState(true)

  // ── Curated sets: { "1": 40, ... } from /mock-sets, or null ⇒ fallback (random questions) ──
  const [setCounts, setSetCounts] = useState(null)
  const [setNo, setSetNo]         = useState(null)   // currently selected set number

  // ── Flow: 'picker' (set picker) → 'intro' (section intro screen) → 'test' … → 'results' ──
  const [phase, setPhase]           = useState('picker')
  const [secIndex, setSecIndex]     = useState(0)
  const [qIndex, setQIndex]         = useState(0)
  const [selected, setSelected]     = useState(null)
  const [answers, setAnswers]       = useState({})   // questionId -> 'a'|'b'|'c'|'d'
  const [timedOut, setTimedOut]     = useState(false)

  // ── Overall countdown ──
  const [secondsLeft, setSecondsLeft] = useState(TEST_SECONDS)
  const [timerOn, setTimerOn]         = useState(false)

  // ── Report panel state: 'offer' | 'saved' | 'dismissed' ──
  const [reportState, setReportState] = useState('offer')
  const testStartRef                   = useRef(null)

  const userId = localStorage.getItem('userId')
    ? parseInt(localStorage.getItem('userId'))
    : null

  // ── Fallback: random 20+20 (used when /mock-sets is unavailable) ──────
  async function fetchSections() {
    setLoading(true)
    try {
      const buildUrl = (type) => {
        let url = `${API_BASE}/questions?type=${type}&limit=20`
        if (userId) url += `&userId=${userId}`
        return url
      }
      const [signsRes, rulesRes] = await Promise.all([
        fetch(buildUrl('road_sign')),
        fetch(buildUrl('road_rule')),
      ])
      const signs = await signsRes.json()
      const rules = await rulesRes.json()
      const next = [
        { key: 'signs', name: 'Section A: Road Signs',        short: 'Signs', questions: Array.isArray(signs) ? signs : [] },
        { key: 'rules', name: 'Section B: Rules of the Road', short: 'Rules', questions: Array.isArray(rules) ? rules : [] },
      ].filter(s => s.questions.length > 0)
      setSections(next)
    } catch (e) {
      console.error(e)
      setSections([])
    } finally {
      setLoading(false)
    }
  }

  // ── Discover available curated sets; fall back to random mode on failure ──
  useEffect(() => {
    let cancelled = false
    async function init() {
      try {
        const res = await fetch(`${API_BASE}/mock-sets`)
        if (!res.ok) throw new Error(`mock-sets ${res.status}`)
        const data = await res.json()
        const keys = data && typeof data === 'object' ? Object.keys(data) : []
        if (keys.length === 0) throw new Error('no sets')
        if (cancelled) return
        setSetCounts(data)
        setPhase('picker')
        setLoading(false)
      } catch (e) {
        // Backend without set endpoints → old behaviour: random 20+20, no picker
        if (cancelled) return
        setSetCounts(null)
        setPhase('intro')
        fetchSections()
      }
    }
    init()
    return () => { cancelled = true }
  }, [])

  // ── Reset all per-attempt test state ──────────────────────────────────
  function resetTestState() {
    setSecIndex(0); setQIndex(0)
    setSelected(null); setAnswers({})
    setTimedOut(false)
    setSecondsLeft(TEST_SECONDS); setTimerOn(false)
    setReportState('offer')
    testStartRef.current = null
  }

  // ── Load one curated set and enter the Section A intro flow ──────────
  async function loadSet(n) {
    setLoading(true)
    resetTestState()
    try {
      const res = await fetch(`${API_BASE}/mock-set/${n}`)
      if (!res.ok) throw new Error(`mock-set ${res.status}`)
      const qs = await res.json()
      const list  = Array.isArray(qs) ? qs : []
      const signs = list.filter(q => q.type === 'road_sign')
      const rules = list.filter(q => q.type !== 'road_sign')   // road_rule + scenario
      const next = [
        { key: 'signs', name: 'Section A: Road Signs',        short: 'Signs', questions: signs },
        { key: 'rules', name: 'Section B: Rules of the Road', short: 'Rules', questions: rules },
      ].filter(s => s.questions.length > 0)
      setSections(next)
      setSetNo(n)
      setPhase(next.length > 0 ? 'intro' : 'picker')
    } catch (e) {
      console.error(e)
      setSections([])
      setSetNo(n)
      setPhase('intro')   // shows the "no questions" screen with a way back
    } finally {
      setLoading(false)
    }
  }

  // ── Preload sign images up front (same approach as QuizPage) ──
  useEffect(() => {
    sections.forEach(sec => sec.questions.forEach(q => {
      if (q.imageUrl) {
        const img = new Image()
        img.decoding = 'async'
        img.src = q.imageUrl
      }
    }))
  }, [sections])

  // ── Countdown: runs once started, stops at results; 0 ⇒ auto-submit ──
  useEffect(() => {
    if (!timerOn || phase === 'results') return
    if (secondsLeft <= 0) {
      setTimedOut(true)
      setTimerOn(false)
      setPhase('results')
      return
    }
    const t = setTimeout(() => setSecondsLeft(s => s - 1), 1000)
    return () => clearTimeout(t)
  }, [timerOn, secondsLeft, phase])

  // ── Helpers ───────────────────────────────────────────────────────────
  function passMarkFor(sec) {
    return Math.ceil(sec.questions.length * PASS_RATIO)
  }

  function sectionScore(sec) {
    return sec.questions.filter(q => answers[q.id] === q.correctOption).length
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

  function startSection() {
    if (!timerOn) {
      setTimerOn(true)
      testStartRef.current = Date.now()
    }
    setPhase('test')
  }

  // ── Confirm selection, move forward (no going back, no skip) ──────────
  function handleNext() {
    if (selected === null) return
    const sec = sections[secIndex]
    const q   = sec.questions[qIndex]
    setAnswers(prev => ({ ...prev, [q.id]: selected }))
    postAnswer(q.id, selected)
    setSelected(null)

    if (qIndex + 1 < sec.questions.length) {
      setQIndex(i => i + 1)
    } else if (secIndex + 1 < sections.length) {
      setSecIndex(i => i + 1)
      setQIndex(0)
      setPhase('intro')   // brief intro before the next section
    } else {
      setTimerOn(false)
      setPhase('results')
    }
  }

  function handleExit() {
    if (phase === 'results' || window.confirm('Exit the mock test? Your progress will be lost.')) {
      navigate('/study-mode')
    }
  }

  // "Try again": curated mode → back to the set picker; fallback mode → refetch random questions
  function restart() {
    resetTestState()
    if (setCounts) {
      setSections([])
      setSetNo(null)
      setPhase('picker')
    } else {
      setSections([])
      setPhase('intro')
      fetchSections()
    }
  }

  // "Retry this set": rerun the same curated set (questions already in state)
  function retrySameSet() {
    resetTestState()
    setPhase('intro')
  }

  // ── Screens ───────────────────────────────────────────────────────────
  if (loading) return (
    <Shell>
      <div className="flex-1 flex items-center justify-center">
        <p style={{ color: 'var(--text-muted)' }}>Preparing your mock test...</p>
      </div>
    </Shell>
  )

  // ── Set picker (curated mode only) ────────────────────────────────────
  if (phase === 'picker' && setCounts) {
    const setNos = Object.keys(setCounts).map(Number).filter(n => !Number.isNaN(n)).sort((a, b) => a - b)
    const mockReports = getQuizReports().filter(r => r.mode === 'mock' && r.setNo != null)

    function setStatus(n) {
      const attempts = mockReports.filter(r => Number(r.setNo) === n)
      if (attempts.length === 0) return { attempted: false }
      const best = attempts.reduce((b, r) => (r.score > b.score ? r : b), attempts[0])
      const reportPassed = (r) => Array.isArray(r.sections) && r.sections.length > 0
        ? r.sections.every(s => s.passed)
        : (r.accuracy != null ? r.accuracy >= 80 : (r.total > 0 && (r.score / r.total) * 100 >= 80))
      return { attempted: true, bestScore: best.score, bestTotal: best.total, passed: attempts.some(reportPassed) }
    }

    return (
      <Shell>
        <div className="flex-1 flex flex-col px-4 pt-20 pb-32 gap-5">
          <div className="text-center">
            <h1 className="text-xl font-bold mt-1" style={{ color: 'var(--text-primary)' }}>Mock G1 Test</h1>
            <p className="text-sm mt-1 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              40 questions per set — 20 signs + 20 rules. You need 80% in each section to pass. ⏱ 30 minutes.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {setNos.map(n => {
              const st = setStatus(n)
              return (
                <button key={n} onClick={() => loadSet(n)}
                  className="text-left flex items-center active:opacity-75 transition-opacity"
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: `1.5px solid ${st.passed ? '#10b981' : 'var(--border-color)'}`,
                    borderRadius: 16,
                    padding: '14px 14px',
                    gap: 10,
                    minHeight: 72,
                  }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 12, flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: st.passed ? '#d1fae5' : 'var(--bg-accent)',
                    color: st.passed ? '#065f46' : 'var(--accent)',
                    fontSize: 15, fontWeight: 800,
                  }}>
                    {st.passed ? '✓' : n}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                      Set {n}
                    </p>
                    <p style={{ margin: 0, fontSize: 10.5, color: st.passed ? '#10b981' : 'var(--text-muted)', lineHeight: 1.4, fontWeight: st.passed ? 700 : 400 }}>
                      {st.attempted
                        ? `Best: ${st.bestScore}/${st.bestTotal}${st.passed ? ' · Passed' : ''}`
                        : 'Not started'}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          <button onClick={() => navigate('/study-mode')}
            className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: 'var(--bg-card)', border: '2px solid var(--border-color)', color: 'var(--text-primary)' }}>
            ← Back to Study Mode
          </button>
        </div>
      </Shell>
    )
  }

  if (sections.length === 0) return (
    <Shell>
      <div className="flex-1 flex flex-col items-center justify-center px-6 gap-4 text-center">
        <p style={{ color: 'var(--text-muted)' }}>No questions available right now. Try again in a moment.</p>
        <button onClick={() => (setCounts ? setPhase('picker') : navigate('/study-mode'))}
          className="px-5 py-2.5 rounded-xl text-sm font-semibold"
          style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
          ← Back
        </button>
      </div>
    </Shell>
  )

  // ── Results ───────────────────────────────────────────────────────────
  if (phase === 'results') {
    const sectionResults = sections.map(sec => {
      const score = sectionScore(sec)
      const mark  = passMarkFor(sec)
      return { name: sec.name, short: sec.short, score, total: sec.questions.length, passMark: mark, passed: score >= mark }
    })
    const passed     = sectionResults.every(s => s.passed)
    const allQs      = sections.flatMap(s => s.questions)
    const totalScore = sectionResults.reduce((a, s) => a + s.score, 0)
    const total      = allQs.length
    const pct        = total > 0 ? Math.round((totalScore / total) * 100) : 0

    // Wrong + unanswered review items
    const reviewQs = allQs
      .filter(q => answers[q.id] !== q.correctOption)
      .map(q => ({ ...q, selected: answers[q.id] || null }))

    // ── Report data ──
    const reportBreakdown = buildChapterBreakdown(allQs, reviewQs)
    const baseSummary     = buildSummary({ score: totalScore, total, chapterBreakdown: reportBreakdown })
    const sectionLine     = 'Mock G1 sections: ' + sectionResults
      .map(s => `${s.short} ${s.score}/${s.total} (${s.passed ? 'pass' : 'fail'})`)
      .join(', ') + ` — overall ${passed ? 'PASS' : 'FAIL'}.`
    const reportSummary   = setNo != null
      ? `Mock Test · Set ${setNo} · ${sectionLine} ${baseSummary}`
      : `${sectionLine} ${baseSummary}`

    function handleSaveReport() {
      const durationSec = testStartRef.current
        ? Math.round((Date.now() - testStartRef.current) / 1000)
        : null
      saveQuizReport({
        mode: 'mock', type: 'mock_g1', topicTag: null,
        setNo: setNo != null ? setNo : undefined,
        score: totalScore,
        total,
        accuracy: pct,
        durationSec,
        sections: sectionResults.map(s => ({ name: s.name, score: s.score, total: s.total, passed: s.passed })),
        wrongQuestions: reviewQs.map(wq => {
          const corr = wq.correctOption ? wq.correctOption.toUpperCase() : null
          const sel  = wq.selected ? wq.selected.toUpperCase() : null
          return {
            id: wq.id,
            question: wq.question,
            selected: sel ? `${sel}. ${wq[`option${sel}`]}` : null,
            correct: corr ? `${corr}. ${wq[`option${corr}`]}` : null,
            handbookChapter: wq.handbookChapter,
            topicTag: null,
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

          {/* ── PASS / FAIL banner ── */}
          <div className="rounded-2xl p-6 text-center"
            style={{
              backgroundColor: passed ? '#d1fae5' : '#fee2e2',
              border: `2px solid ${passed ? '#10b981' : '#ef4444'}`,
            }}>
            <div style={{ fontSize: 52 }}>{passed ? '🏆' : '📚'}</div>
            <p className="text-3xl font-black mt-2" style={{ color: passed ? '#065f46' : '#991b1b' }}>
              {passed ? 'PASS' : 'FAIL'}
            </p>
            <p className="text-sm mt-1 font-medium" style={{ color: passed ? '#065f46' : '#991b1b' }}>
              {setNo != null ? `Set ${setNo} · ` : ''}Overall {totalScore} / {total} ({pct}%)
            </p>
            {timedOut && (
              <p className="text-xs mt-1 font-semibold" style={{ color: '#991b1b' }}>
                ⏱ Time expired — unanswered questions counted as wrong
              </p>
            )}
            <p className="text-xs mt-2" style={{ color: passed ? '#065f46' : '#991b1b', opacity: 0.85 }}>
              You need 80% in each section to pass the real G1.
            </p>
          </div>

          {/* ── Per-section scores ── */}
          <div className="flex flex-col gap-2">
            {sectionResults.map(s => (
              <div key={s.name} className="rounded-2xl px-4 py-3 flex items-center justify-between"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: `2px solid ${s.passed ? '#10b981' : '#ef4444'}`,
                }}>
                <div>
                  <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>{s.name}</p>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Pass mark: {s.passMark}/{s.total}
                  </p>
                </div>
                <p className="text-base font-bold" style={{ color: s.passed ? '#065f46' : '#991b1b' }}>
                  {s.score}/{s.total} {s.passed ? '✓' : '✗'}
                </p>
              </div>
            ))}
          </div>

          {/* ── Save report panel (same pattern as QuizPage) ── */}
          {reportState !== 'dismissed' && (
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
                  <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>📊 Save mock test report</p>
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

          {/* ── Review wrong / unanswered ── */}
          {reviewQs.length > 0 && (
            <div className="flex flex-col gap-3">
              <p className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                📋 To review · {reviewQs.length}
              </p>
              {reviewQs.map((wq, i) => {
                const corr = wq.correctOption ? wq.correctOption.toUpperCase() : null
                const sel  = wq.selected ? wq.selected.toUpperCase() : null
                return (
                  <div key={wq.id} className="rounded-2xl p-4 flex flex-col gap-2"
                    style={{ backgroundColor: '#fff7ed', border: '2px solid #f59e0b' }}>

                    {wq.imageUrl && (
                      <div className="flex justify-center mb-1">
                        <img src={wq.imageUrl} alt="sign" className="rounded-xl object-contain"
                          style={{ maxHeight: 88, maxWidth: 88, border: '1px solid #f59e0b', padding: 4, backgroundColor: '#fff' }} />
                      </div>
                    )}

                    <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                      {i + 1}. {wq.question}
                    </p>

                    <div className="rounded-xl px-3 py-2" style={{ backgroundColor: '#fee2e2' }}>
                      <p className="text-xs font-bold" style={{ color: '#991b1b' }}>
                        ✗ Your answer: {sel ? `${sel}. ${wq[`option${sel}`]}` : '(no answer)'}
                      </p>
                    </div>

                    <div className="rounded-xl px-3 py-2" style={{ backgroundColor: '#d1fae5' }}>
                      <p className="text-xs font-bold" style={{ color: '#065f46' }}>
                        ✓ {corr}. {wq[`option${corr}`]}
                      </p>
                    </div>

                    {wq.plainExplanation && (
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {wq.plainExplanation}
                      </p>
                    )}

                    {wq.handbookChapter && (
                      <div className="flex items-center mt-1">
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
                          style={{ backgroundColor: 'rgba(255,255,255,0.7)', color: '#92400e', border: '1px solid #f59e0b' }}>
                          📖 {wq.handbookChapter}
                        </span>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <button onClick={restart} className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
            {setCounts ? 'Try again — pick a set' : 'Try again'}
          </button>
          {setCounts && setNo != null && (
            <button onClick={retrySameSet} className="w-full py-3 rounded-xl font-semibold text-sm"
              style={{ backgroundColor: 'var(--bg-card)', border: '2px solid var(--accent)', color: 'var(--accent)' }}>
              Retry this set (Set {setNo})
            </button>
          )}
          <button onClick={() => navigate('/study-mode')} className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: 'var(--bg-card)', border: '2px solid var(--border-color)', color: 'var(--text-primary)' }}>
            ← Back to Study Mode
          </button>

        </div>
      </Shell>
    )
  }

  // ── Section intro screen ──────────────────────────────────────────────
  if (phase === 'intro') {
    const sec = sections[secIndex]
    const isFirst = secIndex === 0
    return (
      <Shell>
        <div className="flex-1 flex flex-col items-center justify-center px-6 gap-5 text-center">
          <div style={{ fontSize: 52 }}>{sec.key === 'signs' ? '🪧' : '📋'}</div>
          <div>
            <p className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{sec.name}</p>
            <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{sec.questions.length} questions</p>
          </div>

          {isFirst && (
            <div className="rounded-2xl p-4 text-left w-full"
              style={{ backgroundColor: 'var(--bg-card)', border: '2px solid var(--border-color)' }}>
              <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: 'var(--text-muted)' }}>
                How it works
              </p>
              <ul className="text-xs leading-relaxed flex flex-col gap-1.5" style={{ color: 'var(--text-muted)' }}>
                <li>• 2 sections, just like the real G1 — signs first, then rules</li>
                <li>• You need <b>80% in each section</b> to pass</li>
                <li>• No feedback until the end — pick and move on</li>
                <li>• No skipping, no going back</li>
                <li>• ⏱ 30 minutes total — unanswered counts as wrong</li>
              </ul>
            </div>
          )}

          {!isFirst && (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              ⏱ {fmtClock(secondsLeft)} remaining — the clock keeps running.
            </p>
          )}

          <button onClick={startSection}
            className="w-full py-3 rounded-xl font-semibold text-sm"
            style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
            {isFirst ? 'Start the test →' : `Start ${sec.short} →`}
          </button>

          <button onClick={handleExit}
            className="text-sm font-medium"
            style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}>
            Exit
          </button>
        </div>
      </Shell>
    )
  }

  // ── Question screen ───────────────────────────────────────────────────
  const sec = sections[secIndex]
  const q   = sec.questions[qIndex]
  const options = [
    { key: 'a', label: q.optionA }, { key: 'b', label: q.optionB },
    { key: 'c', label: q.optionC }, { key: 'd', label: q.optionD },
  ]
  const lowTime = secondsLeft <= 120

  function optionStyle(key) {
    if (key === selected) return { borderColor: 'var(--accent)', backgroundColor: 'var(--bg-accent)', color: 'var(--text-primary)' }
    return { borderColor: 'var(--border-light)', backgroundColor: 'var(--bg-card)', color: 'var(--text-primary)' }
  }

  return (
    <div className="max-w-sm mx-auto min-h-screen flex flex-col" style={{ background: 'var(--bg-page)' }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-3">

        {/* Section + progress + timer + exit */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold px-2 py-1 rounded-full"
              style={{ backgroundColor: 'var(--bg-accent)', color: 'var(--accent)' }}>
              🏆 {sec.name}
            </span>
            {setNo != null && (
              <span className="text-xs font-semibold px-2 py-1 rounded-full"
                style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)' }}>
                Set {setNo}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {qIndex + 1} / {sec.questions.length}
            </p>
            <span className="text-xs font-bold tabular-nums px-2 py-1 rounded-full"
              style={{
                backgroundColor: lowTime ? '#fee2e2' : 'var(--bg-card)',
                border: `1.5px solid ${lowTime ? '#ef4444' : 'var(--border-color)'}`,
                color: lowTime ? '#991b1b' : 'var(--text-primary)',
              }}>
              ⏱ {fmtClock(secondsLeft)}
            </span>
            <button onClick={handleExit} title="Exit"
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold active:opacity-60"
              style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid var(--border-color)', color: 'var(--text-muted)' }}>
              ✕
            </button>
          </div>
        </div>

        {/* Subtle progress bar */}
        <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: 'var(--border-light)' }}>
          <div className="h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${((qIndex + 1) / sec.questions.length) * 100}%`, backgroundColor: 'var(--accent)' }} />
        </div>

        {/* Sign image */}
        {q.imageUrl && (
          <div className="flex justify-center py-2">
            <img src={q.imageUrl} alt="road sign" className="rounded-xl object-contain"
              decoding="async"
              style={{ maxHeight: 160, maxWidth: 160, border: '2px solid var(--border-light)', padding: 8, backgroundColor: 'var(--bg-card)' }} />
          </div>
        )}

        {/* Question */}
        <div className="rounded-2xl p-4" style={{ backgroundColor: 'var(--bg-card)', border: '2px solid var(--border-color)' }}>
          <p className="text-sm leading-relaxed font-medium" style={{ color: 'var(--text-primary)' }}>{q.question}</p>
        </div>

        {/* Options — selecting highlights, no feedback */}
        <div className="flex flex-col gap-2">
          {options.map(opt => (
            <button key={opt.key} onClick={() => setSelected(opt.key)}
              className="w-full text-left px-4 py-3 rounded-xl border-2 text-sm transition-all duration-150"
              style={optionStyle(opt.key)}>
              <span className="font-semibold mr-2">{opt.key.toUpperCase()}.</span>{opt.label}
            </button>
          ))}
        </div>

        {/* Next — enabled only after selecting */}
        <button onClick={handleNext} disabled={selected === null}
          className="w-full py-3 rounded-xl font-semibold text-sm mt-1 active:opacity-80"
          style={{
            backgroundColor: selected === null ? 'var(--border-light)' : 'var(--accent)',
            color: selected === null ? 'var(--text-muted)' : '#fff',
            cursor: selected === null ? 'not-allowed' : 'pointer',
          }}>
          {qIndex + 1 >= sec.questions.length
            ? (secIndex + 1 >= sections.length ? 'Finish test' : 'Next section →')
            : 'Next →'}
        </button>

      </main>
      <BottomBar />
    </div>
  )
}

function Shell({ children }) {
  return (
    <div className="max-w-sm mx-auto min-h-screen flex flex-col" style={{ background: 'var(--bg-page)' }}>
      <TopBar />{children}<BottomBar />
    </div>
  )
}
