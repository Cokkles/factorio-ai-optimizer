# Factorio AI Optimizer

A local-first desktop companion for Factorio production planning, ratio
analysis, explainable natural-language requests, and future live factory
optimization.

Version 0.3.0 completes the first testable Phase 3 conversational planner. The
Companion converts supported player language into a structured `PlanRequest`;
the versioned data profile and deterministic calculation engine remain the
authority for every production result.

The application does not claim to see or control Factorio. It does not send
questions to an external language model in this phase.

## Phase 3 capabilities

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
- 33 automated calculation, input-boundary, conversation, and data tests.

See [Phase 3 conversation design](docs/PHASE_3_CONVERSATION.md) for the intent
schema, parsing boundary, evidence rules, preferences, and limitations.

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
git switch agent/phase-3-conversational-planner
git pull --ff-only
npm install
npm test
npm run dev
```

Open the Vite address, normally <http://localhost:1420>. Stop the server with
`Ctrl+C`.

If the folder is stored elsewhere, change only the first `cd` path. Until the
stacked Phase 1–3 pull requests are merged, switching to the Phase 3 branch is
required.

## New Windows checkout

Install [Git for Windows](https://git-scm.com/download/win) and the current
[Node.js LTS](https://nodejs.org/), then run:

```powershell
git clone https://github.com/Cokkles/factorio-ai-optimizer.git
cd factorio-ai-optimizer
git switch agent/phase-3-conversational-planner
npm install
npm test
npm run dev
```

## Phase 3 acceptance test

The complete checklist and exact expected results are in
[Phase 3 testing](docs/TESTING_PHASE_3.md). The short version is:

1. Enter `1000000001`, `0`, `-1`, blank text, and malformed text in Items /
   minute. The planner must remain visible with the last valid plan.
2. Ask: `I need 60 engines per minute with red belts and no margin`.
3. Confirm a 60/min engine plan, red belt, 14 engine assemblers, 540 iron
   ore/min, and 30.24 coal/min.
4. Ask for `15 green circuits per second` and confirm conversion to 900/min.
5. Ask for unspecified `circuits` and confirm the Companion asks which circuit
   rather than changing the plan.
6. Save current settings as player defaults, use them in a new request, then
   override them explicitly and clear them.
7. Refresh, load, and delete a saved production plan.
8. Run `npm test`; all 33 tests must pass.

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

Build an installer with:

```powershell
npm run tauri build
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

The conversational layer changes how requests are captured; it does not change
or supersede these underlying Factorio facts.

## Repository layout

```text
src/
  components/      Planner, Companion, ratio, knowledge, and saved-plan UI
  core/            Versioned data, calculator, input validation, parser, tests
  storage/         Saved-plan and editable-preference persistence
src-tauri/         Native Tauri application shell
docs/              Architecture, formulas, phase testing, and roadmap
```

## Safety boundary

Phase 3 is read-only relative to Factorio. Future game integration must preserve
the explicit flow: **observe → analyze → preview → player approval**.
