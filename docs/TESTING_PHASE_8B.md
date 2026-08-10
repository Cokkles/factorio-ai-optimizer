# Phase 8B acceptance — Live Companion Workflow

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

The JavaScript gate must report 98 passing tests. The Windows script also
compiles the Rust/Tauri screenshot reader and packages the application.

## Install the updated mod

1. Launch the version `0.8.1` desktop build.
2. Open **Telemetry Link**.
3. Select **Install / update companion mod**.
4. Restart Factorio after confirming **Factorio AI Companion Telemetry 0.8.1**
   is enabled.
5. Load a save. Confirm the top GUI contains **Send to Companion**.

## Capture and correlation

1. Select or hover an assembling machine with a configured recipe.
2. Press **Send to Companion** once.
3. Confirm Factorio displays the local “Sent current view” message.
4. Confirm the desktop app automatically opens **Live Session**.
5. Confirm the screenshot matches the view at the button press.
6. Confirm the selected entity, recipe/status, surface, position, and tick agree
   with Factorio and Telemetry Link.
7. Wait at least 30 seconds and confirm the evidence label changes to **Stale**.
8. Press the button again and confirm a new current event replaces the visible
   capture without duplicating the old request.

## Session and blueprint handoff

1. Enter a goal and note, enable quiet mode, and choose a retention period.
2. Restart the companion and confirm those fields and the timeline recover.
3. Select **Open improvement workspace**.
4. Confirm Blueprint Workspace displays the goal, selected entity, surface,
   and retained Factory Vision evidence reference.
5. Use **Open retained evidence in Factory Vision** and confirm the matching
   observation/evidence crop is present.
6. Load a different save, press the button, and confirm a new Factorio session
   is created rather than silently merging the old save’s evidence.
7. Start a new session and confirm session goals/notes/events clear while
   Factory Vision evidence remains separately controlled.

## Failure checks

- Close the companion, press the Factorio button, then reopen the companion;
  the request should recover as historical evidence.
- Disable the mod; the planner, Blueprint Workspace, and manual Factory Vision
  must continue working.
- Replace or corrupt `capture-request.json`; the companion must not promote it.
- A screenshot and telemetry file with different session IDs must surface a
  conflict and must not be combined.

## Boundaries

The mod does not record continuously, control entities, reveal unexplored
areas, or send network traffic. Phase 8B does not yet provide voice control,
native global hotkeys, tray notifications, proactive bottleneck alerts, or
arbitrary factory reconstruction.
