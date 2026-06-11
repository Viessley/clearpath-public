import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { MoonIcon, SunIcon, AnnouncementIcon } from '../icons/System'
import { GetLicensedIcon, SwitchLicensesIcon, FixTicketsIcon } from '../icons/Service'
import BottomBar from '../components/layout/BottomBar'
import DailyPracticeCard from '../components/quiz/DailyPracticeCard'
import { getDrillCount } from '../utils/drillSet'
import logo from '../assets/clearpath-logo.png'

// ── Inline SVG icons ──────────────────────────────────────

function StudyModeIcon({ stroke = '#5B9D93' }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 5h7a2 2 0 0 1 2 2v11H5a2 2 0 0 1-2-2V5z"/>
      <path d="M21 5h-7a2 2 0 0 0-2 2v11h7a2 2 0 0 0 2-2V5z"/>
      <line x1="12" y1="7" x2="12" y2="18"/>
      <line x1="6" y1="9" x2="9" y2="9"/>
      <line x1="6" y1="12" x2="9" y2="12"/>
      <line x1="15" y1="9" x2="18" y2="9"/>
      <line x1="15" y1="12" x2="18" y2="12"/>
    </svg>
  )
}

function MockG1Icon({ stroke = '#5B9D93' }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-5z"/>
      <polyline points="9 12 11 14 15 10"/>
      <line x1="9" y1="17" x2="15" y2="17"/>
      <polyline points="14 3 14 8 19 8"/>
    </svg>
  )
}

function SecondLookIcon({ stroke = '#7C6ECA' }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12a9 9 0 1 1-2.64-6.36"/>
      <polyline points="21 3 21 9 15 9"/>
    </svg>
  )
}

function PinIcon() {
  return (
    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="#0f766e" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 1.5C5.8 1.5 4 3.3 4 5.5c0 3 4 8 4 8s4-5 4-8c0-2.2-1.8-4-4-4z"/>
      <circle cx="8" cy="5.5" r="1.3"/>
    </svg>
  )
}

// ── Province data ─────────────────────────────────────────
const PROVINCES = [
  { code: 'ON', name: 'Ontario' },
  { code: 'BC', name: 'British Columbia' },
  { code: 'AB', name: 'Alberta' },
  { code: 'QC', name: 'Quebec' },
  { code: 'MB', name: 'Manitoba' },
  { code: 'SK', name: 'Saskatchewan' },
  { code: 'NS', name: 'Nova Scotia' },
  { code: 'NB', name: 'New Brunswick' },
  { code: 'NL', name: 'Newfoundland & Labrador' },
  { code: 'PE', name: 'Prince Edward Island' },
  { code: 'NT', name: 'Northwest Territories' },
  { code: 'YT', name: 'Yukon' },
  { code: 'NU', name: 'Nunavut' },
]

// ── Quiz route map ────────────────────────────────────────
const QUIZ_ROUTES = {
  study:  '/study-mode',
  mock:   '/mock-test',
  second: '/quiz?mode=normal&drill=mistakes',
}

// ── CP service route map ──────────────────────────────────
const CP_ROUTES = {
  g1:       '/decision-tree',
  road:     '/decision-tree',
  exchange: '/decision-tree',
  ticket:   '/decision-tree',
}

// ── i18n ──────────────────────────────────────────────────
const T = {
  EN: {
    signIn:      'Sign in',
    selectProv:  'Select Province / Territory',
    quizTitle:   'G1 Practice',
    quizSub:     'Practice at your own pace',
    study:       'Study Mode',
    studySub:    'Learn as you go. No pressure.',
    mock:        'Mock G1 Test',
    mockSub:     "Ten full practice sets. Work through them whenever you're ready.",
    second:      'Worth a second look',
    secondSub:   'Questions that keep coming back.',
    cpTitle:     'ClearPath Services',
    cpSub:       'Ontario driver\'s licence guidance',
    getG1:       'Get my G1',
    getG1Sub:    'Starting from scratch — theory test, documents, eligibility',
    roadTest:    'Road Test Prep',
    roadTestSub: 'G2 or full G — practice, booking, what examiners look for',
    exchange:    'Exchange my foreign licence',
    exchangeSub: 'Already have a licence from another country',
    ticket:      'Fix a ticket',
    ticketSub:   'Pay, reduce, or fight the ticket.',
    continue:    'Continue →',
    signOut:     'Sign out',
    guide:       'Guide',
    reports:     'Reports',
    myRepo:      'My Repo',
    noReports:   'No saved reports yet.',
  },
  FR: {
    signIn:      'Connexion',
    selectProv:  'Choisir une province / territoire',
    quizTitle:   'Pratique G1',
    quizSub:     'À votre rythme, sans pression',
    study:       'Mode Étude',
    studySub:    'Apprends en pratiquant. Aucune pression.',
    mock:        'Examen G1 Simulé',
    mockSub:     'Dix séries complètes. Quand vous vous sentez prêt.',
    second:      'À revoir',
    secondSub:   'Quelques questions reviennent souvent.',
    cpTitle:     'Services ClearPath',
    cpSub:       'Permis de conduire Ontario',
    getG1:       'Obtenir mon G1',
    getG1Sub:    'De zéro — examen théorique, documents, admissibilité',
    roadTest:    'Préparation examen de conduite',
    roadTestSub: 'G2 ou G complet — pratique, réservation, critères examinateurs',
    exchange:    'Échanger mon permis étranger',
    exchangeSub: "Vous avez déjà un permis d'un autre pays",
    ticket:      'Contester une contravention',
    ticketSub:   'Payer, réduire ou contester.',
    continue:    'Continuer →',
    signOut:     'Déconnexion',
    guide:       'Guide',
    reports:     'Rapports',
    myRepo:      'Mon Repo',
    noReports:   'Aucun rapport sauvegardé.',
  },
}

// ── Selectable item ───────────────────────────────────────
function SelectItem({ icon, title, subtitle, checked, onToggle, theme = 'teal' }) {
  const isBlue   = theme === 'blue'
  const checkClr = isBlue ? '#5B8EA8' : 'var(--accent)'
  const iconBg   = isBlue ? 'var(--bg-accent-blue)' : 'var(--bg-accent-light)'
  return (
    <div className="flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-75"
      style={{ background: 'var(--bg-card)', borderTop: '1px solid var(--border-color)' }}
      onClick={onToggle}>
      <div className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: iconBg }}>
        {icon}
      </div>
      <div className="flex-1">
        <div style={{ fontSize: 16, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>{title}</div>
        <div className="mt-0.5" style={{ fontSize: 14, color: 'var(--text-primary)' }}>{subtitle}</div>
      </div>
      <div className="flex items-center justify-center flex-shrink-0"
        style={{ width: 18, height: 18, borderRadius: 2, background: checked ? checkClr : 'transparent', border: checked ? 'none' : `2px solid ${checkClr}` }}>
        {checked && <span style={{ color: '#fff', fontSize: 12 }}>✓</span>}
      </div>
    </div>
  )
}

// ── Section accordion ─────────────────────────────────────
function Section({ title, sub, defaultOpen = true, children, bg, accent, border, titleColor, subColor }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div style={{
      background: bg || 'var(--bg-accent)',
      border: border ? `1.5px solid ${border}` : 'none',
      borderRadius: 10, overflow: 'hidden', boxShadow: '0px 4px 4px rgba(0,0,0,0.25)',
    }}>
      <button className="w-full flex items-center justify-between px-4 py-4"
        style={{ textAlign: 'left' }} onClick={() => setOpen(!open)}>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.02em', color: titleColor || 'var(--text-primary)' }}>{title}</div>
          <div className="mt-0.5" style={{ fontSize: 14, color: subColor || 'var(--text-primary)' }}>{sub}</div>
        </div>
        <span style={{ color: accent || 'var(--accent)', flexShrink: 0 }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && <div>{children}</div>}
    </div>
  )
}

// ── Province matrix ───────────────────────────────────────
function ProvinceMatrix({ province, onSelect, onClose }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 300, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-[480px]"
        style={{ background: 'var(--bg-card)', borderRadius: '8px 8px 0 0', padding: '16px 16px 36px' }}>
        <div style={{ width: 32, height: 4, background: 'var(--border-color)', borderRadius: 2, margin: '0 auto 14px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {PROVINCES.map(p => (
            <button key={p.code} onClick={() => { onSelect(p.code); onClose() }}
              className="py-3 text-sm font-semibold"
              style={{ border: `1.5px solid ${province === p.code ? 'var(--accent-dark)' : 'var(--border-color)'}`, background: province === p.code ? 'var(--bg-accent)' : 'var(--bg-card)', color: province === p.code ? 'var(--accent-dark)' : 'var(--text-primary)', borderRadius: 4, cursor: 'pointer' }}>
              {p.code}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Continue button ───────────────────────────────────────
function ContinueBtn({ active, label, color, onClick }) {
  const bg = color || 'var(--accent)'
  return (
    <div className="flex justify-end px-4 py-3">
      <button disabled={!active} onClick={active ? onClick : undefined}
        className="text-sm font-semibold px-5 py-2"
        style={{ background: active ? bg : 'var(--text-muted)', color: '#F5EFF7', borderRadius: 12, boxShadow: '0px 4px 4px rgba(0,0,0,0.25)', cursor: active ? 'pointer' : 'not-allowed', opacity: active ? 1 : 0.7, border: 'none' }}>
        {label}
      </button>
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────
export default function HomePage() {
  const navigate = useNavigate()

  const [lang,         setLang]         = useState(() => localStorage.getItem('lang') || 'EN')
  const [province,     setProvince]     = useState(() => localStorage.getItem('province') || 'ON')
  const [showMatrix,   setShowMatrix]   = useState(false)
  const [darkMode,     setDarkMode]     = useState(() => localStorage.getItem('darkMode') === 'true')
  const [quizSel,      setQuizSel]      = useState(null)
  const [drillCount]                    = useState(() => getDrillCount())
  // 'g1' (still studying) | 'post_g1' (passed — next steps lead the page)
  const [stage,        setStage]        = useState(() => localStorage.getItem('cp_stage') || 'g1')
  const postG1 = stage === 'post_g1'
  const [cpSel,        setCpSel]        = useState(null)
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showAnnounce, setShowAnnounce] = useState(false)
  const [hasNew,       setHasNew]       = useState(() => localStorage.getItem('announcementSeen') !== 'true')

  const t    = T[lang]
  const user = localStorage.getItem('nickname')
  const token = localStorage.getItem('token')

  // Sync dark mode
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('darkMode', darkMode ? 'true' : 'false')
  }, [darkMode])

  // Persist province + lang
  useEffect(() => { localStorage.setItem('province', province) }, [province])
  useEffect(() => { localStorage.setItem('lang', lang) }, [lang])

  // Keep content in sync when the shared BottomBar toggles language
  useEffect(() => {
    const sync = () => setLang(localStorage.getItem('lang') || 'EN')
    window.addEventListener('cp-lang-change', sync)
    return () => window.removeEventListener('cp-lang-change', sync)
  }, [])

  function handleQuizContinue() {
    if (!quizSel) return
    // Second-look drilling is for signed-in users — their record can't
    // follow them (or feed future AI review reports) without an account.
    if (quizSel === 'second' && !token) {
      if (window.confirm('Create a free account so your progress on these questions is saved? It takes a minute.')) {
        navigate('/auth')
      }
      return
    }
    navigate(QUIZ_ROUTES[quizSel])
  }

  function handleCpContinue() {
    if (!cpSel) return
    navigate(CP_ROUTES[cpSel])
  }

  function handlePassedG1() {
    if (window.confirm("Congratulations! 🎉 We'll move your next steps (G2, road test, services) to the top. You can bring G1 practice back any time.")) {
      localStorage.setItem('cp_stage', 'post_g1')
      setStage('post_g1')
    }
  }

  function backToG1() {
    localStorage.setItem('cp_stage', 'g1')
    setStage('g1')
  }

  function signOut() {
    localStorage.removeItem('token')
    localStorage.removeItem('userId')
    localStorage.removeItem('nickname')
    setShowUserMenu(false)
    navigate('/')
    window.location.reload()
  }

  return (
    <div className="max-w-[480px] mx-auto min-h-screen flex flex-col"
      style={{ background: 'var(--bg-page)' }}>

      {showMatrix && (
        <ProvinceMatrix province={province} onSelect={setProvince} onClose={() => setShowMatrix(false)} />
      )}

      {/* ── TopBar ── */}
      <div className="fixed top-0 left-0 right-0 max-w-[480px] mx-auto z-50 flex items-center justify-between px-5 py-4"
        style={{ backgroundColor: 'var(--bg-card)', borderBottom: '1px solid var(--border-light)' }}>

        {/* Left — user / sign in */}
        <div style={{ position: 'relative' }}>
          {token ? (
            <>
              <button onClick={() => setShowUserMenu(!showUserMenu)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--accent-dark)', padding: 0 }}>
                {user || 'Me'} ▾
              </button>
              {showUserMenu && (
                <div style={{ position: 'absolute', top: 28, left: 0, background: 'var(--bg-card)', borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', padding: 8, zIndex: 100, minWidth: 120 }}>
                  <button onClick={signOut}
                    style={{ width: '100%', padding: '8px 12px', fontSize: 13, color: '#ef4444', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer' }}>
                    {t.signOut}
                  </button>
                </div>
              )}
            </>
          ) : (
            <button onClick={() => navigate('/auth')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--accent-dark)', padding: 0 }}>
              {t.signIn}
            </button>
          )}
        </div>

        {/* Center — logo + province */}
        <div className="flex items-center gap-1.5">
          <img src={logo} alt="ClearPath" style={{ height: 28, cursor: 'pointer' }} onClick={() => navigate('/')} />
          <button onClick={() => setShowMatrix(true)} className="flex items-center gap-0.5"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            <PinIcon />
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-dark)' }}>{province}</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>▾</span>
          </button>
        </div>

        {/* Right — announcement + dark mode */}
        <div className="flex gap-3 items-center" style={{ color: 'var(--text-muted)' }}>
          <button onClick={() => setShowAnnounce(true)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <AnnouncementIcon showDot={hasNew} />
          </button>
          <button onClick={() => setDarkMode(!darkMode)}
            className="w-8 h-8 flex items-center justify-center rounded-full"
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            {darkMode ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-3">

        {/* One-tap daily practice — standalone top card while studying for the G1 */}
        {!postG1 && <DailyPracticeCard onPassed={handlePassedG1} />}

        {/* Post-G1: next steps lead the page */}
        {postG1 && (
          <Section key={`cps-${stage}`} title={t.cpTitle} sub={t.cpSub} defaultOpen={true}
            bg="var(--section-green-bg)" border="var(--section-green-border)"
            titleColor="var(--section-green-title)" subColor="var(--section-green-sub)" accent="var(--accent)">
            <SelectItem icon={<GetLicensedIcon />}    title={t.getG1}    subtitle={t.getG1Sub}    checked={cpSel === 'g1'}       onToggle={() => setCpSel(cpSel === 'g1'       ? null : 'g1')}       />
            <SelectItem icon={<GetLicensedIcon />}    title={t.roadTest} subtitle={t.roadTestSub} checked={cpSel === 'road'}     onToggle={() => setCpSel(cpSel === 'road'     ? null : 'road')}     />
            <SelectItem icon={<SwitchLicensesIcon />} title={t.exchange} subtitle={t.exchangeSub} checked={cpSel === 'exchange'} onToggle={() => setCpSel(cpSel === 'exchange' ? null : 'exchange')} />
            <SelectItem icon={<FixTicketsIcon />}     title={t.ticket}   subtitle={t.ticketSub}   checked={cpSel === 'ticket'}   onToggle={() => setCpSel(cpSel === 'ticket'   ? null : 'ticket')}   />
            <ContinueBtn active={!!cpSel} label={t.continue} onClick={handleCpContinue} />
          </Section>
        )}

        {/* G1 Practice */}
        <Section key={`g1-${stage}`} title={t.quizTitle} sub={t.quizSub} defaultOpen={!postG1}
          bg="var(--section-blue-bg)" border="var(--section-blue-border)"
          titleColor="var(--section-blue-title)" subColor="var(--section-blue-sub)" accent="#5B8EA8">
          <SelectItem icon={<StudyModeIcon stroke="#5B8EA8" />} title={t.study}  subtitle={t.studySub} checked={quizSel === 'study'}       onToggle={() => setQuizSel(quizSel === 'study'       ? null : 'study')}       theme="blue" />
          <SelectItem icon={<MockG1Icon    stroke="#5B8EA8" />} title={t.mock}   subtitle={t.mockSub}  checked={quizSel === 'mock'}        onToggle={() => setQuizSel(quizSel === 'mock'        ? null : 'mock')}        theme="blue" />
          {drillCount > 0 && (
            <SelectItem icon={<SecondLookIcon />} title={<>{t.second}{' '}
              <span style={{ fontSize: 10, fontWeight: 600, color: '#5E548E', background: '#F0EDFA', padding: '1px 7px', borderRadius: 99, verticalAlign: 'middle' }}>
                {drillCount}q
              </span></>}
              subtitle={t.secondSub} checked={quizSel === 'second'} onToggle={() => setQuizSel(quizSel === 'second' ? null : 'second')} theme="blue" />
          )}
          <ContinueBtn active={!!quizSel} label={t.continue} color="#5B8EA8" onClick={handleQuizContinue} />
        </Section>

        {/* ClearPath Services (default position while studying) */}
        {!postG1 && (
          <Section key={`cps-${stage}`} title={t.cpTitle} sub={t.cpSub} defaultOpen={false}
            bg="var(--section-green-bg)" border="var(--section-green-border)"
            titleColor="var(--section-green-title)" subColor="var(--section-green-sub)" accent="var(--accent)">
            <SelectItem icon={<GetLicensedIcon />}    title={t.getG1}    subtitle={t.getG1Sub}    checked={cpSel === 'g1'}       onToggle={() => setCpSel(cpSel === 'g1'       ? null : 'g1')}       />
            <SelectItem icon={<GetLicensedIcon />}    title={t.roadTest} subtitle={t.roadTestSub} checked={cpSel === 'road'}     onToggle={() => setCpSel(cpSel === 'road'     ? null : 'road')}     />
            <SelectItem icon={<SwitchLicensesIcon />} title={t.exchange} subtitle={t.exchangeSub} checked={cpSel === 'exchange'} onToggle={() => setCpSel(cpSel === 'exchange' ? null : 'exchange')} />
            <SelectItem icon={<FixTicketsIcon />}     title={t.ticket}   subtitle={t.ticketSub}   checked={cpSel === 'ticket'}   onToggle={() => setCpSel(cpSel === 'ticket'   ? null : 'ticket')}   />
            <ContinueBtn active={!!cpSel} label={t.continue} onClick={handleCpContinue} />
          </Section>
        )}

        {/* Reversible: bring daily practice back */}
        {postG1 && (
          <button onClick={backToG1}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              fontSize: 11, color: 'var(--text-muted)', textDecoration: 'underline',
              padding: '2px 0', alignSelf: 'center',
            }}>
            Studying for the G1 again? Bring back daily practice
          </button>
        )}

      </div>

      {/* ── BottomBar (shared, single source of truth) ── */}
      <BottomBar />

      {/* ── Announcement modal ── */}
      {showAnnounce && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 24, width: '100%', maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ fontSize: 14, lineHeight: 1.7, color: 'var(--text-primary)' }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>ClearPath Updates</h2>
              <p style={{ marginBottom: 12, color: 'var(--text-muted)', fontSize: 13 }}>Last updated: May 2026</p>
              <p style={{ marginBottom: 16 }}>A huge thank you to <strong>Stephen Gagne</strong> (Algonquin College) for 8 months of unwavering guidance and support. ClearPath would not exist without you.</p>
              <h3 style={{ fontWeight: 700, marginBottom: 6 }}>✅ Recent changes</h3>
              <p style={{ marginBottom: 4 }}><strong>New homepage</strong> — Redesigned from scratch. Calmer, cleaner, faster to navigate.</p>
              <p style={{ marginBottom: 4 }}><strong>G1 Practice</strong> — Road Signs, Study Mode, Mock G1 all accessible from one place.</p>
              <p style={{ marginBottom: 4 }}><strong>Province selector</strong> — Pick your province from the top bar. Always visible.</p>
              <p style={{ marginBottom: 16 }}><strong>EN / FR</strong> — Language toggle now in the bottom bar. French support coming.</p>
              <h3 style={{ fontWeight: 700, marginBottom: 6 }}>🔜 What's next</h3>
              <p style={{ marginBottom: 4 }}>— <strong>AI review reports</strong> — a coach's note on the few things worth fixing next</p>
              <p style={{ marginBottom: 4 }}>— <strong>Full French support</strong> — bilingual across all pages</p>
              <p style={{ marginBottom: 4 }}>— <strong>More provinces</strong> — BC, AB, QC handbooks in progress</p>
              <p style={{ marginBottom: 16 }}>— <strong>Driver's Licence Guide</strong> — step-by-step for newcomers</p>
              <h3 style={{ fontWeight: 700, marginBottom: 6 }}>🎁 Early adopter offer</h3>
              <p style={{ marginBottom: 16 }}>First 20 users get lifetime free access to all premium features.</p>
              <p style={{ fontWeight: 600 }}>clearpathwesley@gmail.com</p>
              <p style={{ marginTop: 16, color: 'var(--text-muted)', fontSize: 13 }}>— Wesley</p>
            </div>
            <button onClick={() => { setShowAnnounce(false); setHasNew(false); localStorage.setItem('announcementSeen', 'true') }}
              style={{ marginTop: 16, width: '100%', padding: 12, background: 'var(--accent-dark)', color: 'var(--bg-card)', borderRadius: 12, fontWeight: 600, fontSize: 14, border: 'none', cursor: 'pointer' }}>
              Got it! →
            </button>
          </div>
        </div>
      )}

    </div>
  )
}
