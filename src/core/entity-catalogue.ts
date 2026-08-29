import type { BlueprintEntityCategory } from "./blueprint-types.ts";

export interface EntityCatalogueEntry {
  name: string;
  label: string;
  category: BlueprintEntityCategory;
  iconPath: string;
  wikiTitle: string;
  width: number;
  height: number;
  shortcut?: string;
}

const entry = (
  name: string,
  label: string,
  category: BlueprintEntityCategory,
  width = 1,
  height = width,
  shortcut?: string,
  iconName = name
): EntityCatalogueEntry => ({ name, label, category, width, height, shortcut, iconPath: `base/graphics/icons/${iconName}.png`, wikiTitle: label.replaceAll(" ", "_") });

// Names and categories follow the vanilla Factorio catalogue. The Wiki is the
// human-readable reference index; actual artwork is read from the player's own
// Factorio data directory at runtime and is never bundled with the companion.
export const vanillaEntityCatalogue: readonly EntityCatalogueEntry[] = [
  entry("transport-belt", "Transport belt", "belt", 1, 1, "B"),
  entry("fast-transport-belt", "Fast transport belt", "belt"),
  entry("express-transport-belt", "Express transport belt", "belt"),
  entry("underground-belt", "Underground belt", "belt"),
  entry("fast-underground-belt", "Fast underground belt", "belt"),
  entry("express-underground-belt", "Express underground belt", "belt"),
  entry("splitter", "Splitter", "belt", 2, 1),
  entry("fast-splitter", "Fast splitter", "belt", 2, 1),
  entry("express-splitter", "Express splitter", "belt", 2, 1),
  entry("burner-inserter", "Burner inserter", "inserter"),
  entry("inserter", "Inserter", "inserter"),
  entry("long-handed-inserter", "Long-handed inserter", "inserter"),
  entry("fast-inserter", "Fast inserter", "inserter", 1, 1, "I"),
  entry("bulk-inserter", "Bulk inserter", "inserter"),
  entry("assembling-machine-1", "Assembling machine 1", "machine", 3),
  entry("assembling-machine-2", "Assembling machine 2", "machine", 3, 3, "A"),
  entry("assembling-machine-3", "Assembling machine 3", "machine", 3),
  entry("stone-furnace", "Stone furnace", "machine", 2),
  entry("steel-furnace", "Steel furnace", "machine", 2, 2, "F"),
  entry("electric-furnace", "Electric furnace", "machine", 3),
  entry("chemical-plant", "Chemical plant", "machine", 3),
  entry("oil-refinery", "Oil refinery", "machine", 5),
  entry("centrifuge", "Centrifuge", "machine", 3),
  entry("lab", "Lab", "machine", 3),
  entry("burner-mining-drill", "Burner mining drill", "machine", 2),
  entry("electric-mining-drill", "Electric mining drill", "machine", 3),
  entry("small-electric-pole", "Small electric pole", "power", 1, 1, "P"),
  entry("medium-electric-pole", "Medium electric pole", "power"),
  entry("big-electric-pole", "Big electric pole", "power", 2),
  entry("substation", "Substation", "power", 2),
  entry("boiler", "Boiler", "power", 3, 2),
  entry("steam-engine", "Steam engine", "power", 5, 3),
  entry("solar-panel", "Solar panel", "power", 3),
  entry("accumulator", "Accumulator", "power", 2),
  entry("pipe", "Pipe", "fluid", 1, 1, "Q"),
  entry("pipe-to-ground", "Pipe to ground", "fluid"),
  entry("pump", "Pump", "fluid", 1, 2),
  entry("storage-tank", "Storage tank", "fluid", 3),
  entry("offshore-pump", "Offshore pump", "fluid", 2),
  entry("wooden-chest", "Wooden chest", "logistics"),
  entry("iron-chest", "Iron chest", "logistics"),
  entry("steel-chest", "Steel chest", "logistics", 1, 1, "C"),
  entry("logistic-chest-passive-provider", "Passive provider chest", "logistics", 1, 1, undefined, "passive-provider-chest"),
  entry("logistic-chest-storage", "Storage chest", "logistics", 1, 1, undefined, "storage-chest"),
  entry("logistic-chest-requester", "Requester chest", "logistics", 1, 1, undefined, "requester-chest"),
  entry("roboport", "Roboport", "logistics", 4),
  entry("straight-rail", "Straight rail", "rail", 2, 2, undefined, "rail"),
  entry("curved-rail-a", "Curved rail", "rail", 4, 4, undefined, "rail"),
  entry("rail-signal", "Rail signal", "rail"),
  entry("rail-chain-signal", "Rail chain signal", "rail"),
  entry("train-stop", "Train stop", "rail", 2),
  entry("stone-wall", "Wall", "defense", 1, 1, undefined, "wall"),
  entry("gate", "Gate", "defense"),
  entry("gun-turret", "Gun turret", "defense", 2),
  entry("laser-turret", "Laser turret", "defense", 2),
  entry("radar", "Radar", "defense", 3)
] as const;

export const entityCatalogueByName = Object.fromEntries(vanillaEntityCatalogue.map((item) => [item.name, item])) as Readonly<Record<string, EntityCatalogueEntry>>;

/** Snap an entity centre to Factorio's tile lattice for its footprint. */
export function snapEntityPosition(name: string, x: number, y: number, direction = 0): { x: number; y: number } {
  const catalogueEntry = entityCatalogueByName[name];
  const quarterTurn = Math.round(direction / 4) % 2 !== 0;
  const width = quarterTurn ? catalogueEntry?.height : catalogueEntry?.width;
  const height = quarterTurn ? catalogueEntry?.width : catalogueEntry?.height;
  const snapAxis = (value: number, size = 1) => Math.round(value - (size % 2 ? 0.5 : 0)) + (size % 2 ? 0.5 : 0);
  return { x: snapAxis(x, width), y: snapAxis(y, height) };
}

export const entityCategoryOrder: readonly BlueprintEntityCategory[] = ["belt", "inserter", "machine", "power", "fluid", "logistics", "rail", "defense", "other"];

export function factorioWikiUrl(item: EntityCatalogueEntry): string {
  return `https://wiki.factorio.com/${encodeURIComponent(item.wikiTitle).replaceAll("%2F", "/")}`;
}

export function filterEntityCatalogue(query: string, category: BlueprintEntityCategory | "all" = "all"): EntityCatalogueEntry[] {
  const needle = query.trim().toLocaleLowerCase();
  return vanillaEntityCatalogue.filter((item) => (category === "all" || item.category === category)
    && (!needle || `${item.label} ${item.name} ${item.category} ${item.name.startsWith("assembling-machine") ? "assembler" : ""}`.toLocaleLowerCase().includes(needle)));
}
