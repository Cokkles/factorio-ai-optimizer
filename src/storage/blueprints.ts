import type { BlueprintProjectRecord, BlueprintWorkspaceSnapshot } from "../core/blueprint-workspace.ts";
import { BLUEPRINT_WORKSPACE_SCHEMA_VERSION, createProjectRecord } from "../core/blueprint-workspace.ts";

const projectKey = "factorio-ai-companion.blueprint-projects.v1";
const recoveryKey = "factorio-ai-companion.blueprint-recovery.v1";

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

export function saveBlueprintRecovery(snapshot: BlueprintWorkspaceSnapshot): void {
  localStorage.setItem(recoveryKey, JSON.stringify({ schemaVersion: BLUEPRINT_WORKSPACE_SCHEMA_VERSION, savedAt: new Date().toISOString(), snapshot }));
}

export function loadBlueprintRecovery(): BlueprintWorkspaceSnapshot | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(recoveryKey) ?? "null") as { schemaVersion?: number; snapshot?: BlueprintWorkspaceSnapshot } | null;
    const document = parsed?.snapshot?.document;
    return parsed?.schemaVersion === BLUEPRINT_WORKSPACE_SCHEMA_VERSION && document && (document.blueprint || document.blueprint_book || document.deconstruction_planner || document.upgrade_planner) ? parsed.snapshot! : null;
  } catch { return null; }
}
