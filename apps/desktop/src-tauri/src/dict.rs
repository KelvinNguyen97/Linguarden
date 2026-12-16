//! Offline dictionary packs: downloaded from the "dictionaries" GitHub release, checked against
//! their sha256, unpacked to <app config>/dict/<lang>.sqlite and then read by the SQL plugin.

use flate2::read::GzDecoder;
use sha2::{Digest, Sha256};
use std::fs::File;
use std::io::{BufWriter, Read, Write};
use std::path::PathBuf;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

pub const ALLOWED_HOSTS: [&str; 3] = ["github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"];

fn valid_lang(lang: &str) -> bool {
    (2..=3).contains(&lang.len()) && lang.chars().all(|c| c.is_ascii_lowercase())
}

fn dict_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_config_dir().map_err(|e| e.to_string())?.join("dict");
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

#[derive(Clone, serde::Serialize)]
struct Progress {
    lang: String,
    done: u64,
    total: u64,
}

/// A reader that hashes (sha256) and counts what passes through it.
pub struct HashingReader<R: Read, F: FnMut(u64)> {
    inner: R,
    hash: Sha256,
    read: u64,
    cb: F,
}

impl<R: Read, F: FnMut(u64)> HashingReader<R, F> {
    pub fn new(inner: R, cb: F) -> Self {
        Self { inner, hash: Sha256::new(), read: 0, cb }
    }
    /// Reads to the end (so the hash covers the whole file) and returns the hex digest.
    pub fn finish(mut self) -> std::io::Result<String> {
        std::io::copy(&mut self, &mut std::io::sink())?;
        Ok(format!("{:x}", self.hash.finalize()))
    }
}

impl<R: Read, F: FnMut(u64)> Read for HashingReader<R, F> {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        let n = self.inner.read(buf)?;
        self.hash.update(&buf[..n]);
        self.read += n as u64;
        (self.cb)(self.read);
        Ok(n)
    }
}

/// Reads `body` to `dest`, gunzipping it and checking the sha256 of the compressed bytes.
pub fn unpack(body: impl Read, dest: &std::path::Path, sha256: &str, on_bytes: impl FnMut(u64)) -> Result<(), String> {
    let mut tee = HashingReader::new(body, on_bytes);
    let tmp = dest.with_extension("part");
    {
        let mut out = BufWriter::new(File::create(&tmp).map_err(|e| e.to_string())?);
        let mut gz = GzDecoder::new(&mut tee);
        std::io::copy(&mut gz, &mut out).map_err(|e| format!("unpack failed: {e}"))?;
        out.flush().map_err(|e| e.to_string())?;
    }
    let got = tee.finish().map_err(|e| e.to_string())?;
    if !sha256.is_empty() && got != sha256 {
        let _ = std::fs::remove_file(&tmp);
        return Err("checksum doesn't match; please download again".into());
    }
    remove_files(dest)?;
    std::fs::rename(&tmp, dest).map_err(|e| e.to_string())
}

/// Downloads and installs a pack. The app must close its connection to the old file first.
#[tauri::command]
pub async fn dict_install(app: AppHandle, url: String, lang: String, sha256: String) -> Result<(), String> {
    if !valid_lang(&lang) {
        return Err("bad language code".into());
    }
    match url.strip_prefix("https://").and_then(|u| u.split('/').next()) {
        Some(h) if ALLOWED_HOSTS.contains(&h) => {}
        _ => return Err(format!("host not allowed: {url}")),
    }
    let dest = dict_dir(&app)?.join(format!("{lang}.sqlite"));
    tauri::async_runtime::spawn_blocking(move || {
        let resp = ureq::get(&url).set("User-Agent", "Linguarden").timeout(Duration::from_secs(1800)).call().map_err(|e| e.to_string())?;
        let total: u64 = resp.header("Content-Length").and_then(|v| v.parse().ok()).unwrap_or(0);
        let mut last = 0;
        unpack(resp.into_reader(), &dest, &sha256, |done| {
            if done - last >= 256 * 1024 || done == total {
                last = done;
                let _ = app.emit("dict-progress", Progress { lang: lang.clone(), done, total });
            }
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Removes a pack file and the journal files SQLite keeps next to it.
fn remove_files(dest: &std::path::Path) -> Result<(), String> {
    for ext in ["sqlite", "sqlite-wal", "sqlite-shm", "sqlite-journal"] {
        let p = dest.with_extension(ext);
        if p.exists() {
            std::fs::remove_file(p).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub fn dict_remove(app: AppHandle, lang: String) -> Result<(), String> {
    if !valid_lang(&lang) {
        return Err("bad language code".into());
    }
    remove_files(&dict_dir(&app)?.join(format!("{lang}.sqlite")))
}

/// Language codes of the packs on disk.
#[tauri::command]
pub fn dict_installed(app: AppHandle) -> Result<Vec<String>, String> {
    let mut out: Vec<String> = std::fs::read_dir(dict_dir(&app)?)
        .map_err(|e| e.to_string())?
        .filter_map(|e| e.ok()?.file_name().to_str()?.strip_suffix(".sqlite").map(String::from))
        .filter(|l| valid_lang(l))
        .collect();
    out.sort();
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::{write::GzEncoder, Compression};

    #[test]
    fn unpacks_and_checks_the_hash() {
        let mut enc = GzEncoder::new(Vec::new(), Compression::default());
        enc.write_all(b"hello dictionary").unwrap();
        let gz = enc.finish().unwrap();
        let sha = format!("{:x}", Sha256::digest(&gz));
        let dir = std::env::temp_dir().join(format!("lg-dict-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let dest = dir.join("xx.sqlite");
        let mut seen = 0;
        unpack(&gz[..], &dest, &sha, |n| seen = n).unwrap();
        assert_eq!(std::fs::read(&dest).unwrap(), b"hello dictionary");
        assert_eq!(seen, gz.len() as u64);
        assert!(unpack(&gz[..], &dir.join("yy.sqlite"), "00", |_| {}).is_err());
        assert!(!dir.join("yy.part").exists());
        assert!(valid_lang("ja") && !valid_lang("../x") && !valid_lang("J"));
    }
}
