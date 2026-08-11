import assert from "node:assert/strict";
import test from "node:test";
import { entityCatalogueByName, factorioWikiUrl, filterEntityCatalogue, vanillaEntityCatalogue } from "./entity-catalogue.ts";

test("vanilla editor catalogue has unique safe local icon mappings", () => {
  assert.ok(vanillaEntityCatalogue.length >= 50);
  assert.equal(new Set(vanillaEntityCatalogue.map((item) => item.name)).size, vanillaEntityCatalogue.length);
  for (const item of vanillaEntityCatalogue) {
    assert.match(item.name, /^[a-z0-9-]+$/);
    assert.equal(item.iconPath, `base/graphics/icons/${item.name}.png`);
    assert.match(factorioWikiUrl(item), /^https:\/\/wiki\.factorio\.com\//);
  }
  assert.equal(entityCatalogueByName["assembling-machine-2"]?.width, 3);
});

test("catalogue search covers labels, prototype names, and categories", () => {
  assert.ok(filterEntityCatalogue("assembler").some((item) => item.name === "assembling-machine-2"));
  assert.ok(filterEntityCatalogue("transport-belt").some((item) => item.name === "transport-belt"));
  assert.ok(filterEntityCatalogue("", "power").every((item) => item.category === "power"));
});
