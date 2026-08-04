# Factorio AI Optimizer

A local-first desktop companion for Factorio production planning, ratio analysis,
and future live factory optimization.

Phase 1 is a working deterministic foundation. It does not claim to see or
control Factorio yet. Instead, it proves the data, calculation, evidence, UI,
and persistence boundaries that later screen analysis and telemetry will use.

## Included in v0.1.0

- Tauri 2 desktop shell with a React 19 and TypeScript interface
- Browser preview for fast testing before compiling the desktop shell
- Recursive production-chain calculator with shared-demand aggregation
- Machine, furnace, belt, module, power, utilization, and surplus calculations
- Curated Factorio 2.0 base and initial Space Age profiles
- Production plan, raw inputs, capacity warnings, and deterministic advisor
- Ratio Lab for mining-drill, belt, and furnace sanity checks
- Saved plans in SQLite in desktop mode, with local-storage browser fallback
- Automated calculator and data-integrity regression tests

The source is stored normally in this repository. There is no nested archive or
extraction step.

## Quickest Windows test: browser preview

This path tests the calculator and interface without installing Rust.

1. Install [Git for Windows](https://git-scm.com/download/win) and the current
   [Node.js LTS](https://nodejs.org/).
2. Open PowerShell and run:

   ```powershell
   git clone https://github.com/Cokkles/factorio-ai-optimizer.git
   cd factorio-ai-optimizer
   git switch agent/phase-1-desktop-foundation
   npm install
   npm test
   npm run dev
   ```

3. Open the local address shown by Vite, normally <http://localhost:1420>.
4. Stop it with `Ctrl+C`.

Until PR #1 is merged, the `git switch` command is required.

## Run as a Windows desktop app

In addition to Node.js and Git, install the prerequisites in the
[official Tauri Windows guide](https://v2.tauri.app/start/prerequisites/):

- Microsoft C++ Build Tools with **Desktop development with C++**
- Rust using the MSVC toolchain
- Microsoft Edge WebView2 Runtime (normally already installed on Windows 10/11)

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

Tauri writes Windows bundles under `src-tauri\target\release\bundle\`.

## Verification commands

```powershell
npm test
npm run typecheck
npm run build
```

## Accuracy boundary

The bundled profiles are intentionally curated subsets. The base profile covers
common Nauvis chains through chemical science and processing units. The initial
Space Age profile adds turbo-belt capacity but does not yet model planet-only
machines, recipes, quality, belt stacking research, or recycling. Unsupported
items remain external inputs or unavailable; the application does not guess.

Every plan distinguishes:

- versioned profile facts;
- deterministic calculations;
- warnings and explicit assumptions;
- features that are not yet modeled.

## Repository layout

```text
src/
  components/      Planner, ratio, knowledge, saved-plan, and advisor UI
  core/            Versioned data, types, calculator, and tests
  storage/         SQLite/local-storage persistence adapter
src-tauri/         Native Tauri application shell
docs/              Architecture, verification, and roadmap
```

## Safety boundary

Phase 1 is read-only relative to Factorio. Future game integration should
preserve the explicit flow: **observe → analyze → preview → player approval**.
