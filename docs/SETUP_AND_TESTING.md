# Windows Setup, Update, and Acceptance Testing

This guide covers the current Phase 7 browser application and Tauri
desktop shell.

## Requirements

- Windows 10 or Windows 11
- Git for Windows
- Current Node.js LTS, including npm
- Factorio is not required for the automated tests or safe blueprint fixture

Confirm tools in PowerShell:

```powershell
git --version
node --version
npm --version
```

## New installation

```powershell
cd C:\Users\Brian
git clone https://github.com/Cokkles/factorio-ai-optimizer.git
cd factorio-ai-optimizer
npm install
npm test
npm run typecheck
npm run build
npm run dev
```

Open the address printed by Vite, normally:

```text
http://localhost:1420
```

Stop the server with `Ctrl+C`.

## Updating an existing installation

Stop the server, preserve any intentionally edited source files, then run:

```powershell
cd C:\Users\Brian\factorio-ai-optimizer
git switch main
git pull --ff-only
npm install
npm test
npm run dev
```

Saved browser plans, preferences, observation metadata, and retained evidence
crops use local browser/WebView storage and are not deleted by a normal Git
update. Desktop SQLite plan data remains separate from the source update.

## Optional desktop application

Install the official Tauri Windows prerequisites:

- Rust with the MSVC toolchain;
- Microsoft C++ Build Tools;
- **Desktop development with C++** workload;
- Microsoft Edge WebView2 Runtime.

Then run:

```powershell
npm run tauri dev
```

Build a verified installer:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

Bundles are written under:

```text
src-tauri\target\release\bundle
```

## Automated verification

```powershell
npm test
npm run typecheck
npm run build
```

For version `0.7.0`, the expected automated result is 88 passing tests.

For telemetry acceptance, continue with [Phase 7 testing](TESTING_PHASE_7.md).
For manual-vision regression, continue with [Phase 6 testing](TESTING_PHASE_6.md).
Phase 5 generation, Phase 4 analysis, and Phase 3 calculator/conversation
regression steps remain below.

## Phase 3 acceptance test

### Input recovery

Start from a valid 900/min electronic-circuit plan. Try these target drafts:

```text
0
-1
blank
not-a-number
1000000001
```

Expected:

- the planner remains visible;
- the last valid result remains available;
- an inline error explains the valid range;
- Save Plan is disabled;
- no refresh is required.

### Baseline deterministic plan

Use electronic circuits, 900/min, 10% margin, assembling machine 2, steel
furnace, yellow belt, and no modules/beacons.

Expected key results:

| Result | Expected |
|---|---:|
| Planned output | 990/min |
| Circuit assemblers | 11 |
| Cable assemblers | 17 |
| Copper furnaces | 40 |
| Iron furnaces | 27 |
| Copper ore | 1,485/min |
| Iron ore | 990/min |
| Coal | 89.1/min |

### Conversational request

Enter:

```text
I need 60 engines per minute with red belts and no margin
```

Expected:

| Result | Expected |
|---|---:|
| Product | Engine unit |
| Target | 60/min |
| Belt | Red |
| Engine assemblers | 14 |
| Total production machines | 40 |
| Iron ore | 540/min |
| Coal | 30.24/min |

### Rate conversion and clarification

Enter:

```text
Produce 15 green circuits per second with blue assemblers, electric furnaces, and no modules
```

Confirm conversion to 900/min and that coal disappears with electric furnaces.

Then enter `Plan circuits` and confirm the companion asks which circuit without
changing the plan. Enter `Plan green circuits` and confirm it asks for a rate.

### Space Age request

Enter:

```text
In Space Age make one full turbo belt of engines
```

Confirm the Space Age profile, turbo belt, 3,600/min target, and 3,960/min
planned output with the retained 10% margin.

### Persistence

1. Save a plan.
2. Save player defaults.
3. Refresh and reload the plan.
4. Confirm settings and defaults persist.
5. Override defaults explicitly in a request.
6. Delete the test plan and clear defaults.

## Troubleshooting

### `npm` is not recognized

Install Node.js LTS, close all PowerShell windows, open a new one, and confirm
`node --version` and `npm --version`.

### Port 1420 is already in use

Stop the earlier Vite process with `Ctrl+C`, or use the alternate address Vite
prints.

### Dependencies appear corrupted

Do not delete saved browser data. From the project folder, rerun:

```powershell
npm install
npm test
```

If npm reports a specific locked-file or permissions error, close development
servers and editors using the folder before retrying.

### Desktop build fails but browser preview works

Run the browser acceptance test first. Desktop compilation additionally depends
on Rust, MSVC C++ tools, and WebView2; verify the Tauri prerequisites separately.
