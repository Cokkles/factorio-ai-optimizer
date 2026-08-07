import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

interface FixtureManifest {
  schemaVersion: number;
  fixtures: Array<{
    id: string;
    file: string;
    provenance: "synthetic" | "redacted";
    capture: { width: number; height: number; uiScalePercent: number; worldZoom: string };
    expected: { mustRemainUnknown: string[] };
  }>;
}

test("vision evaluation fixtures declare calibration, provenance, and unknown-state expectations", () => {
  const root = join(process.cwd(), "fixtures", "vision");
  const manifest = JSON.parse(readFileSync(join(root, "manifest.json"), "utf8")) as FixtureManifest;
  assert.equal(manifest.schemaVersion, 1);
  assert.ok(manifest.fixtures.length >= 2);
  for (const fixture of manifest.fixtures) {
    assert.match(fixture.id, /^[a-z0-9-]+$/);
    assert.ok(["synthetic", "redacted"].includes(fixture.provenance));
    assert.ok(fixture.capture.width >= 1280 && fixture.capture.height >= 720);
    assert.ok(fixture.capture.uiScalePercent >= 50);
    assert.ok(fixture.capture.worldZoom);
    assert.ok(fixture.expected.mustRemainUnknown.length >= 1);
    assert.ok(existsSync(join(root, fixture.file)), `${fixture.file} must exist`);
  }
});

test("offline OCR worker, core, and English model are present and non-placeholder", () => {
  const required = [
    "public/ocr/worker.min.js",
    "public/ocr/core/tesseract-core-lstm.wasm",
    "public/ocr/core/tesseract-core-lstm.wasm.js",
    "public/ocr/lang/eng.traineddata.gz"
  ];
  for (const file of required) {
    assert.ok(existsSync(join(process.cwd(), file)), `${file} must exist`);
    assert.ok(statSync(join(process.cwd(), file)).size > 100_000, `${file} must contain a real bundled asset`);
  }
});
