# Interface Design System

## Design objective

The application should feel like a modern industrial command console in the
Factorio world: dense and mechanical where useful, but smoother and easier to
scan than the game UI. The system combines a dark factory atmosphere with
Discord-like panel spacing, gradients, shadows, rounded edges, and clear state.

## Identity

The primary application mark is a masked engineer with blue visor lights inside
an aged copper gear and circuit ring. It is used for the sidebar, companion
status, Windows icon, onboarding, and future assistant presence. Dense scenery
belongs at panel edges and empty states, not behind active tables or forms.

## Semantic color contract

| Treatment | Meaning |
|---|---|
| Copper border, glow, or fill | Editable, actionable, or selected |
| Blue-slate inset panel | Calculated, generated, informational, read only |
| Green | Valid, current, connected, or verified |
| Amber | Assumption, warning, or uncertainty |
| Red | Invalid, blocked, or mechanically impossible |
| Blue focus outline | Keyboard focus and accessibility |

Color is never the only signal. Text labels, icons, affordances, and state words
must repeat the meaning.

## Editable controls

Editable regions must:

- begin with an **Editable Setup** label;
- use warm background tones and copper borders;
- use ordinary form controls;
- show a pencil, dropdown chevron, or other conventional affordance;
- retain the raw invalid draft while protecting the last committed value;
- place a focused error next to the affected field;
- never resemble a flat metric card.

## Calculated and generated results

Read-only regions must:

- begin with **Calculated Results · Read Only** or an equivalent explicit label;
- use cool blue-slate panels;
- display a lock/calculator/generated indicator;
- remain selectable and copyable;
- expose evidence and assumptions;
- never gain an input-like copper outline on hover.

## Navigation registry

Primary tools use a single typed registry containing identifier, label, icon,
description, and phase. New tools can be inserted without rebuilding the
sidebar. Future Factory Vision, Live Session, and Smart Alerts entries are
visually separated and non-interactive until their implementation phases.

## Context and right rail

The persistent context bar owns:

- game/profile version;
- base or Space Age context;
- selected profile source;
- surface placeholder;
- data freshness;
- comfortable or compact density.

The right rail is an extension surface for companion identity, notifications,
source status, screenshot capture, telemetry, surface selection, confidence,
and provenance. Incomplete integrations remain phase-labeled and disabled.

## Density

Comfortable density is the normal desktop default. Compact density reduces
padding and result-card height for use beside Factorio. The choice is local and
persistent. Compact mode must not remove labels, warnings, or source state.

## Accessibility

- Keyboard focus uses a blue outline independent of copper selection.
- Disabled future controls remain labeled with their phase.
- Errors use `role="alert"`; clipboard and generation success use status text.
- Form labels remain attached to their controls.
- Text contrast takes priority over atmospheric imagery.
- Motion is not required to understand state.

## Extensibility rules

- Reuse semantic variables rather than page-specific colors.
- Register navigation and future panels instead of hard-coding scattered links.
- Keep source, confidence, freshness, and editability visible as later evidence
  types arrive.
- Do not activate future controls as decorative theater.
- A new theme may change texture and palette values but cannot change the
  semantic meaning of editable, calculated, valid, warning, or error states.
