import { getProfile } from "./data.ts";
import type { GameProfile, Machine, PlanRequest, ProductionNode, ProductionPlan, Recipe, Requirement } from "./types.ts";

export const MAX_TARGET_RATE_PER_MINUTE = 1_000_000_000;
const round = (value: number, digits = 6) => Number(value.toFixed(digits));

function requireFiniteInRange(value: number, label: string, minimum: number, maximum: number): void {
  if (!Number.isFinite(value)) throw new Error(`${label} must be a finite number.`);
  if (value < minimum || value > maximum) throw new Error(`${label} must be between ${minimum} and ${maximum.toLocaleString()}.`);
}

function requireWholeInRange(value: number, label: string, minimum: number, maximum: number): void {
  requireFiniteInRange(value, label, minimum, maximum);
  if (!Number.isInteger(value)) throw new Error(`${label} must be a whole number.`);
}

function machineFor(profile: GameProfile, request: PlanRequest, category: string): Machine {
  const id = category === "crafting" ? request.assemblerId : category === "smelting" ? request.furnaceId : profile.defaults.chemistry;
  const machine = profile.machines[id];
  if (!machine || !machine.categories.includes(category as never)) throw new Error(`${id} cannot craft ${category} recipes.`);
  return machine;
}

export function validatePlanRequest(request: PlanRequest): void {
  const profile = getProfile(request.profileId);
  if (!profile.recipes[request.targetItemId]) throw new Error(`The selected profile has no supported recipe for ${request.targetItemId}.`);
  if (!Number.isFinite(request.targetRatePerMinute)) throw new Error("Target rate must be a finite number.");
  if (request.targetRatePerMinute <= 0) throw new Error("Target rate must be greater than zero.");
  if (request.targetRatePerMinute > MAX_TARGET_RATE_PER_MINUTE) throw new Error(`Target rate cannot exceed ${MAX_TARGET_RATE_PER_MINUTE.toLocaleString()} items per minute.`);
  requireFiniteInRange(request.surplusPercent, "Expansion margin", 0, 500);
  requireWholeInRange(request.moduleCount, "Module count", 0, 100);
  requireWholeInRange(request.beaconCount, "Beacon count", 0, 100);
  requireWholeInRange(request.beaconModulesPerBeacon, "Modules per beacon", 0, 2);

  if (!profile.belts[request.beltId]) throw new Error(`Unknown belt: ${request.beltId}`);
  const directModule = profile.modules[request.moduleId];
  const beaconModule = profile.modules[request.beaconModuleId];
  if (!directModule) throw new Error(`Unknown direct module: ${request.moduleId}`);
  if (!beaconModule) throw new Error(`Unknown beacon module: ${request.beaconModuleId}`);
  if (beaconModule.productivityBonus > 0) throw new Error("Productivity modules cannot be used in beacons.");
  if (request.beaconCount > 0 && (beaconModule.id === "none" || request.beaconModulesPerBeacon === 0)) {
    throw new Error("Choose a beacon module and at least one module per beacon when beacon count is above zero.");
  }
  machineFor(profile, request, "crafting");
  machineFor(profile, request, "smelting");
}

interface StageEffects {
  directModuleCount: number;
  beaconCount: number;
  speedMultiplier: number;
  productivityMultiplier: number;
  energyMultiplier: number;
}

function effectsFor(profile: GameProfile, request: PlanRequest, recipe: Recipe, machine: Machine): StageEffects {
  const directModule = profile.modules[request.moduleId]!;
  const beaconModule = profile.modules[request.beaconModuleId]!;
  const productivityAllowed = directModule.productivityBonus === 0 || recipe.allowsProductivity;
  const directModuleCount = directModule.id === "none" || !productivityAllowed ? 0 : Math.min(request.moduleCount, machine.moduleSlots);
  const beacon = profile.beacons.beacon!;
  const beaconCount = machine.energySource === "burner" ? 0 : request.beaconCount;
  const beaconEquivalentModules = beaconCount > 0 && beaconModule.id !== "none"
    ? request.beaconModulesPerBeacon * beacon.distributionEffectivity * Math.sqrt(beaconCount)
    : 0;
  const speedBonus = directModule.speedBonus * directModuleCount + beaconModule.speedBonus * beaconEquivalentModules;
  const energyBonus = directModule.energyBonus * directModuleCount + beaconModule.energyBonus * beaconEquivalentModules;
  return {
    directModuleCount,
    beaconCount,
    speedMultiplier: Math.max(0.2, 1 + speedBonus),
    productivityMultiplier: 1 + directModule.productivityBonus * directModuleCount,
    energyMultiplier: Math.max(0.2, 1 + energyBonus)
  };
}

function stableCalculationKey(request: PlanRequest): string {
  const serialized = JSON.stringify(request, Object.keys(request).sort());
  let hash = 2166136261;
  for (let index = 0; index < serialized.length; index += 1) {
    hash ^= serialized.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `plan-${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function calculatePlan(request: PlanRequest): ProductionPlan {
  validatePlanRequest(request);
  const profile = getProfile(request.profileId);
  const targetRecipe = profile.recipes[request.targetItemId]!;
  const belt = profile.belts[request.beltId]!;
  const directModule = profile.modules[request.moduleId]!;
  const beaconModule = profile.modules[request.beaconModuleId]!;
  const plannedRate = request.targetRatePerMinute * (1 + request.surplusPercent / 100);
  const demand = new Map<string, number>();
  const recipeDemandIds = new Set<string>();
  const warnings: string[] = [];

  function expand(itemId: string, ratePerMinute: number, path: string[]): void {
    if (path.includes(itemId)) throw new Error(`Recipe cycle detected: ${[...path, itemId].join(" → ")}`);
    demand.set(itemId, (demand.get(itemId) ?? 0) + ratePerMinute);
    recipeDemandIds.add(itemId);
    const recipe = profile.recipes[itemId];
    if (!recipe) return;
    const machine = machineFor(profile, request, recipe.category);
    const effects = effectsFor(profile, request, recipe, machine);
    const craftsPerMinute = ratePerMinute / (recipe.outputAmount * effects.productivityMultiplier);
    for (const [ingredientId, amount] of Object.entries(recipe.inputs)) {
      expand(ingredientId, craftsPerMinute * amount, [...path, itemId]);
    }
  }

  expand(request.targetItemId, plannedRate, []);

  const nodes: ProductionNode[] = [];
  let furnaceFuelPerMinute = 0;
  for (const [itemId, requiredPerMinute] of demand) {
    const recipe = profile.recipes[itemId];
    if (!recipe) continue;
    const machine = machineFor(profile, request, recipe.category);
    const effects = effectsFor(profile, request, recipe, machine);

    if (request.moduleCount > machine.moduleSlots && directModule.id !== "none") {
      warnings.push(`${machine.name} accepts ${machine.moduleSlots} module(s); ${recipe.itemName} uses ${machine.moduleSlots} instead of ${request.moduleCount}.`);
    }
    if (directModule.productivityBonus > 0 && !recipe.allowsProductivity) {
      warnings.push(`${recipe.itemName} does not allow productivity modules; that stage runs without direct modules.`);
    }

    const outputPerMachine = recipe.outputAmount * effects.productivityMultiplier * machine.craftingSpeed * effects.speedMultiplier / recipe.timeSeconds * 60;
    const exactMachines = requiredPerMinute / outputPerMachine;
    const buildMachines = Math.ceil(exactMachines - 1e-12);
    const powerPerMachineKw = machine.powerKw * effects.energyMultiplier;
    const activePowerKw = exactMachines * powerPerMachineKw;
    const installedPowerKw = buildMachines * powerPerMachineKw;

    if (machine.energySource === "burner") {
      const fuelValueMj = profile.fuelValuesMj[profile.defaultFurnaceFuelId]!;
      furnaceFuelPerMinute += activePowerKw * 60 / 1000 / fuelValueMj;
    }

    nodes.push({
      itemId,
      itemName: recipe.itemName,
      category: recipe.category,
      requiredPerMinute: round(requiredPerMinute),
      machineId: machine.id,
      machineName: machine.name,
      exactMachines: round(exactMachines),
      buildMachines,
      utilizationPercent: round(exactMachines / buildMachines * 100, 2),
      outputCapacityPerMinute: round(buildMachines * outputPerMachine),
      activePowerKw: round(activePowerKw, 3),
      installedPowerKw: round(installedPowerKw, 3),
      energySource: machine.energySource,
      moduleCount: effects.directModuleCount,
      beaconCount: effects.beaconCount,
      speedMultiplier: round(effects.speedMultiplier, 4),
      productivityMultiplier: round(effects.productivityMultiplier, 4)
    });
  }

  if (furnaceFuelPerMinute > 0) {
    const fuelId = profile.defaultFurnaceFuelId;
    demand.set(fuelId, (demand.get(fuelId) ?? 0) + furnaceFuelPerMinute);
    warnings.push(`Burner-furnace fuel adds ${round(furnaceFuelPerMinute, 3)} ${profile.itemNames[fuelId]?.toLowerCase() ?? fuelId}/min at ${profile.fuelValuesMj[fuelId]} MJ each.`);
  }

  nodes.sort((a, b) => (a.itemId === request.targetItemId ? -1 : b.itemId === request.targetItemId ? 1 : a.itemName.localeCompare(b.itemName)));
  const allRequirements: Requirement[] = [...demand].map(([itemId, requiredPerMinute]) => {
    const kind = profile.itemKinds[itemId] ?? "solid";
    const beltsRequired = kind === "solid" ? requiredPerMinute / (belt.itemsPerSecond * 60) : null;
    const fromRecipe = recipeDemandIds.has(itemId);
    const fromFuel = itemId === profile.defaultFurnaceFuelId && furnaceFuelPerMinute > 0;
    const source: Requirement["source"] = fromRecipe && fromFuel ? "combined" : fromFuel ? "fuel" : "recipe";
    return {
      itemId,
      itemName: profile.itemNames[itemId] ?? itemId,
      kind,
      requiredPerMinute: round(requiredPerMinute),
      beltsRequired: beltsRequired === null ? null : round(beltsRequired, 3),
      fullBelts: beltsRequired === null ? null : Math.ceil(beltsRequired - 1e-12),
      lastBeltUtilizationPercent: beltsRequired === null ? null : round((beltsRequired / Math.ceil(beltsRequired - 1e-12)) * 100, 2),
      source
    };
  }).sort((a, b) => b.requiredPerMinute - a.requiredPerMinute);

  const rawInputs = allRequirements.filter((item) => !profile.recipes[item.itemId]);
  for (const item of allRequirements.filter((entry) => (entry.beltsRequired ?? 0) > 1)) {
    warnings.push(`${item.itemName} requires ${item.fullBelts} ${belt.name.toLowerCase()}s at ${item.lastBeltUtilizationPercent}% average utilization.`);
  }
  if (rawInputs.some((item) => item.kind === "fluid")) warnings.push("Fluid volumes are calculated, but pipe-system throughput is not yet modeled.");
  if (request.beaconCount > 0) {
    warnings.push(`Beacon effects use Factorio 2.0 diminishing returns: each beacon transmits 1.5 ÷ √${request.beaconCount} of its modules' effects to a machine.`);
    if (nodes.some((node) => node.energySource === "burner")) warnings.push("Burner machines cannot receive beacon effects; selected beacons apply only to non-burner stages.");
  }
  warnings.push(...profile.notes);

  const totalInstalledElectricPowerKw = nodes.filter((node) => node.energySource === "electric").reduce((sum, node) => sum + node.installedPowerKw, 0);
  const totalInstalledFuelPowerKw = nodes.filter((node) => node.energySource === "burner").reduce((sum, node) => sum + node.installedPowerKw, 0);
  const totalActivePowerKw = nodes.filter((node) => node.energySource === "electric").reduce((sum, node) => sum + node.activePowerKw, 0);
  const beacon = profile.beacons.beacon!;
  const estimatedBeaconPowerKwUpperBound = request.beaconCount > 0
    ? nodes.reduce((sum, node) => sum + node.buildMachines * node.beaconCount * beacon.powerKw, 0)
    : 0;
  const calculationKey = stableCalculationKey(request);

  return {
    id: calculationKey,
    calculationKey,
    profileName: profile.name,
    request: { ...request },
    targetItemName: targetRecipe.itemName,
    plannedRatePerMinute: round(plannedRate),
    beltName: belt.name,
    nodes,
    rawInputs,
    allRequirements,
    totalMachines: nodes.reduce((sum, node) => sum + node.buildMachines, 0),
    totalActivePowerKw: round(totalActivePowerKw, 3),
    totalInstalledElectricPowerKw: round(totalInstalledElectricPowerKw, 3),
    totalInstalledFuelPowerKw: round(totalInstalledFuelPowerKw, 3),
    estimatedBeaconPowerKwUpperBound: round(estimatedBeaconPowerKwUpperBound, 3),
    warnings: [...new Set(warnings)],
    assumptions: [
      "Steady-state theoretical production with whole machine counts rounded upward.",
      "Shared intermediate demand is combined before final machine counts are calculated.",
      "Expected electric draw is demand-weighted; installed capacity assumes every configured electric machine is active.",
      "Burner-furnace demand assumes coal at 4 MJ per item and does not model inserter fuel delivery.",
      "Direct modules apply to eligible stages up to each machine's slot limit.",
      request.beaconCount > 0
        ? `Every eligible non-burner recipe machine is modeled as affected by ${request.beaconCount} normal beacon(s) with ${request.beaconModulesPerBeacon} ${beaconModule.name.toLowerCase()}(s) each.`
        : "No beacon effects are applied.",
      "Beacon power is an upper bound because a spatial layout is required to know how many beacons are shared.",
      "Inserter throughput, pipe networks, belt stacking, quality, and mining productivity in production chains are not yet modeled."
    ]
  };
}

export function explainPlan(plan: ProductionPlan): string[] {
  const target = plan.nodes.find((node) => node.itemId === plan.request.targetItemId);
  const busiest = plan.allRequirements.filter((item) => item.beltsRequired !== null).sort((a, b) => (b.beltsRequired ?? 0) - (a.beltsRequired ?? 0))[0];
  return [
    `Build ${target?.buildMachines ?? 0} ${target?.machineName ?? "machine"}${target?.buildMachines === 1 ? "" : "s"} for ${plan.plannedRatePerMinute.toLocaleString()} ${plan.targetItemName} per minute.`,
    busiest ? `${busiest.itemName} is the busiest solid flow at ${busiest.fullBelts} ${plan.beltName.toLowerCase()}${busiest.fullBelts === 1 ? "" : "s"} (${busiest.lastBeltUtilizationPercent}% average utilization).` : "This plan has no solid belt flow.",
    `${plan.totalMachines} production machines need approximately ${(plan.totalActivePowerKw / 1000).toFixed(2)} MW expected electric power, with ${(plan.totalInstalledElectricPowerKw / 1000).toFixed(2)} MW installed machine capacity.`
  ];
}

export function calculateRatioLab(beltItemsPerSecond: number, furnaceSpeed: number, miningSpeed = 0.5, miningProductivityPercent = 0) {
  requireFiniteInRange(beltItemsPerSecond, "Belt speed", Number.MIN_VALUE, 1_000_000);
  requireFiniteInRange(furnaceSpeed, "Furnace speed", Number.MIN_VALUE, 1_000_000);
  requireFiniteInRange(miningSpeed, "Mining speed", Number.MIN_VALUE, 1_000_000);
  requireFiniteInRange(miningProductivityPercent, "Mining productivity", 0, 100_000);
  const effectiveMiningSpeed = miningSpeed * (1 + miningProductivityPercent / 100);
  return {
    drillsPerBelt: round(beltItemsPerSecond / effectiveMiningSpeed, 3),
    ironFurnacesPerBelt: round(beltItemsPerSecond / (furnaceSpeed / 3.2), 3),
    steelFurnacesPerBelt: round(beltItemsPerSecond / (furnaceSpeed / 16), 3)
  };
}
