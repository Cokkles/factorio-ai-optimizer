# Phase 8 — Blueprint Workspace and Live Companion

Phase 8 has three stacked checkpoints so the editor, live bridge, and real-world
reliability/usability correction can be accepted independently.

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

Factorio writes one current request, one current telemetry file, and a unique
temporary image per button press under `script-output`:

- `factorio-ai-companion/capture-<player>-<tick>-<sequence>.png`
- `factorio-ai-companion/capture-request.json`
- `factorio-ai-companion/telemetry.json`

The desktop app polls only the small request file. It reads and Base64-encodes
the PNG once when a new request ID appears. The native bridge rejects files
outside the bounded companion path, screenshots above 25 MB, incomplete/non-PNG
content, stale image files, and request files above 2 MB. It retries the same
request until the complete PNG exists.

The request embeds its exact same-tick telemetry snapshot. The web layer
validates the request and telemetry schemas and requires matching Factorio
save/session IDs and ticks. A mismatch is shown as a conflict; sources are not
silently combined. After evidence retention succeeds, the desktop writes an
acknowledgement and removes the temporary PNG.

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

## Phase 8C — Reliability and editor usability

The workspace treats a Factorio blueprint pasted anywhere in the app as an
explicit import action and opens it directly. Exchange strings tolerate common
clipboard line wrapping, surrounding quotes, BOMs, and Markdown fences while
retaining the existing size/depth/node safety limits. Invalid input stays
visible with the exact decoder error.

The build palette follows the Official Factorio Wiki's vanilla names and
categories. At runtime, the packaged desktop app reads requested PNG icons from
the player's own `data/base/graphics/icons` directory. The app neither bundles
nor hotlinks Wube artwork; missing, moved, or modded prototypes use labelled
fallback tiles.

Canvas interaction adds searchable categories, visible keyboard help, marquee
selection, Shift add/remove, group dragging, internal entity copy/paste,
rotation, deletion, and arrow-key nudging. Every document/action button has a
pressed state and produces a visible pending, success, or failure message.
