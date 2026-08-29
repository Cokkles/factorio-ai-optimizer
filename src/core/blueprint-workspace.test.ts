import assert from "node:assert/strict";
import test from "node:test";
import { SAMPLE_CIRCUIT_BLUEPRINT } from "./blueprint-fixtures.ts";
import {
  addWorkspaceEntity,
  analyzeWorkspace,
  applyWorkspaceEdit,
  createBlankBlueprint,
  createProjectRecord,
  createWorkspaceHistory,
  copyWorkspaceEntities,
  deleteWorkspaceEntities,
  duplicateWorkspaceEntities,
  entityNumbersInBounds,
  flipWorkspaceEntities,
  migrateBlueprintProjectRecord,
  moveWorkspaceEntities,
  pasteWorkspaceEntities,
  redoWorkspace,
  rotateWorkspaceEntities,
  selectWorkspaceEntities,
  undoWorkspace,
  updateWorkspaceEntity
} from "./blueprint-workspace.ts";

test("blank workspace supports placement, selection, move, rotate, update, duplicate, delete, undo, and redo", () => {
  let history = createWorkspaceHistory(createBlankBlueprint("Test bench"), "factorio-2-base");
  history = applyWorkspaceEdit(history, (snapshot) => addWorkspaceEntity(snapshot, { name: "transport-belt", x: .5, y: .5, direction: 4 }));
  assert.equal(history.present.document.blueprint?.entities?.length, 1);
  history = selectWorkspaceEntities(history, [1, 99]);
  assert.deepEqual(history.present.selection, [1]);
  history = applyWorkspaceEdit(history, (snapshot) => moveWorkspaceEntities(snapshot, [1], 2, -1));
  history = applyWorkspaceEdit(history, (snapshot) => rotateWorkspaceEntities(snapshot, [1]));
  history = applyWorkspaceEdit(history, (snapshot) => updateWorkspaceEntity(snapshot, 1, { name: "fast-transport-belt", recipe: "" }));
  assert.deepEqual(history.present.document.blueprint?.entities?.[0]?.position, { x: 2.5, y: -.5 });
  assert.equal(history.present.document.blueprint?.entities?.[0]?.direction, 8);
  history = applyWorkspaceEdit(history, (snapshot) => duplicateWorkspaceEntities(snapshot, [1], 1));
  assert.deepEqual(history.present.selection, [2]);
  assert.equal(history.present.document.blueprint?.entities?.length, 2);
  const beforeDelete = history;
  history = applyWorkspaceEdit(history, (snapshot) => deleteWorkspaceEntities(snapshot, [2]));
  assert.equal(history.present.document.blueprint?.entities?.length, 1);
  history = undoWorkspace(history);
  assert.deepEqual(history.present.document, beforeDelete.present.document);
  history = redoWorkspace(history);
  assert.equal(history.present.document.blueprint?.entities?.length, 1);
});

test("selection flip mirrors positions and directions around its center", () => {
  let history = createWorkspaceHistory(createBlankBlueprint(), "factorio-2-base");
  history = applyWorkspaceEdit(history, (snapshot) => addWorkspaceEntity(snapshot, { name: "transport-belt", x: .5, y: .5, direction: 4 }));
  history = applyWorkspaceEdit(history, (snapshot) => addWorkspaceEntity(snapshot, { name: "transport-belt", x: 2.5, y: 2.5, direction: 0 }));
  const horizontal = flipWorkspaceEntities(history.present, [1, 2], "horizontal");
  assert.deepEqual(horizontal.document.blueprint?.entities?.map((entity) => [entity.position.x, entity.position.y, entity.direction]), [
    [2.5, .5, 12],
    [.5, 2.5, 0]
  ]);
  const vertical = flipWorkspaceEntities(history.present, [1, 2], "vertical");
  assert.deepEqual(vertical.document.blueprint?.entities?.map((entity) => [entity.position.x, entity.position.y, entity.direction]), [
    [.5, 2.5, 4],
    [2.5, .5, 8]
  ]);
});

test("named blueprint records migrate safely and retain bounded prior revisions", () => {
  const initial = createWorkspaceHistory(createBlankBlueprint("Starter line"), "factorio-2-base").present;
  const saved = createProjectRecord(initial, undefined, { name: "Iron starter", tags: ["Early Game", "early game", "Mall"], favorite: true, source: "imported" });
  assert.equal(saved.name, "Iron starter");
  assert.deepEqual(saved.tags, ["early game", "mall"]);
  assert.equal(saved.favorite, true);
  const edited = addWorkspaceEntity(initial, { name: "transport-belt", x: .5, y: .5 });
  const updated = createProjectRecord(edited, saved);
  assert.equal(updated.revisions.length, 1);
  assert.deepEqual(updated.revisions[0]?.document, saved.document);
  const legacy = migrateBlueprintProjectRecord({
    schemaVersion: 1,
    id: "legacy",
    name: "Legacy blueprint",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    profileId: "factorio-2-base",
    document: createBlankBlueprint()
  });
  assert.equal(legacy?.schemaVersion, 2);
  assert.deepEqual(legacy?.tags, []);
  assert.equal(legacy?.source, "created");
});

test("workspace analysis reuses the Phase 4 validation engine", () => {
  const history = createWorkspaceHistory(SAMPLE_CIRCUIT_BLUEPRINT, "factorio-2-base");
  const report = analyzeWorkspace(history.present);
  assert.equal(report.roundTrip.semanticallyEquivalent, true);
  assert.equal(report.totalEntities, SAMPLE_CIRCUIT_BLUEPRINT.blueprint?.entities?.length);
});

test("workspace preserves books but refuses canvas mutation and impossible entity fields", () => {
  const book = createWorkspaceHistory({ blueprint_book: { item: "blueprint-book" } }, "factorio-2-base");
  assert.equal(book.present.document.blueprint_book?.item, "blueprint-book");
  assert.throws(() => addWorkspaceEntity(book.present, { name: "transport-belt", x: 0, y: 0 }), /supports one ordinary blueprint/);
  const history = createWorkspaceHistory(createBlankBlueprint(), "factorio-2-base");
  assert.throws(() => addWorkspaceEntity(history.present, { name: "", x: 0, y: 0 }), /Choose an entity/);
  assert.throws(() => addWorkspaceEntity(history.present, { name: "transport-belt", x: Number.NaN, y: 0 }), /coordinates/);
  assert.throws(() => addWorkspaceEntity(history.present, { name: "transport-belt", x: 0, y: 0, direction: 16 }), /direction/);
});

test("deleting an entity removes known wire references to it", () => {
  const document = structuredClone(SAMPLE_CIRCUIT_BLUEPRINT);
  const entities = document.blueprint?.entities ?? [];
  entities[0]!.connections = { "1": { red: [{ entity_id: entities[1]!.entity_number }] } };
  const snapshot = createWorkspaceHistory(document, "factorio-2-base").present;
  const deleted = deleteWorkspaceEntities(snapshot, [entities[1]!.entity_number]);
  assert.doesNotMatch(JSON.stringify(deleted.document), new RegExp(`entity_id\\":${entities[1]!.entity_number}`));
});

test("marquee bounds and the internal entity clipboard support group editing", () => {
  const document = structuredClone(SAMPLE_CIRCUIT_BLUEPRINT);
  const snapshot = createWorkspaceHistory(document, "factorio-2-base").present;
  const ids = entityNumbersInBounds(snapshot, { minX: -2, minY: -2, maxX: 2, maxY: 2 });
  assert.ok(ids.length > 1);
  const copied = copyWorkspaceEntities(snapshot, ids);
  const pasted = pasteWorkspaceEntities(snapshot, copied, 10);
  assert.equal(pasted.document.blueprint?.entities?.length, (snapshot.document.blueprint?.entities?.length ?? 0) + copied.length);
  assert.equal(pasted.selection.length, copied.length);
  assert.ok((pasted.document.blueprint?.entities ?? []).filter((entity) => pasted.selection.includes(entity.entity_number)).every((entity) => entity.position.x >= 8));
});
