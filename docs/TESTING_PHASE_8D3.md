# Phase 8D3 acceptance - Named library and workspace scale

This checkpoint completes the planned Blueprint Studio work with a richer local
library and persistent readability controls. Complete these Windows checks when
direct testing is available.

## Automated gate

```powershell
npm ci
npm test
npm run typecheck
npm run build
npm audit --audit-level=high
```

## Named saves and migration

1. Start with at least one Phase 8A/8C saved blueprint, then install this build.
   Confirm the old save appears with its name and opens without changing its
   blueprint exchange semantics.
2. Open an unsaved document and choose **Save**. Confirm a non-empty name is
   required and the named record survives an app restart.
3. Edit it and press Ctrl+S several times. Confirm prior changed versions appear
   under **Recover a prior revision**, while unchanged saves do not create
   duplicate revisions and only the newest ten are retained.
4. Restore a revision. Confirm the chosen document opens and the replaced
   current version becomes recoverable.
5. Choose **Save as** and confirm the new record has an independent identity and
   revision history.

## Library organization and safety

1. Add comma-separated tags, rename a record, mark it as a favorite, and restart
   the app. Confirm every metadata change persists.
2. Search by name, tag, and source; select a tag chip and Favorites. Confirm the
   shown/total counts and results are accurate.
3. Duplicate a record. Edit and save the copy, then confirm the original remains
   unchanged.
4. Begin deleting a saved record and cancel the confirmation. Confirm nothing
   changes. Delete it after confirming and verify the active recovery draft is
   still available.
5. Fill browser storage near its quota and confirm failed saves report an error
   without hiding already readable migrated records.

## Window and interface scale

1. On a fresh profile, confirm the app opens in its large resizable window at
   110% UI scale without forcing exclusive fullscreen.
2. Test 90%, 100%, 110%, and 125%, restarting after each choice. Confirm the
   selection persists and navigation, build menu, inspector, library cards, and
   validation text remain readable without overlapping controls.
3. Resize to the 1180x720 minimum, maximize, restore, and move between monitors
   at Windows display scales of 100%, 125%, and 150%.
4. At every app scale, repeat the Phase 8D2 click/drag, marquee, `E`, Escape,
   copy/paste, zoom, and compatibility-switch checks.
5. Disable the Factorio mod and repeat local import, editing, named save,
   analysis, and export. Confirm Blueprint Studio remains fully useful offline.

Record Windows display scale, app UI scale, window dimensions, WebView2 version,
blueprint entity count, and any clipping or renderer error. Do not publish
private blueprint strings.
