# Linguarden

*A garden where languages grow.*

Open-source app (Windows, macOS; Android in progress, see [docs/MOBILE.md](docs/MOBILE.md)) for studying and testing languages with AI: Japanese (JLPT), English (TOEIC), Chinese (HSK), Korean (TOPIK) and 11 more languages (CEFR). Download it and start, with no account, key or setup. Built-in AI (Google Gemini) is included, and you can switch to your own ChatGPT plan (Codex CLI), Claude plan (Claude Code) or a local model (Ollama / LM Studio). Quizzes follow the style of each language's best-known exam, starting with JLPT for Japanese.

- Specification: [docs/SPEC.md](docs/SPEC.md) · Exam-style quizzes: [docs/EXAM_FORMATS.md](docs/EXAM_FORMATS.md) · Voices: [docs/TTS.md](docs/TTS.md) · Offline dictionaries: [docs/DICTIONARIES.md](docs/DICTIONARIES.md) · Speaking practice: [docs/SPEAKING.md](docs/SPEAKING.md) · Mobile: [docs/MOBILE.md](docs/MOBILE.md)
- Progress: [Phase 0](docs/PHASE0.md) · [Phase 1](docs/PHASE1.md) · [Phase 2](docs/PHASE2.md) · [Phase 3](docs/PHASE3.md) · [Phase 4](docs/PHASE4.md) · [Phase 5](docs/PHASE5.md) · UI mockups: [design/mockups.html](design/mockups.html)

## Develop

Requirements: Node 22, pnpm 10, Rust (stable), plus the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

```bash
pnpm install
```
```bash
pnpm dev
```

| Path | What |
|---|---|
| `apps/desktop` | Tauri 2 app for desktop and Android (React + TypeScript UI, Rust in `src-tauri`) |
| `firebase/` | Cloud Function that gives the app built-in AI through OpenRouter (`firebase/functions`) |
| `packages/core` | FSRS scheduling, exam-style quiz assembly |
| `packages/exams` | Exam profiles (JLPT first) |
| `prompts/` | Prompt cards for each exam question type |
| `tools/content-gen` | Generates, checks and packages ready-made questions (`pnpm content …`) |
| `tools/dict-build` | Builds the offline dictionary packs from open data |
| `content/` | Reviewed question sets (JSON Lines), built into packs |
| `spikes/` | Phase 0 experiments (voice bake-off) |

## License

[MIT](LICENSE). Bundled language data and content packs keep their own licenses. Japanese character voices are made with [VOICEVOX](https://voicevox.hiroshiba.jp/); each character's credit line is in Settings → Offline voices and in [docs/TTS.md](docs/TTS.md#japanese-character-voices-voicevox).
