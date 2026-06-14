import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import TopBar from "../components/layout/TopBar";

// Renders a "fog map" — a grounded, plain-language navigator for users whose
// immigration status is in flux. Content (with citations) comes from the backend
// in location.state.fogMap. Every step: who to ask, how, the exact questions,
// a get-it-in-writing reminder, and folded sources.

function SourceList({ sources, idPrefix }) {
  const [open, setOpen] = useState(false);
  if (!sources || sources.length === 0) return null;
  return (
    <div style={{ marginTop: "14px", borderTop: "1px solid var(--border-light)", paddingTop: "2px" }}>
      <button
        onClick={() => setOpen(o => !o)}
        style={{ width: "100%", background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: "7px", padding: "11px 0 2px", textAlign: "left", color: "var(--text-muted)" }}
      >
        <span style={{ fontSize: "13px", transform: open ? "rotate(90deg)" : "none", transition: "transform .18s", display: "inline-block" }}>›</span>
        <span style={{ fontSize: "12px", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase" }}>
          {sources.length === 1 ? "Source" : `Sources (${sources.length})`}
        </span>
      </button>
      {open && (
        <ol style={{ margin: "8px 0 0", padding: 0, listStyle: "none" }}>
          {sources.map((s, i) => (
            <li key={i} style={{ fontSize: "12px", lineHeight: 1.6, color: "var(--text-secondary)", padding: "7px 0 7px 26px", position: "relative" }}>
              <span style={{ position: "absolute", left: 0, top: "7px", fontWeight: 600, color: "var(--accent-dark)" }}>[{s.ref || i + 1}]</span>
              <strong style={{ fontWeight: 600, color: "var(--text-primary)" }}>{s.cite}.</strong>{" "}
              {s.quote && <span>&ldquo;{s.quote}&rdquo; </span>}
              {s.url && (
                <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent-dark)", textDecoration: "none" }}>
                  source ↗
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function FogStep({ step }) {
  return (
    <div style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: "16px", padding: "20px", marginBottom: "14px" }}>
      <div style={{ display: "flex", gap: "12px", alignItems: "center", marginBottom: "8px" }}>
        <div style={{ flexShrink: 0, width: "26px", height: "26px", borderRadius: "50%", backgroundColor: "var(--bg-accent-light)", color: "var(--accent-dark)", fontSize: "13px", fontWeight: 600, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {step.n}
        </div>
        <p style={{ fontSize: "16px", fontWeight: 600, margin: 0, color: "var(--text-primary)" }}>{step.title}</p>
      </div>

      <p style={{ fontSize: "14px", color: "var(--text-secondary)", lineHeight: 1.7, margin: "0 0 14px 38px" }}>{step.plain}</p>

      <div style={{ marginLeft: "38px" }}>
        {step.who && step.who.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", marginBottom: "8px" }}>
            <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>Who to ask</span>
            {step.who.map((w, i) => (
              <span key={i} style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "8px", backgroundColor: "var(--bg-accent-light)", color: "var(--accent-dark)", fontWeight: 600 }}>
                {w.label}{w.tag ? ` · ${w.tag}` : ""}
              </span>
            ))}
          </div>
        )}

        {step.how && step.how.url && (
          <a href={step.how.url} target="_blank" rel="noopener noreferrer"
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", padding: "12px 14px", border: "1px solid var(--border-color)", borderRadius: "10px", backgroundColor: "var(--bg-accent-light)", textDecoration: "none", marginBottom: "14px" }}>
            <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--accent-dark)" }}>{step.how.label}</span>
            <span style={{ fontSize: "14px", flexShrink: 0, color: "var(--accent-dark)" }}>↗</span>
          </a>
        )}

        {step.ask && step.ask.length > 0 && (
          <>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", fontWeight: 600, margin: "0 0 7px" }}>Ask them, word for word</p>
            <div style={{ borderLeft: "2px solid var(--border-color)", padding: "2px 0 2px 12px", marginBottom: "14px" }}>
              {step.ask.map((q, i) => (
                <p key={i} style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.6, margin: i === step.ask.length - 1 ? 0 : "0 0 5px" }}>&ldquo;{q}&rdquo;</p>
              ))}
            </div>
          </>
        )}

        {step.email && (
          <div style={{ display: "flex", gap: "9px", alignItems: "flex-start", backgroundColor: "var(--bg-accent-light)", borderRadius: "10px", padding: "11px 13px" }}>
            <span style={{ fontSize: "15px", flexShrink: 0 }}>✉</span>
            <p style={{ fontSize: "12px", color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>{step.email}</p>
          </div>
        )}
      </div>

      <SourceList sources={step.sources} />
    </div>
  );
}

export default function FogMapPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const fog = location.state?.fogMap;

  if (!fog) {
    return (
      <div style={{ minHeight: "100vh", backgroundColor: "var(--bg-page)", fontFamily: "system-ui, sans-serif" }}>
        <TopBar />
        <main style={{ maxWidth: "480px", margin: "0 auto", padding: "72px 16px 100px" }}>
          <p style={{ fontSize: "14px", color: "var(--text-secondary)" }}>This page opens from the questions.</p>
          <button onClick={() => navigate("/decision-tree")} style={{ fontSize: "13px", color: "var(--accent-dark)", fontWeight: 600, background: "none", border: "none", cursor: "pointer", padding: 0, textDecoration: "underline" }}>
            ← Back to questions
          </button>
        </main>
      </div>
    );
  }

  const o = fog.orientation || {};

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "var(--bg-page)", fontFamily: "system-ui, sans-serif" }}>
      <TopBar />
      <main style={{ maxWidth: "480px", margin: "0 auto", padding: "72px 16px 100px" }}>

        <div style={{ marginBottom: "16px" }}>
          <h1 style={{ fontSize: "22px", fontWeight: 800, color: "var(--text-primary)", margin: "0 0 4px 0" }}>Let's clear the fog</h1>
          <p style={{ fontSize: "13px", color: "var(--text-secondary)", margin: 0, lineHeight: 1.6 }}>
            You're not stuck. There's just one thing to sort out before the licence — and here's exactly how, one step at a time.
          </p>
        </div>

        {/* Orientation */}
        <div style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: "16px", padding: "18px 20px", marginBottom: "14px" }}>
          <div style={{ marginBottom: "13px" }}>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: "0 0 1px" }}>What you want</p>
            <p style={{ fontSize: "14px", margin: 0, color: "var(--text-primary)" }}>{o.goal}</p>
          </div>
          <div style={{ marginBottom: "13px" }}>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: "0 0 1px" }}>Where you are</p>
            <p style={{ fontSize: "14px", margin: 0, color: "var(--text-primary)" }}>{o.where}</p>
          </div>
          <div>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", margin: "0 0 1px" }}>Why we start here</p>
            <p style={{ fontSize: "14px", margin: 0, color: "var(--text-primary)", lineHeight: 1.65 }}>{o.why}</p>
          </div>
          {o.why_source && <SourceList sources={[{ ...o.why_source, ref: 1 }]} />}
        </div>

        <p style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: "var(--text-muted)", margin: "0 4px 10px" }}>
          Your path through the fog
        </p>

        {(fog.steps || []).map((step, i) => <FogStep key={i} step={step} />)}

        {/* Come back */}
        {fog.comeback && (
          <div style={{ backgroundColor: "var(--bg-card)", border: "1px solid var(--border-light)", borderRadius: "16px", padding: "18px 20px", marginBottom: "14px" }}>
            <div style={{ display: "flex", gap: "11px", alignItems: "flex-start" }}>
              <span style={{ fontSize: "18px", flexShrink: 0, color: "var(--accent-dark)" }}>↩</span>
              <div>
                <p style={{ fontSize: "15px", fontWeight: 600, margin: "0 0 3px", color: "var(--text-primary)" }}>Come straight back</p>
                <p style={{ fontSize: "13px", color: "var(--text-secondary)", lineHeight: 1.6, margin: 0 }}>{fog.comeback}</p>
              </div>
            </div>
          </div>
        )}

        {fog.footer && (
          <p style={{ fontSize: "12px", color: "var(--text-muted)", lineHeight: 1.6, margin: "0 6px", textAlign: "center" }}>
            {fog.footer}
          </p>
        )}
      </main>
    </div>
  );
}
