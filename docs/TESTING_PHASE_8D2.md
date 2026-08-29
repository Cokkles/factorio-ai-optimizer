# Phase 8D2 acceptance - Factorio-style construction controls

This checkpoint makes the accelerated canvas directly editable while keeping
the Phase 8C compatibility editor. Complete these Windows checks when direct
testing is available.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
```

## Shortcut focus and safe exit

1. Open Blueprint Workspace and confirm the advanced canvas is the default.
2. Press `E`, `R`, or Delete before clicking the canvas. Confirm no editor
   command runs and normal app typing remains unaffected.
3. Click the canvas. Confirm the orange focus outline and **Canvas shortcuts
   active** indicator appear.
4. Press `E` and confirm the build menu opens with search and the same entity
   categories as the side palette.
5. With the menu search focused, press Escape and confirm the menu closes.
6. Select a build tool, then press Escape once to cancel placement and again to
   release editor shortcuts. Confirm another click reactivates them.

## Placement and selection

1. Choose a belt and click once. Confirm one belt is placed on the correct
   half-tile lattice.
2. Drag horizontally and vertically. Confirm a cardinally oriented line is
   previewed and the entire drag can be removed with one undo.
3. Repeat with a 3x3 assembler. Confirm footprint spacing prevents self-overlap.
4. In select mode, click an entity, Shift-click to add/remove entities, and drag
   an empty area to marquee-select. Confirm the inspector follows the result.
5. Drag a selected group. Confirm every selected entity moves by the same whole
   tile delta and one undo restores all positions.
6. Use `R`, `F`, `G`, arrow keys, Shift+arrow, and Delete. Confirm rotation,
   horizontal flip, vertical flip, 1/5-tile nudges, and reference-safe deletion.

## Clipboard, document, and fallback behavior

1. Select entities and press Ctrl+C, then Ctrl+V. Confirm an offset internal
   copy appears and can be undone once.
2. Clear the selection and press Ctrl+C. Confirm a validated Factorio exchange
   string is copied. Confirm Ctrl+Shift+C does the same even with a selection.
3. Press Ctrl+S and confirm the named local draft updates.
4. Paste a Factorio exchange string while the editor is not focused. Confirm
   the app import path still opens it; disable the game mod and repeat.
5. Switch to Compatibility and back. Confirm document, selection, undo history,
   diagnostics, and export semantics remain unchanged.
6. Test unknown/modded prototypes. Confirm labelled fallbacks remain selectable,
   movable, savable, and exportable without claiming vanilla accuracy.

Record Windows display scale, input device, blueprint entity count, WebView2
version, and any renderer console error. Do not publish private blueprint
strings.
