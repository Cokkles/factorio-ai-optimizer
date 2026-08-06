# Phase 4 acceptance testing

## Automated gate

From PowerShell in the repository root:

```powershell
npm install
npm test
npm run typecheck
npm run build
npm run dev
```

Version `0.4.0` should report **57 passing tests**. Open the Vite address,
normally <http://localhost:1420>.

## 1. Safe fixture baseline

1. Open **Blueprint Analyzer** in the left navigation.
2. Click **Load safe test fixture**.

Expected header:

| Result | Expected |
|---|---:|
| Root | blueprint |
| Label | Phase 4 circuit cell |
| Version | 2.0.66.0 |
| Blueprints | 1 |
| Entities | 6 |
| Tiles | 2 |
| Explicit wire edges | 1 |
| Semantic round trip | passed |

Expected materials include:

| Item | Count |
|---|---:|
| Transport belt | 2 |
| Medium electric pole | 2 |
| Speed module | 2 |
| Concrete | 2 |
| Assembling machine 2 | 1 |
| Inserter | 1 |

The configured electronic-circuit assembler should show **90/min unmodified
profile capacity**. This estimate intentionally ignores the fixture's inserted
speed modules.

## 2. Round-trip import

1. Click **Copy string**.
2. In Factorio, open the blueprint library with `B`.
3. Choose **Import string**, paste, and import it.
4. Confirm the label and six entities are present.

This is the strongest manual check that the browser codec output is accepted by
the real game. Report any import error with the exact application version and
the diagnostic shown by Factorio.

## 3. Invalid-input recovery

After the fixture report is visible, replace the import field with each value
and click **Analyze blueprint**:

```text
blank
not a blueprint
1AAAA
0not-base64
{}
{"blueprint":{},"blueprint_book":{}}
```

Expected for every case:

- a clear **Import rejected** message;
- the fixture report remains visible;
- the application does not blank or crash;
- no partial report replaces the last valid one;
- returning to the original input works without refreshing.

## 4. Your own ordinary blueprint

Export a small blueprint from Factorio containing a few belts, inserters,
electric poles, and at least one configured assembler. Paste it into the
analyzer.

Confirm:

- entity and tile totals match the in-game preview;
- placed items appear in the bill of materials;
- configured recipes appear;
- explicit red/green/copper wire information is counted when present;
- warnings identify assumptions instead of inventing throughput;
- the copied round-trip string imports back into Factorio.

Your private blueprint remains in local browser memory for the current report;
do not add personal blueprint libraries to Git fixtures.

## 5. Blueprint book

Export a small book with at least two blueprints. If convenient, include a
nested book or planner.

Confirm:

- the blueprint, book, and planner counts are sensible;
- the **Blueprint section** selector appears;
- changing sections changes the per-section materials and graph;
- the aggregate header remains stable;
- round-trip import retains the book structure and active index.

## 6. Diagnostic checks

Expected diagnostic interpretation:

- **error**: structurally inconsistent data such as a duplicate ID or dangling
  explicit connection;
- **warning**: a likely mechanical/profile problem such as an electric machine
  outside modeled pole coverage or a Space Age entity under the base profile;
- **info**: an evidence boundary or condition that may be intentional, such as
  an inserter ending at the edge of the blueprint.

Do not treat informational open endpoints as proven layout defects.

## 7. Retained regression check

Open **Production Planner** and enter `1000000001`, `0`, and blank text into
Items/minute. The previous valid plan must remain visible. Then submit a normal
Companion request to confirm Phase 3 remains intact.

## Report template

Record:

- version `0.4.0`;
- browser or Tauri mode;
- Factorio game version and whether Space Age/mods are enabled;
- blueprint root type and approximate entity count;
- whether the original and round-trip strings both import;
- mismatched material, graph, recipe, or diagnostic results;
- the exact error text for any failure.

Do not publish a private blueprint string when a sanitized minimal reproduction
can demonstrate the same problem.
