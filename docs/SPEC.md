# Jptest — Product & Technical Specification

> Status: **Draft v0.2** · Last updated: 2026-11-28
> v0.2 adds the platform, account, language and AI-access decisions from review round 1 (see §13).
> Remaining open questions are in §12. Items marked *(proposed)* are defaults that still need confirmation.

---

## 1. Vision

A cross-platform app for **studying and testing foreign languages with AI**. **Japanese is the flagship language**, and the app supports the **10 most widely spoken languages** both as languages to study and as interface/explanation languages.

The app **does not run its own AI or require pay-per-use API keys**. It **uses AI the learner already has access to**: a chat subscription they already pay for (e.g. ChatGPT, Claude), a free AI service, or a local model on desktop. When the provider refuses (limit reached, offline, login expired), the app explains what happened and keeps working offline.

### 1.1 Goals
- G1. Learn: vocabulary, characters, grammar and reading, with AI explanations.
- G2. Retain: spaced repetition (SRS) so reviewed items stay in long-term memory.
- G3. Test: quizzes, placement tests and mock exams (JLPT, HSK, DELE, …) with graded, explained results.
- G4. Practise output: free writing and conversation, corrected by AI.
- G5. Provider freedom: the learner picks the AI source; nothing is locked to one vendor.
- G6. Fully on-device: no account, no sync, no backend; all history stays on the device.
- G7. Offline-first: reviews and stored content work without network or AI.

### 1.2 Non-goals
- User accounts, cloud sync, or any server operated by this project.
- Selling AI access or managing billing/quotas (the provider enforces those).
- Social features, leaderboards.
- Local LLMs on mobile.
- Handwriting recognition and pronunciation scoring in v1.

---

## 2. Platforms

| Platform | Priority | Notes |
|---|---|---|
| **Windows** (10/11, x64 + arm64) | P0 | Desktop: all AI provider kinds, including local LLM. |
| **macOS** (12+, Apple Silicon + Intel) | P0 | Same as Windows. |
| **Android** (8.0+/API 26+) | P0 | Mobile: cloud and free providers only, no local LLM. |
| **iOS** | P2 | After Android; same codebase. |
| Linux | P2 | Comes almost for free with the desktop stack; not a test target. |

Each install is independent. Data moves between devices only via **manual export/import of a backup file** (§7).

---

## 3. Languages

### 3.1 Supported languages *(proposed list — confirm in §12)*
Ranked by total speakers, with Japanese added as the flagship:

| # | Language | Script(s) | Level framework | Special handling |
|---|---|---|---|---|
| ★ | **Japanese** | Kana, Kanji | JLPT N5–N1 | furigana, romaji→kana input, kanji readings, stroke order |
| 1 | English | Latin | CEFR A1–C2 | — |
| 2 | Mandarin Chinese | Hanzi (Simplified; Traditional toggle) | HSK 1–9 | pinyin with tone marks, tone input (`ni3` → nǐ) |
| 3 | Hindi | Devanagari | CEFR | transliteration toggle |
| 4 | Spanish | Latin | CEFR / DELE | accent-insensitive matching option |
| 5 | Arabic (MSA) | Arabic, RTL | CEFR | RTL layout, optional harakat (vowel marks) |
| 6 | French | Latin | CEFR / DELF | accent-insensitive option |
| 7 | Bengali | Bengali | CEFR | transliteration toggle |
| 8 | Portuguese | Latin | CEFR | BR/PT variant setting |
| 9 | Russian | Cyrillic | CEFR / TORFL | stress marks, Latin→Cyrillic input helper |
| 10 | Indonesian | Latin | CEFR | — |

Strong alternatives for the last slots: **German, Korean, Vietnamese, Urdu**. The language-pack interface (§5.2) keeps adding a language mostly a data + prompt task.

### 3.2 Two language roles
- **Target language**: what the learner studies. Several per profile are allowed.
- **Support language**: the language of the UI and AI explanations. Any supported language can be either role (e.g. Vietnamese speaker learning Japanese with explanations in Vietnamese, if Vietnamese is added).

UI strings live in standard locale files; AI explanations are generated in the support language.

---

## 4. Functional requirements

Priority: **P0** = MVP, **P1** = next, **P2** = later.

### 4.1 Study
- **F-S1 (P0)** Browse items by level / tag / deck; item page with reading, meaning, examples, audio (device TTS).
- **F-S2 (P0)** "Explain this": AI explanation of an item, grammar point or sentence, in the support language, at the learner's level.
- **F-S3 (P1)** Lessons: AI-assembled lesson on a topic (explanation → examples → mini-quiz).
- **F-S4 (P1)** Graded reading: AI-written passages that use mostly known words; tap a word to see its meaning or add it to a deck.
- **F-S5 (P2)** Import text / subtitles → extract vocabulary into a deck.

### 4.2 Spaced repetition
- **F-R1 (P0)** Daily review queue scheduled with **FSRS** (Again / Hard / Good / Easy).
- **F-R2 (P0)** Typed answers with fuzzy matching, plus per-language input helpers (romaji→kana, pinyin tones, …).
- **F-R3 (P0)** Daily limits for new cards and reviews.
- **F-R4 (P1)** Leech handling: cards that keep failing get an AI mnemonic and extra example sentences.
- **F-R5 (P2)** Anki `.apkg` / CSV import & export.

### 4.3 Testing
- **F-T1 (P0)** Quick quiz: pick level, topic, question types and count → AI writes the questions → instant grading with explanations.
- **F-T2 (P0)** MVP question types: multiple choice, cloze (fill in the blank), reading (e.g. kanji→kana), meaning, translation (free text, AI-graded).
- **F-T3 (P1)** More types: sentence reordering, particle/preposition choice, listening (TTS → question), error correction, conjugation drills.
- **F-T4 (P1)** Mock exam: exam-style sections, timer, section scores, estimated pass/fail.
- **F-T5 (P1)** Placement test that estimates level and seeds the learner profile.
- **F-T6 (P1)** Weak-area drill built from the items with the worst recent accuracy.
- **F-T7 (P0)** Every graded answer shows the correct answer and the reason; free-text answers also get a corrected version with notes on each error.
- **F-T8 (P0)** Generated questions are saved, so a test can be reviewed or retaken without AI.

### 4.4 Conversation & writing
- **F-C1 (P1)** Tutor chat in the target language with role-play scenarios, vocabulary limited to the learner's level, an inline-corrections toggle, and reading aids (furigana/pinyin).
- **F-C2 (P1)** Writing review: corrections, naturalness score, alternative phrasings.
- **F-C3 (P2)** Voice mode: device speech-to-text in, TTS out.

### 4.5 Progress
- **F-P1 (P0)** Dashboard: reviews due, streak, items learned per level, accuracy trend.
- **F-P2 (P1)** Breakdown per skill (vocab, characters, grammar, reading, listening) and test history.

### 4.6 AI connection
- **F-A1 (P0)** Settings → AI: add one or more connections (§6), log in or connect, and a "Test connection" button.
- **F-A2 (P0)** Choose a default connection, with optional per-task overrides (e.g. local model for question generation, subscription model for grading).
- **F-A3 (P0)** **Clear status messages** in plain language for: usage limit reached (with reset time if the provider gives one), not logged in / session expired, no network, provider unavailable, model not installed (local). Each message offers next steps: retry, switch connection, or continue offline.
- **F-A4 (P0)** Optional automatic **fallback order** across connections (e.g. Codex → Gemini free → offline).
- **F-A5 (P0)** Without any working AI connection, SRS, saved tests and stored content keep working; AI-only buttons show a disabled state with the reason.

---

## 5. Content & language packs

### 5.1 Seed content (bundled, offline)
Open datasets, whose licenses must be followed and credited in an About screen:
- **Japanese:** JMdict (vocab), KANJIDIC2 (kanji), KanjiVG (stroke order): CC BY-SA.
- **Chinese:** CC-CEDICT (CC BY-SA), Make Me a Hanzi stroke data (LGPL/Arphic, check terms).
- **Multilingual sentences:** Tatoeba (CC BY 2.0 FR).
- **Frequency lists / other languages:** Wiktionary-derived data (CC BY-SA) or similar; chosen per pack.

Large packs are **downloaded on demand**, one language at a time, so the mobile app stays small.

### 5.2 Language-pack interface
Each pack provides: scripts and fonts, level framework, answer normalizer (variants, accents, width), input helper, reading-aid renderer (furigana / pinyin / stress / harakat), text direction, seed-data loader, and prompt fragments (grammar terminology, exam formats).

---

## 6. AI layer

### 6.1 Principle
The app is a **client of the learner's own AI access**. It never ships or resells API credit, never runs a backend, and never stores AI credentials outside the device's secure storage.

### 6.2 Connection kinds

| Kind | Desktop | Android/iOS | How it works | Status |
|---|---|---|---|---|
| **A. Subscription via official CLI** | ✅ | ❌ | The app runs the vendor's official command-line agent, which the learner has signed into with their subscription: **OpenAI Codex CLI** (ChatGPT plan) and **Claude Code** (Claude Pro/Max). The app calls it in non-interactive mode, passes the prompt, and reads JSON output. Usage counts against the learner's plan. | P0 |
| **B. Free hosted models** | ✅ | ✅ | Providers with a no-cost tier, e.g. **Google Gemini**, **OpenRouter `:free` models**, **Groq**, **Mistral**. Usually needs a **free key** the learner gets once from the provider's site and pastes in; no payment. | P0 |
| **C. Local model** | ✅ | ❌ | Talks to **Ollama** or **LM Studio** on `localhost` (OpenAI-compatible API). The app can detect them, list installed models, and suggest a model sized for the machine. | P0 |
| **D. Bring-your-own API key** | ✅ | ✅ | Optional for power users: pay-as-you-go keys for Claude / OpenAI / Gemini. Off by default. | P2 |
| **E. Phone uses desktop's AI over LAN** | — | ✅ | The Android app pairs with the desktop app on the same Wi-Fi (QR code) and sends AI requests through it, so a phone can use a subscription CLI or local model. Only AI requests travel; learning data stays on each device (not sync). | P2 *(proposed)* |

**Not supported: reverse-engineered "free GPT" projects** (tools that scrape the ChatGPT/Claude websites or share stolen keys). They break the providers' terms, change without warning, can leak the learner's data, and would likely get the app removed from Google Play / the App Store. Only **official clients and official free tiers** are allowed.

> **Mobile implication:** subscription CLIs (kind A) only run on desktop. On Android, a no-API-cost setup means **kind B (free tier with a free key)**, or later kind E. If this does not match what you had in mind, see open question Q1.

### 6.3 Provider abstraction
```ts
interface AIConnection {
  id: string;
  kind: 'cli-codex' | 'cli-claude' | 'free-hosted' | 'local' | 'byok' | 'lan-relay';
  capabilities: { streaming: boolean; jsonMode: boolean; maxContext: number };
  run(task: AITask, input: TaskInput, signal: AbortSignal): AsyncIterable<AIEvent>;
  status(): Promise<ConnectionStatus>;   // ok | not_logged_in | limit_reached | offline | unavailable
}
```
- Each provider's errors map to a common set of **status codes**, which drive F-A3 messages.
- **CLI adapters** (desktop): spawn process with a timeout, no shell interpolation, prompt via stdin, run in a sandboxed temp working directory with tool use / file editing disabled, parse JSON output, detect "not logged in" and "usage limit" from exit code / output.
- **HTTP adapters**: official SDK or REST per provider; local = OpenAI-compatible endpoint.

### 6.4 AI tasks
Each task = a versioned prompt template (`prompts/<task>/<version>.md`) + a JSON Schema for the output + a default "tier" (light / strong).

| Task | Output | Tier |
|---|---|---|
| `generate_exercises` | exercises[] (type, prompt, options, answer, explanation, level, item refs) | light |
| `grade_free_text` | score, verdict, errors[] (span, type, fix, note), corrected text | strong |
| `explain` | markdown explanation + examples | strong |
| `tutor_chat` | reply + corrections[] | strong |
| `generate_passage` | text + glossary + questions | light |
| `mnemonic` | mnemonic + example sentences | light |

### 6.5 Quality rules
- Every structured reply is **validated against its schema**. If it fails: one repair retry, then a clear error. Small local and free models need this most.
- **Objective answers are cross-checked** against bundled dictionary data (readings, meanings, pinyin); questions that disagree are dropped.
- Learners can **report a bad question**; reported questions are hidden from future tests.
- Prompts include the learner's level, support language, and a sample of known words, to control difficulty.
- Request sizes stay small (batches of ~5–10 questions), so free tiers and subscription limits last longer.

### 6.6 Privacy
- No telemetry, analytics or crash reporting by default.
- Free-tier keys are stored in the OS keychain / Android Keystore. CLI logins are owned by the CLI itself; the app never reads them.
- Settings → AI shows, for each connection, where data is sent (e.g. "Requests go to Google; free tiers may be used for training").

---

## 7. Data & storage

- One **SQLite** database per device, in the app's private data directory.
- **Backup/restore:** export everything to a single file (`.jptest-backup`, zipped JSON + media) and import it on any device. This is the only way data moves between devices.
- Schema migrations are versioned and run on startup.

Initial tables:
```
profiles(id, support_lang, created_at)
target_languages(profile_id, lang_code, level, daily_new, daily_reviews)
items(id, lang_code, type, payload_json, level, tags, source)
decks(id, lang_code, name, kind[builtin|user|ai]) · deck_items(deck_id, item_id)
cards(id, item_id, template, fsrs_state_json, due_at, suspended)
reviews(id, card_id, grade, answer, elapsed_ms, reviewed_at)
exercises(id, lang_code, type, payload_json, item_refs, connection_kind, model, prompt_version, flagged)
tests(id, kind[quiz|mock|placement|drill], config_json, created_at) · test_exercises(test_id, exercise_id, ord)
attempts(id, test_id, started_at, finished_at, score_json)
answers(id, attempt_id, exercise_id, response, correct, score, feedback_json)
chat_sessions(id, lang_code, scenario, created_at) · chat_messages(id, session_id, role, content, corrections_json)
ai_connections(id, kind, label, config_json, secret_ref, priority)
settings(key, value_json)
```

---

## 8. Architecture *(proposed)*

**Tauri 2**: one codebase for Windows, macOS, Android (and iOS later). The UI is web (React + TypeScript), the native layer is Rust. No server.

```
┌──────────── UI (React + TypeScript + Vite) ────────────┐
│ Study · Review · Tests · Chat · Dashboard · Settings    │
│ i18n (locale files) · RTL support · reading-aid render  │
└───────────────┬─────────────────────────────────────────┘
                │ Tauri commands / events (typed)
┌───────────────▼─────────────────────────────────────────┐
│ Core (TypeScript, shared): FSRS scheduler, test engine,  │
│ answer normalizers, language packs, AI task orchestrator │
├──────────────────────────────────────────────────────────┤
│ Native (Rust):                                           │
│  · SQLite (tauri-plugin-sql)  · secure storage           │
│  · HTTP client (free hosted, local, LAN relay)           │
│  · CLI runner — desktop only (Codex CLI, Claude Code)    │
│  · TTS / STT bridges          · backup export/import     │
└──────────────────────────────────────────────────────────┘
```

Why Tauri 2 over the alternatives:
- vs **Electron + React Native**: one codebase instead of two, and much smaller installers.
- vs **Flutter**: the web UI makes ruby/furigana, RTL and complex text rendering simple, and the TypeScript core can be tested in Node.

Risk: Tauri mobile is younger than its desktop support. A small Android spike happens in Phase 0 to confirm SQLite, secure storage, TTS and IME input behave before committing.

Repo layout:
```
apps/app          Tauri app (UI + src-tauri)
packages/core     domain, FSRS, test engine (pure TS, unit-tested)
packages/ai       connection adapters, prompts, schemas
packages/langs/*  language packs (ja first)
prompts/          versioned prompt templates
docs/             this spec, ADRs
```

Testing: Vitest (core, normalizers, FSRS), recorded-fixture tests per AI task and adapter, Playwright on the desktop build, a manual Android checklist per release.

---

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Next review card < 100 ms; app cold start < 2 s desktop / < 3 s mid-range Android; AI replies streamed where the connection supports it. |
| Size | Android base APK < 40 MB; language packs downloaded separately. |
| Offline | Everything except new AI generation works offline. |
| Reliability | AI calls time out (default 60 s, configurable) and can be cancelled; failures never lose a test in progress. |
| Accessibility | Keyboard-only review on desktop; screen-reader labels; scalable fonts (important for kanji/hanzi); WCAG AA contrast; dark mode. |
| i18n | All UI strings externalized; RTL layout for Arabic (and Urdu if added). |
| Security | No shell interpolation when running CLIs; secrets only in OS secure storage; network calls only to connections the learner configured. |

---

## 10. Key user flows

1. **First run:** choose support language → choose target language(s) → optional placement test → set up AI (wizard detects installed Codex CLI / Claude Code / Ollama on desktop; on mobile, walks through getting a free key) or "Skip, use offline".
2. **Daily review:** dashboard → "Review (N due)" → answer → grade → next → summary.
3. **Quick quiz:** choose level, topic, types, count → generate (progress, cancelable) → answer → results with explanations → "add missed items to reviews".
4. **AI limit reached mid-quiz:** questions already generated stay usable → banner "Your ChatGPT plan's limit was reached (resets in ~3 h). Switch to Gemini free / Continue with saved questions / Retry later."
5. **Mock exam:** pick exam & level → timed sections → section report → drill suggestion.
6. **Tutor chat:** pick scenario → converse → corrections toggle → save words to deck.
7. **Move to a new device:** Settings → Backup → export file → import on the other device.

---

## 11. Roadmap

| Phase | Scope |
|---|---|
| **0 — Foundation** | Monorepo, CI (Windows/macOS/Android builds), Tauri shell, SQLite + migrations, i18n setup, **Android spike**, AI connection abstraction with: Codex CLI, Claude Code, one free hosted provider (Gemini), Ollama. |
| **1 — MVP (Japanese)** | Japanese pack (N5–N4), item browser, FSRS reviews, quick quiz (F-T1/T2/T7/T8), explain, dashboard, AI status/fallback (F-A3–A5), backup/restore. Desktop + Android. |
| **2 — Testing depth** | Mock exams, placement, weak-area drill, more question types, listening. |
| **3 — Languages** | Remaining packs from §3.1 (Chinese and Spanish first), RTL (Arabic), all UI locales. |
| **4 — Output skills** | Tutor chat, writing review, graded reading, leech mnemonics. |
| **5 — Expansion** | iOS, LAN relay (kind E), BYOK, Anki import/export, voice mode. |

**MVP acceptance criteria**
- Installs and runs on Windows 11, macOS (Apple Silicon) and Android 10+.
- Reviews ≥ 500 N5 items with correct FSRS scheduling across days, fully offline.
- A 10-question N5 quiz generates and grades successfully through: Codex CLI, Claude Code, Gemini free tier, and an Ollama model (desktop); Gemini free tier (Android).
- Usage-limit, logged-out and offline cases each show the right message (tested by simulating each).
- ≥ 95% of generated questions pass schema validation after one repair retry, on the subscription and free hosted connections.
- Backup from desktop restores correctly on Android and the reverse.

---

## 12. Open questions

1. **Mobile AI without any key:** is "get a free key once from Google/OpenRouter and paste it in" acceptable on Android? If not, the only key-free option is the LAN relay to desktop (kind E), which could move from P2 to P1.
2. **Language list:** confirm the 10 languages in §3.1, or swap some (e.g. German, Korean, Vietnamese instead of Bengali/Hindi/Indonesian)?
3. **Subscription CLIs:** is it OK that the desktop app needs Codex CLI / Claude Code installed separately? The setup wizard can detect them and link to their official installers; the app does not bundle them.
4. **Distribution:** Google Play + direct download, Microsoft Store / Mac App Store, or GitHub Releases only? This affects signing and store review (App Store sandboxing can block running external CLIs, so the Mac build may need to ship outside the Mac App Store).
5. **App name & license:** keep "Jptest"? Open source (which license) or closed? The share-alike dictionary data means derived data files must stay CC BY-SA either way.

---

## 13. Decision log

| # | Decision | Date |
|---|---|---|
| D1 | Platforms: desktop (Windows, macOS) + mobile (Android first, iOS later). | 2026-11-28 |
| D2 | No accounts, no sync, no backend; all learning history stays on the device. | 2026-11-28 |
| D3 | Support the ~10 most widely spoken languages (as target and support languages), with Japanese as flagship. | 2026-11-28 |
| D4 | No pay-per-use API by default. AI comes from the learner's existing subscription or free AI services. | 2026-11-28 |
| D5 | Local LLM is desktop-only. | 2026-11-28 |
| D6 | The app enforces no budget; it reports provider limits and connection failures clearly. | 2026-11-28 |
| D7 | Only official clients and official free tiers; no reverse-engineered/scraping "free GPT" projects. | 2026-11-28 |
