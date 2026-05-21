import { useNavigate } from 'react-router-dom'
import TopBar from '../components/layout/TopBar'
import BottomBar from '../components/layout/BottomBar'
import Mascot from '../components/shared/Mascot'

export default function ComingSoonPage() {
  const navigate = useNavigate()

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col" style={{ background: "var(--bg-page)" }}>
      <TopBar />

      <main className="flex-1 px-4 py-8 flex flex-col items-center justify-center gap-6">
        <Mascot emotion="thinking" size={56} />

        <div className="text-center">
          <h1 className="text-xl font-bold mb-2" style={{ color: "var(--text-primary)" }}>
            Coming Soon
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            This module is in development. We are building it now.
          </p>
          <p className="text-sm mt-2" style={{ color: "var(--text-muted)" }}>
            Check back soon, or email us at clearpathwesley@gmail.com to be notified when it launches.
          </p>
        </div>

        <button
          onClick={() => navigate('/')}
          className="px-6 py-2.5 rounded-xl text-sm font-medium text-white"
          style={{ backgroundColor: "var(--accent)" }}>
          ← Back to Home
        </button>
      </main>

      <BottomBar />
    </div>
  )
}
