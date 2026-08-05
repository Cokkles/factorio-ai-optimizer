# Phase 2 deterministic calculation engine

## Completion boundary

Phase 2 establishes a reproducible mathematical core for the currently curated
Factorio 2.0 data profile. Natural-language interpretation, blueprint parsing,
screen capture, telemetry, and spatial layout generation are separate later
phases.

The engine accepts a structured `PlanRequest`, validates it, expands the recipe
graph, and returns a `ProductionPlan`. The same request produces the same
calculation key and result.

## Request inputs

A request selects:

- game profile and target product;
- target items per minute and expansion margin;
- assembler, furnace, and transport-belt tier;
- one direct module type and count per eligible machine;
- one beacon module type, beacon count affecting each machine, and modules per
  beacon.

The current UI applies one strategy across the chain. The engine still evaluates
each recipe separately for machine slots and productivity eligibility.

## Input validation

The engine rejects:

- non-finite, zero, or negative target rates;
- target rates above 1,000,000,000 items/minute;
- margins outside 0–500%;
- fractional or negative module and beacon counts;
- unknown profiles, recipes, machines, belts, or modules;
- productivity modules in beacons;
- beacon counts without a selected beacon module.

The UI keeps numeric text as a draft. An invalid draft displays an inline error
but does not replace the last valid request or plan. This fixes the Phase 1
blank-screen failure.

## Dependency expansion

For requested target rate \(T\) and margin percentage \(m\):

\[
P = T \times \left(1 + \frac{m}{100}\right)
\]

For a recipe output amount \(o\) and productivity multiplier \(p\), crafts
per minute are:

\[
C = \frac{P}{o \times p}
\]

Every ingredient demand is \(C\) times its recipe amount. Recursive demands
for the same intermediate are summed before machines are calculated. A path
guard rejects recipe cycles.

## Direct modules

Tier 1–3 speed, productivity, and efficiency values are stored as structured
profile data.

For a machine with \(s\) slots, requested direct-module count \(r\), and an
eligible recipe:

\[
d = \min(s, r)
\]

Productivity modules are skipped for ineligible recipes and reported as a
warning. Speed and efficiency modules may still apply.

## Beacon effects

Phase 2 models normal-quality Factorio 2.0 beacons. A normal beacon has
distribution effectivity 1.5 and two module slots. Beacon effects apply only to
eligible non-burner machines; stone and steel furnaces receive no beacon effect.

For \(n\) beacons affecting a machine, Factorio 2.0 transmission per beacon is:

\[
e_n = \frac{1.5}{\sqrt{n}}
\]

With \(b\) modules in each beacon, the aggregate equivalent module count is:

\[
E = n \times b \times e_n = 1.5b\sqrt{n}
\]

This captures the current square-root diminishing return. Productivity modules
are rejected in beacons.

The planner models a requested number of beacons affecting every eligible
non-burner machine. It does not place beacons spatially. Therefore beacon
electrical draw is shown only as a conservative upper bound in which no beacon
is shared.

## Machine throughput

The combined speed multiplier is additive across direct and beacon module
effects, with Factorio's 20% minimum:

\[
S = \max(0.2, 1 + \Sigma\text{speed bonuses})
\]

The productivity multiplier is:

\[
Q = 1 + \Sigma\text{eligible direct productivity bonuses}
\]

For machine crafting speed \(c\), recipe time \(t\), and recipe output \(o\):

\[
R = \frac{o \times Q \times c \times S}{t} \times 60
\]

where \(R\) is output per machine per minute.

Then:

\[
M_{exact} = \frac{P}{R}
\]

\[
M_{build} = \lceil M_{exact} \rceil
\]

\[
U = \frac{M_{exact}}{M_{build}} \times 100
\]

The build table shows exact demand, whole machines to place, utilization, speed,
productivity, and expected power.

## Belts

For item flow \(F\) per minute and belt throughput \(B\) items per second:

\[
L_{exact} = \frac{F}{60B}
\]

\[
L_{build} = \lceil L_{exact} \rceil
\]

The displayed utilization is average utilization across the built belts:

\[
L_{utilization} = \frac{L_{exact}}{L_{build}} \times 100
\]

The current model assumes fully compressed, unstacked belts. Lane assignment,
sideloading, inserter throughput, and Space Age belt stacking are not modeled.

## Electric power

Module energy effects are additive and use the 20% minimum multiplier:

\[
E = \max(0.2, 1 + \Sigma\text{energy bonuses})
\]

For base machine power \(W\):

\[
W_{machine} = W \times E
\]

Demand-weighted expected production power is:

\[
W_{expected} = M_{exact} \times W_{machine}
\]

Installed machine capacity is:

\[
W_{installed} = M_{build} \times W_{machine}
\]

Electric and burner machines are reported separately. Inserters, pumps, roboports,
and spatially shared beacon power are excluded.

## Burner fuel

Stone and steel furnaces are classified as burner machines. With expected burner
power \(W_b\) in kW and fuel value \(V\) in MJ/item:

\[
Fuel/min = \frac{W_b \times 60}{1000V}
\]

The current curated profile assumes coal at 4 MJ/item. Fuel demand is merged with
recipe coal demand and labeled as fuel or combined demand.

## Ratio Lab

Ratio Lab calculates:

- drills per belt from belt rate, drill output, and mining productivity;
- furnaces per compressed belt for 3.2-second plate recipes;
- furnaces per compressed belt for 16-second steel recipes.

Mining productivity changes drill count but not furnace count.

## Determinism

The calculation result contains no timestamp. A stable FNV-1a key is derived
from the normalized flat request. This makes repeated input equality testable and
keeps language-model behavior outside the arithmetic boundary.

## Known limitations

Phase 2 does not yet model:

- complete vanilla or Space Age prototype data;
- mod overrides;
- quality, recycling, built-in productivity, or planet rules;
- belt stacking and lane-level geometry;
- inserter throughput;
- pipe topology and fluid throughput;
- mining productivity inside full production chains;
- alternate fuels and burner efficiency variations;
- beacon placement and sharing;
- train, robot, pollution, research, or construction cost;
- multi-product optimization.

These are explicit future inputs or subsystems rather than guessed values.
