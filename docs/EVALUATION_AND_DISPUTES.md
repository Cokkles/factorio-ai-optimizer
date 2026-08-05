# Evaluation, Disputes, and Corrections

## Why this exists

A convincing explanation is not proof that a factory calculation, visual
classification, or recommendation is correct. The project therefore evaluates
deterministic math, blueprint behavior, perception, conversation, and practical
companion quality separately.

## Evaluation layers

### Data tests

- Schema validity and stable identifiers
- Version and mod applicability
- Unit normalization
- Required source/provenance metadata
- Conflict and unknown-state behavior
- Semantic diffs between data profiles
- Round-trip preservation of raw prototype fields

### Calculation tests

- Known recipe ratios and shared intermediates
- Exact and rounded machine counts
- Direct module eligibility and slot limits
- Beacon transmission and diminishing returns
- Energy consumption floors and burner fuel
- Productivity across dependency chains
- Belt lanes, stacking, and saturation
- Fluid demand and temperature constraints
- Mining productivity
- Space Age and quality/recycling chains
- Modded prototype overrides
- Stable calculation IDs and repeatability

Every calculation fixture identifies the profile, inputs, expected outputs,
tolerance, and origin of the expected value.

### Blueprint tests

- Decode and encode validity
- Entity and connection preservation
- No collisions or unreachable interactions
- Complete power coverage
- Valid direction, recipe, filter, and technology choices
- Complete input/output logistics under stated assumptions
- Bill of materials accuracy
- Round-trip semantic equivalence
- In-game import and stated-throughput fixture verification

### Visual tests

- Window and UI-screen classification
- OCR and tooltip extraction
- Entity type, orientation, and recipe recognition
- Belt direction and occupancy
- Machine count and status
- Confidence calibration
- Occlusion, zoom, lighting, and resolution robustness
- Explicit unknown-state accuracy

### Conversation tests

- Product and rate extraction
- Per-second/per-minute conversion
- Explicit constraint precedence
- Saved-default precedence
- Ambiguity and clarification
- Unsupported mod/version refusal
- Malformed, blank, negative, non-finite, and oversized input
- Evidence and assumption labeling
- Consistent structured output across paraphrases

### Companion-quality tests

- Does not invent off-screen factory state
- Separates observation from inference
- Explains intentional rounding and tradeoffs
- Recommends the smallest viable correction when requested
- Respects deliberate inefficiency and design preferences
- Avoids repeated or low-severity alerts
- Recognizes stale context
- Revises conclusions after verified correction

## Test corpus structure

Evaluation cases should contain:

- stable case ID and category;
- game/data profile;
- sanitized input evidence;
- expected normalized observation or result;
- allowed tolerance and acceptable alternatives;
- expected refusal/clarification behavior;
- source or in-game validation note;
- known limitations;
- date, reviewer, and implementation version.

Private player evidence does not enter the shared corpus automatically.

## Release gates

A phase is complete only when:

1. automated tests pass;
2. type checking and production build pass;
3. documented user acceptance tests pass on Windows where applicable;
4. new facts have provenance;
5. failure and recovery behavior is tested;
6. known limitations are visible;
7. regression fixtures exist for confirmed defects;
8. documentation matches the released behavior.

## Dispute model

A dispute may target:

- source data or version selection;
- input parsing or assumed constraint;
- recipe or throughput calculation;
- blueprint entity, connection, or performance conclusion;
- screenshot/OCR/entity classification;
- timestamp or session association;
- bottleneck diagnosis;
- preference or learning-profile conclusion;
- recommendation, priority, or expected impact.

A dispute record contains:

- dispute ID and status;
- target result and immutable original version;
- evidence references and relevant time range;
- user explanation and proposed correction;
- category and severity;
- data, algorithm, prompt/model, and application versions;
- reviewer/adjudicator and timestamps;
- rerun result and changed fields;
- final resolution and regression/evaluation linkage.

## Workflow

```text
Open dispute
  -> preserve original evidence and conclusion
  -> isolate relevant segment/input/profile
  -> reproduce with recorded versions
  -> rerun current analysis
  -> compare original, rerun, and proposed correction
  -> accept, partially accept, reject, or mark unresolved
  -> update derived output without overwriting history
  -> add verified case to regression/evaluation corpus
```

## Status values

- `open` — received but not reproduced
- `investigating` — evidence and versions assembled
- `needs_evidence` — decision cannot be made from available material
- `accepted` — original conclusion was materially incorrect
- `partially_accepted` — some fields or reasoning were incorrect
- `rejected` — original result remains supported
- `superseded` — a newer dispute or version replaced this review
- `closed_unresolved` — uncertainty remains and is recorded explicitly

## Learning from corrections

Verified corrections may update:

- deterministic regression tests;
- data records and source review state;
- parser vocabulary and clarification rules;
- vision training/evaluation sets;
- thresholds and alert cooldowns;
- prompts and model-selection policy;
- documentation and user guidance.

They must not be treated as universal truth without checking scope, version,
mod profile, and evidence independence.

