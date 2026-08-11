# Safety, Privacy, and Integration Boundary

## Operating principle

The companion is advisory. It observes information the player deliberately
provides, calculates, explains, drafts blueprints, and offers reversible next
steps. It does not become an unattended gameplay controller.

## Allowed integration surface

- Read user-selected blueprint strings and save files when explicitly enabled.
- Capture the Factorio window or a selected region through ordinary desktop
  APIs.
- Read files deliberately exported by the game or companion mod.
- Receive hotkeys, voice requests, clipboard content, and UI actions.
- Run a documented Factorio companion mod that exports approved structured
  state through ordinary mod APIs.
- Store and analyze the player's own screenshots, sessions, plans, and
  preferences.
- Query public mechanics sources outside gameplay.

## Prohibited or deferred capabilities

- Process-memory reading or modification.
- DLL injection, driver installation, or protection bypasses.
- Network interception or manipulation.
- Automated combat, movement, inventory handling, or unattended play.
- Hidden-information extraction unavailable through normal play or documented
  mod APIs.
- Automatic factory changes without explicit preview and player approval.
- Silent continuous recording or external upload.

## Action levels

1. **Observe** — record evidence and uncertainty.
2. **Analyze** — calculate or classify without altering the game.
3. **Recommend** — explain an optional change and expected outcome.
4. **Prepare** — generate a blueprint or checklist for review.
5. **Transfer** — copy an approved blueprint to the clipboard.

The first releases stop at level 5. Direct in-game placement or autonomous
control requires a separate design and safety review and is not on the current
roadmap.

## Local-first data flow

```text
Detect request/change locally
  -> capture only the relevant region or structured event
  -> extract local observations
  -> run deterministic calculations locally
  -> optionally send the minimum evidence for higher-level reasoning
  -> store result, provenance, and retention metadata
  -> expire temporary frames according to policy
```

## Retention classes

- **Ephemeral frames:** discarded after extraction unless the user preserves
  them for a dispute.
- **Session observations:** timestamped structured records with configurable
  retention.
- **User artifacts:** saved plans, blueprints, preferences, and corrections
  retained until deleted.
- **Evaluation evidence:** retained only with explicit inclusion and redaction.
- **Secrets:** never stored in Git or ordinary logs.

## External AI boundary

External model use is optional and not present in version `0.8.2`. When added:

- the UI identifies the provider and evidence being submitted;
- complete sessions are not uploaded by default;
- deterministic calculations remain local and authoritative;
- secrets use environment or operating-system credential storage;
- the player can disable network reasoning without losing calculator features;
- responses are treated as interpretations subject to validation.

## Screenshot and telemetry safeguards

- Capture state must be visible and easy to pause.
- The Phase 8 in-game button takes one screenshot only when pressed; the mod
  does not run a continuous screenshot timer.
- Capture requests, PNGs, and telemetry are restricted to fixed
  `script-output/factorio-ai-companion` paths and remain local.
- Window titles, notifications, and unrelated monitors are excluded where
  possible.
- OCR confidence and crop boundaries are preserved.
- Telemetry schemas are versioned and reject incompatible handshakes.
- Stale evidence expires from current-state reasoning.
- A screenshot never proves the state of an unseen production area.

## Security requirements

- Local services bind to loopback by default.
- Non-loopback access requires authentication and an explicit configuration.
- File APIs are restricted to configured roots.
- Destructive actions require target preview and confirmation.
- Logs redact tokens, local identifiers, and imported private paths where
  practical.
- Dependency and release builds should use locked versions and integrity checks.

## Review checklist

Every new integration must answer:

1. What exact evidence is read, from where, and for how long?
2. Can the feature reveal information unavailable through ordinary play?
3. Does it create game input or modify game state?
4. Can it be disabled without breaking the deterministic planner?
5. Is the action visible, reversible, and attributable to the user?
6. Are failure, stale-data, and permission-denied behaviors documented?

An unsafe answer blocks implementation until the design is changed.
