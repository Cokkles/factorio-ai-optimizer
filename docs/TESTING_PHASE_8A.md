# Phase 8A acceptance — Blueprint Workspace

## Automated gate

From the repository root:

```powershell
npm ci
npm test
npm run typecheck
npm run build
powershell -ExecutionPolicy Bypass -File .\scripts\build-windows.ps1
```

The JavaScript gate must report 93 passing tests. The final command also
performs the native Rust/Tauri build on Windows.

## Manual acceptance

1. Open **Blueprint Workspace** and confirm a blank grid appears.
2. Place a belt, inserter, assembler, power pole, pipe, and chest.
3. Select one entity, drag it to a new snapped position, and change its
   prototype, direction, or recipe.
4. Shift-click a second entity, drag/rotate/duplicate the group, then undo and
   redo.
5. Import a known Factorio blueprint string and confirm its entities appear.
6. Generate each verified layout family and confirm it opens on the same canvas.
7. Confirm blocking diagnostics disable **Copy blueprint**.
8. Save a draft, restart the app, and confirm recovery plus the local project
   list retain the design.
9. Copy a validated blueprint, import it into Factorio, and confirm it places.
10. Import a blueprint book and confirm it can be analyzed, saved, and exported
    without enabling canvas mutation.

## Boundaries

- Canvas editing is limited to ordinary blueprints and 10,000 entities.
- Unknown prototype fields remain preserved unless an affected entity is
  explicitly edited.
- Duplicated entities do not inherit external wire/neighbour references.
- Rails, schedules, circuits, quality, parameterized blueprints, collision
  masks, and arbitrary spatial optimization require later profile/editor work.
