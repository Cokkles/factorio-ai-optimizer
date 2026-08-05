# Roadmap

The roadmap distinguishes delivered foundations from complete end-state phase
requirements. A checkmark means the listed capability exists and is tested; it
does not imply the entire future subsystem is finished.

## Current stable target — Version 0.3.0

- ✅ Browser and Tauri desktop foundation
- ✅ Curated Factorio 2.0 data subset
- ✅ Deterministic production engine for supported chains
- ✅ Module, beacon, belt, fuel, and power calculations
- ✅ Natural-language request parser and clarification
- ✅ Saved plans and editable player defaults
- ✅ 33 automated tests
- ✅ Detailed project, safety, data, evaluation, and setup documentation

## Phase status

| Phase | Name | Status |
|---:|---|---|
| 0 | Project foundation | Core complete; release packaging remains |
| 1 | Source-of-truth data | Partial curated subset |
| 2 | Deterministic calculations | Core complete; advanced logistics remain |
| 3 | Conversational planner | Deterministic baseline complete |
| 4 | Blueprint parser/analyzer | Next implementation phase |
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
3. Implement blueprint codec and semantic round-trip fixtures.
4. Add blueprint entity graph, bill of materials, and structural validation.
5. Generate and validate small blueprint families.
6. Package a repeatable Windows desktop release.
7. Add user-triggered capture and confidence-calibrated recognition.
8. Build optional versioned telemetry.
9. Combine evidence into a recoverable live session context.
10. Introduce conservative proactive alerts.
11. Expand to whole-factory optimization and personalization.

## Phase 4 next deliverable

The next development milestone is blueprint analysis, not continuous computer
vision. The first Phase 4 increment should:

- decode ordinary blueprint strings and books;
- preserve all supported fields;
- construct an entity and connection graph;
- produce a bill of materials;
- report recipes, power entities, belts, inserters, and obvious collisions;
- re-encode and compare semantic equivalence;
- include sanitized real-game fixtures and invalid-string tests.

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
