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
    V[Future vision and telemetry] --> S[Session state]
    S --> R
    C --> B[Future blueprint validator]
    B --> E
```

## Phase 2 components

- `src/core/data.ts`: curated, version-labeled facts and profile boundaries.
- `src/core/calculator.ts`: validation, dependency expansion, module/beacon,
  belt, fuel, mining-ratio, and power engine.
- `src/components`: production, ratio, evidence, persistence, and advisor UI.
- `src/storage/plans.ts`: SQLite in Tauri; local storage in browser preview.
- `src-tauri`: minimal native shell and database permission boundary.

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
- Blueprint decoder, intermediate representation, compiler, and round-trip tests.
- Optional companion mod for approved structured telemetry.
- Capture service for hotkeys, selected regions, OCR, and visual evidence.
- Session model with evidence freshness, goals, research, and preferences.
- Reasoner that calls deterministic tools instead of inventing arithmetic.
- Dispute ledger preserving evidence, original analysis, and corrections.

## Privacy defaults

- Local persistence.
- No account or external AI connection in Phase 2.
- No game capture or control in Phase 2.
- Future capture is event-driven and user-configurable, not continuous upload.
