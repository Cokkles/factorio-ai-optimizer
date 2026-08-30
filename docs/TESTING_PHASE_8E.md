# Phase 8E acceptance - Blueprint Studio UI consolidation

This checkpoint reduces Blueprint Studio density without changing editor,
library, recovery, validation, or export semantics.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
npm audit --audit-level=high
```

## Consolidated workspace

1. Install version 0.8.7 and open Blueprint Studio.
2. Confirm one page heading and one grouped document toolbar are visible.
3. Confirm New, Import, Generate, Undo, Redo, Save, Save as, and Export
   blueprint remain reachable and behave as in version 0.8.5.
4. Expand Controls and confirm the complete editor shortcut reference appears.
5. Click the canvas and confirm the shortcut state changes to active without
   expanding Controls automatically.
6. Open a valid blueprint and confirm Validation is collapsed with a Passed
   summary. Introduce a blocking issue and confirm details open with the error.
7. At 90%, 100%, 110%, and 125% UI scale, resize to 1180x720 and confirm toolbar
   groups wrap without overlap or hiding Export blueprint.
8. Repeat placement, drag, selection, undo, clipboard, named save, library open,
   compatibility switch, and export smoke checks.
9. Press `E` and confirm the build menu overlays the workspace without moving
   the canvas, palette, or inspector. Confirm its entity grid scrolls internally
   and Escape, Close, and clicking the backdrop all restore canvas focus.

Record the Windows display scale, app UI scale, window dimensions, and any
clipping or unexpected behavior. Do not publish private blueprint strings.
