# Development, Governance, and Repository Policy

## Branch and release model

- `main` contains the latest stable, accepted project state.
- Work begins from current `main` on `agent/<short-description>` branches.
- Pull requests are draft while implementation or acceptance is incomplete.
- Stacked phase branches are temporary and must be consolidated into `main`
  after acceptance so users do not need hidden branch instructions.
- Releases use semantic versions and include data/schema compatibility notes.

## Definition of done

A change is complete when it includes, as applicable:

- implementation with explicit scope boundaries;
- unit and integration tests;
- regression coverage for confirmed defects;
- data sources and provenance;
- failure and recovery behavior;
- type checking and production build;
- documentation and Windows acceptance steps;
- migration/compatibility notes;
- privacy, security, and action-level review.

## Review priorities

1. Mechanical correctness and version applicability
2. Data/evidence preservation
3. Failure safety and recoverability
4. Privacy and advisory boundaries
5. Determinism and reproducibility
6. User clarity and useful explanations
7. Performance and maintainability

## Architecture decisions

Create an ADR for decisions that affect multiple subsystems or are costly to
reverse, including:

- prototype import format;
- blueprint intermediate representation;
- telemetry transport;
- model/provider integration;
- session/evidence schema;
- optimization solver selection;
- plugin/mod compatibility policy;
- local database migrations;
- release signing and update delivery.

An ADR records context, decision, considered alternatives, consequences, and
supersession status.

## Data and schema changes

- Stable identifiers are never casually repurposed.
- Breaking changes require a version bump and migration.
- Old saved plans retain enough profile/version information to be explainable.
- Recalculation against a newer profile is explicit and shows changed results.
- Test fixtures identify the game and schema version they represent.

## Source and evidence policy

- Official/prototype sources outrank commentary.
- Community reports create research tasks until verified.
- Generated explanations do not become source-of-truth records.
- Private screenshots, saves, plans, recordings, and telemetry stay outside Git.
- Synthetic or deliberately redacted fixtures may be committed with provenance.

## Pull-request checklist

- Scope is clear and unrelated changes are absent.
- User-visible behavior and boundaries are documented.
- New game facts cite a source/profile.
- Invalid, unknown, and stale states are tested.
- Calculations remain outside language-model reasoning.
- New capture or external-network behavior is opt-in and visible.
- Tests, type checking, and production build pass.
- The PR explains manual acceptance steps and known limitations.

## Issue taxonomy

- `bug`: released behavior contradicts its contract
- `data`: missing, incorrect, stale, or conflicting game data
- `calculation`: formula, graph, unit, or rounding behavior
- `blueprint`: codec, validation, layout, or in-game fixture
- `vision`: capture, OCR, recognition, or confidence
- `telemetry`: companion mod, schema, or transport
- `conversation`: parsing, clarification, or explanation
- `privacy-security`: data boundary or unsafe integration
- `evaluation`: test corpus, calibration, or benchmark
- `documentation`: missing or inaccurate project knowledge
- `dispute`: user correction requiring preserved adjudication

## Repository data boundary

Git stores source, schemas, migrations, prompts, documentation, citations, and
small synthetic fixtures. It does not store credentials, normal screenshots,
save files, private telemetry, full sessions, or large blueprint libraries.

