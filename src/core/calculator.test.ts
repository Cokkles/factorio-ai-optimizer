import assert from "node:assert/strict";
import test from "node:test";
import { calculatePlan, calculateRatioLab } from "./calculator.ts";
import { defaultRequest, profiles } from "./data.ts";

test("green circuits preserve the canonical 3:2 cable-to-circuit machine ratio", () => {
  const plan = calculatePlan({ ...defaultRequest, targetRatePerMinute: 900, surplusPercent: 0 });
  const circuit = plan.nodes.find((node) => node.itemId === "electronic-circuit")!;
  const cable = plan.nodes.find((node) => node.itemId === "copper-cable")!;
  assert.equal(circuit.exactMachines, 10);
  assert.equal(cable.exactMachines, 15);
});

test("shared iron demand is aggregated for engine units", () => {
  const plan = calculatePlan({ ...defaultRequest, targetItemId: "engine-unit", targetRatePerMinute: 60, surplusPercent: 0 });
  const iron = plan.nodes.find((node) => node.itemId === "iron-plate")!;
  assert.equal(iron.requiredPerMinute, 540);
  assert.equal(plan.rawInputs.find((item) => item.itemId === "iron-ore")!.requiredPerMinute, 540);
});

test("a yellow belt needs 48 stone furnaces or 24 steel furnaces for plates", () => {
  const stone = calculateRatioLab(15, 1);
  const steel = calculateRatioLab(15, 2);
  assert.equal(stone.ironFurnacesPerBelt, 48);
  assert.equal(steel.ironFurnacesPerBelt, 24);
});

test("a yellow belt of ore needs 30 electric mining drills without bonuses", () => {
  assert.equal(calculateRatioLab(15, 2).drillsPerBelt, 30);
});

test("productivity modules reduce upstream material demand", () => {
  const base = calculatePlan({ ...defaultRequest, targetItemId: "processing-unit", targetRatePerMinute: 60, surplusPercent: 0 });
  const productive = calculatePlan({ ...defaultRequest, targetItemId: "processing-unit", targetRatePerMinute: 60, surplusPercent: 0, assemblerId: "assembling-machine-3", moduleId: "productivity-module", moduleCount: 4 });
  const baseIron = base.rawInputs.find((item) => item.itemId === "iron-ore")!.requiredPerMinute;
  const productiveIron = productive.rawInputs.find((item) => item.itemId === "iron-ore")!.requiredPerMinute;
  assert.ok(productiveIron < baseIron);
});

test("module count is capped per machine and reported", () => {
  const plan = calculatePlan({ ...defaultRequest, moduleId: "speed-module", moduleCount: 4 });
  assert.equal(plan.nodes.find((node) => node.itemId === "electronic-circuit")!.moduleCount, 2);
  assert.ok(plan.warnings.some((warning) => warning.includes("accepts 2 module")));
});

test("fluid requirements remain distinct from belt requirements", () => {
  const plan = calculatePlan({ ...defaultRequest, targetItemId: "processing-unit", targetRatePerMinute: 60, surplusPercent: 0 });
  const acid = plan.allRequirements.find((item) => item.itemId === "sulfuric-acid")!;
  assert.equal(acid.kind, "fluid");
  assert.equal(acid.beltsRequired, null);
});

test("Space Age profile exposes the unstacked turbo belt", () => {
  assert.equal(profiles["factorio-2-space-age"]!.belts["turbo-transport-belt"]!.itemsPerSecond, 60);
});

test("invalid target rates are rejected", () => {
  assert.throws(() => calculatePlan({ ...defaultRequest, targetRatePerMinute: 0 }), /greater than zero/);
});

test("all recipe ingredients have labels and positive quantities", () => {
  for (const profile of Object.values(profiles)) {
    for (const recipe of Object.values(profile.recipes)) {
      assert.ok(profile.itemNames[recipe.itemId]);
      assert.ok(recipe.timeSeconds > 0 && recipe.outputAmount > 0);
      for (const [ingredient, amount] of Object.entries(recipe.inputs)) {
        assert.ok(profile.itemNames[ingredient], `${ingredient} has no item label`);
        assert.ok(amount > 0, `${ingredient} in ${recipe.itemId} is not positive`);
      }
    }
  }
});
