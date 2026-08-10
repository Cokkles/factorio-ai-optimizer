# Phase 8 — Blueprint Workspace and Live Companion

Phase 8 has two stacked checkpoints so the editor and live bridge can be
accepted or corrected independently.

## Phase 8A — Blueprint Workspace

The workspace owns one loss-preserving blueprint document. Import, deterministic
generation, canvas editing, analyzer diagnostics, project recovery, and export
all act on that document instead of transferring strings between separate
pages.

Ordinary blueprints support placement, selection, snapped drag movement,
rotation, duplication, deletion, property editing, undo, and redo. The Phase 4
analyzer runs after edits. Export remains disabled when semantic round-trip
preservation fails or a blocking diagnostic remains.

Blueprint books and planners remain importable, analyzable, savable, and
exportable. Their canvas mutation is deliberately disabled until nested
document editing has an explicit interaction and history contract.

## Phase 8B — Live Companion Workflow

The Factorio mod adds one visible **Send to Companion** button. The button is
the capture consent boundary.

```mermaid
flowchart TD
    A["Player presses in-game button"] --> B["Factorio writes PNG"]
    B --> C["Mod writes matching telemetry"]
    C --> D["Mod writes versioned request"]
    D --> E["Desktop verifies session and tick"]
    E --> F["Live Session retains evidence"]
    F --> G["Blueprint improvement handoff"]
```

Factorio writes three fixed local files under `script-output`:

- `factorio-ai-companion/capture.png`
- `factorio-ai-companion/capture-request.json`
- `factorio-ai-companion/telemetry.json`

The desktop app polls only the small request file. It reads and Base64-encodes
the PNG once when a new request ID appears. The native bridge rejects files
outside the fixed paths, screenshots above 25 MB, non-PNG content, stale image
files, and request files above 2 MB.

The web layer then validates the request schema and requires the request and
telemetry to share the same Factorio save/session ID and tick. A mismatch is
shown as a conflict; the sources are not silently combined.

The full PNG is retained as explicit Factory Vision evidence. Pixel analysis
uses a bounded downscaled frame, while provenance records the original source
resolution and full-view crop.

## Recoverable session model

A live session contains:

- Factorio save/session identity;
- player goal;
- notes;
- quiet-mode state;
- retention period;
- timestamped evidence/decision timeline;
- capture request, Factorio tick, and Factory Vision observation links.

The same save recovers after the desktop or Factorio restarts. A different save
starts a new live context rather than carrying current claims across sessions.
Retention removes expired notes and timeline events locally. Starting a new
session does not silently delete separately retained Factory Vision evidence.

## Blueprint handoff

**Open improvement workspace** transfers only a structured intent:

- goal;
- selected entity, when known;
- surface;
- capture request ID;
- retained Factory Vision observation ID.

It does not pretend that one screenshot reconstructs an editable factory. The
capture remains reference evidence until later telemetry/spatial phases export
and validate a complete entity region.

## Explicit exclusions

- no continuous capture or hidden recording;
- no entity placement, recipe changes, or other game control;
- no memory reading, DLL injection, or network listener;
- no external upload or model call;
- no claim that stale evidence is current;
- no proactive alerting before Phase 9 suppression/evaluation;
- no arbitrary factory reconstruction or redesign before the later spatial
  optimizer;
- no native global hotkey, tray workflow, or voice layer in this checkpoint.
