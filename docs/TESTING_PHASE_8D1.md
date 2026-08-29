# Phase 8D1 acceptance — Advanced canvas foundation

This checkpoint introduces the accelerated Pixi canvas without removing the
Phase 8C SVG editor. Complete these checks on Windows when direct testing is
available.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
```

## Advanced renderer

1. Open Blueprint Workspace and load the sanitized fixture.
2. Select **Advanced** under Canvas engine.
3. Confirm every entity appears on the tile grid with its correct footprint,
   rotation, local icon or labelled fallback, and selection outline.
4. Use the mouse wheel to zoom and Alt-drag or middle-drag to pan.
5. Select **Fit blueprint** and confirm the full layout is visible.
6. Select entities on the advanced canvas, including Shift-click additive
   selection, and confirm the inspector follows the selection.
7. Switch repeatedly between Advanced and Compatibility. Confirm the document,
   selection, validation, and export string do not change.

## Recovery and navigation

1. Edit a blueprint, wait one second, then terminate the app without using its
   close button. Reopen it and confirm the document, selection, active tool,
   canvas engine, camera, and bounded undo history return.
2. Corrupt only the newest recovery record through development tools and
   confirm the prior verified record loads.
3. Import, generate, open another project, and create a new document. Confirm a
   recovery checkpoint is taken before each replacement.
4. Attempt to leave Blueprint Workspace with unsaved edits. Confirm the app
   warns that a recovery draft is safe and allows staying.
5. Confirm an empty untouched document does not produce a leave warning.

## Graphics and scale

1. Test Windows display scales of 100%, 125%, and 150%.
2. Resize the window down to its minimum and maximize it again.
3. Confirm the Pixi canvas resizes without blur, clipping, a blank WebView, or
   a renderer crash.
4. Load a blueprint containing unknown or modded prototypes. Confirm labelled
   fallback entities remain visible and exportable.

Record the GPU, Windows display scale, WebView2 version, blueprint entity count,
and any renderer console error. Do not publish private blueprint strings.
