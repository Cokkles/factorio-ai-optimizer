import { useEffect, useState } from "react";
import { MAX_TARGET_RATE_PER_MINUTE } from "../core/calculator.ts";
import { getProfile, profiles } from "../core/data.ts";
import { parseNumericDraft } from "../core/input-validation.ts";
import type { PlanRequest, ProductionPlan } from "../core/types.ts";

const number = (value: number, digits = 2) => new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value);

function numericError(raw: string, label: string, minimum: number, maximum: number, whole = false): string {
  return parseNumericDraft(raw, { label, minimum, maximum, whole, minimumExclusive: minimum === 0 && label === "Target rate" }).error;
}

export function Planner({ request, plan, onRequestChange, onSave }: { request: PlanRequest; plan: ProductionPlan; onRequestChange: (request: PlanRequest) => void; onSave: () => void }) {
  const profile = getProfile(request.profileId);
  const [targetDraft, setTargetDraft] = useState(String(request.targetRatePerMinute));
  const [marginDraft, setMarginDraft] = useState(String(request.surplusPercent));
  const [moduleDraft, setModuleDraft] = useState(String(request.moduleCount));
  const [beaconCountDraft, setBeaconCountDraft] = useState(String(request.beaconCount));
  const [beaconModulesDraft, setBeaconModulesDraft] = useState(String(request.beaconModulesPerBeacon));

  useEffect(() => setTargetDraft(String(request.targetRatePerMinute)), [request.targetRatePerMinute]);
  useEffect(() => setMarginDraft(String(request.surplusPercent)), [request.surplusPercent]);
  useEffect(() => setModuleDraft(String(request.moduleCount)), [request.moduleCount]);
  useEffect(() => setBeaconCountDraft(String(request.beaconCount)), [request.beaconCount]);
  useEffect(() => setBeaconModulesDraft(String(request.beaconModulesPerBeacon)), [request.beaconModulesPerBeacon]);

  const update = (key: keyof PlanRequest, value: string | number) => onRequestChange({ ...request, [key]: value });
  const commitNumber = (raw: string, key: keyof PlanRequest, label: string, minimum: number, maximum: number, whole = false) => {
    if (!numericError(raw, label, minimum, maximum, whole)) update(key, Number(raw));
  };
  const products = Object.values(profile.recipes).sort((a, b) => a.itemName.localeCompare(b.itemName));
  const assemblers = Object.values(profile.machines).filter((machine) => machine.categories.includes("crafting"));
  const furnaces = Object.values(profile.machines).filter((machine) => machine.categories.includes("smelting"));
  const beaconModules = Object.values(profile.modules).filter((item) => item.productivityBonus === 0);
  const targetError = numericError(targetDraft, "Target rate", 0, MAX_TARGET_RATE_PER_MINUTE);
  const marginError = numericError(marginDraft, "Expansion margin", 0, 500);
  const moduleError = numericError(moduleDraft, "Module count", 0, 4, true);
  const beaconCountError = numericError(beaconCountDraft, "Beacon count", 0, 100, true);
  const beaconModulesError = numericError(beaconModulesDraft, "Modules per beacon", 1, 2, true);

  return (
    <div className="planner-view">
      <header className="page-header"><div><span className="eyebrow">PRODUCTION WORKSPACE</span><h1>Factory planner</h1><p>Set controls directly or describe a production goal to the Companion. Invalid input stays visible while the last valid calculation remains on screen.</p></div><button className="save-button" disabled={Boolean(targetError || marginError || moduleError || beaconCountError || beaconModulesError)} onClick={onSave}>Save plan</button></header>
      <div className="planner-section-banner editable-banner"><div><span>✎</span><div><strong>Editable setup</strong><small>Change any copper-outlined control below</small></div></div><em>User inputs</em></div>
      <section className="control-panel planner-editable-controls">
        <label>Game profile<select value={request.profileId} onChange={(event) => update("profileId", event.target.value)}>{Object.values(profiles).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Target product<select value={request.targetItemId} onChange={(event) => update("targetItemId", event.target.value)}>{products.map((item) => <option value={item.itemId} key={item.itemId}>{item.itemName}</option>)}</select></label>
        <label className={targetError ? "invalid-field" : ""}>Items / minute<input type="text" inputMode="decimal" value={targetDraft} aria-invalid={Boolean(targetError)} onChange={(event) => { const raw = event.target.value; setTargetDraft(raw); commitNumber(raw, "targetRatePerMinute", "Target rate", 0, MAX_TARGET_RATE_PER_MINUTE); }} />{targetError && <small className="field-error">{targetError}</small>}</label>
        <label className={marginError ? "invalid-field" : ""}>Expansion margin<input type="text" inputMode="decimal" value={marginDraft} aria-invalid={Boolean(marginError)} onChange={(event) => { const raw = event.target.value; setMarginDraft(raw); commitNumber(raw, "surplusPercent", "Expansion margin", 0, 500); }} /><span className="input-suffix">%</span>{marginError && <small className="field-error">{marginError}</small>}</label>
        <label>Assembler<select value={request.assemblerId} onChange={(event) => update("assemblerId", event.target.value)}>{assemblers.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Furnace<select value={request.furnaceId} onChange={(event) => update("furnaceId", event.target.value)}>{furnaces.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Transport belt<select value={request.beltId} onChange={(event) => update("beltId", event.target.value)}>{Object.values(profile.belts).map((item) => <option value={item.id} key={item.id}>{item.name} · {item.itemsPerSecond}/s</option>)}</select></label>
        <label>Direct modules<select value={request.moduleId} onChange={(event) => update("moduleId", event.target.value)}>{Object.values(profile.modules).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label className={moduleError ? "invalid-field" : ""}>Modules / machine<input type="text" inputMode="numeric" value={moduleDraft} disabled={request.moduleId === "none"} aria-invalid={Boolean(moduleError)} onChange={(event) => { const raw = event.target.value; setModuleDraft(raw); commitNumber(raw, "moduleCount", "Module count", 0, 4, true); }} />{moduleError && <small className="field-error">{moduleError}</small>}</label>
        <label>Beacon modules<select value={request.beaconModuleId} onChange={(event) => { const id = event.target.value; onRequestChange({ ...request, beaconModuleId: id, beaconCount: id === "none" ? 0 : Math.max(1, request.beaconCount) }); }}>{beaconModules.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label className={beaconCountError ? "invalid-field" : ""}>Beacons / machine<input type="text" inputMode="numeric" value={beaconCountDraft} disabled={request.beaconModuleId === "none"} aria-invalid={Boolean(beaconCountError)} onChange={(event) => { const raw = event.target.value; setBeaconCountDraft(raw); commitNumber(raw, "beaconCount", "Beacon count", 0, 100, true); }} />{beaconCountError && <small className="field-error">{beaconCountError}</small>}</label>
        <label className={beaconModulesError ? "invalid-field" : ""}>Modules / beacon<input type="text" inputMode="numeric" value={beaconModulesDraft} disabled={request.beaconModuleId === "none"} aria-invalid={Boolean(beaconModulesError)} onChange={(event) => { const raw = event.target.value; setBeaconModulesDraft(raw); commitNumber(raw, "beaconModulesPerBeacon", "Modules per beacon", 1, 2, true); }} />{beaconModulesError && <small className="field-error">{beaconModulesError}</small>}</label>
      </section>

      <div className="planner-section-banner calculated-banner"><div><span>▣</span><div><strong>Calculated results</strong><small>Updates automatically from the setup above</small></div></div><em>Read only</em></div>
      <section className="metric-grid">
        <article><span>Planned output</span><strong>{number(plan.plannedRatePerMinute)} / min</strong><small>Includes {number(request.surplusPercent)}% margin</small></article>
        <article><span>Production machines</span><strong>{plan.totalMachines}</strong><small>{plan.nodes.length} recipe stages</small></article>
        <article><span>Expected electric draw</span><strong>{number(plan.totalActivePowerKw / 1000, 3)} MW</strong><small>{number(plan.totalInstalledElectricPowerKw / 1000, 3)} MW installed capacity</small></article>
        <article><span>Burner capacity</span><strong>{number(plan.totalInstalledFuelPowerKw / 1000, 3)} MW</strong><small>Fuel demand appears in external inputs</small></article>
      </section>

      <section className="content-card">
        <div className="card-heading"><div><span className="eyebrow">BUILD TABLE</span><h2>Production chain</h2></div><span className="profile-chip">{plan.profileName}</span></div>
        <div className="table-scroll"><table><thead><tr><th>Product</th><th>Required / min</th><th>Machine</th><th>Exact</th><th>Build</th><th>Utilization</th><th>Expected power</th></tr></thead><tbody>{plan.nodes.map((node) => <tr key={node.itemId}><td><strong>{node.itemName}</strong><small>{node.category}{node.moduleCount ? ` · ${node.moduleCount} direct module(s)` : ""}{node.beaconCount ? ` · ${node.beaconCount} beacon(s)` : ""}</small></td><td>{number(node.requiredPerMinute, 3)}</td><td>{node.machineName}<small>{number(node.speedMultiplier, 3)}× speed · {number(node.productivityMultiplier, 3)}× output</small></td><td>{number(node.exactMachines, 3)}</td><td className="accent-number">{node.buildMachines}</td><td>{number(node.utilizationPercent, 1)}%</td><td>{number(node.activePowerKw, 1)} kW<small>{node.energySource}</small></td></tr>)}</tbody></table></div>
      </section>

      <div className="lower-grid">
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">SUPPLY</span><h2>External inputs</h2></div></div><ul className="resource-list">{plan.rawInputs.map((item) => <li key={item.itemId}><div><strong>{item.itemName}</strong><small>{item.kind === "fluid" ? "Fluid volume" : `${item.fullBelts} ${plan.beltName.toLowerCase()}(s) · ${number(item.lastBeltUtilizationPercent ?? 0, 1)}% average`}{item.source !== "recipe" ? ` · ${item.source} demand` : ""}</small></div><span>{number(item.requiredPerMinute, 3)} / min</span></li>)}</ul></section>
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">BELT CAPACITY</span><h2>Solid flows</h2></div></div><ul className="resource-list">{plan.allRequirements.filter((item) => item.kind === "solid").map((item) => <li key={item.itemId}><div><strong>{item.itemName}</strong><small>{item.fullBelts} belt(s) · {number(item.lastBeltUtilizationPercent ?? 0, 1)}% average utilization</small></div><span>{number(item.beltsRequired ?? 0, 3)} exact</span></li>)}</ul></section>
      </div>

      <section className="content-card"><div className="card-heading"><div><span className="eyebrow">EVIDENCE</span><h2>Warnings & assumptions</h2></div><span className="profile-chip">{plan.calculationKey}</span></div><ul className="warning-list">{plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul><ul className="assumption-list">{plan.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul>{plan.estimatedBeaconPowerKwUpperBound > 0 && <p className="power-note">Beacon power upper bound: {number(plan.estimatedBeaconPowerKwUpperBound / 1000, 3)} MW before spatial sharing.</p>}</section>
    </div>
  );
}
