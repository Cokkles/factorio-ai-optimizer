# Factorio AI Optimizer — Phase 1 Desktop Foundation

This development branch contains the complete Phase 1 desktop prototype as a verified source bundle.

## Included

- Tauri 2 desktop shell
- React 19 + TypeScript interface
- Deterministic recursive production-chain calculator
- Machine, furnace, belt, module, power, utilization, and surplus-margin calculations
- Vanilla 2.0 and initial Space Age profiles
- Production graph, machine table, raw-material totals, warnings, Ratio Lab, saved plans, and local advisor actions
- SQLite persistence in desktop mode with browser local-storage fallback
- Eight Node regression tests
- Architecture, roadmap, and verification documentation

## Extract the source on Windows

```powershell
.\setup-phase1.ps1
cd phase1-workspace\factorio-ai-optimizer
```

You may also extract `factorio-ai-optimizer-phase1.tar.gz` manually. Its SHA-256 checksum is recorded in `SHA256SUMS.txt`.

## Install and run

Install Node.js LTS, Rust using the MSVC toolchain, Microsoft C++ Build Tools with **Desktop development with C++**, Git, and WebView2. Then run:

```powershell
npm install
npm run test
npm run dev
npm run tauri dev
```

Build the Windows installer with:

```powershell
npm run tauri build
```

The installer artifacts will be under `src-tauri\target\release\bundle\`.

## Verification completed in the build environment

The deterministic core passed all eight regression tests. The environment lacked Rust and could not access its package registry, so the final frontend dependency build and Windows-native Tauri bundle must be run after installation on the Windows test machine.

Phase 1 is read-only relative to Factorio. Blueprint parsing, screen capture, game telemetry, voice, overlays, and direct game actions are intentionally deferred.
