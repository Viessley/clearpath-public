import { useState } from 'react'

const API_BASE = 'https://clearpath-backend-sc9k.onrender.com/api/quiz'

/**
 * DebriefCard — review-first wrong-question card used on quiz/mock results
 * screens and the saved-reports page. All props are pre-normalized text:
 *
 *   index       1-based number shown before the question (optional)
 *   question    question text
 *   imageUrl    sign thumbnail (optional)
 *   quote       mtoQuote (optional)
 *   page        mtoPage — shown as "p.XX" alongside the quote (optional)
 *   officialRule fallback handbook text when no mtoQuote (optional)
 *   correctText full text of the correct option, e.g. "B. Stop fully"
 *   pickedText  full text of the user's pick; null/undefined ⇒ "— (skipped)"
 *   why         plainExplanation (optional)
 *   chapter     handbookChapter chip (optional)
 *   questionId  question id — enables the one-tap "report an issue" link (optional)
 */
export default function DebriefCard({
  index, question, imageUrl,
  quote, page, officialRule,
  correctText, pickedText, why, chapter,
  questionId,
}) {
  const handbook = quote || officialRule || null
  const [reported, setReported] = useState(false)

  function reportIssue() {
    if (reported) return
    setReported(true)
    const userId = localStorage.getItem('userId')
      ? parseInt(localStorage.getItem('userId'))
      : null
    fetch(`${API_BASE}/report-error`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questionId, userId }),
    }).catch(() => {})
  }

  return (
    <div className="rounded-2xl p-4 flex flex-col gap-2"
      style={{ backgroundColor: 'var(--bg-card)', border: '1.5px solid var(--border-color)' }}>

      {/* Question + sign thumbnail */}
      <div className="flex items-start gap-3">
        <p className="flex-1 text-sm font-bold leading-relaxed" style={{ color: 'var(--text-primary)' }}>
          {index != null ? `${index}. ` : ''}{question}
        </p>
        {imageUrl && (
          <img src={imageUrl} alt="sign" className="rounded-lg object-contain flex-shrink-0"
            style={{ maxHeight: 80, maxWidth: 80, border: '1px solid var(--border-light)', padding: 3, backgroundColor: '#fff' }} />
        )}
      </div>

      {/* Handbook reference */}
      {handbook && (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          <span className="font-bold" style={{ color: 'var(--text-primary)' }}>📖 Handbook says: </span>
          <span className="italic">"{handbook}"</span>
          {quote && page ? <span> (p.{page})</span> : null}
        </p>
      )}

      {/* Correct answer */}
      <p className="text-xs leading-relaxed" style={{ color: '#065f46' }}>
        <span className="font-bold">✓ Correct answer: </span>{correctText}
      </p>

      {/* User's pick */}
      <p className="text-xs leading-relaxed" style={{ color: '#991b1b' }}>
        <span className="font-bold">✗ You picked: </span>{pickedText || '— (skipped)'}
      </p>

      {/* Explanation */}
      {why && (
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          <span className="font-bold" style={{ color: 'var(--text-primary)' }}>Why: </span>{why}
        </p>
      )}

      {/* Chapter chip */}
      {chapter && (
        <div className="mt-0.5">
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full inline-block"
            style={{ backgroundColor: 'var(--bg-accent)', color: 'var(--accent)' }}>
            {chapter}
          </span>
        </div>
      )}

      {/* One-tap "report an issue" link */}
      {questionId != null && (
        <div className="mt-1">
          {reported ? (
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Thanks — we'll review it.
            </span>
          ) : (
            <button onClick={reportIssue}
              className="text-xs underline"
              style={{ color: 'var(--text-muted)', background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}>
              ⚑ Something wrong with this question?
            </button>
          )}
        </div>
      )}
    </div>
  )
}
