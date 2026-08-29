# Phase 8C Windows and Factorio acceptance

This checklist validates version `0.8.2` on the stacked
`agent/phase-8c-reliability-editor-usability` branch.

## Build and mod update

```powershell
git fetch origin
git switch --track origin/agent/phase-8c-reliability-editor-usability
git pull --ff-only
npm ci
npm test
npm run typecheck
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

Confirm `node -p "require('./package.json').version"` prints `0.8.2`. Launch the
new desktop build, open **Telemetry Link**, select **Install / update companion
mod**, restart Factorio, and confirm the Mods screen shows telemetry mod `0.8.2`.

For a read-only transport snapshot during capture testing, run:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\inspect-capture.ps1
```

The snapshot reports bounded local paths, file sizes/timestamps, request ID,
retry count, mod version, session, surface, tick, selected prototype, correlation,
acknowledgement, and cleanup. It does not read or print screenshot contents. Its
states distinguish `no-request`, `waiting-for-png`, `processing`, `acknowledged`,
`failed`, `stale`, and `wrong-session`. Sanitize session identifiers and local
paths before sharing diagnostics outside the machine.

## 1. Reliable in-game capture

1. Load a save and select an assembler with a recipe.
2. Press **Send to Companion** once.
3. Confirm Factorio reports `Companion capture queued` with an ID.
4. Confirm Live Session opens immediately and visibly progresses through
   **Waiting for PNG** and **Processing** to **Capture linked**.
5. Confirm the screenshot, selected entity, recipe, surface, session, and tick
   match the button press.
6. Change the view and press the button twice several seconds apart. Confirm
   each event shows the new view and never reuses the prior PNG.
7. Close the companion, press the button once, reopen it, and confirm the queued
   capture is recovered.
8. If delivery fails, record the visible delivery state and complete error; a
   silent page switch is a failure.

## 2. Real blueprint import and paste routing

1. Export a small ordinary blueprint from Factorio.
2. While viewing any companion page, press `Ctrl+V`.
3. Confirm Blueprint Workspace opens automatically with the imported entities.
4. Repeat through the visible Import panel.
5. Paste a line-wrapped copy of the same string and confirm it still opens.
6. Paste an invalid string beginning with `0`; confirm the exact decoder error
   appears and the text stays in the import field.
7. Import a blueprint book; confirm analyze/save/export remain available and
   canvas mutation remains explicitly disabled.

## 3. Local Factorio artwork and palette

1. Confirm the workspace attempts standard Factorio/Steam locations
   automatically.
2. If needed, expand **Local Factorio artwork**, enter the Factorio folder that
   contains `data\base`, and select **Load local icons**.
3. Confirm belts, inserters, assemblers, furnaces, poles, pipes, chests, rails,
   and defenses show recognizable local game icons.
4. Search `assembler`, filter to **Power**, and use at least three one-key tool
   shortcuts shown in the palette.
5. Confirm a missing/modded prototype receives a labelled fallback rather than
   a broken image.

## 4. Selection and editor interaction

1. Drag across empty grid space and confirm the selection rectangle is visible.
2. Confirm all entity centers inside it become selected.
3. Shift-box or Shift-click to add and remove entities.
4. Drag any selected entity and confirm the entire selected group moves.
5. Test `R`, `Delete`, `Ctrl+C`, `Ctrl+V`, arrow nudging, `Ctrl+Z`, and
   `Ctrl+Y`.
6. Confirm each click/key action immediately changes the pressed/selected state
   or produces a visible pending/success/error status.
7. Export the edited blueprint, import it back into Factorio, and confirm it
   places successfully.

## Report

Include the Windows version, Factorio version, install type/path (Steam or
standalone), whether local icons auto-detected, and the exact text of any red or
failed delivery/import state. Do not publish a private blueprint string when a
small sanitized reproduction will do.
