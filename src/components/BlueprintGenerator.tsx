import { useRef, useState } from "react";
import {
  blueprintLayoutFamilies,
  defaultBlueprintGenerationRequest,
  generateBlueprint,
  normalizeBlueprintGenerationRequest,
  type BlueprintGenerationRequest,
  type GeneratedBlueprint
} from "../core/blueprint-generator.ts";
import { getProfile, profiles } from "../core/data.ts";
import { parseNumericDraft } from "../core/input-validation.ts";
import type { BlueprintEntityCategory } from "../core/blueprint-types.ts";

const savedRequestKey = "factorio-ai-optimizer.blueprint-generator.request.v1";
const number = (value: number, digits = 2) => new Intl.NumberFormat(undefined, { maximumFractionDigits: digits }).format(value);

function loadRequest(initialProfileId: string): BlueprintGenerationRequest {
  try {
    const parsed = JSON.parse(localStorage.getItem(savedRequestKey) ?? "null") as Partial<BlueprintGenerationRequest> | null;
    if (parsed && typeof parsed === "object") return normalizeBlueprintGenerationRequest({ ...defaultBlueprintGenerationRequest(initialProfileId), ...parsed, profileId: initialProfileId });
  } catch { /* A stale local draft should not block the generator. */ }
  return defaultBlueprintGenerationRequest(initialProfileId);
}

async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }
  const field = document.createElement("textarea");
  field.value = value;
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.appendChild(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("Clipboard copy is unavailable in this environment.");
}

const categoryColor: Record<BlueprintEntityCategory, string> = {
  machine: "#d88742",
  belt: "#5a7898",
  inserter: "#e2b650",
  power: "#6ac887",
  fluid: "#4ca9b8",
  rail: "#a19586",
  logistics: "#b178ca",
  defense: "#cc6860",
  other: "#79817d"
};

function BlueprintPreview({ result }: { result: GeneratedBlueprint }) {
  const nodes = result.analysis.sections[0]?.graph.nodes ?? [];
  if (!nodes.length) return <div className="blueprint-preview-empty">No placed entities.</div>;
  const minX = Math.min(...nodes.map((node) => node.x));
  const maxX = Math.max(...nodes.map((node) => node.x));
  const minY = Math.min(...nodes.map((node) => node.y));
  const maxY = Math.max(...nodes.map((node) => node.y));
  const width = Math.max(1, maxX - minX + 4);
  const height = Math.max(1, maxY - minY + 4);
  return <div className="blueprint-preview" aria-label="Generated blueprint topology preview">
    <svg viewBox={`${minX - 2} ${minY - 2} ${width} ${height}`} role="img">
      <defs><pattern id="factory-grid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(116,137,151,.18)" strokeWidth=".04" /></pattern></defs>
      <rect x={minX - 2} y={minY - 2} width={width} height={height} fill="url(#factory-grid)" />
      {nodes.map((node) => <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
        {node.category === "belt" ? <rect x="-.48" y="-.48" width=".96" height=".96" rx=".08" fill={categoryColor.belt} opacity=".82" /> :
          <circle r={node.category === "machine" ? 1.05 : .38} fill={categoryColor[node.category]} stroke="rgba(245,246,245,.7)" strokeWidth=".08" />}
        {node.category === "machine" && <text y=".18" textAnchor="middle" fontSize=".45" fill="#101514" fontWeight="900">{node.id}</text>}
      </g>)}
    </svg>
    <div className="preview-legend"><span><i style={{ background: categoryColor.machine }} />Machines</span><span><i style={{ background: categoryColor.belt }} />Belts</span><span><i style={{ background: categoryColor.inserter }} />Inserters</span><span><i style={{ background: categoryColor.power }} />Power</span></div>
  </div>;
}

export function BlueprintGenerator({ initialProfileId, onProfileChange }: { initialProfileId: string; onProfileChange?: (profileId: string) => void }) {
  const [request, setRequest] = useState<BlueprintGenerationRequest>(() => loadRequest(initialProfileId));
  const [targetDraft, setTargetDraft] = useState(() => String(loadRequest(initialProfileId).targetRatePerMinute));
  const initialResult = useRef<GeneratedBlueprint | null>(null);
  if (!initialResult.current) {
    try { initialResult.current = generateBlueprint(request); } catch { initialResult.current = null; }
  }
  const [result, setResult] = useState<GeneratedBlueprint | null>(initialResult.current);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const profile = getProfile(request.profileId);
  const family = blueprintLayoutFamilies.find((entry) => entry.id === request.familyId)!;
  const targetError = parseNumericDraft(targetDraft, { label: "Target rate", minimum: 0, minimumExclusive: true, maximum: 1_000_000_000 }).error;
  const assemblers = Object.values(profile.machines).filter((machine) => machine.categories.includes("crafting"));
  const furnaces = Object.values(profile.machines).filter((machine) => machine.categories.includes("smelting"));

  const update = (next: BlueprintGenerationRequest) => {
    const normalized = normalizeBlueprintGenerationRequest(next);
    setRequest(normalized);
    if (normalized.profileId !== request.profileId) onProfileChange?.(normalized.profileId);
    localStorage.setItem(savedRequestKey, JSON.stringify(normalized));
    setError("");
    setCopyStatus("");
  };

  const selectFamily = (familyId: BlueprintGenerationRequest["familyId"]) => {
    const nextFamily = blueprintLayoutFamilies.find((entry) => entry.id === familyId)!;
    const targetItemId = nextFamily.targetItemIds[0] ?? request.targetItemId;
    update({ ...request, familyId, targetItemId });
  };

  const runGeneration = () => {
    setCopyStatus("");
    if (targetError) { setError(targetError); return; }
    try {
      const next = { ...request, targetRatePerMinute: Number(targetDraft) };
      update(next);
      const generated = generateBlueprint(next);
      setResult(generated);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  const copyBlueprint = async () => {
    if (!result?.validation.passed) return;
    try { await copyText(result.blueprintString); setCopyStatus("Blueprint copied. Open Factorio and import the string."); }
    catch (reason) { setCopyStatus(reason instanceof Error ? reason.message : String(reason)); }
  };

  return <div className="generator-view">
    <header className="page-header generator-heading"><div><span className="eyebrow">PHASE 5 · BLUEPRINT GENERATOR</span><h1>Blueprint Lab</h1><p>Generate bounded production blocks through deterministic templates. Only blueprints that clear the validation gate can be copied.</p></div><span className="verified-chip"><i /> Generator local</span></header>

    <div className="generator-layout">
      <section className="editable-card">
        <div className="section-title editable-title"><div><span className="section-icon">✎</span><div><span className="eyebrow">EDITABLE SETUP</span><h2>Layout constraints</h2></div></div><span className="edit-hint">Every field below is editable</span></div>
        <div className="editable-fields">
          <label><span>Game profile</span><select value={request.profileId} onChange={(event) => update({ ...request, profileId: event.target.value })}>{Object.values(profiles).map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}</select><i className="field-affordance">⌄</i></label>
          <label><span>Layout family</span><select value={request.familyId} onChange={(event) => selectFamily(event.target.value as BlueprintGenerationRequest["familyId"])}>{blueprintLayoutFamilies.map((entry) => <option value={entry.id} key={entry.id} disabled={entry.status === "planned"}>{entry.name}{entry.status === "planned" ? " · planned" : ""}</option>)}</select><i className="field-affordance">⌄</i></label>
          <label><span>Product</span><select value={request.targetItemId} onChange={(event) => update({ ...request, targetItemId: event.target.value })}>{family.targetItemIds.map((itemId) => <option value={itemId} key={itemId}>{profile.itemNames[itemId] ?? itemId}</option>)}</select><i className="field-affordance">⌄</i></label>
          <label className={targetError ? "invalid-field" : ""}><span>Target rate</span><input value={targetDraft} inputMode="decimal" aria-invalid={Boolean(targetError)} onChange={(event) => { setTargetDraft(event.target.value); setError(""); }} /><b className="unit-suffix">/ min</b>{targetError && <small className="field-error">{targetError}</small>}</label>
          <label><span>Belt tier</span><select value={request.beltId} onChange={(event) => update({ ...request, beltId: event.target.value })}>{Object.values(profile.belts).map((entry) => <option value={entry.id} key={entry.id}>{entry.name} · {entry.itemsPerSecond * 60}/min</option>)}</select><i className="field-affordance">⌄</i></label>
          {family.id === "smelting-column" ? <label><span>Furnace tier</span><select value={request.furnaceId} onChange={(event) => { const furnaceId = event.target.value; const slots = profile.machines[furnaceId]?.moduleSlots ?? 0; update({ ...request, furnaceId, ...(slots === 0 ? { moduleId: "none", moduleCount: 0 } : {}) }); }}>{furnaces.map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}</select><i className="field-affordance">⌄</i></label> : <label><span>Assembler tier</span><select value={request.assemblerId} onChange={(event) => { const assemblerId = event.target.value; const slots = profile.machines[assemblerId]?.moduleSlots ?? 0; update({ ...request, assemblerId, ...(slots === 0 ? { moduleId: "none", moduleCount: 0 } : {}) }); }}>{assemblers.map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}</select><i className="field-affordance">⌄</i></label>}
          <label><span>Direct modules</span><select value={request.moduleId} onChange={(event) => { const moduleId = event.target.value; update({ ...request, moduleId, moduleCount: moduleId === "none" ? 0 : Math.max(1, request.moduleCount) }); }}>{Object.values(profile.modules).map((entry) => <option value={entry.id} key={entry.id}>{entry.name}</option>)}</select><i className="field-affordance">⌄</i></label>
          <label><span>Modules / machine</span><select value={request.moduleCount} disabled={request.moduleId === "none"} onChange={(event) => update({ ...request, moduleCount: Number(event.target.value) })}>{Array.from({ length: Math.max(1, (family.id === "smelting-column" ? profile.machines[request.furnaceId] : profile.machines[request.assemblerId])?.moduleSlots ?? 0) + 1 }, (_, index) => <option value={index} key={index}>{index}</option>)}</select><i className="field-affordance">⌄</i></label>
          <label><span>Flow direction</span><select value={request.direction} onChange={(event) => update({ ...request, direction: event.target.value as BlueprintGenerationRequest["direction"] })}><option value="west-to-east">West → East</option><option value="east-to-west">East → West</option></select><i className="field-affordance">⌄</i></label>
          <label><span>Footprint preference</span><select value={request.footprintPreference} onChange={(event) => update({ ...request, footprintPreference: event.target.value as BlueprintGenerationRequest["footprintPreference"] })}><option value="balanced">Balanced · verified</option><option value="compact" disabled>Compact · planned</option><option value="expandable" disabled>Expandable · planned</option></select><i className="field-affordance">⌄</i></label>
        </div>
        {error && <div className="inline-error generator-error" role="alert"><strong>Generation held</strong><span>{error}</span><small>The last valid blueprint remains visible and copyable.</small></div>}
        <button className="generate-button" type="button" onClick={runGeneration}><span>▧</span> Generate blueprint</button>
        <p className="panel-tip">ⓘ Copper controls are editable. Blue-slate panels are calculated and read only.</p>
      </section>

      <section className="calculated-card" aria-label="Calculated read-only blueprint results">
        <div className="section-title calculated-title"><div><span className="section-icon">▣</span><div><span className="eyebrow">CALCULATED RESULTS · READ ONLY</span><h2>{result?.label ?? "Generate a valid layout"}</h2></div></div><span className="locked-chip">▣ Locked</span></div>
        {result ? <>
          <div className="generator-metrics">
            <article><span>Expected output</span><strong>{number(result.targetRatePerMinute)}<small>/ min</small></strong><em>{profile.itemNames[result.request.targetItemId]}</em></article>
            <article><span>Installed capacity</span><strong>{number(result.installedCapacityPerMinute)}<small>/ min</small></strong><em>{number(result.utilizationPercent, 1)}% utilized</em></article>
            <article><span>Machines</span><strong>{result.machineCount}</strong><em>Configured production entities</em></article>
            <article><span>Power</span><strong>{number(result.totalPowerKw / 1000, 3)}<small> MW</small></strong><em>Installed electric demand</em></article>
            <article><span>Belt utilization</span><strong>{number(result.targetRatePerMinute / (profile.belts[result.request.beltId]!.itemsPerSecond * 60) * 100, 1)}<small>%</small></strong><em>Output belt</em></article>
            <article><span>Footprint</span><strong>{result.footprint.width} × {result.footprint.height}</strong><em>{result.footprint.area} center-bound tiles</em></article>
            <article className={result.validation.passed ? "metric-pass" : "metric-fail"}><span>Validation status</span><strong>{result.validation.passed ? "Valid" : "Held"}</strong><em>{result.validation.blockingDiagnostics} blocking issues</em></article>
            <article><span>Assumptions</span><strong>{result.assumptions.length}</strong><em>Review before building</em></article>
          </div>
          <div className="preview-heading"><span>Blueprint preview</span><small>{result.analysis.totalEntities} entities · generated {result.id}</small></div>
          <BlueprintPreview result={result} />
          <button className="copy-blueprint-button" type="button" disabled={!result.validation.passed} onClick={copyBlueprint}>▣ Copy blueprint string</button>
          {copyStatus && <p className="copy-status" role="status">{copyStatus}</p>}
        </> : <div className="empty-state"><strong>No valid generated blueprint yet.</strong><p>Review the editable setup and generate a bounded layout.</p></div>}
      </section>
    </div>

    {result && <>
      <div className="generator-detail-grid">
        <section className="content-card read-only-card"><div className="card-heading"><div><span className="eyebrow">VALIDATION GATE</span><h2>Mechanical checks</h2></div><span className="locked-chip">Read only</span></div><div className="validation-checks">{result.validation.checks.map((check) => <article className={check.passed ? "pass" : "fail"} key={check.id}><span>{check.passed ? "✓" : "!"}</span><div><strong>{check.label}</strong><small>{check.detail}</small></div></article>)}</div></section>
        <section className="content-card read-only-card"><div className="card-heading"><div><span className="eyebrow">SUPPLY CONTRACT</span><h2>Required flows</h2></div><span className="locked-chip">Read only</span></div><ul className="resource-list">{result.inputs.map((entry) => <li key={`${entry.source}:${entry.itemId}`}><div><strong>{entry.itemName}</strong><small>{entry.source}</small></div><span>{number(entry.ratePerMinute, 3)} / min</span></li>)}</ul></section>
      </div>
      <div className="generator-detail-grid">
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">BILL OF MATERIALS</span><h2>Construction inventory</h2></div><span className="profile-chip">{result.billOfMaterials.length} item groups</span></div><div className="table-scroll"><table><thead><tr><th>Item</th><th>Evidence</th><th>Count</th></tr></thead><tbody>{result.billOfMaterials.map((entry) => <tr key={`${entry.kind}:${entry.itemId}`}><td><strong>{entry.displayName}</strong><small>{entry.itemId}</small></td><td>{entry.confidence}</td><td className="accent-number">{number(entry.count)}</td></tr>)}</tbody></table></div></section>
        <section className="content-card"><div className="card-heading"><div><span className="eyebrow">CONSTRUCTION</span><h2>Suggested build order</h2></div></div><ol className="build-order">{result.buildOrder.map((step) => <li key={step}>{step}</li>)}</ol><details className="assumption-details"><summary>{result.assumptions.length} assumptions and boundaries</summary><ul className="assumption-list">{result.assumptions.map((entry) => <li key={entry}>{entry}</li>)}</ul></details></section>
      </div>
    </>}

    <section className="content-card extension-card"><div className="card-heading"><div><span className="eyebrow">EXTENSION REGISTRY</span><h2>Next layout families</h2></div><span className="beta-chip">Framework ready</span></div><div className="extension-grid">{blueprintLayoutFamilies.filter((entry) => entry.status === "planned").map((entry) => <article key={entry.id}><span>PLANNED</span><strong>{entry.name}</strong><p>{entry.description}</p></article>)}</div></section>
  </div>;
}
