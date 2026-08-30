import { useEffect, useMemo, useState } from "react";
import { calculateRatioLab, MAX_TARGET_RATE_PER_MINUTE } from "../core/calculator.ts";
import { getProfile, profiles } from "../core/data.ts";
import { parseNumericDraft } from "../core/input-validation.ts";
import type { PlanRequest, ProductionPlan } from "../core/types.ts";

export type PlannerMode = "quick" | "ask";

const number = (value: number, digits = 2) => new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value);

function numericError(raw: string, label: string, minimum: number, maximum: number, whole = false): string {
  return parseNumericDraft(raw, { label, minimum, maximum, whole, minimumExclusive: minimum === 0 && label === "Target rate" }).error;
}

interface PlannerProps {
  request: PlanRequest;
  plan: ProductionPlan;
  mode: PlannerMode;
  onModeChange: (mode: PlannerMode) => void;
  onRequestChange: (request: PlanRequest) => void;
  onSave: () => void;
  onOpenWorkspace: () => void;
}

export function Planner({ request, plan, mode, onModeChange, onRequestChange, onSave, onOpenWorkspace }: PlannerProps) {
  const profile = getProfile(request.profileId);
  const [targetMode, setTargetMode] = useState<"rate" | "belt">("rate");
  const [targetDraft, setTargetDraft] = useState(String(request.targetRatePerMinute));
  const [marginDraft, setMarginDraft] = useState(String(request.surplusPercent));
  const [moduleDraft, setModuleDraft] = useState(String(request.moduleCount));
  const [beaconCountDraft, setBeaconCountDraft] = useState(String(request.beaconCount));
  const [beaconModulesDraft, setBeaconModulesDraft] = useState(String(request.beaconModulesPerBeacon));
  const [miningDraft, setMiningDraft] = useState("0");
  const [miningProductivity, setMiningProductivity] = useState(0);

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
  const selectedBelt = profile.belts[request.beltId] ?? Object.values(profile.belts)[0]!;
  const selectedFurnace = profile.machines[request.furnaceId] ?? furnaces[0]!;
  const targetKind = profile.itemKinds[request.targetItemId] ?? "solid";
  const beltRatePerMinute = selectedBelt.itemsPerSecond * 60;
  const ratios = useMemo(
    () => calculateRatioLab(selectedBelt.itemsPerSecond, selectedFurnace.craftingSpeed, 0.5, miningProductivity),
    [selectedBelt.itemsPerSecond, selectedFurnace.craftingSpeed, miningProductivity]
  );
  const targetError = numericError(targetDraft, "Target rate", 0, MAX_TARGET_RATE_PER_MINUTE);
  const marginError = numericError(marginDraft, "Expansion margin", 0, 500);
  const moduleError = numericError(moduleDraft, "Module count", 0, 4, true);
  const beaconCountError = numericError(beaconCountDraft, "Beacon count", 0, 100, true);
  const beaconModulesError = numericError(beaconModulesDraft, "Modules per beacon", 1, 2, true);
  const miningError = miningDraft.trim() === "" || !Number.isFinite(Number(miningDraft)) || Number(miningDraft) < 0 || Number(miningDraft) > 100000
    ? "Mining productivity must be between 0% and 100,000%."
    : "";
  const hasInputError = Boolean(targetError || marginError || moduleError || beaconCountError || beaconModulesError || miningError);

  function changeTargetMode(next: "rate" | "belt") {
    setTargetMode(next);
    if (next === "belt") onRequestChange({ ...request, targetRatePerMinute: beltRatePerMinute });
  }

  function changeProduct(targetItemId: string) {
    const nextKind = profile.itemKinds[targetItemId] ?? "solid";
    if (targetMode === "belt" && nextKind === "fluid") setTargetMode("rate");
    onRequestChange({
      ...request,
      targetItemId,
      targetRatePerMinute: targetMode === "belt" && nextKind === "solid" ? beltRatePerMinute : request.targetRatePerMinute
    });
  }

  function changeBelt(beltId: string) {
    const nextBelt = profile.belts[beltId] ?? selectedBelt;
    onRequestChange({
      ...request,
      beltId,
      targetRatePerMinute: targetMode === "belt" ? nextBelt.itemsPerSecond * 60 : request.targetRatePerMinute
    });
  }

  return (
    <div className="planner-view">
      <header className="page-header planner-page-header">
        <div><span className="eyebrow">PLAN PRODUCTION</span><h1>What do you want to make?</h1><p>Choose a final item and output goal, or describe the factory you want to the Companion.</p></div>
        <div className="planner-header-actions"><button className="secondary-button" onClick={onOpenWorkspace}>Open Blueprint Studio</button><button className="save-button" disabled={hasInputError} onClick={onSave}>Save plan</button></div>
      </header>

      <div className="planner-mode-tabs" role="tablist" aria-label="Planning method">
        <button role="tab" aria-selected={mode === "quick"} className={mode === "quick" ? "active" : ""} onClick={() => onModeChange("quick")}><strong>Quick Calculate</strong><small>Choose an item and target</small></button>
        <button role="tab" aria-selected={mode === "ask"} className={mode === "ask" ? "active" : ""} onClick={() => onModeChange("ask")}><strong>Ask Companion</strong><small>Describe what you need</small></button>
      </div>

      {mode === "quick" ? <>
        <section className="quick-plan-card" aria-label="Production goal">
          <div className="quick-plan-step"><span>1</span><label>Game version<select value={request.profileId} onChange={(event) => update("profileId", event.target.value)}>{Object.values(profiles).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label></div>
          <div className="quick-plan-step"><span>2</span><label>Final item<select value={request.targetItemId} onChange={(event) => changeProduct(event.target.value)}>{products.map((item) => <option value={item.itemId} key={item.itemId}>{item.itemName}</option>)}</select></label></div>
          <div className="quick-plan-step output-step"><span>3</span><div className="quick-output-control"><label>Output goal<select value={targetMode} onChange={(event) => changeTargetMode(event.target.value as "rate" | "belt")}><option value="rate">Items per minute</option>{targetKind === "solid" && <option value="belt">One full {selectedBelt.name.toLowerCase()}</option>}</select></label>{targetMode === "rate" ? <label className={targetError ? "invalid-field" : ""}>Items / minute<input type="text" inputMode="decimal" value={targetDraft} aria-invalid={Boolean(targetError)} onChange={(event) => { const raw = event.target.value; setTargetDraft(raw); commitNumber(raw, "targetRatePerMinute", "Target rate", 0, MAX_TARGET_RATE_PER_MINUTE); }} />{targetError && <small className="field-error">{targetError}</small>}</label> : <div className="belt-target-summary"><strong>{number(beltRatePerMinute)} / min</strong><small>{selectedBelt.name} at {selectedBelt.itemsPerSecond} items/s</small></div>}</div></div>
        </section>

        <details className="planner-customize">
          <summary><div><strong>Customize the calculation</strong><small>Margin, machines, belts, modules, and beacons</small></div><span>Optional</span></summary>
          <section className="control-panel planner-editable-controls">
            <label className={marginError ? "invalid-field" : ""}>Expansion margin<input type="text" inputMode="decimal" value={marginDraft} aria-invalid={Boolean(marginError)} onChange={(event) => { const raw = event.target.value; setMarginDraft(raw); commitNumber(raw, "surplusPercent", "Expansion margin", 0, 500); }} /><span className="input-suffix">%</span>{marginError && <small className="field-error">{marginError}</small>}</label>
            <label>Assembler<select value={request.assemblerId} onChange={(event) => update("assemblerId", event.target.value)}>{assemblers.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            <label>Furnace<select value={request.furnaceId} onChange={(event) => update("furnaceId", event.target.value)}>{furnaces.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            <label>Transport belt<select value={request.beltId} onChange={(event) => changeBelt(event.target.value)}>{Object.values(profile.belts).map((item) => <option value={item.id} key={item.id}>{item.name} · {item.itemsPerSecond}/s</option>)}</select></label>
            <label>Direct modules<select value={request.moduleId} onChange={(event) => update("moduleId", event.target.value)}>{Object.values(profile.modules).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            <label className={moduleError ? "invalid-field" : ""}>Modules / machine<input type="text" inputMode="numeric" value={moduleDraft} disabled={request.moduleId === "none"} aria-invalid={Boolean(moduleError)} onChange={(event) => { const raw = event.target.value; setModuleDraft(raw); commitNumber(raw, "moduleCount", "Module count", 0, 4, true); }} />{moduleError && <small className="field-error">{moduleError}</small>}</label>
            <label>Beacon modules<select value={request.beaconModuleId} onChange={(event) => { const id = event.target.value; onRequestChange({ ...request, beaconModuleId: id, beaconCount: id === "none" ? 0 : Math.max(1, request.beaconCount) }); }}>{beaconModules.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            <label className={beaconCountError ? "invalid-field" : ""}>Beacons / machine<input type="text" inputMode="numeric" value={beaconCountDraft} disabled={request.beaconModuleId === "none"} aria-invalid={Boolean(beaconCountError)} onChange={(event) => { const raw = event.target.value; setBeaconCountDraft(raw); commitNumber(raw, "beaconCount", "Beacon count", 0, 100, true); }} />{beaconCountError && <small className="field-error">{beaconCountError}</small>}</label>
            <label className={beaconModulesError ? "invalid-field" : ""}>Modules / beacon<input type="text" inputMode="numeric" value={beaconModulesDraft} disabled={request.beaconModuleId === "none"} aria-invalid={Boolean(beaconModulesError)} onChange={(event) => { const raw = event.target.value; setBeaconModulesDraft(raw); commitNumber(raw, "beaconModulesPerBeacon", "Modules per beacon", 1, 2, true); }} />{beaconModulesError && <small className="field-error">{beaconModulesError}</small>}</label>
          </section>
        </details>
      </> : <section className="ask-mode-intro"><div className="companion-orb"><span /></div><div><span className="eyebrow">ASK IN PLAIN LANGUAGE</span><h2>Describe your production goal</h2><p>Use the Companion panel to name the product, rate, belt, margin, or machine preferences. It updates this same deterministic plan—nothing is guessed into the math.</p></div><span className="ask-mode-current">Current: {plan.targetItemName} · {number(request.targetRatePerMinute)} / min</span></section>}

      <div className="planner-section-banner calculated-banner"><div><span>▣</span><div><strong>Your production plan</strong><small>Updates automatically from your choices</small></div></div><em>Calculated</em></div>
      <section className="metric-grid">
        <article><span>Planned output</span><strong>{number(plan.plannedRatePerMinute)} / min</strong><small>Includes {number(request.surplusPercent)}% margin</small></article>
        <article><span>Production machines</span><strong>{plan.totalMachines}</strong><small>{plan.nodes.length} recipe stages</small></article>
        <article><span>Expected electric draw</span><strong>{number(plan.totalActivePowerKw / 1000, 3)} MW</strong><small>{number(plan.totalInstalledElectricPowerKw / 1000, 3)} MW installed capacity</small></article>
        <article><span>Burner capacity</span><strong>{number(plan.totalInstalledFuelPowerKw / 1000, 3)} MW</strong><small>Fuel demand appears in external inputs</small></article>
      </section>

      <section className="content-card">
        <div className="card-heading"><div><span className="eyebrow">BUILD TABLE</span><h2>Production chain</h2></div><span className="profile-chip">{plan.profileName}</span></div>
        <div className="table-scroll"><table><thead><tr><th>Product</th><th>Required / min</th><th>Machine</th><th>Exact</th><th>Build</th><th>Utilization</th><th>Expected power</th></tr></thead><tbody>{plan.nodes.map((node) => <tr key={node.itemId}><td><strong>{node.itemName}</strong><small>{node.category}{node.moduleCount ? ` · ${node.moduleCount} direct module(s)` : ""}{node.beaconCount ? ` · ${node.beaconCount} beacon(s)` : ""}</small></td><td>{number(node.requiredPerMinute, 3)}</td><td>{node.machineName}<small>{number(node.speedMultiplier, 3)}x speed · {number(node.productivityMultiplier, 3)}x output</small></td><td>{number(node.exactMachines, 3)}</td><td className="accent-number">{node.buildMachines}</td><td>{number(node.utilizationPercent, 1)}%</td><td>{number(node.activePowerKw, 1)} kW<small>{node.energySource}</small></td></tr>)}</tbody></table></div>
      </section>

      <div className="lower-grid">
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">SUPPLY</span><h2>External inputs</h2></div></div><ul className="resource-list">{plan.rawInputs.map((item) => <li key={item.itemId}><div><strong>{item.itemName}</strong><small>{item.kind === "fluid" ? "Fluid volume" : `${item.fullBelts} ${plan.beltName.toLowerCase()}(s) · ${number(item.lastBeltUtilizationPercent ?? 0, 1)}% average`}{item.source !== "recipe" ? ` · ${item.source} demand` : ""}</small></div><span>{number(item.requiredPerMinute, 3)} / min</span></li>)}</ul></section>
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">BELT CAPACITY</span><h2>Solid flows</h2></div></div><ul className="resource-list">{plan.allRequirements.filter((item) => item.kind === "solid").map((item) => <li key={item.itemId}><div><strong>{item.itemName}</strong><small>{item.fullBelts} belt(s) · {number(item.lastBeltUtilizationPercent ?? 0, 1)}% average utilization</small></div><span>{number(item.beltsRequired ?? 0, 3)} exact</span></li>)}</ul></section>
      </div>

      <details className="content-card common-ratios">
        <summary><div><span className="eyebrow">QUICK REFERENCE</span><strong>Common belt, drill, and furnace ratios</strong></div><span>Show ratios</span></summary>
        <div className="ratio-reference-controls"><label className={miningError ? "invalid-field" : ""}>Mining productivity<input type="number" min="0" max="100000" step="1" value={miningDraft} aria-invalid={Boolean(miningError)} onChange={(event) => { const raw = event.target.value; setMiningDraft(raw); const value = Number(raw); if (raw.trim() !== "" && Number.isFinite(value) && value >= 0 && value <= 100000) setMiningProductivity(value); }} /><span className="input-suffix">%</span>{miningError && <small className="field-error">{miningError}</small>}</label><p>Based on the selected <strong>{selectedBelt.name}</strong> and <strong>{selectedFurnace.name}</strong>. Change those under Customize.</p></div>
        <section className="ratio-grid"><article><span>Electric drills / belt</span><strong>{ratios.drillsPerBelt}</strong><small>0.5 ore/s each · {miningProductivity}% productivity</small></article><article><span>Plate furnaces / belt</span><strong>{ratios.ironFurnacesPerBelt}</strong><small>3.2-second plate recipe</small></article><article><span>Steel furnaces / belt</span><strong>{ratios.steelFurnacesPerBelt}</strong><small>16-second steel recipe</small></article></section>
        <p className="ratio-caution">These reference ratios assume a fully compressed output belt and continuous input. Fuel delivery, inserters, modules, quality, and belt stacking can change the practical layout.</p>
      </details>

      <details className="content-card plan-evidence"><summary><div><span className="eyebrow">DETAILS</span><strong>Warnings and calculation assumptions</strong></div><span>{plan.warnings.length} warning(s)</span></summary><ul className="warning-list">{plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul><ul className="assumption-list">{plan.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul><p className="calculation-key">Calculation key: {plan.calculationKey}</p>{plan.estimatedBeaconPowerKwUpperBound > 0 && <p className="power-note">Beacon power upper bound: {number(plan.estimatedBeaconPowerKwUpperBound / 1000, 3)} MW before spatial sharing.</p>}</details>
    </div>
  );
}
