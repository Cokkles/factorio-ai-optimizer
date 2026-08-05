# Roadmap

## Phase 0 — Foundation

- ✅ Desktop/browser shell and repository structure
- ✅ Deterministic evidence boundary
- ✅ Local persistence adapter
- ✅ Automated core regression tests
- 🚧 Windows-native build verification and signed releases

## Phase 1 — Source-of-truth data

- ✅ Curated Factorio 2.0 common-production subset
- ✅ Base and initial Space Age profile separation
- 🚧 Complete prototype-data importer with source metadata
- ⏳ Installed-mod fingerprint and overrides
- ⏳ Quality, planet, recycling, and belt-stacking rules

## Phase 2 — Deterministic calculations

- ✅ Recipe graph, shared demand, raw inputs, exact/build machine counts
- ✅ Defensive numeric validation with last-valid-plan preservation
- ✅ Raw text-backed numeric drafts and exact `1000000001` UI regression guard
- ✅ Exact/whole belt checks and average utilization
- ✅ Tier 1–3 direct modules, slot limits, and productivity eligibility
- ✅ Normal Factorio 2.0 beacon effects with diminishing returns
- ✅ Expected/installed electric power and burner-furnace fuel demand
- ✅ Mining-productivity Ratio Lab support
- ✅ Stable calculation keys and deterministic regression tests
- ✅ Phase 2 engine and acceptance documentation
- ⏭️ Inserter, pipe topology, train capacity, spatial beacon sharing, belt
  stacking, and multi-product optimization remain advanced logistics work

## Phase 3 — Conversational planner

- ✅ Deterministic local advisor actions
- ✅ Natural-language intent and constraint schema for the curated data set
- ✅ Product/rate/profile/belt/machine/margin/module/beacon extraction
- ✅ Clarification, unsupported-context, and assumption rules
- ✅ Editable local player-default profile with explicit-request precedence
- ✅ Evidence labels and deterministic-engine routing
- ✅ 33 total automated calculation, input, parser, and data tests
- ⏳ Optional external model connection and tool routing
- ⏳ Voice input and richer multi-turn slot filling

## Phase 4 — Blueprint analysis

- 🚧 Blueprint decoder/encoder and round-trip tests
- ⏳ Entity graph, bill of materials, recipe and connection extraction
- ⏳ Structural, power, logistics, and throughput validation

## Phase 5 — Blueprint generation

- ⏳ Structured blueprint intermediate representation
- ⏳ Validated templates for smelting, circuits, gears, science, and mining
- ⏳ Collision, logistics, technology, and in-game fixture tests

## Phase 6 — Screenshot analysis

- ⏳ User-triggered window/region capture
- ⏳ UI classification, OCR, tooltip, entity, and belt recognition
- ⏳ Confidence labels and missing-evidence workflow

## Phase 7 — Companion telemetry mod

- ⏳ Selected entity, recipe, status, research, production, power, and trains
- ⏳ Secure local transport and version handshake

## Phase 8 — Live companion

- ⏳ Voice, hotkeys, session timeline, quiet mode, and clipboard blueprints
- ⏳ Conservative bottleneck alerts with duration, severity, and cooldowns
- ⏳ Dispute/correction ledger and evaluation feedback
