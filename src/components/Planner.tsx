import { getProfile, profiles } from "../core/data.ts";
import type { PlanRequest, ProductionPlan } from "../core/types.ts";

const number = (value: number, digits = 2) => new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value);

export function Planner({ request, plan, onRequestChange, onSave }: { request: PlanRequest; plan: ProductionPlan; onRequestChange: (request: PlanRequest) => void; onSave: () => void }) {
  const profile = getProfile(request.profileId);
  const update = (key: keyof PlanRequest, value: string | number) => onRequestChange({ ...request, [key]: value });
  const products = Object.values(profile.recipes).sort((a, b) => a.itemName.localeCompare(b.itemName));
  const assemblers = Object.values(profile.machines).filter((machine) => machine.categories.includes("crafting"));
  const furnaces = Object.values(profile.machines).filter((machine) => machine.categories.includes("smelting"));

  return (
    <div className="planner-view">
      <header className="page-header"><div><span className="eyebrow">PRODUCTION ENGINE</span><h1>Factory planner</h1><p>Set an output goal. The engine expands every supported dependency and labels what it cannot model yet.</p></div><button className="save-button" onClick={onSave}>Save plan</button></header>
      <section className="control-panel">
        <label>Game profile<select value={request.profileId} onChange={(event) => update("profileId", event.target.value)}>{Object.values(profiles).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Target product<select value={request.targetItemId} onChange={(event) => update("targetItemId", event.target.value)}>{products.map((item) => <option value={item.itemId} key={item.itemId}>{item.itemName}</option>)}</select></label>
        <label>Items / minute<input type="number" min="0.01" step="any" value={request.targetRatePerMinute} onChange={(event) => update("targetRatePerMinute", Number(event.target.value))} /></label>
        <label>Expansion margin<input type="number" min="0" max="500" value={request.surplusPercent} onChange={(event) => update("surplusPercent", Number(event.target.value))} /><span className="input-suffix">%</span></label>
        <label>Assembler<select value={request.assemblerId} onChange={(event) => update("assemblerId", event.target.value)}>{assemblers.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Furnace<select value={request.furnaceId} onChange={(event) => update("furnaceId", event.target.value)}>{furnaces.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Transport belt<select value={request.beltId} onChange={(event) => update("beltId", event.target.value)}>{Object.values(profile.belts).map((item) => <option value={item.id} key={item.id}>{item.name} · {item.itemsPerSecond}/s</option>)}</select></label>
        <label>Direct modules<select value={request.moduleId} onChange={(event) => update("moduleId", event.target.value)}>{Object.values(profile.modules).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
        <label>Modules / machine<input type="number" min="0" max="4" step="1" value={request.moduleCount} disabled={request.moduleId === "none"} onChange={(event) => update("moduleCount", Number(event.target.value))} /></label>
      </section>

      <section className="metric-grid">
        <article><span>Planned output</span><strong>{number(plan.plannedRatePerMinute)} / min</strong><small>Includes {number(request.surplusPercent)}% margin</small></article>
        <article><span>Production machines</span><strong>{plan.totalMachines}</strong><small>{plan.nodes.length} recipe stages</small></article>
        <article><span>Active machine power</span><strong>{number(plan.totalActivePowerKw / 1000, 3)} MW</strong><small>Logistics power excluded</small></article>
        <article><span>External inputs</span><strong>{plan.rawInputs.length}</strong><small>Raw resources and unmodeled feeds</small></article>
      </section>

      <section className="content-card">
        <div className="card-heading"><div><span className="eyebrow">BUILD TABLE</span><h2>Production chain</h2></div><span className="profile-chip">{plan.profileName}</span></div>
        <div className="table-scroll"><table><thead><tr><th>Product</th><th>Required / min</th><th>Machine</th><th>Exact</th><th>Build</th><th>Utilization</th><th>Active power</th></tr></thead><tbody>{plan.nodes.map((node) => <tr key={node.itemId}><td><strong>{node.itemName}</strong><small>{node.category}{node.moduleCount ? ` · ${node.moduleCount} module(s)` : ""}</small></td><td>{number(node.requiredPerMinute, 3)}</td><td>{node.machineName}</td><td>{number(node.exactMachines, 3)}</td><td className="accent-number">{node.buildMachines}</td><td>{number(node.utilizationPercent, 1)}%</td><td>{number(node.activePowerKw, 1)} kW</td></tr>)}</tbody></table></div>
      </section>

      <div className="lower-grid">
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">SUPPLY</span><h2>External inputs</h2></div></div><ul className="resource-list">{plan.rawInputs.map((item) => <li key={item.itemId}><div><strong>{item.itemName}</strong><small>{item.kind === "fluid" ? "Fluid volume" : `${number(item.beltsRequired ?? 0, 3)} ${plan.beltName.toLowerCase()}s`}</small></div><span>{number(item.requiredPerMinute, 3)} / min</span></li>)}</ul></section>
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">EVIDENCE</span><h2>Warnings & assumptions</h2></div></div><ul className="warning-list">{plan.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul><ul className="assumption-list">{plan.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul></section>
      </div>
    </div>
  );
}
