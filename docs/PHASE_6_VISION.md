# Phase 6 — Manual Factory Vision

Phase 6 introduces explicit, local-first screenshot observations. It never
continuously watches the display and never claims state outside the selected
pixels.

## Capture and retention contract

- Capture begins only after **Capture screen or window** and the operating-
  system picker identify a source.
- Canceling the picker records nothing. PNG/JPEG/WebP import is the fallback.
- Preview coordinates are mapped back to the original source resolution before
  cropping; a downscaled preview therefore cannot shift the analyzed region.
- Analysis retains only the exact bounded evidence crop in IndexedDB. Compact
  observation metadata is stored separately. The full source frame is not
  placed in history.
- Selecting history restores its own retained crop. OCR cannot accidentally run
  against a newer screenshot. **Clear evidence** removes both layers.
- Retention is bounded to 12 observations.

## Calibrated analysis pipeline

1. Capture or load one still frame.
2. Declare the Factorio UI scale and approximate world zoom.
3. Map the player crop from preview coordinates to original pixels.
4. Bound the working image while preserving its source coordinates.
5. Measure brightness, darkness, warm/green shares, edge orientation, and grid
   structure.
6. Classify the crop conservatively as factory, interface, or unknown.
7. Compare change only with the latest matching source, aspect ratio, and
   normalized crop, using a spatial luminance signature.
8. Retain calibration, timestamp, confidence, freshness, findings, boundary,
   and the exact evidence crop.

## Offline OCR and bounded recognition

OCR is a separate player action. Before Tesseract runs, the retained crop is
enlarged according to UI scale, converted to grayscale, contrast-normalized,
and inverted when a dark Factorio tooltip is detected. The worker, WASM core,
and English model ship inside the application; no CDN is contacted.

Readable tooltip text can promote only supported, recognizable evidence:

- assembling machines and furnaces;
- mining drills and pumpjacks;
- selected production buildings;
- belts, underground belts, and splitters;
- inserters, electric poles, and substations;
- working, power, input-shortage, output-blocked, and circuit-disabled states.

Every OCR-derived finding tells the player to verify it against the retained
crop. A visible `Recipe` label does not automatically promote an uncertain
recipe name to fact.

## Visual claim boundary

Raw pixels may support factory/interface classification, repeated machinery-
scale structure, status-color cues, and dominant horizontal/vertical lane
alignment. They do not prove an individual entity, recipe, inventory, measured
throughput, or belt travel direction. Occluded and off-screen state remains
unknown unless a readable tooltip, blueprint, production panel, or Phase 7
telemetry supplies stronger evidence.

## Evaluation corpus

`fixtures/vision/manifest.json` defines source resolution, UI scale, zoom,
provenance, supported expectations, and facts that must remain unknown. The
committed starter fixtures are synthetic and privacy-safe. Real Factorio
captures remain local unless deliberately redacted and approved for Git.
Synthetic fixtures validate the pipeline but do not replace the Windows in-game
acceptance matrix.

## Windows console correction

The Tauri binary declares `windows_subsystem = "windows"` for non-debug builds.
Packaged MSI/NSIS executables should therefore launch only the companion window.
`tauri dev` keeps its terminal for development logs.
