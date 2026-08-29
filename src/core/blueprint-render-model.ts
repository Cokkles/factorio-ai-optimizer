import { entityCatalogueByName } from "./entity-catalogue.ts";
import type { BlueprintEntity, BlueprintEntityCategory } from "./blueprint-types.ts";

export interface BlueprintRenderEntity {
  entityNumber: number;
  name: string;
  label: string;
  category: BlueprintEntityCategory;
  x: number;
  y: number;
  width: number;
  height: number;
  footprintWidth: number;
  footprintHeight: number;
  rotation: number;
  selected: boolean;
  iconUrl?: string;
}

export interface BlueprintRenderBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
}

export interface BlueprintCamera {
  x: number;
  y: number;
  zoom: number;
}

const inferredCategory = (name: string): BlueprintEntityCategory =>
  /belt|splitter/.test(name) ? "belt"
    : /inserter/.test(name) ? "inserter"
      : /assembling|furnace|chemical|refinery|centrifuge|drill/.test(name) ? "machine"
        : /pole|substation|boiler|engine|solar|accumulator/.test(name) ? "power"
          : /pipe|pump|tank/.test(name) ? "fluid"
            : /chest|robot|roboport/.test(name) ? "logistics"
              : /rail|train|signal/.test(name) ? "rail"
                : /turret|wall|gate/.test(name) ? "defense" : "other";

const title = (value: string) => value.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export function createBlueprintRenderModel(
  entities: readonly BlueprintEntity[],
  selection: readonly number[],
  iconMap: Readonly<Record<string, string>>
): BlueprintRenderEntity[] {
  const selected = new Set(selection);
  return entities.map((entity) => {
    const catalogue = entityCatalogueByName[entity.name];
    const quarterTurn = Math.round((entity.direction ?? 0) / 4) % 2 !== 0;
    const width = catalogue?.width ?? 1;
    const height = catalogue?.height ?? 1;
    return {
      entityNumber: entity.entity_number,
      name: entity.name,
      label: catalogue?.label ?? title(entity.name),
      category: catalogue?.category ?? inferredCategory(entity.name),
      x: entity.position.x,
      y: entity.position.y,
      width,
      height,
      footprintWidth: quarterTurn ? height : width,
      footprintHeight: quarterTurn ? width : height,
      rotation: (entity.direction ?? 0) * Math.PI / 8,
      selected: selected.has(entity.entity_number),
      ...(iconMap[entity.name] ? { iconUrl: iconMap[entity.name] } : {})
    };
  });
}

export function blueprintRenderBounds(entities: readonly BlueprintRenderEntity[]): BlueprintRenderBounds | null {
  if (!entities.length) return null;
  const minX = Math.min(...entities.map((entity) => entity.x - entity.footprintWidth / 2));
  const minY = Math.min(...entities.map((entity) => entity.y - entity.footprintHeight / 2));
  const maxX = Math.max(...entities.map((entity) => entity.x + entity.footprintWidth / 2));
  const maxY = Math.max(...entities.map((entity) => entity.y + entity.footprintHeight / 2));
  return { minX, minY, maxX, maxY, width: maxX - minX, height: maxY - minY };
}

export function fitBlueprintCamera(
  bounds: BlueprintRenderBounds | null,
  viewportWidth: number,
  viewportHeight: number,
  tileSize = 32
): BlueprintCamera {
  if (!bounds || viewportWidth <= 0 || viewportHeight <= 0) return { x: 0, y: 0, zoom: 1 };
  const paddedWidth = Math.max(4, bounds.width + 4) * tileSize;
  const paddedHeight = Math.max(4, bounds.height + 4) * tileSize;
  const zoom = Math.max(.2, Math.min(3, Math.min(viewportWidth / paddedWidth, viewportHeight / paddedHeight)));
  return { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2, zoom };
}
