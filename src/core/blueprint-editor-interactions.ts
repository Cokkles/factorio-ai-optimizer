import {
  entityCatalogueByName,
  snapEntityPosition,
} from "./entity-catalogue.ts";

export interface EditorPoint {
  x: number;
  y: number;
}
export interface EditorPlacement extends EditorPoint {
  direction: number;
}

function directionFor(deltaX: number, deltaY: number): number {
  if (Math.abs(deltaX) >= Math.abs(deltaY)) return deltaX >= 0 ? 4 : 12;
  return deltaY >= 0 ? 8 : 0;
}

export function createDragPlacements(
  name: string,
  from: EditorPoint,
  to: EditorPoint,
): EditorPlacement[] {
  const start = snapEntityPosition(name, from.x, from.y);
  const end = snapEntityPosition(name, to.x, to.y);
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const horizontal = Math.abs(deltaX) >= Math.abs(deltaY);
  const direction = directionFor(deltaX, deltaY);
  const catalogue = entityCatalogueByName[name];
  const spacing = Math.max(
    1,
    horizontal ? (catalogue?.width ?? 1) : (catalogue?.height ?? 1),
  );
  const distance = horizontal ? Math.abs(deltaX) : Math.abs(deltaY);
  const sign = horizontal ? Math.sign(deltaX) : Math.sign(deltaY);
  const steps = Math.floor(distance / spacing);
  return Array.from({ length: steps + 1 }, (_, index) => ({
    x: start.x + (horizontal ? sign * spacing * index : 0),
    y: start.y + (horizontal ? 0 : sign * spacing * index),
    direction,
  }));
}

export function selectionInMarquee(
  entityCenters: readonly { entityNumber: number; x: number; y: number }[],
  from: EditorPoint,
  to: EditorPoint,
): number[] {
  const minX = Math.min(from.x, to.x);
  const maxX = Math.max(from.x, to.x);
  const minY = Math.min(from.y, to.y);
  const maxY = Math.max(from.y, to.y);
  return entityCenters
    .filter(
      (entity) =>
        entity.x >= minX &&
        entity.x <= maxX &&
        entity.y >= minY &&
        entity.y <= maxY,
    )
    .map((entity) => entity.entityNumber);
}

export function mergeEditorSelection(
  base: readonly number[],
  incoming: readonly number[],
  additive: boolean,
): number[] {
  if (!additive) return [...new Set(incoming)];
  return incoming.reduce<number[]>(
    (selection, id) =>
      selection.includes(id)
        ? selection.filter((value) => value !== id)
        : [...selection, id],
    [...base],
  );
}
