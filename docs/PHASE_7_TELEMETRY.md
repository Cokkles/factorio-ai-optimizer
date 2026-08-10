# Phase 7 — Companion Mod and Telemetry

Version `0.7.0` introduces an optional Factorio 2.0 runtime mod and a native
desktop telemetry reader. The bridge is advisory and read-only relative to the
game. It does not create input actions, change entities, read process memory,
inject code, intercept network traffic, or reveal uncharted information.

## Data flow

1. The player explicitly installs/enables `Factorio AI Companion Telemetry`.
2. The mod samples once every 60 game ticks and immediately when the selected
   entity changes.
3. Factorio writes one bounded JSON snapshot through the documented
   `helpers.write_file` API to its local `script-output` directory.
4. The packaged Tauri app reads only the fixed telemetry path and validates the
   schema/protocol handshake before displaying facts.
5. An invalid, oversized, incompatible, missing, or stale snapshot never
   replaces the last valid state.

Windows path:

```text
%APPDATA%\Factorio\script-output\factorio-ai-companion\telemetry.json
```

The app also supports deliberate JSON file import for browser development and
diagnostics. Imported files pause automatic polling.

## Schema v1

The root handshake contains:

- `schemaVersion: 1`
- `kind: factorio-ai-companion-snapshot`
- mod name, mod version, and `protocolVersion: 1`
- advertised capability strings
- Factorio version, tick, session identifier, and active-mod fingerprint input

Current payloads include:

- player force, surface, position, and zoom when available;
- selected entity prototype/type, position, direction, footprint, quality, and
  unit number when assigned;
- exact entity status, recipe, recipe quality, and installed modules when the
  runtime API supports them;
- electric-network connection/ID, energy buffer, circuit-disabled state, belt
  shape, and inserter pickup/drop positions when applicable;
- active research and progress;
- bounded top production/consumption lifetime totals for the current force and
  surface;
- train count, player-visible alert count, and surface list;
- version-compatible train lookup and individual player-alert counting;
- sorted active mod names/versions for a deterministic profile fingerprint.

Lua JSON tables omit keys whose value is `nil`. The desktop parser normalizes
only documented nullable fields to `null`; missing required fields still reject
the snapshot.

## Freshness and retention

- **Live:** file modified within 3.5 seconds.
- **Delayed:** 3.5–15 seconds.
- **Stale:** older than 15 seconds.
- The UI retains at most 30 recent in-memory samples for the current app
  session and shows the newest eight.
- The mod overwrites one current JSON file instead of accumulating telemetry on
  disk.
- The repository never stores user telemetry.

Factorio pauses, save operations, disabled mods, and closed games naturally
produce delayed/stale state. Stale state remains inspectable but is not labeled
live.

## Vision correlation

Phase 7 compares the current selected entity with the newest recent Phase 6 OCR
observation only when OCR contains an exact supported entity name.

- Matching names are marked corroborated.
- Different names are preserved as a conflict.
- Stale, missing, or ambiguous OCR is marked unavailable.

A conflict is not automatically resolved because the screenshot and telemetry
may describe different objects. The UI asks the player to reselect and
recapture.

## Native security boundary

The desktop backend exposes two narrow commands:

- read the fixed telemetry JSON file, with a 2 MB limit;
- install/update three known, embedded mod files in the fixed Factorio mods
  directory after the player presses the install button.

There is no arbitrary path argument in either command. The mod can be removed
by deleting `%APPDATA%\Factorio\mods\factorio-ai-companion-telemetry` and the
rest of the companion remains functional.

## Explicit Phase 7 limits

This phase does not yet:

- construct a whole-factory entity/flow graph;
- calculate rolling per-minute production rates for every item;
- inspect every belt segment or hidden inventory continuously;
- automatically map screenshot pixels to world coordinates;
- provide proactive alerts or unattended monitoring advice;
- send telemetry to an external model;
- create or execute Factorio input.

Those capabilities require the Phase 8 session model and later bounded
optimization work. Phase 7 establishes trustworthy exact selected-state
evidence and connection behavior first.
