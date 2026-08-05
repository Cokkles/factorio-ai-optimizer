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
  assert.throws(() => calculatePlan({ ...defaultRequest, targetRatePerMinute: -1 }), /greater than zero/);
  assert.throws(() => calculatePlan({ ...defaultRequest, targetRatePerMinute: Number.NaN }), /finite number/);
  assert.throws(() => calculatePlan({ ...defaultRequest, targetRatePerMinute: 1_000_000_001 }), /cannot exceed/);
});

test("the same request produces the same deterministic calculation", () => {
  const first = calculatePlan({ ...defaultRequest });
  const second = calculatePlan({ ...defaultRequest });
  assert.deepEqual(first, second);
  assert.match(first.calculationKey, /^plan-[0-9a-f]{8}$/);
});

test("burner furnaces add coal demand without inflating electric power", () => {
  const burner = calculatePlan({ ...defaultRequest, targetRatePerMinute: 900, surplusPercent: 0 });
  const electric = calculatePlan({ ...defaultRequest, targetRatePerMinute: 900, surplusPercent: 0, furnaceId: "electric-furnace" });
  assert.ok((burner.rawInputs.find((item) => item.itemId === "coal")?.requiredPerMinute ?? 0) > 0);
  assert.ok(burner.totalInstalledFuelPowerKw > 0);
  assert.equal(electric.rawInputs.some((item) => item.itemId === "coal"), false);
  assert.equal(electric.totalInstalledFuelPowerKw, 0);
  assert.ok(electric.totalInstalledElectricPowerKw > burner.totalInstalledElectricPowerKw);
});

test("beacon effects use Factorio 2.0 square-root diminishing returns", () => {
  const one = calculatePlan({ ...defaultRequest, surplusPercent: 0, beaconModuleId: "speed-module", beaconCount: 1, beaconModulesPerBeacon: 2 });
  const four = calculatePlan({ ...defaultRequest, surplusPercent: 0, beaconModuleId: "speed-module", beaconCount: 4, beaconModulesPerBeacon: 2 });
  const oneCircuit = one.nodes.find((node) => node.itemId === "electronic-circuit")!;
  const fourCircuit = four.nodes.find((node) => node.itemId === "electronic-circuit")!;
  assert.equal(oneCircuit.speedMultiplier, 1.6);
  assert.equal(fourCircuit.speedMultiplier, 2.2);
  assert.ok(fourCircuit.exactMachines < oneCircuit.exactMachines);
  assert.ok(four.estimatedBeaconPowerKwUpperBound > 0);
  assert.equal(four.nodes.find((node) => node.itemId === "iron-plate")!.beaconCount, 0);
  assert.ok(four.warnings.some((warning) => warning.includes("Burner machines cannot receive")));
});

test("productivity modules skip ineligible recipe stages", () => {
  const plan = calculatePlan({ ...defaultRequest, targetItemId: "transport-belt", targetRatePerMinute: 120, surplusPercent: 0, assemblerId: "assembling-machine-3", moduleId: "productivity-module-3", moduleCount: 4 });
  const belt = plan.nodes.find((node) => node.itemId === "transport-belt")!;
  const gear = plan.nodes.find((node) => node.itemId === "iron-gear-wheel")!;
  assert.equal(belt.moduleCount, 0);
  assert.equal(gear.moduleCount, 4);
  assert.ok(plan.warnings.some((warning) => warning.includes("does not allow productivity")));
});

test("efficiency effects respect the 20% minimum power rule", () => {
  const plan = calculatePlan({ ...defaultRequest, targetRatePerMinute: 60, surplusPercent: 0, assemblerId: "assembling-machine-3", furnaceId: "electric-furnace", moduleId: "efficiency-module-3", moduleCount: 4 });
  const circuit = plan.nodes.find((node) => node.itemId === "electronic-circuit")!;
  assert.equal(circuit.installedPowerKw / circuit.buildMachines, 75);
});

test("belt reports include whole belt count and average utilization", () => {
  const plan = calculatePlan({ ...defaultRequest, targetRatePerMinute: 600, surplusPercent: 0 });
  const cable = plan.allRequirements.find((item) => item.itemId === "copper-cable")!;
  assert.equal(cable.beltsRequired, 2);
  assert.equal(cable.fullBelts, 2);
  assert.equal(cable.lastBeltUtilizationPercent, 100);
});

test("mining productivity reduces drills needed per belt", () => {
  assert.equal(calculateRatioLab(15, 2, 0.5, 0).drillsPerBelt, 30);
  assert.equal(calculateRatioLab(15, 2, 0.5, 50).drillsPerBelt, 20);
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
