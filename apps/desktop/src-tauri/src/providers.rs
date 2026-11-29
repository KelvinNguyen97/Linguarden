//! Detects AI providers on this computer: the Codex and Claude Code CLIs, and
//! local model servers (Ollama, LM Studio). Read-only: nothing is installed,
//! started or signed in here.

use serde::Serialize;
use std::env;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct CliStatus {
    installed: bool,
    path: Option<String>,
    version: Option<String>,
    /// None when sign-in state can't be known without a test request.
    signed_in: Option<bool>,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct LocalServerStatus {
    running: bool,
    address: String,
    models: Vec<String>,
}

#[derive(Serialize, Clone, Debug)]
pub struct ProviderDetection {
    codex: CliStatus,
    claude: CliStatus,
    ollama: LocalServerStatus,
    lmstudio: LocalServerStatus,
}

/// Desktop apps launched from Finder/Explorer don't inherit the shell PATH,
/// so also look in the usual install locations.
fn search_dirs() -> Vec<PathBuf> {
    let mut dirs: Vec<PathBuf> = env::var_os("PATH")
        .map(|p| env::split_paths(&p).collect())
        .unwrap_or_default();
    if let Some(home) = env::var_os("HOME").or_else(|| env::var_os("USERPROFILE")) {
        let home = PathBuf::from(home);
        for rel in [".local/bin", ".npm-global/bin", ".claude/local", ".bun/bin", ".volta/bin"] {
            dirs.push(home.join(rel));
        }
    }
    for d in ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"] {
        dirs.push(PathBuf::from(d));
    }
    if let Some(appdata) = env::var_os("APPDATA") {
        dirs.push(PathBuf::from(appdata).join("npm"));
    }
    if let Some(local) = env::var_os("LOCALAPPDATA") {
        dirs.push(PathBuf::from(local).join("Programs").join("claude"));
    }
    dirs
}

pub fn find_executable(name: &str) -> Option<PathBuf> {
    let names: Vec<String> = if cfg!(windows) {
        vec![format!("{name}.exe"), format!("{name}.cmd"), format!("{name}.bat")]
    } else {
        vec![name.to_string()]
    };
    search_dirs()
        .into_iter()
        .flat_map(|d| names.iter().map(move |n| d.join(n)))
        .find(|p| p.is_file())
}

/// Runs a command without a shell and returns (success, stdout+stderr), or None on timeout/error.
fn run(path: &Path, args: &[&str], timeout: Duration) -> Option<(bool, String)> {
    let mut cmd = Command::new(path);
    cmd.args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let mut child = cmd.spawn().ok()?;
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if start.elapsed() > timeout => {
                let _ = child.kill();
                let _ = child.wait();
                return None;
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(50)),
            Err(_) => return None,
        }
    }
    let out = child.wait_with_output().ok()?;
    let text = format!(
        "{}{}",
        String::from_utf8_lossy(&out.stdout),
        String::from_utf8_lossy(&out.stderr)
    );
    Some((out.status.success(), text.trim().to_string()))
}

fn first_line(s: &str) -> Option<String> {
    s.lines().map(str::trim).find(|l| !l.is_empty()).map(|l| l.chars().take(80).collect())
}

fn detect_cli(name: &str, status_args: Option<&[&str]>) -> CliStatus {
    let Some(path) = find_executable(name) else {
        return CliStatus { installed: false, path: None, version: None, signed_in: None };
    };
    let version = run(&path, &["--version"], Duration::from_secs(5))
        .filter(|(ok, _)| *ok)
        .and_then(|(_, out)| first_line(&out));
    // Sign-in check is best effort: only used for CLIs with a status command,
    // and only "logged in"/"not logged in" wording is trusted.
    let signed_in = status_args.and_then(|args| {
        run(&path, args, Duration::from_secs(5)).and_then(|(ok, out)| {
            let lower = out.to_lowercase();
            if lower.contains("not logged in") || lower.contains("not signed in") {
                Some(false)
            } else if ok && lower.contains("logged in") {
                Some(true)
            } else {
                None
            }
        })
    });
    CliStatus { installed: true, path: Some(path.display().to_string()), version, signed_in }
}

fn get_json(url: &str) -> Option<serde_json::Value> {
    ureq::get(url)
        .timeout(Duration::from_millis(1500))
        .call()
        .ok()?
        .into_json()
        .ok()
}

fn detect_ollama() -> LocalServerStatus {
    let address = "http://127.0.0.1:11434".to_string();
    match get_json(&format!("{address}/api/tags")) {
        Some(v) => LocalServerStatus {
            running: true,
            models: v["models"]
                .as_array()
                .map(|a| a.iter().filter_map(|m| m["name"].as_str().map(String::from)).collect())
                .unwrap_or_default(),
            address,
        },
        None => LocalServerStatus { running: false, address, models: vec![] },
    }
}

fn detect_lmstudio() -> LocalServerStatus {
    let address = "http://127.0.0.1:1234".to_string();
    match get_json(&format!("{address}/v1/models")) {
        Some(v) => LocalServerStatus {
            running: true,
            models: v["data"]
                .as_array()
                .map(|a| a.iter().filter_map(|m| m["id"].as_str().map(String::from)).collect())
                .unwrap_or_default(),
            address,
        },
        None => LocalServerStatus { running: false, address, models: vec![] },
    }
}

pub fn detect_all() -> ProviderDetection {
    let codex = std::thread::spawn(|| detect_cli("codex", Some(&["login", "status"])));
    let claude = std::thread::spawn(|| detect_cli("claude", None));
    let ollama = std::thread::spawn(detect_ollama);
    let lmstudio = detect_lmstudio();
    ProviderDetection {
        codex: codex.join().unwrap_or_else(|_| CliStatus { installed: false, path: None, version: None, signed_in: None }),
        claude: claude.join().unwrap_or_else(|_| CliStatus { installed: false, path: None, version: None, signed_in: None }),
        ollama: ollama.join().unwrap_or_else(|_| LocalServerStatus { running: false, address: String::new(), models: vec![] }),
        lmstudio,
    }
}

#[tauri::command]
pub async fn detect_providers() -> Result<ProviderDetection, String> {
    tauri::async_runtime::spawn_blocking(detect_all)
        .await
        .map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_cli_is_not_installed() {
        let s = detect_cli("linguarden-definitely-missing-cli", None);
        assert!(!s.installed);
        assert!(s.path.is_none());
    }

    #[test]
    fn closed_port_is_not_running() {
        assert!(get_json("http://127.0.0.1:9/").is_none());
    }

    #[test]
    fn first_line_trims_and_limits() {
        assert_eq!(first_line("\n  codex-cli 1.2.3 \nmore"), Some("codex-cli 1.2.3".into()));
    }
}
