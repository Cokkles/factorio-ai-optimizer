import { decodeBlueprint, encodeBlueprint, semanticallyEquivalent } from "./blueprint-codec.ts";
import type {
  BillOfMaterialsEntry,
  BlueprintAnalysisReport,
  BlueprintDiagnostic,
  BlueprintDocument,
  BlueprintEdgeKind,
  BlueprintEntity,
  BlueprintEntityCategory,
  BlueprintGraphEdge,
  BlueprintPayload,
  BlueprintProductionEstimate,
  BlueprintProductionFlow,
  BlueprintProductionSummary,
  BlueprintRecipeSummary,
  BlueprintSectionReport,
  JsonObject,
  JsonValue
} from "./blueprint-types.ts";
import { getProfile } from "./data.ts";
import type { GameProfile } from "./types.ts";

const categoryKeys: BlueprintEntityCategory[] = ["machine", "belt", "inserter", "power", "fluid", "rail", "logistics", "defense", "other"];

const entitySizes: Record<string, [number, number]> = {
  "assembling-machine-1": [3, 3], "assembling-machine-2": [3, 3], "assembling-machine-3": [3, 3],
  "chemical-plant": [3, 3], refinery: [5, 5], "oil-refinery": [5, 5],
  "stone-furnace": [2, 2], "steel-furnace": [2, 2], "electric-furnace": [3, 3],
  "electric-mining-drill": [3, 3], "burner-mining-drill": [2, 2], lab: [3, 3], beacon: [3, 3],
  "rocket-silo": [9, 9], "centrifuge": [3, 3], "pumpjack": [3, 3],
  splitter: [2, 1], "fast-splitter": [2, 1], "express-splitter": [2, 1], "turbo-splitter": [2, 1],
  "big-electric-pole": [2, 2], substation: [2, 2]
};

const poleSupplyRadius: Record<string, number> = {
  "small-electric-pole": 2.5,
  "medium-electric-pole": 3.5,
  "big-electric-pole": 4,
  substation: 9
};

const entityItemOverrides: Record<string, string> = {
  "straight-rail": "rail", "half-diagonal-rail": "rail", "curved-rail-a": "rail", "curved-rail-b": "rail", "curved-rail": "rail",
  "elevated-straight-rail": "rail", "elevated-half-diagonal-rail": "rail", "elevated-curved-rail-a": "rail", "elevated-curved-rail-b": "rail"
};

const spaceAgeOnly = new Set([
  "turbo-transport-belt", "turbo-underground-belt", "turbo-splitter", "foundry", "electromagnetic-plant", "biochamber",
  "cryogenic-plant", "crusher", "asteroid-collector", "agricultural-tower", "cargo-landing-pad", "space-platform-hub"
]);

function isObject(value: unknown): value is JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function title(value: string): string {
  return value.split("-").map((part) => part ? part[0]!.toUpperCase() + part.slice(1) : part).join(" ");
}

function finiteNumber(value: JsonValue | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function integer(value: JsonValue | undefined): value is number {
  return finiteNumber(value) && Number.isInteger(value);
}

function classify(name: string, profile: GameProfile): BlueprintEntityCategory {
  if (profile.machines[name] || /furnace|assembling-machine|chemical-plant|refinery|centrifuge|lab|mining-drill|foundry|biochamber|cryogenic-plant|electromagnetic-plant/.test(name)) return "machine";
  if (/transport-belt|underground-belt|splitter|loader/.test(name)) return "belt";
  if (/inserter/.test(name)) return "inserter";
  if (/electric-pole|substation|power-switch|accumulator|solar-panel|steam-engine|steam-turbine|generator|reactor|boiler/.test(name)) return "power";
  if (/pipe|pump|storage-tank|offshore-pump/.test(name)) return "fluid";
  if (/rail|locomotive|wagon|train-stop|rail-signal/.test(name)) return "rail";
  if (/chest|roboport|robot|landing-pad|space-platform-hub/.test(name)) return "logistics";
  if (/turret|wall|gate|mine|artillery/.test(name)) return "defense";
  return "other";
}

function hash(value: string): string {
  let result = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 0x01000193);
  }
  return (result >>> 0).toString(16).padStart(8, "0");
}

function decodeVersion(value: JsonValue | undefined): { encoded: number | null; display: string; compatibleFormat: boolean } {
  if (!integer(value) || value < 0 || !Number.isSafeInteger(value)) return { encoded: null, display: "Unknown", compatibleFormat: true };
  const encoded = BigInt(value);
  const major = Number((encoded >> 48n) & 0xffffn);
  const minor = Number((encoded >> 32n) & 0xffffn);
  const patch = Number((encoded >> 16n) & 0xffffn);
  const build = Number(encoded & 0xffffn);
  return { encoded: value, display: `${major}.${minor}.${patch}.${build}`, compatibleFormat: major <= 2 };
}

function validEntity(value: JsonValue): value is BlueprintEntity {
  return isObject(value) && integer(value.entity_number) && value.entity_number > 0 && typeof value.name === "string" && isObject(value.position) && finiteNumber(value.position.x) && finiteNumber(value.position.y);
}

interface CollectedRoot {
  blueprints: Array<{ path: string; payload: BlueprintPayload }>;
  bookCount: number;
  plannerCount: number;
}

function collectRoots(document: BlueprintDocument): CollectedRoot {
  const result: CollectedRoot = { blueprints: [], bookCount: 0, plannerCount: 0 };
  const visit = (container: JsonObject, path: string): void => {
    if (isObject(container.blueprint)) {
      result.blueprints.push({ path: `${path}/blueprint`, payload: container.blueprint as BlueprintPayload });
      return;
    }
    if (isObject(container.blueprint_book)) {
      result.bookCount += 1;
      const entries = container.blueprint_book.blueprints;
      if (Array.isArray(entries)) {
        entries.forEach((entry, position) => { if (isObject(entry)) visit(entry, `${path}/blueprint_book/blueprints/${position}`); });
      }
      return;
    }
    if (isObject(container.deconstruction_planner) || isObject(container.upgrade_planner)) result.plannerCount += 1;
  };
  visit(document, "$");
  return result;
}

function addMaterial(target: Map<string, BillOfMaterialsEntry>, itemId: string, count: number, kind: BillOfMaterialsEntry["kind"], confidence: BillOfMaterialsEntry["confidence"], quality = "normal"): void {
  if (!Number.isFinite(count) || count <= 0) return;
  const qualitySuffix = quality && quality !== "normal" ? ` @ ${quality}` : "";
  const key = `${kind}:${itemId}:${quality}`;
  const current = target.get(key);
  if (current) current.count += count;
  else target.set(key, { itemId: `${itemId}${qualitySuffix}`, displayName: `${title(itemId)}${qualitySuffix}`, count, kind, confidence });
}

function requestedItems(entity: BlueprintEntity, target: Map<string, BillOfMaterialsEntry>): void {
  const value = entity.items;
  if (isObject(value)) {
    for (const [itemId, count] of Object.entries(value)) if (typeof count === "number") addMaterial(target, itemId, count, "requested-item", "derived-request");
    return;
  }
  if (!Array.isArray(value)) return;
  for (const plan of value) {
    if (!isObject(plan) || !isObject(plan.id) || typeof plan.id.name !== "string" || !isObject(plan.items)) continue;
    const inventory = Array.isArray(plan.items.in_inventory) ? plan.items.in_inventory : [];
    const inventoryCount = inventory.reduce<number>((sum, position) => sum + (isObject(position) && finiteNumber(position.count) ? position.count : 1), 0);
    const gridCount = finiteNumber(plan.items.grid_count) ? plan.items.grid_count : 0;
    addMaterial(target, plan.id.name, inventoryCount + gridCount, "requested-item", "derived-request", typeof plan.id.quality === "string" ? plan.id.quality : "normal");
  }
}

function addEdge(edges: Map<string, BlueprintGraphEdge>, from: number, to: number, kind: BlueprintEdgeKind, fromConnector?: number, toConnector?: number): void {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const key = `${low}:${high}:${kind}:${fromConnector ?? ""}:${toConnector ?? ""}`;
  if (!edges.has(key)) edges.set(key, { from, to, kind, ...(fromConnector === undefined ? {} : { fromConnector }), ...(toConnector === undefined ? {} : { toConnector }) });
}

function legacyEdges(entity: BlueprintEntity, edges: Map<string, BlueprintGraphEdge>): void {
  if (Array.isArray(entity.neighbours)) {
    for (const neighbour of entity.neighbours) if (typeof neighbour === "number") addEdge(edges, entity.entity_number, neighbour, "copper");
  }
  if (!isObject(entity.connections)) return;
  for (const [connectorKey, connectionPoint] of Object.entries(entity.connections)) {
    if (!isObject(connectionPoint)) continue;
    for (const color of ["red", "green"] as const) {
      const connections = connectionPoint[color];
      if (!Array.isArray(connections)) continue;
      for (const connection of connections) {
        if (!isObject(connection) || !integer(connection.entity_id)) continue;
        addEdge(edges, entity.entity_number, connection.entity_id, color, Number(connectorKey), integer(connection.circuit_id) ? connection.circuit_id : undefined);
      }
    }
  }
}

function modernEdges(entity: BlueprintEntity, edges: Map<string, BlueprintGraphEdge>): void {
  if (!Array.isArray(entity.wires)) return;
  for (const wire of entity.wires) {
    if (!Array.isArray(wire) || wire.length !== 4 || !wire.every((part) => typeof part === "number" && Number.isInteger(part))) continue;
    addEdge(edges, wire[0] as number, wire[2] as number, "wire", wire[1] as number, wire[3] as number);
  }
}

function entityContains(entity: BlueprintEntity, x: number, y: number): boolean {
  const [width, height] = entitySizes[entity.name] ?? [1, 1];
  return Math.abs(entity.position.x - x) < width / 2 && Math.abs(entity.position.y - y) < height / 2;
}

function inserterTarget(entity: BlueprintEntity, distance: number, sign: 1 | -1): { x: number; y: number } {
  const direction = integer(entity.direction) ? entity.direction : 0;
  const radians = direction * Math.PI / 8;
  return { x: entity.position.x + Math.sin(radians) * distance * sign, y: entity.position.y - Math.cos(radians) * distance * sign };
}

function productionEstimates(entities: BlueprintEntity[], profile: GameProfile): BlueprintProductionEstimate[] {
  const grouped = new Map<string, BlueprintProductionEstimate>();
  for (const entity of entities) {
    if (typeof entity.recipe !== "string") continue;
    const machine = profile.machines[entity.name];
    const recipe = profile.recipes[entity.recipe];
    if (!machine || !recipe || !machine.categories.includes(recipe.category)) continue;
    const key = `${entity.name}:${entity.recipe}`;
    const output = machine.craftingSpeed * 60 / recipe.timeSeconds * recipe.outputAmount;
    const current = grouped.get(key);
    if (current) {
      current.machineCount += 1;
      current.unmodifiedCapacityPerMinute += output;
      for (const [itemId, amount] of Object.entries(recipe.inputs)) current.inputsPerMinute[itemId] = (current.inputsPerMinute[itemId] ?? 0) + machine.craftingSpeed * 60 / recipe.timeSeconds * amount;
    }
    else {
      grouped.set(key, {
        recipeId: entity.recipe, machineId: entity.name, machineCount: 1, unmodifiedCapacityPerMinute: output,
        inputsPerMinute: Object.fromEntries(Object.entries(recipe.inputs).map(([itemId, amount]) => [itemId, machine.craftingSpeed * 60 / recipe.timeSeconds * amount])),
        basis: "profile-backed-unmodified"
      });
    }
  }
  return [...grouped.values()].sort((a, b) => a.recipeId.localeCompare(b.recipeId) || a.machineId.localeCompare(b.machineId));
}

function productionSummary(entities: BlueprintEntity[], profile: GameProfile, estimates: BlueprintProductionEstimate[]): BlueprintProductionSummary {
  const beltCounts = new Map<string, number>();
  for (const entity of entities) if (profile.belts[entity.name]) beltCounts.set(entity.name, (beltCounts.get(entity.name) ?? 0) + 1);
  const presentBeltId = [...beltCounts].sort((a, b) => b[1] - a[1] || profile.belts[a[0]]!.itemsPerSecond - profile.belts[b[0]]!.itemsPerSecond || a[0].localeCompare(b[0]))[0]?.[0];
  const defaultBeltId = profile.belts["transport-belt"] ? "transport-belt" : Object.keys(profile.belts)[0];
  const beltId = presentBeltId ?? defaultBeltId;
  const belt = beltId ? {
    id: beltId,
    name: profile.belts[beltId]!.name,
    capacityPerMinute: profile.belts[beltId]!.itemsPerSecond * 60,
    source: presentBeltId ? "most-used-in-blueprint" as const : "profile-default" as const
  } : null;
  const flowMap = new Map<string, Omit<BlueprintProductionFlow, "displayName" | "netPerMinute" | "transportPerMinute" | "fullBelts" | "status">>();
  const flow = (itemId: string) => {
    const current = flowMap.get(itemId);
    if (current) return current;
    const created = { itemId, producedPerMinute: 0, consumedPerMinute: 0, producerEntityNumbers: [], consumerEntityNumbers: [] };
    flowMap.set(itemId, created);
    return created;
  };
  for (const entity of entities) {
    if (typeof entity.recipe !== "string") continue;
    const machine = profile.machines[entity.name];
    const recipe = profile.recipes[entity.recipe];
    if (!machine || !recipe || !machine.categories.includes(recipe.category)) continue;
    const craftsPerMinute = machine.craftingSpeed * 60 / recipe.timeSeconds;
    const output = flow(recipe.itemId);
    output.producedPerMinute += craftsPerMinute * recipe.outputAmount;
    output.producerEntityNumbers.push(entity.entity_number);
    for (const [itemId, amount] of Object.entries(recipe.inputs)) {
      const input = flow(itemId);
      input.consumedPerMinute += craftsPerMinute * amount;
      input.consumerEntityNumbers.push(entity.entity_number);
    }
  }
  const flows: BlueprintProductionFlow[] = [...flowMap.values()].map((entry) => {
    const netPerMinute = entry.producedPerMinute - entry.consumedPerMinute;
    const transportPerMinute = Math.max(entry.producedPerMinute, entry.consumedPerMinute);
    const tolerance = Math.max(0.001, transportPerMinute * 0.02);
    const status: BlueprintProductionFlow["status"] = entry.producedPerMinute === 0 ? "external-input"
      : entry.consumedPerMinute === 0 ? "external-output"
      : Math.abs(netPerMinute) <= tolerance ? "balanced"
      : netPerMinute < 0 ? "shortfall" : "surplus";
    const isFluid = profile.itemKinds[entry.itemId] === "fluid";
    return {
      ...entry,
      displayName: profile.itemNames[entry.itemId] ?? title(entry.itemId),
      netPerMinute,
      transportPerMinute,
      fullBelts: isFluid || !belt ? null : transportPerMinute / belt.capacityPerMinute,
      status
    };
  }).sort((a, b) => {
    const order: Record<BlueprintProductionFlow["status"], number> = { shortfall: 0, balanced: 1, surplus: 2, "external-output": 3, "external-input": 4 };
    return order[a.status] - order[b.status] || b.transportPerMinute - a.transportPerMinute || a.itemId.localeCompare(b.itemId);
  });
  const unconfiguredCraftingMachineCount = entities.filter((entity) => {
    const machine = profile.machines[entity.name];
    return Boolean(machine && !entity.recipe && machine.categories.some((category) => category === "crafting" || category === "chemistry"));
  }).length;
  return {
    basis: "profile-backed-unmodified",
    configuredMachineCount: estimates.reduce((sum, estimate) => sum + estimate.machineCount, 0),
    unconfiguredCraftingMachineCount,
    totalOutputPerMinute: flows.reduce((sum, entry) => sum + entry.producedPerMinute, 0),
    totalInputPerMinute: flows.reduce((sum, entry) => sum + entry.consumedPerMinute, 0),
    belt,
    flows
  };
}

function analyzeSection(path: string, payload: BlueprintPayload, profile: GameProfile): BlueprintSectionReport {
  const diagnostics: BlueprintDiagnostic[] = [];
  const rawEntities = Array.isArray(payload.entities) ? payload.entities : [];
  const entities = rawEntities.filter(validEntity);
  if (entities.length !== rawEntities.length) diagnostics.push({ code: "invalid-entity", severity: "error", message: `${rawEntities.length - entities.length} entity record(s) are missing a positive entity number, prototype name, or finite position.`, blueprintPath: path });

  const idMap = new Map<number, BlueprintEntity>();
  const duplicateIds = new Set<number>();
  for (const entity of entities) {
    if (idMap.has(entity.entity_number)) duplicateIds.add(entity.entity_number);
    else idMap.set(entity.entity_number, entity);
    if (entity.direction !== undefined && (!integer(entity.direction) || entity.direction < 0 || entity.direction > 15)) {
      diagnostics.push({ code: "invalid-direction", severity: "error", message: `Entity ${entity.entity_number} has an invalid 2.x direction; expected an integer from 0 through 15.`, blueprintPath: path, entityNumbers: [entity.entity_number] });
    }
    if (profile.expansion === "base" && spaceAgeOnly.has(entity.name)) diagnostics.push({ code: "profile-mismatch", severity: "warning", message: `${entity.name} requires the Space Age profile or compatible mod data.`, blueprintPath: path, entityNumbers: [entity.entity_number] });
    if (typeof entity.recipe === "string" && !profile.recipes[entity.recipe]) diagnostics.push({ code: "unknown-recipe", severity: "warning", message: `Recipe “${entity.recipe}” is not in the selected curated profile; throughput remains unknown.`, blueprintPath: path, entityNumbers: [entity.entity_number] });
  }
  if (duplicateIds.size) diagnostics.push({ code: "duplicate-entity-number", severity: "error", message: `Duplicate entity number(s): ${[...duplicateIds].join(", ")}.`, blueprintPath: path, entityNumbers: [...duplicateIds] });

  const edges = new Map<string, BlueprintGraphEdge>();
  for (const entity of entities) { legacyEdges(entity, edges); modernEdges(entity, edges); }
  for (const edge of edges.values()) {
    const missing = [edge.from, edge.to].filter((id) => !idMap.has(id));
    if (missing.length) diagnostics.push({ code: "dangling-wire", severity: "error", message: `${edge.kind} connection references missing entity ${missing.join(" and ")}.`, blueprintPath: path, entityNumbers: [edge.from, edge.to] });
  }

  const positions = new Map<string, number[]>();
  for (const entity of entities) {
    const key = `${entity.position.x}:${entity.position.y}`;
    const ids = positions.get(key) ?? [];
    ids.push(entity.entity_number);
    positions.set(key, ids);
  }
  for (const ids of positions.values()) if (ids.length > 1) diagnostics.push({ code: "exact-position-overlap", severity: "error", message: `Entities ${ids.join(", ")} share the exact same center position and are an obvious collision candidate.`, blueprintPath: path, entityNumbers: ids });

  const poles = entities.filter((entity) => poleSupplyRadius[entity.name] !== undefined);
  for (const entity of entities) {
    const machine = profile.machines[entity.name];
    const requiresElectricity = machine?.energySource === "electric" || entity.name === "beacon";
    if (!requiresElectricity) continue;
    const [width, height] = entitySizes[entity.name] ?? [1, 1];
    const powered = poles.some((pole) => Math.abs(pole.position.x - entity.position.x) <= poleSupplyRadius[pole.name]! + width / 2 && Math.abs(pole.position.y - entity.position.y) <= poleSupplyRadius[pole.name]! + height / 2);
    if (!powered) diagnostics.push({ code: "unpowered-machine", severity: "warning", message: `${entity.name} ${entity.entity_number} is outside the modeled supply area of every included electric pole.`, blueprintPath: path, entityNumbers: [entity.entity_number] });
  }

  for (const inserter of entities.filter((entity) => classify(entity.name, profile) === "inserter")) {
    const distance = inserter.name === "long-handed-inserter" ? 2 : 1;
    const pickup = inserterTarget(inserter, distance, -1);
    const drop = inserterTarget(inserter, distance, 1);
    const pickupMatch = entities.some((entity) => entity.entity_number !== inserter.entity_number && entityContains(entity, pickup.x, pickup.y));
    const dropMatch = entities.some((entity) => entity.entity_number !== inserter.entity_number && entityContains(entity, drop.x, drop.y));
    if (!pickupMatch || !dropMatch) diagnostics.push({ code: "open-inserter-endpoint", severity: "info", message: `Inserter ${inserter.entity_number} has ${!pickupMatch && !dropMatch ? "open pickup and drop endpoints" : !pickupMatch ? "an open pickup endpoint" : "an open drop endpoint"}; this may be intentional at a blueprint boundary.`, blueprintPath: path, entityNumbers: [inserter.entity_number] });
  }

  const estimates = productionEstimates(entities, profile);
  const throughput = productionSummary(entities, profile, estimates);
  for (const item of throughput.flows.filter((entry) => entry.status === "shortfall")) {
    diagnostics.push({
      code: "modeled-capacity-shortfall",
      severity: "warning",
      message: `${item.displayName} has ${item.producedPerMinute.toLocaleString(undefined, { maximumFractionDigits: 2 })}/min modeled internal capacity for ${item.consumedPerMinute.toLocaleString(undefined, { maximumFractionDigits: 2 })}/min of configured demand. External supply, modules, or beacons may make this intentional.`,
      blueprintPath: path,
      entityNumbers: [...new Set([...item.producerEntityNumbers, ...item.consumerEntityNumbers])]
    });
  }
  if (throughput.unconfiguredCraftingMachineCount) diagnostics.push({
    code: "unconfigured-production-machines",
    severity: "info",
    message: `${throughput.unconfiguredCraftingMachineCount} crafting or chemistry machine(s) have no recipe, so they are excluded from throughput estimates.`,
    blueprintPath: path,
    entityNumbers: entities.filter((entity) => {
      const machine = profile.machines[entity.name];
      return Boolean(machine && !entity.recipe && machine.categories.some((category) => category === "crafting" || category === "chemistry"));
    }).map((entity) => entity.entity_number)
  });

  const materials = new Map<string, BillOfMaterialsEntry>();
  for (const entity of entities) {
    const itemId = entityItemOverrides[entity.name] ?? entity.name;
    const profileBacked = Boolean(profile.machines[entity.name] || profile.belts[entity.name] || profile.beacons[entity.name] || profile.itemNames[itemId]);
    addMaterial(materials, itemId, 1, "entity", profileBacked ? "profile-backed" : "prototype-name", typeof entity.quality === "string" ? entity.quality : "normal");
    requestedItems(entity, materials);
  }
  const tiles = Array.isArray(payload.tiles) ? payload.tiles : [];
  for (const tile of tiles) if (isObject(tile) && typeof tile.name === "string") addMaterial(materials, tile.name, 1, "tile", "prototype-name");

  const recipeCounts = new Map<string, number>();
  for (const entity of entities) if (typeof entity.recipe === "string") recipeCounts.set(entity.recipe, (recipeCounts.get(entity.recipe) ?? 0) + 1);
  const recipes: BlueprintRecipeSummary[] = [...recipeCounts].map(([recipeId, machineCount]) => ({ recipeId, machineCount, knownToProfile: Boolean(profile.recipes[recipeId]) })).sort((a, b) => a.recipeId.localeCompare(b.recipeId));
  const categoryCounts = Object.fromEntries(categoryKeys.map((key) => [key, 0])) as Record<BlueprintEntityCategory, number>;
  const nodes = entities.map((entity) => {
    const category = classify(entity.name, profile);
    categoryCounts[category] += 1;
    return { id: entity.entity_number, name: entity.name, x: entity.position.x, y: entity.position.y, direction: integer(entity.direction) ? entity.direction : 0, recipe: typeof entity.recipe === "string" ? entity.recipe : null, quality: typeof entity.quality === "string" ? entity.quality : "normal", category };
  });

  let bounds: BlueprintSectionReport["bounds"] = null;
  const points = [...entities.map((entity) => entity.position), ...tiles.filter(isObject).map((tile) => tile.position).filter(isObject).filter((position) => finiteNumber(position.x) && finiteNumber(position.y))];
  if (points.length) bounds = { minX: Math.min(...points.map((point) => point.x as number)), minY: Math.min(...points.map((point) => point.y as number)), maxX: Math.max(...points.map((point) => point.x as number)), maxY: Math.max(...points.map((point) => point.y as number)) };

  return {
    path, label: typeof payload.label === "string" && payload.label.trim() ? payload.label : `Blueprint ${path.split("/").at(-2) ?? "root"}`,
    entityCount: entities.length, tileCount: tiles.length, scheduleCount: Array.isArray(payload.schedules) ? payload.schedules.length : 0,
    bounds, graph: { nodes, edges: [...edges.values()] }, billOfMaterials: [...materials.values()].sort((a, b) => b.count - a.count || a.itemId.localeCompare(b.itemId)),
    recipes, productionEstimates: estimates, productionSummary: throughput, categoryCounts, diagnostics
  };
}

function aggregateMaterials(sections: BlueprintSectionReport[]): BillOfMaterialsEntry[] {
  const totals = new Map<string, BillOfMaterialsEntry>();
  for (const entry of sections.flatMap((section) => section.billOfMaterials)) {
    const key = `${entry.kind}:${entry.itemId}`;
    const current = totals.get(key);
    if (current) current.count += entry.count;
    else totals.set(key, { ...entry });
  }
  return [...totals.values()].sort((a, b) => b.count - a.count || a.itemId.localeCompare(b.itemId));
}

function inferPurpose(sections: BlueprintSectionReport[], rootKind: BlueprintAnalysisReport["rootKind"]): string {
  if (rootKind === "deconstruction_planner") return "A deconstruction planner defining removal filters or selection behavior.";
  if (rootKind === "upgrade_planner") return "An upgrade planner defining entity or item replacement mappings.";
  const recipes = sections.flatMap((section) => section.recipes).sort((a, b) => b.machineCount - a.machineCount);
  if (recipes.length) return `A production layout centered on ${recipes.slice(0, 3).map((recipe) => `${recipe.recipeId} (${recipe.machineCount} machine${recipe.machineCount === 1 ? "" : "s"})`).join(", ")}.`;
  const entityCount = sections.reduce((sum, section) => sum + section.entityCount, 0);
  return entityCount ? `A structural layout containing ${entityCount} entities; no configured production recipe was present.` : "A blueprint container with no analyzable entities in the selected sections.";
}

export function analyzeBlueprint(input: string, profileId: string): BlueprintAnalysisReport {
  const decoded = decodeBlueprint(input);
  const profile = getProfile(profileId);
  const collected = collectRoots(decoded.document);
  const sections = collected.blueprints.map(({ path, payload }) => analyzeSection(path, payload, profile));
  const encoded = encodeBlueprint(decoded.document);
  const roundTripDecoded = decodeBlueprint(encoded);
  const versionSource = sections.length ? collected.blueprints[0]!.payload.version : (decoded.document[decoded.kind] as JsonObject | undefined)?.version;
  const version = decodeVersion(versionSource);
  const diagnostics = sections.flatMap((section) => section.diagnostics);
  if (!version.compatibleFormat) diagnostics.unshift({ code: "future-map-version", severity: "warning", message: `Blueprint map version ${version.display} is newer than the analyzer's Factorio 2.x compatibility target. Fields are preserved, but interpretation may be incomplete.`, blueprintPath: "$" });
  if (!sections.length && decoded.kind !== "deconstruction_planner" && decoded.kind !== "upgrade_planner") diagnostics.push({ code: "empty-container", severity: "warning", message: "No blueprint sections were found in this container.", blueprintPath: "$" });
  diagnostics.push({ code: "technology-state-unavailable", severity: "info", message: "The selected curated profile does not contain the player's researched-technology state, so unlock availability cannot be proven.", blueprintPath: "$" });

  const root = decoded.document[decoded.kind] as JsonObject;
  return {
    id: `bp-${hash(encoded)}`, rootKind: decoded.kind, label: typeof root.label === "string" && root.label.trim() ? root.label : title(decoded.kind), profileId,
    version, blueprintCount: sections.length, bookCount: collected.bookCount, plannerCount: collected.plannerCount,
    totalEntities: sections.reduce((sum, section) => sum + section.entityCount, 0), totalTiles: sections.reduce((sum, section) => sum + section.tileCount, 0),
    totalSchedules: sections.reduce((sum, section) => sum + section.scheduleCount, 0), purpose: inferPurpose(sections, decoded.kind), sections,
    billOfMaterials: aggregateMaterials(sections), diagnostics,
    roundTrip: { semanticallyEquivalent: semanticallyEquivalent(decoded.document, roundTripDecoded.document), encodedString: encoded, originalBytes: decoded.encodedBytes, encodedBytes: new TextEncoder().encode(encoded).length },
    boundaries: [
      "Unknown JSON fields are preserved during round-trip encoding but are not silently interpreted.",
      "Production estimates use selected-profile recipe and machine speeds without module, beacon, quality, fluid-network, or inserter-throughput effects.",
      "Collision checks currently prove duplicate centers only; complete prototype collision masks require the planned installed-profile importer.",
      "Power checks cover selected-profile electric machines against vanilla pole supply areas; copper-network continuity and switch state are not simulated.",
      "Open inserter endpoints may be deliberate blueprint boundary connections and are informational, not proof of a defect."
    ]
  };
}
