import { useMemo, useState } from "react";
import { calculateRatioLab } from "../core/calculator.ts";
import { getProfile } from "../core/data.ts";

export function RatioLab({ profileId }: { profileId: string }) {
  const profile = getProfile(profileId);
  const [beltId, setBeltId] = useState(Object.keys(profile.belts)[0]!);
  const [furnaceSpeed, setFurnaceSpeed] = useState(2);
  const belt = profile.belts[beltId] ?? Object.values(profile.belts)[0]!;
  const result = useMemo(() => calculateRatioLab(belt.itemsPerSecond, furnaceSpeed), [belt, furnaceSpeed]);
  return <div><header className="page-header"><div><span className="eyebrow">SANITY CHECKS</span><h1>Ratio Lab</h1><p>Fast reference calculations for common mining and smelting questions.</p></div></header><section className="control-panel compact"><label>Belt<select value={belt.id} onChange={(event) => setBeltId(event.target.value)}>{Object.values(profile.belts).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.itemsPerSecond}/s</option>)}</select></label><label>Furnace crafting speed<input type="number" min="0.1" step="0.1" value={furnaceSpeed} onChange={(event) => setFurnaceSpeed(Number(event.target.value))} /></label></section><section className="ratio-grid"><article><span>Electric drills / belt</span><strong>{result.drillsPerBelt}</strong><small>0.5 ore/s each, no mining productivity</small></article><article><span>Plate furnaces / belt</span><strong>{result.ironFurnacesPerBelt}</strong><small>3.2-second plate recipe</small></article><article><span>Steel furnaces / belt</span><strong>{result.steelFurnacesPerBelt}</strong><small>16-second steel recipe</small></article></section><section className="content-card prose"><h2>Read the result carefully</h2><p>“Furnaces per belt” assumes a fully compressed output belt and continuous input. Fuel delivery, inserter speed, mining productivity, modules, quality, and belt stacking can change the practical layout.</p></section></div>;
}
