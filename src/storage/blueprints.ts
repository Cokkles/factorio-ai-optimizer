import type { BlueprintProjectRecord, BlueprintWorkspaceHistory, BlueprintWorkspaceSnapshot } from "../core/blueprint-workspace.ts";
import { BLUEPRINT_WORKSPACE_SCHEMA_VERSION, createProjectRecord } from "../core/blueprint-workspace.ts";
import {
  createBlueprintRecoveryRecord,
  migrateLegacyBlueprintRecovery,
  parseBlueprintRecoveryRecord,
  type BlueprintRecoveryRecord,
  type BlueprintRecoveryWorkspaceState
} from "../core/blueprint-recovery.ts";

const projectKey = "factorio-ai-companion.blueprint-projects.v1";
const recoveryKey = "factorio-ai-companion.blueprint-recovery.v1";
const recoveryCurrentKey = "factorio-ai-companion.blueprint-recovery.current.v2";
const recoveryPreviousKey = "factorio-ai-companion.blueprint-recovery.previous.v2";
const recoveryCandidateKey = "factorio-ai-companion.blueprint-recovery.candidate.v2";
const recoveryCheckpointsKey = "factorio-ai-companion.blueprint-recovery.checkpoints.v2";

function readProjects(): BlueprintProjectRecord[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(projectKey) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is BlueprintProjectRecord => Boolean(entry && typeof entry === "object" && (entry as BlueprintProjectRecord).schemaVersion === BLUEPRINT_WORKSPACE_SCHEMA_VERSION));
  } catch { return []; }
}

export function listBlueprintProjects(): BlueprintProjectRecord[] {
  return readProjects().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export function saveBlueprintProject(snapshot: BlueprintWorkspaceSnapshot, existing?: BlueprintProjectRecord): BlueprintProjectRecord {
  const record = createProjectRecord(snapshot, existing);
  const projects = [record, ...readProjects().filter((entry) => entry.id !== record.id)].slice(0, 100);
  localStorage.setItem(projectKey, JSON.stringify(projects));
  return record;
}

export function deleteBlueprintProject(id: string): void {
  localStorage.setItem(projectKey, JSON.stringify(readProjects().filter((entry) => entry.id !== id)));
}

export function saveBlueprintRecovery(history: BlueprintWorkspaceHistory, workspace: BlueprintRecoveryWorkspaceState): void {
  const record = createBlueprintRecoveryRecord(history, workspace);
  const serialized = JSON.stringify(record);
  try {
    localStorage.setItem(recoveryCandidateKey, serialized);
    if (!parseBlueprintRecoveryRecord(localStorage.getItem(recoveryCandidateKey) ?? "")) throw new Error("Recovery candidate verification failed.");
    const current = localStorage.getItem(recoveryCurrentKey);
    if (current && parseBlueprintRecoveryRecord(current)) localStorage.setItem(recoveryPreviousKey, current);
    localStorage.setItem(recoveryCurrentKey, serialized);
    localStorage.removeItem(recoveryCandidateKey);
  } catch {
    localStorage.removeItem(recoveryCandidateKey);
  }
}

export function loadBlueprintRecovery(): BlueprintRecoveryRecord | null {
  const current = parseBlueprintRecoveryRecord(localStorage.getItem(recoveryCurrentKey) ?? "");
  if (current) return current;
  const previous = parseBlueprintRecoveryRecord(localStorage.getItem(recoveryPreviousKey) ?? "");
  if (previous) return previous;
  const legacy = migrateLegacyBlueprintRecovery(localStorage.getItem(recoveryKey) ?? "");
  if (legacy) {
    localStorage.setItem(recoveryCurrentKey, JSON.stringify(legacy));
    return legacy;
  }
  return null;
}

export function createBlueprintRecoveryCheckpoint(history: BlueprintWorkspaceHistory, workspace: BlueprintRecoveryWorkspaceState): void {
  const record = createBlueprintRecoveryRecord(history, workspace);
  try {
    const existing = JSON.parse(localStorage.getItem(recoveryCheckpointsKey) ?? "[]") as unknown;
    const verified = Array.isArray(existing) ? existing.map((entry) => parseBlueprintRecoveryRecord(JSON.stringify(entry))).filter((entry): entry is BlueprintRecoveryRecord => Boolean(entry)) : [];
    localStorage.setItem(recoveryCheckpointsKey, JSON.stringify([record, ...verified].slice(0, 10)));
  } catch {
    localStorage.setItem(recoveryCheckpointsKey, JSON.stringify([record]));
  }
}

export function listBlueprintRecoveryCheckpoints(): BlueprintRecoveryRecord[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(recoveryCheckpointsKey) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.map((entry) => parseBlueprintRecoveryRecord(JSON.stringify(entry))).filter((entry): entry is BlueprintRecoveryRecord => Boolean(entry)) : [];
  } catch { return []; }
}
