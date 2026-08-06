import type { BlueprintDocument } from "./blueprint-types.ts";

export const FACTORIO_2_0_66_VERSION = Number((2n << 48n) | (66n << 16n));

// Public one-belt export published in the official Factorio 0.17 changelog/wiki.
// It verifies compatibility with an actual game-produced exchange string while
// the larger fixture below exercises the modern 2.x fields deterministically.
export const OFFICIAL_WIKI_BLUEPRINT_STRING = "0eNp1jtEKwjAMRX9l5rnCxkShvyIi3YxboU1Lm4lj9N9N54sv5iFwL/eeZIPBLRiTJQa9gR0DZdDXDbKdyLjq8RoRNFhGDwrI+Ko4GcoxJD4O6BiKAksPfIPuyk0BElu2+CXtYr3T4gdMEvjHUBBDllqgelVQrYJVdqnE/br+eVaBM1ITb0bnQvNMwTc8YzPOhiZ0YTpI5oUp78BL33YnmbY/l/IBb4pSQQ==";

export const SAMPLE_CIRCUIT_BLUEPRINT: BlueprintDocument = {
  blueprint: {
    item: "blueprint",
    label: "Phase 4 circuit cell",
    description: "Synthetic, sanitized fixture modeled on an ordinary in-game Factorio 2.x export.",
    version: FACTORIO_2_0_66_VERSION,
    icons: [{ signal: { type: "item", name: "electronic-circuit" }, index: 1 }],
    entities: [
      {
        entity_number: 1,
        name: "assembling-machine-2",
        position: { x: 0, y: 0 },
        recipe: "electronic-circuit",
        items: [{ id: { name: "speed-module", quality: "normal" }, items: { in_inventory: [{ inventory: 4, stack: 0, count: 2 }] } }],
        quality: "normal",
        future_extension: { preserved: true }
      },
      { entity_number: 2, name: "medium-electric-pole", position: { x: 2, y: 0 }, wires: [[2, 5, 6, 5]] },
      { entity_number: 3, name: "inserter", position: { x: 0, y: 2 }, direction: 0 },
      { entity_number: 4, name: "transport-belt", position: { x: 0, y: 3 }, direction: 0 },
      { entity_number: 5, name: "transport-belt", position: { x: 0, y: 4 }, direction: 0 },
      { entity_number: 6, name: "medium-electric-pole", position: { x: 6, y: 0 }, wires: [[2, 5, 6, 5]] }
    ],
    tiles: [
      { name: "concrete", position: { x: 0, y: 0 } },
      { name: "concrete", position: { x: 0, y: 1 } }
    ],
    tags: { fixture: "phase-4", sanitized: true }
  }
};

export const SAMPLE_BLUEPRINT_BOOK: BlueprintDocument = {
  blueprint_book: {
    item: "blueprint-book",
    label: "Phase 4 mixed book",
    active_index: 0,
    version: FACTORIO_2_0_66_VERSION,
    blueprints: [
      { index: 0, blueprint: SAMPLE_CIRCUIT_BLUEPRINT.blueprint! },
      {
        index: 1,
        blueprint_book: {
          item: "blueprint-book",
          label: "Nested utilities",
          active_index: 0,
          version: FACTORIO_2_0_66_VERSION,
          blueprints: [
            {
              index: 0,
              blueprint: {
                item: "blueprint",
                label: "Pipe pair",
                version: FACTORIO_2_0_66_VERSION,
                entities: [
                  { entity_number: 1, name: "pipe", position: { x: 0, y: 0 } },
                  { entity_number: 2, name: "pipe", position: { x: 1, y: 0 } }
                ]
              }
            },
            {
              index: 1,
              upgrade_planner: {
                item: "upgrade-planner",
                label: "Yellow to red",
                version: FACTORIO_2_0_66_VERSION,
                settings: { mappers: [{ index: 0, from: { type: "entity", name: "transport-belt" }, to: { type: "entity", name: "fast-transport-belt" } }] }
              }
            }
          ]
        }
      }
    ]
  }
};
