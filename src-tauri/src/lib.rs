use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::time::UNIX_EPOCH;

const MAX_TELEMETRY_BYTES: u64 = 2_000_000;
const MAX_CAPTURE_BYTES: u64 = 25_000_000;
const TELEMETRY_RELATIVE_PATH: [&str; 3] = ["script-output", "factorio-ai-companion", "telemetry.json"];
const CAPTURE_REQUEST_RELATIVE_PATH: [&str; 3] = ["script-output", "factorio-ai-companion", "capture-request.json"];
const CAPTURE_IMAGE_RELATIVE_PATH: [&str; 3] = ["script-output", "factorio-ai-companion", "capture.png"];
const MOD_FOLDER: &str = "factorio-ai-companion-telemetry";
const MOD_INFO: &str = include_str!("../../factorio-mod/factorio-ai-companion-telemetry/info.json");
const MOD_CONTROL: &str = include_str!("../../factorio-mod/factorio-ai-companion-telemetry/control.lua");
const MOD_README: &str = include_str!("../../factorio-mod/factorio-ai-companion-telemetry/README.md");

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TelemetryFileRead {
    path: String,
    contents: String,
    modified_at_ms: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ModInstallResult {
    path: String,
    version: String,
    files_written: usize,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CaptureBundleRead {
    request_path: String,
    screenshot_path: String,
    request_contents: String,
    telemetry_contents: String,
    screenshot_base64: String,
    request_modified_at_ms: u64,
    screenshot_modified_at_ms: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CaptureRequestRead {
    request_path: String,
    request_contents: String,
    request_modified_at_ms: u64,
}

fn factorio_user_data_dir() -> Result<PathBuf, String> {
    #[cfg(target_os = "windows")]
    {
        let app_data = std::env::var_os("APPDATA").ok_or("Windows APPDATA is unavailable; the Factorio user-data directory could not be resolved.")?;
        return Ok(PathBuf::from(app_data).join("Factorio"));
    }
    #[cfg(target_os = "macos")]
    {
        let home = std::env::var_os("HOME").ok_or("The home directory is unavailable; the Factorio user-data directory could not be resolved.")?;
        return Ok(PathBuf::from(home).join("Library").join("Application Support").join("factorio"));
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        let home = std::env::var_os("HOME").ok_or("The home directory is unavailable; the Factorio user-data directory could not be resolved.")?;
        Ok(PathBuf::from(home).join(".factorio"))
    }
}

fn telemetry_path() -> Result<PathBuf, String> {
    let mut path = factorio_user_data_dir()?;
    for segment in TELEMETRY_RELATIVE_PATH { path.push(segment); }
    Ok(path)
}

fn factorio_output_path(segments: &[&str]) -> Result<PathBuf, String> {
    let mut path = factorio_user_data_dir()?;
    for segment in segments { path.push(segment); }
    Ok(path)
}

fn modified_at_ms(metadata: &fs::Metadata, label: &str) -> Result<u64, String> {
    Ok(metadata.modified()
        .map_err(|error| format!("{label} modification time is unavailable: {error}"))?
        .duration_since(UNIX_EPOCH)
        .map_err(|_| format!("{label} modification time predates the Unix epoch."))?
        .as_millis() as u64)
}

#[tauri::command]
fn read_telemetry_snapshot() -> Result<TelemetryFileRead, String> {
    let path = telemetry_path()?;
    let metadata = fs::metadata(&path).map_err(|error| format!("Telemetry file is not available at {}: {error}", path.display()))?;
    if !metadata.is_file() { return Err(format!("Telemetry path is not a file: {}", path.display())); }
    if metadata.len() > MAX_TELEMETRY_BYTES { return Err(format!("Telemetry file exceeds the {MAX_TELEMETRY_BYTES} byte safety limit.")); }
    let contents = fs::read_to_string(&path).map_err(|error| format!("Telemetry file could not be read: {error}"))?;
    let modified_at_ms = modified_at_ms(&metadata, "Telemetry")?;
    Ok(TelemetryFileRead { path: path.display().to_string(), contents, modified_at_ms })
}

#[tauri::command]
fn read_capture_bundle() -> Result<CaptureBundleRead, String> {
    let request_path = factorio_output_path(&CAPTURE_REQUEST_RELATIVE_PATH)?;
    let screenshot_path = factorio_output_path(&CAPTURE_IMAGE_RELATIVE_PATH)?;
    let request_metadata = fs::metadata(&request_path).map_err(|error| format!("Capture request is not available at {}: {error}", request_path.display()))?;
    let screenshot_metadata = fs::metadata(&screenshot_path).map_err(|error| format!("Requested screenshot is not available at {}: {error}", screenshot_path.display()))?;
    if !request_metadata.is_file() || !screenshot_metadata.is_file() { return Err("Capture request paths must resolve to ordinary files.".to_string()); }
    if request_metadata.len() > MAX_TELEMETRY_BYTES { return Err("Capture request exceeds the safety limit.".to_string()); }
    if screenshot_metadata.len() > MAX_CAPTURE_BYTES { return Err(format!("Requested screenshot exceeds the {MAX_CAPTURE_BYTES} byte safety limit.")); }
    let request_modified_at_ms = modified_at_ms(&request_metadata, "Capture request")?;
    let screenshot_modified_at_ms = modified_at_ms(&screenshot_metadata, "Screenshot")?;
    if screenshot_modified_at_ms.saturating_add(5_000) < request_modified_at_ms {
        return Err("The requested screenshot is still being written; the companion will retry.".to_string());
    }
    let screenshot = fs::read(&screenshot_path).map_err(|error| format!("Requested screenshot could not be read: {error}"))?;
    if !screenshot.starts_with(&[137, 80, 78, 71, 13, 10, 26, 10]) { return Err("Requested screenshot is not a PNG file.".to_string()); }
    let request_contents = fs::read_to_string(&request_path).map_err(|error| format!("Capture request could not be read: {error}"))?;
    let telemetry_contents = fs::read_to_string(telemetry_path()?).map_err(|error| format!("Matching telemetry could not be read: {error}"))?;
    Ok(CaptureBundleRead {
        request_path: request_path.display().to_string(),
        screenshot_path: screenshot_path.display().to_string(),
        request_contents,
        telemetry_contents,
        screenshot_base64: BASE64.encode(screenshot),
        request_modified_at_ms,
        screenshot_modified_at_ms,
    })
}

#[tauri::command]
fn read_capture_request() -> Result<CaptureRequestRead, String> {
    let request_path = factorio_output_path(&CAPTURE_REQUEST_RELATIVE_PATH)?;
    let metadata = fs::metadata(&request_path).map_err(|error| format!("Capture request is not available at {}: {error}", request_path.display()))?;
    if !metadata.is_file() { return Err("Capture request path is not an ordinary file.".to_string()); }
    if metadata.len() > MAX_TELEMETRY_BYTES { return Err("Capture request exceeds the safety limit.".to_string()); }
    let request_modified_at_ms = modified_at_ms(&metadata, "Capture request")?;
    let request_contents = fs::read_to_string(&request_path).map_err(|error| format!("Capture request could not be read: {error}"))?;
    Ok(CaptureRequestRead { request_path: request_path.display().to_string(), request_contents, request_modified_at_ms })
}

#[tauri::command]
fn install_telemetry_mod() -> Result<ModInstallResult, String> {
    let path = factorio_user_data_dir()?.join("mods").join(MOD_FOLDER);
    fs::create_dir_all(&path).map_err(|error| format!("Telemetry mod directory could not be created: {error}"))?;
    let files = [("info.json", MOD_INFO), ("control.lua", MOD_CONTROL), ("README.md", MOD_README)];
    for (name, contents) in files {
        fs::write(path.join(name), contents).map_err(|error| format!("Telemetry mod file {name} could not be written: {error}"))?;
    }
    Ok(ModInstallResult { path: path.display().to_string(), version: env!("CARGO_PKG_VERSION").to_string(), files_written: files.len() })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .invoke_handler(tauri::generate_handler![read_telemetry_snapshot, read_capture_request, read_capture_bundle, install_telemetry_mod])
        .run(tauri::generate_context!())
        .expect("error while running Factorio AI Optimizer");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn telemetry_path_is_restricted_to_factorio_script_output() {
        let path = telemetry_path().expect("Factorio path");
        assert!(path.ends_with(PathBuf::from("script-output").join("factorio-ai-companion").join("telemetry.json")));
    }

    #[test]
    fn capture_paths_are_restricted_to_factorio_script_output() {
        assert!(factorio_output_path(&CAPTURE_REQUEST_RELATIVE_PATH).expect("request path").ends_with(PathBuf::from("script-output").join("factorio-ai-companion").join("capture-request.json")));
        assert!(factorio_output_path(&CAPTURE_IMAGE_RELATIVE_PATH).expect("image path").ends_with(PathBuf::from("script-output").join("factorio-ai-companion").join("capture.png")));
    }

    #[test]
    fn embedded_mod_and_app_versions_match() {
        let info: serde_json::Value = serde_json::from_str(MOD_INFO).expect("valid mod info");
        assert_eq!(info["name"], MOD_FOLDER);
        assert_eq!(info["version"], env!("CARGO_PKG_VERSION"));
        assert!(MOD_CONTROL.contains("SCHEMA_VERSION = 1"));
        assert!(MOD_CONTROL.contains("game.take_screenshot"));
        assert!(MOD_CONTROL.contains("capture-request.json"));
    }
}
