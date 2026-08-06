# Roadmap

The roadmap distinguishes delivered foundations from complete end-state phase
requirements. A checkmark means the listed capability exists and is tested; it
does not imply the entire future subsystem is finished.

## Current acceptance target — Version 0.5.0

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
- ✅ 69 automated tests

## Phase status

| Phase | Name | Status |
|---:|---|---|
| 0 | Project foundation | Core complete; release packaging remains |
| 1 | Source-of-truth data | Partial curated subset |
| 2 | Deterministic calculations | Core complete; advanced logistics remain |
| 3 | Conversational planner | Deterministic baseline complete |
| 4 | Blueprint parser/analyzer | Core complete; player accepted |
| 5 | Blueprint generator | Core ready for acceptance |
| 6 | Manual screenshot analysis | Planned |
| 7 | Companion telemetry mod | Planned |
| 8 | Live passive companion | Planned |
| 9 | Proactive bottleneck detection | Planned |
| 10 | Advanced factory optimization | Planned |
| 11 | Personalized learning companion | Planned |

## Immediate build order

1. Complete prototype import and installed-profile provenance.
2. Expand deterministic tests across full imported data.
3. Validate Phase 5 generated layouts against in-game placement and throughput.
4. Extend blueprint analysis and generation as installed-profile prototype data becomes
   available.
5. Expand generated families after inserter, lane, and collision data is exact.
6. Complete the Windows-native installer acceptance pass.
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

## Phase 5 delivered scope

Version `0.5.0` generates smelting columns, iron-gear lines,
automation-science lines, and green-circuit cells; enforces bounded machine and
belt capacity; performs mandatory codec/structural validation; and supplies a
repeatable Windows desktop build. Prototype import remains a parallel accuracy
prerequisite for broader mod, Space Age, mining, loader, and mall claims.

## Next deliverable

After Phase 5 acceptance, Phase 6 adds user-triggered screenshot capture and
confidence-bounded factory vision. Installer signing and full prototype import
remain parallel release and data-completeness tracks.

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
