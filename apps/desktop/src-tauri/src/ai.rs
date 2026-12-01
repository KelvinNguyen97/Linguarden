//! Sends one completion request to a provider that runs on this computer:
//! Ollama / LM Studio (local HTTP, OpenAI-compatible) or the official Codex / Claude Code CLIs
//! (signed in with the learner's own subscription). Errors are prefixed with a code the UI maps
//! to a message: `not_installed:`, `not_running:`, `auth:`, `limit:`, `failed:`.

use serde::Deserialize;
use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use crate::providers::find_executable;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AiRequest {
    provider: String,
    model: Option<String>,
    base_url: Option<String>,
    system: String,
    prompt: String,
    json: bool,
}

const TIMEOUT: Duration = Duration::from_secs(240);

/// The useful part of a CLI's output for an error message: the lines that mention an error
/// (Codex prints a long header first), or else the end of the output, at most 400 characters.
fn excerpt(text: &str) -> String {
    let errors: Vec<&str> = text
        .lines()
        .filter(|l| {
            let l = l.to_lowercase();
            l.contains("error") || l.contains("fatal") || l.contains("failed")
        })
        .collect();
    let src = if errors.is_empty() { text.trim().to_string() } else { errors.join("\n") };
    let chars: Vec<char> = src.chars().collect();
    chars[chars.len().saturating_sub(400)..].iter().collect()
}

fn classify(text: &str) -> String {
    let l = text.to_lowercase();
    let short = excerpt(text);
    if l.contains("usage limit") || l.contains("rate limit") || l.contains("quota") || l.contains("limit reached") {
        format!("limit:{short}")
    } else if l.contains("not logged in") || l.contains("login") || l.contains("authenticat") || l.contains("sign in") {
        format!("auth:{short}")
    } else {
        format!("failed:{short}")
    }
}

fn http_chat(base: &str, req: &AiRequest, json_mode: bool) -> Result<String, String> {
    let model = req.model.clone().unwrap_or_default();
    let mut body = serde_json::json!({
        "model": model,
        "messages": [
            { "role": "system", "content": req.system },
            { "role": "user", "content": req.prompt }
        ],
        "stream": false
    });
    if json_mode && req.json {
        body["response_format"] = serde_json::json!({ "type": "json_object" });
    }
    let url = format!("{}/v1/chat/completions", base.trim_end_matches('/'));
    let res = ureq::post(&url).timeout(TIMEOUT).send_json(body);
    match res {
        Ok(r) => {
            let v: serde_json::Value = r.into_json().map_err(|e| format!("failed:{e}"))?;
            v["choices"][0]["message"]["content"]
                .as_str()
                .map(String::from)
                .ok_or_else(|| "failed:no content in reply".into())
        }
        Err(ureq::Error::Status(code, r)) => Err(classify(&format!("HTTP {code}: {}", r.into_string().unwrap_or_default()))),
        Err(e) => Err(format!("not_running:{e}")),
    }
}

/// Runs a CLI without a shell, writes `input` to stdin, returns stdout (or a classified error).
fn run_cli(path: &PathBuf, args: &[String], input: &str, cwd: &PathBuf) -> Result<String, String> {
    let mut cmd = Command::new(path);
    cmd.args(args).current_dir(cwd).stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000);
    }
    let mut child = cmd.spawn().map_err(|e| format!("failed:{e}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin.write_all(input.as_bytes()).map_err(|e| format!("failed:{e}"))?;
    }
    let start = Instant::now();
    loop {
        match child.try_wait() {
            Ok(Some(_)) => break,
            Ok(None) if start.elapsed() > TIMEOUT => {
                let _ = child.kill();
                return Err("failed:timed out".into());
            }
            Ok(None) => std::thread::sleep(Duration::from_millis(100)),
            Err(e) => return Err(format!("failed:{e}")),
        }
    }
    let out = child.wait_with_output().map_err(|e| format!("failed:{e}"))?;
    let stdout = String::from_utf8_lossy(&out.stdout).to_string();
    if out.status.success() {
        Ok(stdout)
    } else {
        Err(classify(&format!("{}{}", String::from_utf8_lossy(&out.stderr), stdout)))
    }
}

/// An empty scratch directory, so CLI agents have no project files to read or change.
fn scratch_dir() -> Result<PathBuf, String> {
    let nanos = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    let dir = std::env::temp_dir().join(format!("linguarden-ai-{}-{nanos}", std::process::id()));
    std::fs::create_dir_all(&dir).map_err(|e| format!("failed:{e}"))?;
    Ok(dir)
}

fn claude(req: &AiRequest) -> Result<String, String> {
    let path = find_executable("claude").ok_or("not_installed:claude")?;
    let dir = scratch_dir()?;
    let mut args: Vec<String> = vec!["-p".into(), "--output-format".into(), "json".into(), "--append-system-prompt".into(), req.system.clone()];
    if let Some(m) = &req.model {
        args.push("--model".into());
        args.push(m.clone());
    }
    let out = run_cli(&path, &args, &req.prompt, &dir);
    let _ = std::fs::remove_dir_all(&dir);
    let out = out?;
    let v: serde_json::Value = serde_json::from_str(out.trim()).map_err(|_| classify(&out))?;
    if v["is_error"].as_bool() == Some(true) {
        return Err(classify(v["result"].as_str().unwrap_or("error")));
    }
    v["result"].as_str().map(String::from).ok_or_else(|| "failed:no result".into())
}

fn codex(req: &AiRequest) -> Result<String, String> {
    let path = find_executable("codex").ok_or("not_installed:codex")?;
    let dir = scratch_dir()?;
    let last = dir.join("last-message.txt");
    let mut args: Vec<String> = vec![
        "exec".into(),
        "--skip-git-repo-check".into(),
        "--sandbox".into(),
        "read-only".into(),
        "--output-last-message".into(),
        last.display().to_string(),
    ];
    if let Some(m) = &req.model {
        args.push("-m".into());
        args.push(m.clone());
    }
    args.push("-".into()); // prompt from stdin
    let input = format!("{}\n\n{}", req.system, req.prompt);
    let res = run_cli(&path, &args, &input, &dir).and_then(|_| std::fs::read_to_string(&last).map_err(|e| format!("failed:{e}")));
    let _ = std::fs::remove_dir_all(&dir);
    res
}

pub fn complete(req: AiRequest) -> Result<String, String> {
    match req.provider.as_str() {
        "ollama" => http_chat(req.base_url.as_deref().unwrap_or("http://127.0.0.1:11434"), &req, true),
        "lmstudio" => http_chat(req.base_url.as_deref().unwrap_or("http://127.0.0.1:1234"), &req, false),
        "claude" => claude(&req),
        "codex" => codex(&req),
        other => Err(format!("failed:unknown provider {other}")),
    }
}

#[tauri::command]
pub async fn ai_complete(request: AiRequest) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || complete(request))
        .await
        .map_err(|e| format!("failed:{e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn excerpt_keeps_the_error_line_after_a_long_header() {
        let header = "OpenAI Codex v0.99\n--------\nworkdir: /tmp\nmodel: gpt\n".repeat(30);
        let out = format!("{header}ERROR: stream disconnected before completion\n");
        let e = excerpt(&out);
        assert!(e.contains("stream disconnected"), "{e}");
        assert!(!e.contains("workdir"));
        assert!(classify(&out).starts_with("failed:ERROR"));
    }

    #[test]
    fn classifies_errors() {
        assert!(classify("You've hit your usage limit").starts_with("limit:"));
        assert!(classify("Not logged in. Please run /login").starts_with("auth:"));
        assert!(classify("boom").starts_with("failed:"));
    }

    #[test]
    fn closed_port_reports_not_running() {
        let req = AiRequest { provider: "ollama".into(), model: Some("x".into()), base_url: Some("http://127.0.0.1:9".into()), system: "s".into(), prompt: "p".into(), json: true };
        assert!(complete(req).unwrap_err().starts_with("not_running:"));
    }
}
