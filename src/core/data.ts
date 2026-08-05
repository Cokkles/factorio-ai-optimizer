import type { Beacon, Belt, GameProfile, Machine, Module, Recipe } from "./types.ts";

const itemNames: Record<string, string> = {
  "advanced-circuit": "Advanced circuit",
  "automation-science-pack": "Automation science pack",
  "chemical-science-pack": "Chemical science pack",
  coal: "Coal",
  "copper-cable": "Copper cable",
  "copper-ore": "Copper ore",
  "copper-plate": "Copper plate",
  "electronic-circuit": "Electronic circuit",
  "engine-unit": "Engine unit",
  inserter: "Inserter",
  "iron-gear-wheel": "Iron gear wheel",
  "iron-ore": "Iron ore",
  "iron-plate": "Iron plate",
  "logistic-science-pack": "Logistic science pack",
  "petroleum-gas": "Petroleum gas",
  pipe: "Pipe",
  "plastic-bar": "Plastic bar",
  "processing-unit": "Processing unit",
  "steel-plate": "Steel plate",
  stone: "Stone",
  "stone-brick": "Stone brick",
  sulfur: "Sulfur",
  "sulfuric-acid": "Sulfuric acid",
  "transport-belt": "Transport belt",
  water: "Water"
};

const fluidIds = new Set(["petroleum-gas", "sulfuric-acid", "water"]);
const itemKinds = Object.fromEntries(Object.keys(itemNames).map((id) => [id, fluidIds.has(id) ? "fluid" : "solid"])) as GameProfile["itemKinds"];

const productivityExcluded = new Set(["transport-belt", "inserter"]);

function recipe(itemId: string, category: Recipe["category"], timeSeconds: number, outputAmount: number, inputs: Record<string, number>): Recipe {
  return { itemId, itemName: itemNames[itemId] ?? itemId, category, timeSeconds, outputAmount, inputs, allowsProductivity: !productivityExcluded.has(itemId) };
}

const recipes: Record<string, Recipe> = {
  "iron-plate": recipe("iron-plate", "smelting", 3.2, 1, { "iron-ore": 1 }),
  "copper-plate": recipe("copper-plate", "smelting", 3.2, 1, { "copper-ore": 1 }),
  "stone-brick": recipe("stone-brick", "smelting", 3.2, 1, { stone: 2 }),
  "steel-plate": recipe("steel-plate", "smelting", 16, 1, { "iron-plate": 5 }),
  "iron-gear-wheel": recipe("iron-gear-wheel", "crafting", 0.5, 1, { "iron-plate": 2 }),
  "copper-cable": recipe("copper-cable", "crafting", 0.5, 2, { "copper-plate": 1 }),
  "electronic-circuit": recipe("electronic-circuit", "crafting", 0.5, 1, { "copper-cable": 3, "iron-plate": 1 }),
  "advanced-circuit": recipe("advanced-circuit", "crafting", 6, 1, { "electronic-circuit": 2, "copper-cable": 4, "plastic-bar": 2 }),
  "processing-unit": recipe("processing-unit", "crafting", 10, 1, { "electronic-circuit": 20, "advanced-circuit": 2, "sulfuric-acid": 5 }),
  pipe: recipe("pipe", "crafting", 0.5, 1, { "iron-plate": 1 }),
  "engine-unit": recipe("engine-unit", "crafting", 10, 1, { "steel-plate": 1, "iron-gear-wheel": 1, pipe: 2 }),
  "transport-belt": recipe("transport-belt", "crafting", 0.5, 2, { "iron-gear-wheel": 1, "iron-plate": 1 }),
  inserter: recipe("inserter", "crafting", 0.5, 1, { "electronic-circuit": 1, "iron-gear-wheel": 1, "iron-plate": 1 }),
  "automation-science-pack": recipe("automation-science-pack", "crafting", 5, 1, { "copper-plate": 1, "iron-gear-wheel": 1 }),
  "logistic-science-pack": recipe("logistic-science-pack", "crafting", 6, 1, { "transport-belt": 1, inserter: 1 }),
  "plastic-bar": recipe("plastic-bar", "chemistry", 1, 2, { coal: 1, "petroleum-gas": 20 }),
  sulfur: recipe("sulfur", "chemistry", 1, 2, { "petroleum-gas": 30, water: 30 }),
  "sulfuric-acid": recipe("sulfuric-acid", "chemistry", 1, 50, { sulfur: 5, "iron-plate": 1, water: 100 }),
  "chemical-science-pack": recipe("chemical-science-pack", "crafting", 24, 2, { "advanced-circuit": 3, "engine-unit": 2, sulfur: 1 })
};

const machines: Record<string, Machine> = {
  "assembling-machine-1": { id: "assembling-machine-1", name: "Assembling machine 1", categories: ["crafting"], craftingSpeed: 0.5, powerKw: 75, moduleSlots: 0, energySource: "electric" },
  "assembling-machine-2": { id: "assembling-machine-2", name: "Assembling machine 2", categories: ["crafting"], craftingSpeed: 0.75, powerKw: 150, moduleSlots: 2, energySource: "electric" },
  "assembling-machine-3": { id: "assembling-machine-3", name: "Assembling machine 3", categories: ["crafting"], craftingSpeed: 1.25, powerKw: 375, moduleSlots: 4, energySource: "electric" },
  "stone-furnace": { id: "stone-furnace", name: "Stone furnace", categories: ["smelting"], craftingSpeed: 1, powerKw: 90, moduleSlots: 0, energySource: "burner" },
  "steel-furnace": { id: "steel-furnace", name: "Steel furnace", categories: ["smelting"], craftingSpeed: 2, powerKw: 90, moduleSlots: 0, energySource: "burner" },
  "electric-furnace": { id: "electric-furnace", name: "Electric furnace", categories: ["smelting"], craftingSpeed: 2, powerKw: 180, moduleSlots: 2, energySource: "electric" },
  "chemical-plant": { id: "chemical-plant", name: "Chemical plant", categories: ["chemistry"], craftingSpeed: 1, powerKw: 210, moduleSlots: 3, energySource: "electric" }
};

const baseBelts: Record<string, Belt> = {
  "transport-belt": { id: "transport-belt", name: "Yellow belt", itemsPerSecond: 15 },
  "fast-transport-belt": { id: "fast-transport-belt", name: "Red belt", itemsPerSecond: 30 },
  "express-transport-belt": { id: "express-transport-belt", name: "Blue belt", itemsPerSecond: 45 }
};

const modules: Record<string, Module> = {
  none: { id: "none", name: "No modules", speedBonus: 0, productivityBonus: 0, energyBonus: 0 },
  "speed-module": { id: "speed-module", name: "Speed module 1", speedBonus: 0.2, productivityBonus: 0, energyBonus: 0.5 },
  "productivity-module": { id: "productivity-module", name: "Productivity module 1", speedBonus: -0.05, productivityBonus: 0.04, energyBonus: 0.4 },
  "speed-module-2": { id: "speed-module-2", name: "Speed module 2", speedBonus: 0.3, productivityBonus: 0, energyBonus: 0.6 },
  "speed-module-3": { id: "speed-module-3", name: "Speed module 3", speedBonus: 0.5, productivityBonus: 0, energyBonus: 0.7 },
  "productivity-module-2": { id: "productivity-module-2", name: "Productivity module 2", speedBonus: -0.1, productivityBonus: 0.06, energyBonus: 0.6 },
  "productivity-module-3": { id: "productivity-module-3", name: "Productivity module 3", speedBonus: -0.15, productivityBonus: 0.1, energyBonus: 0.8 },
  "efficiency-module": { id: "efficiency-module", name: "Efficiency module 1", speedBonus: 0, productivityBonus: 0, energyBonus: -0.3 },
  "efficiency-module-2": { id: "efficiency-module-2", name: "Efficiency module 2", speedBonus: 0, productivityBonus: 0, energyBonus: -0.4 },
  "efficiency-module-3": { id: "efficiency-module-3", name: "Efficiency module 3", speedBonus: 0, productivityBonus: 0, energyBonus: -0.5 }
};

const beacons: Record<string, Beacon> = {
  beacon: { id: "beacon", name: "Normal beacon", distributionEffectivity: 1.5, moduleSlots: 2, powerKw: 480 }
};

function makeProfile(id: string, name: string, expansion: GameProfile["expansion"], belts: Record<string, Belt>, notes: string[]): GameProfile {
  return {
    id, name, gameVersion: "2.0.x", expansion, notes, itemNames, itemKinds, recipes, machines, belts, modules, beacons,
    fuelValuesMj: { coal: 4 }, defaultFurnaceFuelId: "coal",
    defaults: { crafting: "assembling-machine-2", smelting: "steel-furnace", chemistry: "chemical-plant" }
  };
}

export const profiles: Record<string, GameProfile> = {
  "factorio-2-base": makeProfile(
    "factorio-2-base",
    "Factorio 2.0 base · curated MVP",
    "base",
    baseBelts,
    ["No expansion recipes, quality, modules above tier 1, belt stacking, beacons, mining productivity, or alternate recipes."]
  ),
  "factorio-2-space-age": makeProfile(
    "factorio-2-space-age",
    "Factorio 2.0 + Space Age · initial MVP",
    "space-age",
    { ...baseBelts, "turbo-transport-belt": { id: "turbo-transport-belt", name: "Turbo belt", itemsPerSecond: 60 } },
    ["Adds unstacked turbo-belt capacity only; planet-specific production, quality, recycling, and belt stacking are not yet modeled."]
  )
};

export const defaultRequest = {
  profileId: "factorio-2-base",
  targetItemId: "electronic-circuit",
  targetRatePerMinute: 900,
  surplusPercent: 10,
  assemblerId: "assembling-machine-2",
  furnaceId: "steel-furnace",
  beltId: "transport-belt",
  moduleId: "none",
  moduleCount: 0,
  beaconModuleId: "none",
  beaconCount: 0,
  beaconModulesPerBeacon: 2
};

export function getProfile(id: string): GameProfile {
  const profile = profiles[id];
  if (!profile) throw new Error(`Unknown game profile: ${id}`);
  return profile;
}
