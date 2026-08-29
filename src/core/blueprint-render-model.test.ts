import assert from "node:assert/strict";
import test from "node:test";
import { blueprintRenderBounds, createBlueprintRenderModel, fitBlueprintCamera } from "./blueprint-render-model.ts";
import type { BlueprintEntity } from "./blueprint-types.ts";

const entities: BlueprintEntity[] = [
  { entity_number: 1, name: "assembling-machine-2", position: { x: 1.5, y: 2.5 }, direction: 4 },
  { entity_number: 2, name: "modded-widget", position: { x: 8, y: -1 } }
];

test("render model preserves world coordinates, selection, rotation, and safe fallbacks", () => {
  const model = createBlueprintRenderModel(entities, [1], { "assembling-machine-2": "data:image/png;base64,test" });
  assert.equal(model[0]?.selected, true);
  assert.equal(model[0]?.width, 3);
  assert.equal(model[0]?.footprintWidth, 3);
  assert.equal(model[0]?.rotation, Math.PI / 2);
  assert.equal(model[0]?.iconUrl, "data:image/png;base64,test");
  assert.equal(model[1]?.label, "Modded Widget");
  assert.equal(model[1]?.category, "other");
});

test("render bounds include rotated catalogue footprints", () => {
  const bounds = blueprintRenderBounds(createBlueprintRenderModel(entities, [], {}));
  assert.deepEqual(bounds, { minX: 0, minY: -1.5, maxX: 8.5, maxY: 4, width: 8.5, height: 5.5 });
  assert.equal(blueprintRenderBounds([]), null);
});

test("fit camera centers bounded blueprints without producing unsafe zoom", () => {
  assert.deepEqual(fitBlueprintCamera(null, 800, 600), { x: 0, y: 0, zoom: 1 });
  const camera = fitBlueprintCamera({ minX: 0, minY: 0, maxX: 16, maxY: 8, width: 16, height: 8 }, 800, 600);
  assert.deepEqual(camera, { x: 8, y: 4, zoom: 1.25 });
});
