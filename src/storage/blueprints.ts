import type { BlueprintProjectMetadata, BlueprintProjectRecord, BlueprintWorkspaceHistory, BlueprintWorkspaceSnapshot } from "../core/blueprint-workspace.ts";
import { BLUEPRINT_PROJECT_SCHEMA_VERSION, createProjectRecord, migrateBlueprintProjectRecord } from "../core/blueprint-workspace.ts";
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
    const projects = parsed.map(migrateBlueprintProjectRecord).filter((entry): entry is BlueprintProjectRecord => Boolean(entry));
    if (projects.length && parsed.some((entry) => (entry as { schemaVersion?: unknown })?.schemaVersion !== BLUEPRINT_PROJECT_SCHEMA_VERSION)) {
      try { localStorage.setItem(projectKey, JSON.stringify(projects)); } catch { /* Keep migrated records readable when storage is temporarily full. */ }
    }
    return projects;
  } catch { return []; }
}

function writeProjects(projects: BlueprintProjectRecord[]): void {
  localStorage.setItem(projectKey, JSON.stringify(projects.slice(0, 100)));
}

export function listBlueprintProjects(): BlueprintProjectRecord[] {
  return readProjects().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export function saveBlueprintProject(snapshot: BlueprintWorkspaceSnapshot, existing?: BlueprintProjectRecord, metadata?: BlueprintProjectMetadata): BlueprintProjectRecord {
  const currentProjects = readProjects();
  if (!existing && currentProjects.length >= 100) throw new Error("The local blueprint library is full. Delete an unneeded saved blueprint before creating another.");
  const record = createProjectRecord(snapshot, existing, metadata);
  const projects = [record, ...currentProjects.filter((entry) => entry.id !== record.id)];
  writeProjects(projects);
  return record;
}

export function duplicateBlueprintProject(id: string): BlueprintProjectRecord {
  const projects = readProjects();
  const source = projects.find((entry) => entry.id === id);
  if (!source) throw new Error("That saved blueprint is no longer available.");
  if (projects.length >= 100) throw new Error("The local blueprint library is full. Delete an unneeded saved blueprint before duplicating another.");
  const now = new Date().toISOString();
  const copy: BlueprintProjectRecord = {
    ...structuredClone(source),
    id: crypto.randomUUID(),
    name: `${source.name} copy`,
    createdAt: now,
    updatedAt: now,
    favorite: false,
    revisions: []
  };
  writeProjects([copy, ...projects]);
  return copy;
}

export function updateBlueprintProjectMetadata(id: string, metadata: BlueprintProjectMetadata): BlueprintProjectRecord {
  const projects = readProjects();
  const existing = projects.find((entry) => entry.id === id);
  if (!existing) throw new Error("That saved blueprint is no longer available.");
  const updated = createProjectRecord({ document: existing.document, profileId: existing.profileId, selection: [] }, existing, metadata);
  writeProjects([updated, ...projects.filter((entry) => entry.id !== id)]);
  return updated;
}

export function restoreBlueprintProjectRevision(projectId: string, revisionId: string): BlueprintProjectRecord {
  const projects = readProjects();
  const existing = projects.find((entry) => entry.id === projectId);
  const revision = existing?.revisions.find((entry) => entry.id === revisionId);
  if (!existing || !revision) throw new Error("That blueprint revision is no longer available.");
  const withoutRestoredRevision = { ...existing, revisions: existing.revisions.filter((entry) => entry.id !== revisionId) };
  const restored = createProjectRecord(
    { document: revision.document, profileId: revision.profileId, selection: [] },
    withoutRestoredRevision,
    { name: revision.name }
  );
  writeProjects([restored, ...projects.filter((entry) => entry.id !== projectId)]);
  return restored;
}

export function deleteBlueprintProject(id: string): void {
  writeProjects(readProjects().filter((entry) => entry.id !== id));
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
