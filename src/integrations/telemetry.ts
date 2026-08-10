import { invoke, isTauri } from "@tauri-apps/api/core";

export interface NativeTelemetryFile {
  path: string;
  contents: string;
  modifiedAtMs: number;
}

export interface TelemetryModInstall {
  path: string;
  version: string;
  filesWritten: number;
}

export function nativeTelemetryAvailable(): boolean {
  return isTauri();
}

export async function readNativeTelemetry(): Promise<NativeTelemetryFile> {
  if (!isTauri()) throw new Error("Automatic telemetry is available in the packaged desktop app. Use file import during browser development.");
  return await invoke<NativeTelemetryFile>("read_telemetry_snapshot");
}

export async function installNativeTelemetryMod(): Promise<TelemetryModInstall> {
  if (!isTauri()) throw new Error("The telemetry mod installer is available in the packaged desktop app.");
  return await invoke<TelemetryModInstall>("install_telemetry_mod");
}
