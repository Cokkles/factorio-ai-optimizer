# Phase 5 Blueprint Generator

## Purpose

Phase 5 converts a structured production request into a bounded Factorio
blueprint only when the companion can support the layout mechanically and
explain every important claim. The generator is deterministic: identical
requests and profile data produce the same document, exchange string, and
generation ID.

The language model and UI do not place entities directly. They select a
supported family and provide a validated request to the generator.

## Enabled layout families

| Family | Products | Mechanical pattern | Phase 5 status |
|---|---|---|---|
| Smelting column | Iron plate, copper plate, stone brick, steel plate | Input belt, furnace row, fuel lane when needed, output belt | Verified generator |
| Iron gear line | Iron gear wheel | Iron input, powered assembler row, output belt | Verified generator |
| Automation science line | Automation science pack | Mixed copper/gear input, powered assembler row, output belt | Verified generator |
| Green circuit cell | Electronic circuit | Copper input, cable row, mixed cable/iron transfer, circuit row, output | Verified generator |

The extension registry also names belt loading/unloading, mining rows, and
starter mall sections. Those entries remain disabled. They require installed
prototype records for inserter capacity, resource interaction, and broader
lane-routing validation. The application must never emit a speculative
blueprint merely because the navigation framework can display the family.

## Request contract

`BlueprintGenerationRequest` carries:

- selected profile;
- layout family and product;
- target items per minute;
- belt tier;
- assembler and furnace tiers;
- direct module and count;
- west-to-east or east-to-west flow;
- footprint preference extension field.

Numeric drafts stay separate from the committed request. Blank, malformed,
zero, negative, non-finite, and values above 1,000,000,000 do not replace the
last valid generated blueprint.

## Generation pipeline

```mermaid
flowchart TD
    A["Editable request"] --> B["Family and profile gate"]
    B --> C["Recipe capacity and machine count"]
    C --> D["Template placement and routing"]
    D --> E["Blueprint encoding"]
    E --> F["Phase 4 analysis"]
    F --> G{"All gates pass?"}
    G -->|Yes| H["Copyable blueprint and report"]
    G -->|No| I["Hold result and explain"]
```

The generator performs the following work in order:

1. Normalize the request against the selected curated profile.
2. Reject disabled families, unsupported products, incompatible machines,
   invalid module counts, and productivity-ineligible recipes.
3. Calculate recipe cycles, speed, productivity, installed capacity, machine
   count, external inputs, internal transfers, fuel, and electric power.
4. Enforce the Phase 5 block limit of 64 production machines.
5. Enforce one output belt and one external input-belt capacity for each block.
6. Place machines, belts, inserters, poles, recipes, modules, icons, and
   generator metadata through the intermediate document.
7. Encode the document with the Phase 4 codec.
8. Analyze the encoded string through the Phase 4 analyzer.
9. Require semantic round-trip equivalence, installed throughput at or above
   target, no blocking structural diagnostics, and unique entity identities.
10. Enable copying only after all gates pass.

## Capacity semantics

The report separates three values:

- **Target output** is the requested sustained rate.
- **Installed capacity** is the full calculated capacity of the placed
  production machines.
- **Utilization** is target divided by installed capacity.

The generator rounds production-machine counts upward. It does not claim the
factory will automatically regulate itself to the target; the utilization is a
planning claim that must be verified under sustained supply.

## Direction and coordinates

West-to-east templates are the canonical intermediate form. East-to-west
generation mirrors every entity position across the vertical axis and reverses
the transport-belt direction. This keeps layout generation deterministic and
reduces independent template variants.

## Green circuit transfer contract

The Phase 5 green-circuit cell contains both configured recipes:

- copper-cable assemblers receive copper plate from the outer input belt;
- cable is inserted onto the shared transfer belt;
- the transfer belt reserves one lane for generated cable and one lane for
  externally supplied iron plate;
- circuit assemblers receive both ingredients from the transfer belt;
- completed circuits leave on the output belt.

The report lists copper cable as an internal flow, while copper and iron plates
remain external flows.

## Evidence and validation output

Each result contains:

- Factorio exchange string;
- structured request and deterministic generation ID;
- expected output, installed capacity, utilization, and power;
- external, internal, and fuel flows;
- entity count and approximate center-bound footprint;
- Phase 4 analysis report and diagnostics;
- bill of materials including inserted modules;
- build order;
- assumptions and current modeling boundaries.

## Current explicit boundaries

- Inserter throughput is not yet calculated from installed prototype records.
  Templates use fast inserters and retain an in-game throughput test.
- Belt lane assignment is described but not simulated item-by-item.
- Terrain, water, cliffs, resource patches, neighboring entities, and research
  state do not exist in a blueprint string and remain placement-time checks.
- Complete collision masks, mod prototypes, alternate recipes, quality,
  stacking, Space Age machines, and surface conditions depend on the full
  installed-profile importer.
- Beacons are not generated in Phase 5 because their spatial sharing requires a
  more complete solver.
- Compact and expandable footprint policies are reserved schema values; the
  enabled template is the documented balanced layout.

## Installed-profile foundation

`src/core/profile-import.ts` defines a bounded schema-versioned handshake for a
future Factorio prototype exporter. It records:

- game version and expansion;
- export time;
- installed mod names, versions, and enabled state;
- recipe, machine, belt, and module counts;
- an optional normalized profile payload;
- a deterministic environment fingerprint.

A manifest without normalized prototype records identifies the environment but
cannot become a mechanical source. Curated calculations remain active and a
warning explains the missing records. This prevents a partial mod list from
silently changing production truth.

## Security and recovery

- Blueprint source, decoded JSON, installed-profile JSON, machine count, and
  numeric inputs have explicit limits.
- Invalid input never clears the last valid blueprint.
- Clipboard transfer occurs only after an explicit user action.
- No Factorio save, mod folder, clipboard, or process is scanned automatically.
- Generated blueprints are advisory and do not control the game.

## Source boundary

The document shape follows the official Factorio blueprint exchange format and
current BlueprintEntity structure. The generator intentionally keeps template
claims narrower than the full format so every emitted field can be inspected,
round-tripped, and tested.
