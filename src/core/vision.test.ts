import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzePixelFrame,
  buildFrameSignature,
  comparableVisionRegions,
  interpretFactorioOcr,
  mapSelectionToSource,
  observationFreshness,
  preprocessOcrFrame,
  signatureChangeScore,
  visualChangeScore
} from "./vision.ts";

function frame(width: number, height: number, pixel: (x: number, y: number) => [number, number, number]): { width: number; height: number; data: Uint8ClampedArray } {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [r, g, b] = pixel(x, y); const i = (y * width + x) * 4;
    data.set([r, g, b, 255], i);
  }
  return { width, height, data };
}

test("classifies dense industrial pixels without claiming exact entities", () => {
  const result = analyzePixelFrame(frame(64, 64, (x, y) => (x + y) % 4 < 2 ? [170, 92, 35] : [35, 44, 37]));
  assert.equal(result.screenKind, "factory");
  assert.match(result.boundary, /only pixels/i);
  assert.ok(result.findings.some((finding) => finding.kind === "limitation"));
});

test("rejects incomplete regions", () => assert.throws(() => analyzePixelFrame({ width: 2, height: 2, data: new Uint8ClampedArray(16) }), /too small/i));

test("freshness changes at documented boundaries", () => {
  const captured = "2026-08-06T12:00:00.000Z";
  assert.equal(observationFreshness(captured, Date.parse("2026-08-06T12:00:30.000Z")), "current");
  assert.equal(observationFreshness(captured, Date.parse("2026-08-06T12:05:00.000Z")), "recent");
  assert.equal(observationFreshness(captured, Date.parse("2026-08-06T12:20:00.000Z")), "stale");
});

test("change score distinguishes identical and materially different captures", () => {
  const first = analyzePixelFrame(frame(64, 64, () => [50, 55, 50]));
  const same = analyzePixelFrame(frame(64, 64, () => [50, 55, 50]));
  const changed = analyzePixelFrame(frame(64, 64, (x) => x % 2 ? [220, 100, 20] : [10, 10, 10]));
  assert.equal(visualChangeScore(first, same), 0);
  assert.ok(visualChangeScore(first, changed) > 0.2);
});

test("display crops map to the correct source pixels after preview downscaling", () => {
  assert.deepEqual(
    mapSelectionToSource({ x: 100, y: 50, width: 300, height: 200 }, { width: 960, height: 540 }, { width: 3840, height: 2160 }),
    { x: 400, y: 200, width: 1200, height: 800 }
  );
});

test("change comparison requires the same source, aspect ratio, and normalized crop", () => {
  const baseline = { sourceIdentity: "Factorio", sourceWidth: 1920, sourceHeight: 1080, crop: { x: 200, y: 100, width: 800, height: 600 } };
  assert.equal(comparableVisionRegions(baseline, { ...baseline, sourceWidth: 3840, sourceHeight: 2160, crop: { x: 400, y: 200, width: 1600, height: 1200 } }), true);
  assert.equal(comparableVisionRegions(baseline, { ...baseline, sourceIdentity: "Desktop" }), false);
  assert.equal(comparableVisionRegions(baseline, { ...baseline, crop: { x: 1000, y: 100, width: 800, height: 600 } }), false);
});

test("spatial signatures detect changes that aggregate color metrics can miss", () => {
  const leftWarm = frame(160, 90, (x) => x < 80 ? [180, 90, 30] : [30, 30, 30]);
  const rightWarm = frame(160, 90, (x) => x >= 80 ? [180, 90, 30] : [30, 30, 30]);
  const first = buildFrameSignature(leftWarm);
  assert.equal(signatureChangeScore(first, first), 0);
  assert.ok(signatureChangeScore(first, buildFrameSignature(rightWarm)) > .2);
});

test("OCR preprocessing enlarges small dark tooltip text and normalizes contrast", () => {
  const source = frame(40, 20, (x, y) => x > 8 && x < 32 && y > 7 && y < 12 ? [230, 230, 230] : [25, 28, 25]);
  const processed = preprocessOcrFrame(source, 100);
  assert.equal(processed.width, 120);
  assert.equal(processed.height, 60);
  const average = processed.data.reduce((sum, value, index) => index % 4 === 3 ? sum : sum + value, 0) / (processed.width * processed.height * 3);
  assert.ok(average > 150, "dark tooltip backgrounds should be inverted to a light OCR field");
});

test("tooltip OCR promotes only supported Factorio entity and status labels", () => {
  const findings = interpretFactorioOcr("Electric furnace\nStatus: Output full\nRecipe", 91);
  assert.ok(findings.some((finding) => finding.kind === "entity" && /Furnace/.test(finding.label)));
  assert.ok(findings.some((finding) => finding.kind === "status" && /Blocked output/.test(finding.label)));
  assert.ok(findings.some((finding) => finding.kind === "text" && /Recipe/.test(finding.label)));
  assert.ok(findings.every((finding) => finding.confidence === "high"));
  assert.deepEqual(interpretFactorioOcr("blurred unknown words", 95), []);
});

test("calibrated analyses preserve the declared capture boundary", () => {
  const result = analyzePixelFrame(frame(320, 180, (x, y) => (x + y) % 6 < 3 ? [160, 88, 35] : [32, 39, 34]), {
    captureWidth: 2560,
    captureHeight: 1440,
    uiScalePercent: 125,
    worldZoom: "standard"
  });
  assert.ok(result.findings.some((finding) => finding.kind === "calibration" && /125% UI/.test(finding.label)));
  assert.ok(!result.findings.some((finding) => finding.label === "World zoom not calibrated"));
});
