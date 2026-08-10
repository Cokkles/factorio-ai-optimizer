import { useEffect, useMemo, useRef, useState } from "react";
import { decodeBlueprint, encodeBlueprint } from "../core/blueprint-codec.ts";
import {
  blueprintLayoutFamilies,
  defaultBlueprintGenerationRequest,
  generateBlueprint,
  type BlueprintLayoutFamilyId
} from "../core/blueprint-generator.ts";
import type { BlueprintEntity, BlueprintEntityCategory } from "../core/blueprint-types.ts";
import {
  addWorkspaceEntity,
  analyzeWorkspace,
  applyWorkspaceEdit,
  createBlankBlueprint,
  createWorkspaceHistory,
  deleteWorkspaceEntities,
  duplicateWorkspaceEntities,
  moveWorkspaceEntities,
  redoWorkspace,
  replaceWorkspaceDocument,
  rotateWorkspaceEntities,
  selectWorkspaceEntities,
  undoWorkspace,
  updateWorkspaceEntity,
  type BlueprintProjectRecord,
  type BlueprintWorkspaceHistory
} from "../core/blueprint-workspace.ts";
import { profiles } from "../core/data.ts";
import { SAMPLE_CIRCUIT_BLUEPRINT } from "../core/blueprint-fixtures.ts";
import {
  deleteBlueprintProject,
  listBlueprintProjects,
  loadBlueprintRecovery,
  saveBlueprintProject,
  saveBlueprintRecovery
} from "../storage/blueprints.ts";

const palette: Array<{ name: string; label: string; category: BlueprintEntityCategory }> = [
  { name: "transport-belt", label: "Belt", category: "belt" },
  { name: "underground-belt", label: "Underground", category: "belt" },
  { name: "splitter", label: "Splitter", category: "belt" },
  { name: "fast-inserter", label: "Inserter", category: "inserter" },
  { name: "assembling-machine-2", label: "Assembler", category: "machine" },
  { name: "steel-furnace", label: "Furnace", category: "machine" },
  { name: "medium-electric-pole", label: "Power pole", category: "power" },
  { name: "pipe", label: "Pipe", category: "fluid" },
  { name: "steel-chest", label: "Chest", category: "logistics" }
];

const colors: Record<BlueprintEntityCategory, string> = {
  machine: "#d88742", belt: "#5a7898", inserter: "#e2b650", power: "#6ac887",
  fluid: "#4ca9b8", rail: "#a19586", logistics: "#b178ca", defense: "#cc6860", other: "#79817d"
};

const draftKey = "factorio-ai-companion.blueprint-workspace.generator.v1";
const snap = (value: number) => Math.round(value * 2) / 2;
const title = (value: string) => value.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  throw new Error("Clipboard access is unavailable. Select the export string and copy it manually.");
}

function categoryFor(name: string): BlueprintEntityCategory {
  if (/belt|splitter/.test(name)) return "belt";
  if (/inserter/.test(name)) return "inserter";
  if (/assembling|furnace|chemical|refinery|centrifuge/.test(name)) return "machine";
  if (/pole|substation/.test(name)) return "power";
  if (/pipe|pump|tank/.test(name)) return "fluid";
  if (/chest|robot|roboport/.test(name)) return "logistics";
  if (/rail|train|signal/.test(name)) return "rail";
  return "other";
}

function initialHistory(profileId: string): BlueprintWorkspaceHistory {
  const recovered = loadBlueprintRecovery();
  if (recovered) return createWorkspaceHistory(recovered.document, recovered.profileId);
  return createWorkspaceHistory(createBlankBlueprint(), profileId);
}

export function BlueprintWorkspace({ initialProfileId }: { initialProfileId: string }) {
  const [history, setHistory] = useState<BlueprintWorkspaceHistory>(() => initialHistory(initialProfileId));
  const [tool, setTool] = useState<string>("select");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragPreview, setDragPreview] = useState<{ ids: number[]; dx: number; dy: number } | null>(null);
  const drag = useRef<null | { pointerId: number; ids: number[]; startX: number; startY: number }>(null);
  const [status, setStatus] = useState("Recovered drafts remain local. Choose an entity or import/generate a blueprint.");
  const [importDraft, setImportDraft] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [familyId, setFamilyId] = useState<BlueprintLayoutFamilyId>(() => (localStorage.getItem(draftKey) as BlueprintLayoutFamilyId | null) ?? "smelting-column");
  const [targetRate, setTargetRate] = useState(450);
  const [project, setProject] = useState<BlueprintProjectRecord | undefined>();
  const [projects, setProjects] = useState<BlueprintProjectRecord[]>(() => listBlueprintProjects());
  const [liveIntent] = useState<null | { goal?: string; selectedEntity?: string | null; surface?: string | null; createdAt?: string }>(() => {
    try { return JSON.parse(localStorage.getItem("factorio-ai-companion.blueprint-intent.v1") ?? "null"); } catch { return null; }
  });
  const snapshot = history.present;
  const editable = Boolean(snapshot.document.blueprint);
  const entities = snapshot.document.blueprint?.entities ?? [];
  const selected = entities.filter((entity) => snapshot.selection.includes(entity.entity_number));

  const reportState = useMemo(() => {
    try { return { report: analyzeWorkspace(snapshot), error: "" }; }
    catch (reason) { return { report: null, error: reason instanceof Error ? reason.message : String(reason) }; }
  }, [snapshot]);
  const blocking = reportState.report?.diagnostics.filter((entry) => entry.severity === "error") ?? [];
  const exportReady = Boolean(reportState.report?.roundTrip.semanticallyEquivalent && !blocking.length);

  useEffect(() => { saveBlueprintRecovery(snapshot); }, [snapshot]);

  function edit(operation: Parameters<typeof applyWorkspaceEdit>[1], message: string) {
    try { setHistory((current) => applyWorkspaceEdit(current, operation)); setStatus(message); }
    catch (reason) { setStatus(reason instanceof Error ? reason.message : String(reason)); }
  }

  function importBlueprint() {
    try {
      const decoded = decodeBlueprint(importDraft);
      setHistory((current) => replaceWorkspaceDocument(current, decoded.document));
      setProject(undefined);
      setShowImport(false);
      setStatus(`Imported ${decoded.kind.replaceAll("_", " ")} locally. Unknown fields remain preserved.`);
    } catch (reason) { setStatus(reason instanceof Error ? reason.message : String(reason)); }
  }

  function generate() {
    try {
      const request = defaultBlueprintGenerationRequest(snapshot.profileId);
      const family = blueprintLayoutFamilies.find((entry) => entry.id === familyId);
      const targetItemId = family?.targetItemIds[0];
      if (!targetItemId) throw new Error("That layout family is not yet verified for generation.");
      const result = generateBlueprint({ ...request, familyId, targetItemId, targetRatePerMinute: targetRate });
      setHistory((current) => replaceWorkspaceDocument(current, result.document));
      localStorage.setItem(draftKey, familyId);
      setProject(undefined);
      setShowGenerate(false);
      setStatus(`${result.label} generated and opened as an editable document. ${result.validation.checks.filter((check) => check.passed).length}/${result.validation.checks.length} generation checks passed.`);
    } catch (reason) { setStatus(reason instanceof Error ? reason.message : String(reason)); }
  }

  function place(event: React.MouseEvent<SVGSVGElement>) {
    if (tool === "select") {
      if (event.target === event.currentTarget) setHistory((current) => selectWorkspaceEntities(current, []));
      return;
    }
    const box = event.currentTarget.getBoundingClientRect();
    const viewWidth = 48 / zoom;
    const viewHeight = 32 / zoom;
    const x = snap(pan.x - viewWidth / 2 + (event.clientX - box.left) / box.width * viewWidth);
    const y = snap(pan.y - viewHeight / 2 + (event.clientY - box.top) / box.height * viewHeight);
    edit((current) => addWorkspaceEntity(current, { name: tool, x, y }), `${title(tool)} placed at ${x}, ${y}.`);
  }

  function entityPointer(event: React.PointerEvent<SVGGElement>) {
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return { x: 0, y: 0 };
    const box = svg.getBoundingClientRect();
    return {
      x: pan.x - viewWidth / 2 + (event.clientX - box.left) / box.width * viewWidth,
      y: pan.y - viewHeight / 2 + (event.clientY - box.top) / box.height * viewHeight
    };
  }

  function beginEntityDrag(event: React.PointerEvent<SVGGElement>, entity: BlueprintEntity) {
    if (tool !== "select") return;
    event.stopPropagation();
    const nextSelection = event.shiftKey
      ? snapshot.selection.includes(entity.entity_number) ? snapshot.selection.filter((id) => id !== entity.entity_number) : [...snapshot.selection, entity.entity_number]
      : snapshot.selection.includes(entity.entity_number) ? snapshot.selection : [entity.entity_number];
    setHistory((current) => selectWorkspaceEntities(current, nextSelection));
    if (!nextSelection.includes(entity.entity_number)) return;
    const point = entityPointer(event);
    drag.current = { pointerId: event.pointerId, ids: nextSelection, startX: point.x, startY: point.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragPreview({ ids: nextSelection, dx: 0, dy: 0 });
  }

  function continueEntityDrag(event: React.PointerEvent<SVGGElement>) {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    const point = entityPointer(event);
    setDragPreview({ ids: drag.current.ids, dx: snap(point.x - drag.current.startX), dy: snap(point.y - drag.current.startY) });
  }

  function endEntityDrag(event: React.PointerEvent<SVGGElement>) {
    if (!drag.current || drag.current.pointerId !== event.pointerId) return;
    const current = drag.current;
    const point = entityPointer(event);
    const dx = snap(point.x - current.startX);
    const dy = snap(point.y - current.startY);
    drag.current = null;
    setDragPreview(null);
    if (dx || dy) edit((snapshot) => moveWorkspaceEntities(snapshot, current.ids, dx, dy), `Selection moved ${dx}, ${dy} tiles.`);
  }

  function saveProject() {
    try {
      const record = saveBlueprintProject(snapshot, project);
      setProject(record);
      setProjects(listBlueprintProjects());
      setStatus(`Saved “${record.name}” locally.`);
    } catch (reason) { setStatus(reason instanceof Error ? reason.message : String(reason)); }
  }

  async function exportBlueprint() {
    if (!exportReady) { setStatus("Export is blocked until the live validator has no blocking diagnostics and round-trip preservation passes."); return; }
    try { await copyText(encodeBlueprint(snapshot.document)); setStatus("Validated blueprint copied. Import the string in Factorio."); }
    catch (reason) { setStatus(reason instanceof Error ? reason.message : String(reason)); }
  }

  function openProject(record: BlueprintProjectRecord) {
    setHistory((current) => replaceWorkspaceDocument(current, record.document, record.profileId));
    setProject(record);
    setStatus(`Opened “${record.name}”.`);
  }

  const viewWidth = 48 / zoom;
  const viewHeight = 32 / zoom;
  const viewBox = `${pan.x - viewWidth / 2} ${pan.y - viewHeight / 2} ${viewWidth} ${viewHeight}`;

  return <div className="bpw-page">
    <header className="page-header bpw-heading"><div><span className="eyebrow">PHASE 8A · UNIFIED BLUEPRINT DOCUMENT</span><h1>Blueprint Workspace</h1><p>Build, import, generate, inspect, validate, save, and export from one loss-preserving local workspace.</p></div><span className={`verified-chip ${exportReady ? "" : "warning"}`}><i />{exportReady ? "Export ready" : "Review required"}</span></header>

    <section className="content-card bpw-toolbar">
      <button onClick={() => { setHistory(createWorkspaceHistory(createBlankBlueprint(), snapshot.profileId)); setProject(undefined); setStatus("Started a blank blueprint."); }}>New</button>
      <button onClick={() => setShowImport((value) => !value)}>Import</button>
      <button onClick={() => setShowGenerate((value) => !value)}>Generate</button>
      <button disabled={!history.past.length} onClick={() => setHistory(undoWorkspace)}>Undo</button>
      <button disabled={!history.future.length} onClick={() => setHistory(redoWorkspace)}>Redo</button>
      <button onClick={saveProject}>Save draft</button>
      <button className="primary" disabled={!exportReady} onClick={() => void exportBlueprint()}>Copy blueprint</button>
    </section>
    <p className="bpw-status" role="status">{status}</p>
    {liveIntent && <section className="content-card bpw-live-intent"><div><span className="eyebrow">LIVE SESSION HANDOFF</span><strong>{liveIntent.goal || "Inspect and improve the captured factory area"}</strong><small>{liveIntent.selectedEntity ? `Selected: ${title(liveIntent.selectedEntity)}` : "No entity selected"}{liveIntent.surface ? ` · ${liveIntent.surface}` : ""}</small></div><span>Reference evidence remains in Factory Vision</span></section>}

    {showImport && <section className="content-card bpw-popover"><label>Blueprint exchange string or JSON<textarea value={importDraft} onChange={(event) => setImportDraft(event.target.value)} rows={4} /></label><div><button className="save-button" onClick={importBlueprint}>Open on canvas</button><button className="secondary-button" onClick={() => { setImportDraft(encodeBlueprint(SAMPLE_CIRCUIT_BLUEPRINT)); }}>Load safe fixture</button></div></section>}
    {showGenerate && <section className="content-card bpw-generate"><label>Verified layout<select value={familyId} onChange={(event) => setFamilyId(event.target.value as BlueprintLayoutFamilyId)}>{blueprintLayoutFamilies.map((family) => <option key={family.id} value={family.id} disabled={family.status !== "verified"}>{family.name}{family.status !== "verified" ? " · planned" : ""}</option>)}</select></label><label>Target per minute<input type="number" min="1" max="1000000000" value={targetRate} onChange={(event) => setTargetRate(Number(event.target.value))} /></label><button className="save-button" onClick={generate}>Generate into workspace</button></section>}

    <div className="bpw-layout">
      <aside className={`content-card bpw-palette ${!editable ? "disabled" : ""}`}>
        <div className="card-heading"><div><span className="eyebrow">ENTITY PALETTE</span><h2>Build</h2></div></div>
        <button className={tool === "select" ? "active" : ""} onClick={() => setTool("select")}><i style={{ background: "#e9a064" }} />Select / inspect</button>
        {palette.map((entry) => <button disabled={!editable} key={entry.name} className={tool === entry.name ? "active" : ""} onClick={() => setTool(entry.name)}><i style={{ background: colors[entry.category] }} />{entry.label}<small>{entry.name}</small></button>)}
        <div className="bpw-profile"><label>Analysis profile<select value={snapshot.profileId} onChange={(event) => setHistory((current) => ({ ...current, present: { ...current.present, profileId: event.target.value } }))}>{Object.values(profiles).map((profile) => <option value={profile.id} key={profile.id}>{profile.name}</option>)}</select></label></div>
      </aside>

      <section className="content-card bpw-canvas-card">
        <div className="bpw-canvas-tools"><span>{entities.length} entities · {snapshot.selection.length} selected</span><button onClick={() => setZoom((value) => Math.max(.5, value / 1.25))}>−</button><b>{Math.round(zoom * 100)}%</b><button onClick={() => setZoom((value) => Math.min(3, value * 1.25))}>+</button><button onClick={() => { setPan({ x: 0, y: 0 }); setZoom(1); }}>Center</button></div>
        <svg className={`bpw-canvas ${tool !== "select" ? "placing" : ""}`} viewBox={viewBox} onClick={place} onWheel={(event) => { event.preventDefault(); setZoom((value) => Math.max(.5, Math.min(3, value * (event.deltaY > 0 ? .9 : 1.1)))); }}>
          <defs><pattern id="bpw-grid-small" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(118,137,151,.2)" strokeWidth=".035" /></pattern><pattern id="bpw-grid-large" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#bpw-grid-small)" /><path d="M 5 0 L 0 0 0 5" fill="none" stroke="rgba(143,164,177,.24)" strokeWidth=".07" /></pattern></defs>
          <rect x={pan.x - viewWidth} y={pan.y - viewHeight} width={viewWidth * 2} height={viewHeight * 2} fill="url(#bpw-grid-large)" />
          <line x1={pan.x - viewWidth} x2={pan.x + viewWidth} y1="0" y2="0" stroke="rgba(222,153,94,.3)" strokeWidth=".08" /><line y1={pan.y - viewHeight} y2={pan.y + viewHeight} x1="0" x2="0" stroke="rgba(222,153,94,.3)" strokeWidth=".08" />
          {entities.map((entity) => {
            const category = categoryFor(entity.name);
            const active = snapshot.selection.includes(entity.entity_number);
            const size = category === "machine" ? 2.5 : category === "belt" ? .9 : .75;
            const preview = dragPreview?.ids.includes(entity.entity_number) ? dragPreview : null;
            return <g className={`bpw-entity ${active ? "selected" : ""}`} key={entity.entity_number} transform={`translate(${entity.position.x + (preview?.dx ?? 0)} ${entity.position.y + (preview?.dy ?? 0)}) rotate(${(entity.direction ?? 0) * 22.5})`} onPointerDown={(event) => beginEntityDrag(event, entity)} onPointerMove={continueEntityDrag} onPointerUp={endEntityDrag} onPointerCancel={() => { drag.current = null; setDragPreview(null); }}>
              <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={category === "machine" ? .22 : .1} fill={colors[category]} stroke={active ? "#fff1c9" : "rgba(245,246,245,.55)"} strokeWidth={active ? .16 : .07} />
              <path d="M -.22 -.22 L .28 0 L -.22 .22 Z" fill="rgba(14,19,17,.75)" />
              {zoom > .8 && <text y={size / 2 + .45} textAnchor="middle" transform={`rotate(${-(entity.direction ?? 0) * 22.5})`} fontSize=".34" fill="#d7ded9">{entity.entity_number}</text>}
            </g>;
          })}
        </svg>
        <div className="bpw-pan"><button onClick={() => setPan((value) => ({ ...value, y: value.y - 4 }))}>↑</button><button onClick={() => setPan((value) => ({ ...value, x: value.x - 4 }))}>←</button><button onClick={() => setPan((value) => ({ ...value, y: value.y + 4 }))}>↓</button><button onClick={() => setPan((value) => ({ ...value, x: value.x + 4 }))}>→</button></div>
      </section>

      <aside className="content-card bpw-inspector">
        <div className="card-heading"><div><span className="eyebrow">INSPECTOR & VALIDATION</span><h2>{selected.length === 1 ? title(selected[0]!.name) : selected.length ? `${selected.length} entities` : "Blueprint"}</h2></div></div>
        {selected.length === 1 ? <EntityInspector entity={selected[0]!} onUpdate={(patch) => edit((current) => updateWorkspaceEntity(current, selected[0]!.entity_number, patch), "Entity properties updated.")} /> : selected.length ? <p className="muted-copy">Group operations affect only the explicit selection.</p> : editable ? <label>Blueprint label<input value={snapshot.document.blueprint?.label ?? ""} onChange={(event) => edit((current) => ({ ...current, document: { ...current.document, blueprint: { ...current.document.blueprint!, label: event.target.value } } }), "Blueprint label updated.")} /></label> : <p className="muted-copy">This {reportState.report?.rootKind.replaceAll("_", " ") ?? "document"} is preserved, analyzed, saved, and exported here. Open an ordinary blueprint to use canvas editing.</p>}
        {selected.length > 0 && <div className="bpw-selection-actions"><button onClick={() => edit((current) => rotateWorkspaceEntities(current, snapshot.selection), "Selection rotated clockwise.")}>Rotate</button><button onClick={() => edit((current) => duplicateWorkspaceEntities(current, snapshot.selection), "Selection duplicated without external wire references.")}>Duplicate</button><button onClick={() => edit((current) => moveWorkspaceEntities(current, snapshot.selection, 1, 0), "Selection moved one tile east.")}>Nudge →</button><button className="danger" onClick={() => edit((current) => deleteWorkspaceEntities(current, snapshot.selection), "Selection deleted; known references were cleaned.")}>Delete</button></div>}
        <div className="bpw-validation">
          <article className={reportState.report?.roundTrip.semanticallyEquivalent ? "pass" : "fail"}><span>Round trip</span><strong>{reportState.report?.roundTrip.semanticallyEquivalent ? "Passed" : "Blocked"}</strong></article>
          <article className={blocking.length ? "fail" : "pass"}><span>Blocking issues</span><strong>{blocking.length}</strong></article>
          <article><span>Warnings / info</span><strong>{reportState.report?.diagnostics.filter((entry) => entry.severity !== "error").length ?? 0}</strong></article>
          <article><span>Recipes</span><strong>{reportState.report?.sections[0]?.recipes.length ?? 0}</strong></article>
        </div>
        {reportState.error && <div className="inline-error"><strong>Validator unavailable</strong><span>{reportState.error}</span></div>}
        <div className="bpw-diagnostics">{reportState.report?.diagnostics.slice(0, 8).map((entry, index) => <article className={entry.severity} key={`${entry.code}:${index}`}><strong>{entry.code}</strong><p>{entry.message}</p></article>)}{reportState.report && !reportState.report.diagnostics.length && <p>No diagnostics. The blueprint remains bounded by the selected profile’s known prototype data.</p>}</div>
      </aside>
    </div>

    <section className="content-card bpw-library"><div className="card-heading"><div><span className="eyebrow">PROJECTS & BLUEPRINTS</span><h2>Local drafts</h2></div><span>{projects.length}/100</span></div>{projects.length ? <div>{projects.map((record) => <article key={record.id}><button onClick={() => openProject(record)}><strong>{record.name}</strong><small>{new Date(record.updatedAt).toLocaleString()} · {record.document.blueprint?.entities?.length ?? 0} entities</small></button><button className="danger" onClick={() => { deleteBlueprintProject(record.id); setProjects(listBlueprintProjects()); if (project?.id === record.id) setProject(undefined); }}>Delete</button></article>)}</div> : <p className="muted-copy">Save the current document to create its first named project checkpoint.</p>}</section>
  </div>;
}

function EntityInspector({ entity, onUpdate }: { entity: BlueprintEntity; onUpdate: (patch: Partial<Pick<BlueprintEntity, "name" | "direction" | "recipe">>) => void }) {
  const [name, setName] = useState(entity.name);
  const [recipe, setRecipe] = useState(entity.recipe ?? "");
  useEffect(() => { setName(entity.name); setRecipe(entity.recipe ?? ""); }, [entity]);
  return <div className="bpw-entity-inspector">
    <label>Prototype<input value={name} onChange={(event) => setName(event.target.value)} onBlur={() => onUpdate({ name })} /></label>
    <label>Recipe<input value={recipe} placeholder="Not configured" onChange={(event) => setRecipe(event.target.value)} onBlur={() => onUpdate({ recipe })} /></label>
    <label>Direction<select value={entity.direction ?? 0} onChange={(event) => onUpdate({ direction: Number(event.target.value) })}>{Array.from({ length: 16 }, (_, value) => <option value={value} key={value}>{value} · {value * 22.5}°</option>)}</select></label>
    <dl><div><dt>Entity number</dt><dd>{entity.entity_number}</dd></div><div><dt>Position</dt><dd>{entity.position.x}, {entity.position.y}</dd></div></dl>
  </div>;
}
