import { getProfile } from "../core/data.ts";

export type InterfaceDensity = "comfortable" | "compact";
export type InterfaceScale = 90 | 100 | 110 | 125;

export function ContextBar({ profileId, density, uiScale, onDensityChange, onScaleChange }: { profileId: string; density: InterfaceDensity; uiScale: InterfaceScale; onDensityChange: (density: InterfaceDensity) => void; onScaleChange: (scale: InterfaceScale) => void }) {
  const profile = getProfile(profileId);
  return <header className="context-bar">
    <div className="context-group"><span className="context-chip active">⚙ {profile.gameVersion}</span><span className={`context-chip ${profile.expansion === "space-age" ? "space-age" : ""}`}>{profile.expansion === "space-age" ? "◉ Space Age" : "◇ Base game"}</span></div>
    <div className="context-group context-middle"><span className="context-chip">▣ Curated profile</span><span className="context-chip">◉ Nauvis</span><span className="context-chip current"><i /> Data current</span></div>
    <div className="context-display-controls"><label className="ui-scale-control">UI scale<select value={uiScale} onChange={(event) => onScaleChange(Number(event.target.value) as InterfaceScale)}><option value={90}>90%</option><option value={100}>100%</option><option value={110}>110%</option><option value={125}>125%</option></select></label><button className="density-toggle" type="button" onClick={() => onDensityChange(density === "compact" ? "comfortable" : "compact")} aria-label={`Switch to ${density === "compact" ? "comfortable" : "compact"} interface density`}>☷ {density === "compact" ? "Compact" : "Comfortable"}</button></div>
  </header>;
}
