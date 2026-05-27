import { useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'
import { shouldShowFocusPrompt } from '../utils/quizStats'

export default function QuizHubPage() {
  const navigate = useNavigate()
  const [comingSoon, setComingSoon]           = useState(null)
  const [showDrillPrompt, setShowDrillPrompt] = useState(false)

  useEffect(() => {
    if (shouldShowFocusPrompt()) setShowDrillPrompt(true)
  }, [])

  const go        = (type, mode, limit) => navigate(`/quiz?type=${type}&mode=${mode}&limit=${limit}`)
  const drillFocus = () => navigate(`/quiz?mode=normal&drill=focus&limit=20`)

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }}>
      <TopBar />

      <main className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-5">

        {/* Header */}
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>G1 Knowledge Test</h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>Ontario car & truck licence practice</p>
        </div>

        {/* Study partner prompt — calm indigo, positive framing, no numbers, no "weak" */}
        {showDrillPrompt && (
          <div className="rounded-2xl p-4 flex flex-col gap-3"
            style={{ backgroundColor: "#eef2ff", border: "2px solid #a5b4fc" }}>
            <div className="flex items-start gap-3">
              <span style={{ fontSize: 26, lineHeight: 1 }}>🤝</span>
              <div className="flex-1">
                <p className="font-bold text-sm" style={{ color: "#3730a3" }}>
                  Your study partner has a plan
                </p>
                <p className="text-xs mt-1 leading-relaxed" style={{ color: "#4338ca" }}>
                  We've spotted a few questions worth revisiting. Take your time — work through them once and they'll stick.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={drillFocus}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                style={{ backgroundColor: "#6366f1", color: "#fff" }}>
                Let's Go →
              </button>
              <button
                onClick={() => setShowDrillPrompt(false)}
                className="px-4 py-2.5 rounded-xl text-sm font-medium"
                style={{ backgroundColor: "var(--bg-card)", border: "1.5px solid var(--border-color)", color: "var(--text-muted)" }}>
                Later
              </button>
            </div>
          </div>
        )}

        {/* ── Road Signs ── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>
            🪧 Road Signs
          </p>
          <div className="flex flex-col gap-2">

            {/* Normal */}
            <button
              onClick={() => go('road_sign', 'normal', 20)}
              className="w-full text-left rounded-2xl p-4 flex items-center gap-4 active:opacity-75 transition-opacity"
              style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)" }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ backgroundColor: "var(--bg-accent)" }}>
                👁
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>Study Mode</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>20 questions · Take your time</p>
              </div>
              <span style={{ color: "var(--text-muted)", fontSize: 18 }}>›</span>
            </button>

            {/* QuickFire */}
            <button
              onClick={() => go('road_sign', 'quickfire', 15)}
              className="w-full text-left rounded-2xl p-4 flex items-center gap-4 active:opacity-75 transition-opacity"
              style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--accent)" }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ backgroundColor: "var(--bg-accent)" }}>
                ⚡
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                  QuickFire
                  <span className="ml-2 text-xs font-semibold px-1.5 py-0.5 rounded-full"
                    style={{ backgroundColor: "var(--accent)", color: "#fff" }}>
                    5s
                  </span>
                </p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>15 questions · React like you're driving</p>
              </div>
              <span style={{ color: "var(--accent)", fontSize: 18 }}>›</span>
            </button>

          </div>
        </section>

        {/* ── Road Rules ── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>
            📋 Road Rules
          </p>
          <div className="flex flex-col gap-2">

            <button
              onClick={() => go('road_rule', 'normal', 20)}
              className="w-full text-left rounded-2xl p-4 flex items-center gap-4 active:opacity-75 transition-opacity"
              style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)" }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ backgroundColor: "var(--bg-accent)" }}>
                📖
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>Study Mode</p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>20 questions · Laws & regulations</p>
              </div>
              <span style={{ color: "var(--text-muted)", fontSize: 18 }}>›</span>
            </button>

            {/* QuickFire */}
            <button
              onClick={() => go('road_rule', 'quickfire', 15)}
              className="w-full text-left rounded-2xl p-4 flex items-center gap-4 active:opacity-75 transition-opacity"
              style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-color)" }}>
              <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
                style={{ backgroundColor: "var(--bg-accent)" }}>
                ⚡
              </div>
              <div className="flex-1">
                <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
                  QuickFire
                  <span className="ml-2 text-xs font-semibold px-1.5 py-0.5 rounded-full"
                    style={{ backgroundColor: "var(--border-color)", color: "var(--text-muted)" }}>
                    5s
                  </span>
                </p>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>15 questions · Speed drill</p>
              </div>
              <span style={{ color: "var(--text-muted)", fontSize: 18 }}>›</span>
            </button>

          </div>
        </section>

        {/* ── Mock G1 Test ── */}
        <section>
          <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color: "var(--text-muted)" }}>
            🎓 Full Test
          </p>
          <button
            onClick={() => setComingSoon('mock')}
            className="w-full text-left rounded-2xl p-4 flex items-center gap-4 active:opacity-75 transition-opacity"
            style={{ backgroundColor: "var(--bg-card)", border: "2px solid var(--border-light)", opacity: 0.65 }}>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-2xl flex-shrink-0"
              style={{ backgroundColor: "var(--bg-accent)" }}>
              🏆
            </div>
            <div className="flex-1">
              <p className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>Mock G1 Test</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>40 questions · 20 signs + 20 rules · Timed</p>
              <p className="text-xs mt-1 font-semibold" style={{ color: "var(--text-muted)" }}>Coming soon</p>
            </div>
          </button>
        </section>

      </main>

      {/* Coming Soon Sheet */}
      {comingSoon && (
        <div
          onClick={() => setComingSoon(null)}
          style={{
            position: "fixed", inset: 0,
            background: "rgba(0,0,0,0.45)", zIndex: 999,
            display: "flex", alignItems: "flex-end", justifyContent: "center",
            paddingBottom: "80px"
          }}>
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: "var(--bg-card)", borderRadius: "20px",
              padding: "24px", width: "calc(100% - 32px)", maxWidth: "400px", textAlign: "center"
            }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>🏆</div>
            <p className="font-bold text-base mb-1" style={{ color: "var(--text-primary)" }}>Mock G1 Test</p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              Full 40-question simulation is coming soon. Practice signs and rules separately for now.
            </p>
            <button
              onClick={() => setComingSoon(null)}
              className="mt-4 w-full py-3 rounded-xl font-semibold text-sm"
              style={{ backgroundColor: "var(--accent)", color: "#fff" }}>
              Got it
            </button>
          </div>
        </div>
      )}

      <BottomBar />
    </div>
  )
}
