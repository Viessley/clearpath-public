/**
 * [LAB] HomePageLab.jsx
 * ─────────────────────────────────────────────────────────
 * Experimental homepage — local only, no backend calls.
 * Sizes, fonts, and spacing match live ServiceAccordion exactly.
 * Tag: lab | Updated: 2026-05
 * ─────────────────────────────────────────────────────────
 */

import { useState, useEffect } from 'react'
import { MoonIcon, SunIcon, AnnouncementIcon, RepoIcon } from '../icons/System'
import { GetLicensedIcon, SwitchLicensesIcon, FixTicketsIcon } from '../icons/Service'
import logo from '../assets/clearpath-logo.png'

// ── Inline SVG icons (ClearPath stroke style) ─────────────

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

function MillionaireIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#8B6914" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="8" y1="21" x2="16" y2="21"/>
      <line x1="12" y1="21" x2="12" y2="17"/>
      <path d="M5 4l-1 5h16l-1-5H5z"/>
      <path d="M4 9c0 4.4 3.6 8 8 8s8-3.6 8-8"/>
    </svg>
  )
}

function GuideIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#5B9D93" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="5 14 12 7 19 14"/>
      <polyline points="5 19 12 12 19 19"/>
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

function LangIcon({ lang }) {
  const active  = '#0f766e'
  const muted   = '#9CA3AF'
  const divider = '#A8D5CF'
  return (
    <svg viewBox="0 0 42 14" width="42" height="14" xmlns="http://www.w3.org/2000/svg">
      <text x="0"  y="11" fontSize="11" fontWeight="700" fill={lang === 'EN' ? active : muted} fontFamily="-apple-system,BlinkMacSystemFont,sans-serif">EN</text>
      <text x="18" y="11" fontSize="11" fill={divider}  fontFamily="-apple-system,BlinkMacSystemFont,sans-serif">|</text>
      <text x="24" y="11" fontSize="11" fontWeight="700" fill={lang === 'FR' ? active : muted} fontFamily="-apple-system,BlinkMacSystemFont,sans-serif">FR</text>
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

// ── i18n ──────────────────────────────────────────────────
const T = {
  EN: {
    signIn:      'Sign in',
    selectProv:  'Select Province / Territory',
    quizTitle:   'G1 Practice',
    quizSub:     'Practice at your own pace',
    millionaire: 'Millionaire Mode',
    millSub:     'Think you know the road? Find out.',
    study:       'Study Mode',
    studySub:    'Learn as you go. No pressure.',
    mock:        'Mock G1 Test',
    mockSub:     'Six full practice sets. Work through them whenever you\'re ready.',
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
    guide:       'Guide',
    reports:     'Reports',
  },
  FR: {
    signIn:      'Connexion',
    selectProv:  'Choisir une province / territoire',
    quizTitle:   'Pratique G1',
    quizSub:     'À votre rythme, sans pression',
    millionaire: 'Mode Millionnaire',
    millSub:     'Tu connais vraiment le code ? Prouve-le.',
    study:       'Mode Étude',
    studySub:    'Apprends en pratiquant. Aucune pression.',
    mock:        'Examen G1 Simulé',
    mockSub:     'Six séries complètes. Quand vous vous sentez prêt.',
    cpTitle:     'Services ClearPath',
    cpSub:       'Permis de conduire Ontario',
    getG1:       'Obtenir mon G1',
    getG1Sub:    'De zéro — examen théorique, documents, admissibilité',
    roadTest:    'Préparation examen de conduite',
    roadTestSub: 'G2 ou G complet — pratique, réservation, critères examinateurs',
    exchange:    'Échanger mon permis étranger',
    exchangeSub: 'Vous avez déjà un permis d\'un autre pays',
    ticket:      'Contester une contravention',
    ticketSub:   'Payer, réduire ou contester.',
    continue:    'Continuer →',
    guide:       'Guide',
    reports:     'Rapports',
  },
}

// ── Selectable item — single-select checkbox ──────────────
// theme: 'teal' (default) | 'blue' (G1 Practice section)
function SelectItem({ icon, title, subtitle, checked, onToggle, theme = 'teal' }) {
  const isBlue   = theme === 'blue'
  const checkClr = isBlue ? '#5B8EA8' : 'var(--accent)'
  const iconBg   = isBlue ? 'var(--bg-accent-blue)' : 'var(--bg-accent-light)'

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-75"
      style={{
        background: 'var(--bg-card)',
        borderTop: '1px solid var(--border-color)',
      }}
      onClick={onToggle}>
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: iconBg }}>
        {icon}
      </div>
      <div className="flex-1">
        <div style={{ fontSize: 16, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
          {title}
        </div>
        <div className="mt-0.5" style={{ fontSize: 14, color: 'var(--text-primary)' }}>
          {subtitle}
        </div>
      </div>
      <div className="flex items-center justify-center flex-shrink-0"
        style={{
          width: 18, height: 18, borderRadius: 2,
          background: checked ? checkClr : 'transparent',
          border: checked ? 'none' : `2px solid ${checkClr}`,
        }}>
        {checked && <span style={{ color: '#FFFFFF', fontSize: 12 }}>✓</span>}
      </div>
    </div>
  )
}

// ── Plain nav row ─────────────────────────────────────────
function NavItem({ icon, title, subtitle }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 cursor-pointer active:opacity-75"
      style={{ background: 'var(--bg-card)', borderTop: '1px solid var(--border-color)' }}>
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: 'var(--bg-accent-light)' }}>
        {icon}
      </div>
      <div className="flex-1">
        <div style={{ fontSize: 16, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
          {title}
        </div>
        <div className="mt-0.5" style={{ fontSize: 14, color: 'var(--text-primary)' }}>
          {subtitle}
        </div>
      </div>
      <span style={{ color: 'var(--accent)', fontSize: 16 }}>›</span>
    </div>
  )
}

// ── Section accordion ─────────────────────────────────────
function Section({ title, sub, defaultOpen = true, children, bg, accent }) {
  const [open, setOpen] = useState(defaultOpen)
  const chevronClr = accent || 'var(--accent)'
  return (
    <div style={{
      background: bg || 'var(--bg-accent)',
      borderRadius: 5,
      overflow: 'hidden',
      boxShadow: '0px 4px 4px rgba(0,0,0,0.25)',
    }}>
      <button className="w-full flex items-center justify-between px-4 py-4"
        style={{ textAlign: 'left' }}
        onClick={() => setOpen(!open)}>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 16, fontWeight: 600, letterSpacing: '-0.02em', color: 'var(--text-primary)' }}>
            {title}
          </div>
          <div className="mt-0.5" style={{ fontSize: 14, color: 'var(--text-primary)' }}>
            {sub}
          </div>
        </div>
        <span style={{ color: chevronClr, flexShrink: 0 }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && <div>{children}</div>}
    </div>
  )
}

// ── Province matrix sheet ─────────────────────────────────
function ProvinceMatrix({ province, onSelect, onClose }) {
  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0,
      background: 'rgba(0,0,0,0.45)',
      zIndex: 300,
      display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
    }}>
      <div onClick={e => e.stopPropagation()} className="w-full max-w-[480px]"
        style={{ background: 'var(--bg-card)', borderRadius: '8px 8px 0 0', padding: '16px 16px 36px' }}>
        <div style={{ width: 32, height: 4, background: 'var(--border-color)', borderRadius: 2, margin: '0 auto 14px' }} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {PROVINCES.map(p => (
            <button key={p.code}
              onClick={() => { onSelect(p.code); onClose() }}
              className="py-3 text-sm font-semibold"
              style={{
                border: `1.5px solid ${province === p.code ? 'var(--accent-dark)' : 'var(--border-color)'}`,
                background: province === p.code ? 'var(--bg-accent)' : 'var(--bg-card)',
                color: province === p.code ? 'var(--accent-dark)' : 'var(--text-primary)',
                borderRadius: 4, cursor: 'pointer',
              }}>
              {p.code}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Continue button ───────────────────────────────────────
function ContinueBtn({ active, label, color }) {
  const bg = color || 'var(--accent)'
  return (
    <div className="flex justify-end px-4 py-3">
      <button
        disabled={!active}
        className="text-sm font-semibold px-5 py-2"
        style={{
          background: active ? bg : 'var(--text-muted)',
          color: '#F5EFF7',
          borderRadius: 12,
          boxShadow: '0px 4px 4px rgba(0,0,0,0.25)',
          cursor: active ? 'pointer' : 'not-allowed',
          opacity: active ? 1 : 0.7,
          border: 'none',
        }}>
        {label}
      </button>
    </div>
  )
}

// ── Main ──────────────────────────────────────────────────
export default function HomePageLab() {
  const [lang,       setLang]       = useState('EN')
  const [province,   setProvince]   = useState('ON')
  const [showMatrix, setShowMatrix] = useState(false)
  const [darkMode,   setDarkMode]   = useState(() => localStorage.getItem('darkMode') === 'true')
  const [quizSel,    setQuizSel]    = useState(null)
  const [cpSel,      setCpSel]      = useState(null)

  const t = T[lang]
  const user = localStorage.getItem('nickname')

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('darkMode', darkMode ? 'true' : 'false')
  }, [darkMode])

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
        <button style={{
          background: 'none', border: 'none', cursor: 'pointer',
          fontSize: 13, fontWeight: 600, color: 'var(--accent-dark)', padding: 0,
        }}>
          {user ? `${user} ▾` : t.signIn}
        </button>

        {/* Center — logo + province inline */}
        <div className="flex items-center gap-1.5">
          <img src={logo} alt="ClearPath" style={{ height: 28, cursor: 'pointer' }} />
          <button
            onClick={() => setShowMatrix(true)}
            className="flex items-center gap-0.5"
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
            <PinIcon />
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-dark)' }}>{province}</span>
            <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>▾</span>
          </button>
        </div>

        {/* Right — announcement + dark mode */}
        <div className="flex gap-3 items-center" style={{ color: 'var(--text-muted)' }}>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            <AnnouncementIcon showDot={false} />
          </button>
          <button
            onClick={() => setDarkMode(!darkMode)}
            className="w-8 h-8 flex items-center justify-center rounded-full"
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
            {darkMode ? <SunIcon /> : <MoonIcon />}
          </button>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="flex-1 px-4 pt-20 pb-32 flex flex-col gap-3">

        {/* G1 Practice */}
        <Section title={t.quizTitle} sub={t.quizSub} defaultOpen={true} bg="var(--bg-accent-blue)" accent="#5B8EA8">
          <SelectItem
            icon={<MillionaireIcon />}
            title={t.millionaire}
            subtitle={t.millSub}
            checked={quizSel === 'millionaire'}
            onToggle={() => setQuizSel(quizSel === 'millionaire' ? null : 'millionaire')}
            theme="blue"
          />
          <SelectItem
            icon={<StudyModeIcon stroke="#5B8EA8" />}
            title={t.study}
            subtitle={t.studySub}
            checked={quizSel === 'study'}
            onToggle={() => setQuizSel(quizSel === 'study' ? null : 'study')}
            theme="blue"
          />
          <SelectItem
            icon={<MockG1Icon stroke="#5B8EA8" />}
            title={t.mock}
            subtitle={t.mockSub}
            checked={quizSel === 'mock'}
            onToggle={() => setQuizSel(quizSel === 'mock' ? null : 'mock')}
            theme="blue"
          />
          <ContinueBtn active={!!quizSel} label={t.continue} color="#5B8EA8" />
        </Section>

        {/* ClearPath Services */}
        <Section title={t.cpTitle} sub={t.cpSub} defaultOpen={false} bg="var(--bg-accent)" accent="var(--accent)">
          <SelectItem icon={<GetLicensedIcon />}    title={t.getG1}    subtitle={t.getG1Sub}    checked={cpSel === 'g1'}       onToggle={() => setCpSel(cpSel === 'g1'       ? null : 'g1')}       />
          <SelectItem icon={<GetLicensedIcon />}    title={t.roadTest} subtitle={t.roadTestSub} checked={cpSel === 'road'}     onToggle={() => setCpSel(cpSel === 'road'     ? null : 'road')}     />
          <SelectItem icon={<SwitchLicensesIcon />} title={t.exchange} subtitle={t.exchangeSub} checked={cpSel === 'exchange'} onToggle={() => setCpSel(cpSel === 'exchange' ? null : 'exchange')} />
          <SelectItem icon={<FixTicketsIcon />}     title={t.ticket}   subtitle={t.ticketSub}   checked={cpSel === 'ticket'}   onToggle={() => setCpSel(cpSel === 'ticket'   ? null : 'ticket')}   />
          <ContinueBtn active={!!cpSel} label={t.continue} />
        </Section>

      </div>

      {/* ── BottomBar ── */}
      <div className="fixed bottom-0 left-0 right-0 flex justify-around items-center max-w-[480px] mx-auto px-10"
        style={{ height: 60, backgroundColor: 'var(--bg-card)', borderTop: '1px solid var(--border-light)' }}>

        {/* Guide */}
        <button className="flex flex-col items-center gap-0.5 text-gray-400 hover:text-teal-700"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          <GuideIcon />
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{t.guide}</span>
        </button>

        {/* EN / FR — pure text SVG */}
        <button
          onClick={() => setLang(lang === 'EN' ? 'FR' : 'EN')}
          className="flex flex-col items-center gap-0.5"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          <LangIcon lang={lang} />
        </button>

        {/* Reports = RepoIcon */}
        <button className="flex flex-col items-center gap-0.5 text-gray-400 hover:text-teal-700"
          style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
          <RepoIcon />
          <span style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>{t.reports}</span>
        </button>

      </div>

    </div>
  )
}
