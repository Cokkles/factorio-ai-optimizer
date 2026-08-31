import assert from "node:assert/strict";
import test from "node:test";
import { createBlankBlueprint, createWorkspaceHistory } from "./blueprint-workspace.ts";
import { createBlueprintRecoveryRecord, migrateLegacyBlueprintRecovery, parseBlueprintRecoveryRecord } from "./blueprint-recovery.ts";

test("recovery records preserve bounded history, camera, tool, and integrity", () => {
  const history = createWorkspaceHistory(createBlankBlueprint("Recovered build"), "base-2.0");
  history.past = Array.from({ length: 30 }, () => structuredClone(history.present));
  const record = createBlueprintRecoveryRecord(history, { camera: { x: 12, y: -4, zoom: 1.5 }, canvasEngine: "advanced", tool: "transport-belt", referenceLayer: { name: "Factory", imageDataUrl: "data:image/webp;base64,AAAA", opacity: .5, x: 1, y: 2, widthTiles: 40, rotation: 0, visible: true, locked: true } }, "2026-08-29T12:00:00.000Z");
  const parsed = parseBlueprintRecoveryRecord(JSON.stringify(record));
  assert.equal(parsed?.payload.history.past.length, 20);
  assert.deepEqual(parsed?.payload.workspace.camera, { x: 12, y: -4, zoom: 1.5 });
  assert.equal(parsed?.payload.workspace.tool, "transport-belt");
  assert.equal(parsed?.payload.workspace.referenceLayer?.name, "Factory");
});

test("recovery records reject corruption and migrate Phase 8 snapshots", () => {
  const history = createWorkspaceHistory(createBlankBlueprint(), "base-2.0");
  const record = createBlueprintRecoveryRecord(history, { camera: { x: 0, y: 0, zoom: 1 }, canvasEngine: "compatibility", tool: "select" });
  record.payload.history.present.profileId = "tampered";
  assert.equal(parseBlueprintRecoveryRecord(JSON.stringify(record)), null);

  const legacy = JSON.stringify({ schemaVersion: 1, savedAt: "2026-08-01T00:00:00.000Z", snapshot: history.present });
  const migrated = migrateLegacyBlueprintRecovery(legacy);
  assert.equal(migrated?.payload.history.present.document.blueprint?.label, "Untitled blueprint");
  assert.equal(migrated?.payload.workspace.canvasEngine, "compatibility");
});
