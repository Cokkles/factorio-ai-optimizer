import type { BlueprintCamera } from "./blueprint-render-model.ts";
import {
  BLUEPRINT_WORKSPACE_SCHEMA_VERSION,
  createWorkspaceHistory,
  normalizeBlueprintReferenceLayer,
  type BlueprintReferenceLayer,
  type BlueprintWorkspaceHistory,
  type BlueprintWorkspaceSnapshot
} from "./blueprint-workspace.ts";

export const BLUEPRINT_RECOVERY_SCHEMA_VERSION = 2;
export const MAX_RECOVERY_HISTORY = 20;

export interface BlueprintRecoveryWorkspaceState {
  camera: BlueprintCamera;
  canvasEngine: "advanced" | "compatibility";
  tool: string;
  referenceLayer?: BlueprintReferenceLayer;
}

export interface BlueprintRecoveryPayload {
  workspaceSchemaVersion: typeof BLUEPRINT_WORKSPACE_SCHEMA_VERSION;
  savedAt: string;
  history: BlueprintWorkspaceHistory;
  workspace: BlueprintRecoveryWorkspaceState;
}

export interface BlueprintRecoveryRecord {
  schemaVersion: typeof BLUEPRINT_RECOVERY_SCHEMA_VERSION;
  checksum: string;
  payload: BlueprintRecoveryPayload;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

function checksum(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function validSnapshot(value: BlueprintWorkspaceSnapshot | undefined): value is BlueprintWorkspaceSnapshot {
  const document = value?.document;
  return Boolean(
    value
      && typeof value.profileId === "string"
      && Array.isArray(value.selection)
      && document
      && (document.blueprint || document.blueprint_book || document.deconstruction_planner || document.upgrade_planner)
  );
}

export function createBlueprintRecoveryRecord(
  history: BlueprintWorkspaceHistory,
  workspace: BlueprintRecoveryWorkspaceState,
  savedAt = new Date().toISOString()
): BlueprintRecoveryRecord {
  const payload: BlueprintRecoveryPayload = {
    workspaceSchemaVersion: BLUEPRINT_WORKSPACE_SCHEMA_VERSION,
    savedAt,
    history: {
      past: clone(history.past.slice(-MAX_RECOVERY_HISTORY)),
      present: clone(history.present),
      future: clone(history.future.slice(0, MAX_RECOVERY_HISTORY))
    },
    workspace: clone(workspace)
  };
  return { schemaVersion: BLUEPRINT_RECOVERY_SCHEMA_VERSION, checksum: checksum(JSON.stringify(payload)), payload };
}

export function parseBlueprintRecoveryRecord(raw: string): BlueprintRecoveryRecord | null {
  try {
    const record = JSON.parse(raw) as Partial<BlueprintRecoveryRecord>;
    if (record.schemaVersion !== BLUEPRINT_RECOVERY_SCHEMA_VERSION || !record.payload || typeof record.checksum !== "string") return null;
    if (record.payload.workspaceSchemaVersion !== BLUEPRINT_WORKSPACE_SCHEMA_VERSION) return null;
    if (checksum(JSON.stringify(record.payload)) !== record.checksum) return null;
    const { history, workspace } = record.payload;
    if (!validSnapshot(history?.present) || !Array.isArray(history.past) || !Array.isArray(history.future)) return null;
    if (!history.past.every(validSnapshot) || !history.future.every(validSnapshot)) return null;
    if (!workspace || !Number.isFinite(workspace.camera?.x) || !Number.isFinite(workspace.camera?.y) || !Number.isFinite(workspace.camera?.zoom)) return null;
    if (workspace.canvasEngine !== "advanced" && workspace.canvasEngine !== "compatibility") return null;
    if (workspace.referenceLayer && !normalizeBlueprintReferenceLayer(workspace.referenceLayer)) return null;
    return record as BlueprintRecoveryRecord;
  } catch { return null; }
}

export function migrateLegacyBlueprintRecovery(raw: string): BlueprintRecoveryRecord | null {
  try {
    const legacy = JSON.parse(raw) as { schemaVersion?: number; savedAt?: string; snapshot?: BlueprintWorkspaceSnapshot };
    if (legacy.schemaVersion !== BLUEPRINT_WORKSPACE_SCHEMA_VERSION || !validSnapshot(legacy.snapshot)) return null;
    return createBlueprintRecoveryRecord(
      createWorkspaceHistory(legacy.snapshot.document, legacy.snapshot.profileId),
      { camera: { x: 0, y: 0, zoom: 1 }, canvasEngine: "compatibility", tool: "select" },
      legacy.savedAt ?? new Date(0).toISOString()
    );
  } catch { return null; }
}
