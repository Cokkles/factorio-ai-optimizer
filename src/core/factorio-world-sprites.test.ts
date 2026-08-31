import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { factorioWorldSpriteSpecs, worldSpriteRotation } from "./factorio-world-sprites.ts";
import { vanillaEntityCatalogue } from "./entity-catalogue.ts";

test("every curated entity has a separate installed-game world sprite specification", () => {
  assert.deepEqual(
    vanillaEntityCatalogue.filter((entity) => !factorioWorldSpriteSpecs[entity.name]).map((entity) => entity.name),
    [],
  );
  for (const spec of Object.values(factorioWorldSpriteSpecs)) {
    assert.ok(spec.layers.length > 0);
    for (const sprite of spec.layers) {
      assert.match(sprite.path, /^base\/graphics\/entity\//);
      assert.ok(sprite.width > 0 && sprite.height > 0);
      assert.doesNotMatch(sprite.path, /graphics\/icons\//);
    }
  }
});

test("world sprite rotation is relative to the source artwork direction", () => {
  assert.equal(worldSpriteRotation(0), 0);
  assert.equal(worldSpriteRotation(4), Math.PI / 2);
  assert.equal(worldSpriteRotation(0, 4), -Math.PI / 2);
});

test("native crop request fixture stays synchronized with the TypeScript catalogue", () => {
  const fixture = JSON.parse(readFileSync(new URL("./factorio-world-sprite-requests.json", import.meta.url), "utf8"));
  const generated = Object.entries(factorioWorldSpriteSpecs).flatMap(([name, spec]) => spec.layers.map((sprite, index) => ({
    key: `${name}:${index}`,
    spritePath: sprite.path,
    x: sprite.x ?? 0,
    y: sprite.y ?? 0,
    width: sprite.width,
    height: sprite.height,
  })));
  assert.deepEqual(fixture, generated);
});
