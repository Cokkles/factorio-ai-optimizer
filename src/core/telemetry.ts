import type { StoredVisionObservation } from "../storage/vision.ts";

export const TELEMETRY_SCHEMA_VERSION = 1;
export const TELEMETRY_PROTOCOL_VERSION = 1;
export const MAX_TELEMETRY_BYTES = 2_000_000;
export const TELEMETRY_CURRENT_MS = 3_500;
export const TELEMETRY_STALE_MS = 15_000;

export type TelemetryFreshness = "current" | "recent" | "stale";
export type EvidenceAgreement = "corroborated" | "conflict" | "unavailable";

export interface TelemetryModIdentity {
  name: string;
  version: string;
  protocolVersion: number;
}

export interface TelemetryModRecord {
  name: string;
  version: string;
}

export interface TelemetryCount {
  name: string;
  count: number;
}

export interface TelemetryModule extends TelemetryCount {
  quality: string;
}

export interface SelectedEntityTelemetry {
  name: string;
  type: string;
  unitNumber: number | null;
  quality: string;
  position: { x: number; y: number };
  direction: number;
  directionName: string;
  tileWidth: number | null;
  tileHeight: number | null;
  status: number | null;
  statusName: string | null;
  recipe: { name: string; quality: string } | null;
  modules: TelemetryModule[];
  energyJoules: number | null;
  electricNetworkId: number | null;
  electricConnected: boolean | null;
  disabledByControlBehavior: boolean | null;
  beltShape: string | null;
  pickupPosition: { x: number; y: number } | null;
  dropPosition: { x: number; y: number } | null;
}

export interface TelemetrySnapshot {
  schemaVersion: 1;
  kind: "factorio-ai-companion-snapshot";
  mod: TelemetryModIdentity;
  capabilities: string[];
  game: {
    version: string;
    tick: number;
    ticksPlayed: number;
    sessionId: string;
  };
  profile: {
    mods: TelemetryModRecord[];
  };
  player: {
    index: number;
    force: string;
    surface: string;
    position: { x: number; y: number };
    zoom: number | null;
  };
  selected: SelectedEntityTelemetry | null;
  force: {
    research: { name: string; progress: number } | null;
    production: {
      topInputs: TelemetryCount[];
      topOutputs: TelemetryCount[];
    };
    trainCount: number | null;
    alertCount: number | null;
  };
  surfaces: Array<{ index: number; name: string }>;
}

export interface ParsedTelemetry {
  snapshot: TelemetrySnapshot;
  profileFingerprint: string;
  warnings: string[];
}

export interface VisionTelemetryComparison {
  agreement: EvidenceAgreement;
  label: string;
  detail: string;
  visionEntities: string[];
}

export class TelemetryImportError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.name = "TelemetryImportError";
    this.code = code;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function wholeNonNegative(value: unknown): value is number {
  return finiteNumber(value) && Number.isInteger(value) && value >= 0;
}

function validPosition(value: unknown): value is { x: number; y: number } {
  return isObject(value) && finiteNumber(value.x) && finiteNumber(value.y);
}

function validNullableNumber(value: unknown): value is number | null {
  return value === null || finiteNumber(value);
}

function validNullableWholeNonNegative(value: unknown): value is number | null {
  return value === null || wholeNonNegative(value);
}

function validNullablePositiveWhole(value: unknown): value is number | null {
  return value === null || (wholeNonNegative(value) && value > 0);
}

function validNullableBoolean(value: unknown): value is boolean | null {
  return value === null || typeof value === "boolean";
}

function validCounts(value: unknown): value is TelemetryCount[] {
  return Array.isArray(value) && value.length <= 32 && value.every((entry) =>
    isObject(entry) && typeof entry.name === "string" && entry.name.length > 0 && finiteNumber(entry.count) && entry.count >= 0
  );
}

function validModules(value: unknown): value is TelemetryModule[] {
  return Array.isArray(value) && value.length <= 64 && value.every((entry) =>
    isObject(entry)
      && typeof entry.name === "string"
      && typeof entry.quality === "string"
      && finiteNumber(entry.count)
      && entry.count >= 0
  );
}

function validSelected(value: unknown): value is SelectedEntityTelemetry | null {
  if (value === null) return true;
  if (!isObject(value)) return false;
  const recipe = value.recipe;
  const validRecipe = recipe === null || (isObject(recipe) && typeof recipe.name === "string" && recipe.name.length > 0 && typeof recipe.quality === "string" && recipe.quality.length > 0);
  const validReach = (value.pickupPosition === null && value.dropPosition === null)
    || (validPosition(value.pickupPosition) && validPosition(value.dropPosition));
  return typeof value.name === "string" && value.name.length > 0
    && typeof value.type === "string" && value.type.length > 0
    && validNullableWholeNonNegative(value.unitNumber)
    && typeof value.quality === "string" && value.quality.length > 0
    && validPosition(value.position)
    && wholeNonNegative(value.direction) && value.direction <= 15
    && typeof value.directionName === "string" && value.directionName.length > 0
    && validNullablePositiveWhole(value.tileWidth)
    && validNullablePositiveWhole(value.tileHeight)
    && validNullableWholeNonNegative(value.status)
    && (value.statusName === null || typeof value.statusName === "string")
    && validRecipe
    && validModules(value.modules)
    && validNullableNumber(value.energyJoules)
    && validNullableNumber(value.electricNetworkId)
    && validNullableBoolean(value.electricConnected)
    && validNullableBoolean(value.disabledByControlBehavior)
    && (value.beltShape === null || typeof value.beltShape === "string")
    && validReach;
}

function hash(value: string): string {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return (result >>> 0).toString(16).padStart(8, "0");
}

function validateSnapshot(value: unknown): value is TelemetrySnapshot {
  if (!isObject(value)) return false;
  const mod = value.mod;
  const game = value.game;
  const profile = value.profile;
  const player = value.player;
  const force = value.force;
  if (!isObject(mod) || !isObject(game) || !isObject(profile) || !isObject(player) || !isObject(force)) return false;
  const production = force.production;
  if (!isObject(production)) return false;
  return value.schemaVersion === TELEMETRY_SCHEMA_VERSION
    && value.kind === "factorio-ai-companion-snapshot"
    && typeof mod.name === "string" && mod.name.length > 0
    && typeof mod.version === "string" && mod.version.length > 0
    && mod.protocolVersion === TELEMETRY_PROTOCOL_VERSION
    && Array.isArray(value.capabilities)
    && value.capabilities.every((capability) => typeof capability === "string")
    && typeof game.version === "string" && game.version.length > 0
    && wholeNonNegative(game.tick)
    && wholeNonNegative(game.ticksPlayed)
    && typeof game.sessionId === "string" && game.sessionId.length > 0
    && Array.isArray(profile.mods)
    && profile.mods.length <= 512
    && profile.mods.every((entry) => isObject(entry) && typeof entry.name === "string" && entry.name.length > 0 && typeof entry.version === "string" && entry.version.length > 0)
    && wholeNonNegative(player.index)
    && typeof player.force === "string"
    && typeof player.surface === "string"
    && validPosition(player.position)
    && (player.zoom === null || (finiteNumber(player.zoom) && player.zoom > 0))
    && validSelected(value.selected)
    && (force.research === null || (isObject(force.research) && typeof force.research.name === "string" && finiteNumber(force.research.progress) && force.research.progress >= 0 && force.research.progress <= 1))
    && validCounts(production.topInputs)
    && validCounts(production.topOutputs)
    && validNullableWholeNonNegative(force.trainCount)
    && validNullableWholeNonNegative(force.alertCount)
    && Array.isArray(value.surfaces)
    && value.surfaces.length <= 256
    && value.surfaces.every((surface) => isObject(surface) && wholeNonNegative(surface.index) && typeof surface.name === "string" && surface.name.length > 0);
}

function normalizeLuaOmissions(value: Record<string, unknown>): void {
  if (!("selected" in value)) value.selected = null;
  if (isObject(value.player) && !("zoom" in value.player)) value.player.zoom = null;
  if (isObject(value.force)) {
    if (!("research" in value.force)) value.force.research = null;
    if (!("trainCount" in value.force)) value.force.trainCount = null;
    if (!("alertCount" in value.force)) value.force.alertCount = null;
    if (isObject(value.force.production)) {
      // Factorio's Lua JSON serializer represents an empty table as `{}`. These
      // fields are always lists in the protocol, so normalize that one ambiguous
      // empty-table representation before schema validation.
      if (isObject(value.force.production.topInputs) && Object.keys(value.force.production.topInputs).length === 0) value.force.production.topInputs = [];
      if (isObject(value.force.production.topOutputs) && Object.keys(value.force.production.topOutputs).length === 0) value.force.production.topOutputs = [];
    }
  }
  if (!isObject(value.selected)) return;
  if (isObject(value.selected.modules) && Object.keys(value.selected.modules).length === 0) value.selected.modules = [];
  for (const field of [
    "unitNumber", "tileWidth", "tileHeight", "status", "statusName", "recipe", "energyJoules",
    "electricNetworkId", "electricConnected", "disabledByControlBehavior", "beltShape", "pickupPosition", "dropPosition"
  ]) if (!(field in value.selected)) value.selected[field] = null;
}

export function parseTelemetrySnapshot(input: string): ParsedTelemetry {
  if (new TextEncoder().encode(input).length > MAX_TELEMETRY_BYTES) {
    throw new TelemetryImportError(`Telemetry snapshot exceeds the ${MAX_TELEMETRY_BYTES.toLocaleString()} byte safety limit.`, "telemetry-too-large");
  }
  let parsed: unknown;
  try { parsed = JSON.parse(input); }
  catch { throw new TelemetryImportError("Telemetry snapshot is not valid JSON.", "invalid-telemetry-json"); }
  if (!isObject(parsed)) throw new TelemetryImportError("Telemetry snapshot must be a JSON object.", "invalid-telemetry-root");
  if (parsed.schemaVersion !== TELEMETRY_SCHEMA_VERSION) {
    throw new TelemetryImportError(`Unsupported telemetry schema version: ${String(parsed.schemaVersion)}. The companion requires version ${TELEMETRY_SCHEMA_VERSION}.`, "unsupported-telemetry-schema");
  }
  if (isObject(parsed.mod) && parsed.mod.protocolVersion !== TELEMETRY_PROTOCOL_VERSION) {
    throw new TelemetryImportError(`Incompatible telemetry protocol: ${String(parsed.mod.protocolVersion)}. The companion requires version ${TELEMETRY_PROTOCOL_VERSION}.`, "unsupported-telemetry-protocol");
  }
  normalizeLuaOmissions(parsed);
  if (!validateSnapshot(parsed)) throw new TelemetryImportError("Telemetry snapshot is incomplete or contains unsupported field values.", "invalid-telemetry-shape");

  const mods = [...parsed.profile.mods].sort((left, right) => left.name.localeCompare(right.name) || left.version.localeCompare(right.version));
  const profileFingerprint = `telemetry-${hash(JSON.stringify({ gameVersion: parsed.game.version, mods }))}`;
  const warnings: string[] = [];
  if (!parsed.capabilities.includes("selected-entity")) warnings.push("The mod did not advertise selected-entity telemetry.");
  if (!parsed.capabilities.includes("production-totals")) warnings.push("Production totals are unavailable in this snapshot.");
  if (parsed.mod.name !== "factorio-ai-companion-telemetry") warnings.push(`Unexpected telemetry producer: ${parsed.mod.name}.`);
  return { snapshot: parsed, profileFingerprint, warnings };
}

export function telemetryFreshness(modifiedAtMs: number, now = Date.now()): TelemetryFreshness {
  const age = Math.max(0, now - modifiedAtMs);
  if (age <= TELEMETRY_CURRENT_MS) return "current";
  if (age <= TELEMETRY_STALE_MS) return "recent";
  return "stale";
}

function normalizeEntityName(value: string): string {
  return value.toLowerCase().replace(/[-_]+/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
}

export function extractSupportedVisionEntities(text: string): string[] {
  const normalized = normalizeEntityName(text);
  const patterns = [
    /\bassembling machine [123]\b/g,
    /\b(?:stone|steel|electric) furnace\b/g,
    /\b(?:electric|burner) mining drill\b/g,
    /\bpumpjack\b/g,
    /\b(?:oil refinery|chemical plant|centrifuge|foundry|electromagnetic plant|cryogenic plant|biochamber|agricultural tower|rocket silo)\b/g,
    /\b(?:(?:turbo|express|fast) )?(?:transport belt|underground belt|splitter)\b/g,
    /\b(?:(?:burner|long handed|fast|bulk|stack) )?inserter\b/g,
    /\b(?:small|medium|big) electric pole\b|\bsubstation\b/g
  ];
  return [...new Set(patterns.flatMap((pattern) => normalized.match(pattern) ?? []))];
}

export function compareVisionWithTelemetry(snapshot: TelemetrySnapshot, vision: StoredVisionObservation | null, now = Date.now()): VisionTelemetryComparison {
  if (!snapshot.selected) return { agreement: "unavailable", label: "No selected entity", detail: "Hover or select a factory entity in Factorio before comparing evidence.", visionEntities: [] };
  if (!vision || !vision.text.trim()) return { agreement: "unavailable", label: "No readable visual identity", detail: "Capture a current tooltip and run OCR before comparing it with telemetry.", visionEntities: [] };
  const capturedAtMs = new Date(vision.capturedAt).getTime();
  if (!Number.isFinite(capturedAtMs) || now - capturedAtMs > TELEMETRY_STALE_MS) return { agreement: "unavailable", label: "Visual evidence is stale", detail: "Recapture the selected entity so the screenshot and telemetry refer to the same moment.", visionEntities: [] };
  const visionEntities = extractSupportedVisionEntities(vision.text);
  if (visionEntities.length === 0) return { agreement: "unavailable", label: "OCR identity is inconclusive", detail: "The retained OCR text contains no supported exact entity name.", visionEntities };
  const selected = normalizeEntityName(snapshot.selected.name);
  if (visionEntities.includes(selected)) {
    return { agreement: "corroborated", label: "Vision and telemetry agree", detail: `${visionEntities[0]} is supported by both the current tooltip OCR and the selected-entity snapshot.`, visionEntities };
  }
  return {
    agreement: "conflict",
    label: "Evidence mismatch",
    detail: `Current OCR names ${visionEntities.join(", ")}, while telemetry names ${selected}. The sources may refer to different entities; reselect and recapture before reasoning from either one.`,
    visionEntities
  };
}
