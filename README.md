# Factorio AI Optimizer

A local-first desktop companion for Factorio production planning, ratio analysis,
and future live factory optimization.

Version 0.2.0 completes the deterministic Phase 2 engine for the supported,
curated Factorio 2.0 recipe subset. The application does not claim to see or
control Factorio. It turns explicit inputs into reproducible calculations and
shows its assumptions and unsupported boundaries.

## Phase 2 capabilities

- recursive recipe dependency expansion with shared-input aggregation;
- target rate, expansion margin, exact machine count, whole-machine build count,
  utilization, and surplus capacity;
- yellow, red, blue, and initial Space Age turbo-belt calculations;
- full-belt count and average utilization across the required belts;
- direct speed, productivity, and efficiency modules at tiers 1–3;
- recipe-specific productivity eligibility and per-machine slot limits;
- normal-quality Factorio 2.0 beacon effects with square-root diminishing
  returns;
- demand-weighted expected electric draw and installed electric capacity;
- burner-furnace capacity and coal consumption at 4 MJ per coal;
- mining-productivity support in Ratio Lab;
- deterministic calculation keys for repeatable requests;
- inline numeric validation that preserves the last valid result;
- saved plans in SQLite in desktop mode and local storage in browser preview;
- 17 automated calculation and data-integrity tests.

See [Phase 2 engine details](docs/PHASE_2_ENGINE.md) for formulas, trust
boundaries, and design decisions.

## Update an existing Windows checkout

If you tested Phase 1 from this repository, open PowerShell and run:

```powershell
cd C:\Users\Brian\factorio-ai-optimizer
git fetch origin
git switch agent/phase-2-deterministic-engine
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
git switch agent/phase-2-deterministic-engine
npm install
npm test
npm run dev
```

Until the Phase 2 pull request is merged, switching to the Phase 2 branch is
required.

## Phase 2 acceptance test

The complete checklist is in [Phase 2 testing](docs/TESTING_PHASE_2.md). The
short version is:

1. Enter `0`, a negative value, clear the field, and enter a value above
   `1,000,000,000`. The planner must remain visible with an inline error and
   the last valid result.
2. Restore `900` items/minute and the default 10% margin. Confirm 990/min,
   11 circuit assemblers, 17 cable assemblers, 40 copper furnaces, and 27 iron
   furnaces.
3. Confirm coal appears with a steel furnace and disappears with an electric
   furnace for the electronic-circuit plan.
4. Exercise tier-3 direct modules and beacon settings. Confirm values recalculate
   and the evidence section explains beacon diminishing returns.
5. Open Ratio Lab, set mining productivity to 50%, and confirm a yellow belt
   requires 20 electric drills.
6. Save, reload, and delete a plan.
7. Run `npm test`; all 17 tests must pass.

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

## Accuracy boundary

The bundled profiles remain intentionally curated subsets. The base profile
covers common Nauvis production through chemical science and processing units.
The initial Space Age profile adds unstacked turbo-belt capacity. It does not
yet include a complete prototype import, planet-only production, quality,
recycling, belt stacking, inserter throughput, pipe-network throughput, train
capacity, or spatial beacon sharing.

Unsupported products remain unavailable or are labeled external inputs. The
application does not guess.

## Source references

The Phase 2 implementation was checked against the official Factorio Wiki
documentation for [transport-belt throughput](https://wiki.factorio.com/Transport_belts/Physics),
[modules](https://wiki.factorio.com/Module),
[productivity restrictions](https://wiki.factorio.com/Productivity_module),
[beacon transmission](https://wiki.factorio.com/Beacon), and
[efficiency's 20% power floor](https://wiki.factorio.com/Efficiency_module).
The repository still needs the Phase 1 planned prototype importer before it can
claim complete version-specific coverage.

## Repository layout

```text
src/
  components/      Planner, ratio, knowledge, saved-plan, and advisor UI
  core/            Versioned data, types, deterministic engine, and tests
  storage/         SQLite/local-storage persistence adapter
src-tauri/         Native Tauri application shell
docs/              Architecture, engine formulas, verification, and roadmap
```

## Safety boundary

Phase 2 is read-only relative to Factorio. Future game integration must preserve
the explicit flow: **observe → analyze → preview → player approval**.
