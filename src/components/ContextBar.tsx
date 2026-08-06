import { getProfile } from "../core/data.ts";

export type InterfaceDensity = "comfortable" | "compact";

export function ContextBar({ profileId, density, onDensityChange }: { profileId: string; density: InterfaceDensity; onDensityChange: (density: InterfaceDensity) => void }) {
  const profile = getProfile(profileId);
  return <header className="context-bar">
    <div className="context-group"><span className="context-chip active">⚙ {profile.gameVersion}</span><span className={`context-chip ${profile.expansion === "space-age" ? "space-age" : ""}`}>{profile.expansion === "space-age" ? "◉ Space Age" : "◇ Base game"}</span></div>
    <div className="context-group context-middle"><span className="context-chip">▣ Curated profile</span><span className="context-chip">◉ Nauvis</span><span className="context-chip current"><i /> Data current</span></div>
    <button className="density-toggle" type="button" onClick={() => onDensityChange(density === "compact" ? "comfortable" : "compact")} aria-label={`Switch to ${density === "compact" ? "comfortable" : "compact"} interface density`}>☷ {density === "compact" ? "Compact" : "Comfortable"}</button>
  </header>;
}
