# Data, Sources, and Provenance

## Purpose

Factorio calculations are only as reliable as the selected game data. This
document defines the Source-of-Truth contract for built-in data, extracted
prototypes, expansion content, and mods.

## Source priority

Use the narrowest authoritative source that represents the player's installed
environment:

1. Installed game/mod prototype export for exact machine-readable values.
2. Official Factorio API documentation, data stage definitions, and release
   notes for semantics and version changes.
3. Official Factorio Wiki pages for documented mechanics and formulas.
4. Maintained structured community datasets when independently verified.
5. Community discussions for hypotheses, edge cases, and test discovery only.

Community consensus can motivate a fixture; it does not silently replace
prototype data or an official mechanic.

## Data record contract

Every canonical record should carry:

- stable key and localized display name;
- record kind: item, fluid, recipe, machine, resource, technology, module,
  beacon, belt, inserter, energy source, quality, surface, or mod override;
- game and expansion version range;
- mod name/version and load-order context when applicable;
- raw value and normalized unit;
- source identifier and source type;
- extraction/retrieval timestamp;
- importer/parser version;
- source fingerprint;
- verification and review state;
- notes for ambiguity, conflict, or unsupported semantics.

## Profiles

A data profile is an immutable, addressable snapshot. It identifies:

- Factorio version;
- base/Space Age mode;
- enabled mods and versions;
- startup settings that affect prototypes;
- quality and difficulty settings where relevant;
- prototype export hash;
- normalizer schema version.

Saved plans and calculation IDs reference the profile rather than a vague
label such as “current Factorio.”

## Import pipeline

```text
Installed prototypes / curated fixture
  -> immutable raw snapshot or fingerprint
  -> schema validation
  -> unit normalization
  -> semantic enrichment
  -> conflict and completeness checks
  -> immutable versioned profile
  -> deterministic engine
```

The importer must preserve unknown fields for forward compatibility where
practical. Unsupported semantics are warnings, not discarded facts.

## Units and normalization

- Rates use a canonical internal unit with explicit display conversion.
- Crafting speed, productivity, consumption, pollution, and quality effects are
  dimensionless multipliers with separately documented stacking rules.
- Energy and power remain distinct.
- Fluid amounts and rates preserve temperature requirements.
- Belt throughput states lane count, stacking assumptions, and direction.
- Fuel records include energy value, category, burnt result, and eligible
  machines.

## Current curated boundary

Version `0.3.0` uses hand-curated TypeScript records for common Factorio 2.0
Nauvis chains and an initial Space Age turbo-belt profile. It intentionally does
not claim complete coverage of:

- every prototype and technology;
- Space Age planets and recipes;
- quality and recycling;
- belt stacking;
- inserter timing;
- fluid topology;
- train and robot logistics;
- complete beacon spatial sharing;
- installed mods.

These limits must remain visible in the UI and documentation until replaced by
the prototype importer.

## Citation and conflict rules

- A calculation result cites its data profile and relevant source records.
- Patch-sensitive facts require an applicable version.
- Two applicable records with incompatible values create a blocking conflict.
- Stale external documentation does not override a current prototype snapshot.
- Manually corrected records require reviewer, reason, and superseded value.
- No recommendation may depend on a record marked unknown, disputed, rejected,
  or incompatible.

## Update workflow

1. Detect or select a new Factorio/mod version.
2. Export prototypes in a controlled environment.
3. Validate and normalize into a new profile.
4. Compare semantic changes against the previous profile.
5. Run canonical ratio and regression suites.
6. Review conflicts and changed assumptions.
7. Publish the profile with migration/recalculation notes.
8. Keep older profiles available for saved plans and historical evidence.

## Copyright boundary

The project stores structured facts, citations, compatible metadata, original
schemas, and small test fixtures. It does not mirror entire copyrighted guides,
videos, wiki dumps, or paid blueprint collections without permission.

