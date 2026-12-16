//! Offline voices with sherpa-onnx: downloaded once, then speech is generated on this computer.
//!
//!  - "multi": Supertonic 3 (Supertone, model under OpenRAIL-M), 31 languages, 5 female + 5 male voices.
//!  - "zh":    Kokoro v1.1 int8 (hexgrad, Apache-2.0), Mandarin Chinese, 55 female + 45 male voices.
//!
//! The model archives are the ones sherpa-onnx publishes; their URLs and sha256 are pinned here.

use crate::dict::{HashingReader, ALLOWED_HOSTS};
use bzip2::read::BzDecoder;
use sherpa_onnx::{GenerationConfig, OfflineTts, OfflineTtsConfig, OfflineTtsKokoroModelConfig, OfflineTtsModelConfig, OfflineTtsSupertonicModelConfig};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};

pub struct Pack {
    pub id: &'static str,
    pub url: &'static str,
    pub sha256: &'static str,
    /// Top-level folder inside the archive.
    pub folder: &'static str,
}

const BASE: &str = "https://github.com/k2-fsa/sherpa-onnx/releases/download";

pub const VOICE_PACKS: [Pack; 2] = [
    Pack {
        id: "multi",
        url: "tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2",
        sha256: "82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427",
        folder: "sherpa-onnx-supertonic-3-tts-int8-2026-05-11",
    },
    Pack {
        id: "zh",
        url: "tts-models/kokoro-int8-multi-lang-v1_1.tar.bz2",
        sha256: "259c9c8bc906d6078e4e0570421885dabb68b539c2f970fcbb890a58eeaf3e9c",
        folder: "kokoro-int8-multi-lang-v1_1",
    },
];

/// Languages Supertonic 3 speaks.
pub const SUPERTONIC_LANGS: [&str; 31] = [
    "en", "ko", "ja", "ar", "bg", "cs", "da", "de", "el", "es", "et", "fi", "fr", "hi", "hr", "hu", "id", "it", "lt", "lv", "nl", "pl", "pt", "ro", "ru", "sk", "sl", "sv", "tr", "uk", "vi",
];

pub fn pack_for_lang(lang: &str) -> Option<&'static str> {
    if lang == "zh" {
        Some("zh")
    } else if SUPERTONIC_LANGS.contains(&lang) {
        Some("multi")
    } else {
        None
    }
}

fn pack(id: &str) -> Result<&'static Pack, String> {
    VOICE_PACKS.iter().find(|p| p.id == id).ok_or_else(|| format!("unknown voice pack {id}"))
}

pub fn root(app: &AppHandle, kind: &str) -> Result<PathBuf, String> {
    let d = app.path().app_data_dir().map_err(|e| e.to_string())?.join(kind);
    std::fs::create_dir_all(&d).map_err(|e| e.to_string())?;
    Ok(d)
}

/// Downloads a .tar.bz2 model archive, checks its sha256 and unpacks `folder` to `dest`.
pub fn download_model(url: &str, sha256: &str, folder: &str, dest: &Path, mut progress: impl FnMut(u64, u64)) -> Result<(), String> {
    match url.strip_prefix("https://").and_then(|u| u.split('/').next()) {
        Some(h) if ALLOWED_HOSTS.contains(&h) => {}
        _ => return Err(format!("host not allowed: {url}")),
    }
    let parent = dest.parent().ok_or("bad destination")?;
    let tmp = parent.join(format!(".part-{}", dest.file_name().and_then(|n| n.to_str()).unwrap_or("x")));
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let resp = ureq::get(url).set("User-Agent", "Linguarden").timeout(Duration::from_secs(3600)).call().map_err(|e| e.to_string())?;
    let total: u64 = resp.header("Content-Length").and_then(|v| v.parse().ok()).unwrap_or(0);
    let result = unpack_model(resp.into_reader(), total, sha256, folder, &tmp, dest, &mut progress);
    let _ = std::fs::remove_dir_all(&tmp);
    result
}

/// Unpacks a .tar.bz2 stream into `tmp`, checks its sha256 and moves `folder` to `dest`.
pub fn unpack_model(body: impl std::io::Read, total: u64, sha256: &str, folder: &str, tmp: &Path, dest: &Path, progress: &mut impl FnMut(u64, u64)) -> Result<(), String> {
    let mut last = 0;
    let mut reader = HashingReader::new(body, |done| {
        if done - last >= 512 * 1024 || done == total {
            last = done;
            progress(done, total);
        }
    });
    {
        let mut archive = tar::Archive::new(BzDecoder::new(&mut reader));
        // Archive::unpack refuses entries that would land outside `tmp`
        archive.unpack(tmp).map_err(|e| format!("unpack failed: {e}"))?;
    }
    if reader.finish().map_err(|e| e.to_string())? != sha256 {
        return Err("checksum doesn't match; please download again".to_string());
    }
    let inner = tmp.join(folder);
    if !inner.is_dir() {
        return Err("the download did not contain the expected files".to_string());
    }
    let _ = std::fs::remove_dir_all(dest);
    std::fs::rename(&inner, dest).map_err(|e| e.to_string())
}

static ENGINES: OnceLock<Mutex<HashMap<String, Arc<OfflineTts>>>> = OnceLock::new();

fn threads() -> i32 {
    std::thread::available_parallelism().map(|n| (n.get() / 2).clamp(1, 4) as i32).unwrap_or(2)
}

fn s(p: &Path, f: &str) -> Option<String> {
    Some(p.join(f).to_string_lossy().into_owned())
}

pub fn create_engine(id: &str, dir: &Path) -> Result<OfflineTts, String> {
    let model = match id {
        "multi" => OfflineTtsModelConfig {
            supertonic: OfflineTtsSupertonicModelConfig {
                duration_predictor: s(dir, "duration_predictor.int8.onnx"),
                text_encoder: s(dir, "text_encoder.int8.onnx"),
                vector_estimator: s(dir, "vector_estimator.int8.onnx"),
                vocoder: s(dir, "vocoder.int8.onnx"),
                tts_json: s(dir, "tts.json"),
                unicode_indexer: s(dir, "unicode_indexer.bin"),
                voice_style: s(dir, "voice.bin"),
            },
            num_threads: threads(),
            ..Default::default()
        },
        _ => OfflineTtsModelConfig {
            kokoro: OfflineTtsKokoroModelConfig {
                model: s(dir, "model.int8.onnx"),
                voices: s(dir, "voices.bin"),
                tokens: s(dir, "tokens.txt"),
                dict_dir: s(dir, "dict"),
                lexicon: Some(format!("{},{}", dir.join("lexicon-us-en.txt").display(), dir.join("lexicon-zh.txt").display())),
                ..Default::default()
            },
            num_threads: threads(),
            ..Default::default()
        },
    };
    let rule_fsts = (id == "zh").then(|| ["date-zh.fst", "phone-zh.fst", "number-zh.fst"].map(|f| dir.join(f).display().to_string()).join(","));
    OfflineTts::create(&OfflineTtsConfig { model, rule_fsts, ..Default::default() }).ok_or_else(|| "could not load the voice".to_string())
}

fn engine(app: &AppHandle, id: &str) -> Result<Arc<OfflineTts>, String> {
    let map = ENGINES.get_or_init(|| Mutex::new(HashMap::new()));
    if let Some(e) = map.lock().unwrap_or_else(|e| e.into_inner()).get(id) {
        return Ok(e.clone());
    }
    let dir = root(app, "voices")?.join(id);
    if !dir.is_dir() {
        return Err("voice not installed".into());
    }
    let e = Arc::new(create_engine(id, &dir)?);
    map.lock().unwrap_or_else(|e| e.into_inner()).insert(id.to_string(), e.clone());
    Ok(e)
}

/// Speaker id for a voice: `female` picks from the female voices, `variant` tells speakers apart.
pub fn speaker_id(pack: &str, female: bool, variant: u32) -> i32 {
    match pack {
        // Supertonic voice.bin holds F1–F5 then M1–M5
        "multi" => (if female { 0 } else { 5 }) + (variant % 5) as i32,
        // Kokoro v1.1: 0–2 English, 3–57 Chinese female, 58–102 Chinese male
        _ => {
            let f = [3, 7, 12, 20];
            let m = [58, 62, 70, 80];
            (if female { f } else { m })[(variant % 4) as usize]
        }
    }
}

/// 16-bit PCM mono WAV.
pub fn wav(samples: &[f32], rate: u32) -> Vec<u8> {
    let data_len = (samples.len() * 2) as u32;
    let mut out = Vec::with_capacity(44 + data_len as usize);
    out.extend_from_slice(b"RIFF");
    out.extend_from_slice(&(36 + data_len).to_le_bytes());
    out.extend_from_slice(b"WAVEfmt ");
    out.extend_from_slice(&16u32.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&1u16.to_le_bytes());
    out.extend_from_slice(&rate.to_le_bytes());
    out.extend_from_slice(&(rate * 2).to_le_bytes());
    out.extend_from_slice(&2u16.to_le_bytes());
    out.extend_from_slice(&16u16.to_le_bytes());
    out.extend_from_slice(b"data");
    out.extend_from_slice(&data_len.to_le_bytes());
    for x in samples {
        out.extend_from_slice(&((x.clamp(-1.0, 1.0) * 32767.0) as i16).to_le_bytes());
    }
    out
}

#[derive(serde::Serialize)]
pub struct VoiceStatus {
    id: &'static str,
    installed: bool,
}

#[tauri::command]
pub fn voice_status(app: AppHandle) -> Result<Vec<VoiceStatus>, String> {
    let r = root(&app, "voices")?;
    Ok(VOICE_PACKS.iter().map(|p| VoiceStatus { id: p.id, installed: r.join(p.id).is_dir() }).collect())
}

#[derive(Clone, serde::Serialize)]
struct Progress {
    id: String,
    done: u64,
    total: u64,
}

#[tauri::command]
pub async fn voice_install(app: AppHandle, id: String) -> Result<(), String> {
    let p = pack(&id)?;
    let dest = root(&app, "voices")?.join(p.id);
    tauri::async_runtime::spawn_blocking(move || {
        download_model(&format!("{BASE}/{}", p.url), p.sha256, p.folder, &dest, |done, total| {
            let _ = app.emit("voice-progress", Progress { id: p.id.to_string(), done, total });
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn voice_remove(app: AppHandle, id: String) -> Result<(), String> {
    let p = pack(&id)?;
    if let Some(m) = ENGINES.get() {
        m.lock().unwrap_or_else(|e| e.into_inner()).remove(p.id);
    }
    let d = root(&app, "voices")?.join(p.id);
    if d.exists() {
        std::fs::remove_dir_all(d).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// Speaks `text` in `lang` and returns a WAV file.
#[tauri::command]
pub async fn tts_synth(app: AppHandle, lang: String, text: String, female: bool, variant: u32, speed: f32) -> Result<tauri::ipc::Response, String> {
    let id = pack_for_lang(&lang).ok_or("no offline voice for this language")?;
    if text.chars().count() > 2000 {
        return Err("text too long".into());
    }
    let bytes = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<u8>, String> {
        let tts = engine(&app, id)?;
        let mut extra = HashMap::new();
        if id == "multi" {
            extra.insert("lang".to_string(), serde_json::json!(lang));
        }
        let cfg = GenerationConfig {
            sid: speaker_id(id, female, variant),
            speed: speed.clamp(0.5, 2.0),
            num_steps: 8,
            extra: (!extra.is_empty()).then_some(extra),
            ..Default::default()
        };
        let audio = tts.generate_with_config(&text, &cfg, None::<fn(&[f32], f32) -> bool>).ok_or("could not generate speech")?;
        Ok(wav(audio.samples(), audio.sample_rate() as u32))
    })
    .await
    .map_err(|e| e.to_string())??;
    Ok(tauri::ipc::Response::new(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn languages_and_speakers() {
        assert_eq!(pack_for_lang("ja"), Some("multi"));
        assert_eq!(pack_for_lang("zh"), Some("zh"));
        assert_eq!(pack_for_lang("th"), None);
        assert_eq!(speaker_id("multi", true, 0), 0);
        assert_eq!(speaker_id("multi", false, 1), 6);
        assert!((58..103).contains(&speaker_id("zh", false, 3)));
        assert!((3..58).contains(&speaker_id("zh", true, 2)));
    }

    #[test]
    fn unpacks_a_model_archive() {
        use sha2::Digest;
        let mut tar_bytes = Vec::new();
        {
            let mut b = tar::Builder::new(&mut tar_bytes);
            let data = b"model";
            let mut h = tar::Header::new_gnu();
            h.set_size(data.len() as u64);
            h.set_mode(0o644);
            h.set_cksum();
            b.append_data(&mut h, "voice-x/model.onnx", &data[..]).unwrap();
            b.finish().unwrap();
        }
        let mut bz = bzip2::write::BzEncoder::new(Vec::new(), bzip2::Compression::default());
        std::io::Write::write_all(&mut bz, &tar_bytes).unwrap();
        let bz = bz.finish().unwrap();
        let sha = format!("{:x}", sha2::Sha256::digest(&bz));
        let base = std::env::temp_dir().join(format!("lg-voice-{}", std::process::id()));
        let (tmp, dest) = (base.join(".part"), base.join("multi"));
        std::fs::create_dir_all(&tmp).unwrap();
        let mut seen = 0;
        unpack_model(&bz[..], bz.len() as u64, &sha, "voice-x", &tmp, &dest, &mut |d, _| seen = d).unwrap();
        assert_eq!(std::fs::read(dest.join("model.onnx")).unwrap(), b"model");
        assert_eq!(seen, bz.len() as u64);
        std::fs::create_dir_all(&tmp).unwrap();
        assert!(unpack_model(&bz[..], 0, "bad", "voice-x", &tmp, &base.join("other"), &mut |_, _| {}).is_err());
        let _ = std::fs::remove_dir_all(base);
    }

    #[test]
    fn wav_header() {
        let w = wav(&[0.0, 1.0, -1.0], 16000);
        assert_eq!(&w[0..4], b"RIFF");
        assert_eq!(w.len(), 44 + 6);
        assert_eq!(i16::from_le_bytes([w[46], w[47]]), 32767);
    }

    /// Needs the real model: LINGUARDEN_VOICES=/dir/with/<folder> cargo test -- --ignored
    #[test]
    #[ignore]
    fn speaks_with_the_real_models() {
        let base = PathBuf::from(std::env::var("LINGUARDEN_VOICES").unwrap());
        for p in VOICE_PACKS {
            let tts = create_engine(p.id, &base.join(p.folder)).unwrap();
            let (lang, text) = if p.id == "zh" { ("zh", "你好，我们学习中文。") } else { ("ja", "こんにちは。日本語を勉強しています。") };
            let mut extra = HashMap::new();
            extra.insert("lang".to_string(), serde_json::json!(lang));
            let cfg = GenerationConfig { sid: speaker_id(p.id, true, 0), num_steps: 8, extra: Some(extra), ..Default::default() };
            let a = tts.generate_with_config(text, &cfg, None::<fn(&[f32], f32) -> bool>).unwrap();
            assert!(a.samples().len() as f32 / a.sample_rate() as f32 > 1.0);
        }
    }
}
