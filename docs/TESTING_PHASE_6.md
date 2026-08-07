# Phase 6 Acceptance Testing

## Prerequisites

Build and run the packaged Windows release or use `npm run tauri dev` while
developing. Keep Factorio in windowed or borderless-window mode for convenient
capture selection.

## 1. Automated gate

```powershell
npm install
npm test
npm run typecheck
npm run build
```

Version `0.6.0` must report **81 passing tests**. The build must contain
`dist/ocr/worker.min.js`, an OCR WASM core, and `dist/ocr/lang/eng.traineddata.gz`.

## 2. Release console regression

1. Run `powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1`.
2. Install or launch the release executable from `src-tauri\target\release`.
3. Confirm the companion opens without a blank Command Prompt remaining.

The terminal used by `npm run tauri dev` is expected and is not this defect.

## 3. Native capture and cancellation

1. Open **Factory Vision** and press **Capture screen or window**.
2. Select the Factorio window in the Windows picker.
3. Confirm the source name and still frame appear only after permission.
4. Drag around a small factory area and press **Analyze visible region**.
5. Confirm the report includes capture resolution, UI scale, world zoom,
   confidence, freshness, findings, and a visible-region-only boundary.
6. Cancel a second capture. The prior screenshot and observation must remain.
7. If WebView2 does not expose the picker, confirm **Load screenshot** still
   works and record the Windows/WebView2 versions as a Phase 6 defect.

## 4. Source-resolution crop regression

1. Load a 2560×1440 or 3840×2160 screenshot.
2. Select a small, unmistakable corner object or tooltip.
3. Analyze, choose the new history item, and confirm the restored retained crop
   contains exactly the selected pixels—not a shifted area.
4. Run OCR. It must use that restored crop even after loading a different image.

## 5. Calibration and OCR matrix

Repeat a tight tooltip crop at two available combinations:

| Capture | Factorio UI scale | World zoom |
|---|---:|---|
| 1920×1080 | 100% | Standard |
| 2560×1440 or 3840×2160 | Your actual scale | Close or standard |

For each crop:

1. Set the matching controls before analysis.
2. Hover a supported machine, belt, inserter, or pole with its tooltip visible.
3. Press **Read retained tooltip / labels**.
4. Verify recovered text, OCR confidence, entity recognition, and any visible
   operating/problem status against the retained crop.
5. A wrong or partial label must remain OCR evidence, not be silently corrected.

## 6. Change comparison integrity

1. Capture and analyze one fixed factory region twice.
2. The second observation should report a comparable-region change percentage.
3. Analyze another window, resolution, or distant crop.
4. Confirm comparison is skipped instead of reporting a misleading change.

## 7. Safe uncertainty

- Analyze a blank/dark crop: classification should be unknown or low confidence.
- Crop only part of a machine: no exact recipe or inventory may be invented.
- Show belt-like lanes: alignment may be reported, but belt travel direction
  must remain unknown without stronger evidence.
- Show an off-screen connection: the report must request another area.
- Wait over ten minutes or reopen an old observation: it must show stale.

## 8. Evidence retention and clearing

1. Create two observations from different images.
2. Select each history item and confirm its own retained crop returns.
3. Run OCR on the older item and confirm it cannot use the newer crop.
4. Press **Clear evidence** and confirm metadata, previews, and OCR evidence are
   no longer available after restarting the app.

Phase 6 passes only after the automated gate plus the Windows-native release,
capture, crop, offline-OCR, and evidence-history checks succeed.
