import assert from "node:assert/strict";
import test from "node:test";
import { decodeBlueprint } from "./blueprint-codec.ts";
import {
  BlueprintGenerationError,
  defaultBlueprintGenerationRequest,
  generateBlueprint,
  type BlueprintGenerationRequest
} from "./blueprint-generator.ts";

function request(overrides: Partial<BlueprintGenerationRequest> = {}): BlueprintGenerationRequest {
  return { ...defaultBlueprintGenerationRequest(), ...overrides };
}

test("smelting columns are deterministic, powered when electric, and round-trip cleanly", () => {
  const input = request({ targetRatePerMinute: 450, furnaceId: "electric-furnace" });
  const first = generateBlueprint(input);
  const second = generateBlueprint(input);
  assert.equal(first.id, second.id);
  assert.equal(first.blueprintString, second.blueprintString);
  assert.equal(first.validation.passed, true);
  assert.equal(first.analysis.roundTrip.semanticallyEquivalent, true);
  assert.equal(first.machineCount, 12);
  assert.equal(first.installedCapacityPerMinute, 450);
  assert.equal(first.analysis.diagnostics.some((entry) => entry.code === "unpowered-machine"), false);
  assert.equal(decodeBlueprint(first.blueprintString).document.blueprint?.label, first.label);
});

test("burner smelting columns declare calculated fuel and omit electric machine power", () => {
  const result = generateBlueprint(request({ targetRatePerMinute: 225, furnaceId: "steel-furnace" }));
  assert.equal(result.machineCount, 6);
  assert.equal(result.totalPowerKw, 0);
  assert.ok(result.inputs.some((entry) => entry.itemId === "iron-ore" && entry.ratePerMinute === 225));
  assert.ok(result.inputs.some((entry) => entry.itemId === "coal" && entry.source === "fuel"));
  assert.equal(result.analysis.diagnostics.some((entry) => entry.code === "unpowered-machine"), false);
});

test("gear lines use the selected assembler, module plan, and matching bill of materials", () => {
  const result = generateBlueprint(request({
    familyId: "gear-line",
    targetItemId: "iron-gear-wheel",
    targetRatePerMinute: 180,
    assemblerId: "assembling-machine-2",
    moduleId: "speed-module",
    moduleCount: 2
  }));
  assert.equal(result.machineCount, 2);
  assert.ok(result.installedCapacityPerMinute >= 180);
  const material = Object.fromEntries(result.billOfMaterials.map((entry) => [entry.itemId, entry.count]));
  assert.equal(material["assembling-machine-2"], 2);
  assert.equal(material["speed-module"], 4);
  assert.equal(result.analysis.sections[0]!.recipes[0]!.recipeId, "iron-gear-wheel");
});

test("automation science lines expose both external ingredient rates", () => {
  const result = generateBlueprint(request({
    familyId: "automation-science-line",
    targetItemId: "automation-science-pack",
    targetRatePerMinute: 45
  }));
  const inputs = Object.fromEntries(result.inputs.map((entry) => [entry.itemId, entry.ratePerMinute]));
  assert.equal(inputs["copper-plate"], 45);
  assert.equal(inputs["iron-gear-wheel"], 45);
  assert.equal(result.validation.passed, true);
});

test("green circuit cells generate cable and circuit rows with internal transfer evidence", () => {
  const result = generateBlueprint(request({
    familyId: "green-circuit-cell",
    targetItemId: "electronic-circuit",
    targetRatePerMinute: 60
  }));
  const recipes = Object.fromEntries(result.analysis.sections[0]!.recipes.map((entry) => [entry.recipeId, entry.machineCount]));
  assert.equal(recipes["electronic-circuit"], 1);
  assert.equal(recipes["copper-cable"], 1);
  assert.ok(result.inputs.some((entry) => entry.itemId === "copper-cable" && entry.source === "internal"));
  assert.equal(result.analysis.diagnostics.some((entry) => entry.severity === "error"), false);
});

test("direction changes mirror entity positions and reverse belt direction", () => {
  const east = generateBlueprint(request({ familyId: "gear-line", targetItemId: "iron-gear-wheel", targetRatePerMinute: 60 }));
  const west = generateBlueprint(request({ familyId: "gear-line", targetItemId: "iron-gear-wheel", targetRatePerMinute: 60, direction: "east-to-west" }));
  const eastBelts = east.document.blueprint!.entities!.filter((entity) => entity.name === "transport-belt");
  const westBelts = west.document.blueprint!.entities!.filter((entity) => entity.name === "transport-belt");
  const eastBelt = eastBelts[0]!;
  const westBelt = westBelts[0]!;
  assert.equal(eastBelt.direction, 4);
  assert.equal(westBelt.direction, 12);
  assert.deepEqual(
    westBelts.map((entity) => entity.position.x).sort((a, b) => a - b),
    eastBelts.map((entity) => -entity.position.x).sort((a, b) => a - b)
  );
});

test("one-belt output and input limits refuse mechanically unsupported rates", () => {
  assert.throws(
    () => generateBlueprint(request({ familyId: "gear-line", targetItemId: "iron-gear-wheel", targetRatePerMinute: 901 })),
    (reason) => reason instanceof BlueprintGenerationError && reason.code === "output-belt-capacity"
  );
  assert.throws(
    () => generateBlueprint(request({ familyId: "automation-science-line", targetItemId: "automation-science-pack", targetRatePerMinute: 500 })),
    (reason) => reason instanceof BlueprintGenerationError && reason.code === "input-belt-capacity"
  );
});

test("planned families refuse clearly rather than emitting speculative blueprints", () => {
  assert.throws(
    () => generateBlueprint(request({ familyId: "mining-row", targetItemId: "iron-ore" })),
    (reason) => reason instanceof BlueprintGenerationError && reason.code === "family-not-ready"
  );
});

test("invalid rates and invalid module assignments are bounded before generation", () => {
  for (const targetRatePerMinute of [0, -1, Number.NaN, 1_000_000_001]) {
    assert.throws(
      () => generateBlueprint(request({ targetRatePerMinute })),
      (reason) => reason instanceof BlueprintGenerationError && reason.code === "invalid-target-rate"
    );
  }
  assert.throws(
    () => generateBlueprint(request({ moduleId: "speed-module", moduleCount: 3, furnaceId: "electric-furnace" })),
    (reason) => reason instanceof BlueprintGenerationError && reason.code === "module-slot-limit"
  );
});
