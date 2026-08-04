import { getProfile } from "./data.ts";
import type { GameProfile, Machine, PlanRequest, ProductionNode, ProductionPlan, Requirement } from "./types.ts";

const round = (value: number, digits = 6) => Number(value.toFixed(digits));

function requireFinitePositive(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new Error(`${label} must be greater than zero.`);
}

function machineFor(profile: GameProfile, request: PlanRequest, category: string): Machine {
  const id = category === "crafting" ? request.assemblerId : category === "smelting" ? request.furnaceId : profile.defaults.chemistry;
  const machine = profile.machines[id];
  if (!machine || !machine.categories.includes(category as never)) throw new Error(`${id} cannot craft ${category} recipes.`);
  return machine;
}

export function calculatePlan(request: PlanRequest): ProductionPlan {
  const profile = getProfile(request.profileId);
  const targetRecipe = profile.recipes[request.targetItemId];
  if (!targetRecipe) throw new Error(`The selected profile has no supported recipe for ${request.targetItemId}.`);
  requireFinitePositive(request.targetRatePerMinute, "Target rate");
  if (!Number.isFinite(request.surplusPercent) || request.surplusPercent < 0 || request.surplusPercent > 500) throw new Error("Surplus must be between 0% and 500%.");

  const belt = profile.belts[request.beltId];
  const selectedModule = profile.modules[request.moduleId];
  if (!belt) throw new Error(`Unknown belt: ${request.beltId}`);
  if (!selectedModule) throw new Error(`Unknown module: ${request.moduleId}`);
  const moduleChoice = selectedModule;
  if (!Number.isInteger(request.moduleCount) || request.moduleCount < 0) throw new Error("Module count must be a non-negative whole number.");

  const plannedRate = request.targetRatePerMinute * (1 + request.surplusPercent / 100);
  const demand = new Map<string, number>();
  const warnings: string[] = [];

  function expand(itemId: string, ratePerMinute: number, path: string[]): void {
    if (path.includes(itemId)) throw new Error(`Recipe cycle detected: ${[...path, itemId].join(" → ")}`);
    demand.set(itemId, (demand.get(itemId) ?? 0) + ratePerMinute);
    const recipe = profile.recipes[itemId];
    if (!recipe) return;
    const machine = machineFor(profile, request, recipe.category);
    const usableModules = moduleChoice.id === "none" ? 0 : Math.min(request.moduleCount, machine.moduleSlots);
    const productivity = 1 + moduleChoice.productivityBonus * usableModules;
    const craftsPerMinute = ratePerMinute / (recipe.outputAmount * productivity);
    for (const [ingredientId, amount] of Object.entries(recipe.inputs)) {
      expand(ingredientId, craftsPerMinute * amount, [...path, itemId]);
    }
  }

  expand(request.targetItemId, plannedRate, []);

  const nodes: ProductionNode[] = [];
  for (const [itemId, requiredPerMinute] of demand) {
    const recipe = profile.recipes[itemId];
    if (!recipe) continue;
    const machine = machineFor(profile, request, recipe.category);
    const usableModules = moduleChoice.id === "none" ? 0 : Math.min(request.moduleCount, machine.moduleSlots);
    if (request.moduleCount > machine.moduleSlots && moduleChoice.id !== "none") {
      const warning = `${machine.name} accepts ${machine.moduleSlots} module(s); ${recipe.itemName} uses ${machine.moduleSlots} instead of ${request.moduleCount}.`;
      if (!warnings.includes(warning)) warnings.push(warning);
    }
    const speedMultiplier = Math.max(0.2, 1 + moduleChoice.speedBonus * usableModules);
    const productivityMultiplier = 1 + moduleChoice.productivityBonus * usableModules;
    const outputPerMachine = recipe.outputAmount * productivityMultiplier * machine.craftingSpeed * speedMultiplier / recipe.timeSeconds * 60;
    const exactMachines = requiredPerMinute / outputPerMachine;
    const buildMachines = Math.ceil(exactMachines - 1e-12);
    const energyMultiplier = Math.max(0.2, 1 + moduleChoice.energyBonus * usableModules);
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
      activePowerKw: round(buildMachines * machine.powerKw * energyMultiplier, 3),
      moduleCount: usableModules
    });
  }

  nodes.sort((a, b) => (a.itemId === request.targetItemId ? -1 : b.itemId === request.targetItemId ? 1 : a.itemName.localeCompare(b.itemName)));
  const allRequirements: Requirement[] = [...demand].map(([itemId, requiredPerMinute]) => {
    const kind = profile.itemKinds[itemId] ?? "solid";
    return {
      itemId,
      itemName: profile.itemNames[itemId] ?? itemId,
      kind,
      requiredPerMinute: round(requiredPerMinute),
      beltsRequired: kind === "solid" ? round(requiredPerMinute / (belt.itemsPerSecond * 60), 3) : null
    };
  }).sort((a, b) => b.requiredPerMinute - a.requiredPerMinute);

  const rawInputs = allRequirements.filter((item) => !profile.recipes[item.itemId]);
  for (const item of allRequirements.filter((entry) => (entry.beltsRequired ?? 0) > 1)) {
    warnings.push(`${item.itemName} requires ${(item.beltsRequired ?? 0).toFixed(2)} fully compressed ${belt.name.toLowerCase()}s.`);
  }
  if (rawInputs.some((item) => item.kind === "fluid")) warnings.push("Fluid volumes are calculated, but pipe-system throughput is not yet modeled.");
  warnings.push(...profile.notes);

  const now = new Date().toISOString();
  return {
    id: `${request.targetItemId}-${Date.now()}`,
    createdAt: now,
    profileName: profile.name,
    request: { ...request },
    targetItemName: targetRecipe.itemName,
    plannedRatePerMinute: round(plannedRate),
    beltName: belt.name,
    nodes,
    rawInputs,
    allRequirements,
    totalMachines: nodes.reduce((sum, node) => sum + node.buildMachines, 0),
    totalActivePowerKw: round(nodes.reduce((sum, node) => sum + node.activePowerKw, 0), 3),
    warnings: [...new Set(warnings)],
    assumptions: [
      "Steady-state theoretical production with whole machine counts rounded upward.",
      "Shared intermediate demand is combined before final machine counts are calculated.",
      "Power includes active recipe machines only; inserters, beacons, drain, pumps, and mining are excluded.",
      "Direct modules are applied up to each machine's slot limit; beacon effects are excluded.",
      "Fuel logistics, inserter throughput, pipe networks, belt stacking, and quality are not yet modeled."
    ]
  };
}

export function explainPlan(plan: ProductionPlan): string[] {
  const target = plan.nodes.find((node) => node.itemId === plan.request.targetItemId);
  const busiest = plan.allRequirements.filter((item) => item.beltsRequired !== null).sort((a, b) => (b.beltsRequired ?? 0) - (a.beltsRequired ?? 0))[0];
  return [
    `Build ${target?.buildMachines ?? 0} ${target?.machineName ?? "machine"}${target?.buildMachines === 1 ? "" : "s"} for ${plan.plannedRatePerMinute.toLocaleString()} ${plan.targetItemName} per minute.`,
    busiest ? `${busiest.itemName} is the busiest solid flow at ${(busiest.beltsRequired ?? 0).toFixed(2)} ${plan.beltName.toLowerCase()}s.` : "This plan has no solid belt flow.",
    `${plan.totalMachines} production machines draw approximately ${(plan.totalActivePowerKw / 1000).toFixed(2)} MW while active.`
  ];
}

export function calculateRatioLab(beltItemsPerSecond: number, furnaceSpeed: number, miningSpeed = 0.5) {
  requireFinitePositive(beltItemsPerSecond, "Belt speed");
  requireFinitePositive(furnaceSpeed, "Furnace speed");
  requireFinitePositive(miningSpeed, "Mining speed");
  return {
    drillsPerBelt: round(beltItemsPerSecond / miningSpeed, 3),
    ironFurnacesPerBelt: round(beltItemsPerSecond / (furnaceSpeed / 3.2), 3),
    steelFurnacesPerBelt: round(beltItemsPerSecond / (furnaceSpeed / 16), 3)
  };
}
