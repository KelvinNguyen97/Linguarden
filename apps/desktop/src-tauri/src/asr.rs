//! Offline speech recognition with sherpa-onnx, for speaking practice.
//!
//!  - "sensevoice": SenseVoice Small int8 (FunAudioLLM, FunASR model licence): Japanese, Chinese,
//!    Korean, English (and Cantonese). Small and fast, and writes down what was said rather than
//!    what was probably meant, which suits pronunciation feedback.
//!  - "qwen3": Qwen3-ASR 0.6B int8 (Qwen, Apache-2.0): 30 languages, used for the others.
//!
//! Archives are the ones sherpa-onnx publishes; URLs and sha256 are pinned here.

use crate::voice::{download_model, root, Pack};
use sherpa_onnx::{OfflineModelConfig, OfflineQwen3ASRModelConfig, OfflineRecognizer, OfflineRecognizerConfig, OfflineSenseVoiceModelConfig};
use std::path::Path;
use std::sync::{Arc, Mutex};
use tauri::{AppHandle, Emitter};

const BASE: &str = "https://github.com/k2-fsa/sherpa-onnx/releases/download";

pub const ASR_PACKS: [Pack; 2] = [
    Pack {
        id: "sensevoice",
        url: "asr-models/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17.tar.bz2",
        sha256: "7d1efa2138a65b0b488df37f8b89e3d91a60676e416f515b952358d83dfd347e",
        folder: "sherpa-onnx-sense-voice-zh-en-ja-ko-yue-int8-2024-07-17",
    },
    Pack {
        id: "qwen3",
        url: "asr-models/sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25.tar.bz2",
        sha256: "393f8a14e2f5fb96746aaab342997a40641001fbd5bf9592a080a8329178ee96",
        folder: "sherpa-onnx-qwen3-asr-0.6B-int8-2026-03-25",
    },
];

pub const SENSEVOICE_LANGS: [&str; 4] = ["ja", "zh", "ko", "en"];

/// Languages Qwen3-ASR knows, with the name it expects.
pub const QWEN_LANGS: [(&str, &str); 30] = [
    ("zh", "Chinese"), ("en", "English"), ("yue", "Cantonese"), ("ar", "Arabic"), ("de", "German"), ("fr", "French"),
    ("es", "Spanish"), ("pt", "Portuguese"), ("id", "Indonesian"), ("it", "Italian"), ("ko", "Korean"), ("ru", "Russian"),
    ("th", "Thai"), ("vi", "Vietnamese"), ("ja", "Japanese"), ("tr", "Turkish"), ("hi", "Hindi"), ("ms", "Malay"),
    ("nl", "Dutch"), ("sv", "Swedish"), ("da", "Danish"), ("fi", "Finnish"), ("pl", "Polish"), ("cs", "Czech"),
    ("fil", "Filipino"), ("fa", "Persian"), ("el", "Greek"), ("hu", "Hungarian"), ("mk", "Macedonian"), ("ro", "Romanian"),
];

/// Which installed pack listens to `lang`: SenseVoice where it can, else Qwen3-ASR.
pub fn pack_for(lang: &str, installed: &dyn Fn(&str) -> bool) -> Option<&'static str> {
    if SENSEVOICE_LANGS.contains(&lang) && installed("sensevoice") {
        Some("sensevoice")
    } else if QWEN_LANGS.iter().any(|(c, _)| *c == lang) && installed("qwen3") {
        Some("qwen3")
    } else {
        None
    }
}

fn pack(id: &str) -> Result<&'static Pack, String> {
    ASR_PACKS.iter().find(|p| p.id == id).ok_or_else(|| format!("unknown speech pack {id}"))
}

fn s(p: &Path, f: &str) -> Option<String> {
    Some(p.join(f).to_string_lossy().into_owned())
}

fn threads() -> i32 {
    std::thread::available_parallelism().map(|n| (n.get() / 2).clamp(1, 4) as i32).unwrap_or(2)
}

/// SenseVoice is told the language up front, so the key includes it.
pub fn create_recognizer(id: &str, lang: &str, dir: &Path) -> Result<OfflineRecognizer, String> {
    let mut model = OfflineModelConfig { num_threads: threads(), ..Default::default() };
    if id == "sensevoice" {
        model.sense_voice = OfflineSenseVoiceModelConfig { model: s(dir, "model.int8.onnx"), language: Some(lang.to_string()), use_itn: false };
        model.tokens = s(dir, "tokens.txt");
    } else {
        model.qwen3_asr = OfflineQwen3ASRModelConfig {
            conv_frontend: s(dir, "conv_frontend.onnx"),
            encoder: s(dir, "encoder.int8.onnx"),
            decoder: s(dir, "decoder.int8.onnx"),
            tokenizer: s(dir, "tokenizer"),
            ..Default::default()
        };
    }
    OfflineRecognizer::create(&OfflineRecognizerConfig { model_config: model, ..Default::default() }).ok_or_else(|| "could not load speech recognition".to_string())
}

/// Only one recognizer stays loaded (Qwen3-ASR takes about 1 GB of memory).
static LOADED: Mutex<Option<(String, Arc<OfflineRecognizer>)>> = Mutex::new(None);

fn recognizer(app: &AppHandle, id: &str, lang: &str) -> Result<Arc<OfflineRecognizer>, String> {
    let key = if id == "sensevoice" { format!("{id}:{lang}") } else { id.to_string() };
    let mut slot = LOADED.lock().unwrap_or_else(|e| e.into_inner());
    if let Some((k, r)) = slot.as_ref() {
        if *k == key {
            return Ok(r.clone());
        }
    }
    *slot = None; // free the old one first
    let dir = root(app, "asr")?.join(id);
    let r = Arc::new(create_recognizer(id, lang, &dir)?);
    *slot = Some((key, r.clone()));
    Ok(r)
}

/// Transcribes mono samples. Qwen3-ASR gets the language and a token budget that fits the audio,
/// so it can't run on (it may repeat itself on speech in another language).
pub fn transcribe(r: &OfflineRecognizer, id: &str, lang: &str, samples: &[f32], rate: u32) -> String {
    let stream = r.create_stream();
    if id == "qwen3" {
        if let Some((_, name)) = QWEN_LANGS.iter().find(|(c, _)| *c == lang) {
            stream.set_option("language", name);
        }
        let secs = samples.len() as f32 / rate.max(1) as f32;
        stream.set_option("max_new_tokens", &((secs * 12.0) as i32 + 16).clamp(24, 256).to_string());
    }
    stream.accept_waveform(rate as i32, samples);
    r.decode(&stream);
    stream.get_result().map(|x| x.text.trim().to_string()).unwrap_or_default()
}

#[derive(serde::Serialize)]
pub struct AsrStatus {
    id: &'static str,
    installed: bool,
}

#[tauri::command]
pub fn asr_status(app: AppHandle) -> Result<Vec<AsrStatus>, String> {
    let r = root(&app, "asr")?;
    Ok(ASR_PACKS.iter().map(|p| AsrStatus { id: p.id, installed: r.join(p.id).is_dir() }).collect())
}

#[derive(Clone, serde::Serialize)]
struct Progress {
    id: String,
    done: u64,
    total: u64,
}

#[tauri::command]
pub async fn asr_install(app: AppHandle, id: String) -> Result<(), String> {
    let p = pack(&id)?;
    let dest = root(&app, "asr")?.join(p.id);
    tauri::async_runtime::spawn_blocking(move || {
        download_model(&format!("{BASE}/{}", p.url), p.sha256, p.folder, &dest, |done, total| {
            let _ = app.emit("asr-progress", Progress { id: p.id.to_string(), done, total });
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn asr_remove(app: AppHandle, id: String) -> Result<(), String> {
    let p = pack(&id)?;
    *LOADED.lock().unwrap_or_else(|e| e.into_inner()) = None;
    let d = root(&app, "asr")?.join(p.id);
    if d.exists() {
        std::fs::remove_dir_all(d).map_err(|e| e.to_string())?;
    }
    Ok(())
}

/// What was said in the last recording (see rec.rs), in `lang`.
#[tauri::command]
pub async fn asr_transcribe(app: AppHandle, lang: String) -> Result<String, String> {
    let rec = crate::rec::last().ok_or("nothing recorded yet")?;
    tauri::async_runtime::spawn_blocking(move || {
        let base = root(&app, "asr")?;
        let id = pack_for(&lang, &|id| base.join(id).is_dir()).ok_or("no speech recognition installed for this language")?;
        let r = recognizer(&app, id, &lang)?;
        Ok(transcribe(&r, id, &lang, &rec.samples, rec.rate))
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks_a_pack_per_language() {
        let both = |_: &str| true;
        let only_qwen = |id: &str| id == "qwen3";
        assert_eq!(pack_for("ja", &both), Some("sensevoice"));
        assert_eq!(pack_for("ja", &only_qwen), Some("qwen3"));
        assert_eq!(pack_for("th", &both), Some("qwen3"));
        assert_eq!(pack_for("es", &|id: &str| id == "sensevoice"), None);
        assert_eq!(pack_for("xx", &both), None);
    }

    /// Speaks with the real voices and listens with the real recognizers:
    /// LINGUARDEN_VOICES=/dir/with/voice/folders LINGUARDEN_ASR=/dir/with/asr/folders cargo test -- --ignored
    #[test]
    #[ignore]
    fn hears_what_the_voices_say() {
        use sherpa_onnx::GenerationConfig;
        use std::collections::HashMap;
        let voices = std::path::PathBuf::from(std::env::var("LINGUARDEN_VOICES").unwrap());
        let asr = std::path::PathBuf::from(std::env::var("LINGUARDEN_ASR").unwrap());
        let tts = crate::voice::create_engine("multi", &voices.join(crate::voice::VOICE_PACKS[0].folder)).unwrap();
        for (pack, lang, text) in [("sensevoice", "ja", "毎朝コーヒーを飲みます。"), ("qwen3", "es", "Mañana voy a la playa con mis amigos."), ("sensevoice", "ko", "저는 매일 아침 커피를 마셔요."), ("qwen3", "de", "Ich lerne jeden Tag Deutsch.")] {
            let mut extra = HashMap::new();
            extra.insert("lang".to_string(), serde_json::json!(lang));
            let a = tts.generate_with_config(text, &GenerationConfig { sid: 6, num_steps: 8, extra: Some(extra), ..Default::default() }, None::<fn(&[f32], f32) -> bool>).unwrap();
            let folder = ASR_PACKS.iter().find(|p| p.id == pack).unwrap().folder;
            let r = create_recognizer(pack, lang, &asr.join(folder)).unwrap();
            let heard = transcribe(&r, pack, lang, a.samples(), a.sample_rate() as u32);
            let clean = |s: &str| s.chars().filter(|c| c.is_alphanumeric()).collect::<String>().to_lowercase();
            assert_eq!(clean(&heard), clean(text), "{pack} {lang}");
        }
    }
}
