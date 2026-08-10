use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use std::time::UNIX_EPOCH;

const MAX_TELEMETRY_BYTES: u64 = 2_000_000;
const TELEMETRY_RELATIVE_PATH: [&str; 3] = ["script-output", "factorio-ai-companion", "telemetry.json"];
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

#[tauri::command]
fn read_telemetry_snapshot() -> Result<TelemetryFileRead, String> {
    let path = telemetry_path()?;
    let metadata = fs::metadata(&path).map_err(|error| format!("Telemetry file is not available at {}: {error}", path.display()))?;
    if !metadata.is_file() { return Err(format!("Telemetry path is not a file: {}", path.display())); }
    if metadata.len() > MAX_TELEMETRY_BYTES { return Err(format!("Telemetry file exceeds the {MAX_TELEMETRY_BYTES} byte safety limit.")); }
    let contents = fs::read_to_string(&path).map_err(|error| format!("Telemetry file could not be read: {error}"))?;
    let modified_at_ms = metadata.modified()
        .map_err(|error| format!("Telemetry modification time is unavailable: {error}"))?
        .duration_since(UNIX_EPOCH)
        .map_err(|_| "Telemetry modification time predates the Unix epoch.".to_string())?
        .as_millis() as u64;
    Ok(TelemetryFileRead { path: path.display().to_string(), contents, modified_at_ms })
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
        .invoke_handler(tauri::generate_handler![read_telemetry_snapshot, install_telemetry_mod])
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
    fn embedded_mod_and_app_versions_match() {
        let info: serde_json::Value = serde_json::from_str(MOD_INFO).expect("valid mod info");
        assert_eq!(info["name"], MOD_FOLDER);
        assert_eq!(info["version"], env!("CARGO_PKG_VERSION"));
        assert!(MOD_CONTROL.contains("SCHEMA_VERSION = 1"));
    }
}
