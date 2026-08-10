# Project Charter

## Mission

Build a trustworthy, local-first Factorio companion that can turn player goals,
game data, blueprints, screenshots, and optional telemetry into accurate
production plans, explainable factory diagnoses, validated blueprints, and
useful learning guidance.

The project is not merely a chat interface. Natural language interprets intent;
versioned prototype data, deterministic mathematics, graph analysis, and
validators decide whether an answer is mechanically correct.

## Primary user and environment

The initial product is designed for one player on one Windows workstation,
running Factorio 2.0 with optional Space Age support. Browser preview remains a
supported development path. Multiplayer accounts, hosted collaboration, and
mobile clients are not MVP requirements.

## Product goals

- Answer production and mechanics questions with version and source context.
- Calculate complete dependency chains, machine counts, logistics, fuel, and
  power without delegating arithmetic to a language model.
- Explain assumptions, rounding, missing evidence, and unsupported mechanics.
- Decode, analyze, validate, generate, and round-trip Factorio blueprints.
- Use screenshots only when the player requests or enables capture.
- Combine visual evidence with optional structured companion-mod telemetry.
- Detect bottlenecks conservatively and avoid repetitive or low-value alerts.
- Adapt explanations and designs to the player's preferences without
  misrepresenting preference as objective truth.
- Preserve disputes, corrections, versions, and evaluation evidence.
- Remain useful when external AI services, vision, OBS, or telemetry are absent.

## Non-goals and prohibited behavior

- Reading or modifying Factorio process memory.
- Injecting code into Factorio or bypassing platform/game protections.
- Automating combat, movement, inventory actions, or unattended gameplay.
- Placing or changing entities in the running game without explicit approval.
- Treating screenshots as complete knowledge of an off-screen factory.
- Guessing modded recipes, quality rules, or Space Age mechanics.
- Presenting theoretical ratios as the only acceptable factory design.
- Uploading a continuous gameplay session by default.
- Training on private player evidence without explicit opt-in.

## Major subsystems

1. Versioned Source-of-Truth Registry
2. Prototype and Mod Data Importer
3. Deterministic Production Engine
4. Conversational Intent and Explanation Layer
5. Blueprint Codec, Analyzer, Validator, and Compiler
6. Capture, OCR, and Visual Evidence Pipeline
7. Optional Companion Telemetry Mod
8. Session Context and Event Timeline
9. Bottleneck and Optimization Engine
10. Player Preference and Learning Profile
11. Dispute, Correction, and Evaluation System
12. Desktop Companion and Local Persistence

## Current release boundary

Version `0.7.0` includes the accepted Phase 4–6 analyzer, generator, and manual
vision foundation, and adds the Phase 7 telemetry acceptance candidate:

- curated Factorio 2.0 base and initial Space Age data profiles;
- deterministic dependency, machine, module, beacon, belt, fuel, and power
  calculations;
- local natural-language request parsing and clarification;
- browser and Tauri desktop shells;
- local saved plans and player defaults;
- local blueprint and book/planner decoding, analysis, and round trips;
- four deterministic generated-layout families with mandatory validation;
- a branded extensible desktop interface and Windows build workflow;
- an installed-profile manifest and readiness handshake;
- explicit local capture/file import, calibrated crops, retained evidence,
  offline OCR preprocessing, and bounded tooltip recognition;
- an optional read-only Factorio 2.0 mod, fixed local-file transport,
  versioned handshake, exact selected-entity state, bounded force context, and
  visual/telemetry conflict reporting;
- 88 automated tests.

Broader arbitrary blueprint generation, complete prototype import, whole-factory
telemetry graphs, model-backed reasoning, and proactive live alerts are not yet
implemented.

## Success criteria

The first broadly useful release succeeds when it can:

- import exact installed game and mod prototype data with provenance;
- answer production requests reproducibly and cite the selected data profile;
- analyze an imported blueprint and identify basic structural problems;
- generate small blueprints that import and meet their stated throughput;
- preserve the last valid plan when input is invalid;
- refuse or clarify unsupported and ambiguous requests;
- run locally with an understandable Windows setup and recovery path;
- prove core behavior through deterministic fixtures and in-game validation.

The long-term product succeeds when it can help double a factory objective while
minimizing rebuild cost, sequence the work, generate validated construction
blueprints, monitor the result, and verify the expected improvement.

## Governance

- `main` is the stable, documented, tested project state.
- Feature work uses review branches and pull requests.
- Game facts carry version, source, retrieval, and confidence metadata.
- Breaking schemas require explicit migration and compatibility notes.
- Evidence is preserved separately from interpretation.
- A correction never silently erases the original result.
- Significant architectural choices should receive an Architecture Decision
  Record before dependent implementation expands.
- Every completed phase has code, tests, documentation, and a user acceptance
  checklist.
