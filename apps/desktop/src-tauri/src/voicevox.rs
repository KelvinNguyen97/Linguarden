//! Japanese character voices with VOICEVOX (https://voicevox.hiroshiba.jp/), next to the
//! sherpa-onnx voices in voice.rs. See docs/TTS.md.
//!
//!  - The engine is VOICEVOX CORE 0.17.1 (MIT) and the VOICEVOX ONNX Runtime 1.23.2, used through
//!    their C API and loaded at run time with libloading. Desktop downloads both on first use;
//!    Android carries them in the APK (scripts/android-voicevox.mjs), because Android apps may not
//!    download native code. Both need the Open JTalk dictionary (modified BSD), downloaded too.
//!  - Each voice model (.vvm, about 60 MB) holds one to five characters. Only the characters in
//!    `CHARACTERS` are offered: their terms allow use in an app with a credit line, which the app
//!    shows in Settings → Offline voices. The VOICEVOX voice-model terms and the ONNX Runtime terms
//!    allow putting them in an app and redistributing them, with a "VOICEVOX" credit.
//!
//! Every download is pinned by URL and sha256.

use crate::dict::{HashingReader, ALLOWED_HOSTS};
use std::collections::VecDeque;
use std::ffi::{c_char, c_void, CStr, CString};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

pub struct Style {
    pub id: u32,
    pub name: &'static str,
}

/// A voice that may be used in the app. `gender` is 'f', 'm' or 'n' (not cast by gender).
pub struct Character {
    pub id: &'static str,
    pub name: &'static str,
    pub latin: &'static str,
    pub credit: &'static str,
    pub gender: char,
    pub file: &'static str,
    pub styles: &'static [Style],
    /// The character's own terms only cover a free app (or ask for contact before charging).
    pub free_app_only: bool,
}

const fn s(id: u32, name: &'static str) -> Style {
    Style { id, name }
}

macro_rules! ch {
    ($id:literal, $name:literal, $latin:literal, $credit:literal, $g:literal, $file:literal, [$($sid:literal $sname:literal),+] $(, $free:literal)?) => {
        Character { id: $id, name: $name, latin: $latin, credit: $credit, gender: $g, file: $file, styles: &[$(s($sid, $sname)),+], free_app_only: false $(|| $free)? }
    };
}

/// Style names are VOICEVOX's own; the app shows an English gloss next to them.
pub const CHARACTERS: &[Character] = &[
    ch!("zundamon", "ずんだもん", "Zundamon", "VOICEVOX:ずんだもん", 'f', "0", [3 "ノーマル", 1 "あまあま", 7 "ツンツン"]),
    ch!("metan", "四国めたん", "Shikoku Metan", "VOICEVOX:四国めたん", 'f', "0", [2 "ノーマル", 0 "あまあま", 6 "ツンツン"]),
    ch!("tsumugi", "春日部つむぎ", "Kasukabe Tsumugi", "VOICEVOX:春日部つむぎ", 'f', "0", [8 "ノーマル"]),
    ch!("himari", "冥鳴ひまり", "Meimei Himari", "VOICEVOX:冥鳴ひまり", 'f', "1", [14 "ノーマル"]),
    ch!("sora", "九州そら", "Kyushu Sora", "VOICEVOX:九州そら", 'f', "2", [16 "ノーマル", 15 "あまあま", 18 "ツンツン"]),
    ch!("ritsu", "波音リツ", "Namine Ritsu", "VOICEVOX:波音リツ", 'f', "3", [9 "ノーマル", 65 "クイーン"]),
    ch!("usagi", "中国うさぎ", "Chugoku Usagi", "VOICEVOX:中国うさぎ", 'n', "3", [61 "ノーマル", 62 "おどろき", 63 "こわがり", 64 "へろへろ"]),
    ch!("chibijii", "ちび式じい", "Chibishiki Jii", "VOICEVOX:ちび式じい", 'm', "10", [42 "ノーマル"]),
    ch!("miko", "櫻歌ミコ", "Ouka Miko", "VOICEVOX:櫻歌ミコ", 'f', "11", [43 "ノーマル", 44 "第二形態", 45 "ロリ"]),
    ch!("nurserobo", "ナースロボ＿タイプＴ", "Nurse Robo Type T", "VOICEVOX:ナースロボ＿タイプＴ", 'f', "11", [47 "ノーマル", 48 "楽々", 49 "恐怖", 50 "内緒話"]),
    ch!("nana", "春歌ナナ", "Haruka Nana", "VOICEVOX:春歌ナナ", 'f', "13", [54 "ノーマル"]),
    ch!("al", "猫使アル", "Nekotsuka Al", "VOICEVOX:猫使アル", 'n', "13", [55 "ノーマル", 56 "おちつき", 57 "うきうき"]),
    ch!("bii", "猫使ビィ", "Nekotsuka Bii", "VOICEVOX:猫使ビィ", 'n', "13", [58 "ノーマル", 59 "おちつき", 60 "人見知り"]),
    ch!("iltan", "あいえるたん", "ILtan", "VOICEVOX:あいえるたん", 'f', "14", [68 "ノーマル"]),
    ch!("hanamaru", "満別花丸", "Manbetsu Hanamaru", "VOICEVOX:満別花丸", 'f', "14", [69 "ノーマル", 70 "元気", 72 "ぶりっ子", 73 "ボーイ"]),
    ch!("sayo", "小夜/SAYO", "Sayo", "VOICEVOX:小夜/SAYO", 'f', "15", [46 "ノーマル"]),
    ch!("tsurugi", "中部つるぎ", "Chubu Tsurugi", "VOICEVOX:中部つるぎ", 'f', "18", [94 "ノーマル", 95 "怒り", 96 "ヒソヒソ", 97 "おどおど"]),
    ch!("rito", "離途", "Rito", "VOICEVOX 離途", 'm', "19", [99 "ノーマル", 101 "シリアス"]),
    ch!("zunko", "東北ずん子", "Tohoku Zunko", "VOICEVOX:東北ずん子", 'f', "21", [107 "ノーマル"]),
    ch!("kiritan", "東北きりたん", "Tohoku Kiritan", "VOICEVOX:東北きりたん", 'f', "21", [108 "ノーマル"]),
    ch!("itako", "東北イタコ", "Tohoku Itako", "VOICEVOX:東北イタコ", 'f', "21", [109 "ノーマル"]),
    ch!("ankomon", "あんこもん", "Ankomon", "VOICEVOX:あんこもん", 'n', "22", [113 "ノーマル", 114 "つよつよ", 115 "よわよわ", 116 "けだるげ"]),
    ch!("tobari", "夜語トバリ", "Yogatari Tobari", "VOICEVOX:夜語トバリ", 'm', "24", [118 "ノーマル", 119 "明るい", 120 "哀しみ", 121 "呆れ"], true),
    ch!("mitama", "暁記ミタマ", "Akatsuki Mitama", "VOICEVOX:暁記ミタマ", 'n', "24", [122 "ノーマル", 123 "怒り", 124 "哀しみ", 125 "ささやき"], true),
    ch!("yuka", "里石ユカ", "Satoishi Yuka", "VOICEVOX:里石ユカ（つぼみ）", 'f', "24", [126 "つぼみ"], true),
    ch!("kobako", "ブイブイ・コバコ", "Buibui Kobako", "VOICEVOX:ブイブイ・コバコ", 'n', "25", [127 "ノーマル"], true),
    ch!("nemo-f", "VOICEVOX Nemo 女声", "VOICEVOX Nemo (women)", "VOICEVOX Nemo", 'f', "n0", [10005 "女声1", 10007 "女声2", 10003 "女声4", 10008 "女声5", 10006 "女声6", 10004 "女声3"]),
    ch!("nemo-m", "VOICEVOX Nemo 男声", "VOICEVOX Nemo (men)", "VOICEVOX Nemo", 'm', "n0", [10001 "男声1", 10000 "男声2", 10002 "男声3"]),
];

/// Voice model files of voicevox_vvm 0.17.1: name, size in bytes, sha256.
pub const VVM_FILES: &[(&str, u64, &str)] = &[
    ("0", 59_308_488, "ecd35374d4182cd883cba5040376f7f888cc6ba248b1c2f4cea07cdb34bb1318"),
    ("1", 60_571_189, "e16ffb6fc3e13e1be4ebc3831cc39df019cbac96b28bbed7653a4bb51c4d7d5d"),
    ("2", 59_308_683, "2eb9a67e3bce09a7f209eb21a56926fa94476352b6ce874c9acd8f465871a4f4"),
    ("3", 63_346_737, "54aeea4aa51c56e87acc1d406fafc2bd980414c36ebceae0830340b83791d3d7"),
    ("10", 58_327_087, "dea2104b05391fdc37d8c27b4104569d5bff3a52bcb9e4077bb2b1f951c7524a"),
    ("11", 61_687_324, "3fb0c0f12ec37fda568020509d6e63a0a6b5d6edf3c2330508c6bf4e3eeb8b82"),
    ("13", 61_686_018, "df381d94df92992c4170017d2f1ca386f7a5c3cb559e1bd0578f899910529e29"),
    ("14", 66_281_498, "63cbabeb29ee9a4837a2462c77fc5cecd380abb5bdbcda4c40b3c34f8f2f9d38"),
    ("15", 67_265_793, "c29b0c0f8e332fcedc2a5de4b4426feb75fc9f587c314da99af8dbc964287221"),
    ("18", 62_519_486, "33e5177ebbe1ec5829769c1017f1294641dbf22c43cd2af4896ae0738a14ed13"),
    ("19", 60_021_787, "b9e1c5ddd5b418a6f1d6377d7d00df32c682b580ac9d326675ba4e0b7bb4fc3d"),
    ("21", 63_195_138, "f6b937e953409a65f3d7609335a4dfd19fdd9458be27d988bdd8296034adfaf6"),
    ("22", 63_409_684, "1c580f93caaa89f517d2431ee82519eab39c389d1bfb8791035f5c5af71eb17d"),
    ("24", 60_024_319, "3e62f5ce0ac345ed74c0e3bc9051cd99baaed37389e33f64195c9e0e49f34594"),
    ("25", 60_022_590, "735e9d62928d3528a31d194d495b860ac2ec20aa978630311b29dc6be0d2de6a"),
    ("n0", 75_175_864, "f9793559a0ecad1622c15e68674860d7d00ce2736cf02b3f46b083e989c74ec7"),
];

const VVM_BASE: &str = "https://github.com/VOICEVOX/voicevox_vvm/releases/download/0.17.1";

/// A file the engine needs: where it comes from and how to check it.
pub struct Asset {
    pub url: &'static str,
    pub size: u64,
    pub sha256: &'static str,
}

const DICT: Asset = Asset {
    url: "https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz",
    size: 23_646_843,
    sha256: "fe6ba0e43542cef98339abdffd903e062008ea170b04e7e2a35da805902f382a",
};
const DICT_FOLDER: &str = "open_jtalk_dic_utf_8-1.11";

macro_rules! core_zip {
    ($p:literal, $size:literal, $sha:literal) => {
        Asset { url: concat!("https://github.com/VOICEVOX/voicevox_core/releases/download/0.17.1/voicevox_core-", $p, "-0.17.1.zip"), size: $size, sha256: $sha }
    };
}
macro_rules! ort_tgz {
    ($p:literal, $size:literal, $sha:literal) => {
        Asset {
            url: concat!("https://github.com/VOICEVOX/onnxruntime-builder/releases/download/voicevox_onnxruntime-1.23.2/voicevox_onnxruntime-", $p, "-1.23.2.tgz"),
            size: $size,
            sha256: $sha,
        }
    };
}

/// The engine's two libraries for this computer (desktop only; Android has them in the APK).
#[allow(unreachable_code)]
pub fn runtime_assets() -> Option<(Asset, Asset)> {
    #[cfg(all(target_os = "windows", target_arch = "x86_64"))]
    return Some((
        core_zip!("windows-x64", 1_462_186, "7e6a4f6d39c0a083e694a9191289df3b09725abfa676027228a72c01a2ae565b"),
        ort_tgz!("win-x64", 5_414_881, "1bf9635d1c0ffd4e7345e0f628cecbabde65782c73c5051d52a52e7edf7ce11c"),
    ));
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    return Some((
        core_zip!("osx-arm64", 1_188_914, "b3959b18d64f0039e402b4f70f14291a182910bd739eeb6130d1a0324742644d"),
        ort_tgz!("osx-arm64", 5_697_683, "010bdb42fefb4ca73429c0d8d3df2cb20a3b6ca0affebac3c05dc450b9fe338d"),
    ));
    #[cfg(all(target_os = "macos", target_arch = "x86_64"))]
    return Some((
        core_zip!("osx-x64", 1_261_129, "8bbf3c7ff790a787b8cf6db1f654ec39155b1401831ff46051448a8a670e89ce"),
        ort_tgz!("osx-x86_64", 6_616_066, "48d86ebd4a588e179c3e7e91741c76b5cf7606b30fd250eee2cf62857e8fca0e"),
    ));
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    return Some((
        core_zip!("linux-x64", 1_457_717, "844b49ce48040ecd85c8b2baaf75f77855277a0f92f6e87ea7ec45c820943323"),
        ort_tgz!("linux-x64", 8_214_849, "0860cfbd5a80201b1bf95cae13ca2db8dc01f32f5674cc8193146047a9212fdb"),
    ));
    #[cfg(all(target_os = "linux", target_arch = "aarch64"))]
    return Some((
        core_zip!("linux-arm64", 1_413_960, "3a5e9876df26fdece0ddb8de9be09f438b4c884dfd0b58d248b27c91e0e6c807"),
        ort_tgz!("linux-arm64", 7_313_378, "02cf370ce89c80b3ca7e0d7ab01f2bda89f9325975957e744e0cb684dd364901"),
    ));
    None
}

#[cfg(target_os = "windows")]
const LIBS: (&str, &str) = ("voicevox_core.dll", "voicevox_onnxruntime.dll");
#[cfg(any(target_os = "macos", target_os = "ios"))]
const LIBS: (&str, &str) = ("libvoicevox_core.dylib", "libvoicevox_onnxruntime.dylib");
#[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "ios")))]
const LIBS: (&str, &str) = ("libvoicevox_core.so", "libvoicevox_onnxruntime.so");

/// Where the engine's libraries are: a folder on desktop, the APK (load by name) on Android.
fn lib_paths(engine_dir: &Path) -> (PathBuf, PathBuf) {
    if cfg!(target_os = "android") {
        (PathBuf::from(LIBS.0), PathBuf::from(LIBS.1))
    } else {
        (engine_dir.join(LIBS.0), engine_dir.join(LIBS.1))
    }
}

/// The character (and so the model file) that a style id belongs to; only offered styles.
pub fn style_owner(style: u32) -> Option<&'static Character> {
    CHARACTERS.iter().find(|c| c.styles.iter().any(|s| s.id == style))
}

pub fn vvm(name: &str) -> Option<&'static (&'static str, u64, &'static str)> {
    VVM_FILES.iter().find(|f| f.0 == name)
}

fn check_host(url: &str) -> Result<(), String> {
    match url.strip_prefix("https://").and_then(|u| u.split('/').next()) {
        Some(h) if ALLOWED_HOSTS.contains(&h) => Ok(()),
        _ => Err(format!("host not allowed: {url}")),
    }
}

/// Downloads `url` to `dest` (through a temporary file) and checks its sha256.
pub fn fetch(url: &str, sha256: &str, dest: &Path, mut progress: impl FnMut(u64)) -> Result<(), String> {
    check_host(url)?;
    let resp = ureq::get(url).set("User-Agent", "Linguarden").timeout(Duration::from_secs(3600)).call().map_err(|e| e.to_string())?;
    let tmp = dest.with_extension("part");
    let result = (|| {
        let mut reader = HashingReader::new(resp.into_reader(), &mut progress);
        {
            let mut out = std::io::BufWriter::new(std::fs::File::create(&tmp).map_err(|e| e.to_string())?);
            std::io::copy(&mut reader, &mut out).map_err(|e| format!("download failed: {e}"))?;
            out.flush().map_err(|e| e.to_string())?;
        }
        if reader.finish().map_err(|e| e.to_string())? != sha256 {
            return Err("checksum doesn't match; please download again".to_string());
        }
        std::fs::rename(&tmp, dest).map_err(|e| e.to_string())
    })();
    if result.is_err() {
        let _ = std::fs::remove_file(&tmp);
    }
    result
}

/// Copies the library `name` out of a VOICEVOX CORE zip to `dest`.
pub fn extract_core(zip_file: &Path, name: &str, dest: &Path) -> Result<(), String> {
    let mut zip = zip::ZipArchive::new(std::fs::File::open(zip_file).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let entry = (0..zip.len())
        .find(|&i| zip.by_index(i).map(|e| e.is_file() && e.name().ends_with(&format!("/lib/{name}"))).unwrap_or(false))
        .ok_or("the download did not contain the expected files")?;
    let mut e = zip.by_index(entry).map_err(|e| e.to_string())?;
    write_file(&mut e, dest)
}

/// Copies the ONNX Runtime library (the regular file, not its symlinks) out of a .tgz to `dest`.
pub fn extract_onnxruntime(tgz: &Path, dest: &Path) -> Result<(), String> {
    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(std::fs::File::open(tgz).map_err(|e| e.to_string())?));
    for entry in archive.entries().map_err(|e| e.to_string())? {
        let mut entry = entry.map_err(|e| e.to_string())?;
        let path = entry.path().map_err(|e| e.to_string())?.into_owned();
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        let is_lib = name.contains("voicevox_onnxruntime") && (name.ends_with(".dll") || name.ends_with(".dylib") || name.contains(".so"));
        if entry.header().entry_type().is_file() && is_lib && path.parent().and_then(|p| p.file_name()) == Some("lib".as_ref()) {
            return write_file(&mut entry, dest);
        }
    }
    Err("the download did not contain the expected files".into())
}

fn write_file(r: &mut impl Read, dest: &Path) -> Result<(), String> {
    let tmp = dest.with_extension("part");
    {
        let mut out = std::fs::File::create(&tmp).map_err(|e| e.to_string())?;
        std::io::copy(r, &mut out).map_err(|e| format!("unpack failed: {e}"))?;
    }
    let _ = std::fs::remove_file(dest);
    std::fs::rename(&tmp, dest).map_err(|e| e.to_string())
}

/// Unpacks the Open JTalk dictionary .tar.gz to `dest`.
pub fn extract_dict(tgz: &Path, tmp: &Path, dest: &Path) -> Result<(), String> {
    let _ = std::fs::remove_dir_all(tmp);
    std::fs::create_dir_all(tmp).map_err(|e| e.to_string())?;
    let mut archive = tar::Archive::new(flate2::read::GzDecoder::new(std::fs::File::open(tgz).map_err(|e| e.to_string())?));
    // Archive::unpack refuses entries that would land outside `tmp`
    archive.unpack(tmp).map_err(|e| format!("unpack failed: {e}"))?;
    let inner = tmp.join(DICT_FOLDER);
    if !inner.join("sys.dic").is_file() {
        return Err("the download did not contain the expected files".into());
    }
    let _ = std::fs::remove_dir_all(dest);
    std::fs::rename(&inner, dest).map_err(|e| e.to_string())?;
    let _ = std::fs::remove_dir_all(tmp);
    Ok(())
}

// ---------------------------------------------------------------------------------------------
// The C API (voicevox_core.h, built with VOICEVOX_LOAD_ONNXRUNTIME)

#[repr(C)]
struct LoadOnnxruntimeOptions {
    filename: *const c_char,
}
#[repr(C)]
struct InitializeOptions {
    acceleration_mode: i32,
    cpu_num_threads: u16,
}
#[repr(C)]
struct LoadVoiceModelOptions {
    on_existing: i32,
}
#[repr(C)]
struct SynthesisOptions {
    enable_interrogative_upspeak: bool,
}

const ACCELERATION_CPU: i32 = 1;
const ON_EXISTING_SKIP: i32 = 2;

type Ptr = *mut c_void;

struct Api {
    load_once: unsafe extern "C" fn(LoadOnnxruntimeOptions, *mut *const c_void) -> i32,
    open_jtalk_new: unsafe extern "C" fn(*const c_char, *mut Ptr) -> i32,
    synthesizer_new: unsafe extern "C" fn(*const c_void, *const c_void, InitializeOptions, *mut Ptr) -> i32,
    model_open: unsafe extern "C" fn(*const c_char, *mut Ptr) -> i32,
    model_id: unsafe extern "C" fn(*const c_void, *mut [u8; 16]),
    model_delete: unsafe extern "C" fn(Ptr),
    load_model: unsafe extern "C" fn(*const c_void, *const c_void, LoadVoiceModelOptions) -> i32,
    unload_model: unsafe extern "C" fn(*const c_void, *const [u8; 16]) -> i32,
    audio_query: unsafe extern "C" fn(*const c_void, *const c_char, u32, *mut *mut c_char) -> i32,
    synthesis: unsafe extern "C" fn(*const c_void, *const c_char, u32, SynthesisOptions, *mut usize, *mut *mut u8) -> i32,
    string_free: unsafe extern "C" fn(*mut c_char),
    bytes_free: unsafe extern "C" fn(*mut u8),
    error_message: unsafe extern "C" fn(i32) -> *const c_char,
}

pub struct Engine {
    api: Api,
    synth: Ptr,
    /// Model files loaded in the synthesizer, oldest first, with their model ids.
    loaded: VecDeque<(String, [u8; 16])>,
    _open_jtalk: Ptr,
    _lib: libloading::Library,
}

// The pointers are VOICEVOX objects that may be used from any thread; Engine sits behind a Mutex.
unsafe impl Send for Engine {}

/// Model files kept in memory at once (each takes a few hundred MB).
const MAX_LOADED: usize = if cfg!(any(target_os = "android", target_os = "ios")) { 2 } else { 4 };

impl Engine {
    fn check(&self, code: i32) -> Result<(), String> {
        if code == 0 {
            return Ok(());
        }
        let msg = unsafe { (self.api.error_message)(code) };
        Err(if msg.is_null() { format!("VOICEVOX error {code}") } else { unsafe { CStr::from_ptr(msg) }.to_string_lossy().into_owned() })
    }

    /// Loads the libraries, the ONNX Runtime and the dictionary. `threads` = 0 lets VOICEVOX pick.
    pub fn new(core_lib: &Path, onnxruntime_lib: &Path, dict_dir: &Path, threads: u16) -> Result<Engine, String> {
        let lib = unsafe { libloading::Library::new(core_lib.as_os_str()) }.map_err(|e| format!("could not load VOICEVOX: {e}"))?;
        let api = unsafe {
            macro_rules! sym {
                ($n:literal) => {
                    *lib.get(concat!($n, "\0").as_bytes()).map_err(|e| format!("VOICEVOX is missing {}: {e}", $n))?
                };
            }
            Api {
                load_once: sym!("voicevox_onnxruntime_load_once"),
                open_jtalk_new: sym!("voicevox_open_jtalk_rc_new"),
                synthesizer_new: sym!("voicevox_synthesizer_new"),
                model_open: sym!("voicevox_voice_model_file_open"),
                model_id: sym!("voicevox_voice_model_file_id"),
                model_delete: sym!("voicevox_voice_model_file_delete"),
                load_model: sym!("voicevox_synthesizer_load_voice_model"),
                unload_model: sym!("voicevox_synthesizer_unload_voice_model"),
                audio_query: sym!("voicevox_synthesizer_create_audio_query"),
                synthesis: sym!("voicevox_synthesizer_synthesis"),
                string_free: sym!("voicevox_string_free"),
                bytes_free: sym!("voicevox_bytes_free"),
                error_message: sym!("voicevox_error_result_to_message"),
            }
        };
        let mut e = Engine { api, synth: std::ptr::null_mut(), loaded: VecDeque::new(), _open_jtalk: std::ptr::null_mut(), _lib: lib };
        let ort_name = c_path(onnxruntime_lib)?;
        let mut ort: *const c_void = std::ptr::null();
        e.check(unsafe { (e.api.load_once)(LoadOnnxruntimeOptions { filename: ort_name.as_ptr() }, &mut ort) })?;
        let dict = c_path(dict_dir)?;
        let mut oj: Ptr = std::ptr::null_mut();
        e.check(unsafe { (e.api.open_jtalk_new)(dict.as_ptr(), &mut oj) })?;
        e._open_jtalk = oj;
        let mut synth: Ptr = std::ptr::null_mut();
        e.check(unsafe { (e.api.synthesizer_new)(ort, oj, InitializeOptions { acceleration_mode: ACCELERATION_CPU, cpu_num_threads: threads }, &mut synth) })?;
        e.synth = synth;
        Ok(e)
    }

    /// Makes sure the model file `name` (in `models_dir`) is loaded, unloading the oldest if needed.
    fn ensure_model(&mut self, models_dir: &Path, name: &str) -> Result<(), String> {
        if let Some(i) = self.loaded.iter().position(|(n, _)| n == name) {
            let m = self.loaded.remove(i).expect("index from position");
            self.loaded.push_back(m);
            return Ok(());
        }
        while self.loaded.len() >= MAX_LOADED {
            let (_, id) = self.loaded.pop_front().expect("not empty");
            let _ = unsafe { (self.api.unload_model)(self.synth, &id) };
        }
        let path = c_path(&models_dir.join(format!("{name}.vvm")))?;
        let mut model: Ptr = std::ptr::null_mut();
        self.check(unsafe { (self.api.model_open)(path.as_ptr(), &mut model) })?;
        let mut id = [0u8; 16];
        unsafe { (self.api.model_id)(model, &mut id) };
        let r = unsafe { (self.api.load_model)(self.synth, model, LoadVoiceModelOptions { on_existing: ON_EXISTING_SKIP }) };
        // the synthesizer keeps what it needs; the file can be closed
        unsafe { (self.api.model_delete)(model) };
        self.check(r)?;
        self.loaded.push_back((name.to_string(), id));
        Ok(())
    }

    /// Forgets a model file (before it is deleted).
    pub fn unload(&mut self, name: &str) {
        if let Some(i) = self.loaded.iter().position(|(n, _)| n == name) {
            let (_, id) = self.loaded.remove(i).expect("index from position");
            let _ = unsafe { (self.api.unload_model)(self.synth, &id) };
        }
    }

    /// Speaks `text` with `style` and returns a WAV file. `speed` 1.0 is normal.
    pub fn tts(&mut self, models_dir: &Path, style: u32, text: &str, speed: f32) -> Result<Vec<u8>, String> {
        let owner = style_owner(style).ok_or("unknown voice")?;
        self.ensure_model(models_dir, owner.file)?;
        let text = CString::new(text).map_err(|_| "bad text")?;
        let mut q: *mut c_char = std::ptr::null_mut();
        self.check(unsafe { (self.api.audio_query)(self.synth, text.as_ptr(), style, &mut q) })?;
        let query = unsafe { CStr::from_ptr(q) }.to_string_lossy().into_owned();
        unsafe { (self.api.string_free)(q) };
        let mut json: serde_json::Value = serde_json::from_str(&query).map_err(|e| e.to_string())?;
        json["speedScale"] = serde_json::json!(speed.clamp(0.5, 2.0));
        let query = CString::new(json.to_string()).map_err(|_| "bad query")?;
        let mut len = 0usize;
        let mut out: *mut u8 = std::ptr::null_mut();
        self.check(unsafe { (self.api.synthesis)(self.synth, query.as_ptr(), style, SynthesisOptions { enable_interrogative_upspeak: true }, &mut len, &mut out) })?;
        let bytes = unsafe { std::slice::from_raw_parts(out, len) }.to_vec();
        unsafe { (self.api.bytes_free)(out) };
        Ok(bytes)
    }
}

fn c_path(p: &Path) -> Result<CString, String> {
    CString::new(p.to_string_lossy().as_bytes()).map_err(|_| "bad path".to_string())
}

// ---------------------------------------------------------------------------------------------
// Tauri commands

/// The engine stays loaded for the rest of the run: VOICEVOX loads the ONNX Runtime only once.
static ENGINE: Mutex<Option<Engine>> = Mutex::new(None);

fn dirs(app: &AppHandle) -> Result<(PathBuf, PathBuf), String> {
    let base = crate::voice::root(app, "voices")?.join("voicevox");
    let (engine, models) = (base.join("engine"), base.join("models"));
    std::fs::create_dir_all(&engine).map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&models).map_err(|e| e.to_string())?;
    Ok((engine, models))
}

/// Whether VOICEVOX can run here: desktop needs a download for this computer, Android its libraries in the APK.
fn supported() -> bool {
    if cfg!(target_os = "android") {
        static IN_APK: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
        *IN_APK.get_or_init(|| unsafe { libloading::Library::new(LIBS.0) }.is_ok())
    } else {
        runtime_assets().is_some()
    }
}

fn engine_installed(engine_dir: &Path) -> bool {
    let (core, ort) = lib_paths(engine_dir);
    engine_dir.join("dict").join("sys.dic").is_file() && (cfg!(target_os = "android") || (core.is_file() && ort.is_file()))
}

#[derive(serde::Serialize)]
pub struct StyleInfo {
    id: u32,
    name: &'static str,
}

#[derive(serde::Serialize)]
pub struct CharacterInfo {
    id: &'static str,
    name: &'static str,
    latin: &'static str,
    credit: &'static str,
    gender: char,
    file: &'static str,
    size: u64,
    styles: Vec<StyleInfo>,
    #[serde(rename = "freeAppOnly")]
    free_app_only: bool,
    installed: bool,
}

#[derive(serde::Serialize)]
pub struct Catalog {
    supported: bool,
    #[serde(rename = "engineInstalled")]
    engine_installed: bool,
    /// Bytes to download before the first voice can speak (engine and dictionary).
    #[serde(rename = "engineSize")]
    engine_size: u64,
    characters: Vec<CharacterInfo>,
}

pub fn engine_size() -> u64 {
    DICT.size + runtime_assets().map(|(c, o)| c.size + o.size).unwrap_or(0)
}

#[tauri::command]
pub fn voicevox_catalog(app: AppHandle) -> Result<Catalog, String> {
    let (engine, models) = dirs(&app)?;
    Ok(Catalog {
        supported: supported(),
        engine_installed: engine_installed(&engine),
        engine_size: engine_size(),
        characters: CHARACTERS
            .iter()
            .map(|c| CharacterInfo {
                id: c.id,
                name: c.name,
                latin: c.latin,
                credit: c.credit,
                gender: c.gender,
                file: c.file,
                size: vvm(c.file).map(|f| f.1).unwrap_or(0),
                styles: c.styles.iter().map(|s| StyleInfo { id: s.id, name: s.name }).collect(),
                free_app_only: c.free_app_only,
                installed: models.join(format!("{}.vvm", c.file)).is_file(),
            })
            .collect(),
    })
}

#[derive(Clone, serde::Serialize)]
struct Progress {
    file: String,
    done: u64,
    total: u64,
}

/// Downloads the engine (first time) and the model file `file`.
#[tauri::command]
pub async fn voicevox_install(app: AppHandle, file: String) -> Result<(), String> {
    let &(name, size, sha) = vvm(&file).ok_or("unknown voice file")?;
    if !supported() {
        return Err("VOICEVOX voices can't run on this device".into());
    }
    let (engine, models) = dirs(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let need_engine = !engine_installed(&engine);
        let total = size + if need_engine { engine_size() } else { 0 };
        let mut base = 0u64;
        let emit = |done: u64| {
            let _ = app.emit("voicevox-progress", Progress { file: name.to_string(), done, total });
        };
        if need_engine {
            let tmp = engine.join("download");
            std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
            let result = (|| {
                if let (false, Some((core, ort))) = (cfg!(target_os = "android"), runtime_assets()) {
                    let (core_lib, ort_lib) = lib_paths(&engine);
                    let f = tmp.join("core.zip");
                    fetch(core.url, core.sha256, &f, |d| emit(base + d))?;
                    extract_core(&f, LIBS.0, &core_lib)?;
                    base += core.size;
                    let f = tmp.join("onnxruntime.tgz");
                    fetch(ort.url, ort.sha256, &f, |d| emit(base + d))?;
                    extract_onnxruntime(&f, &ort_lib)?;
                    base += ort.size;
                }
                let f = tmp.join("dict.tgz");
                fetch(DICT.url, DICT.sha256, &f, |d| emit(base + d))?;
                extract_dict(&f, &tmp.join("dict"), &engine.join("dict"))?;
                base += DICT.size;
                Ok::<(), String>(())
            })();
            let _ = std::fs::remove_dir_all(&tmp);
            result?;
        }
        fetch(&format!("{VVM_BASE}/{name}.vvm"), sha, &models.join(format!("{name}.vvm")), |d| emit(base + d))
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Deletes a model file; with none left, the engine's downloads go too.
#[tauri::command]
pub fn voicevox_remove(app: AppHandle, file: String) -> Result<(), String> {
    let &(name, _, _) = vvm(&file).ok_or("unknown voice file")?;
    let (engine, models) = dirs(&app)?;
    if let Some(e) = ENGINE.lock().unwrap_or_else(|e| e.into_inner()).as_mut() {
        e.unload(name);
    }
    let f = models.join(format!("{name}.vvm"));
    if f.exists() {
        std::fs::remove_file(f).map_err(|e| e.to_string())?;
    }
    let any_left = std::fs::read_dir(&models).map(|d| d.flatten().any(|e| e.path().extension().is_some_and(|x| x == "vvm"))).unwrap_or(false);
    if !any_left {
        // in use (loaded this run) on Windows: left for next time
        let _ = std::fs::remove_dir_all(&engine);
    }
    Ok(())
}

/// Speaks Japanese `text` with a VOICEVOX style and returns a WAV file.
#[tauri::command]
pub async fn voicevox_synth(app: AppHandle, style: u32, text: String, speed: f32) -> Result<tauri::ipc::Response, String> {
    let owner = style_owner(style).ok_or("unknown voice")?;
    if text.chars().count() > 2000 {
        return Err("text too long".into());
    }
    let (engine_dir, models) = dirs(&app)?;
    if !models.join(format!("{}.vvm", owner.file)).is_file() {
        return Err("voice not installed".into());
    }
    let bytes = tauri::async_runtime::spawn_blocking(move || -> Result<Vec<u8>, String> {
        let mut guard = ENGINE.lock().unwrap_or_else(|e| e.into_inner());
        if guard.is_none() {
            if !engine_installed(&engine_dir) {
                return Err("voice not installed".into());
            }
            let (core, ort) = lib_paths(&engine_dir);
            let threads = std::thread::available_parallelism().map(|n| (n.get() / 2).clamp(1, 4) as u16).unwrap_or(2);
            *guard = Some(Engine::new(&core, &ort, &engine_dir.join("dict"), threads)?);
        }
        guard.as_mut().expect("set above").tts(&models, style, &text, speed)
    })
    .await
    .map_err(|e| e.to_string())??;
    Ok(tauri::ipc::Response::new(bytes))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashSet;

    #[test]
    fn catalog_is_consistent() {
        let mut ids = HashSet::new();
        let mut styles = HashSet::new();
        for c in CHARACTERS {
            assert!(ids.insert(c.id), "duplicate character {}", c.id);
            assert!(vvm(c.file).is_some(), "{} has no model file", c.id);
            assert!(['f', 'm', 'n'].contains(&c.gender));
            assert!(c.credit.starts_with("VOICEVOX"));
            for s in c.styles {
                assert!(styles.insert(s.id), "duplicate style {}", s.id);
                assert_eq!(style_owner(s.id).map(|o| o.id), Some(c.id));
            }
        }
        // every pinned file is used, and every hash looks like one
        for (name, size, sha) in VVM_FILES {
            assert!(CHARACTERS.iter().any(|c| c.file == *name), "{name}.vvm is unused");
            assert!(*size > 1_000_000 && sha.len() == 64 && sha.chars().all(|c| c.is_ascii_hexdigit()));
        }
        assert_eq!(style_owner(3).map(|c| c.name), Some("ずんだもん"));
        // characters whose terms aren't confirmed for this app are not offered (e.g. 雨晴はう, 青山龍星)
        assert!(style_owner(10).is_none() && style_owner(13).is_none());
    }

    #[test]
    fn downloads_come_from_allowed_hosts() {
        let mut urls = vec![DICT.url.to_string()];
        if let Some((c, o)) = runtime_assets() {
            urls.push(c.url.into());
            urls.push(o.url.into());
        }
        urls.extend(VVM_FILES.iter().map(|f| format!("{VVM_BASE}/{}.vvm", f.0)));
        for u in urls {
            check_host(&u).unwrap();
        }
        assert!(check_host("https://example.com/x.vvm").is_err());
    }

    /// Unpacks the real downloads and speaks with them, when VOICEVOX_TEST_ARCHIVES names a folder
    /// holding this computer's core .zip and onnxruntime .tgz, the dictionary .tar.gz and 0.vvm
    /// (the files at the URLs above).
    #[test]
    fn speaks_with_the_real_engine() {
        let Ok(src) = std::env::var("VOICEVOX_TEST_ARCHIVES") else { return };
        let src = PathBuf::from(src);
        let (core, ort) = runtime_assets().expect("a desktop platform");
        let name = |a: &Asset| src.join(a.url.rsplit('/').next().unwrap());
        let dir = std::env::temp_dir().join(format!("voicevox-test-{}", std::process::id()));
        let models = dir.join("models");
        std::fs::create_dir_all(&models).unwrap();
        let (core_lib, ort_lib) = lib_paths(&dir);
        extract_core(&name(&core), LIBS.0, &core_lib).unwrap();
        extract_onnxruntime(&name(&ort), &ort_lib).unwrap();
        extract_dict(&name(&DICT), &dir.join("tmp"), &dir.join("dict")).unwrap();
        assert!(engine_installed(&dir));
        std::fs::copy(src.join("0.vvm"), models.join("0.vvm")).unwrap();

        let mut e = Engine::new(&core_lib, &ort_lib, &dir.join("dict"), 2).unwrap();
        let wav = e.tts(&models, 3, "こんにちは。今日はいい天気ですね。", 1.0).unwrap();
        assert_eq!(&wav[..4], b"RIFF");
        assert!(wav.len() > 24_000 * 2);
        let faster = e.tts(&models, 3, "こんにちは。今日はいい天気ですね。", 1.5).unwrap();
        assert!(faster.len() < wav.len());
        assert!(e.tts(&models, 10, "はい。", 1.0).is_err(), "styles that aren't offered are refused");
        e.unload("0");
        assert!(e.loaded.is_empty());
        let again = e.tts(&models, 2, "はい。", 1.0).unwrap();
        assert_eq!(&again[..4], b"RIFF");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
