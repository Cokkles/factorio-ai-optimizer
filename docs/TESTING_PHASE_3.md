# Phase 3 testing

## Automated checks

From the repository root:

```powershell
npm install
npm test
npm run typecheck
npm run build
```

Expected:

- the original 33 Phase 3 tests remain within the current 57-test suite;
- TypeScript strict checking passes;
- the Vite production build completes.

## 1. Retest the reported oversized-input defect

Start with a valid 900/min electronic-circuit plan. In **Items / minute**, paste
each value separately:

```text
1000000001
0
-1
not-a-number
```

Also clear the field completely.

For every invalid draft:

- the screen remains visible;
- the last valid plan remains visible and unchanged;
- an inline error identifies the invalid bound;
- Save Plan is disabled;
- no page refresh is required.

Restore `900` and confirm Save Plan is enabled.

## 2. Basic conversational production request

In **Ask Companion**, enter:

```text
I need 60 engines per minute with red belts and no margin
```

Expected structured result:

| Field | Expected |
|---|---:|
| Product | Engine unit |
| Target | 60/min |
| Margin | 0% |
| Belt | Red belt |
| Engine assemblers | 14 |
| Total production machines | 40 |
| Iron ore | 540/min |
| Coal | 30.24/min |

The response should label player-supplied constraints as **Observed** and the
center planner should update without a refresh.

## 3. Rate conversion and common machine names

Enter:

```text
Produce 15 green circuits per second with blue assemblers, electric furnaces, and no modules
```

Expected:

- target request becomes 900/min;
- the retained 10% margin produces a planned output of 990/min;
- Assembling machine 2 is selected;
- Electric furnace is selected;
- coal disappears;
- 11 circuit assemblers and 17 cable assemblers are shown.

Open **Assumptions** in the conversation response and confirm the retained 10%
margin is disclosed.

## 4. Clarification behavior

Enter:

```text
Plan circuits
```

Expected:

- the Companion asks which circuit;
- the current plan does not change.

Then enter:

```text
Plan green circuits
```

Expected:

- the Companion asks for an output rate;
- the current plan still does not change.

## 5. Conversational oversized request

Enter:

```text
Make 1000000001 green circuits per minute
```

Expected:

- an error says the rate cannot exceed 1,000,000,000/min;
- no structured request is applied;
- the current plan and interface remain visible.

## 6. Space Age and full-belt conversion

Enter:

```text
In Space Age make one full turbo belt of engines
```

Expected:

- Space Age profile;
- Turbo belt;
- target request of 3,600/min before margin;
- planned output of 3,960/min with the retained default 10% margin.

This tests profile selection before belt-rate conversion.

## 7. Player defaults and explicit overrides

1. Use direct controls to select red belts, electric furnaces, and 15% margin.
2. Click **Save current as defaults** in the Companion panel.
3. Enter `Make 60 engines per minute`.
4. Confirm red belts, electric furnaces, and 15% margin are applied and labeled
   as retrieved defaults.
5. Enter `Make 60 engines per minute with yellow belts and no margin`.
6. Confirm yellow belts and 0% margin override the saved values.
7. Change Explanation depth to **Concise** and confirm assumption details are
   hidden on the next successful request.
8. Click **Clear defaults**.

## 8. Modules and beacons

Enter:

```text
Make 120 red circuits per minute with assembler 3, electric furnaces, 4 speed module 3 per machine, and 8 beacons
```

Expected:

- Assembling machine 3;
- Electric furnace;
- four Speed module 3 modules requested per machine;
- eight beacons per eligible machine;
- productivity is not placed in beacons;
- the deterministic engine applies slot limits and beacon diminishing returns;
- warnings and assumptions remain visible.

## 9. Unsupported mod context

Enter:

```text
In Krastorio make 60 engines per minute
```

Expected:

- an unsupported-profile response;
- no change to the active plan;
- no guessed Krastorio recipe values.

## 10. Persistence regression

1. Save a Phase 3 plan.
2. Refresh the browser.
3. Load the plan and confirm all structured controls return.
4. Confirm player defaults also remain after refresh.
5. Delete the saved plan and clear defaults.

## Native desktop follow-up

On Windows with the Tauri prerequisites installed:

```powershell
npm run tauri dev
```

Repeat tests 1, 2, 7, and 10. Then run:

```powershell
npm run tauri build
```

Record any difference between browser local-storage behavior and Tauri SQLite
saved-plan behavior as a defect with the exact input and visible result.
