import assert from "node:assert/strict";
import test from "node:test";
import {
  duplicateBlueprintProject,
  deleteBlueprintProject,
  listBlueprintProjects,
  restoreBlueprintProjectRevision,
  saveBlueprintProject,
  updateBlueprintProjectMetadata,
} from "../storage/blueprints.ts";
import {
  addWorkspaceEntity,
  createBlankBlueprint,
  createWorkspaceHistory,
} from "./blueprint-workspace.ts";

const values = new Map<string, string>();
const storage: Storage = {
  get length() { return values.size; },
  clear: () => values.clear(),
  getItem: (key) => values.get(key) ?? null,
  key: (index) => [...values.keys()][index] ?? null,
  removeItem: (key) => { values.delete(key); },
  setItem: (key, value) => { values.set(key, value); },
};
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });

test("blueprint library migrates, versions, organizes, duplicates, restores, and deletes records", () => {
  storage.clear();
  const legacy = {
    schemaVersion: 1,
    id: "legacy-project",
    name: "Legacy line",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    profileId: "factorio-2-base",
    document: createBlankBlueprint("Legacy line"),
  };
  storage.setItem("factorio-ai-companion.blueprint-projects.v1", JSON.stringify([legacy]));
  const migrated = listBlueprintProjects()[0]!;
  assert.equal(migrated.schemaVersion, 3);
  assert.deepEqual(migrated.tags, []);

  const initial = createWorkspaceHistory(migrated.document, migrated.profileId).present;
  const edited = addWorkspaceEntity(initial, { name: "transport-belt", x: 0.5, y: 0.5 });
  const saved = saveBlueprintProject(edited, migrated, { name: "Starter bus", source: "imported", referenceLayer: { name: "Ore patch", imageDataUrl: "data:image/png;base64,AAAA", opacity: .4, x: 2, y: -3, widthTiles: 32, rotation: 5, visible: true, locked: true } });
  assert.equal(saved.revisions.length, 1);
  assert.equal(saved.referenceLayer?.name, "Ore patch");
  const organized = updateBlueprintProjectMetadata(saved.id, { tags: ["Bus", "early game"], favorite: true });
  assert.deepEqual(organized.tags, ["bus", "early game"]);
  assert.equal(organized.revisions.length, 1);

  const copy = duplicateBlueprintProject(organized.id);
  assert.notEqual(copy.id, organized.id);
  assert.equal(copy.revisions.length, 0);
  assert.equal(listBlueprintProjects().length, 2);

  const restored = restoreBlueprintProjectRevision(organized.id, organized.revisions[0]!.id);
  assert.equal(restored.document.blueprint?.entities?.length, 0);
  assert.ok(restored.revisions.some((revision) => revision.document.blueprint?.entities?.length === 1));

  deleteBlueprintProject(copy.id);
  assert.deepEqual(listBlueprintProjects().map((record) => record.id), [organized.id]);
});
