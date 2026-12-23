// The Codex / Claude Code / Ollama / LM Studio providers run programs or servers on this
// computer, which phones can't do; there the app talks to the cloud AI instead (docs/MOBILE.md).
#[cfg(desktop)]
mod ai;
mod asr;
mod dict;
mod grammar;
mod net;
#[cfg(desktop)]
mod providers;
mod rec;
mod voice;
mod voicevox;

use tauri_plugin_sql::{Migration, MigrationKind};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![
        Migration {
            version: 1,
            description: "initial schema",
            sql: include_str!("../migrations/0001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "question bank",
            sql: include_str!("../migrations/0002_bank.sql"),
            kind: MigrationKind::Up,
        },
    ];

    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:linguarden.db", migrations)
                .build(),
        );
    #[cfg(desktop)]
    let builder = builder.invoke_handler(tauri::generate_handler![providers::detect_providers, ai::ai_complete, net::fetch_url, net::save_to_downloads, dict::dict_install, dict::dict_remove, dict::dict_installed, grammar::grammar_check, voice::voice_status, voice::voice_install, voice::voice_remove, voice::tts_synth, voicevox::voicevox_catalog, voicevox::voicevox_install, voicevox::voicevox_remove, voicevox::voicevox_synth, rec::rec_start, rec::rec_stop, rec::rec_cancel, rec::rec_submit, asr::asr_status, asr::asr_install, asr::asr_remove, asr::asr_transcribe]);
    #[cfg(mobile)]
    let builder = builder.invoke_handler(tauri::generate_handler![net::fetch_url, net::save_to_downloads, dict::dict_install, dict::dict_remove, dict::dict_installed, grammar::grammar_check, voice::voice_status, voice::voice_install, voice::voice_remove, voice::tts_synth, voicevox::voicevox_catalog, voicevox::voicevox_install, voicevox::voicevox_remove, voicevox::voicevox_synth, rec::rec_submit, asr::asr_status, asr::asr_install, asr::asr_remove, asr::asr_transcribe]);
    builder.run(tauri::generate_context!()).expect("error while running Linguarden");
}
