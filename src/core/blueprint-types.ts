export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | JsonValue[];
export interface JsonObject { [key: string]: JsonValue | undefined; }

export type BlueprintRootKind = "blueprint" | "blueprint_book" | "deconstruction_planner" | "upgrade_planner";

export interface BlueprintPosition extends JsonObject {
  x: number;
  y: number;
}

export interface BlueprintEntity extends JsonObject {
  entity_number: number;
  name: string;
  position: BlueprintPosition;
  direction?: number;
  recipe?: string;
  quality?: string;
  neighbours?: JsonValue[];
  connections?: JsonObject;
  wires?: JsonValue[];
}

export interface BlueprintPayload extends JsonObject {
  item: string;
  label?: string;
  description?: string;
  version?: number;
  entities?: BlueprintEntity[];
  tiles?: JsonObject[];
  schedules?: JsonValue[];
}

export interface BlueprintDocument extends JsonObject {
  blueprint?: BlueprintPayload;
  blueprint_book?: JsonObject;
  deconstruction_planner?: JsonObject;
  upgrade_planner?: JsonObject;
}

export interface DecodedBlueprint {
  document: BlueprintDocument;
  kind: BlueprintRootKind;
  sourceFormat: "exchange-string" | "json";
  formatByte: "0" | null;
  encodedBytes: number;
  decodedBytes: number;
}

export type BlueprintEdgeKind = "copper" | "red" | "green" | "wire";

export interface BlueprintGraphNode {
  id: number;
  name: string;
  x: number;
  y: number;
  direction: number;
  recipe: string | null;
  quality: string;
  category: BlueprintEntityCategory;
}

export interface BlueprintGraphEdge {
  from: number;
  to: number;
  kind: BlueprintEdgeKind;
  fromConnector?: number;
  toConnector?: number;
}

export type BlueprintEntityCategory =
  | "machine"
  | "belt"
  | "inserter"
  | "power"
  | "fluid"
  | "rail"
  | "logistics"
  | "defense"
  | "other";

export interface BlueprintGraph {
  nodes: BlueprintGraphNode[];
  edges: BlueprintGraphEdge[];
}

export interface BillOfMaterialsEntry {
  itemId: string;
  displayName: string;
  count: number;
  kind: "entity" | "tile" | "requested-item";
  confidence: "profile-backed" | "prototype-name" | "derived-request";
}

export interface BlueprintRecipeSummary {
  recipeId: string;
  machineCount: number;
  knownToProfile: boolean;
}

export interface BlueprintProductionEstimate {
  recipeId: string;
  machineId: string;
  machineCount: number;
  unmodifiedCapacityPerMinute: number;
  inputsPerMinute: Record<string, number>;
  basis: "profile-backed-unmodified";
}

export type BlueprintFlowStatus = "balanced" | "shortfall" | "surplus" | "external-input" | "external-output";

export interface BlueprintProductionFlow {
  itemId: string;
  displayName: string;
  producedPerMinute: number;
  consumedPerMinute: number;
  netPerMinute: number;
  transportPerMinute: number;
  fullBelts: number | null;
  status: BlueprintFlowStatus;
  producerEntityNumbers: number[];
  consumerEntityNumbers: number[];
}

export interface BlueprintProductionSummary {
  basis: "profile-backed-unmodified";
  configuredMachineCount: number;
  unconfiguredCraftingMachineCount: number;
  totalOutputPerMinute: number;
  totalInputPerMinute: number;
  belt: {
    id: string;
    name: string;
    capacityPerMinute: number;
    source: "most-used-in-blueprint" | "profile-default";
  } | null;
  flows: BlueprintProductionFlow[];
}

export type BlueprintDiagnosticSeverity = "error" | "warning" | "info";

export interface BlueprintDiagnostic {
  code: string;
  severity: BlueprintDiagnosticSeverity;
  message: string;
  blueprintPath: string;
  entityNumbers?: number[];
}

export interface BlueprintVersionInfo {
  encoded: number | null;
  display: string;
  compatibleFormat: boolean;
}

export interface BlueprintSectionReport {
  path: string;
  label: string;
  entityCount: number;
  tileCount: number;
  scheduleCount: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number } | null;
  graph: BlueprintGraph;
  billOfMaterials: BillOfMaterialsEntry[];
  recipes: BlueprintRecipeSummary[];
  productionEstimates: BlueprintProductionEstimate[];
  productionSummary: BlueprintProductionSummary;
  categoryCounts: Record<BlueprintEntityCategory, number>;
  diagnostics: BlueprintDiagnostic[];
}

export interface BlueprintAnalysisReport {
  id: string;
  rootKind: BlueprintRootKind;
  label: string;
  profileId: string;
  version: BlueprintVersionInfo;
  blueprintCount: number;
  bookCount: number;
  plannerCount: number;
  totalEntities: number;
  totalTiles: number;
  totalSchedules: number;
  purpose: string;
  sections: BlueprintSectionReport[];
  billOfMaterials: BillOfMaterialsEntry[];
  diagnostics: BlueprintDiagnostic[];
  roundTrip: {
    semanticallyEquivalent: boolean;
    encodedString: string;
    originalBytes: number;
    encodedBytes: number;
  };
  boundaries: string[];
}
