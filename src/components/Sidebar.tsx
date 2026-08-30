import { useEffect, useState } from "react";

export type ViewId = "planner" | "workspace" | "live" | "vision" | "telemetry" | "ratios" | "saved" | "knowledge";

interface NavigationEntry {
  id: ViewId;
  icon: string;
  label: string;
  detail: string;
}

export const primaryNavigation: NavigationEntry[] = [
  { id: "planner", icon: "▤", label: "Plan", detail: "Calculate or ask" },
  { id: "workspace", icon: "▧", label: "Blueprint Studio", detail: "Build, inspect, export" },
  { id: "saved", icon: "▣", label: "Library", detail: "Saved work and guides" },
  { id: "live", icon: "◉", label: "Live Companion", detail: "Capture and handoff" }
];

export const toolNavigation: NavigationEntry[] = [
  { id: "vision", icon: "◎", label: "Factory Vision", detail: "Capture and inspect" },
  { id: "telemetry", icon: "↯", label: "Telemetry", detail: "Connection and exact state" },
  { id: "knowledge", icon: "?", label: "Technical boundaries", detail: "Evidence and limitations" }
];

function NavigationButton({ entry, active, onChange, compact = false }: { entry: NavigationEntry; active: ViewId; onChange: (view: ViewId) => void; compact?: boolean }) {
  return <button className={`nav-entry ${compact ? "compact" : ""} ${active === entry.id ? "active" : ""}`} onClick={() => onChange(entry.id)}>
    <span className="nav-icon">{entry.icon}</span><span><strong>{entry.label}</strong><small>{entry.detail}</small></span>
  </button>;
}

export function Sidebar({ active, onChange }: { active: ViewId; onChange: (view: ViewId) => void }) {
  const toolActive = toolNavigation.some((entry) => entry.id === active);
  const [toolsOpen, setToolsOpen] = useState(toolActive);
  useEffect(() => { if (toolActive) setToolsOpen(true); }, [toolActive]);

  return <aside className="sidebar">
    <div className="brand"><img className="brand-emblem" src="/branding/companion-emblem.png" alt="" /><div><strong>FACTORIO</strong><span>AI COMPANION</span></div></div>
    <nav className="nav-list" aria-label="Main navigation">
      {primaryNavigation.map((entry) => <NavigationButton entry={entry} active={active} onChange={onChange} key={entry.id} />)}
      <section className={`nav-group ${toolActive ? "active" : ""}`}>
        <button className="nav-group-toggle" aria-expanded={toolsOpen} onClick={() => setToolsOpen((value) => !value)}><span className="nav-icon">•••</span><span><strong>More tools</strong><small>Vision, telemetry, boundaries</small></span><i>{toolsOpen ? "−" : "+"}</i></button>
        {toolsOpen && <div className="nav-sublist">{toolNavigation.map((entry) => <NavigationButton compact entry={entry} active={active} onChange={onChange} key={entry.id} />)}</div>}
      </section>
    </nav>
    <div className="sidebar-footer"><span className="status-dot" /><div><strong>Companion ready</strong><small>Local-first · advisory only</small></div></div>
  </aside>;
}
