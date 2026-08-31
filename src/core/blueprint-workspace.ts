import { analyzeBlueprint } from "./blueprint-analyzer.ts";
import { encodeBlueprint } from "./blueprint-codec.ts";
import type { BlueprintAnalysisReport, BlueprintDocument, BlueprintEntity, BlueprintPayload } from "./blueprint-types.ts";

export const BLUEPRINT_WORKSPACE_SCHEMA_VERSION = 1;
export const BLUEPRINT_PROJECT_SCHEMA_VERSION = 3;
export const MAX_WORKSPACE_ENTITIES = 10_000;
export const MAX_BLUEPRINT_PROJECT_REVISIONS = 10;

export interface BlueprintWorkspaceSnapshot {
  document: BlueprintDocument;
  profileId: string;
  selection: number[];
}

export interface BlueprintWorkspaceHistory {
  past: BlueprintWorkspaceSnapshot[];
  present: BlueprintWorkspaceSnapshot;
  future: BlueprintWorkspaceSnapshot[];
}

export interface BlueprintProjectRecord {
  schemaVersion: typeof BLUEPRINT_PROJECT_SCHEMA_VERSION;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  profileId: string;
  document: BlueprintDocument;
  tags: string[];
  favorite: boolean;
  source: BlueprintProjectSource;
  referenceLayer?: BlueprintReferenceLayer;
  revisions: BlueprintProjectRevision[];
}

export interface BlueprintReferenceLayer {
  name: string;
  imageDataUrl: string;
  opacity: number;
  x: number;
  y: number;
  widthTiles: number;
  rotation: number;
  visible: boolean;
  locked: boolean;
}

export type BlueprintProjectSource = "created" | "imported" | "generated" | "recovered";

export interface BlueprintProjectRevision {
  id: string;
  savedAt: string;
  name: string;
  profileId: string;
  document: BlueprintDocument;
}

export interface BlueprintProjectMetadata {
  name?: string;
  tags?: string[];
  favorite?: boolean;
  source?: BlueprintProjectSource;
  referenceLayer?: BlueprintReferenceLayer | null;
}

export interface EntityPlacement {
  name: string;
  x: number;
  y: number;
  direction?: number;
  recipe?: string;
}

export interface WorkspaceBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export class BlueprintWorkspaceError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "BlueprintWorkspaceError";
    this.code = code;
  }
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function payload(document: BlueprintDocument): BlueprintPayload {
  if (!document.blueprint) {
    throw new BlueprintWorkspaceError("Canvas editing currently supports one ordinary blueprint. Books and planners remain losslessly importable and analyzable, but are not mutated.", "unsupported-edit-root");
  }
  return document.blueprint;
}

function validCoordinate(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) <= 1_000_000;
}

function normalizeDirection(value: number | undefined): number {
  const direction = value ?? 0;
  if (!Number.isInteger(direction) || direction < 0 || direction > 15) {
    throw new BlueprintWorkspaceError("Entity direction must be a whole number from 0 through 15.", "invalid-direction");
  }
  return direction;
}

export function createBlankBlueprint(name = "Untitled blueprint"): BlueprintDocument {
  return {
    blueprint: {
      item: "blueprint",
      label: name.trim() || "Untitled blueprint",
      version: 562949954928640,
      entities: []
    }
  };
}

export function createWorkspaceHistory(document: BlueprintDocument, profileId: string): BlueprintWorkspaceHistory {
  return { past: [], present: { document: clone(document), profileId, selection: [] }, future: [] };
}

export function applyWorkspaceEdit(
  history: BlueprintWorkspaceHistory,
  edit: (snapshot: BlueprintWorkspaceSnapshot) => BlueprintWorkspaceSnapshot
): BlueprintWorkspaceHistory {
  const current = clone(history.present);
  const next = edit(current);
  return { past: [...history.past, clone(history.present)].slice(-100), present: clone(next), future: [] };
}

export function replaceWorkspaceDocument(history: BlueprintWorkspaceHistory, document: BlueprintDocument, profileId = history.present.profileId): BlueprintWorkspaceHistory {
  return applyWorkspaceEdit(history, () => ({ document: clone(document), profileId, selection: [] }));
}

export function undoWorkspace(history: BlueprintWorkspaceHistory): BlueprintWorkspaceHistory {
  const previous = history.past.at(-1);
  if (!previous) return history;
  return {
    past: history.past.slice(0, -1),
    present: clone(previous),
    future: [clone(history.present), ...history.future].slice(0, 100)
  };
}

export function redoWorkspace(history: BlueprintWorkspaceHistory): BlueprintWorkspaceHistory {
  const next = history.future[0];
  if (!next) return history;
  return {
    past: [...history.past, clone(history.present)].slice(-100),
    present: clone(next),
    future: history.future.slice(1)
  };
}

export function selectWorkspaceEntities(history: BlueprintWorkspaceHistory, selection: number[]): BlueprintWorkspaceHistory {
  const valid = new Set((payload(history.present.document).entities ?? []).map((entity) => entity.entity_number));
  return {
    ...history,
    present: { ...history.present, selection: [...new Set(selection)].filter((number) => valid.has(number)) }
  };
}

export function entityNumbersInBounds(snapshot: BlueprintWorkspaceSnapshot, bounds: WorkspaceBounds): number[] {
  const minX = Math.min(bounds.minX, bounds.maxX);
  const maxX = Math.max(bounds.minX, bounds.maxX);
  const minY = Math.min(bounds.minY, bounds.maxY);
  const maxY = Math.max(bounds.minY, bounds.maxY);
  if (![minX, minY, maxX, maxY].every(validCoordinate)) throw new BlueprintWorkspaceError("Selection bounds are outside the supported canvas.", "invalid-selection-bounds");
  return (payload(snapshot.document).entities ?? [])
    .filter((entity) => entity.position.x >= minX && entity.position.x <= maxX && entity.position.y >= minY && entity.position.y <= maxY)
    .map((entity) => entity.entity_number);
}

export function addWorkspaceEntity(snapshot: BlueprintWorkspaceSnapshot, placement: EntityPlacement): BlueprintWorkspaceSnapshot {
  if (!placement.name.trim()) throw new BlueprintWorkspaceError("Choose an entity before placing it.", "missing-entity-name");
  if (!validCoordinate(placement.x) || !validCoordinate(placement.y)) throw new BlueprintWorkspaceError("Entity coordinates must be finite and within the supported canvas bounds.", "invalid-position");
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  const entities = blueprint.entities ?? [];
  if (entities.length >= MAX_WORKSPACE_ENTITIES) throw new BlueprintWorkspaceError(`Blueprint Workspace is limited to ${MAX_WORKSPACE_ENTITIES.toLocaleString()} editable entities.`, "entity-limit");
  const entityNumber = Math.max(0, ...entities.map((entity) => entity.entity_number)) + 1;
  const entity: BlueprintEntity = {
    entity_number: entityNumber,
    name: placement.name.trim(),
    position: { x: placement.x, y: placement.y },
    direction: normalizeDirection(placement.direction),
    ...(placement.recipe?.trim() ? { recipe: placement.recipe.trim() } : {})
  };
  blueprint.entities = [...entities, entity];
  return { ...snapshot, document, selection: [entityNumber] };
}

export function moveWorkspaceEntities(snapshot: BlueprintWorkspaceSnapshot, entityNumbers: number[], deltaX: number, deltaY: number): BlueprintWorkspaceSnapshot {
  if (!validCoordinate(deltaX) || !validCoordinate(deltaY)) throw new BlueprintWorkspaceError("Move distance is outside the supported canvas bounds.", "invalid-move");
  const selected = new Set(entityNumbers);
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  blueprint.entities = (blueprint.entities ?? []).map((entity) => selected.has(entity.entity_number)
    ? { ...entity, position: { x: entity.position.x + deltaX, y: entity.position.y + deltaY } }
    : entity);
  if ((blueprint.entities ?? []).some((entity) => !validCoordinate(entity.position.x) || !validCoordinate(entity.position.y))) {
    throw new BlueprintWorkspaceError("That move would place an entity outside the supported canvas bounds.", "invalid-position");
  }
  return { ...snapshot, document, selection: [...selected] };
}

export function rotateWorkspaceEntities(snapshot: BlueprintWorkspaceSnapshot, entityNumbers: number[], steps = 1): BlueprintWorkspaceSnapshot {
  if (!Number.isInteger(steps)) throw new BlueprintWorkspaceError("Rotation steps must be a whole number.", "invalid-rotation");
  const selected = new Set(entityNumbers);
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  blueprint.entities = (blueprint.entities ?? []).map((entity) => selected.has(entity.entity_number)
    ? { ...entity, direction: (((entity.direction ?? 0) + steps * 4) % 16 + 16) % 16 }
    : entity);
  return { ...snapshot, document, selection: [...selected] };
}

export function flipWorkspaceEntities(
  snapshot: BlueprintWorkspaceSnapshot,
  entityNumbers: number[],
  axis: "horizontal" | "vertical"
): BlueprintWorkspaceSnapshot {
  const selected = new Set(entityNumbers);
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  const selectedEntities = (blueprint.entities ?? []).filter((entity) => selected.has(entity.entity_number));
  if (!selectedEntities.length) return { ...snapshot, document, selection: [] };
  const minX = Math.min(...selectedEntities.map((entity) => entity.position.x));
  const maxX = Math.max(...selectedEntities.map((entity) => entity.position.x));
  const minY = Math.min(...selectedEntities.map((entity) => entity.position.y));
  const maxY = Math.max(...selectedEntities.map((entity) => entity.position.y));
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  blueprint.entities = (blueprint.entities ?? []).map((entity) => {
    if (!selected.has(entity.entity_number)) return entity;
    const direction = entity.direction ?? 0;
    return {
      ...entity,
      position: axis === "horizontal"
        ? { x: centerX * 2 - entity.position.x, y: entity.position.y }
        : { x: entity.position.x, y: centerY * 2 - entity.position.y },
      direction: axis === "horizontal"
        ? (16 - direction) % 16
        : (8 - direction + 16) % 16
    };
  });
  return { ...snapshot, document, selection: [...selected] };
}

function referencesDeleted(value: unknown, deleted: Set<number>): unknown {
  if (Array.isArray(value)) return value.map((entry) => referencesDeleted(entry, deleted)).filter((entry) => entry !== undefined);
  if (!value || typeof value !== "object") return value;
  const object = value as Record<string, unknown>;
  if (typeof object.entity_id === "number" && deleted.has(object.entity_id)) return undefined;
  return Object.fromEntries(Object.entries(object).map(([key, entry]) => [key, referencesDeleted(entry, deleted)]).filter(([, entry]) => entry !== undefined));
}

export function deleteWorkspaceEntities(snapshot: BlueprintWorkspaceSnapshot, entityNumbers: number[]): BlueprintWorkspaceSnapshot {
  const deleted = new Set(entityNumbers);
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  blueprint.entities = (blueprint.entities ?? []).filter((entity) => !deleted.has(entity.entity_number)).map((entity) => {
    const cleaned = referencesDeleted(entity, deleted) as BlueprintEntity;
    if (Array.isArray(cleaned.neighbours)) cleaned.neighbours = cleaned.neighbours.filter((number) => typeof number !== "number" || !deleted.has(number));
    return cleaned;
  });
  return { ...snapshot, document, selection: [] };
}

export function updateWorkspaceEntity(snapshot: BlueprintWorkspaceSnapshot, entityNumber: number, patch: Partial<Pick<BlueprintEntity, "name" | "direction" | "recipe">>): BlueprintWorkspaceSnapshot {
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  let found = false;
  blueprint.entities = (blueprint.entities ?? []).map((entity) => {
    if (entity.entity_number !== entityNumber) return entity;
    found = true;
    const name = patch.name === undefined ? entity.name : patch.name.trim();
    if (!name) throw new BlueprintWorkspaceError("Entity name cannot be empty.", "missing-entity-name");
    const direction = patch.direction === undefined ? entity.direction : normalizeDirection(patch.direction);
    const recipe = patch.recipe === undefined ? entity.recipe : patch.recipe.trim() || undefined;
    const next = { ...entity, name, direction };
    if (recipe) next.recipe = recipe;
    else delete next.recipe;
    return next;
  });
  if (!found) throw new BlueprintWorkspaceError(`Entity ${entityNumber} is no longer present.`, "unknown-entity");
  return { ...snapshot, document, selection: [entityNumber] };
}

export function duplicateWorkspaceEntities(snapshot: BlueprintWorkspaceSnapshot, entityNumbers: number[], offset = 1): BlueprintWorkspaceSnapshot {
  const selected = new Set(entityNumbers);
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  const entities = blueprint.entities ?? [];
  const copies = entities.filter((entity) => selected.has(entity.entity_number));
  if (entities.length + copies.length > MAX_WORKSPACE_ENTITIES) throw new BlueprintWorkspaceError("Duplicating this selection would exceed the workspace entity limit.", "entity-limit");
  let nextNumber = Math.max(0, ...entities.map((entity) => entity.entity_number)) + 1;
  const newSelection: number[] = [];
  const duplicates = copies.map((entity) => {
    const copy = clone(entity);
    copy.entity_number = nextNumber++;
    copy.position = { x: entity.position.x + offset, y: entity.position.y + offset };
    delete copy.connections;
    delete copy.wires;
    delete copy.neighbours;
    newSelection.push(copy.entity_number);
    return copy;
  });
  blueprint.entities = [...entities, ...duplicates];
  return { ...snapshot, document, selection: newSelection };
}

export function copyWorkspaceEntities(snapshot: BlueprintWorkspaceSnapshot, entityNumbers: number[]): BlueprintEntity[] {
  const selected = new Set(entityNumbers);
  return clone((payload(snapshot.document).entities ?? []).filter((entity) => selected.has(entity.entity_number)));
}

export function pasteWorkspaceEntities(snapshot: BlueprintWorkspaceSnapshot, copiedEntities: BlueprintEntity[], offset = 1): BlueprintWorkspaceSnapshot {
  if (!copiedEntities.length) throw new BlueprintWorkspaceError("Copy one or more entities before pasting.", "empty-entity-clipboard");
  const document = clone(snapshot.document);
  const blueprint = payload(document);
  const entities = blueprint.entities ?? [];
  if (entities.length + copiedEntities.length > MAX_WORKSPACE_ENTITIES) throw new BlueprintWorkspaceError("Pasting this selection would exceed the workspace entity limit.", "entity-limit");
  let nextNumber = Math.max(0, ...entities.map((entity) => entity.entity_number)) + 1;
  const numberMap = new Map<number, number>();
  for (const entity of copiedEntities) numberMap.set(entity.entity_number, nextNumber++);
  const newSelection: number[] = [];
  const copies = copiedEntities.map((source) => {
    const copy = clone(source);
    copy.entity_number = numberMap.get(source.entity_number)!;
    copy.position = { x: source.position.x + offset, y: source.position.y + offset };
    if (!validCoordinate(copy.position.x) || !validCoordinate(copy.position.y)) throw new BlueprintWorkspaceError("Pasted entities would be outside the supported canvas.", "invalid-position");
    const remapReferences = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(remapReferences);
      if (!value || typeof value !== "object") return value;
      const object = value as Record<string, unknown>;
      return Object.fromEntries(Object.entries(object).flatMap(([key, entry]) => {
        if (key === "entity_id" && typeof entry === "number") {
          const mapped = numberMap.get(entry);
          return mapped === undefined ? [] : [[key, mapped]];
        }
        return [[key, remapReferences(entry)]];
      }));
    };
    if (copy.connections) copy.connections = remapReferences(copy.connections) as BlueprintEntity["connections"];
    if (copy.wires) copy.wires = copy.wires.flatMap((wire) => {
      if (!Array.isArray(wire) || !wire.every((value, index) => index % 2 === 1 || typeof value !== "number" || numberMap.has(value))) return [];
      return [wire.map((value, index) => index % 2 === 0 && typeof value === "number" ? numberMap.get(value)! : value)];
    });
    if (copy.neighbours) copy.neighbours = copy.neighbours.flatMap((number) => typeof number === "number" && numberMap.has(number) ? [numberMap.get(number)!] : []);
    newSelection.push(copy.entity_number);
    return copy;
  });
  blueprint.entities = [...entities, ...copies];
  return { ...snapshot, document, selection: newSelection };
}

export function analyzeWorkspace(snapshot: BlueprintWorkspaceSnapshot): BlueprintAnalysisReport {
  return analyzeBlueprint(encodeBlueprint(snapshot.document), snapshot.profileId);
}

const projectSources = new Set<BlueprintProjectSource>(["created", "imported", "generated", "recovered"]);

export function normalizeBlueprintReferenceLayer(value: unknown): BlueprintReferenceLayer | undefined {
  if (!value || typeof value !== "object") return undefined;
  const layer = value as Partial<BlueprintReferenceLayer>;
  if (typeof layer.imageDataUrl !== "string" || !/^data:image\/(?:png|jpeg|webp);base64,/.test(layer.imageDataUrl) || layer.imageDataUrl.length > 12_000_000) return undefined;
  const finite = (candidate: unknown, fallback: number) => typeof candidate === "number" && Number.isFinite(candidate) ? candidate : fallback;
  return {
    name: typeof layer.name === "string" && layer.name.trim() ? layer.name.trim().slice(0, 128) : "Factory reference",
    imageDataUrl: layer.imageDataUrl,
    opacity: Math.max(0.05, Math.min(1, finite(layer.opacity, 0.45))),
    x: Math.max(-1_000_000, Math.min(1_000_000, finite(layer.x, 0))),
    y: Math.max(-1_000_000, Math.min(1_000_000, finite(layer.y, 0))),
    widthTiles: Math.max(1, Math.min(10_000, finite(layer.widthTiles, 40))),
    rotation: Math.max(-180, Math.min(180, finite(layer.rotation, 0))),
    visible: layer.visible !== false,
    locked: layer.locked !== false
  };
}

export function normalizeBlueprintProjectTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim().toLowerCase().slice(0, 32)).filter(Boolean))].slice(0, 12);
}

export function migrateBlueprintProjectRecord(value: unknown): BlueprintProjectRecord | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.schemaVersion !== 1 && record.schemaVersion !== 2 && record.schemaVersion !== BLUEPRINT_PROJECT_SCHEMA_VERSION) return null;
  if (typeof record.id !== "string" || typeof record.name !== "string" || typeof record.createdAt !== "string" || typeof record.updatedAt !== "string" || typeof record.profileId !== "string" || !record.document || typeof record.document !== "object") return null;
  const revisions = Array.isArray(record.revisions) ? record.revisions.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const revision = entry as Record<string, unknown>;
    if (typeof revision.id !== "string" || typeof revision.savedAt !== "string" || typeof revision.name !== "string" || typeof revision.profileId !== "string" || !revision.document || typeof revision.document !== "object") return [];
    return [{ id: revision.id, savedAt: revision.savedAt, name: revision.name, profileId: revision.profileId, document: clone(revision.document as BlueprintDocument) }];
  }).slice(0, MAX_BLUEPRINT_PROJECT_REVISIONS) : [];
  return {
    schemaVersion: BLUEPRINT_PROJECT_SCHEMA_VERSION,
    id: record.id,
    name: record.name.trim() || "Untitled blueprint",
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    profileId: record.profileId,
    document: clone(record.document as BlueprintDocument),
    tags: normalizeBlueprintProjectTags(Array.isArray(record.tags) ? record.tags.filter((tag): tag is string => typeof tag === "string") : []),
    favorite: record.favorite === true,
    source: projectSources.has(record.source as BlueprintProjectSource) ? record.source as BlueprintProjectSource : "created",
    referenceLayer: normalizeBlueprintReferenceLayer(record.referenceLayer),
    revisions
  };
}

export function createProjectRecord(snapshot: BlueprintWorkspaceSnapshot, existing?: BlueprintProjectRecord, metadata: BlueprintProjectMetadata = {}): BlueprintProjectRecord {
  const now = new Date().toISOString();
  const root = snapshot.document.blueprint ?? snapshot.document.blueprint_book ?? snapshot.document.deconstruction_planner ?? snapshot.document.upgrade_planner;
  const fallbackName = typeof root?.label === "string" && root.label.trim() ? root.label.trim() : snapshot.document.blueprint_book ? "Untitled blueprint book" : snapshot.document.deconstruction_planner ? "Untitled deconstruction planner" : snapshot.document.upgrade_planner ? "Untitled upgrade planner" : "Untitled blueprint";
  const name = metadata.name?.trim() || existing?.name || fallbackName;
  const referenceLayer = metadata.referenceLayer === null ? undefined : normalizeBlueprintReferenceLayer(metadata.referenceLayer ?? existing?.referenceLayer);
  const changed = Boolean(existing && (existing.name !== name || existing.profileId !== snapshot.profileId || JSON.stringify(existing.document) !== JSON.stringify(snapshot.document)));
  const revisions = existing ? [
    ...(changed ? [{ id: crypto.randomUUID(), savedAt: now, name: existing.name, profileId: existing.profileId, document: clone(existing.document) }] : []),
    ...existing.revisions
  ].slice(0, MAX_BLUEPRINT_PROJECT_REVISIONS) : [];
  return {
    schemaVersion: BLUEPRINT_PROJECT_SCHEMA_VERSION,
    id: existing?.id ?? crypto.randomUUID(),
    name,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    profileId: snapshot.profileId,
    document: clone(snapshot.document),
    tags: normalizeBlueprintProjectTags(metadata.tags ?? existing?.tags ?? []),
    favorite: metadata.favorite ?? existing?.favorite ?? false,
    source: metadata.source ?? existing?.source ?? "created",
    referenceLayer,
    revisions
  };
}
