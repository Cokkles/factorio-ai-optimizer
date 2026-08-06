import assert from "node:assert/strict";
import test from "node:test";
import { getProfile } from "./data.ts";
import { InstalledProfileImportError, MAX_INSTALLED_PROFILE_BYTES, parseInstalledProfileManifest } from "./profile-import.ts";

const manifest = {
  schemaVersion: 1,
  gameVersion: "2.0.66",
  expansion: "base",
  exportedAt: "2026-08-06T12:00:00.000Z",
  mods: [{ name: "base", version: "2.0.66", enabled: true }],
  prototypeCounts: { recipes: 0, machines: 0, belts: 0, modules: 0 }
} as const;

test("installed-profile manifests create deterministic environment fingerprints", () => {
  const first = parseInstalledProfileManifest(JSON.stringify(manifest));
  const second = parseInstalledProfileManifest(JSON.stringify(manifest));
  assert.equal(first.fingerprint, second.fingerprint);
  assert.equal(first.mechanicalDataReady, false);
  assert.equal(first.warnings.length, 2);
});

test("a validated normalized profile can cross the mechanical-data readiness gate", () => {
  const result = parseInstalledProfileManifest(JSON.stringify({ ...manifest, profile: getProfile("factorio-2-base") }));
  assert.equal(result.mechanicalDataReady, true);
  assert.equal(result.warnings.length, 0);
});

test("installed-profile imports reject corrupt, stale-schema, and oversized documents", () => {
  const cases: Array<[string, string]> = [
    ["broken", "invalid-profile-json"],
    [JSON.stringify({ ...manifest, schemaVersion: 2 }), "unsupported-profile-schema"],
    [JSON.stringify({ ...manifest, gameVersion: "latest" }), "invalid-game-version"],
    [JSON.stringify({ ...manifest, prototypeCounts: { recipes: -1 } }), "invalid-prototype-counts"]
  ];
  for (const [input, code] of cases) assert.throws(() => parseInstalledProfileManifest(input), (reason) => reason instanceof InstalledProfileImportError && reason.code === code);
  assert.throws(() => parseInstalledProfileManifest(`{"padding":"${"x".repeat(MAX_INSTALLED_PROFILE_BYTES)}"}`), (reason) => reason instanceof InstalledProfileImportError && reason.code === "profile-too-large");
});
