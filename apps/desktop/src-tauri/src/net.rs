//! Small native helpers: downloading content packs from GitHub (no CORS in the webview for
//! release assets) and saving a backup file to the Downloads folder.

#[cfg(desktop)]
use std::path::PathBuf;
use std::time::Duration;

const ALLOWED_HOSTS: [&str; 4] = ["api.github.com", "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"];

fn host_of(url: &str) -> Option<&str> {
    url.strip_prefix("https://")?.split('/').next()
}

/// GET a URL on GitHub and return the body as text. Other hosts are refused.
#[tauri::command]
pub async fn fetch_url(url: String) -> Result<String, String> {
    match host_of(&url) {
        Some(h) if ALLOWED_HOSTS.contains(&h) => {}
        _ => return Err(format!("host not allowed: {url}")),
    }
    tauri::async_runtime::spawn_blocking(move || {
        ureq::get(&url)
            .set("User-Agent", "Linguarden")
            .set("Accept", "application/octet-stream, application/json")
            .timeout(Duration::from_secs(120))
            .call()
            .map_err(|e| e.to_string())?
            .into_string()
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(desktop)]
fn downloads_dir() -> PathBuf {
    let home = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
    let d = home.join("Downloads");
    if d.is_dir() { d } else { home }
}

fn safe_name(name: &str) -> Result<String, String> {
    let safe: String = name.chars().filter(|c| c.is_ascii_alphanumeric() || "-_.".contains(*c)).collect();
    if safe.is_empty() || safe.starts_with('.') {
        return Err("bad file name".into());
    }
    Ok(safe)
}

/// Writes a file into the Downloads folder (name is sanitised) and returns its full path.
#[cfg(desktop)]
#[tauri::command]
pub fn save_to_downloads(name: String, contents: String) -> Result<String, String> {
    let path = downloads_dir().join(safe_name(&name)?);
    std::fs::write(&path, contents).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

/// Phones: the shared Download folder where the system lets the app write there, otherwise the
/// app's own documents folder.
#[cfg(mobile)]
#[tauri::command]
pub fn save_to_downloads(app: tauri::AppHandle, name: String, contents: String) -> Result<String, String> {
    use tauri::Manager;
    let name = safe_name(&name)?;
    let mut last = String::from("no folder to save in");
    for dir in [app.path().download_dir(), app.path().document_dir(), app.path().app_data_dir()].into_iter().flatten() {
        let _ = std::fs::create_dir_all(&dir);
        let path = dir.join(&name);
        match std::fs::write(&path, &contents) {
            Ok(()) => return Ok(path.display().to_string()),
            Err(e) => last = e.to_string(),
        }
    }
    Err(last)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn host_parsing() {
        assert_eq!(host_of("https://api.github.com/repos/x"), Some("api.github.com"));
        assert_eq!(host_of("http://api.github.com/"), None);
    }
    #[test]
    fn file_names_are_cleaned() {
        assert_eq!(safe_name("backup 2026/12.json").unwrap(), "backup202612.json");
        assert!(safe_name("../x").is_err());
        assert!(safe_name("///").is_err());
    }
}
