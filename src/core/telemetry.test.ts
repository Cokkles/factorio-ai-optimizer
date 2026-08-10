import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { StoredVisionObservation } from "../storage/vision.ts";
import {
  compareVisionWithTelemetry,
  extractSupportedVisionEntities,
  MAX_TELEMETRY_BYTES,
  parseTelemetrySnapshot,
  TelemetryImportError,
  telemetryFreshness,
  type TelemetrySnapshot
} from "./telemetry.ts";

const snapshot = {
  schemaVersion: 1,
  kind: "factorio-ai-companion-snapshot",
  mod: { name: "factorio-ai-companion-telemetry", version: "0.7.0", protocolVersion: 1 },
  capabilities: ["selected-entity", "production-totals"],
  game: { version: "2.0.66", tick: 3600, ticksPlayed: 7200, sessionId: "player-1-0" },
  profile: { mods: [{ name: "base", version: "2.0.66" }, { name: "space-age", version: "2.0.66" }] },
  player: { index: 1, force: "player", surface: "nauvis", position: { x: 12.5, y: -8 }, zoom: 1 },
  selected: {
    name: "assembling-machine-2", type: "assembling-machine", unitNumber: 42, quality: "normal",
    position: { x: 10.5, y: -6.5 }, direction: 4, directionName: "east", tileWidth: 3, tileHeight: 3,
    status: 1, statusName: "working", recipe: { name: "electronic-circuit", quality: "normal" },
    modules: [{ name: "productivity-module", quality: "normal", count: 2 }], energyJoules: 1000,
    electricNetworkId: 3, electricConnected: true, disabledByControlBehavior: false, beltShape: null,
    pickupPosition: null, dropPosition: null
  },
  force: {
    research: { name: "automation-3", progress: 0.42 },
    production: { topInputs: [{ name: "iron-plate", count: 100 }], topOutputs: [{ name: "electronic-circuit", count: 80 }] },
    trainCount: 2, alertCount: 0
  },
  surfaces: [{ index: 1, name: "nauvis" }]
} as const;

const typedSnapshot = snapshot as unknown as TelemetrySnapshot;

function vision(text: string, capturedAt: string): StoredVisionObservation {
  return {
    id: "vision-1", capturedAt, source: "Factorio", sourceIdentity: "factorio", sourceWidth: 1920, sourceHeight: 1080,
    crop: { x: 0, y: 0, width: 500, height: 400 }, calibration: { captureWidth: 1920, captureHeight: 1080, uiScalePercent: 100, worldZoom: "standard" },
    signature: [1], analysis: { screenKind: "interface", confidence: "high", metrics: { brightness: .2, edgeDensity: .2, horizontalEdgeDensity: .2, verticalEdgeDensity: .2, warmShare: .1, greenShare: .1, darkShare: .3, gridScore: .2 }, findings: [], summary: "", boundary: "" },
    text, ocrConfidence: 90
  };
}

test("telemetry parser validates the handshake and creates a stable profile fingerprint", () => {
  const first = parseTelemetrySnapshot(JSON.stringify(snapshot));
  const reordered = { ...snapshot, profile: { mods: [...snapshot.profile.mods].reverse() } };
  const second = parseTelemetrySnapshot(JSON.stringify(reordered));
  assert.equal(first.snapshot.selected?.recipe?.name, "electronic-circuit");
  assert.equal(first.profileFingerprint, second.profileFingerprint);
  assert.deepEqual(first.warnings, []);
});

test("checked-in telemetry fixture conforms to schema v1", () => {
  const input = readFileSync(new URL("../../fixtures/telemetry/selected-assembler.json", import.meta.url), "utf8");
  const result = parseTelemetrySnapshot(input);
  assert.equal(result.snapshot.selected?.name, "assembling-machine-2");
  assert.equal(result.snapshot.mod.version, "0.7.0");
});

test("telemetry parser rejects invalid, incompatible, and oversized payloads", () => {
  const cases: Array<[string, string]> = [
    ["broken", "invalid-telemetry-json"],
    [JSON.stringify({ ...snapshot, schemaVersion: 2 }), "unsupported-telemetry-schema"],
    [JSON.stringify({ ...snapshot, mod: { ...snapshot.mod, protocolVersion: 2 } }), "unsupported-telemetry-protocol"],
    [JSON.stringify({ ...snapshot, selected: { name: "incomplete" } }), "invalid-telemetry-shape"]
  ];
  for (const [input, code] of cases) assert.throws(() => parseTelemetrySnapshot(input), (reason) => reason instanceof TelemetryImportError && reason.code === code);
  assert.throws(() => parseTelemetrySnapshot(`{"padding":"${"x".repeat(MAX_TELEMETRY_BYTES)}"}`), (reason) => reason instanceof TelemetryImportError && reason.code === "telemetry-too-large");
});

test("telemetry parser rejects impossible exact-state values and incomplete inserter reach", () => {
  const invalidSelections = [
    { ...snapshot.selected, direction: 16 },
    { ...snapshot.selected, tileWidth: -1 },
    { ...snapshot.selected, pickupPosition: { x: 1, y: 2 }, dropPosition: null }
  ];
  for (const selected of invalidSelections) {
    assert.throws(() => parseTelemetrySnapshot(JSON.stringify({ ...snapshot, selected })), (reason) => reason instanceof TelemetryImportError && reason.code === "invalid-telemetry-shape");
  }
  assert.throws(() => parseTelemetrySnapshot(JSON.stringify({ ...snapshot, force: { ...snapshot.force, trainCount: -1 } })), (reason) => reason instanceof TelemetryImportError && reason.code === "invalid-telemetry-shape");
  assert.throws(() => parseTelemetrySnapshot(JSON.stringify({ ...snapshot, game: { ...snapshot.game, sessionId: "" } })), (reason) => reason instanceof TelemetryImportError && reason.code === "invalid-telemetry-shape");
});

test("telemetry parser normalizes nullable keys omitted by Lua JSON tables", () => {
  const withoutSelection = JSON.parse(JSON.stringify(snapshot)) as Record<string, unknown>;
  delete withoutSelection.selected;
  const parsed = parseTelemetrySnapshot(JSON.stringify(withoutSelection));
  assert.equal(parsed.snapshot.selected, null);
});

test("telemetry parser accepts Factorio's empty-table encoding for protocol lists", () => {
  const luaEncoded = {
    ...snapshot,
    selected: { ...snapshot.selected, modules: {} },
    force: { ...snapshot.force, production: { topInputs: [{ name: "iron-ore", count: 24 }], topOutputs: {} } }
  };
  const parsed = parseTelemetrySnapshot(JSON.stringify(luaEncoded));
  assert.deepEqual(parsed.snapshot.selected?.modules, []);
  assert.deepEqual(parsed.snapshot.force.production.topOutputs, []);
});

test("telemetry freshness distinguishes live, delayed, and stale files", () => {
  assert.equal(telemetryFreshness(9_000, 10_000), "current");
  assert.equal(telemetryFreshness(4_000, 10_000), "recent");
  assert.equal(telemetryFreshness(0, 20_000), "stale");
});

test("supported OCR identities compare conservatively with selected telemetry", () => {
  const now = Date.now();
  assert.deepEqual(extractSupportedVisionEntities("Assembling machine 2\nStatus: Working"), ["assembling machine 2"]);
  assert.equal(compareVisionWithTelemetry(typedSnapshot, vision("Assembling machine 2", new Date(now).toISOString()), now).agreement, "corroborated");
  assert.equal(compareVisionWithTelemetry(typedSnapshot, vision("Electric furnace", new Date(now).toISOString()), now).agreement, "conflict");
  assert.equal(compareVisionWithTelemetry(typedSnapshot, vision("Assembling machine 2", new Date(now - 20_000).toISOString()), now).agreement, "unavailable");
  assert.equal(compareVisionWithTelemetry(typedSnapshot, vision("Assembling machine 2", "not-a-date"), now).agreement, "unavailable");
  assert.equal(compareVisionWithTelemetry({ ...typedSnapshot, selected: null }, null, now).agreement, "unavailable");
});
