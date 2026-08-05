import { useMemo, useState } from "react";
import { calculateRatioLab } from "../core/calculator.ts";
import { getProfile } from "../core/data.ts";

function validatePositive(raw: string, label: string): string {
  if (raw.trim() === "") return `${label} is required.`;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) return `${label} must be greater than zero.`;
  return "";
}

export function RatioLab({ profileId }: { profileId: string }) {
  const profile = getProfile(profileId);
  const [beltId, setBeltId] = useState(Object.keys(profile.belts)[0]!);
  const [furnaceSpeed, setFurnaceSpeed] = useState(2);
  const [furnaceDraft, setFurnaceDraft] = useState("2");
  const [miningProductivity, setMiningProductivity] = useState(0);
  const [miningDraft, setMiningDraft] = useState("0");
  const belt = profile.belts[beltId] ?? Object.values(profile.belts)[0]!;
  const result = useMemo(() => calculateRatioLab(belt.itemsPerSecond, furnaceSpeed, 0.5, miningProductivity), [belt, furnaceSpeed, miningProductivity]);
  const furnaceError = validatePositive(furnaceDraft, "Furnace speed");
  const miningError = miningDraft.trim() === "" || !Number.isFinite(Number(miningDraft)) || Number(miningDraft) < 0 || Number(miningDraft) > 100000 ? "Mining productivity must be between 0% and 100,000%." : "";

  return <div><header className="page-header"><div><span className="eyebrow">PHASE 2 · SANITY CHECKS</span><h1>Ratio Lab</h1><p>Fast reference calculations for common mining and smelting questions. Invalid values preserve the last valid result.</p></div></header><section className="control-panel compact"><label>Belt<select value={belt.id} onChange={(event) => setBeltId(event.target.value)}>{Object.values(profile.belts).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.itemsPerSecond}/s</option>)}</select></label><label className={furnaceError ? "invalid-field" : ""}>Furnace crafting speed<input type="number" min="0.1" step="0.1" value={furnaceDraft} aria-invalid={Boolean(furnaceError)} onChange={(event) => { const raw = event.target.value; setFurnaceDraft(raw); if (!validatePositive(raw, "Furnace speed")) setFurnaceSpeed(Number(raw)); }} />{furnaceError && <small className="field-error">{furnaceError}</small>}</label><label className={miningError ? "invalid-field" : ""}>Mining productivity<input type="number" min="0" max="100000" step="1" value={miningDraft} aria-invalid={Boolean(miningError)} onChange={(event) => { const raw = event.target.value; setMiningDraft(raw); const value = Number(raw); if (raw.trim() !== "" && Number.isFinite(value) && value >= 0 && value <= 100000) setMiningProductivity(value); }} /><span className="input-suffix">%</span>{miningError && <small className="field-error">{miningError}</small>}</label></section><section className="ratio-grid"><article><span>Electric drills / belt</span><strong>{result.drillsPerBelt}</strong><small>0.5 ore/s each · {miningProductivity}% productivity</small></article><article><span>Plate furnaces / belt</span><strong>{result.ironFurnacesPerBelt}</strong><small>3.2-second plate recipe</small></article><article><span>Steel furnaces / belt</span><strong>{result.steelFurnacesPerBelt}</strong><small>16-second steel recipe</small></article></section><section className="content-card prose"><h2>Read the result carefully</h2><p>“Furnaces per belt” assumes a fully compressed output belt and continuous input. Fuel delivery, inserter speed, modules, quality, and belt stacking can change the practical layout. Mining productivity affects drill count but does not change furnace demand.</p></section></div>;
}
