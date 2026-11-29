# Phase 2: Desktop MVP

> Status as of 2026-11-29. UI direction: Liquid Glass (decision D26 in [SPEC.md](SPEC.md)); `design/mockups.html` is the earlier concept and is superseded.

## What works

| Area | What you can do | Where |
|---|---|---|
| **Look & feel** | Floating glass sidebar, glass control capsules, grouped lists like System Settings, concentric corners, light/dark. Real window vibrancy on macOS and Mica on Windows; a soft backdrop elsewhere. | `src/styles.css`, `tauri.conf.json` (`windowEffects`, overlay title bar) |
| **Home** | Garden of your review words (seed → sprout → leaf → bloom), due reviews, streak, accuracy, shortcuts | `screens/Home.tsx` |
| **Quiz** | 10 JLPT-style questions, random types weighted like the real test, least-seen sets first. All N5–N4 formats: kanji reading, orthography, context, paraphrase, usage, grammar, ★ sentence order (tap pieces into slots), text grammar, short/mid passages, notices. Keys 1–4 and Return. Every option explained. Results table; missed items can be planted in reviews. | `screens/Quiz.tsx`, `components/QuestionView.tsx` |
| **Listening** | Separate tab, 5 questions, script hidden and read aloud with different voices (pitch-shifted if only one Japanese voice), replay and 0.8× speed, quick-response options spoken only; then script + per-option explanations. | `screens/Listening.tsx`, `lib/speech.ts` |
| **Review** | FSRS flashcards of missed items, four grades with next-interval preview, keys Space / 1–4. | `screens/Review.tsx` |
| **Library** | Question bank per level; installs content packs from GitHub Releases with sha256 check; 14 built-in sample sets so every format works before any pack exists. | `screens/Library.tsx`, `lib/packs.ts` |
| **AI providers** | Settings lists Built-in AI, ChatGPT plan (Codex CLI), Claude plan (Claude Code), Ollama, LM Studio, own Gemini key, with live detection, model choice, **Test connection** and **Use**. | `screens/Settings.tsx`, `lib/ai.ts`, `src-tauri/src/ai.rs` |
| **Live questions** | When fresh questions run low, new sets are written by the active provider and pass the same checks as the pipeline (schema, format, blind solve) before use. Built-in AI counts 1 action per live quiz (30/day). | `lib/live.ts`, `packages/content` |
| **Data** | Everything in local SQLite (migration 0002 adds the question bank). Backup to Downloads and restore from a file. | `lib/store.ts` |

## Verified here
- All TypeScript and Rust tests pass; app type-checks and builds.
- Browser walkthrough (light and dark): home → quiz (10 questions, all formats) → results → plant missed → review → listening → settings → library, no console errors.
- Real desktop app (Linux, virtual display): migrations 1–2 run, sample bank loads into SQLite, quiz answers are saved.

## Not verified / known gaps
1. **Vibrancy and Mica** can only be seen on a real Mac / Windows PC. The CI release build is the way to check.
2. **Built-in AI** needs the Firebase project (Phase 0 spike); until then the sidebar says it isn't set up and points to Settings.
3. **Codex / Claude Code** calls use `codex exec … --output-last-message` and `claude -p --output-format json`; flags and terms are still on the Phase 0 checklist and weren't run against a signed-in account here.
4. **Own Gemini key** is stored in the local database, not yet the OS keychain.
5. **Voices**: OS voices through the Web Speech API (macOS, Windows). Kokoro / Qwen3-TTS voices (docs/TTS.md) come later. Linux has no speech engine in the webview.
6. **Review cards** show reading, the sentence and the explanation, but no dictionary meaning yet (needs dictionary data in packs).
7. **Content**: only the 14 sample sets until the Content workflow publishes the first packs (docs/PHASE1.md).
