import type { VisionAnalysis, VisionCalibration, VisionSelection } from "../core/vision.ts";

export interface StoredVisionObservation {
  id: string;
  capturedAt: string;
  source: string;
  sourceIdentity: string;
  sourceWidth: number;
  sourceHeight: number;
  crop: VisionSelection;
  calibration: VisionCalibration;
  signature: number[];
  analysis: VisionAnalysis;
  text: string;
  ocrConfidence: number | null;
}

const META_KEY = "factorio-ai-optimizer.vision-observations.v2";
const LEGACY_KEY = "factorio-ai-optimizer.vision-observations.v1";
const DATABASE_NAME = "factorio-ai-optimizer-evidence";
const STORE_NAME = "vision-crops";
const MAX_OBSERVATIONS = 12;

function validObservation(value: unknown): value is StoredVisionObservation {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<StoredVisionObservation>;
  return typeof item.id === "string"
    && typeof item.capturedAt === "string"
    && typeof item.source === "string"
    && typeof item.sourceIdentity === "string"
    && typeof item.sourceWidth === "number"
    && typeof item.sourceHeight === "number"
    && Array.isArray(item.signature)
    && !!item.analysis
    && !!item.crop
    && !!item.calibration;
}

function readMetadata(): StoredVisionObservation[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(META_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter(validObservation).slice(0, MAX_OBSERVATIONS) : [];
  } catch {
    return [];
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Vision evidence storage could not be opened."));
  });
}

async function transact<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await openDatabase();
  return await new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = operation(transaction.objectStore(STORE_NAME));
    let result: T;
    request.onsuccess = () => { result = request.result; };
    request.onerror = () => reject(request.error ?? new Error("Vision evidence storage failed."));
    transaction.oncomplete = () => { database.close(); resolve(result); };
    transaction.onerror = () => { database.close(); reject(transaction.error ?? new Error("Vision evidence transaction failed.")); };
  });
}

export function listVisionObservations(): StoredVisionObservation[] {
  return readMetadata();
}

export async function loadVisionEvidence(id: string): Promise<Blob | null> {
  const result = await transact<Blob | undefined>("readonly", (store) => store.get(id));
  return result instanceof Blob ? result : null;
}

export async function saveVisionObservation(observation: StoredVisionObservation, evidence: Blob): Promise<StoredVisionObservation[]> {
  await transact<IDBValidKey>("readwrite", (store) => store.put(evidence, observation.id));
  const previous = readMetadata();
  const next = [observation, ...previous.filter((item) => item.id !== observation.id)].slice(0, MAX_OBSERVATIONS);
  localStorage.setItem(META_KEY, JSON.stringify(next));
  localStorage.removeItem(LEGACY_KEY);
  const retained = new Set(next.map((item) => item.id));
  await Promise.all(previous.filter((item) => !retained.has(item.id)).map((item) => transact("readwrite", (store) => store.delete(item.id))));
  return next;
}

export async function updateVisionObservation(observation: StoredVisionObservation): Promise<StoredVisionObservation[]> {
  const next = readMetadata().map((item) => item.id === observation.id ? observation : item);
  localStorage.setItem(META_KEY, JSON.stringify(next));
  return next;
}

export async function clearVisionObservations(): Promise<void> {
  localStorage.removeItem(META_KEY);
  localStorage.removeItem(LEGACY_KEY);
  await transact<undefined>("readwrite", (store) => store.clear());
}
