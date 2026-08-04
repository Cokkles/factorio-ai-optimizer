export type ViewId = "planner" | "ratios" | "saved" | "knowledge";

const entries: Array<{ id: ViewId; icon: string; label: string; detail: string }> = [
  { id: "planner", icon: "⌬", label: "Production Planner", detail: "Full dependency chain" },
  { id: "ratios", icon: "⇄", label: "Ratio Lab", detail: "Drills, belts, furnaces" },
  { id: "saved", icon: "▣", label: "Saved Plans", detail: "Local project library" },
  { id: "knowledge", icon: "?", label: "Knowledge", detail: "Scope and evidence" }
];

export function Sidebar({ active, onChange }: { active: ViewId; onChange: (view: ViewId) => void }) {
  return (
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">F</div><div><strong>FACTORIO</strong><span>AI OPTIMIZER</span></div></div>
      <nav className="nav-list" aria-label="Main navigation">
        {entries.map((entry) => (
          <button className={`nav-entry ${active === entry.id ? "active" : ""}`} key={entry.id} onClick={() => onChange(entry.id)}>
            <span className="nav-icon">{entry.icon}</span><span><strong>{entry.label}</strong><small>{entry.detail}</small></span>
          </button>
        ))}
      </nav>
      <div className="roadmap-card"><span className="eyebrow">ROADMAP</span><strong>Phase 1 · Foundation</strong><div className="progress-track"><span /></div><small>Planner, persistence, advisor, and validation are online.</small></div>
      <div className="sidebar-footer"><span className="status-dot" /><div><strong>Local-first</strong><small>No game control enabled</small></div></div>
    </aside>
  );
}
