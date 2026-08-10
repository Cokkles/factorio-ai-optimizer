# Phase 7 Acceptance Testing

Phase 7 passes only after the automated gate, packaged Windows telemetry
reader, mod install/load, handshake, exact selection changes, stale/disconnect
handling, and Phase 6 fallback all succeed.

## 1. Update and validate

```powershell
cd C:\Users\Brian\factorio-ai-optimizer
git fetch origin
git switch agent/phase-7-companion-telemetry
git pull --ff-only origin agent/phase-7-companion-telemetry
npm ci
npm test
npm run typecheck
npm run build
```

Expected:

- version `0.7.0`;
- 88 automated tests;
- strict TypeScript succeeds;
- production build succeeds.

## 2. Build the packaged app

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

Launch `src-tauri\target\release\factorio-ai-companion.exe` or install the
generated NSIS/MSI bundle. Automatic file reading and mod installation must be
tested in the packaged/Tauri app, not only in the browser preview.

## 3. Install and enable the mod

1. Open **Telemetry Link**.
2. Select **Install / update companion mod**.
3. Confirm the status names version `0.7.0` and the path:
   `%APPDATA%\Factorio\mods\factorio-ai-companion-telemetry`.
4. Start Factorio.
5. Open **Mods** and confirm **Factorio AI Companion Telemetry** is enabled.
6. Restart Factorio if it asks, then load a normal save.

If the button fails, manually copy
`factorio-mod\factorio-ai-companion-telemetry` into
`%APPDATA%\Factorio\mods` and report the installer error separately.

## 4. Handshake and freshness

Return to **Telemetry Link**. Within a few seconds confirm:

- status changes to **Live**;
- schema 1 and protocol 1 are shown;
- Factorio and mod versions are shown;
- active-mod profile fingerprint is present;
- the source path ends in
  `script-output\factorio-ai-companion\telemetry.json`;
- the modified time updates about once per second while the game runs.

The app must reject a future schema/protocol rather than partially displaying
it. The last valid snapshot must remain visible after a rejected update.

## 5. Exact selected-entity tests

Hover or select each entity in Factorio and verify the desktop app updates
immediately or within one second:

- assembling machine with a recipe and modules;
- furnace;
- transport belt/underground belt/splitter;
- inserter;
- electric pole;
- mining drill;
- train or train stop if available.

For applicable entities verify:

- exact prototype and entity type;
- position and direction;
- tile footprint;
- Factorio status;
- recipe and recipe quality;
- module names, qualities, and counts;
- power connection/network;
- circuit-disabled state;
- belt shape;
- inserter pickup and drop coordinates.

Non-applicable values should say `Not applicable`, `None`, or `Unknown`; the app
must not invent them.

## 6. Force context

Confirm:

- active research and percentage match Factorio;
- current surface is correct;
- train count is plausible on that surface;
- visible alert count changes when a normal player alert appears/disappears;
- surface list includes the current surface;
- top produced/consumed totals match the direction of Factorio's production
  statistics. These are lifetime totals in Phase 7, not rolling rates.

## 7. Stale and disconnect recovery

1. Pause Factorio or stop it from updating.
2. Confirm telemetry changes from **Live** to **Delayed**, then **Stale** after
   15 seconds.
3. Close Factorio and confirm the last snapshot remains visible but is not
   labeled live.
4. Restart/load the save and confirm the link recovers without restarting the
   companion.
5. Select **Pause live link**, change the Factorio selection, and confirm the
   app does not update until **Resume live link**.

## 8. Vision/telemetry evidence check

1. In Factory Vision, capture a current readable tooltip for an assembler and
   run OCR.
2. Select the same assembler in Factorio.
3. Open Telemetry Link and confirm **Vision and telemetry agree**.
4. Capture a readable electric-furnace tooltip while selecting the assembler.
5. Confirm the mismatch is shown and not silently reconciled.
6. Wait longer than 15 seconds and confirm old OCR is marked unavailable for
   comparison.

## 9. Optional-mod fallback

Disable the telemetry mod and restart/load Factorio.

Confirm Production Planner, Ratio Lab, Blueprint Lab, Blueprint Analyzer, and
Factory Vision still work. Telemetry Link should show disconnected/stale state
without causing a blank screen or global app error.

## Acceptance report

```text
Automated tests: Pass/Fail — __/88
Packaged app launches without console: Pass/Fail
Mod install/update button: Pass/Fail
Factorio loads mod without error: Pass/Fail
Schema/protocol handshake: Pass/Fail
Live/delayed/stale transitions: Pass/Fail
Assembler recipe/modules/status: Pass/Fail
Belt/inserter/pole state: Pass/Fail
Research/production/trains/alerts: Pass/Fail
Vision corroboration/conflict: Pass/Fail
Disconnect/restart recovery: Pass/Fail
Phase 6 fallback without mod: Pass/Fail
```

For any failure, include the exact Factorio mod error or companion status text
and a screenshot of Telemetry Link.
