import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'
import { getQuizReports, deleteQuizReport } from '../utils/quizReports'

const TYPE_LABELS = {
  road_sign: 'Road Signs',
  road_rule: 'Road Rules',
  mock_g1: 'Mock G1 Test',
}

function reportArea(r) {
  if (r.type && TYPE_LABELS[r.type]) return TYPE_LABELS[r.type]
  if (r.topicTag) return r.topicTag.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  if (r.mode === 'quickfire') return 'QuickFire'
  return 'Mixed'
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function formatDuration(sec) {
  if (sec == null) return null
  const m = Math.floor(sec / 60), s = sec % 60
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

export default function QuizReportsPage() {
  const navigate = useNavigate()
  const [reports, setReports]       = useState(() => getQuizReports())
  const [expandedId, setExpandedId] = useState(null)

  function handleDelete(id) {
    deleteQuizReport(id)
    setReports(getQuizReports())
    if (expandedId === id) setExpandedId(null)
  }

  // Group by local date, newest date (and newest run) first
  const sorted = [...reports].sort((a, b) => new Date(b.date) - new Date(a.date))
  const groups = []
  sorted.forEach(r => {
    const label = formatDate(r.date)
    const g = groups.find(x => x.label === label)
    if (g) g.items.push(r)
    else groups.push({ label, items: [r] })
  })

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col" style={{ background: 'var(--bg-page)' }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-5">

        {/* Header */}
        <div>
          <h1 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>G1 Practice Reports</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            Saved session reports from your G1 quiz practice
          </p>
        </div>

        {/* Empty state */}
        {reports.length === 0 && (
          <div className="rounded-2xl p-6 text-center flex flex-col gap-3"
            style={{ backgroundColor: 'var(--bg-card)', border: '2px solid var(--border-light)' }}>
            <div style={{ fontSize: 40 }}>📊</div>
            <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>No reports yet</p>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Finish a quiz session and tap "Save session report" to keep a record of what to review.
            </p>
            <button onClick={() => navigate('/study-mode')}
              className="mt-1 w-full py-3 rounded-xl font-semibold text-sm"
              style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
              Start practising →
            </button>
          </div>
        )}

        {/* Grouped list */}
        {groups.map(group => (
          <section key={group.label}>
            <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: 'var(--text-muted)' }}>
              {group.label}
            </p>
            <div className="flex flex-col gap-2">
              {group.items.map(r => {
                const expanded = expandedId === r.id
                const pct = r.accuracy != null ? r.accuracy : (r.total > 0 ? Math.round((r.score / r.total) * 100) : 0)
                const duration = formatDuration(r.durationSec)
                return (
                  <div key={r.id} className="rounded-2xl overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-card)', border: `2px solid ${expanded ? 'var(--accent)' : 'var(--border-color)'}` }}>

                    {/* Entry header */}
                    <button onClick={() => setExpandedId(expanded ? null : r.id)}
                      className="w-full text-left p-4 flex items-center gap-3 active:opacity-75 transition-opacity">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                        style={{ backgroundColor: 'var(--bg-accent)' }}>
                        {r.wrongQuestions?.length ? '📋' : '🎯'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                          G1 Quiz · {formatDate(r.date)} · Run #{r.runOfDay} · {reportArea(r)}{r.mode === 'mock' && r.setNo != null ? ` · Set ${r.setNo}` : ''} · {r.score}/{r.total} ({pct}%)
                        </p>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          {r.mode === 'mock' ? '🏆 Mock Test' : r.mode === 'quickfire' ? '⚡ QuickFire' : '👁 Study Mode'}
                          {duration ? ` · ${duration}` : ''}
                          {r.wrongQuestions?.length ? ` · ${r.wrongQuestions.length} to review` : ' · no mistakes'}
                        </p>
                      </div>
                      <span style={{ color: 'var(--text-muted)', fontSize: 18 }}>{expanded ? '▾' : '›'}</span>
                    </button>

                    {/* Expanded detail */}
                    {expanded && (
                      <div className="px-4 pb-4 flex flex-col gap-3"
                        style={{ borderTop: '1px solid var(--border-light)' }}>

                        {/* Score */}
                        <div className="text-center pt-3">
                          <p className="text-3xl font-bold" style={{ color: 'var(--accent)' }}>{r.score} / {r.total}</p>
                          <p className="text-xs mt-0.5 font-medium" style={{ color: 'var(--text-muted)' }}>{pct}% correct</p>
                        </div>

                        {/* Mock test section scores */}
                        {r.sections?.length > 0 && (
                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest mb-1.5" style={{ color: 'var(--text-muted)' }}>
                              🏆 Section scores
                            </p>
                            <div className="flex flex-col gap-1">
                              {r.sections.map(s => (
                                <div key={s.name} className="flex items-center justify-between rounded-xl px-3 py-2"
                                  style={{ backgroundColor: s.passed ? '#f0fdf4' : '#fee2e2', border: `1px solid ${s.passed ? '#bbf7d0' : '#fecaca'}` }}>
                                  <p className="text-xs font-medium" style={{ color: s.passed ? '#14532d' : '#991b1b' }}>{s.name}</p>
                                  <p className="text-xs font-bold" style={{ color: s.passed ? '#14532d' : '#991b1b' }}>
                                    {s.score}/{s.total} {s.passed ? '✓' : '✗'}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Chapter breakdown */}
                        {r.chapterBreakdown?.length > 0 && (
                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest mb-1.5" style={{ color: 'var(--text-muted)' }}>
                              📖 Chapter breakdown
                            </p>
                            <div className="flex flex-col gap-1">
                              {r.chapterBreakdown.map(c => (
                                <div key={c.chapter} className="flex items-center justify-between rounded-xl px-3 py-2"
                                  style={{ backgroundColor: c.wrong > 0 ? '#fff7ed' : '#f0fdf4', border: `1px solid ${c.wrong > 0 ? '#fed7aa' : '#bbf7d0'}` }}>
                                  <p className="text-xs font-medium" style={{ color: c.wrong > 0 ? '#92400e' : '#14532d' }}>{c.chapter}</p>
                                  <p className="text-xs font-bold" style={{ color: c.wrong > 0 ? '#92400e' : '#14532d' }}>
                                    {c.wrong > 0 ? `${c.wrong} wrong / ${c.total}` : `${c.total} correct`}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Wrong questions */}
                        {r.wrongQuestions?.length > 0 && (
                          <div>
                            <p className="text-xs font-bold uppercase tracking-widest mb-1.5" style={{ color: 'var(--text-muted)' }}>
                              ✗ Questions to review ({r.wrongQuestions.length})
                            </p>
                            <div className="flex flex-col gap-2">
                              {r.wrongQuestions.map((wq, i) => (
                                <div key={wq.id ?? i} className="rounded-xl p-3 flex gap-3"
                                  style={{ backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-light)' }}>
                                  {wq.imageUrl && (
                                    <img src={wq.imageUrl} alt="sign" className="rounded-lg object-contain flex-shrink-0"
                                      style={{ width: 52, height: 52, border: '1px solid var(--border-light)', padding: 3, backgroundColor: '#fff' }} />
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-medium leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                                      {i + 1}. {wq.question}
                                    </p>
                                    <p className="text-xs mt-1" style={{ color: '#991b1b' }}>
                                      Your answer: {wq.selected || '(no answer)'}
                                    </p>
                                    <p className="text-xs mt-0.5 font-semibold" style={{ color: '#065f46' }}>
                                      Correct: {wq.correct}
                                    </p>
                                    {wq.handbookChapter && (
                                      <span className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full mt-1.5"
                                        style={{ backgroundColor: 'var(--bg-accent)', color: 'var(--accent)' }}>
                                        📖 {wq.handbookChapter}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Summary / study tip */}
                        {r.summary && (
                          <div className="rounded-xl p-3"
                            style={{ backgroundColor: '#eef2ff', border: '1px solid #a5b4fc' }}>
                            <p className="text-xs font-bold mb-1" style={{ color: '#3730a3' }}>💡 Summary</p>
                            <p className="text-xs leading-relaxed" style={{ color: '#4338ca' }}>{r.summary}</p>
                          </div>
                        )}

                        {/* Delete */}
                        <button onClick={() => handleDelete(r.id)}
                          className="w-full py-2.5 rounded-xl text-sm font-medium"
                          style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid #fecaca', color: '#dc2626' }}>
                          🗑 Delete this report
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        ))}

      </main>
      <BottomBar />
    </div>
  )
}
