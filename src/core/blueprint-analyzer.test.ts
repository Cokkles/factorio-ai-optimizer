import assert from "node:assert/strict";
import test from "node:test";
import { analyzeBlueprint } from "./blueprint-analyzer.ts";
import { encodeBlueprint } from "./blueprint-codec.ts";
import { FACTORIO_2_0_66_VERSION, SAMPLE_BLUEPRINT_BOOK, SAMPLE_CIRCUIT_BLUEPRINT } from "./blueprint-fixtures.ts";
import type { BlueprintDocument } from "./blueprint-types.ts";

test("analyzer reports entities, graph, materials, recipe, version, and round trip", () => {
  const report = analyzeBlueprint(encodeBlueprint(SAMPLE_CIRCUIT_BLUEPRINT), "factorio-2-base");
  assert.equal(report.label, "Phase 4 circuit cell");
  assert.equal(report.version.display, "2.0.66.0");
  assert.equal(report.blueprintCount, 1);
  assert.equal(report.totalEntities, 6);
  assert.equal(report.totalTiles, 2);
  assert.equal(report.roundTrip.semanticallyEquivalent, true);
  assert.equal(report.sections[0]!.graph.nodes.length, 6);
  assert.equal(report.sections[0]!.graph.edges.length, 1);
  assert.deepEqual(report.sections[0]!.recipes, [{ recipeId: "electronic-circuit", machineCount: 1, knownToProfile: true }]);
  assert.match(report.purpose, /electronic-circuit/);
});

test("bill of materials includes placed entities, tiles, and 2.x insert plans", () => {
  const report = analyzeBlueprint(JSON.stringify(SAMPLE_CIRCUIT_BLUEPRINT), "factorio-2-base");
  const byId = Object.fromEntries(report.billOfMaterials.map((entry) => [entry.itemId, entry.count]));
  assert.equal(byId["assembling-machine-2"], 1);
  assert.equal(byId["medium-electric-pole"], 2);
  assert.equal(byId["transport-belt"], 2);
  assert.equal(byId["speed-module"], 2);
  assert.equal(byId.concrete, 2);
});

test("profile-backed production estimates remain explicitly unmodified", () => {
  const report = analyzeBlueprint(JSON.stringify(SAMPLE_CIRCUIT_BLUEPRINT), "factorio-2-base");
  const estimate = report.sections[0]!.productionEstimates[0]!;
  assert.equal(estimate.recipeId, "electronic-circuit");
  assert.equal(estimate.machineId, "assembling-machine-2");
  assert.equal(estimate.unmodifiedCapacityPerMinute, 90);
  assert.deepEqual(estimate.inputsPerMinute, { "copper-cable": 270, "iron-plate": 90 });
  assert.equal(estimate.basis, "profile-backed-unmodified");
});

test("production insight reports internal recipe shortfalls and conservative belt context", () => {
  const document: BlueprintDocument = { blueprint: { item: "blueprint", entities: [
    { entity_number: 1, name: "assembling-machine-2", position: { x: 0, y: 0 }, recipe: "copper-cable" },
    { entity_number: 2, name: "assembling-machine-2", position: { x: 4, y: 0 }, recipe: "electronic-circuit" },
    { entity_number: 3, name: "transport-belt", position: { x: 2, y: 0 } }
  ] } };
  const report = analyzeBlueprint(JSON.stringify(document), "factorio-2-base");
  const summary = report.sections[0]!.productionSummary;
  const cable = summary.flows.find((entry) => entry.itemId === "copper-cable")!;
  assert.equal(summary.configuredMachineCount, 2);
  assert.equal(summary.belt?.id, "transport-belt");
  assert.equal(summary.belt?.source, "most-used-in-blueprint");
  assert.equal(cable.producedPerMinute, 180);
  assert.equal(cable.consumedPerMinute, 270);
  assert.equal(cable.status, "shortfall");
  assert.equal(cable.fullBelts, 0.3);
  assert.deepEqual(cable.producerEntityNumbers, [1]);
  assert.deepEqual(cable.consumerEntityNumbers, [2]);
  assert.ok(report.diagnostics.some((entry) => entry.code === "modeled-capacity-shortfall" && entry.entityNumbers?.includes(2)));
});

test("production insight distinguishes balanced flow, external inputs, and external outputs", () => {
  const document: BlueprintDocument = { blueprint: { item: "blueprint", entities: [
    { entity_number: 1, name: "assembling-machine-2", position: { x: 0, y: 0 }, recipe: "copper-cable" },
    { entity_number: 2, name: "assembling-machine-2", position: { x: 4, y: 0 }, recipe: "copper-cable" },
    { entity_number: 3, name: "assembling-machine-2", position: { x: 8, y: 0 }, recipe: "copper-cable" },
    { entity_number: 4, name: "assembling-machine-2", position: { x: 12, y: 0 }, recipe: "electronic-circuit" },
    { entity_number: 5, name: "assembling-machine-2", position: { x: 16, y: 0 }, recipe: "electronic-circuit" }
  ] } };
  const flows = analyzeBlueprint(JSON.stringify(document), "factorio-2-base").sections[0]!.productionSummary.flows;
  assert.equal(flows.find((entry) => entry.itemId === "copper-cable")?.status, "balanced");
  assert.equal(flows.find((entry) => entry.itemId === "iron-plate")?.status, "external-input");
  assert.equal(flows.find((entry) => entry.itemId === "electronic-circuit")?.status, "external-output");
});

test("machines without configured recipes are explicit rather than silently modeled", () => {
  const document: BlueprintDocument = { blueprint: { item: "blueprint", entities: [
    { entity_number: 1, name: "assembling-machine-2", position: { x: 0, y: 0 } },
    { entity_number: 2, name: "steel-furnace", position: { x: 4, y: 0 } }
  ] } };
  const report = analyzeBlueprint(JSON.stringify(document), "factorio-2-base");
  assert.equal(report.sections[0]!.productionSummary.unconfiguredCraftingMachineCount, 1);
  assert.ok(report.diagnostics.some((entry) => entry.code === "unconfigured-production-machines" && entry.entityNumbers?.[0] === 1));
});

test("nested books count blueprints, books, and planners without flattening away paths", () => {
  const report = analyzeBlueprint(encodeBlueprint(SAMPLE_BLUEPRINT_BOOK), "factorio-2-base");
  assert.equal(report.rootKind, "blueprint_book");
  assert.equal(report.bookCount, 2);
  assert.equal(report.blueprintCount, 2);
  assert.equal(report.plannerCount, 1);
  assert.equal(report.totalEntities, 8);
  assert.equal(report.sections.length, 2);
  assert.ok(report.sections.every((section) => section.path.startsWith("$/blueprint_book")));
});

test("duplicate ids, exact overlaps, dangling wires, and invalid directions are diagnosed", () => {
  const document: BlueprintDocument = {
    blueprint: {
      item: "blueprint", version: FACTORIO_2_0_66_VERSION,
      entities: [
        { entity_number: 1, name: "transport-belt", position: { x: 0, y: 0 }, direction: 16, neighbours: [99] },
        { entity_number: 1, name: "inserter", position: { x: 0, y: 0 } }
      ]
    }
  };
  const codes = analyzeBlueprint(JSON.stringify(document), "factorio-2-base").diagnostics.map((diagnostic) => diagnostic.code);
  assert.ok(codes.includes("duplicate-entity-number"));
  assert.ok(codes.includes("exact-position-overlap"));
  assert.ok(codes.includes("dangling-wire"));
  assert.ok(codes.includes("invalid-direction"));
});

test("electric machines outside pole supply are reported", () => {
  const document: BlueprintDocument = { blueprint: { item: "blueprint", entities: [{ entity_number: 1, name: "assembling-machine-2", position: { x: 0, y: 0 }, recipe: "iron-gear-wheel" }] } };
  const report = analyzeBlueprint(JSON.stringify(document), "factorio-2-base");
  assert.ok(report.diagnostics.some((diagnostic) => diagnostic.code === "unpowered-machine" && diagnostic.entityNumbers?.[0] === 1));
});

test("base profile flags Space Age entities without rejecting preserved content", () => {
  const document: BlueprintDocument = { blueprint: { item: "blueprint", entities: [{ entity_number: 1, name: "turbo-transport-belt", position: { x: 0, y: 0 } }] } };
  const base = analyzeBlueprint(JSON.stringify(document), "factorio-2-base");
  const spaceAge = analyzeBlueprint(JSON.stringify(document), "factorio-2-space-age");
  assert.ok(base.diagnostics.some((diagnostic) => diagnostic.code === "profile-mismatch"));
  assert.equal(spaceAge.diagnostics.some((diagnostic) => diagnostic.code === "profile-mismatch"), false);
  assert.equal(base.roundTrip.semanticallyEquivalent, true);
});

test("standalone planners are accepted and explained", () => {
  const document: BlueprintDocument = { deconstruction_planner: { item: "deconstruction-planner", label: "Trees only", settings: { entity_filters: [{ name: "tree-01", index: 1 }] } } };
  const report = analyzeBlueprint(JSON.stringify(document), "factorio-2-base");
  assert.equal(report.rootKind, "deconstruction_planner");
  assert.equal(report.plannerCount, 1);
  assert.match(report.purpose, /deconstruction planner/);
  assert.equal(report.roundTrip.semanticallyEquivalent, true);
});
