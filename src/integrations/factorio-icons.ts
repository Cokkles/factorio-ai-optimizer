import { invoke, isTauri } from "@tauri-apps/api/core";
import type { EntityCatalogueEntry } from "../core/entity-catalogue.ts";

export interface FactorioIconBundle {
  dataPath: string;
  icons: Array<{ name: string; dataUrl: string }>;
  missing: string[];
}

export async function loadLocalFactorioIcons(catalogue: readonly EntityCatalogueEntry[], factorioDataPath?: string): Promise<FactorioIconBundle> {
  if (!isTauri()) throw new Error("Local Factorio icons are available in the packaged desktop app. Browser development uses labelled fallback tiles.");
  return await invoke<FactorioIconBundle>("load_factorio_icons", {
    requests: catalogue.map(({ name, iconPath }) => ({ name, iconPath })),
    factorioDataPath: factorioDataPath?.trim() || null
  });
}
