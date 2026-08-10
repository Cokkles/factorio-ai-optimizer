# Roadmap

The roadmap distinguishes delivered foundations from complete end-state phase
requirements. A checkmark means the listed capability exists and is tested; it
does not imply the entire future subsystem is finished.

## Current acceptance target — Version 0.8.0

- ✅ Browser and Tauri desktop foundation
- ✅ Curated Factorio 2.0 data subset
- ✅ Deterministic production engine for supported chains
- ✅ Module, beacon, belt, fuel, and power calculations
- ✅ Natural-language request parser and clarification
- ✅ Saved plans and editable player defaults
- ✅ Detailed project, safety, data, evaluation, and setup documentation
- ✅ Bounded blueprint string and raw JSON codec
- ✅ Blueprint/book/planner traversal with unknown-field preservation
- ✅ Entity graphs, bills of materials, structural diagnostics, and semantic
  round trips
- ✅ Deterministic generation for four bounded production layout families
- ✅ Generated blueprint validation, material, capacity, and build-order reports
- ✅ Extensible copper/slate desktop interface and branded application identity
- ✅ Installed-profile manifest handshake and readiness gate
- ✅ Repeatable Windows MSI/NSIS build workflow
- ✅ Explicit capture/file import and source-resolution region selection
- ✅ Retained evidence crops, calibrated analysis, and spatial change gating
- ✅ Offline OCR preprocessing and bounded Factorio tooltip recognition
- ✅ Synthetic/redacted evaluation-corpus contract and unknown-state tests
- ✅ Optional Factorio 2.0 read-only telemetry mod and explicit installer
- ✅ Versioned local-file handshake with compatibility, size, and freshness gates
- ✅ Exact selected-entity recipe/status/module/power/layout context
- ✅ Bounded research, production totals, train, alert, surface, and mod-profile context
- ✅ Vision/telemetry corroboration and conflict preservation
- ✅ Unified editable Blueprint Workspace with local recovery and project drafts
- ✅ Shared generation, analysis, validation, and export document flow
- ✅ 93 automated tests

## Phase status

| Phase | Name | Status |
|---:|---|---|
| 0 | Project foundation | Core complete; release packaging remains |
| 1 | Source-of-truth data | Partial curated subset |
| 2 | Deterministic calculations | Core complete; advanced logistics remain |
| 3 | Conversational planner | Deterministic baseline complete |
| 4 | Blueprint parser/analyzer | Core complete; player accepted |
| 5 | Blueprint generator | Core complete; player accepted |
| 6 | Manual screenshot analysis | Core complete; player accepted |
| 7 | Companion telemetry mod | Acceptance candidate; Windows/Factorio checks remain |
| 8A | Blueprint Workspace | Acceptance candidate |
| 8B | Live companion workflow | Planned |
| 9 | Proactive bottleneck detection | Planned |
| 10 | Advanced factory optimization | Planned |
| 11 | Personalized learning companion | Planned |

## Immediate build order

1. Complete prototype import and installed-profile provenance.
2. Expand deterministic tests across full imported data.
3. Complete Phase 7 Windows mod install, Factorio runtime, and reconnect acceptance.
4. Extend blueprint analysis and generation as installed-profile prototype data becomes
   available.
5. Expand generated families after inserter, lane, and collision data is exact.
6. Complete installer signing and clean-machine release checks.
7. Expand accepted telemetry into a recoverable live session context.
8. Combine live goals, evidence, and events conservatively.
9. Introduce conservative proactive alerts.
10. Expand to whole-factory optimization and personalization.

## Phase 4 delivered scope

Version 0.4.0 delivers:

- decode ordinary blueprint strings and books;
- preserve all supported fields;
- construct an entity and connection graph;
- produce a bill of materials;
- report recipes, power entities, belts, inserters, and obvious collisions;
- re-encode and compare semantic equivalence;
- include sanitized game-shaped fixtures and invalid-string tests;
- preserve the last successful report after invalid input;
- report explicit limits where installed prototype data or live research state
  is required.

## Phase 5 delivered scope

Version `0.5.0` generates smelting columns, iron-gear lines,
automation-science lines, and green-circuit cells; enforces bounded machine and
belt capacity; performs mandatory codec/structural validation; and supplies a
repeatable Windows desktop build. Prototype import remains a parallel accuracy
prerequisite for broader mod, Space Age, mining, loader, and mall claims.

## Phase 6 delivered scope

Version `0.6.0` adds explicit user-selected screen/window capture, screenshot
file import, source-resolution crop selection, locally retained evidence,
spatial change comparison, OCR preprocessing and bounded Factorio tooltip
recognition, resolution/scale calibration, timestamped observation history,
confidence/freshness, and strict visible-region boundaries. The packaged
Windows executable also uses the GUI subsystem so release builds do not retain
a blank console window.

## Phase 7 delivered scope

Version `0.7.0` adds an optional Factorio 2.0 runtime mod, explicit packaged-app
installer, fixed-path `script-output` transport, schema/protocol handshake,
freshness and disconnect recovery, exact selected-entity state, bounded force
context, active-mod fingerprinting, 30-sample in-memory retention, and
vision/telemetry conflict preservation. The app remains fully usable without
the mod.

## Phase 8A delivered scope

Version `0.8.0` consolidates Blueprint Lab and Blueprint Analyzer into one
editable, locally recoverable blueprint document. Ordinary blueprints support
placement, selection, property editing, move, rotation, duplication, deletion,
undo/redo, generation, live diagnostics, gated export, and local project
checkpoints. Books and planners remain losslessly importable, analyzable,
savable, and exportable while canvas mutation stays explicitly unsupported.

## Next deliverable

Phase 8B combines goals, telemetry, explicit vision, capture requests, notes,
and events into a recoverable passive live session. Installer signing and full
prototype import remain parallel tracks.

## Parallel work tracks

### Windows release readiness

- Native Tauri compile on Windows
- Installer and clean-machine verification
- Upgrade/uninstall behavior
- Data-location documentation
- Signing and checksum strategy

### Data completeness

- Prototype export tooling
- Space Age, quality, recycling, planets, and belt stacking
- Mod profiles and startup settings
- Semantic diffs and saved-plan recalculation

### Evaluation corpus

- Canonical ratios
- Blueprint round trips
- Visual calibration fixtures
- Alert usefulness sessions
- Verified disputes and regression cases

## Deferred until prerequisites exist

- Continuous full-screen understanding before manual capture is reliable
- Proactive alerts before evidence freshness and suppression rules exist
- Whole-factory optimization before complete profile and blueprint graphs exist
- Personal skill conclusions before repeated, inspectable evidence exists
- Direct in-game control or unattended gameplay

For complete deliverables and exit conditions, see
[Phase Specifications](PHASE_SPECIFICATIONS.md).
