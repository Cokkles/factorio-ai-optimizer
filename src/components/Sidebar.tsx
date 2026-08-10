export type ViewId = "planner" | "generator" | "vision" | "telemetry" | "blueprints" | "ratios" | "saved" | "knowledge";

export const navigationRegistry: Array<{ id: ViewId; icon: string; label: string; detail: string; phase: number }> = [
  { id: "planner", icon: "▥", label: "Production Planner", detail: "Rates and dependency chains", phase: 3 },
  { id: "generator", icon: "▧", label: "Blueprint Lab", detail: "Generate validated layouts", phase: 5 },
  { id: "vision", icon: "◉", label: "Factory Vision", detail: "Capture and inspect", phase: 6 },
  { id: "telemetry", icon: "⌁", label: "Telemetry Link", detail: "Exact selected state", phase: 7 },
  { id: "blueprints", icon: "◇", label: "Blueprint Analyzer", detail: "Decode and inspect", phase: 4 },
  { id: "ratios", icon: "⇄", label: "Ratio Lab", detail: "Drills, belts, furnaces", phase: 2 },
  { id: "saved", icon: "▣", label: "Saved Plans", detail: "Local project library", phase: 1 },
  { id: "knowledge", icon: "?", label: "Knowledge & Scope", detail: "Evidence and boundaries", phase: 0 }
];

export function Sidebar({ active, onChange }: { active: ViewId; onChange: (view: ViewId) => void }) {
  return (
    <aside className="sidebar">
      <div className="brand"><img className="brand-emblem" src="/branding/companion-emblem.png" alt="" /><div><strong>FACTORIO</strong><span>AI COMPANION</span></div></div>
      <nav className="nav-list" aria-label="Main navigation">
        {navigationRegistry.map((entry) => (
          <button className={`nav-entry ${active === entry.id ? "active" : ""}`} key={entry.id} onClick={() => onChange(entry.id)}>
            <span className="nav-icon">{entry.icon}</span><span><strong>{entry.label}</strong><small>{entry.detail}</small></span><em>0{entry.phase}</em>
          </button>
        ))}
      </nav>
      <div className="future-nav"><span>FUTURE COMPANION</span><div><b>⌁</b> Live Session <em>P8</em></div><div><b>♟</b> Smart Alerts <em>P9</em></div></div>
      <div className="roadmap-card"><span className="eyebrow">CURRENT BUILD</span><strong>Phase 7 · Companion telemetry</strong><div className="progress-track"><span /></div><small>Versioned, read-only selected-entity and force context.</small></div>
      <div className="sidebar-footer"><img src="/branding/companion-emblem.png" alt="" /><span className="status-dot" /><div><strong>Companion online</strong><small>Local-first · advisory only</small></div></div>
    </aside>
  );
}
