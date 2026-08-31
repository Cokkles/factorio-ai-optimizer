# Factorio AI Companion

A local-first desktop companion for Factorio production planning, ratio
analysis, explainable natural-language requests, and future live factory
optimization.

Version 0.8.13 adds deterministic blueprint production insight: configured
recipe supply and demand, external-flow classification, evidence-linked
capacity shortfalls, and conservative belt-demand context. It also includes the
recoverable editor, terrain-reference layer, and installed-game world artwork
delivered throughout Phase 8.

The mod writes one bounded snapshot through Factorio's documented
`script-output` API. The application does not continuously record, control
Factorio, read process memory, infer unsupported off-screen state, or send
captures/telemetry to an external language model in this phase.

## Project status

**Phase 8I is ready for Windows/Factorio acceptance testing.**

The repository contains a runnable local planner, deterministic engine,
conversational request layer, unified Blueprint Workspace, explicit factory
capture, recoverable Live Session, optional telemetry mod, redesigned interface, and branded
Tauri desktop shell. It does not yet construct a whole-factory live graph or
provide proactive alerts.

`main` is the authoritative tested project state;
users should not need to discover stacked implementation branches.

## Current capabilities

- optional Factorio 2.0 companion mod installed by an explicit desktop action;
- bounded local `script-output` transport with schema/protocol compatibility,
  size, freshness, stale-state, and reconnect handling;
- exact selected-entity prototype, type, position, direction, footprint,
  status, recipe, modules, power, circuit-disabled state, belt shape, and
  inserter endpoints when the game API exposes them;
- bounded research, production/consumption totals, train, alert, surface, and
  active-mod profile context;
- conservative comparison between current exact telemetry and recent supported
  tooltip OCR, preserving disagreements for review;
- user-triggered screen/window capture and screenshot file import;
- source-accurate drag-selected evidence regions, conservative visual cues, and
  local opt-in OCR with Factorio tooltip preprocessing;
- bounded tooltip recognition for supported machines, furnaces, mining
  entities, belts, inserters, poles, and operating/problem status labels;
- timestamped local observation history with retained crops, confidence,
  freshness, UI-scale/world-zoom calibration, and visible-region boundaries;
- packaged Windows GUI launch without a persistent blank console window;
- deterministic smelting-column, iron-gear, automation-science, and
  green-circuit blueprint generation;
- recipe, machine, module, fuel, input-flow, power, belt-capacity, and
  machine-count gates before placement;
- local blueprint recipe-flow balance with explicit external inputs and outputs,
  modeled shortfall evidence, and full-belt capacity comparisons;
- Phase 4 structural analysis and semantic round-trip validation applied to
  every generated exchange string;
- generated bill of materials, build order, installed capacity, utilization,
  footprint, assumptions, and deterministic generation ID;
- last-valid-blueprint recovery for invalid rates and unsupported layouts;
- branded copper/blue-slate interface with an explicit editable-versus-read-only
  contract, persistent density control, navigation registry, and future feature
  extension rail;
- installed-profile manifest schema, deterministic environment fingerprint,
  and normalized-profile readiness gate;
- repeatable Windows MSI/NSIS build script and GitHub Actions workflow;
- local Factorio exchange-string and raw JSON decoding;
- ordinary blueprints, nested blueprint books, upgrade planners, and
  deconstruction planners;
- semantics-preserving decode/re-encode checks with unknown-field retention;
- entity graphs covering legacy connections, neighbours, and Factorio 2.x wire
  tuples;
- bills of materials for entities, construction tiles, and requested items;
- profile-backed, explicitly unmodified production-capacity estimates;
- recipe, entity-category, bounds, schedule, and book summaries;
- diagnostics for invalid entities/directions, duplicate IDs, exact-center
  overlaps, dangling connections, profile mismatch, pole coverage, and open
  inserter endpoints;
- bounded input, decoded-size, nesting, and value-count safety limits;
- invalid blueprint input preserves the last successful analysis;
- natural-language product and production-rate extraction;
- items/second to items/minute conversion;
- one-full-belt requests using the explicitly selected belt tier;
- base Factorio 2.0 and initial Space Age profile selection;
- belt, assembler, furnace, expansion-margin, direct-module, and beacon
  constraint extraction;
- clarification when a product or rate is missing or ambiguous;
- explicit rejection of unsupported mod and oversized requests;
- evidence labels showing user-provided, retrieved, and assumed constraints;
- editable local player defaults for profile, belt, machines, margin, and
  explanation depth;
- direct user constraints always overriding saved defaults;
- deterministic plan explanations and calculation IDs;
- the complete Phase 2 recipe, module, beacon, fuel, power, and belt engine;
- 102 automated live-session, workspace, catalogue, telemetry, vision, generator, profile-import, blueprint, calculation,
  input-boundary, conversation, and data
  tests.

See [Phase 5 generator design](docs/PHASE_5_GENERATOR.md) for family contracts,
capacity semantics, validation gates, installed-profile foundation, and
explicit boundaries.

## Oversized-input repair

The reported `1000000001` blank-page case is now treated as an end-to-end UI
boundary defect, not only a calculator validation case.

- Numeric controls keep the raw text draft separate from the committed number.
- `0`, negative, blank, malformed, non-finite, and values above
  `1,000,000,000` cannot replace the last valid request.
- Target input no longer depends on native browser number-input coercion.
- Save Plan is disabled while a draft is invalid.
- A React recovery boundary prevents an unexpected render error from producing
  an unresponsive blank page.
- Regression coverage includes the exact value `1000000001` in both numeric
  draft and conversation paths.

## Update an existing Windows checkout

Stop the current development server with `Ctrl+C`, then run:

```powershell
cd C:\Users\Brian\factorio-ai-optimizer
git fetch origin
git switch main
git pull --ff-only
npm install
npm test
npm run dev
```

Open the Vite address, normally <http://localhost:1420>. Stop the server with
`Ctrl+C`.

If the folder is stored elsewhere, change only the first `cd` path.

## New Windows checkout

Install [Git for Windows](https://git-scm.com/download/win) and the current
[Node.js LTS](https://nodejs.org/), then run:

```powershell
git clone https://github.com/Cokkles/factorio-ai-optimizer.git
cd factorio-ai-optimizer
npm install
npm test
npm run dev
```

## Phase 7 acceptance test

The complete mod installation, handshake, exact entity-state, stale/restart,
vision-conflict, and optional-mod fallback matrix is in
[Phase 7 testing](docs/TESTING_PHASE_7.md).

## Phase 5 acceptance test

The complete checklist and exact expected results are in
[Phase 5 testing](docs/TESTING_PHASE_5.md). The short version is:

1. Open **Blueprint Lab** and confirm copper controls are unmistakably editable
   while blue-slate results are labeled read only.
2. Generate a 450/min steel-furnace iron smelting column and confirm 12
   furnaces, coal flow, 450/min capacity, and a passed validation gate.
3. Copy the string, import it into Factorio, and confirm recipes, belts,
   inserters, and direction.
4. Repeat with electric furnaces and confirm poles, 2.160 MW, and no coal.
5. Generate and import a gear line, automation science line, and 60/min green
   circuit cell.
6. Feed one generated string back through **Blueprint Analyzer** and confirm
   the bill, recipes, and semantic round trip.
7. Retest invalid and oversized input while the last valid result remains.
8. Run `npm test`; the full version `0.8.2` suite must pass (102 tests).

## Deterministic Phase 2 engine retained

- recursive recipe dependency expansion with shared-input aggregation;
- exact and whole-machine counts, utilization, and surplus capacity;
- yellow, red, blue, and initial Space Age turbo-belt calculations;
- direct speed, productivity, and efficiency modules at tiers 1–3;
- recipe-specific productivity eligibility and machine slot limits;
- Factorio 2.0 normal-beacon square-root diminishing returns;
- demand-weighted electric draw and installed capacity;
- burner-furnace capacity and coal demand at 4 MJ per coal;
- mining-productivity support in Ratio Lab;
- deterministic calculation keys and displayed modeling assumptions;
- saved plans in SQLite in desktop mode and local storage in browser preview.

The formulas remain documented in
[Phase 2 engine details](docs/PHASE_2_ENGINE.md).

## Run as a Windows desktop app

In addition to Node.js and Git, install the prerequisites in the
[official Tauri Windows guide](https://v2.tauri.app/start/prerequisites/):

- Microsoft C++ Build Tools with **Desktop development with C++**;
- Rust using the MSVC toolchain;
- Microsoft Edge WebView2 Runtime, normally already installed on Windows 10/11.

Then run:

```powershell
npm install
npm test
npm run tauri dev
```

Build a verified installer with:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

Tauri writes Windows bundles under `src-tauri\target\release\bundle`.

## Verification commands

```powershell
npm test
npm run typecheck
npm run build
```

## Conversational reliability boundary

The parser may interpret only supported constraints. It must not perform
production arithmetic itself.

```text
Player text
  → local intent and constraint parser
  → clarification or validated PlanRequest
  → versioned Factorio profile
  → deterministic calculator
  → evidence-backed plan and explanation
```

The parser asks rather than guesses when:

- no supported product is identifiable;
- the request says only “circuits” or “science”;
- no rate or explicit current-plan reference is provided;
- an installed mod or mod pack would be required;
- a numeric constraint is outside supported bounds.

Saved player defaults are retrieved assumptions. They are visible, editable,
clearable, and never outrank a direct instruction in the current request.

## Accuracy boundary

The bundled profiles remain intentionally curated subsets. The base profile
covers common Nauvis production through chemical science and processing units.
The initial Space Age profile adds unstacked turbo-belt capacity. It does not
yet include a complete prototype import, planet-only production, quality,
recycling, belt stacking, inserter throughput, pipe-network throughput, train
capacity, spatial beacon sharing, or mod overrides.

Phase 3 language support is intentionally deterministic and limited to the
supported vocabulary documented in `docs/PHASE_3_CONVERSATION.md`. It is not a
general chatbot or a model-backed interpretation service. Unsupported products
remain unavailable or are labeled external inputs; the application does not
guess.

## Source references

The deterministic implementation was checked against the official Factorio
Wiki documentation for [transport-belt throughput](https://wiki.factorio.com/Transport_belts/Physics),
[modules](https://wiki.factorio.com/Module),
[productivity restrictions](https://wiki.factorio.com/Productivity_module),
[beacon transmission](https://wiki.factorio.com/Beacon), and
[efficiency's 20% power floor](https://wiki.factorio.com/Efficiency_module).

The blueprint codec follows the official
[blueprint string format](https://wiki.factorio.com/Blueprint_string_format)
and the Factorio runtime concepts for
[BlueprintEntity](https://lua-api.factorio.com/latest/concepts/BlueprintEntity.html)
and [BlueprintWire](https://lua-api.factorio.com/latest/concepts/BlueprintWire.html).
The codec preserves data independently of whether the current analyzer
understands each field.

## Core principles

- Local-first and privacy-conscious
- Advisory behavior; no unattended gameplay control
- Versioned data and deterministic math establish correctness
- Evidence remains separate from interpretation
- Unknown, stale, conflicting, and unsupported states remain explicit
- Player preferences are editable and never presented as universal truth
- Every important conclusion is explainable, disputable, and revisable

## Documentation map

Start here:

- [Project Charter](docs/PROJECT_CHARTER.md) — mission, scope, subsystems,
  success criteria, and governance
- [Product and System Requirements](docs/REQUIREMENTS.md) — normative behavior
  for data, calculations, blueprints, vision, telemetry, and recommendations
- [Architecture](docs/ARCHITECTURE.md) — reliability boundaries and current
  component ownership
- [Phase Specifications](docs/PHASE_SPECIFICATIONS.md) — complete Phase 0–11
  deliverables and exit conditions
- [Roadmap](docs/ROADMAP.md) — current status and immediate build order
- [Data, Sources, and Provenance](docs/DATA_AND_SOURCES.md) — source priority,
  profile records, import policy, and current data limits
- [Safety, Privacy, and Integration](docs/SAFETY_PRIVACY.md) — allowed inputs,
  prohibited actions, retention, and external-AI boundary
- [Evaluation, Disputes, and Corrections](docs/EVALUATION_AND_DISPUTES.md) — test
  layers, release gates, and correction workflow
- [Windows Setup and Testing](docs/SETUP_AND_TESTING.md) — clean installation,
  updates, desktop prerequisites, and acceptance tests
- [Development and Governance](docs/DEVELOPMENT_GOVERNANCE.md) — branch, review,
  schema, evidence, and repository policies

Implemented-phase technical references:

- [Phase 2 Engine](docs/PHASE_2_ENGINE.md)
- [Phase 2 Acceptance Tests](docs/TESTING_PHASE_2.md)
- [Phase 3 Conversation Layer](docs/PHASE_3_CONVERSATION.md)
- [Phase 3 Acceptance Tests](docs/TESTING_PHASE_3.md)
- [Phase 4 Blueprint Parser and Analyzer](docs/PHASE_4_BLUEPRINTS.md)
- [Phase 4 Acceptance Tests](docs/TESTING_PHASE_4.md)
- [Phase 5 Blueprint Generator](docs/PHASE_5_GENERATOR.md)
- [Phase 5 Acceptance Tests](docs/TESTING_PHASE_5.md)
- [Phase 6 Manual Factory Vision](docs/PHASE_6_VISION.md)
- [Phase 6 Acceptance Tests](docs/TESTING_PHASE_6.md)
- [Phase 7 Companion Telemetry](docs/PHASE_7_TELEMETRY.md)
- [Phase 7 Acceptance Tests](docs/TESTING_PHASE_7.md)
- [Interface Design System](docs/DESIGN_SYSTEM.md)
- [Windows Desktop Preview](docs/WINDOWS_DESKTOP.md)
- [Verification Record](docs/VERIFICATION.md)

## Repository layout

```text
src/
  components/      Planner, blueprint, vision, telemetry, ratio, and saved UI
  core/            Data, calculator, conversation, blueprint, telemetry, tests
  integrations/    Narrow native telemetry command adapter
  storage/         Saved-plan and editable-preference persistence
src-tauri/         Native Tauri application shell
factorio-mod/      Optional read-only Factorio 2.0 companion telemetry mod
docs/              Charter, requirements, architecture, phases, safety, data,
                   evaluation, setup, formulas, and acceptance testing
```

## Data boundary

Git stores source code, schemas, documentation, citations, and small synthetic
fixtures. Normal screenshots, saves, telemetry, private blueprint libraries,
recordings, credentials, and external-model payloads remain in configured local
storage and are not committed.

## Safety boundary

Phase 7 remains read-only relative to Factorio. Future game integration must
preserve the explicit flow: **observe → analyze → preview → player approval**.
