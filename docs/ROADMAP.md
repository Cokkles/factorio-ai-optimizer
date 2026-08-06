# Roadmap

The roadmap distinguishes delivered foundations from complete end-state phase
requirements. A checkmark means the listed capability exists and is tested; it
does not imply the entire future subsystem is finished.

## Current acceptance target — Version 0.4.0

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
- ✅ 57 automated tests

## Phase status

| Phase | Name | Status |
|---:|---|---|
| 0 | Project foundation | Core complete; release packaging remains |
| 1 | Source-of-truth data | Partial curated subset |
| 2 | Deterministic calculations | Core complete; advanced logistics remain |
| 3 | Conversational planner | Deterministic baseline complete |
| 4 | Blueprint parser/analyzer | Core complete; acceptance pending |
| 5 | Blueprint generator | Planned |
| 6 | Manual screenshot analysis | Planned |
| 7 | Companion telemetry mod | Planned |
| 8 | Live passive companion | Planned |
| 9 | Proactive bottleneck detection | Planned |
| 10 | Advanced factory optimization | Planned |
| 11 | Personalized learning companion | Planned |

## Immediate build order

1. Complete prototype import and installed-profile provenance.
2. Expand deterministic tests across full imported data.
3. Validate the Phase 4 codec and analyzer against player-provided blueprints.
4. Extend blueprint analysis as installed-profile prototype data becomes
   available.
5. Generate and validate small blueprint families in Phase 5.
6. Package a repeatable Windows desktop release.
7. Add user-triggered capture and confidence-calibrated recognition.
8. Build optional versioned telemetry.
9. Combine evidence into a recoverable live session context.
10. Introduce conservative proactive alerts.
11. Expand to whole-factory optimization and personalization.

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

## Next deliverable

After Phase 4 acceptance, Phase 5 begins with small constrained blueprint
generation and mandatory codec/structural validation. Prototype import remains
a parallel accuracy prerequisite for broader mod and Space Age claims.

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
