import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { decodeBlueprint, encodeBlueprint } from "../core/blueprint-codec.ts";
import {
  blueprintLayoutFamilies,
  defaultBlueprintGenerationRequest,
  generateBlueprint,
  type BlueprintLayoutFamilyId
} from "../core/blueprint-generator.ts";
import { entityCatalogueByName, entityCategoryOrder, factorioWikiUrl, filterEntityCatalogue, snapEntityPosition, vanillaEntityCatalogue } from "../core/entity-catalogue.ts";
import type { BlueprintEntity, BlueprintEntityCategory } from "../core/blueprint-types.ts";
import {
  addWorkspaceEntity,
  analyzeWorkspace,
  applyWorkspaceEdit,
  copyWorkspaceEntities,
  createBlankBlueprint,
  createWorkspaceHistory,
  deleteWorkspaceEntities,
  duplicateWorkspaceEntities,
  entityNumbersInBounds,
  flipWorkspaceEntities,
  moveWorkspaceEntities,
  pasteWorkspaceEntities,
  redoWorkspace,
  replaceWorkspaceDocument,
  rotateWorkspaceEntities,
  selectWorkspaceEntities,
  undoWorkspace,
  updateWorkspaceEntity,
  type BlueprintProjectRecord,
  type BlueprintReferenceLayer,
  type BlueprintProjectSource,
  type BlueprintWorkspaceHistory
} from "../core/blueprint-workspace.ts";
import { profiles } from "../core/data.ts";
import { SAMPLE_CIRCUIT_BLUEPRINT } from "../core/blueprint-fixtures.ts";
import { loadLocalFactorioIcons } from "../integrations/factorio-icons.ts";
import { loadLocalFactorioWorldSprites, type FactorioWorldSprite } from "../integrations/factorio-world-sprites.ts";
import type { BlueprintCamera } from "../core/blueprint-render-model.ts";
import type { EditorPlacement } from "../core/blueprint-editor-interactions.ts";
import {
  createBlueprintRecoveryCheckpoint,
  deleteBlueprintProject,
  duplicateBlueprintProject,
  listBlueprintProjects,
  loadBlueprintRecovery,
  restoreBlueprintProjectRevision,
  saveBlueprintProject,
  saveBlueprintRecovery,
  updateBlueprintProjectMetadata
} from "../storage/blueprints.ts";

const colors: Record<BlueprintEntityCategory, string> = {
  machine: "#d88742", belt: "#5a7898", inserter: "#e2b650", power: "#6ac887",
  fluid: "#4ca9b8", rail: "#a19586", logistics: "#b178ca", defense: "#cc6860", other: "#79817d"
};
const categoryLabels: Record<BlueprintEntityCategory, string> = {
  machine: "Machines", belt: "Belts", inserter: "Inserters", power: "Power", fluid: "Fluids",
  rail: "Rail", logistics: "Logistics", defense: "Defense", other: "Other"
};
const draftKey = "factorio-ai-companion.blueprint-workspace.generator.v1";
const iconPathKey = "factorio-ai-companion.factorio-data-path.v1";
const BlueprintPixiCanvas = lazy(() => import("./BlueprintPixiCanvas.tsx").then((module) => ({ default: module.BlueprintPixiCanvas })));
const snapMove = (value: number) => Math.round(value);
const gridLine = (from: Point, to: Point): Point[] => {
  const deltaX = to.x - from.x;
  const deltaY = to.y - from.y;
  const steps = Math.max(Math.abs(deltaX), Math.abs(deltaY));
  if (!steps) return [];
  return Array.from({ length: steps }, (_, index) => ({
    x: from.x + Math.round(deltaX * (index + 1) / steps),
    y: from.y + Math.round(deltaY * (index + 1) / steps)
  }));
};
const title = (value: string) => value.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const formatRate = (value: number) => value.toLocaleString(undefined, { maximumFractionDigits: value < 10 ? 2 : 1 });
const inputElement = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || (target instanceof HTMLElement && target.isContentEditable);

async function copyText(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  throw new Error("Clipboard access is unavailable. Select the export string and copy it manually.");
}

function categoryFor(name: string): BlueprintEntityCategory {
  return entityCatalogueByName[name]?.category
    ?? (/belt|splitter/.test(name) ? "belt" : /inserter/.test(name) ? "inserter" : /assembling|furnace|chemical|refinery|centrifuge/.test(name) ? "machine" : /pole|substation/.test(name) ? "power" : /pipe|pump|tank/.test(name) ? "fluid" : /chest|robot|roboport/.test(name) ? "logistics" : /rail|train|signal/.test(name) ? "rail" : "other");
}

interface PendingImport { id: string; text: string }
interface Point { x: number; y: number }

async function prepareReferenceImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a PNG, JPEG, or WebP image.");
  if (file.size > 20_000_000) throw new Error("Reference images are limited to 20 MB before optimization.");
  const source = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The reference image could not be read."));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const candidate = new Image();
    candidate.onload = () => resolve(candidate);
    candidate.onerror = () => reject(new Error("The selected image is not a readable image."));
    candidate.src = source;
  });
  const scale = Math.min(1, 2048 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.82);
}

export function BlueprintWorkspace({ initialProfileId, pendingImport, onPendingImportHandled, pendingProject, onPendingProjectHandled, latestCaptureImage, onDirtyChange }: { initialProfileId: string; pendingImport: PendingImport | null; onPendingImportHandled: (id: string) => void; pendingProject: BlueprintProjectRecord | null; onPendingProjectHandled: (id: string) => void; latestCaptureImage: string | null; onDirtyChange?: (dirty: boolean) => void }) {
  const [initialRecovery] = useState(() => loadBlueprintRecovery());
  const [history, setHistory] = useState<BlueprintWorkspaceHistory>(() => initialRecovery?.payload.history ?? createWorkspaceHistory(createBlankBlueprint(), initialProfileId));
  const canvasRef = useRef<SVGSVGElement>(null);
  const [tool, setTool] = useState(initialRecovery?.payload.workspace.tool ?? "select");
  const [canvasEngine, setCanvasEngine] = useState<"advanced" | "compatibility">(initialRecovery?.payload.workspace.canvasEngine ?? "advanced");
  const [pixiCamera, setPixiCamera] = useState<BlueprintCamera>(initialRecovery?.payload.workspace.camera ?? { x: 0, y: 0, zoom: 1 });
  const [editorFocused, setEditorFocused] = useState(false);
  const [showBuildMenu, setShowBuildMenu] = useState(false);
  const [referenceLayer, setReferenceLayer] = useState<BlueprintReferenceLayer | undefined>(initialRecovery?.payload.workspace.referenceLayer);
  const [saveDialog, setSaveDialog] = useState<{ saveAs: boolean; name: string } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragPreview, setDragPreview] = useState<{ ids: number[]; dx: number; dy: number } | null>(null);
  const entityDrag = useRef<null | { pointerId: number; ids: number[]; start: Point }>(null);
  const marqueeDrag = useRef<null | { pointerId: number; start: Point; base: number[]; shift: boolean }>(null);
  const placementDrag = useRef<null | { pointerId: number; last: Point; count: number; visited: Set<string> }>(null);
  const [marquee, setMarquee] = useState<null | { start: Point; current: Point }>(null);
  const [status, setStatus] = useState({ message: "Recovery active. Paste a Factorio blueprint anywhere to import it.", tone: "info" as "info" | "success" | "error" | "pending", revision: 0 });
  const [busy, setBusy] = useState<"import" | "generate" | "export" | "icons" | null>(null);
  const [importDraft, setImportDraft] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [showGenerate, setShowGenerate] = useState(false);
  const [familyId, setFamilyId] = useState<BlueprintLayoutFamilyId>(() => (localStorage.getItem(draftKey) as BlueprintLayoutFamilyId | null) ?? "smelting-column");
  const [targetRate, setTargetRate] = useState(450);
  const [project, setProject] = useState<BlueprintProjectRecord | undefined>();
  const [projects, setProjects] = useState<BlueprintProjectRecord[]>(() => listBlueprintProjects());
  const [documentSource, setDocumentSource] = useState<BlueprintProjectSource>(initialRecovery ? "recovered" : "created");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryTag, setLibraryTag] = useState("all");
  const [favoriteProjectsOnly, setFavoriteProjectsOnly] = useState(false);
  const [validationExpanded, setValidationExpanded] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState("");
  const [paletteCategory, setPaletteCategory] = useState<BlueprintEntityCategory | "all">("all");
  const [entityClipboard, setEntityClipboard] = useState<BlueprintEntity[]>([]);
  const [factorioDataPath, setFactorioDataPath] = useState(() => localStorage.getItem(iconPathKey) ?? "");
  const [iconMap, setIconMap] = useState<Record<string, string>>({});
  const [worldSprites, setWorldSprites] = useState<Record<string, FactorioWorldSprite>>({});
  const [iconStatus, setIconStatus] = useState("Using labelled fallbacks until local Factorio artwork is found.");
  const processedImport = useRef("");
  const [liveIntent] = useState<null | { goal?: string; selectedEntity?: string | null; surface?: string | null; createdAt?: string }>(() => {
    try { return JSON.parse(localStorage.getItem("factorio-ai-companion.blueprint-intent.v1") ?? "null"); } catch { return null; }
  });
  const snapshot = history.present;
  const editable = Boolean(snapshot.document.blueprint);
  const entities = snapshot.document.blueprint?.entities ?? [];
  const selected = entities.filter((entity) => snapshot.selection.includes(entity.entity_number));
  const visiblePalette = useMemo(() => filterEntityCatalogue(paletteQuery, paletteCategory), [paletteQuery, paletteCategory]);
  const libraryTags = useMemo(() => [...new Set(projects.flatMap((record) => record.tags))].sort(), [projects]);
  const visibleProjects = useMemo(() => {
    const query = libraryQuery.trim().toLowerCase();
    return projects.filter((record) => (!favoriteProjectsOnly || record.favorite)
      && (libraryTag === "all" || record.tags.includes(libraryTag))
      && (!query || `${record.name} ${record.tags.join(" ")} ${record.source}`.toLowerCase().includes(query)))
      .sort((left, right) => Number(right.favorite) - Number(left.favorite) || right.updatedAt.localeCompare(left.updatedAt));
  }, [projects, libraryQuery, libraryTag, favoriteProjectsOnly]);
  const activeCatalogueEntry = entityCatalogueByName[tool];

  const reportState = useMemo(() => {
    try { return { report: analyzeWorkspace(snapshot), error: "" }; }
    catch (reason) { return { report: null, error: reason instanceof Error ? reason.message : String(reason) }; }
  }, [snapshot]);
  const blocking = reportState.report?.diagnostics.filter((entry) => entry.severity === "error") ?? [];
  const production = reportState.report?.sections[0]?.productionSummary;
  const productionShortfalls = production?.flows.filter((entry) => entry.status === "shortfall") ?? [];
  const exportReady = Boolean(reportState.report?.roundTrip.semanticallyEquivalent && !blocking.length);
  const dirty = project ? encodeBlueprint(project.document) !== encodeBlueprint(snapshot.document) || JSON.stringify(project.referenceLayer) !== JSON.stringify(referenceLayer) : history.past.length > 0 || entities.length > 0 || Boolean(referenceLayer);
  const viewWidth = 48 / zoom;
  const viewHeight = 32 / zoom;
  const viewBox = `${pan.x - viewWidth / 2} ${pan.y - viewHeight / 2} ${viewWidth} ${viewHeight}`;

  const announce = (message: string, tone: typeof status.tone = "success") => setStatus((current) => ({ message, tone, revision: current.revision + 1 }));
  const checkpointRecovery = () => createBlueprintRecoveryCheckpoint(history, { camera: pixiCamera, canvasEngine, tool, referenceLayer });

  useEffect(() => {
    if (blocking.length > 0 || reportState.error) setValidationExpanded(true);
  }, [blocking.length, reportState.error]);
  useEffect(() => {
    const timer = window.setTimeout(() => saveBlueprintRecovery(history, { camera: pixiCamera, canvasEngine, tool, referenceLayer }), 500);
    return () => window.clearTimeout(timer);
  }, [history, pixiCamera, canvasEngine, tool, referenceLayer]);
  useEffect(() => {
    const timer = window.setInterval(() => createBlueprintRecoveryCheckpoint(history, { camera: pixiCamera, canvasEngine, tool, referenceLayer }), 5 * 60_000);
    return () => window.clearInterval(timer);
  }, [history, pixiCamera, canvasEngine, tool, referenceLayer]);
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty, onDirtyChange]);
  useEffect(() => {
    const warnBeforeClose = (event: BeforeUnloadEvent) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeClose);
    return () => window.removeEventListener("beforeunload", warnBeforeClose);
  }, [dirty]);
  useEffect(() => { void refreshIcons(true); }, []);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const zoomCanvas = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      setZoom((value) => Math.max(.5, Math.min(3, value * (event.deltaY > 0 ? .9 : 1.1))));
    };
    canvas.addEventListener("wheel", zoomCanvas, { passive: false });
    return () => canvas.removeEventListener("wheel", zoomCanvas);
  }, []);
  useEffect(() => {
    if (!pendingImport || processedImport.current === pendingImport.id) return;
    processedImport.current = pendingImport.id;
    setImportDraft(pendingImport.text);
    setShowImport(true);
    importBlueprintText(pendingImport.text, "Pasted blueprint");
    onPendingImportHandled(pendingImport.id);
  }, [pendingImport]);
  useEffect(() => {
    if (!pendingProject) return;
    openProject(pendingProject);
    onPendingProjectHandled(pendingProject.id);
  }, [pendingProject]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && showBuildMenu) { event.preventDefault(); closeBuildMenu(); announce("Build menu closed.", "info"); return; }
      if (inputElement(event.target)) return;
      const lower = event.key.toLowerCase();
      if (canvasEngine === "advanced" && !editorFocused) return;
      if (lower === "e" && !event.ctrlKey && editable) { event.preventDefault(); setShowBuildMenu((value) => !value); announce("Factorio-style build menu toggled.", "info"); return; }
      if (event.ctrlKey && lower === "n") { event.preventDefault(); checkpointRecovery(); setHistory(createWorkspaceHistory(createBlankBlueprint(), snapshot.profileId)); setProject(undefined); setReferenceLayer(undefined); setDocumentSource("created"); announce("Started a blank blueprint; the prior document remains in recovery checkpoints."); return; }
      if (event.ctrlKey && lower === "s") { event.preventDefault(); saveProject(); return; }
      if (event.ctrlKey && lower === "z") { event.preventDefault(); setHistory(event.shiftKey ? redoWorkspace : undoWorkspace); announce(event.shiftKey ? "Redo applied." : "Undo applied."); return; }
      if (event.ctrlKey && lower === "y") { event.preventDefault(); setHistory(redoWorkspace); announce("Redo applied."); return; }
      if (event.ctrlKey && event.shiftKey && lower === "c") { event.preventDefault(); void exportBlueprint(); return; }
      if (event.ctrlKey && lower === "c" && snapshot.selection.length) { event.preventDefault(); const copied = copyWorkspaceEntities(snapshot, snapshot.selection); setEntityClipboard(copied); announce(`Copied ${copied.length} selected ${copied.length === 1 ? "entity" : "entities"}.`); return; }
      if (event.ctrlKey && lower === "c" && !snapshot.selection.length) { event.preventDefault(); void exportBlueprint(); return; }
      if (event.ctrlKey && lower === "v" && entityClipboard.length) { event.preventDefault(); edit((current) => pasteWorkspaceEntities(current, entityClipboard), `Pasted ${entityClipboard.length} ${entityClipboard.length === 1 ? "entity" : "entities"}.`); return; }
      if ((event.key === "Delete" || event.key === "Backspace") && snapshot.selection.length) { event.preventDefault(); edit((current) => deleteWorkspaceEntities(current, snapshot.selection), "Selection deleted; known references were cleaned."); return; }
      if (lower === "r" && snapshot.selection.length) { event.preventDefault(); edit((current) => rotateWorkspaceEntities(current, snapshot.selection), "Selection rotated clockwise."); return; }
      if (lower === "f" && snapshot.selection.length) { event.preventDefault(); edit((current) => flipWorkspaceEntities(current, snapshot.selection, "horizontal"), "Selection flipped horizontally."); return; }
      if (lower === "g" && snapshot.selection.length) { event.preventDefault(); edit((current) => flipWorkspaceEntities(current, snapshot.selection, "vertical"), "Selection flipped vertically."); return; }
      if (event.key.startsWith("Arrow") && snapshot.selection.length) {
        event.preventDefault();
        const distance = event.shiftKey ? 5 : 1;
        const delta = event.key === "ArrowLeft" ? [-distance, 0] : event.key === "ArrowRight" ? [distance, 0] : event.key === "ArrowUp" ? [0, -distance] : [0, distance];
        edit((current) => moveWorkspaceEntities(current, snapshot.selection, delta[0]!, delta[1]!), `Selection nudged ${distance} tile${distance === 1 ? "" : "s"}.`);
        return;
      }
      if (event.key === "Escape") {
        if (tool !== "select") { setTool("select"); announce("Placement cancelled; select tool active.", "info"); return; }
        setEditorFocused(false);
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        announce("Editor shortcuts released. Click the canvas to reactivate them.", "info");
        return;
      }
      const shortcut = lower === "v" ? "select" : vanillaEntityCatalogue.find((item) => item.shortcut?.toLowerCase() === lower)?.name;
      if (shortcut && editable) { event.preventDefault(); setTool(shortcut); announce(`${shortcut === "select" ? "Select" : title(shortcut)} tool active.`, "info"); }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [snapshot, entityClipboard, editable, editorFocused, canvasEngine, showBuildMenu, tool, project, documentSource]);

  function edit(operation: Parameters<typeof applyWorkspaceEdit>[1], message: string) {
    try { setHistory((current) => applyWorkspaceEdit(current, operation)); announce(message); }
    catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function importBlueprintText(text: string, source = "Import") {
    setBusy("import");
    announce(`${source} detected. Decoding locally…`, "pending");
    try {
      const decoded = decodeBlueprint(text);
      checkpointRecovery();
      setHistory((current) => replaceWorkspaceDocument(current, decoded.document));
      setProject(undefined);
      setReferenceLayer(undefined);
      setDocumentSource("imported");
      setShowImport(false);
      setTool("select");
      announce(`${source} opened as ${decoded.kind.replaceAll("_", " ")}. ${decoded.document.blueprint?.entities?.length ?? 0} editable entities found.`);
    } catch (reason) {
      setShowImport(true);
      announce(`Import rejected: ${reason instanceof Error ? reason.message : String(reason)} The pasted text remains available for correction.`, "error");
    } finally { setBusy(null); }
  }

  function generate() {
    setBusy("generate");
    announce("Generating and validating the selected layout…", "pending");
    try {
      const request = defaultBlueprintGenerationRequest(snapshot.profileId);
      const family = blueprintLayoutFamilies.find((entry) => entry.id === familyId);
      const targetItemId = family?.targetItemIds[0];
      if (!targetItemId) throw new Error("That layout family is not yet verified for generation.");
      const result = generateBlueprint({ ...request, familyId, targetItemId, targetRatePerMinute: targetRate });
      checkpointRecovery();
      setHistory((current) => replaceWorkspaceDocument(current, result.document));
      localStorage.setItem(draftKey, familyId);
      setProject(undefined);
      setReferenceLayer(undefined);
      setDocumentSource("generated");
      setShowGenerate(false);
      announce(`${result.label} generated. ${result.validation.checks.filter((check) => check.passed).length}/${result.validation.checks.length} generation checks passed.`);
    } catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
    finally { setBusy(null); }
  }

  function screenPoint(svg: SVGSVGElement, clientX: number, clientY: number): Point {
    const screenTransform = svg.getScreenCTM();
    if (!screenTransform) throw new Error("The blueprint canvas is not ready for pointer input.");
    const point = new DOMPoint(clientX, clientY).matrixTransform(screenTransform.inverse());
    return { x: point.x, y: point.y };
  }

  function canvasPointerDown(event: React.PointerEvent<SVGSVGElement>) {
    if (event.button !== 0) return;
    const point = screenPoint(event.currentTarget, event.clientX, event.clientY);
    if (tool !== "select") {
      const position = snapEntityPosition(tool, point.x, point.y);
      edit((current) => addWorkspaceEntity(current, { name: tool, ...position }), `${title(tool)} placed at ${position.x}, ${position.y}.`);
      placementDrag.current = { pointerId: event.pointerId, last: position, count: 1, visited: new Set([`${position.x}:${position.y}`]) };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    event.preventDefault();
    marqueeDrag.current = { pointerId: event.pointerId, start: point, base: snapshot.selection, shift: event.shiftKey };
    setMarquee({ start: point, current: point });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function canvasPointerMove(event: React.PointerEvent<SVGSVGElement>) {
    const placement = placementDrag.current;
    if (placement && placement.pointerId === event.pointerId && tool !== "select") {
      const point = screenPoint(event.currentTarget, event.clientX, event.clientY);
      const position = snapEntityPosition(tool, point.x, point.y);
      const positions = gridLine(placement.last, position).filter((candidate) => !placement.visited.has(`${candidate.x}:${candidate.y}`));
      if (positions.length) {
        const visited = new Set(placement.visited);
        positions.forEach((candidate) => visited.add(`${candidate.x}:${candidate.y}`));
        const count = placement.count + positions.length;
        placementDrag.current = { ...placement, last: position, count, visited };
        edit((current) => positions.reduce((next, candidate) => addWorkspaceEntity(next, { name: tool, ...candidate }), current), `${title(tool)} drag-building · ${count} placed.`);
      }
      return;
    }
    if (!marqueeDrag.current || marqueeDrag.current.pointerId !== event.pointerId) return;
    setMarquee({ start: marqueeDrag.current.start, current: screenPoint(event.currentTarget, event.clientX, event.clientY) });
  }

  function canvasPointerUp(event: React.PointerEvent<SVGSVGElement>) {
    const placement = placementDrag.current;
    if (placement && placement.pointerId === event.pointerId) {
      placementDrag.current = null;
      announce(placement.count === 1 ? `${title(tool)} placed.` : `${placement.count} ${title(tool)} entities placed along the drag.`);
      return;
    }
    const current = marqueeDrag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const end = screenPoint(event.currentTarget, event.clientX, event.clientY);
    marqueeDrag.current = null;
    setMarquee(null);
    const moved = Math.abs(end.x - current.start.x) > .15 || Math.abs(end.y - current.start.y) > .15;
    const boxed = moved ? entityNumbersInBounds(snapshot, { minX: current.start.x, minY: current.start.y, maxX: end.x, maxY: end.y }) : [];
    const next = current.shift ? boxed.reduce((selection, id) => selection.includes(id) ? selection.filter((value) => value !== id) : [...selection, id], current.base) : boxed;
    setHistory((history) => selectWorkspaceEntities(history, next));
    announce(moved ? `${next.length} ${next.length === 1 ? "entity" : "entities"} selected with the box tool.` : current.shift ? "Selection unchanged." : "Selection cleared.", "info");
  }

  function beginEntityDrag(event: React.PointerEvent<SVGGElement>, entity: BlueprintEntity) {
    if (tool !== "select") return;
    event.stopPropagation();
    const nextSelection = event.shiftKey
      ? snapshot.selection.includes(entity.entity_number) ? snapshot.selection.filter((id) => id !== entity.entity_number) : [...snapshot.selection, entity.entity_number]
      : snapshot.selection.includes(entity.entity_number) ? snapshot.selection : [entity.entity_number];
    setHistory((current) => selectWorkspaceEntities(current, nextSelection));
    if (!nextSelection.includes(entity.entity_number)) { announce(`${title(entity.name)} removed from selection.`, "info"); return; }
    const svg = event.currentTarget.ownerSVGElement;
    if (!svg) return;
    entityDrag.current = { pointerId: event.pointerId, ids: nextSelection, start: screenPoint(svg, event.clientX, event.clientY) };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragPreview({ ids: nextSelection, dx: 0, dy: 0 });
  }

  function continueEntityDrag(event: React.PointerEvent<SVGGElement>) {
    const current = entityDrag.current;
    const svg = event.currentTarget.ownerSVGElement;
    if (!current || current.pointerId !== event.pointerId || !svg) return;
    const point = screenPoint(svg, event.clientX, event.clientY);
    setDragPreview({ ids: current.ids, dx: snapMove(point.x - current.start.x), dy: snapMove(point.y - current.start.y) });
  }

  function endEntityDrag(event: React.PointerEvent<SVGGElement>) {
    const current = entityDrag.current;
    const svg = event.currentTarget.ownerSVGElement;
    if (!current || current.pointerId !== event.pointerId || !svg) return;
    const point = screenPoint(svg, event.clientX, event.clientY);
    const dx = snapMove(point.x - current.start.x);
    const dy = snapMove(point.y - current.start.y);
    entityDrag.current = null;
    setDragPreview(null);
    if (dx || dy) edit((snapshot) => moveWorkspaceEntities(snapshot, current.ids, dx, dy), `${current.ids.length} selected ${current.ids.length === 1 ? "entity" : "entities"} moved ${dx}, ${dy} tiles.`);
    else announce(`${current.ids.length} ${current.ids.length === 1 ? "entity" : "entities"} selected. Drag any selected entity to move the group.`, "info");
  }

  function saveProject(saveAs = false) {
    const existing = saveAs ? undefined : project;
    const root = snapshot.document.blueprint ?? snapshot.document.blueprint_book ?? snapshot.document.deconstruction_planner ?? snapshot.document.upgrade_planner;
    const fallback = typeof root?.label === "string" && root.label.trim() ? root.label.trim() : "Untitled blueprint";
    if (!existing) {
      setSaveDialog({ saveAs, name: saveAs && project ? `${project.name} copy` : fallback });
      return;
    }
    persistProject(existing.name, existing);
  }

  function persistProject(requestedName: string, existing: BlueprintProjectRecord | undefined) {
    if (!requestedName.trim()) { announce("A saved blueprint needs a name.", "error"); return; }
    try {
      const record = saveBlueprintProject(snapshot, existing, { name: requestedName, tags: existing?.tags ?? project?.tags, source: existing?.source ?? project?.source ?? documentSource, referenceLayer });
      setProject(record);
      setDocumentSource(record.source);
      setProjects(listBlueprintProjects());
      setSaveDialog(null);
      announce(`Saved "${record.name}" locally${record.revisions.length ? ` with ${record.revisions.length} recoverable revision${record.revisions.length === 1 ? "" : "s"}` : ""}.`);
    }
    catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function renameProject(record: BlueprintProjectRecord) {
    const name = window.prompt("Rename this saved blueprint:", record.name);
    if (name === null) return;
    if (!name.trim()) { announce("A saved blueprint needs a name.", "error"); return; }
    try {
      const updated = updateBlueprintProjectMetadata(record.id, { name });
      setProjects(listBlueprintProjects());
      if (project?.id === updated.id) setProject(updated);
      announce(`Renamed saved blueprint to "${updated.name}".`);
    } catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function editProjectTags(record: BlueprintProjectRecord) {
    const value = window.prompt("Tags separated by commas (up to 12):", record.tags.join(", "));
    if (value === null) return;
    try {
      const updated = updateBlueprintProjectMetadata(record.id, { tags: value.split(",") });
      setProjects(listBlueprintProjects());
      if (project?.id === updated.id) setProject(updated);
      announce(`Updated tags for "${updated.name}".`);
    } catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function toggleProjectFavorite(record: BlueprintProjectRecord) {
    try {
      const updated = updateBlueprintProjectMetadata(record.id, { favorite: !record.favorite });
      setProjects(listBlueprintProjects());
      if (project?.id === updated.id) setProject(updated);
      announce(`${updated.favorite ? "Favorited" : "Unfavorited"} "${updated.name}".`);
    } catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function duplicateSavedProject(record: BlueprintProjectRecord) {
    try { const copy = duplicateBlueprintProject(record.id); setProjects(listBlueprintProjects()); announce(`Created "${copy.name}" as an independent saved blueprint.`); }
    catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function restoreProjectRevision(record: BlueprintProjectRecord, revisionId: string) {
    if (!window.confirm(`Restore this prior revision of "${record.name}"? The current version will remain in its revision history.`)) return;
    try { const restored = restoreBlueprintProjectRevision(record.id, revisionId); setProjects(listBlueprintProjects()); openProject(restored); announce(`Restored a prior revision of "${restored.name}"; the replaced version remains recoverable.`); }
    catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function deleteSavedProject(record: BlueprintProjectRecord) {
    if (!window.confirm(`Delete the saved blueprint "${record.name}" and its ${record.revisions.length} revision${record.revisions.length === 1 ? "" : "s"}? The active recovery draft is not deleted.`)) return;
    deleteBlueprintProject(record.id);
    setProjects(listBlueprintProjects());
    if (project?.id === record.id) setProject(undefined);
    announce(`Deleted saved blueprint "${record.name}". The active recovery draft remains available.`, "info");
  }

  async function exportBlueprint() {
    if (!exportReady) { announce("Export is blocked until validation has no blocking diagnostics and round-trip preservation passes.", "error"); return; }
    setBusy("export");
    announce("Preparing the validated Factorio exchange string…", "pending");
    try { await copyText(encodeBlueprint(snapshot.document)); announce("Validated blueprint copied. Paste it into Factorio with its Import string command."); }
    catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
    finally { setBusy(null); }
  }

  async function refreshIcons(automatic = false) {
    setBusy("icons");
    if (!automatic) announce("Looking for artwork in your local Factorio installation…", "pending");
    try {
      const bundle = await loadLocalFactorioIcons(vanillaEntityCatalogue, factorioDataPath);
      const worldBundle = await loadLocalFactorioWorldSprites(vanillaEntityCatalogue.map((entity) => entity.name), bundle.dataPath);
      setIconMap(Object.fromEntries(bundle.icons.map((icon) => [icon.name, icon.dataUrl])));
      setWorldSprites(worldBundle.sprites);
      setFactorioDataPath(bundle.dataPath);
      localStorage.setItem(iconPathKey, bundle.dataPath);
      const worldMissing = vanillaEntityCatalogue.length - Object.keys(worldBundle.sprites).length;
      const message = `${bundle.icons.length} inventory icons and ${Object.keys(worldBundle.sprites).length} world sprites loaded${bundle.missing.length || worldMissing ? `; ${Math.max(bundle.missing.length, worldMissing)} use labelled canvas fallbacks` : ""}.`;
      setIconStatus(`${message} Source: ${bundle.dataPath}`);
      if (!automatic) announce(message);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason);
      setIconStatus(message);
      if (!automatic) announce(message, "error");
    } finally { setBusy(null); }
  }

  function openProject(record: BlueprintProjectRecord) {
    checkpointRecovery();
    setHistory((current) => replaceWorkspaceDocument(current, record.document, record.profileId));
    setProject(record);
    setReferenceLayer(record.referenceLayer);
    setDocumentSource(record.source);
    announce(`Opened “${record.name}”.`);
  }

  async function importReference(file: File) {
    try {
      const imageDataUrl = await prepareReferenceImage(file);
      setReferenceLayer({ name: file.name, imageDataUrl, opacity: 0.45, x: 0, y: 0, widthTiles: 40, rotation: 0, visible: true, locked: true });
      announce(`Reference image "${file.name}" added beneath the blueprint. It will not be included in Factorio export.`);
    } catch (reason) { announce(reason instanceof Error ? reason.message : String(reason), "error"); }
  }

  function useLatestCapture() {
    if (!latestCaptureImage) return;
    setReferenceLayer({ name: "Latest Factorio capture", imageDataUrl: latestCaptureImage, opacity: 0.45, x: 0, y: 0, widthTiles: 40, rotation: 0, visible: true, locked: true });
    announce("Latest retained Factorio capture added beneath the blueprint. It will not be exported.");
  }

  function placeOnAdvancedCanvas(placements: EditorPlacement[]) {
    if (!placements.length || tool === "select") return;
    edit(
      (current) => placements.reduce((next, placement) => addWorkspaceEntity(next, {
        name: tool,
        x: placement.x,
        y: placement.y,
        direction: placement.direction
      }), current),
      placements.length === 1
        ? `${title(tool)} placed.`
        : `${placements.length} ${title(tool)} entities placed in one undoable drag.`
    );
  }

  function closeBuildMenu() {
    setShowBuildMenu(false);
    setEditorFocused(true);
    window.requestAnimationFrame(() => document.getElementById("bpw-advanced-blueprint-canvas")?.focus());
  }

  return <div className="bpw-page">
    <header className="page-header bpw-heading"><div><span className="eyebrow">BLUEPRINT STUDIO</span><h1>Build, inspect, and save</h1><p>Edit game-ready blueprints with automatic recovery and a searchable local library.</p></div><span className={`verified-chip ${exportReady ? "" : "warning"}`}><i />{exportReady ? "Export ready" : "Review required"}</span></header>
    <section className="content-card bpw-toolbar" aria-label="Blueprint document actions">
      <div className="bpw-toolbar-group" aria-label="Create or open blueprint">
        <button title="New blueprint (Ctrl+N)" onClick={() => { checkpointRecovery(); setHistory(createWorkspaceHistory(createBlankBlueprint(), snapshot.profileId)); setProject(undefined); setReferenceLayer(undefined); setDocumentSource("created"); announce("Started a blank blueprint; the prior document remains in recovery checkpoints."); }}>New</button>
        <button className={showImport ? "active" : ""} onClick={() => { setShowImport((value) => !value); announce("Import panel toggled.", "info"); }}>Import</button>
        <button className={showGenerate ? "active" : ""} onClick={() => { setShowGenerate((value) => !value); announce("Generator panel toggled.", "info"); }}>Generate</button>
      </div>
      <div className="bpw-toolbar-group bpw-history-actions" aria-label="Edit history">
        <button disabled={!history.past.length} title={!history.past.length ? "No edit is available to undo" : "Undo last edit (Ctrl+Z)"} onClick={() => { setHistory(undoWorkspace); announce("Undo applied."); }}>Undo</button>
        <button disabled={!history.future.length} title={!history.future.length ? "No edit is available to redo" : "Redo last edit (Ctrl+Y)"} onClick={() => { setHistory(redoWorkspace); announce("Redo applied."); }}>Redo</button>
      </div>
      <div className="bpw-toolbar-group bpw-save-actions" aria-label="Save or export blueprint">
        <button title="Save blueprint (Ctrl+S)" onClick={() => saveProject()}>Save</button>
        <button onClick={() => saveProject(true)}>Save as</button>
        <button className="primary" disabled={!exportReady || busy === "export"} title={!exportReady ? "Resolve blocking validation issues before exporting" : "Copy a game-ready blueprint string"} onClick={() => void exportBlueprint()}>{busy === "export" ? "Exporting…" : "Export blueprint"}</button>
      </div>
    </section>
    <p key={status.revision} className={`bpw-status ${status.tone}`} role={status.tone === "error" ? "alert" : "status"} aria-live="polite"><i />{status.message}</p>
    {saveDialog && <div className="bpw-build-menu-layer" onPointerDown={(event) => { if (event.target === event.currentTarget) setSaveDialog(null); }}><form className="content-card bpw-save-dialog" onSubmit={(event) => { event.preventDefault(); persistProject(saveDialog.name, saveDialog.saveAs ? undefined : project); }}><span className="eyebrow">SAVE TO LIBRARY</span><h2>{saveDialog.saveAs ? "Save a blueprint copy" : "Name this blueprint"}</h2><label>Blueprint name<input autoFocus value={saveDialog.name} onChange={(event) => setSaveDialog({ ...saveDialog, name: event.target.value })} /></label><p>The project appears immediately under Library → Blueprints.</p><div><button type="button" onClick={() => setSaveDialog(null)}>Cancel</button><button className="save-button" type="submit">Save blueprint</button></div></form></div>}
    {liveIntent && <section className="content-card bpw-live-intent"><div><span className="eyebrow">LIVE SESSION HANDOFF</span><strong>{liveIntent.goal || "Inspect and improve the captured factory area"}</strong><small>{liveIntent.selectedEntity ? `Selected: ${title(liveIntent.selectedEntity)}` : "No entity selected"}{liveIntent.surface ? ` · ${liveIntent.surface}` : ""}</small></div><span>Reference evidence remains in Factory Vision</span></section>}

    {showImport && <section className="content-card bpw-popover"><div className="card-heading"><div><span className="eyebrow">LOCAL IMPORT</span><h2>Paste a Factorio string</h2></div><span>Auto-opens from any page</span></div><label>Blueprint exchange string or JSON<textarea autoFocus value={importDraft} spellCheck={false} onChange={(event) => setImportDraft(event.target.value)} rows={5} placeholder="Paste a Factorio string beginning with 0…" /></label><div><button className="save-button" disabled={busy === "import" || !importDraft.trim()} onClick={() => importBlueprintText(importDraft)}>{busy === "import" ? "Opening…" : "Open blueprint"}</button><button className="secondary-button" onClick={() => { const fixture = encodeBlueprint(SAMPLE_CIRCUIT_BLUEPRINT); setImportDraft(fixture); announce("Safe fixture loaded. Select Open blueprint to inspect it.", "info"); }}>Load safe fixture</button><button className="secondary-button" onClick={() => { setImportDraft(""); announce("Import field cleared.", "info"); }}>Clear</button></div></section>}
    {showGenerate && <section className="content-card bpw-generate"><label>Verified layout<select value={familyId} onChange={(event) => setFamilyId(event.target.value as BlueprintLayoutFamilyId)}>{blueprintLayoutFamilies.map((family) => <option key={family.id} value={family.id} disabled={family.status !== "verified"}>{family.name}{family.status !== "verified" ? " · planned" : ""}</option>)}</select></label><label>Target per minute<input type="number" min="1" max="1000000000" value={targetRate} onChange={(event) => setTargetRate(Number(event.target.value))} /></label><button className="save-button" disabled={busy === "generate"} onClick={generate}>{busy === "generate" ? "Generating…" : "Generate into workspace"}</button></section>}

    <details className="bpw-shortcuts" aria-label="Editor shortcuts"><summary><span className={editorFocused ? "active" : ""}>{editorFocused ? "Canvas shortcuts active" : "Click canvas for shortcuts"}</span><strong>Controls</strong><small>Build, select, transform, and clipboard keys</small></summary><div className="bpw-shortcut-strip"><span><kbd>E</kbd> Build</span><span><kbd>V</kbd> Select</span><span>Drag empty grid · box select</span><span><kbd>Shift</kbd> add/remove</span><span>Drag selected · move group</span><span><kbd>R</kbd> Rotate</span><span><kbd>F / G</kbd> Flip</span><span><kbd>Del</kbd> Delete</span><span><kbd>Ctrl+C / V</kbd> Copy / paste</span><span><kbd>Arrows</kbd> Nudge</span><span><kbd>Esc</kbd> Cancel / release</span></div></details>

    {showBuildMenu && canvasEngine === "advanced" && <div className="bpw-build-menu-layer" onPointerDown={(event) => { if (event.target === event.currentTarget) closeBuildMenu(); }}>
      <section className="content-card bpw-build-menu" role="dialog" aria-modal="true" aria-label="Factorio-style entity build menu">
        <div className="card-heading"><div><span className="eyebrow">INVENTORY</span><h2>Choose an entity</h2></div><button className="ghost-button" onClick={closeBuildMenu} aria-label="Close build menu">Close <kbd>Esc</kbd></button></div>
        <label className="bpw-search"><span>Find an entity</span><input autoFocus value={paletteQuery} onChange={(event) => setPaletteQuery(event.target.value)} placeholder="Search belts, machines…" /></label>
        <div className="bpw-category-tabs" aria-label="Entity categories"><button className={paletteCategory === "all" ? "active" : ""} onClick={() => setPaletteCategory("all")}>All</button>{entityCategoryOrder.map((category) => <button key={category} className={paletteCategory === category ? "active" : ""} onClick={() => setPaletteCategory(category)}>{categoryLabels[category]}</button>)}</div>
        <div className="bpw-build-grid">{visiblePalette.map((item) => <button key={item.name} disabled={!editable} className={tool === item.name ? "active" : ""} title={`${item.label} · ${item.name}`} onClick={() => { setTool(item.name); closeBuildMenu(); announce(`${item.label} tool active. Click or drag on the canvas to build.`, "info"); }}>{iconMap[item.name] ? <img src={iconMap[item.name]} alt="" /> : <span className="bpw-fallback-icon" style={{ background: colors[item.category] }}>{item.label.slice(0, 2).toUpperCase()}</span>}<span>{item.label}</span>{item.shortcut && <kbd>{item.shortcut}</kbd>}</button>)}</div>
        {!visiblePalette.length && <p className="bpw-empty">No entities match the current filters.</p>}
        <p className="bpw-build-menu-help">Choose an item to build. Press Escape or click outside to close.</p>
      </section>
    </div>}

    <div className="bpw-layout">
      <aside className={`content-card bpw-palette ${!editable ? "disabled" : ""}`}>
        <div className="card-heading"><div><span className="eyebrow">ENTITY PALETTE</span><h2>Build</h2></div><span>{visiblePalette.length}</span></div>
        <button className="bpw-open-inventory" onClick={() => { setShowBuildMenu(true); setEditorFocused(true); }}>Open inventory <kbd>E</kbd></button>
        <label className="bpw-search"><span>Find an entity</span><input value={paletteQuery} onChange={(event) => setPaletteQuery(event.target.value)} placeholder="Search belts, machines…" /></label>
        <div className="bpw-category-tabs"><button className={paletteCategory === "all" ? "active" : ""} onClick={() => setPaletteCategory("all")}>All</button>{entityCategoryOrder.filter((category) => category !== "other").map((category) => <button key={category} className={paletteCategory === category ? "active" : ""} onClick={() => setPaletteCategory(category)}>{categoryLabels[category]}</button>)}</div>
        <div className="bpw-palette-list">
          <button className={`bpw-palette-item ${tool === "select" ? "active" : ""}`} onClick={() => { setTool("select"); announce("Select tool active. Drag an empty part of the grid to box-select.", "info"); }}><span className="bpw-fallback-icon select">⌖</span><span>Select / inspect<small>Box select and group drag</small></span><kbd>V</kbd></button>
          {visiblePalette.map((item) => <button disabled={!editable} title={`${item.label} · ${item.name}`} key={item.name} className={`bpw-palette-item ${tool === item.name ? "active" : ""}`} onClick={() => { setTool(item.name); announce(`${item.label} tool active. Click the grid to place it.`, "info"); }}>{iconMap[item.name] ? <img src={iconMap[item.name]} alt="" /> : <span className="bpw-fallback-icon" style={{ background: colors[item.category] }}>{item.label.slice(0, 2).toUpperCase()}</span>}<span>{item.label}<small>{item.name}</small></span>{item.shortcut && <kbd>{item.shortcut}</kbd>}</button>)}
        </div>
        {activeCatalogueEntry && <div className="bpw-active-tool"><strong>{activeCatalogueEntry.label}</strong><span>{activeCatalogueEntry.width}×{activeCatalogueEntry.height} tiles · {categoryLabels[activeCatalogueEntry.category]}</span><a href={factorioWikiUrl(activeCatalogueEntry)} target="_blank" rel="noreferrer">Wiki reference ↗</a></div>}
        <details className="bpw-icon-source"><summary>Local Factorio artwork</summary><p>{iconStatus}</p><label>Factorio folder<input value={factorioDataPath} onChange={(event) => setFactorioDataPath(event.target.value)} placeholder="C:\Program Files (x86)\Steam\steamapps\common\Factorio" /></label><button disabled={busy === "icons"} onClick={() => void refreshIcons()}>{busy === "icons" ? "Loading…" : "Load local icons"}</button><small>The Wiki catalogue supplies names and organization. Images are read from your installed game and are not shipped with this app.</small></details>
        <div className="bpw-profile"><label>Analysis profile<select value={snapshot.profileId} onChange={(event) => setHistory((current) => ({ ...current, present: { ...current.present, profileId: event.target.value } }))}>{Object.values(profiles).map((profile) => <option value={profile.id} key={profile.id}>{profile.name}</option>)}</select></label></div>
      </aside>

      <section className="content-card bpw-canvas-card">
        <div className="bpw-engine-bar"><span>Canvas engine</span><div className="bpw-engine-switch" role="group" aria-label="Canvas renderer"><button className={canvasEngine === "advanced" ? "active" : ""} onClick={() => { setCanvasEngine("advanced"); setTool("select"); announce("Advanced Pixi canvas active. Compatibility editing remains available during this checkpoint.", "info"); }}>Advanced</button><button className={canvasEngine === "compatibility" ? "active" : ""} onClick={() => { setCanvasEngine("compatibility"); announce("Compatibility editor active.", "info"); }}>Compatibility</button></div></div>
        <details className="bpw-reference-panel"><summary><span>Terrain reference</span><strong>{referenceLayer ? referenceLayer.visible ? "Visible" : "Hidden" : "None"}</strong></summary><div className="bpw-reference-actions"><label className="bpw-file-button">Import screenshot<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importReference(file); event.currentTarget.value = ""; }} /></label><button disabled={!latestCaptureImage} onClick={useLatestCapture}>Use latest Factorio capture</button>{referenceLayer && <button className="danger" onClick={() => setReferenceLayer(undefined)}>Remove</button>}</div>{referenceLayer && <div className="bpw-reference-controls"><label>Opacity<input type="range" min="0.05" max="1" step="0.05" value={referenceLayer.opacity} disabled={referenceLayer.locked} onChange={(event) => setReferenceLayer({ ...referenceLayer, opacity: Number(event.target.value) })} /></label><label>Width (tiles)<input type="number" min="1" max="10000" value={referenceLayer.widthTiles} disabled={referenceLayer.locked} onChange={(event) => setReferenceLayer({ ...referenceLayer, widthTiles: Number(event.target.value) })} /></label><label>X<input type="number" value={referenceLayer.x} disabled={referenceLayer.locked} onChange={(event) => setReferenceLayer({ ...referenceLayer, x: Number(event.target.value) })} /></label><label>Y<input type="number" value={referenceLayer.y} disabled={referenceLayer.locked} onChange={(event) => setReferenceLayer({ ...referenceLayer, y: Number(event.target.value) })} /></label><label>Rotate<input type="number" min="-180" max="180" value={referenceLayer.rotation} disabled={referenceLayer.locked} onChange={(event) => setReferenceLayer({ ...referenceLayer, rotation: Number(event.target.value) })} /></label><button onClick={() => setReferenceLayer({ ...referenceLayer, visible: !referenceLayer.visible })}>{referenceLayer.visible ? "Hide" : "Show"}</button><button onClick={() => setReferenceLayer({ ...referenceLayer, locked: !referenceLayer.locked })}>{referenceLayer.locked ? "Unlock controls" : "Lock controls"}</button></div>}<small>Visual guide only. Reference pixels persist with this project and its recovery draft, but never enter Factorio blueprint export.</small></details>
        {canvasEngine === "advanced" && <Suspense fallback={<div className="bpw-pixi-shell"><span className="bpw-pixi-loading">Loading advanced renderer…</span></div>}><BlueprintPixiCanvas
          entities={entities}
          selection={snapshot.selection}
          worldSprites={worldSprites}
          referenceLayer={referenceLayer}
          camera={pixiCamera}
          tool={tool}
          focused={editorFocused}
          onCameraChange={setPixiCamera}
          onSelectionChange={(next) => setHistory((current) => selectWorkspaceEntities(current, next))}
          onPlace={placeOnAdvancedCanvas}
          onMove={(ids, deltaX, deltaY) => edit((current) => moveWorkspaceEntities(current, ids, deltaX, deltaY), `${ids.length} selected ${ids.length === 1 ? "entity" : "entities"} moved ${deltaX}, ${deltaY} tiles.`)}
          onFocusChange={setEditorFocused}
          onReady={() => announce("Advanced Pixi editor ready. Click the canvas to activate Factorio-style controls.", "info")}
        /></Suspense>}
        <div className={canvasEngine === "compatibility" ? "bpw-compatibility-canvas" : "bpw-compatibility-canvas hidden"}>
        <div className="bpw-canvas-tools"><span>{entities.length} entities · {snapshot.selection.length} selected{entityClipboard.length ? ` · ${entityClipboard.length} copied` : ""}</span><button title="Zoom out" onClick={() => setZoom((value) => Math.max(.5, value / 1.25))}>−</button><b>{Math.round(zoom * 100)}%</b><button title="Zoom in" onClick={() => setZoom((value) => Math.min(3, value * 1.25))}>+</button><button onClick={() => { setPan({ x: 0, y: 0 }); setZoom(1); announce("Canvas centered at 100% zoom.", "info"); }}>Center</button></div>
        <svg ref={canvasRef} className={`bpw-canvas ${tool !== "select" ? "placing" : "selecting"}`} viewBox={viewBox} onPointerDown={canvasPointerDown} onPointerMove={canvasPointerMove} onPointerUp={canvasPointerUp} onPointerCancel={() => { placementDrag.current = null; marqueeDrag.current = null; setMarquee(null); }}>
          <defs><pattern id="bpw-grid-small" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(118,137,151,.2)" strokeWidth=".035" /></pattern><pattern id="bpw-grid-large" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="url(#bpw-grid-small)" /><path d="M 5 0 L 0 0 0 5" fill="none" stroke="rgba(143,164,177,.24)" strokeWidth=".07" /></pattern></defs>
          {referenceLayer?.visible && <image href={referenceLayer.imageDataUrl} x={referenceLayer.x - referenceLayer.widthTiles / 2} y={referenceLayer.y - referenceLayer.widthTiles * .5625 / 2} width={referenceLayer.widthTiles} height={referenceLayer.widthTiles * .5625} opacity={referenceLayer.opacity} transform={`rotate(${referenceLayer.rotation} ${referenceLayer.x} ${referenceLayer.y})`} preserveAspectRatio="xMidYMid meet" pointerEvents="none" />}
          <rect x={pan.x - viewWidth} y={pan.y - viewHeight} width={viewWidth * 2} height={viewHeight * 2} fill="url(#bpw-grid-large)" />
          <line x1={pan.x - viewWidth} x2={pan.x + viewWidth} y1="0" y2="0" stroke="rgba(222,153,94,.3)" strokeWidth=".08" pointerEvents="none" /><line y1={pan.y - viewHeight} y2={pan.y + viewHeight} x1="0" x2="0" stroke="rgba(222,153,94,.3)" strokeWidth=".08" pointerEvents="none" />
          {entities.map((entity) => {
            const catalogue = entityCatalogueByName[entity.name];
            const category = categoryFor(entity.name);
            const active = snapshot.selection.includes(entity.entity_number);
            const width = catalogue?.width ?? (category === "machine" ? 2.5 : category === "belt" ? .9 : .8);
            const height = catalogue?.height ?? width;
            const artwork = worldSprites[entity.name];
            const preview = dragPreview?.ids.includes(entity.entity_number) ? dragPreview : null;
            return <g className={`bpw-entity ${active ? "selected" : ""}`} key={entity.entity_number} transform={`translate(${entity.position.x + (preview?.dx ?? 0)} ${entity.position.y + (preview?.dy ?? 0)}) rotate(${(entity.direction ?? 0) * 22.5})`} onPointerDown={(event) => beginEntityDrag(event, entity)} onPointerMove={continueEntityDrag} onPointerUp={endEntityDrag} onPointerCancel={() => { entityDrag.current = null; setDragPreview(null); }}>
              <rect x={-width / 2} y={-height / 2} width={width} height={height} rx={category === "machine" ? .22 : .1} fill={artwork ? "rgba(20,25,21,.04)" : colors[category]} stroke={active ? "#fff1c9" : artwork ? "rgba(245,246,245,.12)" : "rgba(245,246,245,.55)"} strokeWidth={active ? .16 : .07} />
              {artwork ? <g transform={`rotate(${-(artwork.sourceDirection * 22.5)})`}>{artwork.layers.map((layer, index) => {
                const spriteWidth = layer.width * layer.scale / 32;
                const spriteHeight = layer.height * layer.scale / 32;
                return <image key={index} href={layer.dataUrl} x={layer.shift[0] - spriteWidth / 2} y={layer.shift[1] - spriteHeight / 2} width={spriteWidth} height={spriteHeight} preserveAspectRatio="none" pointerEvents="none" />;
              })}</g> : <text textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(.5, width / 3)} fill="#f1eadf">{title(entity.name).split(" ").map((part) => part[0]).join("").slice(0, 3)}</text>}
              {!artwork && <path d="M -.22 -.22 L .28 0 L -.22 .22 Z" fill="rgba(14,19,17,.82)" stroke="rgba(255,255,255,.35)" strokeWidth=".03" />}
              {zoom > .8 && <text y={height / 2 + .45} textAnchor="middle" transform={`rotate(${-(entity.direction ?? 0) * 22.5})`} fontSize=".34" fill="#d7ded9">{entity.entity_number}</text>}
            </g>;
          })}
          {marquee && <rect className="bpw-marquee" x={Math.min(marquee.start.x, marquee.current.x)} y={Math.min(marquee.start.y, marquee.current.y)} width={Math.abs(marquee.current.x - marquee.start.x)} height={Math.abs(marquee.current.y - marquee.start.y)} pointerEvents="none" />}
        </svg>
        <div className="bpw-pan"><span>Pan</span><button onClick={() => setPan((value) => ({ ...value, y: value.y - 4 }))}>↑</button><button onClick={() => setPan((value) => ({ ...value, x: value.x - 4 }))}>←</button><button onClick={() => setPan((value) => ({ ...value, y: value.y + 4 }))}>↓</button><button onClick={() => setPan((value) => ({ ...value, x: value.x + 4 }))}>→</button></div>
        </div>
      </section>

      <aside className="content-card bpw-inspector">
        <div className="card-heading"><div><span className="eyebrow">INSPECTOR & VALIDATION</span><h2>{selected.length === 1 ? title(selected[0]!.name) : selected.length ? `${selected.length} entities` : "Blueprint"}</h2></div></div>
        {selected.length === 1 ? <EntityInspector entity={selected[0]!} onUpdate={(patch) => edit((current) => updateWorkspaceEntity(current, selected[0]!.entity_number, patch), "Entity properties updated.")} /> : selected.length ? <p className="muted-copy">The selection is ready for group drag and the actions below. Shift-click or Shift-box to add or remove entities.</p> : editable ? <label>Blueprint label<input value={snapshot.document.blueprint?.label ?? ""} onChange={(event) => edit((current) => ({ ...current, document: { ...current.document, blueprint: { ...current.document.blueprint!, label: event.target.value } } }), "Blueprint label updated.")} /></label> : <p className="muted-copy">This {reportState.report?.rootKind.replaceAll("_", " ") ?? "document"} is preserved, analyzed, saved, and exported here. Open an ordinary blueprint to use canvas editing.</p>}
        {selected.length > 0 && <div className="bpw-selection-actions"><button onClick={() => edit((current) => rotateWorkspaceEntities(current, snapshot.selection), "Selection rotated clockwise.")}>Rotate <kbd>R</kbd></button><button onClick={() => edit((current) => flipWorkspaceEntities(current, snapshot.selection, "horizontal"), "Selection flipped horizontally.")}>Flip H <kbd>F</kbd></button><button onClick={() => edit((current) => flipWorkspaceEntities(current, snapshot.selection, "vertical"), "Selection flipped vertically.")}>Flip V <kbd>G</kbd></button><button onClick={() => edit((current) => duplicateWorkspaceEntities(current, snapshot.selection), "Selection duplicated without external wire references.")}>Duplicate</button><button onClick={() => { const copied = copyWorkspaceEntities(snapshot, snapshot.selection); setEntityClipboard(copied); announce(`Copied ${copied.length} entities.`); }}>Copy <kbd>Ctrl+C</kbd></button><button onClick={() => edit((current) => moveWorkspaceEntities(current, snapshot.selection, 1, 0), "Selection moved one tile east.")}>Nudge →</button><button className="danger" onClick={() => edit((current) => deleteWorkspaceEntities(current, snapshot.selection), "Selection deleted; known references were cleaned.")}>Delete <kbd>Del</kbd></button></div>}
        {production && <details className="bpw-insights">
          <summary><span>Production insight</span><strong className={productionShortfalls.length ? "warning" : production.configuredMachineCount ? "pass" : "idle"}>{productionShortfalls.length ? `${productionShortfalls.length} shortfall${productionShortfalls.length === 1 ? "" : "s"}` : production.configuredMachineCount ? "Balanced view" : "No recipes"}</strong></summary>
          <p className="bpw-local-analysis">Calculated locally from configured recipes. No AI request is made.</p>
          {production.configuredMachineCount ? <>
            <div className="bpw-insight-metrics"><article><span>Configured</span><strong>{production.configuredMachineCount}</strong><small>machines</small></article><article><span>Modeled output</span><strong>{formatRate(production.totalOutputPerMinute)}</strong><small>items/min</small></article></div>
            {production.belt && <p className="bpw-belt-basis"><strong>{production.belt.name}</strong> carries {formatRate(production.belt.capacityPerMinute)}/min. {production.belt.source === "most-used-in-blueprint" ? "It is the most-used modeled belt in this blueprint." : "It is a comparison default because no modeled belt is present."}</p>}
            <div className="bpw-flow-list">{production.flows.slice(0, 8).map((flow) => {
              const related = [...new Set([...flow.producerEntityNumbers, ...flow.consumerEntityNumbers])];
              return <button key={flow.itemId} disabled={!related.length} onClick={() => { setHistory((current) => selectWorkspaceEntities(current, related)); announce(`${flow.displayName} flow entities selected.`, "info"); }} title={related.length ? "Select the machines included in this calculation" : undefined}>
                <span><strong>{flow.displayName}</strong><small>{formatRate(flow.producedPerMinute)} made / {formatRate(flow.consumedPerMinute)} needed</small></span>
                <span className={`bpw-flow-status ${flow.status}`}>{title(flow.status)}{flow.fullBelts === null ? "" : ` · ${formatRate(flow.fullBelts)} belts`}</span>
              </button>;
            })}</div>
            {production.flows.length > 8 && <small className="bpw-flow-more">{production.flows.length - 8} lower-volume flows remain available in the full analyzer.</small>}
          </> : <p className="muted-copy">Assign recipes to supported crafting or chemistry machines to calculate supply, demand, and belt context.</p>}
          <small className="bpw-insight-boundary">Capacity only: actual belt routing, inserter throughput, modules, beacons, mining patches, and fluid networks are not simulated.</small>
        </details>}
        <details className="bpw-validation-details" open={validationExpanded} onToggle={(event) => setValidationExpanded(event.currentTarget.open)}><summary><span>Validation</span><strong className={exportReady ? "pass" : "fail"}>{exportReady ? "Passed" : `${blocking.length} blocking`}</strong></summary>
          <div className="bpw-validation"><article className={reportState.report?.roundTrip.semanticallyEquivalent ? "pass" : "fail"}><span>Round trip</span><strong>{reportState.report?.roundTrip.semanticallyEquivalent ? "Passed" : "Blocked"}</strong></article><article className={blocking.length ? "fail" : "pass"}><span>Blocking issues</span><strong>{blocking.length}</strong></article><article><span>Warnings / info</span><strong>{reportState.report?.diagnostics.filter((entry) => entry.severity !== "error").length ?? 0}</strong></article><article><span>Recipes</span><strong>{reportState.report?.sections[0]?.recipes.length ?? 0}</strong></article></div>
          {reportState.error && <div className="inline-error"><strong>Validator unavailable</strong><span>{reportState.error}</span></div>}
          <div className="bpw-diagnostics">{reportState.report?.diagnostics.slice(0, 8).map((entry, index) => <article className={entry.severity} key={`${entry.code}:${index}`}><strong>{entry.code}</strong><p>{entry.message}</p></article>)}{reportState.report && !reportState.report.diagnostics.length && <p>No diagnostics. The blueprint remains bounded by the selected profile's known prototype data.</p>}</div>
        </details>
      </aside>
    </div>

    <section className="content-card bpw-library">
      <div className="card-heading"><div><span className="eyebrow">NAMED BLUEPRINT LIBRARY</span><h2>Saved locally</h2></div><span>{visibleProjects.length}/{projects.length} shown · {projects.length}/100 stored</span></div>
      <div className="bpw-library-controls">
        <label>Search<input value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)} placeholder="Name, tag, or source…" /></label>
        <label>Tag<select value={libraryTag} onChange={(event) => setLibraryTag(event.target.value)}><option value="all">All tags</option>{libraryTags.map((tag) => <option value={tag} key={tag}>{tag}</option>)}</select></label>
        <button className={favoriteProjectsOnly ? "active" : ""} onClick={() => setFavoriteProjectsOnly((value) => !value)} aria-pressed={favoriteProjectsOnly}>★ Favorites</button>
      </div>
      {visibleProjects.length ? <div className="bpw-library-grid">{visibleProjects.map((record) => <article className={`${record.favorite ? "favorite" : ""} ${project?.id === record.id ? "current" : ""}`} key={record.id}>
        <div className="bpw-project-heading"><button className="bpw-project-open" onClick={() => openProject(record)}><strong>{record.name}</strong><small>{new Date(record.updatedAt).toLocaleString()} · {record.document.blueprint?.entities?.length ?? 0} entities</small></button><button className="bpw-favorite" title={record.favorite ? "Remove favorite" : "Add favorite"} aria-label={record.favorite ? `Remove ${record.name} from favorites` : `Add ${record.name} to favorites`} onClick={() => toggleProjectFavorite(record)}>{record.favorite ? "★" : "☆"}</button></div>
        <div className="bpw-project-meta"><span>{title(record.source)}</span><span>{record.revisions.length} revision{record.revisions.length === 1 ? "" : "s"}</span>{project?.id === record.id && <span className="current">Open</span>}</div>
        <div className="bpw-project-tags">{record.tags.length ? record.tags.map((tag) => <button key={tag} onClick={() => { setLibraryTag(tag); setLibraryQuery(""); }}>{tag}</button>) : <span>Untagged</span>}</div>
        <div className="bpw-project-actions"><button onClick={() => renameProject(record)}>Rename</button><button onClick={() => editProjectTags(record)}>Tags</button><button onClick={() => duplicateSavedProject(record)}>Duplicate</button><button className="danger" onClick={() => deleteSavedProject(record)}>Delete</button></div>
        {record.revisions.length > 0 && <details className="bpw-revisions"><summary>Recover a prior revision</summary>{record.revisions.map((revision) => <button key={revision.id} onClick={() => restoreProjectRevision(record, revision.id)}><span>{revision.name}</span><small>{new Date(revision.savedAt).toLocaleString()} · {revision.document.blueprint?.entities?.length ?? 0} entities</small></button>)}</details>}
      </article>)}</div> : <p className="muted-copy">{projects.length ? "No saved blueprints match these filters." : "Use Save or Save as to create the first named local blueprint."}</p>}
    </section>
  </div>;
}

function EntityInspector({ entity, onUpdate }: { entity: BlueprintEntity; onUpdate: (patch: Partial<Pick<BlueprintEntity, "name" | "direction" | "recipe">>) => void }) {
  const [name, setName] = useState(entity.name);
  const [recipe, setRecipe] = useState(entity.recipe ?? "");
  useEffect(() => { setName(entity.name); setRecipe(entity.recipe ?? ""); }, [entity]);
  return <div className="bpw-entity-inspector"><label>Prototype<input value={name} onChange={(event) => setName(event.target.value)} onBlur={() => onUpdate({ name })} /></label><label>Recipe<input value={recipe} placeholder="Not configured" onChange={(event) => setRecipe(event.target.value)} onBlur={() => onUpdate({ recipe })} /></label><label>Direction<select value={entity.direction ?? 0} onChange={(event) => onUpdate({ direction: Number(event.target.value) })}>{Array.from({ length: 16 }, (_, value) => <option value={value} key={value}>{value} · {value * 22.5}°</option>)}</select></label><dl><div><dt>Entity number</dt><dd>{entity.entity_number}</dd></div><div><dt>Position</dt><dd>{entity.position.x}, {entity.position.y}</dd></div></dl></div>;
}
