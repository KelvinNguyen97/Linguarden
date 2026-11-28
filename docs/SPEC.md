# Product & Technical Specification

> Working title: **Jptest** (rename pending, see §12 Q1)
> Status: **Draft v0.4** · Last updated: 2026-11-28
> v0.4: the app is built on **Google Gemini**, each device has its own AI setup (no desktop↔phone link), and the name check results are in §12.

---

## 1. Vision

A cross-platform, open-source app for **studying and testing any language with AI**. It started with Japanese, and Japanese remains the first language with full built-in content.

The app is **built on Google Gemini**. The learner connects their own Gemini access (a **free Gemini API key** from Google AI Studio, or the **on-device Gemini Nano** on supported Android phones) and **chooses the Gemini model**. Which languages can be studied depends on **what that model can do**. The app checks this instead of shipping a fixed list.

### 1.1 Goals
- G1. Learn: vocabulary, characters, grammar and reading, with AI explanations.
- G2. Retain: spaced repetition (SRS).
- G3. Test: quizzes, placement tests and mock exams, graded and explained.
- G4. Practise output: writing and conversation, corrected by AI.
- G5. Free to use: works on Gemini's free tier; no payment needed.
- G6. Fully on-device: no account, no sync, no backend.
- G7. Offline-first: reviews and saved content work without network or AI.

### 1.2 Non-goals
- User accounts, cloud sync, or any server run by this project.
- Any link between the desktop app and the phone app: each device is set up and used on its own.
- Selling AI access or enforcing budgets.
- AI providers other than Gemini in v1 (the code stays provider-neutral so others *could* be added later, §6.6).
- Handwriting recognition and pronunciation scoring in v1.

---

## 2. Platforms & distribution

| Platform | Priority | AI options |
|---|---|---|
| **Windows** 10/11 | P0 | Gemini API (free key) |
| **macOS** 12+ | P0 | Gemini API (free key) |
| **Android** 8.0+ | P0 | Gemini API (free key); Gemini Nano on supported phones (P1) |
| **iOS** | P2 | Gemini API (free key) |
| Linux | P2 | Gemini API (free key); built by CI, not a test target |

**Distribution: GitHub Releases.**
- **Windows** `.msi`/`.exe`: unsigned at first, so SmartScreen warns ("More info → Run anyway").
- **macOS** `.dmg`: unsigned/unnotarized, so the first launch needs right-click → Open, or System Settings → Privacy & Security → Open Anyway. The README documents both.
- **Android** signed `.apk`: sideloaded with "Install unknown apps".
- In-app "new version available" check against GitHub Releases (P1).

Each install is independent. The learner can optionally move their own data with a **backup file** (§7); no AI settings or keys are included in it.

---

## 3. Languages

### 3.1 Capability-driven, no fixed list
- Any language (BCP 47 tag, e.g. `ja`, `zh-Hans`, `pt-BR`, `vi`) can be a **target language** (studied) or the **explanation language** (used for AI explanations and feedback).
- Before a language is used with AI, the app runs a **language capability check** on the selected Gemini model (§6.4): *Supported*, *Limited* or *Not supported by this model*.
- Changing the model re-checks the languages in use. This matters most for Gemini Nano, which is small and supports fewer languages than the cloud models.

### 3.2 Levels of support

| Level | What you get | Languages |
|---|---|---|
| **Enhanced** (built-in pack) | Offline dictionary/seed content, level framework (JLPT, HSK, CEFR…), input & reading aids, exam formats. | **Japanese** first; more by demand. |
| **AI-only** (generic) | AI-generated decks, quizzes, lessons, chat; generic Unicode handling, RTL detection, CEFR levels, device TTS. | Any language the model supports. |

AI-generated content is saved locally, so it stays available offline.

### 3.3 App interface language
UI strings ship as locale files: English first, other languages via community translations on GitHub.

---

## 4. Functional requirements

Priority: **P0** = MVP, **P1** = next, **P2** = later.

### 4.1 Study
- **F-S1 (P0)** Browse items by level / tag / deck; item page with reading, meaning, examples, audio (device TTS).
- **F-S2 (P0)** "Explain this": AI explanation in the explanation language, at the learner's level.
- **F-S3 (P1)** AI lessons (explanation → examples → mini-quiz).
- **F-S4 (P1)** Graded reading passages; tap a word to see its meaning or add it to a deck.
- **F-S5 (P0)** AI deck builder ("30 A1 Spanish food words").
- **F-S6 (P2)** Import text / subtitles → vocabulary.

### 4.2 Spaced repetition
- **F-R1 (P0)** FSRS review queue. **F-R2 (P0)** Typed answers, fuzzy matching, input helpers (romaji→kana).
- **F-R3 (P0)** Daily limits. **F-R4 (P1)** Leech mnemonics. **F-R5 (P2)** Anki / CSV import & export.

### 4.3 Testing
- **F-T1 (P0)** Quick quiz → AI generates → instant grading with explanations.
- **F-T2 (P0)** Multiple choice, cloze, reading, meaning, translation (AI-graded).
- **F-T3 (P1)** Reordering, particle/preposition choice, listening, error correction, conjugation.
- **F-T4 (P1)** Mock exams. **F-T5 (P1)** Placement test. **F-T6 (P1)** Weak-area drill.
- **F-T7 (P0)** Every answer is explained; free text gets a corrected version.
- **F-T8 (P0)** Generated questions are saved and can be retaken offline.

### 4.4 Conversation & writing (P1)
Tutor chat with scenarios and a corrections toggle; writing review. Voice mode P2.

### 4.5 Progress
- **F-P1 (P0)** Dashboard per target language. **F-P2 (P1)** Per-skill breakdown, test history.

### 4.6 AI connection (Gemini)
- **F-A1 (P0)** Setup wizard: "Get a free Gemini key". It opens Google AI Studio in the browser, the learner creates a key and pastes it in. The key is stored in the OS keychain / Android Keystore.
- **F-A2 (P0)** **Model picker**: lists the Gemini models available to that key (from the Gemini API model list), with notes such as "fast / free tier", "best quality". On supported Android phones, **Gemini Nano (on-device, offline)** also appears (P1).
- **F-A3 (P0)** "Test connection": a tiny request plus the language check for the learner's languages.
- **F-A4 (P0)** **Clear status messages**: daily/minute limit reached (with reset time; Gemini daily quotas reset at midnight Pacific time), invalid or revoked key, no network, Gemini unavailable, model retired, Gemini Nano not available on this phone, **language not supported by this model**. Each message offers next steps: retry later, pick another model, fix key, or continue offline.
- **F-A5 (P0)** With no working AI, SRS and saved content keep working; AI buttons show why they're disabled.
- **F-A6 (P0)** Privacy notice during setup: on the free tier, **Google may use prompts and responses to improve its products** (Google states this does not apply when billing is enabled). The learner must accept the notice before finishing setup.

---

## 5. Content & Enhanced packs
- **Japanese seed data:** JMdict, KANJIDIC2, KanjiVG (CC BY-SA); Tatoeba sentences (CC BY). Credited in About and `DATA_LICENSES.md`.
- Packs are downloaded on demand.
- Pack interface: scripts & fonts, level framework, answer normalizer, input helper, reading-aid renderer, text direction, seed loader, prompt fragments. AI-only languages use a generic pack.

---

## 6. AI layer (Gemini)

### 6.1 Access paths

| Path | Platforms | How | Notes |
|---|---|---|---|
| **Gemini API, free tier** | all | Learner's own key from Google AI Studio; HTTPS calls to the Gemini API. | Rate-limited per project (requests/minute, tokens/minute, requests/day; numbers vary by model and change over time, so the app reads errors instead of hard-coding limits). Free-tier data may be used by Google (F-A6). |
| **Gemini API, paid tier** | all | Same key after the learner enables billing in Google AI Studio. Nothing changes in the app. | Higher limits; data not used for training. The learner's own choice. |
| **Gemini Nano (on-device)** | Android (supported devices) | Android's built-in model via AICore / ML Kit GenAI. | Free, offline, private; small model, so the language check decides what it can handle; only some phones. P1. |

**Not used:** Gemini CLI with a Google login. Google ended Gemini CLI service for individual and Google AI Pro/Ultra plans on **2026-06-18**, so subscription-based access through the CLI is no longer an option. The consumer Gemini app subscription can't be used by third-party apps.

### 6.2 Integration
- Use Google's official **Gen AI SDK** (`@google/genai`) from the TypeScript core, or plain REST if the SDK doesn't run in the mobile webview. Decided in the Phase 0 spike.
- **Structured output**: Gemini's JSON-schema response mode for every task that returns data.
- **Streaming** for explanations, lessons and chat.
- **Error mapping:** HTTP 429 / `RESOURCE_EXHAUSTED` → *limit reached*; 400/403 key errors → *invalid key*; 5xx/`UNAVAILABLE` → *Gemini unavailable* (one automatic retry with backoff); network failure → *offline*.
- **Token thrift for free tier:** small batches (5–10 questions per request), short system prompts, cached reusable instructions where supported, and generated content is saved and reused.

### 6.3 AI tasks
Versioned prompts (`prompts/<task>/<version>.md`) + JSON Schemas:
`generate_exercises`, `grade_free_text`, `explain`, `build_deck`, `tutor_chat`, `generate_passage`, `mnemonic`, `language_check`.

### 6.4 Language capability check
Run on first use of a language with a model, after a model change, or on "Re-check". Cached per **(model, language, role)**.
1. **Ask (in English):** "Can you read, write and explain grammar in *{language}*?" → `{ can_read, can_write, can_explain, confidence, notes }`.
2. **Probe** with three tiny tasks: write two sentences, translate one English sentence, answer a question written in the language.
3. **Verify offline:** valid JSON, **script detection** (Unicode ranges), **language identification** with an offline detector (e.g. CLD3 / `franc`).
4. **Result:**
   - *Supported*: the model says yes and all probes pass.
   - *Limited*: partial pass; usable with a warning.
   - *Not supported*: AI is disabled for that language, with "{Model} can't work in {language}. Try another model."

### 6.5 Quality & privacy
- Schema validation on every structured reply; one repair retry, then a clear error.
- Objective answers cross-checked against pack data (Enhanced languages).
- Report-bad-question button.
- No telemetry. The key never leaves the device except in requests to Google. Backups never contain the key.

### 6.6 Keeping the door open
All AI calls go through a small internal `AIProvider` interface (`listModels`, `status`, `run`) with one implementation: **Gemini** (API + Nano). Adding another provider later (e.g. a local Gemma model via Ollama on desktop) would only mean writing a new implementation, not touching app features. Nothing beyond Gemini is planned for now.

---

## 7. Data & storage
- One **SQLite** database per device; versioned migrations.
- **Backup/restore** (optional, manual): single file with learning data; excludes the API key and AI settings.

```
profiles(id, ui_locale, explanation_lang, created_at)
target_languages(profile_id, lang_tag, level, daily_new, daily_reviews)
items(id, lang_tag, type, payload_json, level, tags, source[pack|ai|user])
decks · deck_items · cards(id, item_id, template, fsrs_state_json, due_at, suspended)
reviews(id, card_id, grade, answer, elapsed_ms, reviewed_at)
exercises(id, lang_tag, type, payload_json, item_refs, model, prompt_version, flagged)
tests · test_exercises · attempts · answers · chat_sessions · chat_messages
ai_settings(model, access[api|nano], key_ref)                 -- single row
language_checks(model, lang_tag, role, result, details_json, checked_at)
settings(key, value_json)
```

---

## 8. Architecture *(proposed)*

**Tauri 2**: one codebase for Windows, macOS, Android (iOS later); React + TypeScript UI, Rust native layer, no server.

```
UI (React + TS) ──► Core (TS): FSRS, test engine, packs, AI tasks, language check
                         │
                         ├─ AIProvider: Gemini API (HTTPS) · Gemini Nano (Android bridge)
                         │
Native (Rust/Kotlin): SQLite · keychain/Keystore · HTTP · TTS · AICore bridge (Android)
```

Repo layout: `apps/app` (Tauri), `packages/core`, `packages/ai`, `packages/packs/*` (ja first), `prompts/`, `docs/`.

Phase 0 Android spike checks: SQLite, Keystore, TTS, IME input, Gemini API from the webview, and an AICore plugin prototype.

CI: GitHub Actions builds Windows, macOS and Android artifacts for GitHub Releases. Tests: Vitest (core), recorded Gemini fixtures (no live calls in CI), Playwright (desktop), manual Android checklist.

---

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Next card < 100 ms; cold start < 2 s desktop / < 3 s mid-range Android; streamed AI output. |
| Size | Android APK < 40 MB; packs downloaded separately. |
| Offline | Everything except new AI generation works offline (and AI too with Gemini Nano). |
| Free-tier friendliness | A typical day (reviews + one 10-question quiz + a few explanations) fits comfortably within free-tier limits. |
| Reliability | Cancellable AI calls with timeout; a test in progress is never lost. |
| Accessibility | Keyboard-only review on desktop, screen-reader labels, scalable fonts, WCAG AA, dark mode. |
| i18n | Externalized UI strings; RTL support. |
| Security | Key only in OS secure storage; network calls only to Google's Gemini endpoint (and GitHub for update checks). |

---

## 10. Key user flows
1. **First run:** UI language → explanation language → target language(s) → "Connect Gemini" (open AI Studio → paste key, or choose Gemini Nano if available) → pick model → privacy notice → language check → optional placement test. Or "Skip, offline only".
2. **Daily review** → due cards → summary.
3. **Quick quiz** → generate → answer → results → add misses to reviews.
4. **Free-tier limit reached:** generated questions stay usable → "You've reached today's free Gemini limit. It resets at {local time}. Try a lighter model, or continue with saved questions."
5. **Language not supported:** learner adds Amharic while on Gemini Nano → check fails → "Gemini Nano can't work in Amharic. Switch to a Gemini cloud model?"
6. **Backup** (optional) → restore on another device → connect Gemini there separately.

---

## 11. Roadmap

| Phase | Scope |
|---|---|
| **0 — Foundation** | Monorepo, CI + GitHub Releases, Tauri shell, SQLite, i18n, Android spike, Gemini API client + error mapping, model picker, language check. |
| **1 — MVP** | Japanese Enhanced pack (N5–N4) + generic pack, AI deck builder, FSRS reviews, quick quiz, explain, dashboard, status messages, backup/restore. Windows, macOS, Android. |
| **2 — Testing depth** | Mock exams, placement, weak-area drill, more question types, listening. |
| **3 — On-device** | Gemini Nano on supported Android phones. |
| **4 — Output skills** | Tutor chat, writing review, graded reading, mnemonics. |
| **5 — Expansion** | More Enhanced packs, iOS, Anki import/export, voice, UI translations. |

**MVP acceptance criteria**
- Installs from GitHub Releases on Windows 11, macOS (Apple Silicon), Android 10+.
- ≥ 500 N5 items reviewed with correct FSRS scheduling, fully offline.
- With a **free-tier Gemini key**: 10-question quiz generated and graded on desktop and Android; an AI-only language (e.g. Spanish) works end-to-end.
- Limit-reached, invalid-key, offline and unsupported-language cases each show the right message.
- Backup restores across devices without carrying the key.

---

## 12. Open questions & notes

### 12.1 App name: "Glossa" check (2026-11-28)
Result: **not recommended as-is.** This is a quick search, not legal advice.
- **Registered US trademark "GLOSSA"** (Reg. No. 7033617, Serial 90741510), owned by Stichting Linguistics in Open Access, covering **Class 9 (software)** and **Class 41 (language education)**, reported active. These are the same areas as this app, so this is the main risk.
- **Existing apps with the same or similar name:** "Glossa" (Android vocabulary app, JCharisTech), "Glossa" (Modern Greek tutor, iOS), "Glossa – AI Church Translation" (iOS), **"Glosa: Learn Any Language"** (an AI language-learning app, iOS), and the well-known **Glossika**.
- GitHub: no notable repo named exactly `glossa` was found, so the repo name itself is free.
- **Options:** (a) choose a different coined name (recommended), (b) a compound such as "Glossa Lab" (lower but not zero risk, given the trademark covers the same field).

**Q1.** Pick a new name, or should I propose and check a shortlist of coined names?

### 12.2 License
Code: **MIT** (D12). Bundled data keeps its own licenses (CC BY-SA / CC BY), shipped as separate files with attribution.

---

## 13. Decision log

| # | Decision | Date |
|---|---|---|
| D1 | Platforms: Windows, macOS, Android; iOS later. | 2026-11-28 |
| D2 | No accounts, no sync, no backend; data stays on device. | 2026-11-28 |
| D3 | ~~Fixed list of 10 languages~~ → superseded by D9. | 2026-11-28 |
| D4 | No pay-per-use API required; free tier must be enough. | 2026-11-28 |
| D5 | ~~Local LLM desktop-only~~ → superseded by D13 (Gemini only). | 2026-11-28 |
| D6 | No budget enforcement; clear messages on limits and failures. | 2026-11-28 |
| D7 | Only official clients/services; no scraping or reverse-engineered tools. | 2026-11-28 |
| D8 | One AI provider; learner picks the model. | 2026-11-28 |
| D9 | Any language; availability decided per model by a capability check. | 2026-11-28 |
| D10 | Distribution via GitHub Releases. | 2026-11-28 |
| D11 | Rename the app (name TBD; "Glossa" has trademark conflict, §12.1). | 2026-11-28 |
| D12 | Code license MIT; data keeps its own licenses. | 2026-11-28 |
| D13 | AI provider is **Google Gemini**: Gemini API (learner's free key) on all platforms, Gemini Nano on supported Android. | 2026-11-28 |
| D14 | Desktop and mobile are independent: no relay or AI sharing between devices. | 2026-11-28 |
