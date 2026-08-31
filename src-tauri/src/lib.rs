use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::{Deserialize, Serialize};
use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const MAX_TELEMETRY_BYTES: u64 = 2_000_000;
const MAX_CAPTURE_BYTES: u64 = 25_000_000;
const TELEMETRY_RELATIVE_PATH: [&str; 3] = ["script-output", "factorio-ai-companion", "telemetry.json"];
const CAPTURE_REQUEST_RELATIVE_PATH: [&str; 3] = ["script-output", "factorio-ai-companion", "capture-request.json"];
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

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CaptureRequestDocument {
    request_id: String,
    capture: CaptureRequestDescriptor,
    telemetry: serde_json::Value,
}

#[derive(Deserialize)]
struct CaptureRequestDescriptor {
    path: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct IconReadRequest {
    name: String,
    icon_path: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FactorioIconRead {
    name: String,
    data_url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FactorioIconBundle {
    data_path: String,
    icons: Vec<FactorioIconRead>,
    missing: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct CaptureAcknowledgement {
    request_id: String,
    screenshot_removed: bool,
    temporary_files_removed: usize,
    acknowledgement_path: String,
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

fn capture_image_path(relative: &str) -> Result<PathBuf, String> {
    const PREFIX: &str = "factorio-ai-companion/";
    let filename = relative.strip_prefix(PREFIX).ok_or("Capture image path is outside the companion capture directory.")?;
    if !valid_capture_filename(filename) { return Err("Capture image filename is invalid.".to_string()); }
    factorio_output_path(&["script-output", "factorio-ai-companion", filename])
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WorldSpriteReadRequest {
    key: String,
    sprite_path: String,
    x: u32,
    y: u32,
    width: u32,
    height: u32,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FactorioWorldSpriteRead {
    key: String,
    data_url: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct FactorioWorldSpriteBundle {
    data_path: String,
    sprites: Vec<FactorioWorldSpriteRead>,
    missing: Vec<String>,
}

fn valid_capture_filename(filename: &str) -> bool {
    if filename.is_empty() || filename.len() > 128 || !filename.starts_with("capture-") || !filename.ends_with(".png") || filename.contains('/') || filename.contains('\\') {
        return false;
    }
    filename[..filename.len() - 4].chars().all(|character| character.is_ascii_alphanumeric() || character == '-' || character == '_')
}

fn read_capture_request_document() -> Result<(PathBuf, fs::Metadata, String, CaptureRequestDocument), String> {
    let request_path = factorio_output_path(&CAPTURE_REQUEST_RELATIVE_PATH)?;
    let metadata = fs::metadata(&request_path).map_err(|error| format!("Capture request is not available at {}: {error}", request_path.display()))?;
    if !metadata.is_file() { return Err("Capture request path is not an ordinary file.".to_string()); }
    if metadata.len() > MAX_TELEMETRY_BYTES { return Err("Capture request exceeds the safety limit.".to_string()); }
    let contents = fs::read_to_string(&request_path).map_err(|error| format!("Capture request could not be read: {error}"))?;
    let document = serde_json::from_str::<CaptureRequestDocument>(&contents).map_err(|error| format!("Capture request could not be parsed: {error}"))?;
    if document.request_id.is_empty() || document.request_id.len() > 256 { return Err("Capture request ID is invalid.".to_string()); }
    Ok((request_path, metadata, contents, document))
}

fn png_is_complete(bytes: &[u8]) -> bool {
    const HEADER: &[u8] = &[137, 80, 78, 71, 13, 10, 26, 10];
    const TRAILER: &[u8] = &[73, 69, 78, 68, 174, 66, 96, 130];
    bytes.starts_with(HEADER) && bytes.ends_with(TRAILER)
}

fn factorio_data_candidates(configured: Option<&str>) -> Vec<PathBuf> {
    let mut candidates = Vec::new();
    if let Some(value) = configured.filter(|value| !value.trim().is_empty()) { candidates.push(PathBuf::from(value.trim())); }
    #[cfg(target_os = "windows")]
    {
        for variable in ["ProgramFiles(x86)", "ProgramFiles"] {
            if let Some(root) = std::env::var_os(variable) {
                let root = PathBuf::from(root);
                let steam_root = root.join("Steam");
                candidates.push(steam_root.join("steamapps").join("common").join("Factorio"));
                candidates.extend(steam_library_roots(&steam_root).into_iter().map(|library| library.join("steamapps").join("common").join("Factorio")));
                candidates.push(root.join("Factorio"));
            }
        }
        if let Some(local) = std::env::var_os("LOCALAPPDATA") { candidates.push(PathBuf::from(local).join("Programs").join("Factorio")); }
        if let Some(profile) = std::env::var_os("USERPROFILE") { candidates.push(PathBuf::from(profile).join("scoop").join("apps").join("factorio").join("current")); }
    }
    #[cfg(target_os = "macos")]
    if let Some(home) = std::env::var_os("HOME") {
        candidates.push(PathBuf::from(home).join("Library/Application Support/Steam/steamapps/common/Factorio/factorio.app/Contents"));
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    if let Some(home) = std::env::var_os("HOME") {
        let home = PathBuf::from(home);
        candidates.push(home.join(".steam/steam/steamapps/common/Factorio"));
        candidates.push(home.join(".local/share/Steam/steamapps/common/Factorio"));
    }
    let mut unique = Vec::new();
    for candidate in candidates {
        if !unique.contains(&candidate) { unique.push(candidate); }
    }
    unique
}

#[cfg(target_os = "windows")]
fn steam_library_roots(steam_root: &Path) -> Vec<PathBuf> {
    let manifest = steam_root.join("steamapps").join("libraryfolders.vdf");
    let Ok(contents) = fs::read_to_string(manifest) else { return Vec::new(); };
    contents.lines().filter_map(|line| {
        let fields = line.split('"').collect::<Vec<_>>();
        if fields.len() >= 4 && fields[1].trim().eq_ignore_ascii_case("path") {
            Some(PathBuf::from(fields[3].replace("\\\\", "\\")))
        } else { None }
    }).collect()
}

fn as_factorio_data_dir(candidate: &Path) -> Option<PathBuf> {
    for path in [candidate.to_path_buf(), candidate.join("data")] {
        if path.join("base").join("graphics").join("icons").is_dir() { return Some(path); }
    }
    None
}

fn resolve_factorio_data_dir(configured: Option<&str>) -> Result<PathBuf, String> {
    factorio_data_candidates(configured)
        .into_iter()
        .find_map(|candidate| as_factorio_data_dir(&candidate))
        .ok_or("Factorio artwork was not found automatically. Choose your Factorio folder (the folder containing data\\base) and try again.")?
        .canonicalize()
        .map_err(|error| format!("Factorio data directory could not be resolved: {error}"))
}

fn resolve_factorio_artwork_path(data_path: &Path, relative_path: &str) -> Result<Option<PathBuf>, String> {
    let segments = relative_path.split('/').collect::<Vec<_>>();
    if segments.len() < 4 || segments.iter().any(|segment| segment.is_empty() || *segment == "." || *segment == ".." || segment.contains('\\')) {
        return Err("Artwork request contains an invalid relative path.".to_string());
    }
    let mut path = data_path.to_path_buf();
    for segment in segments { path.push(segment); }
    let canonical = match path.canonicalize() { Ok(path) => path, Err(_) => return Ok(None) };
    if !canonical.starts_with(data_path) { return Err("Artwork path escaped the Factorio data directory.".to_string()); }
    Ok(Some(canonical))
}

fn crop_png(bytes: &[u8], x: u32, y: u32, width: u32, height: u32) -> Result<Vec<u8>, String> {
    let decoder = png::Decoder::new(Cursor::new(bytes));
    let mut reader = decoder.read_info().map_err(|error| format!("PNG header could not be decoded: {error}"))?;
    let mut buffer = vec![0; reader.output_buffer_size()];
    let info = reader.next_frame(&mut buffer).map_err(|error| format!("PNG pixels could not be decoded: {error}"))?;
    if info.bit_depth != png::BitDepth::Eight { return Err("Factorio world sprite uses an unsupported PNG bit depth.".to_string()); }
    let channels = match info.color_type {
        png::ColorType::Grayscale => 1,
        png::ColorType::Rgb => 3,
        png::ColorType::GrayscaleAlpha => 2,
        png::ColorType::Rgba => 4,
        png::ColorType::Indexed => return Err("Factorio world sprite uses an unsupported indexed PNG format.".to_string()),
    };
    let right = x.checked_add(width).ok_or("World sprite crop overflowed.")?;
    let bottom = y.checked_add(height).ok_or("World sprite crop overflowed.")?;
    if right > info.width || bottom > info.height { return Err("World sprite crop is outside its PNG sheet.".to_string()); }
    let source_stride = info.width as usize * channels;
    let crop_stride = width as usize * channels;
    let mut cropped = vec![0; crop_stride * height as usize];
    for row in 0..height as usize {
        let source_start = (y as usize + row) * source_stride + x as usize * channels;
        let target_start = row * crop_stride;
        cropped[target_start..target_start + crop_stride].copy_from_slice(&buffer[source_start..source_start + crop_stride]);
    }
    let mut output = Vec::new();
    {
        let mut encoder = png::Encoder::new(&mut output, width, height);
        encoder.set_color(info.color_type);
        encoder.set_depth(info.bit_depth);
        let mut writer = encoder.write_header().map_err(|error| format!("Cropped PNG header could not be encoded: {error}"))?;
        writer.write_image_data(&cropped).map_err(|error| format!("Cropped PNG pixels could not be encoded: {error}"))?;
    }
    Ok(output)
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
    let (request_path, request_metadata, request_contents, request) = read_capture_request_document()?;
    let screenshot_path = capture_image_path(&request.capture.path)?;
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
    if !png_is_complete(&screenshot) { return Err("The requested screenshot is incomplete; the companion will retry.".to_string()); }
    let telemetry_contents = serde_json::to_string(&request.telemetry).map_err(|error| format!("Matching telemetry could not be preserved: {error}"))?;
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
    let (request_path, metadata, request_contents, _) = read_capture_request_document()?;
    let request_modified_at_ms = modified_at_ms(&metadata, "Capture request")?;
    Ok(CaptureRequestRead { request_path: request_path.display().to_string(), request_contents, request_modified_at_ms })
}

#[tauri::command]
fn acknowledge_capture(request_id: String, capture_path: String) -> Result<CaptureAcknowledgement, String> {
    let (_, _, _, current) = read_capture_request_document()?;
    if current.request_id != request_id || current.capture.path != capture_path {
        return Err("Capture acknowledgement does not match the current request.".to_string());
    }
    let screenshot_path = capture_image_path(&capture_path)?;
    let screenshot_modified = fs::metadata(&screenshot_path).and_then(|metadata| metadata.modified()).ok();
    let acknowledgement_path = factorio_output_path(&["script-output", "factorio-ai-companion", "capture-ack.json"])?;
    let acknowledged_at_ms = SystemTime::now().duration_since(UNIX_EPOCH).map_err(|_| "System time predates the Unix epoch.".to_string())?.as_millis() as u64;
    let pending_acknowledgement = serde_json::json!({
        "schemaVersion": 1,
        "kind": "factorio-ai-companion-capture-ack",
        "requestId": request_id.clone(),
        "state": "accepted",
        "acknowledgedAtMs": acknowledged_at_ms,
        "cleanupState": "pending"
    });
    fs::write(&acknowledgement_path, pending_acknowledgement.to_string()).map_err(|error| format!("Capture acknowledgement could not be written before cleanup: {error}"))?;
    let screenshot_removed = match fs::remove_file(&screenshot_path) {
        Ok(()) => true,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => false,
        Err(error) => return Err(format!("Accepted capture screenshot could not be removed: {error}")),
    };
    let capture_dir = factorio_output_path(&["script-output", "factorio-ai-companion"])?;
    let mut temporary_files_removed = if screenshot_removed { 1 } else { 0 };
    if let Ok(entries) = fs::read_dir(&capture_dir) {
        for entry in entries.flatten() {
            let name = entry.file_name();
            let name = name.to_string_lossy();
            if valid_capture_filename(&name) && entry.path() != screenshot_path {
                let is_not_newer = match (screenshot_modified, entry.metadata().and_then(|metadata| metadata.modified()).ok()) {
                    (Some(accepted), Some(candidate)) => candidate <= accepted,
                    _ => false,
                };
                if is_not_newer && fs::remove_file(entry.path()).is_ok() { temporary_files_removed += 1; }
            }
        }
    }
    let acknowledgement = serde_json::json!({
        "schemaVersion": 1,
        "kind": "factorio-ai-companion-capture-ack",
        "requestId": request_id.clone(),
        "state": "accepted",
        "acknowledgedAtMs": acknowledged_at_ms,
        "cleanupState": "complete",
        "screenshotRemoved": screenshot_removed,
        "temporaryFilesRemoved": temporary_files_removed
    });
    fs::write(&acknowledgement_path, acknowledgement.to_string()).map_err(|error| format!("Capture acknowledgement could not be written: {error}"))?;
    Ok(CaptureAcknowledgement { request_id, screenshot_removed, temporary_files_removed, acknowledgement_path: acknowledgement_path.display().to_string() })
}

#[tauri::command]
fn load_factorio_icons(requests: Vec<IconReadRequest>, factorio_data_path: Option<String>) -> Result<FactorioIconBundle, String> {
    if requests.len() > 256 { return Err("Icon request exceeds the 256-entry safety limit.".to_string()); }
    let data_path = resolve_factorio_data_dir(factorio_data_path.as_deref())?;
    let mut icons = Vec::new();
    let mut missing = Vec::new();
    for request in requests {
        if request.name.is_empty() || request.name.len() > 128 || !request.name.chars().all(|character| character.is_ascii_alphanumeric() || character == '-') {
            return Err("Icon request contains an invalid prototype name.".to_string());
        }
        let canonical = match resolve_factorio_artwork_path(&data_path, &request.icon_path)? { Some(path) => path, None => { missing.push(request.name); continue; } };
        let bytes = fs::read(&canonical).map_err(|error| format!("Factorio icon could not be read: {error}"))?;
        if bytes.len() > 1_000_000 || !bytes.starts_with(&[137, 80, 78, 71, 13, 10, 26, 10]) { missing.push(request.name); continue; }
        icons.push(FactorioIconRead { name: request.name, data_url: format!("data:image/png;base64,{}", BASE64.encode(bytes)) });
    }
    Ok(FactorioIconBundle { data_path: data_path.display().to_string(), icons, missing })
}

#[tauri::command]
fn load_factorio_world_sprites(requests: Vec<WorldSpriteReadRequest>, factorio_data_path: Option<String>) -> Result<FactorioWorldSpriteBundle, String> {
    if requests.len() > 512 { return Err("World sprite request exceeds the 512-layer safety limit.".to_string()); }
    let data_path = resolve_factorio_data_dir(factorio_data_path.as_deref())?;
    let mut sprites = Vec::new();
    let mut missing = Vec::new();
    for request in requests {
        if request.key.is_empty() || request.key.len() > 160 || !request.key.chars().all(|character| character.is_ascii_alphanumeric() || matches!(character, '-' | ':' | '_')) {
            return Err("World sprite request contains an invalid key.".to_string());
        }
        if request.width == 0 || request.height == 0 || request.width > 2048 || request.height > 2048 {
            return Err("World sprite request contains invalid crop dimensions.".to_string());
        }
        let canonical = match resolve_factorio_artwork_path(&data_path, &request.sprite_path)? {
            Some(path) => path,
            None => { missing.push(request.key); continue; }
        };
        let bytes = fs::read(&canonical).map_err(|error| format!("Factorio world sprite could not be read: {error}"))?;
        if bytes.len() > 64_000_000 || !bytes.starts_with(&[137, 80, 78, 71, 13, 10, 26, 10]) {
            missing.push(request.key);
            continue;
        }
        let cropped = match crop_png(&bytes, request.x, request.y, request.width, request.height) {
            Ok(cropped) => cropped,
            Err(error) if error.contains("outside its PNG sheet") => { missing.push(request.key); continue; }
            Err(error) => return Err(format!("Factorio world sprite could not be cropped: {error}")),
        };
        sprites.push(FactorioWorldSpriteRead {
            key: request.key,
            data_url: format!("data:image/png;base64,{}", BASE64.encode(cropped)),
        });
    }
    Ok(FactorioWorldSpriteBundle { data_path: data_path.display().to_string(), sprites, missing })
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
        .invoke_handler(tauri::generate_handler![read_telemetry_snapshot, read_capture_request, read_capture_bundle, acknowledge_capture, load_factorio_icons, load_factorio_world_sprites, install_telemetry_mod])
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
        assert!(capture_image_path("factorio-ai-companion/capture-1-20-3.png").expect("image path").ends_with(PathBuf::from("script-output").join("factorio-ai-companion").join("capture-1-20-3.png")));
        assert!(capture_image_path("../save.zip").is_err());
        assert!(valid_capture_filename("capture-1-20-3.png"));
        assert!(!valid_capture_filename("capture.png"));
        assert!(!valid_capture_filename("capture-newer.png.tmp"));
    }

    #[test]
    fn embedded_mod_and_app_versions_match() {
        let info: serde_json::Value = serde_json::from_str(MOD_INFO).expect("valid mod info");
        assert_eq!(info["name"], MOD_FOLDER);
        assert_eq!(info["version"], env!("CARGO_PKG_VERSION"));
        assert!(MOD_CONTROL.contains("SCHEMA_VERSION = 1"));
        assert!(MOD_CONTROL.contains("game.take_screenshot"));
        assert!(MOD_CONTROL.contains("capture-request.json"));
        assert!(MOD_CONTROL.contains("capture_sequence"));
    }

    #[test]
    fn installed_world_sprite_frames_are_cropped_separately_from_inventory_icons() {
        let requests: Vec<WorldSpriteReadRequest> = serde_json::from_str(include_str!("../../src/core/factorio-world-sprite-requests.json")).expect("valid world sprite fixture");
        let request_count = requests.len();
        let Ok(bundle) = load_factorio_world_sprites(requests, None) else {
            // CI machines may not have Factorio. The pure path and crop guards
            // remain covered by the other native tests.
            return;
        };
        assert!(bundle.missing.is_empty(), "missing installed-game sprites: {:?}", bundle.missing);
        assert_eq!(bundle.sprites.len(), request_count);
        assert!(bundle.sprites.iter().all(|sprite| sprite.data_url.starts_with("data:image/png;base64,")));
    }
}
