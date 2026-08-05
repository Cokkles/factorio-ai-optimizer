# Phase 3 conversational planner

## Purpose

Phase 3 lets a player describe a supported production goal without manually
setting every planner control. It is an interpretation layer over the existing
deterministic engine, not an alternative calculation engine.

Success criterion:

> A player can request a target product and rate in ordinary language, review
> the extracted constraints and assumptions, and receive the same validated
> plan that direct structured controls would produce.

## Request pipeline

1. Preserve the exact player text for the visible conversation turn.
2. Detect unsupported mod context before applying any state.
3. Apply editable saved defaults as lower-priority retrieved context.
4. Extract an explicit game profile when supplied.
5. resolve a supported product or ask a clarification question.
6. Extract or convert the output rate.
7. Extract optional belt, margin, assembler, furnace, module, and beacon
   constraints.
8. Allow explicit constraints to replace conflicting saved defaults.
9. Validate the complete `PlanRequest` with the deterministic engine.
10. Apply the request only after validation succeeds.

No partially parsed or invalid request replaces the current plan.

## Supported intent schema

The parser can currently populate:

```text
profileId
targetItemId
targetRatePerMinute
surplusPercent
assemblerId
furnaceId
beltId
moduleId
moduleCount
beaconModuleId
beaconCount
beaconModulesPerBeacon
```

Supported rate forms include:

- `60 per minute`
- `60 items/min`
- `15 per second`
- `one full yellow belt`
- `one full red belt`
- `one full blue belt`
- `one full turbo belt` under Space Age

Per-second values are converted deterministically by multiplying by 60. A full
belt uses the selected profile's unstacked belt throughput.

## Product vocabulary

The parser recognizes the current curated recipe set and common aliases,
including:

| Player phrase | Structured product |
|---|---|
| green/electronic circuits | `electronic-circuit` |
| red/advanced circuits | `advanced-circuit` |
| blue/processing circuits | `processing-unit` |
| engines | `engine-unit` |
| gears | `iron-gear-wheel` |
| red/automation science | `automation-science-pack` |
| green/logistic science | `logistic-science-pack` |
| blue/chemical science | `chemical-science-pack` |

Bare `circuits` and bare `science` are treated as ambiguous. The Companion asks
which item the player means rather than selecting one silently.

## Constraint precedence

Highest to lowest priority:

1. Explicit text in the current request.
2. Saved player defaults.
3. Current structured plan state.

Direct requests therefore always override preferences. Optional settings that
remain unchanged are disclosed as assumptions in detailed explanation mode.

## Player preference profile

Phase 3 can locally retain:

- game profile;
- belt tier;
- assembler tier;
- furnace type;
- expansion margin;
- concise or detailed explanation depth.

The player can save the current controls as defaults or clear the defaults from
the Companion panel. Preferences affect only omitted optional constraints. They
do not become game facts and do not silently override a direct request.

## Evidence labels

| Label | Meaning |
|---|---|
| Observed | Parsed directly from the current player message |
| Retrieved | Loaded from the editable local preference profile |
| Assumed | Retained from the current structured plan |
| Calculated | Produced by the deterministic production engine |

Conversation interpretation and production calculation remain visibly
separate. A correctly parsed request can still fail engine validation; in that
case the plan is not applied.

## Clarification and refusal rules

The parser returns a clarification without changing the plan when:

- product is absent;
- rate is absent and the player did not refer to the current plan;
- product family is ambiguous;
- the message is empty.

It returns an unsupported or error response without changing the plan when:

- a mod or mod pack without a loaded data profile is named;
- rate is non-finite, zero, negative, or above 1,000,000,000/min;
- margin, modules, or beacons violate deterministic limits;
- an extracted configuration is incompatible with the selected profile.

## Oversized-input incident boundary

Phase 2 already rejected `1000000001` inside `calculatePlan`, but that test did
not prove the live text-edit path would remain stable. Phase 3 adds a separate
draft parser used before state commit and tests the exact reported value at both
the raw-input and conversational boundaries.

The target control is now a text-backed numeric draft. This avoids browser
number-input coercion, preserves the exact invalid text for correction, and
keeps the last valid structured number untouched. A React error boundary is a
final recovery mechanism, not the expected validation path.

## Privacy

- Parsing occurs locally.
- Preferences remain in application-local storage.
- No player message is sent to an external model or service.
- No Factorio window, save, or telemetry is accessed.

## Current limitations

- Rule-based vocabulary rather than general language-model understanding.
- One production target per request.
- No multi-turn slot filling beyond referring to the current plan.
- No installed-mod vocabulary or prototype-driven synonyms.
- No voice input.
- No blueprint import or generation.
- No screen, telemetry, or live factory context.

These boundaries are intentional. Later model-backed interpretation must still
emit the same validated intent schema and call the deterministic engine rather
than inventing rates or ratios.
