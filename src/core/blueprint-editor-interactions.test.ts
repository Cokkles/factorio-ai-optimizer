import assert from "node:assert/strict";
import test from "node:test";
import {
  createDragPlacements,
  mergeEditorSelection,
  selectionInMarquee,
} from "./blueprint-editor-interactions.ts";

test("drag placement follows Factorio cardinal direction and respects footprints", () => {
  assert.deepEqual(
    createDragPlacements(
      "transport-belt",
      { x: 0.5, y: 0.5 },
      { x: 3.5, y: 1.5 },
    ),
    [
      { x: 0.5, y: 0.5, direction: 4 },
      { x: 1.5, y: 0.5, direction: 4 },
      { x: 2.5, y: 0.5, direction: 4 },
      { x: 3.5, y: 0.5, direction: 4 },
    ],
  );
  assert.deepEqual(
    createDragPlacements(
      "assembling-machine-2",
      { x: 1.5, y: 1.5 },
      { x: 1.5, y: 8.5 },
    ),
    [
      { x: 1.5, y: 1.5, direction: 8 },
      { x: 1.5, y: 4.5, direction: 8 },
      { x: 1.5, y: 7.5, direction: 8 },
    ],
  );
});

test("marquee selection and additive toggling are deterministic", () => {
  const centers = [
    { entityNumber: 1, x: 0, y: 0 },
    { entityNumber: 2, x: 5, y: 5 },
  ];
  assert.deepEqual(
    selectionInMarquee(centers, { x: 2, y: 2 }, { x: -1, y: -1 }),
    [1],
  );
  assert.deepEqual(mergeEditorSelection([1, 3], [1, 2], true), [3, 2]);
  assert.deepEqual(mergeEditorSelection([1], [2, 2], false), [2]);
});
