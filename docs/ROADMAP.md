# Roadmap

The roadmap distinguishes delivered foundations from complete end-state phase
requirements. A checkmark means the listed capability exists and is tested; it
does not imply the entire future subsystem is finished.

## Current acceptance target - Version 0.8.13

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
- ✅ Explicit in-game Send to Companion screenshot request
- ✅ Recoverable goals, notes, quiet mode, timeline, retention, and blueprint handoff
- ✅ Screenshot/telemetry session-identity correlation with stale evidence display
- ✅ Request-specific retryable screenshot delivery and acknowledgement cleanup
- ✅ Application-wide paste-to-import with clipboard-wrapper normalization
- ✅ Searchable visual entity catalogue backed by the player's local Factorio artwork
- ✅ Marquee selection, group drag, internal copy/paste, shortcuts, and visible action feedback
- ✅ Blueprint-local production flow, capacity balance, and belt-demand context
- ✅ Explicit external-input/output classification and evidence-linked shortfalls
- ✅ 120 automated tests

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
| 8B | Live companion workflow | Acceptance candidate |
| 8C | Reliability and editor usability | Acceptance candidate |
| 8D1 | Advanced canvas and recovery foundation | Automated acceptance candidate |
| 8D2 | Factorio-style construction controls | Automated acceptance candidate |
| 8D3 | Named blueprint library and workspace scaling | Player accepted |
| 8E | Blueprint Studio UI consolidation | Automated acceptance candidate |
| 8F | Navigation and editor shell consolidation | Automated acceptance candidate |
| 8G | Unified production planning | Automated acceptance candidate |
| 8H | Blueprint integration and terrain references | Automated acceptance candidate |
| 8I | Deterministic blueprint production insight | Automated acceptance candidate |
| 9 | Proactive bottleneck detection | Planned |
| 10 | Advanced factory optimization | Planned |
| 11 | Personalized learning companion | Planned |

## Immediate build order

1. Complete prototype import and installed-profile provenance.
2. Expand deterministic tests across full imported data.
3. Complete Phase 8C Windows, Factorio runtime, capture, import, local-icon, and editor acceptance.
4. Extend blueprint analysis and generation as installed-profile prototype data becomes
   available.
5. Expand generated families after inserter, lane, and collision data is exact.
6. Complete installer signing and clean-machine release checks.
7. Add native tray/global-hotkey support only after Windows packaging acceptance.
8. Introduce conservative proactive alerts with quiet-mode suppression.
9. Expand live telemetry toward bounded local factory graphs.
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

## Phase 8D1 delivered scope

Version `0.8.3` adds an accelerated PixiJS renderer driven by the existing
canonical blueprint document, footprint-aware sprites and labelled fallbacks,
camera fit/pan/zoom, shared selection, and an explicit Phase 8C compatibility
fallback. Recovery now uses integrity-checked candidate/current/previous
records, bounded undo history, five-minute and pre-replacement checkpoints,
camera/tool restoration, and unsaved-navigation protection.

## Next deliverable

Phase 9 follows the consolidated Blueprint Studio with conservative
bottleneck detection and suppressible alerts.
Installer signing and full prototype import remain parallel tracks.

## Phase 8D2 delivered scope

Version `0.8.4` makes the advanced Pixi canvas directly editable. Click and
drag placement is footprint-aware and committed as one undoable edit; selection
supports click, Shift-toggle, marquee, and group movement. Canvas-scoped
Factorio-style shortcuts open the `E` build menu and provide copy/paste,
rotation, horizontal/vertical flip, deletion, nudging, undo/redo, and save or
full-blueprint export. Escape closes, cancels, and releases focus in stages, so
the editor never acts as an irreversible keyboard lock. The Phase 8C SVG
compatibility editor remains available.

## Phase 8D3 delivered scope

Version `0.8.5` completes the planned Blueprint Studio checkpoints with a
named local library. Saves support Save as, search, tags, favorites, rename,
independent duplication, source labels, confirmed deletion, and up to ten
recoverable prior revisions. Phase 8A project records migrate in place without
changing the separate recovery-journal format. The desktop keeps its large,
resizable 1640x980 starting window and adds a persistent 90%, 100%, 110%, or
125% interface scale, defaulting new installations to 110% instead of forcing
fullscreen or trapping focus.

## Phase 8E delivered scope

Version `0.8.6` consolidates Blueprint Studio without changing its document or
editing semantics. The workspace has one user-facing header, grouped document
actions, a compact expandable controls reference, concise recovery feedback,
and validation details that remain collapsed when export is healthy and open
automatically when work is blocked. Windows testing handoffs now produce the
versioned NSIS setup executable directly. Version `0.8.7` corrects the build
menu presentation so `E` opens a centered, bounded overlay with internal
scrolling instead of inserting a large panel that displaces the workspace.

## Phase 8F delivered scope

Version `0.8.8` replaces phase-oriented navigation with five player tasks:
Plan, Blueprint Studio, Library, Live Companion, and an expandable More Tools
group. Short-height layouts compact descriptions and branding instead of
scrolling the sidebar, while the Blueprint Studio build inventory uses a denser
Factorio-style slot grid inside the existing non-displacing overlay.

## Phase 8G delivered scope

Version `0.8.9` combines Production Planner and Ratio Lab into one player task.
Quick Calculate asks for only the game version, final item, and output goal;
margin, machine, belt, module, and beacon choices remain available under an
optional Customize section. Ask Companion updates the same deterministic plan
through the existing local intent parser, and its right rail appears only while
that mode is active. Common drill, furnace, and belt ratios remain available as
an expandable reference inside Plan rather than a competing navigation item.

## Phase 8H delivered scope

Version `0.8.10` makes Library the single visible home for both named blueprint
projects and production plans. Blueprint Save uses an internal dialog and saved
projects open directly back into Blueprint Studio. The permanent entity rail is
reduced to the active tool and one inventory button; `E` opens a bounded,
icon-first Factorio-style inventory without moving the canvas. Artwork remains
local: the desktop app resolves prototype icon references against an installed
Factorio data folder, including Steam libraries on non-default drives, and uses
labelled fallbacks when files are unavailable.

Blueprint Studio can also import a screenshot or reuse the latest explicitly
captured Factorio image as a visual layer beneath the grid. Opacity, position,
scale, rotation, visibility, and control locking are stored with named projects
and recovery drafts. Reference pixels are deliberately excluded from Factorio
blueprint exchange strings.

Version `0.8.12` separates the two Factorio artwork roles. Inventory icons are
used only by the build menus. Placed entities use cropped, footprint-scale world
frames from the player's installed game, with source-relative direction and
layer metadata. Unsupported or missing artwork falls back to readable schematic
geometry; an inventory icon is never painted onto a world tile. The app ships
only sprite metadata and reads all Wube artwork locally at runtime.

## Phase 8I delivered scope

Version `0.8.13` extends the existing blueprint analyzer and embeds one compact
Production insight disclosure in Blueprint Studio. It calculates configured
recipe output and demand locally, distinguishes balanced, shortfall, surplus,
external-input, and external-output flows, and provides full-belt comparisons
using the most-used supported belt in the blueprint or a clearly labelled
profile default. Selecting a flow selects the machines that contributed to the
calculation.

The calculation remains deliberately conservative. It does not claim to trace
actual belt lanes, inserter throughput, fluid networks, mining patches, modules,
or beacon effects. No AI request is made by opening or editing a blueprint;
future generative or explanatory model use remains an explicit player action.

## Phase 8B delivered scope

Version `0.8.1` adds a visible in-game **Send to Companion** button. One press
causes Factorio to write one screenshot, one matching telemetry snapshot, and a
versioned request through `script-output`. The running desktop app detects the
request, opens Live Session, verifies save/session identity, retains the exact
capture in Factory Vision, exposes freshness, and connects the player’s goal
and constraints to Blueprint Workspace. Goals, notes, quiet mode, retention,
and the bounded timeline survive companion restarts.

## Phase 8C delivered scope

Version `0.8.2` replaces the shared screenshot filename with a unique file per
button press, embeds the exact telemetry snapshot inside the request, exposes
waiting/processing/accepted/failed delivery states, retries incomplete PNGs,
and acknowledges accepted evidence before removing the temporary image. The
Blueprint Workspace accepts a real Factorio string pasted anywhere in the app,
normalizes common clipboard wrapping, provides explicit import errors, and adds
a searchable categorized vanilla catalogue, local-install artwork, marquee
selection, group drag, internal entity copy/paste, keyboard shortcuts, and
pressed/loading/complete feedback. The Official Factorio Wiki supplies the
reference catalogue; Wube artwork is not packaged or hotlinked.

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
