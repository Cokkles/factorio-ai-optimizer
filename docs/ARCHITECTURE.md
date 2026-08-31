# Architecture

## Reliability boundary

The AI Companion is divided around one rule: a language model may interpret a
goal and explain a result, but versioned data and deterministic services must
establish whether the result is correct.

```mermaid
flowchart TD
    Q[Player goal] --> R[Future companion reasoner]
    D[Versioned game data] --> C[Calculation engine]
    R --> C
    C --> E[Evidence-backed answer]
    V[Vision and telemetry evidence] --> S[Future session state]
    S --> R
    C --> B[Blueprint generator and validator]
    B --> E
```

## Implemented components through Phase 8C

- `src/core/data.ts`: curated, version-labeled facts and profile boundaries.
- `src/core/calculator.ts`: validation, dependency expansion, module/beacon,
  belt, fuel, mining-ratio, and power engine.
- `src/core/input-validation.ts`: raw numeric draft validation that prevents an
  invalid browser edit from replacing the last valid structured request.
- `src/core/conversation.ts`: local intent parsing, constraint precedence,
  clarification, unsupported-context handling, and final request validation.
- `src/core/blueprint-codec.ts`: bounded exchange-string/JSON decoding, format
  validation, clipboard-wrapper normalization, zlib/base64 encoding, and
  semantic comparison.
- `src/core/blueprint-analyzer.ts`: nested-container traversal, entity graphs,
  bills of materials, profile-backed estimates, and structural diagnostics.
- `src/core/blueprint-generator.ts`: bounded family registry, capacity and flow
  calculations, deterministic placement, encoding, and validation gate.
- `src/core/profile-import.ts`: installed-environment manifest, normalized
  profile readiness gate, and deterministic fingerprint.
- `src/core/vision.ts`: source-coordinate mapping, bounded pixel analysis,
  spatial change signatures, OCR preprocessing, supported tooltip recognition,
  calibration, confidence, and explicit unknown-state rules.
- `src/core/telemetry.ts`: versioned handshake validation, size/freshness
  boundaries, active-mod fingerprinting, and visual-evidence comparison.
- `factorio-mod/factorio-ai-companion-telemetry`: optional Factorio 2.0 runtime
  exporter using documented selection, force, and `script-output` APIs.
- `src/components/TelemetryLink.tsx`: native polling, exact selected-state and
  force-context display, disconnect recovery, bounded timeline, and conflict UI.
- `src/core/blueprint-types.ts`: loss-preserving JSON boundary and structured
  analysis report contracts.
- `src/core/entity-catalogue.ts`: Wiki-referenced vanilla palette metadata,
  categories, footprint hints, search, and local-art paths without bundled game
  assets.
- `src/components/BlueprintWorkspace.tsx`: unified paste/import, generation,
  visual canvas, marquee/group editing, shortcuts, validation, recovery, and
  export surface.
- `src/components/LiveCompanion.tsx`: explicit capture delivery state,
  same-request evidence correlation, retention, session context, and blueprint
  handoff.
- `src/components/BlueprintAnalyzer.tsx`: local import, last-valid-result
  recovery, reports, and round-trip export.
- `src/components/BlueprintGenerator.tsx`: editable constraints, read-only
  results, topology preview, clipboard export, and last-valid recovery.
- `src/components/ContextBar.tsx` and `CompanionStatusRail.tsx`: persistent
  profile/freshness/density context and future integration slots.
- `src/components`: production, ratio, evidence, persistence, and advisor UI.
- `src/storage/plans.ts`: SQLite in Tauri; local storage in browser preview.
- `src/storage/preferences.ts`: editable local player defaults; direct requests
  always take precedence.
- `src/storage/vision.ts`: observation metadata in local storage and exact
  retained evidence crops in local IndexedDB, with bounded retention and clear.
- `src-tauri`: native shell, database boundary, fixed-path telemetry reader,
  bounded request-specific capture reader/acknowledger, local Factorio artwork
  reader, and explicit embedded-mod installer.

## Conversational pipeline

1. Read player text without mutating the structured plan.
2. Reject unsupported mod contexts.
3. Apply saved defaults as lower-priority retrieved context.
4. Extract profile, product, rate, belt, machines, margin, modules, and beacons.
5. Ask when product or rate is missing or ambiguous.
6. Remove preference values superseded by direct instructions.
7. Validate the completed `PlanRequest` through the deterministic engine.
8. Apply only a fully valid request and expose parsed constraints/assumptions.

The conversation parser does not calculate recipes, machines, belts, fuel, or
power. Those remain calculator responsibilities.

## Calculation pipeline

1. Validate profile, product, numeric bounds, machine, belt, direct-module, and
   beacon choices without replacing the last valid UI state.
2. Apply the requested surplus margin.
3. Recursively expand recipes and aggregate shared demands.
4. Apply recipe-eligible direct modules and Factorio 2.0 beacon transmission.
5. Calculate exact machine counts and round upward for a build count.
6. Add burner fuel demand and separate expected electric draw, installed
   electric capacity, and installed burner capacity.
7. Calculate exact and whole solid-belt requirements with average utilization.
8. Return a stable calculation key, assumptions, and modeling-limit warnings.

## Future subsystem boundaries

- Prototype importer for exact game/mod records and provenance.
- Broader blueprint spatial solver, lane/inserter simulation, and in-game
  performance corpus; the bounded compiler and validator are implemented.
- Whole-factory telemetry graph and rolling-rate/event summaries beyond the
  implemented selected-entity bridge.
- Capture service for hotkeys, selected regions, OCR, and visual evidence.
- Session model with evidence freshness, goals, research, and preferences.
- Model-backed reasoner that emits the same validated intent schema instead of
inventing arithmetic.

## Trust and evidence levels

The system carries the origin and freshness of information instead of flattening
everything into one answer:

1. **Player instruction** — an explicit current goal or constraint.
2. **Retrieved fact** — a versioned prototype/source record.
3. **Calculated result** — deterministic output from normalized facts.
4. **Observed evidence** — screenshot, tooltip, blueprint, or telemetry record.
5. **Derived observation** — OCR, recognition, or event classification with a
   method version and confidence.
6. **Inference** — a bottleneck diagnosis, layout interpretation, or strategy.
7. **Preference** — an editable player convention, never universal truth.

Lower-confidence inference cannot silently override a direct instruction or an
exact applicable source record. Conflicts are preserved for review.

## Target system topology

```mermaid
flowchart TD
    UI["Desktop UI"] --> INT["Intent service"]
    SRC["Profiles and sources"] --> CALC["Calculation engine"]
    INT --> CALC
    BP["Blueprint services"] --> CTX["Session context"]
    VIS["Capture and vision"] --> CTX
    TEL["Optional telemetry"] --> CTX
    CTX --> OPT["Diagnosis and optimization"]
    CALC --> OPT
    OPT --> OUT["Evidence-backed result"]
    OUT --> DSP["Dispute ledger"]
```

The desktop UI orchestrates services but does not own game truth. Blueprint,
vision, and telemetry inputs converge through the Phase 8 timestamped session
model. Player-triggered Factorio screenshots are accepted only when their
versioned request and telemetry share the same save/session identity and tick.
The optimizer consumes validated calculations and current evidence, then emits a
recommendation with assumptions and tradeoffs.

## Target component ownership

### Source-of-Truth Registry

Owns immutable game/mod profiles, provenance, conflict state, and version-aware
queries. It does not make production recommendations.

### Calculation Engine

Owns recipe graphs, rates, machines, modules, logistics, fuel, power, and
constraint evaluation. It accepts structured requests only.

### Intent Service

Owns language/voice normalization, precedence, clarification, and explanation
framing. A future model adapter must emit the same validated schema as the local
parser.

### Blueprint Services

Own codec, intermediate representation, entity graphs, analysis, layout,
validation, encoding, and round-trip comparison. Generated claims require
validator and fixture evidence.

### Capture and Vision

Owns window selection, crops, OCR, recognition, confidence, and temporary-frame
retention. It emits observations rather than plans.

### Companion Telemetry

Owns the optional Factorio mod, schema handshake, throttled structured events,
and disconnect behavior. The desktop remains usable without it.

### Session Context

Owns the current goal, surface/region, selected entities, observations,
freshness, events, plans, and unresolved information. Stale evidence cannot be
silently reused as current.

### Diagnosis and Optimization

Owns bottleneck hypotheses, graph optimization, candidate strategies, tradeoff
scoring, upgrade sequencing, and alert suppression. It reports missing evidence
and offers reversible corrections.

### Dispute and Evaluation

Owns immutable original results, correction workflow, versioned reruns,
adjudication, regression linkage, and evaluation metrics.

## Persistence model

The current release uses browser local storage or Tauri SQLite for saved plans
and preferences. Phase 7 telemetry retains only 30 samples in memory and
Factorio overwrites one local snapshot file. The target local database separates:

- data profiles and source metadata;
- normalized plan requests and calculation results;
- blueprint artifacts and validation reports;
- observations and session events;
- preferences and learning evidence;
- disputes, reruns, and audit history.

Large screenshots, saves, prototype exports, and other evidence remain in a
configured data root; the database stores controlled references and hashes.

## Failure principles

- Invalid drafts preserve the last valid plan.
- Missing network/model access does not disable deterministic planning.
- Missing vision or telemetry becomes unknown evidence, not an invented state.
- Parser/import failures preserve the original input.
- Profile incompatibility blocks dependent calculations.
- Blueprint generation never bypasses round-trip and structural validation.
- Interrupted writes are recoverable and repeated actions are idempotent where
  practical.
- Every recommendation can be disputed without deleting its original evidence.
- Dispute ledger preserving evidence, original analysis, and corrections.

## Privacy defaults

- Local persistence.
- No account or external AI connection in Phase 7.
- Game imagery enters only through explicit manual capture or file import; no
  continuous recording or game control exists in Phase 6.
- Only the exact analyzed crop is retained for observation history and OCR; the
  full source frame is not added to history. Clearing evidence removes both
  metadata and retained crops.
- Telemetry is optional, local, bounded, and read through a fixed Factorio
  `script-output` path; it creates no game input.
- Local conversation parsing and preference persistence.
- Future capture is event-driven and user-configurable, not continuous upload.
