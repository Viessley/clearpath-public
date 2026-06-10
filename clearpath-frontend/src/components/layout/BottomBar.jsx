import { RepoIcon } from '../../icons/System'
import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

// ── Home icon (house) ─────────────────────────────────────
function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#5B9D93" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  )
}

// ── Lang toggle icon (EN | FR) ────────────────────────────
function LangIcon({ lang }) {
  const active = '#0f766e'
  const muted = '#9CA3AF'
  const divider = '#A8D5CF'
  return (
    <svg viewBox="0 0 52 18" width="52" height="18" xmlns="http://www.w3.org/2000/svg">
      <text x="0" y="14" fontSize="13" fontWeight="700" fill={lang === 'EN' ? active : muted} fontFamily="-apple-system,BlinkMacSystemFont,sans-serif">EN</text>
      <text x="22" y="14" fontSize="13" fill={divider} fontFamily="-apple-system,BlinkMacSystemFont,sans-serif">|</text>
      <text x="30" y="14" fontSize="13" fontWeight="700" fill={lang === 'FR' ? active : muted} fontFamily="-apple-system,BlinkMacSystemFont,sans-serif">FR</text>
    </svg>
  )
}

export default function BottomBar() {

  const navigate = useNavigate()

  const [lang, setLang] = useState(() => localStorage.getItem('lang') || 'EN')
  const [showRepo, setShowRepo] = useState(false)
  const [kits, setKits] = useState([])
  const [selected, setSelected] = useState([])
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  // Keep lang in sync if another mounted bar (or HomePage) changes it
  useEffect(() => {
    const sync = () => setLang(localStorage.getItem('lang') || 'EN')
    window.addEventListener('cp-lang-change', sync)
    return () => window.removeEventListener('cp-lang-change', sync)
  }, [])

  function toggleLang() {
    const next = lang === 'EN' ? 'FR' : 'EN'
    setLang(next)
    localStorage.setItem('lang', next)
    window.dispatchEvent(new Event('cp-lang-change'))
  }

  async function fetchKits() {
    const token = localStorage.getItem('token')
    if (!token) return
    const res = await fetch(`https://clearpath-backend-sc9k.onrender.com/api/kits/list`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const data = await res.json()
    setKits(data)
  }

  function toggleSelect(kitId) {
    setSelected(prev =>
      prev.includes(kitId) ? prev.filter(id => id !== kitId) : [...prev, kitId]
    )
  }

  async function deleteSelected() {
    for (const kitId of selected) {
      await fetch(`https://clearpath-backend-sc9k.onrender.com/api/kits/${kitId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      })
    }
    setSelected([])
    setShowDeleteConfirm(false)
    fetchKits()
  }

  return (
    <>
      {/* Bottom Bar */}
      <div className="fixed bottom-0 left-0 right-0 flex justify-around items-center max-w-[480px] mx-auto px-10"
        style={{ height: "60px", backgroundColor: "var(--bg-card)", borderTop: "1px solid var(--border-light)" }}>

        {/* Home */}
        <button
          onClick={() => navigate('/')}
          className="flex flex-col items-center gap-0.5"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
          <HomeIcon />
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Home</span>
        </button>

        {/* Lang */}
        <button
          onClick={toggleLang}
          className="flex flex-col items-center gap-0.5"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          <LangIcon lang={lang} />
        </button>

        {/* Repo */}
        <button
          onClick={() => { setShowRepo(true); fetchKits(); }}
          className="flex flex-col items-center gap-0.5"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
          <RepoIcon size={22} />
          <span style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>Reports</span>
        </button>

      </div>

      {/* Repo Drawer */}
      {showRepo && (
        <>
          <div
            onClick={() => setShowRepo(false)}
            style={{
              position: "fixed",
              top: 0, left: 0, right: 0, bottom: 0,
              background: "rgba(0,0,0,0.4)",
              zIndex: 998,
            }}
          />
          <div style={{
            position: "fixed",
            top: 0, right: 0, bottom: 0,
            width: "80%",
            maxWidth: "320px",
            background: "var(--bg-card)",
            zIndex: 999,
            padding: "24px 16px",
            overflowY: "auto",
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ fontSize: "16px", fontWeight: "700" }}>My Repo</h2>
              {selected.length > 0 && (
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  style={{ fontSize: "13px", color: "#ef4444", fontWeight: "600" }}>
                  Delete ({selected.length})
                </button>
              )}
            </div>

            {kits.length === 0 ? (
              <p style={{ fontSize: "13px", color: "#6B7280" }}>No saved reports yet.</p>
            ) : (
              kits.map(kit => (
                <div key={kit.id}
                  onClick={() => { setShowRepo(false); navigate('/kit/' + kit.id); }}
                  style={{
                    cursor: "pointer",
                    display: "flex", alignItems: "center", gap: "12px",
                    padding: "12px", borderRadius: "12px",
                    border: "1px solid var(--border-light)", marginBottom: "8px",
                    backgroundColor: selected.includes(kit.id) ? "var(--bg-page)" : "var(--bg-card)"
                  }}>
                  <input
                    type="checkbox"
                    checked={selected.includes(kit.id)}
                    onChange={(e) => { e.stopPropagation(); toggleSelect(kit.id); }}
                  />
                  <div>
                    <p style={{ fontSize: "14px", fontWeight: "600" }}>{kit.title}</p>
                    <p style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                      #CP{kit.id} · {kit.createdAt?.slice(0, 10)}
                    </p>
                  </div>
                </div>
              ))
            )}

            {showDeleteConfirm && (
              <div style={{
                position: "fixed",
                top: 0, left: 0, right: 0, bottom: 0,
                background: "rgba(0,0,0,0.5)",
                zIndex: 1000,
                display: "flex", alignItems: "center", justifyContent: "center",
                padding: "24px"
              }}>
                <div style={{ background: "var(--bg-card)", borderRadius: "16px", padding: "24px", width: "100%" }}>
                  <p style={{ fontSize: "15px", fontWeight: "600", marginBottom: "8px" }}>
                    Delete {selected.length} report{selected.length > 1 ? "s" : ""}?
                  </p>
                  <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "20px" }}>
                    This cannot be undone.
                  </p>
                  <button onClick={deleteSelected}
                    style={{ width: "100%", padding: "12px", background: "#ef4444", color: "#fff", borderRadius: "12px", fontWeight: "600", marginBottom: "8px" }}>
                    Yes, delete
                  </button>
                  <button onClick={() => setShowDeleteConfirm(false)}
                    style={{ width: "100%", padding: "12px", color: "var(--text-muted)", fontSize: "13px" }}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </>
  )
}