# Product and System Requirements

## Requirement language

`MUST`, `SHOULD`, and `MAY` indicate mandatory, recommended, and optional
behavior. A phase may defer a requirement, but implemented behavior must not
contradict it.

## Functional requirements

### Knowledge and versioning

- The system MUST identify the Factorio version and data profile used by every
  calculation.
- Facts MUST distinguish base game, Space Age, and mod-provided values.
- Conflicting or unknown values MUST produce a refusal, clarification, or
  explicit limitation rather than an invented value.
- Sources SHOULD include authority, URL or file origin, retrieval time, version
  applicability, transformation version, and confidence/review state.
- The prototype importer MUST preserve the raw source snapshot or a verifiable
  fingerprint of it.

### Production planning

- A request MUST define or resolve product, target rate, game profile, available
  machines, and relevant logistics constraints.
- Calculations MUST be deterministic for identical normalized inputs and data.
- Dependency expansion MUST aggregate shared intermediates.
- Machine counts MUST expose exact demand, rounded build count, utilization,
  surplus capacity, and the reason for intentional headroom.
- Module, beacon, productivity, energy, fuel, and quality effects MUST obey
  recipe and machine eligibility.
- Solids, fluids, electricity, heat, trains, robots, and circuit-controlled
  behavior MUST not be collapsed into one generic throughput model.
- Unsupported mechanics MUST remain visible as modeling limits.

### Conversation

- Player instructions MUST outrank stored preferences and inferred context.
- The conversational layer MUST output a validated structured request before a
  calculation is changed.
- Ambiguous products, rates, versions, mods, or constraints MUST trigger a
  targeted clarification.
- The language layer MUST NOT independently invent recipes or production math.
- Explanations MUST label user-provided facts, retrieved facts, assumptions,
  calculations, observations, and inferences.

### Blueprints

- Blueprint strings MUST be decoded and encoded according to their format
  version.
- Imported data MUST retain entity numbers, positions, directions, recipes,
  connections, schedules, filters, tags, and nested books where supported.
- Analysis MUST report unsupported entities or fields rather than dropping them
  silently.
- Generation MUST use an intermediate representation and validate collisions,
  reach, connections, power coverage, logistics, technology constraints, and
  round-trip stability.
- A generated blueprint MUST import successfully before it can be labeled
  validated; throughput claims require simulation or in-game fixture evidence.

### Vision and telemetry

- Capture MUST be user-triggered or explicitly enabled and locally visible.
- Observations MUST include timestamp, source, region/surface context,
  confidence, and freshness.
- The system MUST distinguish visible evidence from inferred factory state.
- Off-screen areas MUST remain unknown unless supported by blueprint, telemetry,
  or prior still-valid evidence.
- Optional telemetry MUST use a version handshake and a documented schema.
- Visual and telemetry conflicts MUST be preserved and surfaced.

### Recommendations and alerts

- Recommendations MUST identify the objective, constraints, evidence, expected
  effect, tradeoffs, confidence, and reversible next action.
- Bottleneck alerts MUST require duration/severity thresholds and cooldowns.
- Intentional idling, buffers, clocking, backup lines, and player preferences
  SHOULD suppress or downgrade irrelevant alerts.
- The smallest practical correction SHOULD be preferred when the player asks to
  avoid rebuilding.

### Personalization

- Preferences MUST be editable, inspectable, exportable, and clearable.
- Preferences MUST NOT be described as universally optimal.
- Skill or knowledge estimates MUST cite repeated evidence and confidence.
- Teaching recommendations SHOULD separate immediate adaptation from deliberate
  practice.

### Disputes and corrections

- The user MUST be able to dispute inputs, timestamps, classifications,
  calculations, blueprint conclusions, or recommendations.
- The original evidence and conclusion MUST remain immutable.
- Reanalysis MUST record algorithm/data versions and show the delta.
- Verified corrections SHOULD become regression fixtures or evaluation cases.

## Non-functional requirements

### Reliability

- Invalid draft input MUST NOT destroy the last valid plan or blank the UI.
- Writes MUST be atomic or recoverable.
- Repeated operations SHOULD be idempotent.
- Schema changes MUST include migration and backward-compatibility tests.
- The application SHOULD remain useful without network connectivity.

### Performance

- Draft validation and ordinary calculator updates SHOULD feel immediate.
- Heavy graph optimization, prototype import, and image analysis MAY run as
  cancellable background jobs.
- Capture SHOULD use change detection and region selection to avoid unnecessary
  processing.
- Cache keys MUST include relevant data/profile, settings, and algorithm
  versions.

### Privacy and security

- Local storage and loopback communication are the defaults.
- Secrets MUST use environment variables or operating-system credential storage.
- Full-session upload MUST be opt-in.
- Retention settings MUST control screenshots, derived crops, logs, and model
  requests.
- File access MUST be limited to configured project/evidence roots.
- External requests MUST disclose what evidence is being sent.

### Accessibility and usability

- Important status must not depend on color alone.
- Numeric fields require labels, units, bounds, and inline recovery guidance.
- Keyboard navigation and scalable text SHOULD be supported.
- Results SHOULD offer concise, normal, and technical explanation levels.

## Acceptance definition

A feature is complete only when implementation, deterministic tests, failure
tests, user-facing documentation, version notes, and a repeatable acceptance
procedure all exist.

