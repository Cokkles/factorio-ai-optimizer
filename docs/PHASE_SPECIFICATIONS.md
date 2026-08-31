# Phase Specifications

This document defines the intended deliverables, dependencies, acceptance
criteria, and explicit boundaries for the complete Factorio AI Companion.

## Phase 0 — Project foundation

### Purpose

Establish the architecture and contracts that keep later AI, capture, and
optimization work dependable.

### Deliverables

- Project charter, requirements, safety/privacy boundary, and governance
- Versioned domain schemas and units
- Evidence/provenance taxonomy
- Architecture and subsystem ownership
- Evaluation and dispute contracts
- Repository, test, and release conventions
- Browser/Tauri shell and local persistence abstraction

### Exit condition

Every major feature has a component, data boundary, test strategy, and failure
behavior. The application can start locally and preserve simple user state.

### Current status

Complete for the Phase 3 foundation; signed Windows releases remain future work.

## Phase 1 — Factorio Source of Truth

### Purpose

Replace hand-entered facts with an exact, versioned representation of the
player's game environment.

### Deliverables

- Item, fluid, recipe, resource, machine, technology, module, beacon, belt,
  inserter, energy, surface, quality, and recycling schemas
- Prototype export/import tool
- Base game and Space Age profile separation
- Installed-mod fingerprint and override/load-order handling
- Version, source, transformation, conflict, and confidence metadata
- Semantic profile comparison and migration notes
- Query API with refusal behavior
- Canonical data fixtures and completeness reports

### Acceptance

An item, recipe, or machine query returns exact installed-profile values with
provenance, while unknown/conflicting values refuse cleanly. Profile import and
normalization are deterministic.

### Current status

Partially complete: curated common-production records exist; full prototype and
mod import is the next major data milestone.

## Phase 2 — Deterministic calculation engine

### Purpose

Make structured services—not generated prose—the authority for factory math.

### Deliverables

- Recursive dependency graph and shared-input aggregation
- Exact/build machine counts, utilization, headroom, and rounding explanation
- Raw-resource and intermediate flows
- Direct modules, beacons, productivity eligibility, and energy floors
- Electric, burner, heat, pollution, and fuel accounting
- Belt lanes, stacking, inserters, fluids, trains, and robots
- Technology and profile constraint checking
- Multi-output/byproduct and recycling support
- Calculation IDs, evidence tables, and explainable limits
- Known-ratio, property, boundary, and regression tests

### Acceptance

Identical structured inputs and profile always produce identical results. Known
ratios match independent fixtures, unsupported topology is explicit, and invalid
input cannot destroy the last valid plan.

### Current status

Core common-production engine complete; advanced logistics, quality, fluids,
trains, and full-profile coverage remain.

## Phase 3 — Conversational planner

### Purpose

Translate player language into a reviewable calculation request without moving
mechanical truth into a language model.

### Deliverables

- Intent and constraint schema
- Product/rate/unit/profile/machine/logistics extraction
- Clarification and unsupported-context rules
- Explicit/direct/preference/inferred precedence
- Editable player defaults
- Evidence and assumption labels
- Deterministic parser baseline
- Future optional model adapter emitting the same schema
- Multi-turn slot filling, voice input, and explanation-depth controls

### Acceptance

Supported requests produce valid structured plans; ambiguous requests ask one
focused question; unsupported mods and values refuse; paraphrases preserve the
same normalized intent.

### Current status

Deterministic local parser complete for the curated dataset. Model-backed and
voice paths remain optional future extensions.

## Phase 4 — Blueprint parser and analyzer

### Purpose

Understand existing blueprints before attempting to generate new layouts.

### Deliverables

- Blueprint string codec and format-version checks
- Books, planners, tiles, schedules, tags, and nested content
- Entity graph with positions, directions, recipes, filters, wires, and links
- Bill of materials and technology validation
- Production estimate and dependency mapping
- Power, reach, collision, belt, inserter, fluid, train, and circuit checks
- Unknown-field preservation
- Human-readable explanation and structured report
- Round-trip and real-game fixture corpus

### Acceptance

A valid imported blueprint round-trips without semantic loss, produces an
accurate bill of materials, explains its production purpose, and identifies
basic structural defects without guessing unsupported behavior.

### Current status

Core complete and player-accepted in version `0.4.0`: bounded codec, nested
containers, unknown-field preservation, semantic round trips, graphs, bills of
materials, selected-profile estimates, conservative structural diagnostics,
and a successful real-game player blueprint round trip. Complete prototype collision masks,
research state, mod compatibility, and full transport/fluid/train simulation
remain dependent on the source-of-truth importer and later analysis work.

## Phase 5 — Blueprint generator

### Purpose

Generate small, constrained, mechanically valid layouts whose claims can be
tested.

### Initial layout families

- Smelting columns
- Gears and green circuits
- Basic science blocks
- Belt loading/unloading
- Mining layouts
- Small malls

### Deliverables

- Blueprint intermediate representation
- Template and constraint library
- Spatial placement and routing
- Collision, reach, logistics, and power validation
- Technology/profile restrictions
- Blueprint encoding and clipboard transfer
- Round-trip validation
- In-game import and throughput fixtures
- Bill of materials and build-order explanation

### Acceptance

Generated strings import successfully, contain no invalid overlaps, use only
allowed technology, and meet stated throughput in a documented fixture.

### Current status

Core ready for acceptance in version `0.5.0`: deterministic smelting, gear,
automation-science, and green-circuit families; one-belt and 64-machine bounds;
recipe/module/fuel/power calculations; Phase 4 round-trip and structural gates;
bills of materials; build order; last-valid recovery; branded desktop shell;
and repeatable Windows packaging. Mining, belt loaders, mall sections, full
installed prototypes, inserter-capacity simulation, and wider spatial solving
remain planned extensions.

## Phase 6 — Manual screenshot analysis

### Purpose

Answer constrained visual questions without pretending to know unseen state.

### Deliverables

- Factorio window detection and user-selected capture
- Region selection and change detection
- UI-screen classifier
- OCR preprocessing and tooltip recognition
- Machine, entity, belt, status, and direction recognition
- Zoom/resolution calibration
- Observation records with crop, timestamp, confidence, and freshness
- “Show another area” and insufficient-evidence workflow
- Redacted evaluation corpus

### Acceptance

The system answers supported questions about a selected screen at calibrated
confidence, recognizes unknown/occluded cases, and never extends the conclusion
to off-screen factory state without other evidence.

### Current status

Acceptance candidate in version `0.6.0`: explicit screen/window capture, file
fallback, source-accurate crop selection, retained evidence, spatially matched
change detection, resolution/UI-scale/world-zoom calibration, local OCR
preprocessing, supported Factorio tooltip entity/status recognition,
timestamped history, confidence/freshness labels, fixture contracts, and
insufficient-evidence recovery. Raw pixels identify only bounded structure,
status-color, and lane-alignment cues. Exact recipes, item counts, throughput,
belt travel direction, occluded entities, and off-screen state remain unknown
without readable UI evidence, a blueprint, or Phase 7 telemetry.

## Phase 7 — Companion mod and telemetry

### Purpose

Provide accurate structured context through ordinary documented Factorio mod
interfaces while keeping the system optional and advisory.

### Deliverables

- Selected-entity identity, recipe, status, modules, and circuit state
- Research, production statistics, power, trains, alerts, surfaces, and position
- Versioned schema and compatibility handshake
- Secure loopback/local-file transport
- Sampling, throttling, retention, and disconnect recovery
- Mod/profile fingerprint integration
- Visual/telemetry conflict reporting

### Acceptance

The companion identifies the selected factory component and current status,
survives incompatible versions safely, and remains functional without the mod.

### Current status

Acceptance candidate in version `0.7.0`: optional Factorio 2.0 runtime mod,
explicit desktop installer, fixed `script-output` transport, schema/protocol
handshake, size/freshness gates, exact selected-entity state, bounded force and
profile context, disconnect recovery, in-memory retention, and conservative
visual/telemetry conflict reporting. Whole-factory graphs, rolling rates, live
session goals, and proactive alerts remain later phases.

## Phase 8 — Live passive companion

### Purpose

Make the planner useful alongside normal gameplay with minimal interruption.

### Deliverables

- Desktop panel, tray state, hotkeys, and voice requests
- Current-context and evidence-freshness display
- Session goals, timeline, notes, and quiet mode
- Clipboard blueprint workflow
- Event-driven capture and local preprocessing
- Configurable retention and external-model disclosure
- Recovery after Factorio/companion restart

### Acceptance

The player can ask, plan, transfer, and revisit advice during play without
excessive data entry, hidden recording, or stale context being presented as
current.

### Phase 8A current status

Acceptance candidate in version `0.8.0`: unified editable Blueprint Workspace,
loss-preserving import/export, deterministic generation handoff, live analyzer
diagnostics, bounded entity editing, undo/redo, local recovery, and saved
blueprint projects. Books and planners remain read-only on the canvas.

### Phase 8B current status

Acceptance candidate in version `0.8.1`: visible player-triggered Factorio
capture button, fixed-path screenshot/request bridge, automatic desktop routing,
capture/telemetry session correlation, Factory Vision retention, goals, notes,
quiet mode, bounded retention, restart recovery, timeline, and Blueprint
Workspace improvement handoff. Continuous capture, autonomous game control,
voice, native global hotkeys, and proactive alerts remain outside this
checkpoint.

### Phase 8C current status

Acceptance candidate in version `0.8.2`: request-specific screenshots,
same-request telemetry embedding, retryable delivery states, accepted-capture
acknowledgement/temporary-file cleanup, application-wide paste-to-import,
clipboard-wrapper normalization, searchable categorized entity tools, local
Factorio-install artwork with explicit fallbacks, marquee selection, group
drag, internal copy/paste, visible shortcuts, and immediate action feedback.
The Official Factorio Wiki is used only as the reference catalogue; the app
does not ship or hotlink Wube-owned game art.

## Phase 9 — Proactive bottleneck detection

### Purpose

Offer selective high-value alerts rather than narrating every temporary stall.

### Deliverables

- Starvation, output block, power, production stop, fluid, train, and robot
  congestion detectors
- Duration, severity, confidence, and impact scoring
- Cooldowns and duplicate suppression
- Intentional-condition and maintenance suppression
- Root-cause chain with missing-evidence states
- Smallest-correction recommendation
- Per-alert dispute and usefulness feedback

### Acceptance

Alerts achieve the documented precision/usefulness threshold in representative
sessions, correctly suppress intentional states, and are infrequent enough that
the player keeps the feature enabled.

## Phase 10 — Advanced factory optimization

### Purpose

Optimize connected factory systems rather than isolated recipes.

### Deliverables

- Multi-product graph optimization
- Train-network capacity and schedule analysis
- City-block and space-constrained planning
- Fluid and heat-network analysis
- Robot-network congestion
- Planet logistics and interplanetary dependencies
- Quality and recycling optimization
- Megabase/UPS cost models
- Upgrade sequencing and material staging
- Resource-expansion forecasting
- Multiple objective modes: minimum rebuild, minimum footprint, minimum power,
  minimum materials, maximum throughput, or preferred symmetry

### Acceptance

The system can compare multiple valid improvement plans, explain tradeoffs, and
verify the selected plan against stated constraints and measured outcomes.

## Phase 11 — Personalized learning companion

### Purpose

Adapt designs and explanations to the individual without turning sparse history
into overconfident judgments.

### Deliverables

- Preferred design patterns and factory conventions
- Personal blueprint library and reuse suggestions
- Recurring-error detection with evidence thresholds
- Explanation-depth and teaching progression
- Session summaries and follow-up plans
- Adaptation versus deliberate-practice separation
- Editable profile, confidence, evidence, export, and deletion controls

### Acceptance

Recommendations measurably fit the player's established preferences and skill
level, cite supporting evidence, remain easy to override, and never present a
preference as objective mechanical truth.

## Cross-cutting dispute and evaluation track

Every phase participates in the dispute system. Confirmed corrections preserve
the original result, rerun with recorded versions, show the delta, and become a
regression or evaluation fixture where appropriate.
