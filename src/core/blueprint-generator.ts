import { analyzeBlueprint } from "./blueprint-analyzer.ts";
import { encodeBlueprint } from "./blueprint-codec.ts";
import { FACTORIO_2_0_66_VERSION } from "./blueprint-fixtures.ts";
import type {
  BillOfMaterialsEntry,
  BlueprintAnalysisReport,
  BlueprintDocument,
  BlueprintEntity,
  BlueprintPosition,
  JsonObject
} from "./blueprint-types.ts";
import { getProfile } from "./data.ts";
import type { GameProfile, Machine, Module, Recipe } from "./types.ts";

export type BlueprintLayoutFamilyId =
  | "smelting-column"
  | "gear-line"
  | "automation-science-line"
  | "green-circuit-cell"
  | "belt-loader"
  | "mining-row"
  | "starter-mall";

export type BlueprintLayoutStatus = "verified" | "planned";
export type BlueprintDirection = "west-to-east" | "east-to-west";
export type BlueprintFootprintPreference = "compact" | "balanced" | "expandable";

export interface BlueprintLayoutFamily {
  id: BlueprintLayoutFamilyId;
  name: string;
  description: string;
  status: BlueprintLayoutStatus;
  targetItemIds: string[];
}

export const blueprintLayoutFamilies: BlueprintLayoutFamily[] = [
  {
    id: "smelting-column",
    name: "Smelting column",
    description: "Ore or stone input, fuel where required, furnaces, and a dedicated output belt.",
    status: "verified",
    targetItemIds: ["iron-plate", "copper-plate", "stone-brick", "steel-plate"]
  },
  {
    id: "gear-line",
    name: "Iron gear line",
    description: "A powered assembler row with iron input and gear output belts.",
    status: "verified",
    targetItemIds: ["iron-gear-wheel"]
  },
  {
    id: "automation-science-line",
    name: "Automation science line",
    description: "A mixed-lane copper and gear input feeding a red-science assembler row.",
    status: "verified",
    targetItemIds: ["automation-science-pack"]
  },
  {
    id: "green-circuit-cell",
    name: "Green circuit cell",
    description: "Copper-cable and circuit rows joined by a mixed cable and iron transfer belt.",
    status: "verified",
    targetItemIds: ["electronic-circuit"]
  },
  {
    id: "belt-loader",
    name: "Belt loading / unloading",
    description: "Chest, inserter, and balanced belt interfaces after inserter-capacity data import.",
    status: "planned",
    targetItemIds: []
  },
  {
    id: "mining-row",
    name: "Mining row",
    description: "Resource-aware drill placement after installed prototype and resource-tile import.",
    status: "planned",
    targetItemIds: []
  },
  {
    id: "starter-mall",
    name: "Starter mall section",
    description: "Multi-recipe logistics after belt lane and inserter-throughput validation expands.",
    status: "planned",
    targetItemIds: []
  }
];

export interface BlueprintGenerationRequest {
  profileId: string;
  familyId: BlueprintLayoutFamilyId;
  targetItemId: string;
  targetRatePerMinute: number;
  beltId: string;
  assemblerId: string;
  furnaceId: string;
  moduleId: string;
  moduleCount: number;
  direction: BlueprintDirection;
  footprintPreference: BlueprintFootprintPreference;
}

export interface GeneratedInputFlow {
  itemId: string;
  itemName: string;
  ratePerMinute: number;
  source: "external" | "internal" | "fuel";
}

export interface GeneratedBlueprintValidation {
  passed: boolean;
  checks: Array<{ id: string; label: string; passed: boolean; detail: string }>;
  blockingDiagnostics: number;
  warningDiagnostics: number;
}

export interface GeneratedBlueprint {
  id: string;
  request: BlueprintGenerationRequest;
  label: string;
  description: string;
  document: BlueprintDocument;
  blueprintString: string;
  analysis: BlueprintAnalysisReport;
  validation: GeneratedBlueprintValidation;
  targetRatePerMinute: number;
  installedCapacityPerMinute: number;
  utilizationPercent: number;
  machineCount: number;
  totalPowerKw: number;
  footprint: { width: number; height: number; area: number };
  inputs: GeneratedInputFlow[];
  billOfMaterials: BillOfMaterialsEntry[];
  buildOrder: string[];
  assumptions: string[];
}

export class BlueprintGenerationError extends Error {
  readonly code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
    this.name = "BlueprintGenerationError";
  }
}

const MAX_GENERATED_MACHINES = 64;
const DIRECTIONS = { north: 0, east: 4, south: 8, west: 12 } as const;

function stableHash(value: string): string {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return (result >>> 0).toString(16).padStart(8, "0");
}

function title(value: string): string {
  return value.split("-").map((part) => part ? `${part[0]!.toUpperCase()}${part.slice(1)}` : part).join(" ");
}

function round(value: number, digits = 6): number {
  return Number(value.toFixed(digits));
}

function itemName(profile: GameProfile, itemId: string): string {
  return profile.itemNames[itemId] ?? title(itemId);
}

function familyFor(id: BlueprintLayoutFamilyId): BlueprintLayoutFamily {
  const family = blueprintLayoutFamilies.find((entry) => entry.id === id);
  if (!family) throw new BlueprintGenerationError(`Unknown layout family: ${id}.`, "unknown-family");
  return family;
}

function selectedMachine(request: BlueprintGenerationRequest, recipe: Recipe, profile: GameProfile): Machine {
  const id = recipe.category === "smelting" ? request.furnaceId : request.assemblerId;
  const machine = profile.machines[id];
  if (!machine || !machine.categories.includes(recipe.category)) {
    throw new BlueprintGenerationError(`${id} cannot craft ${recipe.itemName}.`, "machine-incompatible");
  }
  return machine;
}

function selectedModule(request: BlueprintGenerationRequest, machine: Machine, recipe: Recipe, profile: GameProfile): Module {
  const module = profile.modules[request.moduleId];
  if (!module) throw new BlueprintGenerationError(`Unknown module: ${request.moduleId}.`, "unknown-module");
  if (!Number.isInteger(request.moduleCount) || request.moduleCount < 0 || request.moduleCount > machine.moduleSlots) {
    throw new BlueprintGenerationError(`${machine.name} accepts 0–${machine.moduleSlots} direct modules.`, "module-slot-limit");
  }
  if (module.id === "none" && request.moduleCount !== 0) {
    throw new BlueprintGenerationError("Select a module before assigning module slots.", "module-count-without-module");
  }
  if (module.productivityBonus > 0 && !recipe.allowsProductivity) {
    throw new BlueprintGenerationError(`${recipe.itemName} does not allow productivity modules in this profile.`, "productivity-ineligible");
  }
  return module;
}

interface RecipeCapacity {
  speedMultiplier: number;
  productivityMultiplier: number;
  machineOutputPerMinute: number;
  powerPerMachineKw: number;
}

function recipeCapacity(recipe: Recipe, machine: Machine, module: Module, moduleCount: number): RecipeCapacity {
  const speedMultiplier = Math.max(0.2, 1 + module.speedBonus * moduleCount);
  const productivityMultiplier = 1 + module.productivityBonus * moduleCount;
  const energyMultiplier = Math.max(0.2, 1 + module.energyBonus * moduleCount);
  return {
    speedMultiplier,
    productivityMultiplier,
    machineOutputPerMinute: machine.craftingSpeed * speedMultiplier * 60 / recipe.timeSeconds * recipe.outputAmount * productivityMultiplier,
    powerPerMachineKw: machine.powerKw * energyMultiplier
  };
}

function moduleItems(module: Module, moduleCount: number): JsonObject[] | undefined {
  if (module.id === "none" || moduleCount === 0) return undefined;
  return [{
    id: { name: module.id, quality: "normal" },
    items: { in_inventory: [{ inventory: 4, stack: 0, count: moduleCount }] }
  }];
}

class EntityBuilder {
  readonly entities: BlueprintEntity[] = [];
  private nextNumber = 1;

  add(name: string, position: BlueprintPosition, options: Omit<BlueprintEntity, "entity_number" | "name" | "position"> = {}): BlueprintEntity {
    const entity: BlueprintEntity = { entity_number: this.nextNumber, name, position, ...options };
    this.nextNumber += 1;
    this.entities.push(entity);
    return entity;
  }

  beltLine(name: string, y: number, startX: number, endX: number, direction: BlueprintDirection): void {
    const low = Math.floor(Math.min(startX, endX));
    const high = Math.ceil(Math.max(startX, endX));
    if (direction === "west-to-east") {
      for (let x = low; x <= high; x += 1) this.add(name, { x: x + 0.5, y }, { direction: DIRECTIONS.east });
    } else {
      for (let x = high; x >= low; x -= 1) this.add(name, { x: x + 0.5, y }, { direction: DIRECTIONS.west });
    }
  }
}

interface LineLayout {
  machineCount: number;
  capacityPerMinute: number;
  powerKw: number;
  inputs: GeneratedInputFlow[];
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

function placePowerPoles(builder: EntityBuilder, machineCenters: BlueprintPosition[]): void {
  if (!machineCenters.length) return;
  for (let index = 0; index < machineCenters.length; index += 2) {
    const first = machineCenters[index]!;
    const next = machineCenters[index + 1];
    builder.add("medium-electric-pole", { x: next ? (first.x + next.x) / 2 : first.x + 2, y: first.y });
  }
}

function placeProductionLine(
  builder: EntityBuilder,
  request: BlueprintGenerationRequest,
  profile: GameProfile,
  recipe: Recipe,
  machine: Machine,
  module: Module,
  targetRate: number,
  y = 0.5
): LineLayout {
  const capacity = recipeCapacity(recipe, machine, module, request.moduleCount);
  const machineCount = Math.ceil(targetRate / capacity.machineOutputPerMinute - 1e-12);
  if (machineCount < 1 || machineCount > MAX_GENERATED_MACHINES) {
    throw new BlueprintGenerationError(`This bounded layout would require ${machineCount} machines; the Phase 5 limit is ${MAX_GENERATED_MACHINES}.`, "machine-limit");
  }

  const spacing = machine.id === "stone-furnace" || machine.id === "steel-furnace" ? 3 : 4;
  const evenMachine = spacing === 3;
  const centers = Array.from({ length: machineCount }, (_, index) => ({ x: (evenMachine ? 0 : 0.5) + index * spacing, y: evenMachine ? 0 : y }));
  const inputY = evenMachine ? 2.5 : y + 3;
  const outputY = evenMachine ? -2.5 : y - 3;
  const startX = centers[0]!.x - 2;
  const endX = centers.at(-1)!.x + 2;

  builder.beltLine(request.beltId, inputY, startX, endX, request.direction);
  builder.beltLine(request.beltId, outputY, startX, endX, request.direction);
  for (const center of centers) {
    const itemPlan = moduleItems(module, request.moduleCount);
    builder.add(machine.id, center, {
      recipe: recipe.itemId,
      ...(itemPlan ? { items: itemPlan } : {})
    });
    const inserterX = evenMachine ? center.x + 0.5 : center.x;
    builder.add("fast-inserter", { x: inserterX, y: inputY - 1 }, { direction: DIRECTIONS.north });
    builder.add("fast-inserter", { x: inserterX, y: outputY + 1 }, { direction: DIRECTIONS.north });
  }
  if (machine.energySource === "electric") placePowerPoles(builder, centers);

  const craftCyclesPerMinute = targetRate / (recipe.outputAmount * capacity.productivityMultiplier);
  const inputs: GeneratedInputFlow[] = Object.entries(recipe.inputs).map(([itemId, amount]) => ({
    itemId,
    itemName: itemName(profile, itemId),
    ratePerMinute: round(craftCyclesPerMinute * amount),
    source: "external" as const
  }));
  if (machine.energySource === "burner") {
    const activePowerKw = machine.powerKw * machineCount * Math.min(1, targetRate / (machineCount * capacity.machineOutputPerMinute));
    const fuelValue = profile.fuelValuesMj[profile.defaultFurnaceFuelId];
    if (fuelValue) inputs.push({
      itemId: profile.defaultFurnaceFuelId,
      itemName: itemName(profile, profile.defaultFurnaceFuelId),
      ratePerMinute: round(activePowerKw * 0.06 / fuelValue),
      source: "fuel"
    });
  }

  return {
    machineCount,
    capacityPerMinute: machineCount * capacity.machineOutputPerMinute,
    powerKw: machine.energySource === "electric" ? machineCount * capacity.powerPerMachineKw : 0,
    inputs,
    bounds: { minX: startX, minY: outputY - 0.5, maxX: endX + 1, maxY: inputY + 0.5 }
  };
}

function placeGreenCircuitCell(
  builder: EntityBuilder,
  request: BlueprintGenerationRequest,
  profile: GameProfile,
  module: Module
): LineLayout {
  const circuitRecipe = profile.recipes["electronic-circuit"]!;
  const cableRecipe = profile.recipes["copper-cable"]!;
  const machine = selectedMachine(request, circuitRecipe, profile);
  const circuitCapacity = recipeCapacity(circuitRecipe, machine, module, request.moduleCount);
  const cableCapacity = recipeCapacity(cableRecipe, machine, module, request.moduleCount);
  const circuitMachines = Math.ceil(request.targetRatePerMinute / circuitCapacity.machineOutputPerMinute - 1e-12);
  const circuitCycles = request.targetRatePerMinute / (circuitRecipe.outputAmount * circuitCapacity.productivityMultiplier);
  const cableRequired = circuitCycles * circuitRecipe.inputs["copper-cable"]!;
  const cableMachines = Math.ceil(cableRequired / cableCapacity.machineOutputPerMinute - 1e-12);
  const machineCount = circuitMachines + cableMachines;
  if (machineCount > MAX_GENERATED_MACHINES) throw new BlueprintGenerationError(`This green-circuit cell requires ${machineCount} assemblers; the Phase 5 limit is ${MAX_GENERATED_MACHINES}.`, "machine-limit");

  const rowWidth = Math.max(circuitMachines, cableMachines);
  const endX = Math.max(6, (rowWidth - 1) * 4 + 3);
  const inputY = 6.5;
  const transferY = -0.5;
  const outputY = -6.5;
  builder.beltLine(request.beltId, inputY, -2, endX, request.direction);
  builder.beltLine(request.beltId, transferY, -2, endX, request.direction);
  builder.beltLine(request.beltId, outputY, -2, endX, request.direction);

  const cableCenters = Array.from({ length: cableMachines }, (_, index) => ({ x: 0.5 + index * 4, y: 3.5 }));
  for (const center of cableCenters) {
    const itemPlan = moduleItems(module, request.moduleCount);
    builder.add(machine.id, center, { recipe: cableRecipe.itemId, ...(itemPlan ? { items: itemPlan } : {}) });
    builder.add("fast-inserter", { x: center.x, y: 5.5 }, { direction: DIRECTIONS.north });
    builder.add("fast-inserter", { x: center.x, y: 0.5 }, { direction: DIRECTIONS.north });
  }
  placePowerPoles(builder, cableCenters);

  const circuitCenters = Array.from({ length: circuitMachines }, (_, index) => ({ x: 0.5 + index * 4, y: -3.5 }));
  for (const center of circuitCenters) {
    const itemPlan = moduleItems(module, request.moduleCount);
    builder.add(machine.id, center, { recipe: circuitRecipe.itemId, ...(itemPlan ? { items: itemPlan } : {}) });
    builder.add("fast-inserter", { x: center.x, y: -1.5 }, { direction: DIRECTIONS.south });
    builder.add("fast-inserter", { x: center.x, y: -5.5 }, { direction: DIRECTIONS.south });
  }
  placePowerPoles(builder, circuitCenters);

  const cableCycles = cableRequired / (cableRecipe.outputAmount * cableCapacity.productivityMultiplier);
  return {
    machineCount,
    capacityPerMinute: circuitMachines * circuitCapacity.machineOutputPerMinute,
    powerKw: cableMachines * cableCapacity.powerPerMachineKw + circuitMachines * circuitCapacity.powerPerMachineKw,
    inputs: [
      {
        itemId: "copper-plate",
        itemName: itemName(profile, "copper-plate"),
        ratePerMinute: round(cableCycles * cableRecipe.inputs["copper-plate"]!),
        source: "external"
      },
      {
        itemId: "iron-plate",
        itemName: itemName(profile, "iron-plate"),
        ratePerMinute: round(circuitCycles * circuitRecipe.inputs["iron-plate"]!),
        source: "external"
      },
      {
        itemId: "copper-cable",
        itemName: itemName(profile, "copper-cable"),
        ratePerMinute: round(cableRequired),
        source: "internal"
      }
    ],
    bounds: { minX: -2, minY: -7, maxX: endX + 1, maxY: 7 }
  };
}

function validateBeltCapacity(request: BlueprintGenerationRequest, profile: GameProfile, inputs: GeneratedInputFlow[]): void {
  const belt = profile.belts[request.beltId];
  if (!belt) throw new BlueprintGenerationError(`Unknown transport belt: ${request.beltId}.`, "unknown-belt");
  const capacityPerMinute = belt.itemsPerSecond * 60;
  if (request.targetRatePerMinute > capacityPerMinute + 1e-9) {
    throw new BlueprintGenerationError(`The requested output exceeds one ${belt.name.toLowerCase()} (${capacityPerMinute.toLocaleString()}/min). Phase 5 generates one output belt per block.`, "output-belt-capacity");
  }
  const externalInputs = inputs.filter((entry) => entry.source !== "internal");
  const combined = externalInputs.reduce((sum, entry) => sum + entry.ratePerMinute, 0);
  if (combined > capacityPerMinute + 1e-9) {
    throw new BlueprintGenerationError(`External solid inputs require ${round(combined, 2).toLocaleString()}/min, above one ${belt.name.toLowerCase()} (${capacityPerMinute.toLocaleString()}/min). Reduce the target or select a faster belt.`, "input-belt-capacity");
  }
}

function footprint(bounds: LineLayout["bounds"]): GeneratedBlueprint["footprint"] {
  const width = Math.ceil(bounds.maxX - bounds.minX);
  const height = Math.ceil(bounds.maxY - bounds.minY);
  return { width, height, area: width * height };
}

function validationFor(analysis: BlueprintAnalysisReport, line: LineLayout, targetRate: number): GeneratedBlueprintValidation {
  const blocking = analysis.diagnostics.filter((entry) => entry.severity === "error");
  const warnings = analysis.diagnostics.filter((entry) => entry.severity === "warning");
  const checks = [
    { id: "round-trip", label: "Semantic round trip", passed: analysis.roundTrip.semanticallyEquivalent, detail: analysis.roundTrip.semanticallyEquivalent ? "Decode and re-encode preserved the generated document." : "The generated document changed during round trip." },
    { id: "throughput", label: "Installed capacity", passed: line.capacityPerMinute + 1e-9 >= targetRate, detail: `${round(line.capacityPerMinute, 3).toLocaleString()}/min installed for ${round(targetRate, 3).toLocaleString()}/min requested.` },
    { id: "structure", label: "Structural diagnostics", passed: blocking.length === 0, detail: blocking.length ? `${blocking.length} blocking diagnostic(s) remain.` : "No blocking collision, reference, direction, profile, or power diagnostics." },
    { id: "entity-ids", label: "Entity identity", passed: new Set(analysis.sections.flatMap((section) => section.graph.nodes.map((node) => node.id))).size === analysis.totalEntities, detail: `${analysis.totalEntities} unique generated entities.` }
  ];
  return { passed: checks.every((check) => check.passed), checks, blockingDiagnostics: blocking.length, warningDiagnostics: warnings.length };
}

function buildOrder(family: BlueprintLayoutFamily, burner: boolean): string[] {
  return [
    "Place the input and output belt spine and confirm the arrows match the requested flow direction.",
    burner ? "Supply the input belt with material on one lane and coal on the other lane." : "Place the electric poles and connect the first pole to the factory power grid.",
    `Build the ${family.name.toLowerCase()} machines and confirm their recipes.`,
    "Place inserters, then allow the belts to buffer before reading sustained output.",
    "Measure production over at least one minute and compare it with the stated target and utilization."
  ];
}

export function defaultBlueprintGenerationRequest(profileId = "factorio-2-base"): BlueprintGenerationRequest {
  return {
    profileId,
    familyId: "smelting-column",
    targetItemId: "iron-plate",
    targetRatePerMinute: 450,
    beltId: "transport-belt",
    assemblerId: "assembling-machine-2",
    furnaceId: "steel-furnace",
    moduleId: "none",
    moduleCount: 0,
    direction: "west-to-east",
    footprintPreference: "balanced"
  };
}

export function normalizeBlueprintGenerationRequest(request: BlueprintGenerationRequest): BlueprintGenerationRequest {
  const profile = getProfile(request.profileId);
  const family = familyFor(request.familyId);
  const targetItemId = family.targetItemIds.includes(request.targetItemId) ? request.targetItemId : family.targetItemIds[0] ?? request.targetItemId;
  return {
    ...request,
    targetItemId,
    beltId: profile.belts[request.beltId] ? request.beltId : Object.keys(profile.belts)[0]!,
    assemblerId: profile.machines[request.assemblerId]?.categories.includes("crafting") ? request.assemblerId : profile.defaults.crafting,
    furnaceId: profile.machines[request.furnaceId]?.categories.includes("smelting") ? request.furnaceId : profile.defaults.smelting,
    moduleId: profile.modules[request.moduleId] ? request.moduleId : "none",
    footprintPreference: "balanced"
  };
}

export function generateBlueprint(rawRequest: BlueprintGenerationRequest): GeneratedBlueprint {
  const request = normalizeBlueprintGenerationRequest(rawRequest);
  if (!Number.isFinite(request.targetRatePerMinute) || request.targetRatePerMinute <= 0 || request.targetRatePerMinute > 1_000_000_000) {
    throw new BlueprintGenerationError("Target rate must be greater than 0 and no more than 1,000,000,000 items per minute.", "invalid-target-rate");
  }
  const profile = getProfile(request.profileId);
  const family = familyFor(request.familyId);
  if (family.status !== "verified") throw new BlueprintGenerationError(`${family.name} is visible for roadmap continuity but is not enabled until its prototype and throughput prerequisites are imported.`, "family-not-ready");
  const recipe = profile.recipes[request.targetItemId];
  if (!recipe || !family.targetItemIds.includes(recipe.itemId)) throw new BlueprintGenerationError(`${request.targetItemId} is not supported by ${family.name}.`, "unsupported-family-product");
  const machine = selectedMachine(request, recipe, profile);
  const module = selectedModule(request, machine, recipe, profile);
  const builder = new EntityBuilder();
  const line = family.id === "green-circuit-cell"
    ? placeGreenCircuitCell(builder, request, profile, module)
    : placeProductionLine(builder, request, profile, recipe, machine, module, request.targetRatePerMinute);
  validateBeltCapacity(request, profile, line.inputs);

  if (request.direction === "east-to-west") {
    for (const entity of builder.entities) entity.position.x = -entity.position.x;
  }

  const label = `FAIC ${family.name} · ${round(request.targetRatePerMinute, 2)}/min`;
  const description = `Generated deterministically by Factorio AI Companion Phase 5. Target ${itemName(profile, request.targetItemId)}: ${round(request.targetRatePerMinute, 3)}/min. Validate in the selected ${profile.name} profile.`;
  const document: BlueprintDocument = {
    blueprint: {
      item: "blueprint",
      label,
      description,
      version: FACTORIO_2_0_66_VERSION,
      icons: [{ signal: { type: "item", name: request.targetItemId }, index: 1 }],
      entities: builder.entities,
      tags: {
        generator: "factorio-ai-companion",
        phase: 5,
        family: family.id,
        profile: request.profileId,
        target_rate_per_minute: request.targetRatePerMinute
      }
    }
  };
  const blueprintString = encodeBlueprint(document);
  const analysis = analyzeBlueprint(blueprintString, request.profileId);
  const validation = validationFor(analysis, line, request.targetRatePerMinute);
  const requestKey = JSON.stringify(request, Object.keys(request).sort());
  const generatedFootprint = footprint(line.bounds);
  const utilizationPercent = request.targetRatePerMinute / line.capacityPerMinute * 100;
  const result: GeneratedBlueprint = {
    id: `gen-${stableHash(`${requestKey}:${blueprintString}`)}`,
    request,
    label,
    description,
    document,
    blueprintString,
    analysis,
    validation,
    targetRatePerMinute: request.targetRatePerMinute,
    installedCapacityPerMinute: round(line.capacityPerMinute),
    utilizationPercent: round(utilizationPercent),
    machineCount: line.machineCount,
    totalPowerKw: round(line.powerKw),
    footprint: generatedFootprint,
    inputs: line.inputs,
    billOfMaterials: analysis.billOfMaterials,
    buildOrder: buildOrder(family, machine.energySource === "burner"),
    assumptions: [
      "The selected curated profile is authoritative for recipe time, machine speed, module effects, and belt capacity used by this generator.",
      family.id === "green-circuit-cell" ? "The transfer belt reserves one lane for internally produced copper cable and one lane for externally supplied iron plate." : "The input belt may require lane-separated ingredients when more than one solid input is listed.",
      "Inserter throughput is not yet derived from an installed prototype export; the layout uses fast inserters and requires sustained in-game acceptance testing.",
      "Terrain, water, cliffs, resource patches, neighboring factories, and researched technologies are outside the blueprint document and must be checked at placement time."
    ]
  };
  if (!validation.passed) {
    throw new BlueprintGenerationError(`Generated layout failed its internal validation gate (${validation.blockingDiagnostics} blocking diagnostics).`, "generated-validation-failed");
  }
  return result;
}
