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

export interface NativeCaptureBundle {
  requestPath: string;
  screenshotPath: string;
  requestContents: string;
  telemetryContents: string;
  screenshotBase64: string;
  requestModifiedAtMs: number;
  screenshotModifiedAtMs: number;
}

export interface NativeCaptureRequestFile {
  requestPath: string;
  requestContents: string;
  requestModifiedAtMs: number;
}

export interface NativeCaptureAcknowledgement {
  requestId: string;
  screenshotRemoved: boolean;
  temporaryFilesRemoved: number;
  acknowledgementPath: string;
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

export async function readNativeCaptureBundle(): Promise<NativeCaptureBundle> {
  if (!isTauri()) throw new Error("In-game capture requests are available in the packaged desktop app.");
  return await invoke<NativeCaptureBundle>("read_capture_bundle");
}

export async function readNativeCaptureRequest(): Promise<NativeCaptureRequestFile> {
  if (!isTauri()) throw new Error("In-game capture requests are available in the packaged desktop app.");
  return await invoke<NativeCaptureRequestFile>("read_capture_request");
}

export async function acknowledgeNativeCapture(requestId: string, capturePath: string): Promise<NativeCaptureAcknowledgement> {
  if (!isTauri()) throw new Error("Capture acknowledgement is available in the packaged desktop app.");
  return await invoke<NativeCaptureAcknowledgement>("acknowledge_capture", { requestId, capturePath });
}
