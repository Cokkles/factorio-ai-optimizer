export type RecipeCategory = "crafting" | "smelting" | "chemistry";
export type ItemKind = "solid" | "fluid";

export interface Recipe {
  itemId: string;
  itemName: string;
  category: RecipeCategory;
  timeSeconds: number;
  outputAmount: number;
  inputs: Record<string, number>;
  allowsProductivity: boolean;
}

export interface Machine {
  id: string;
  name: string;
  categories: RecipeCategory[];
  craftingSpeed: number;
  powerKw: number;
  moduleSlots: number;
  energySource: "electric" | "burner";
}

export interface Belt {
  id: string;
  name: string;
  itemsPerSecond: number;
}

export interface Module {
  id: string;
  name: string;
  speedBonus: number;
  productivityBonus: number;
  energyBonus: number;
}

export interface Beacon {
  id: string;
  name: string;
  distributionEffectivity: number;
  moduleSlots: number;
  powerKw: number;
}

export interface GameProfile {
  id: string;
  name: string;
  gameVersion: string;
  expansion: "base" | "space-age";
  notes: string[];
  itemNames: Record<string, string>;
  itemKinds: Record<string, ItemKind>;
  recipes: Record<string, Recipe>;
  machines: Record<string, Machine>;
  belts: Record<string, Belt>;
  modules: Record<string, Module>;
  beacons: Record<string, Beacon>;
  fuelValuesMj: Record<string, number>;
  defaultFurnaceFuelId: string;
  defaults: Record<RecipeCategory, string>;
}

export interface PlanRequest {
  profileId: string;
  targetItemId: string;
  targetRatePerMinute: number;
  surplusPercent: number;
  assemblerId: string;
  furnaceId: string;
  beltId: string;
  moduleId: string;
  moduleCount: number;
  beaconModuleId: string;
  beaconCount: number;
  beaconModulesPerBeacon: number;
}

export interface PlayerPreferences {
  profileId?: string;
  beltId?: string;
  assemblerId?: string;
  furnaceId?: string;
  surplusPercent?: number;
  explanationDepth?: "concise" | "detailed";
}

export interface ProductionNode {
  itemId: string;
  itemName: string;
  category: RecipeCategory;
  requiredPerMinute: number;
  machineId: string;
  machineName: string;
  exactMachines: number;
  buildMachines: number;
  utilizationPercent: number;
  outputCapacityPerMinute: number;
  activePowerKw: number;
  installedPowerKw: number;
  energySource: Machine["energySource"];
  moduleCount: number;
  beaconCount: number;
  speedMultiplier: number;
  productivityMultiplier: number;
}

export interface Requirement {
  itemId: string;
  itemName: string;
  kind: ItemKind;
  requiredPerMinute: number;
  beltsRequired: number | null;
  fullBelts: number | null;
  lastBeltUtilizationPercent: number | null;
  source: "recipe" | "fuel" | "combined";
}

export interface ProductionPlan {
  id: string;
  profileName: string;
  request: PlanRequest;
  targetItemName: string;
  plannedRatePerMinute: number;
  beltName: string;
  nodes: ProductionNode[];
  rawInputs: Requirement[];
  allRequirements: Requirement[];
  totalMachines: number;
  totalActivePowerKw: number;
  totalInstalledElectricPowerKw: number;
  totalInstalledFuelPowerKw: number;
  estimatedBeaconPowerKwUpperBound: number;
  calculationKey: string;
  warnings: string[];
  assumptions: string[];
}

export interface SavedPlanSummary {
  id: string;
  name: string;
  createdAt: string;
  request: PlanRequest;
}
