# Phase 8H acceptance - Blueprint integration and terrain references

Version `0.8.12` consolidates saved work, reduces editor duplication, reads
menu icons and separate world sprites from the player's installed game, and adds a visual screenshot underlay.
All behavior remains local and deterministic; no AI request is required.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
npm audit --audit-level=high
cargo test --manifest-path src-tauri/Cargo.toml
```

## Library and saving

1. Open Blueprint Studio, place several entities, select **Save**, enter a name,
   and confirm the success message appears without a Windows/browser prompt.
2. Open **Library** and confirm the named project appears under **Blueprints**.
3. Open it, modify it, press `Ctrl+S`, then reopen it from Library and confirm
   the modification persisted.
4. Save a production plan and confirm it remains available under the separate
   **Production plans** tab.
5. Restart the installed app and repeat the two open operations.

## Compact inventory and local icons

1. Focus the advanced canvas and press `E`. Confirm the inventory overlays the
   canvas, does not move page content, and closes with `Escape` or outside click.
2. Confirm slots are icon-first and tooltips reveal full entity names. Search
   and every category tab must still filter the same 56-entry catalogue.
   Place a belt, inserter, and assembler. Confirm menu slots use square inventory
   icons while the canvas uses footprint-scale game-world artwork without icon
   tile backgrounds. Rotate each and confirm the world artwork follows it.
3. With Factorio installed but not running, confirm artwork loads automatically.
   Test a non-default Steam library if available. If discovery fails, expand
   **Local Factorio artwork**, select the Factorio folder, and retry.
4. Temporarily choose an invalid folder and confirm labelled fallbacks remain
   readable and editing still works.

## Screenshot reference layer

1. Expand **Terrain reference**, import a PNG/JPEG/WebP, and confirm it appears
   below the grid and entities. Imported images are optimized to a maximum
   2048-pixel edge before local persistence.
2. Unlock controls, then change opacity, width, X, Y, and rotation. Confirm Hide,
   Show, Lock, and Remove behave as labelled in both canvas engines.
3. If an explicit in-game capture has been retained in this app session, select
   **Use latest Factorio capture** and confirm that exact image is used.
4. Save the blueprint, open another project, then reopen the saved project and
   confirm the reference settings return. Restart during an unsaved edit and
   confirm recovery restores the layer.
5. Export the blueprint, re-import its exchange string, and confirm no image
   bytes or reference metadata entered the Factorio document.

## Window and regression checks

1. At the supported 1180x720 minimum, verify the app navigation compacts without
   scrolling and the Blueprint Studio entity rail has no duplicated long list.
2. Verify drag-build, box selection, group move, `Ctrl+C`, `Ctrl+V`, undo/redo,
   validation, import, export, recovery checkpoints, and compatibility canvas.
3. Install the NSIS package over version `0.8.9`, verify saved data survives,
   then uninstall from Windows Settings.
