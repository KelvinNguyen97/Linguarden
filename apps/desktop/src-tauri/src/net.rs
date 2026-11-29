//! Small native helpers: downloading content packs from GitHub (no CORS in the webview for
//! release assets) and saving a backup file to the Downloads folder.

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

fn downloads_dir() -> PathBuf {
    let home = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE")).map(PathBuf::from).unwrap_or_else(std::env::temp_dir);
    let d = home.join("Downloads");
    if d.is_dir() { d } else { home }
}

/// Writes a file into the Downloads folder (name is sanitised) and returns its full path.
#[tauri::command]
pub fn save_to_downloads(name: String, contents: String) -> Result<String, String> {
    let safe: String = name.chars().filter(|c| c.is_ascii_alphanumeric() || "-_.".contains(*c)).collect();
    if safe.is_empty() || safe.starts_with('.') {
        return Err("bad file name".into());
    }
    let path = downloads_dir().join(safe);
    std::fs::write(&path, contents).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn host_parsing() {
        assert_eq!(host_of("https://api.github.com/repos/x"), Some("api.github.com"));
        assert_eq!(host_of("http://api.github.com/"), None);
    }
}
