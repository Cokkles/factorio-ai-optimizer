import assert from "node:assert/strict";
import test from "node:test";
import { entityCatalogueByName, factorioWikiUrl, filterEntityCatalogue, snapEntityPosition, vanillaEntityCatalogue } from "./entity-catalogue.ts";

test("vanilla editor catalogue has unique safe local icon mappings", () => {
  assert.ok(vanillaEntityCatalogue.length >= 50);
  assert.equal(new Set(vanillaEntityCatalogue.map((item) => item.name)).size, vanillaEntityCatalogue.length);
  for (const item of vanillaEntityCatalogue) {
    assert.match(item.name, /^[a-z0-9-]+$/);
    assert.match(item.iconPath, /^base\/graphics\/icons\/[a-z0-9-]+\.png$/);
    assert.match(factorioWikiUrl(item), /^https:\/\/wiki\.factorio\.com\//);
  }
  assert.equal(entityCatalogueByName["assembling-machine-2"]?.width, 3);
  assert.equal(entityCatalogueByName["straight-rail"]?.iconPath, "base/graphics/icons/rail.png");
  assert.equal(entityCatalogueByName["curved-rail-a"]?.iconPath, "base/graphics/icons/rail.png");
  assert.equal(entityCatalogueByName["logistic-chest-passive-provider"]?.iconPath, "base/graphics/icons/passive-provider-chest.png");
  assert.equal(entityCatalogueByName["stone-wall"]?.iconPath, "base/graphics/icons/wall.png");
});

test("catalogue search covers labels, prototype names, and categories", () => {
  assert.ok(filterEntityCatalogue("assembler").some((item) => item.name === "assembling-machine-2"));
  assert.ok(filterEntityCatalogue("transport-belt").some((item) => item.name === "transport-belt"));
  assert.ok(filterEntityCatalogue("", "power").every((item) => item.category === "power"));
});

test("entity placement snaps to Factorio's footprint-aware tile lattice", () => {
  assert.deepEqual(snapEntityPosition("transport-belt", 2.1, 3.8), { x: 2.5, y: 3.5 });
  assert.deepEqual(snapEntityPosition("steel-furnace", 2.1, 3.8), { x: 2, y: 4 });
  assert.deepEqual(snapEntityPosition("boiler", 2.1, 3.8), { x: 2.5, y: 4 });
  assert.deepEqual(snapEntityPosition("boiler", 2.1, 3.8, 4), { x: 2, y: 3.5 });
});
