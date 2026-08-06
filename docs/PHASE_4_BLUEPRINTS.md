# Phase 4 blueprint parser and analyzer

## Purpose

Phase 4 makes imported Factorio artifacts inspectable before Phase 5 attempts
to generate layouts. Blueprint content is evidence supplied by the player. The
codec preserves that evidence; analyzers derive bounded claims from it.

## Supported containers

- ordinary `blueprint` roots;
- recursively nested `blueprint_book` roots;
- standalone or book-contained `upgrade_planner` records;
- standalone or book-contained `deconstruction_planner` records;
- Factorio exchange strings using format byte `0`;
- uncompressed JSON, which Factorio 2.x can also import.

The current release stores the decoded document as a loss-preserving JSON tree.
Entity-specific fields that are not modeled remain present when re-encoded.

## Codec pipeline

Exchange strings use the documented Factorio sequence:

1. require format byte `0`;
2. base64-decode the remaining body;
3. zlib-inflate the body;
4. decode strict UTF-8;
5. parse JSON;
6. require exactly one supported root;
7. preserve the complete tree;
8. serialize JSON, zlib-deflate at level 9, base64-encode, and prepend `0`;
9. decode the new string and compare canonical object keys while preserving
   array order.

The byte-for-byte string can legitimately change because JSON key ordering and
compression output are not the semantic contract. The decoded tree must remain
semantically equivalent.

## Decode safety limits

| Boundary | Limit |
|---|---:|
| Source input | 2,000,000 UTF-8 bytes |
| Inflated JSON | 20,000,000 bytes |
| JSON nesting | 40 levels |
| JSON values | 250,000 nodes |

Malformed input returns a typed, user-facing error. The Blueprint Analyzer
retains the last successful report and never commits a partially decoded tree.

## Analysis report

Each blueprint section produces:

- entity nodes with number, prototype, position, direction, quality, recipe,
  and category;
- explicit graph edges from legacy neighbours/connections and 2.x wire tuples;
- center-coordinate bounds;
- entity-category counts;
- schedule and tile counts;
- a bill of materials;
- configured-recipe summaries;
- profile-backed unmodified production estimates;
- diagnostics with severity, stable code, blueprint path, and entity numbers.

Book-level reports aggregate counts and materials without discarding each
section's path or analysis.

## Bill of materials contract

Placed entities are counted by the item that places them when a known override
exists, otherwise by prototype name. Construction tiles are counted
separately. Entity insert plans are counted for both legacy item-count objects
and Factorio 2.x `BlueprintInsertPlan` records, including quality labels.

Each row states its evidence basis:

- `profile-backed`: known to the selected curated data profile;
- `prototype-name`: inferred from the blueprint prototype name;
- `derived-request`: counted from an entity insert plan.

The prototype importer planned in the data track will replace remaining
prototype-name assumptions with exact installed-profile item-to-place records.

## Production estimates

An estimate is emitted only when both the entity machine and configured recipe
exist in the selected profile and the machine supports the recipe category.
The calculation is:

```text
unmodified output/min = machine count × crafting speed × 60
                        ÷ recipe seconds × recipe output
```

Inputs use the same craft rate. These are not live-throughput claims. Direct
modules, beacon geometry, quality, ingredient delivery, inserter throughput,
fluids, power availability, and output blocking are not applied in Phase 4.

## Diagnostics

Phase 4 can establish:

- structurally invalid entity records;
- invalid Factorio 2.x direction values;
- duplicate entity numbers;
- explicit connections referencing missing entities;
- entities sharing the exact same center position;
- known Space Age entities selected under the base profile;
- recipes absent from the selected curated profile;
- selected-profile electric machines outside modeled vanilla pole supply
  squares;
- inserter pickup/drop endpoints that do not land on another included entity.

Open inserter endpoints are informational because connections beyond a
blueprint boundary are often intentional. Exact-center overlap is deliberately
narrow: full collision masks cannot be inferred safely without installed
prototype geometry.

## Explicit boundaries

Phase 4 does not yet prove:

- complete technology/research availability;
- mod-prototype compatibility;
- arbitrary collision masks or buildability by surface;
- complete belt, underground-belt, splitter, loader, inserter, pipe, heat,
  train, circuit, or logistic-network behavior;
- beacon coverage, module effects, quality, or measured throughput;
- that a structurally valid blueprint achieves its intended rate in game.

Unknown fields survive round trips. Unsupported mechanical conclusions remain
unknown instead of being guessed.

## Sources

- [Official blueprint string format](https://wiki.factorio.com/Blueprint_string_format)
- [Factorio BlueprintEntity runtime concept](https://lua-api.factorio.com/latest/concepts/BlueprintEntity.html)
- [Factorio BlueprintWire runtime concept](https://lua-api.factorio.com/latest/concepts/BlueprintWire.html)
- [Factorio BlueprintInsertPlan runtime concept](https://lua-api.factorio.com/latest/concepts/BlueprintInsertPlan.html)
- [Factorio BlueprintSchedule runtime concept](https://lua-api.factorio.com/latest/concepts/BlueprintSchedule.html)
