import type { PlanRequest, SavedPlanSummary } from "../core/types.ts";

const browserKey = "factorio-ai-optimizer.saved-plans.v1";

function isTauri(): boolean {
  return "__TAURI_INTERNALS__" in window;
}

async function database() {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const db = await Database.load("sqlite:factorio-plans.db");
  await db.execute(`CREATE TABLE IF NOT EXISTS saved_plans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL,
    request_json TEXT NOT NULL
  )`);
  return db;
}

export async function listSavedPlans(): Promise<SavedPlanSummary[]> {
  if (!isTauri()) return JSON.parse(localStorage.getItem(browserKey) ?? "[]") as SavedPlanSummary[];
  const db = await database();
  const rows = await db.select<Array<{ id: string; name: string; created_at: string; request_json: string }>>(
    "SELECT id, name, created_at, request_json FROM saved_plans ORDER BY created_at DESC"
  );
  return rows.map((row) => ({ id: row.id, name: row.name, createdAt: row.created_at, request: JSON.parse(row.request_json) as PlanRequest }));
}

export async function savePlan(name: string, request: PlanRequest): Promise<SavedPlanSummary> {
  const saved = { id: crypto.randomUUID(), name: name.trim() || "Untitled plan", createdAt: new Date().toISOString(), request: { ...request } };
  if (!isTauri()) {
    const current = await listSavedPlans();
    localStorage.setItem(browserKey, JSON.stringify([saved, ...current]));
    return saved;
  }
  const db = await database();
  await db.execute("INSERT INTO saved_plans (id, name, created_at, request_json) VALUES ($1, $2, $3, $4)", [saved.id, saved.name, saved.createdAt, JSON.stringify(saved.request)]);
  return saved;
}

export async function deletePlan(id: string): Promise<void> {
  if (!isTauri()) {
    localStorage.setItem(browserKey, JSON.stringify((await listSavedPlans()).filter((plan) => plan.id !== id)));
    return;
  }
  const db = await database();
  await db.execute("DELETE FROM saved_plans WHERE id = $1", [id]);
}
