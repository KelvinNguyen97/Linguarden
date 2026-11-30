# Linguarden: Product & Technical Specification

> **Linguarden** (lingua + garden: "a garden where languages grow"), an open-source app for studying and testing languages with AI.
> Status: **Draft v0.7** · Last updated: 2026-11-29
> v0.7: name decided: **Linguarden** (replaces Parlavo after a name conflict). v0.6: desktop first (Windows, macOS); mobile moved to a later phase.

---

## 1. Vision

A desktop app that **anyone can download and immediately use** to study and test any language with AI. No account, no setup. It started with Japanese, and Japanese remains the first language with full built-in content.

AI comes in three layers, cheapest first:
1. **Ready-made content** downloaded with each language (decks, question banks, explanations), generated ahead of time with AI. Covers most daily study, with no live AI and no network needed.
2. **Built-in cloud AI** (Google Gemini), provided by the project through Firebase with a fair daily allowance and hard cost caps. Works with no key or login.
3. **Own Gemini key** (optional): learners who want more than the daily allowance paste a free key from Google AI Studio.

### 1.1 Goals
- G1. Learn: vocabulary, characters, grammar, reading, with AI explanations.
- G2. Retain: spaced repetition (FSRS).
- G3. Test: quizzes, placement tests, mock exams, graded and explained.
- G4. Practise output: writing and conversation, corrected by AI.
- G5. Zero setup: download → choose languages → start.
- G6. On-device data: no account, no sync; learning history stays on the computer.
- G7. Offline-first: reviews and ready-made content work without network.
- G8. Sustainable cost: the project's AI spend has a hard cap; the app keeps working when it's reached.

### 1.2 Non-goals (for now)
- Mobile apps: Android and iOS are planned for **after** the desktop release (§11, Phase 6).
- User accounts, cloud sync, or any learner data on a server.
- AI providers other than Google Gemini.
- A custom backend server (only Google-managed Firebase services).
- Handwriting recognition, pronunciation scoring.

---

## 2. Platforms & distribution

| Platform | Priority | Channel |
|---|---|---|
| **Windows** 10/11 (x64, arm64) | **P0** | GitHub Releases: `.msi` / `.exe` |
| **macOS** 12+ (Apple Silicon, Intel) | **P0** | GitHub Releases: `.dmg` (universal) |
| Linux | P2 | GitHub Releases: `.AppImage` / `.deb` (built by CI, not a test target) |
| Android | Later (Phase 6) | Google Play + APK |
| iOS | Later | App Store |

- Builds are **unsigned at first**. The README documents first launch:
  - **Windows:** SmartScreen → "More info" → "Run anyway".
  - **macOS:** after copying to Applications, run `xattr -dr com.apple.quarantine /Applications/Linguarden.app` once, or open it, then System Settings → Privacy & Security → "Open Anyway". Builds are ad-hoc signed so Apple Silicon does not report them as "damaged".
  - Optional later: Windows code-signing certificate, Apple Developer ID notarization.
- **Auto-update** via the Tauri updater, reading signed update manifests from GitHub Releases (P1).

---

## 3. Languages

### 3.1 Capability-driven
- Any language (BCP 47 tag) can be a **target language** or the **explanation language**.
- Availability for live AI is decided by a **language capability check** of the Gemini model (§6.5), pre-computed by the content pipeline and shipped as a small table.

### 3.2 Levels of support

| Level | What you get | Languages |
|---|---|---|
| **Enhanced** | Bundled dictionary data + ready-made packs for all levels; level framework (JLPT…); input & reading aids (furigana, romaji→kana). | **Japanese** first. |
| **Ready-made** | Ready-made packs (decks, quizzes, explanations), generic Unicode handling, CEFR levels. | Added over time, by demand. |
| **Live AI only** | Generated on demand by Gemini; saved locally after first use. | Any language Gemini supports. |

### 3.3 App interface language
Locale files, English first; community translations via GitHub.

---

## 4. Functional requirements

Priority: **P0** = MVP, **P1** = next, **P2** = later.

### 4.1 Study
- **F-S1 (P0)** Browse items by level / tag / deck; item page with reading, meaning, examples, audio (OS text-to-speech).
- **F-S2 (P0)** "Explain this": ready-made explanation if available, otherwise live AI.
- **F-S3 (P1)** Lessons. **F-S4 (P1)** Graded reading with tap-to-look-up.
- **F-S5 (P0)** AI deck builder ("30 A1 Spanish food words").
- **F-S6 (P2)** Import text / subtitles.

### 4.2 Spaced repetition
- **F-R1 (P0)** FSRS review queue. **F-R2 (P0)** Typed answers, fuzzy matching, input helpers.
- **F-R3 (P0)** Daily limits. **F-R4 (P1)** Leech mnemonics. **F-R5 (P2)** Anki / CSV import & export.
- **F-R6 (P0)** Full keyboard control of reviews (1–4 to grade, Enter to reveal, etc.).

### 4.3 Testing
Full design: **[EXAM_FORMATS.md](EXAM_FORMATS.md)**.
- **F-T1 (P0)** **Exam-style quiz**: questions follow the best-known test of the target language (JLPT for Japanese; HSK, TOEIC/IELTS, TOPIK, DELE, DELF… for others; generic CEFR otherwise).
- **F-T2 (P0)** Default **10 questions**; question types are **picked at random** from those the real test uses at that level, weighted by how common each is.
- **F-T3 (P0)** **Question sets**: a passage, notice or dialogue can carry several questions (e.g. a JLPT 中文 passage with 3 questions), counted within the 10.
- **F-T7b (P0)** Every option gets an explanation: why the right answer is right, and why each wrong answer is wrong.
- **F-T10 (P0)** **Listening tab** (separate from quizzes): 5 questions per session; dialogue text is generated but hidden, played with text-to-speech in different voices; the learner answers like the real test, then sees the answer, transcript and explanations. See EXAM_FORMATS.md §9.
- **F-T9 (P0)** Questions come from the ready-made bank first; new sets are generated live by Gemini and **verified** (schema, level, dictionary, blind solve) before being shown.
- **F-T4 (P1)** Mock exams with all sections, real counts and timing. **F-T5 (P1)** Placement test. **F-T6 (P1)** Weak-area drill. 
- **F-T7 (P0)** Every answer explained. **F-T8 (P0)** Everything generated is saved and reusable offline.

### 4.4 Conversation & writing (P1)
Tutor chat with scenarios and corrections toggle; writing review. Voice mode P2.

### 4.5 Progress
- **F-P1 (P0)** Dashboard per target language. **F-P2 (P1)** Per-skill breakdown and test history.

### 4.6 AI behaviour
- **F-A1 (P0)** AI works right after install. No key or login.
- **F-A2 (P0)** Routing per request: ready-made content → own key (if set) → built-in cloud AI.
- **F-A3 (P0)** Daily allowance of built-in AI actions per install (e.g. 30/day, tunable via Firebase Remote Config), shown as a small meter. Ready-made content doesn't count.
- **F-A4 (P0)** Clear messages: allowance used up (refreshes tomorrow), AI busy for everyone (project cap reached), offline, language not supported. Each message links to offline alternatives and to "Use your own free Gemini key".
- **F-A5 (P0)** With no AI available, the app stays fully usable with ready-made and saved content.
- **F-A6 (P0)** One-time privacy notice: what is sent to Google and why.
- **F-A7 (P1)** Settings → AI → **"Use my own Gemini key"** (free from Google AI Studio; stored in the OS keychain; removes the allowance limit; uses the learner's own Google limits).
- **F-A8 (P0)** **Choose your AI provider** (Settings → AI). One active at a time; Built-in Gemini is the default:
  - **ChatGPT plan** via the official **Codex CLI** (`codex`), signed in with the learner's ChatGPT account.
  - **Claude plan** via the official **Claude Code CLI** (`claude`), signed in with the learner's Claude account.
  - **Local model** via **Ollama** or **LM Studio** on this computer (offline, free).
  - **Own Gemini key** (F-A7).
- **F-A9 (P0)** **Minimal setup**: the app **auto-detects** installed CLIs, their sign-in state, and a running Ollama/LM Studio (with its installed models) when the settings page opens. Typical cases need one click:
  - *installed and signed in* → "Use";
  - *installed, not signed in* → "Sign in" (runs the CLI's own login, which opens the browser);
  - *not installed* → "Install" shows the one official install command with a copy button, then re-detects automatically.
  - The model list comes from the provider; a sensible default is preselected.
  - **Local model**: both **Ollama** (default `localhost:11434`) and **LM Studio** (its local server, default `localhost:1234`, OpenAI-compatible API) are detected. If both are running, the learner picks one; the model list comes from the chosen app. If LM Studio is open but its server is off, the app says how to start it (Developer tab → start server). Custom addresses can be entered under "Advanced".
- **F-A10 (P0)** When a personal provider is active, the Linguarden daily allowance doesn't apply; the provider's own limits do, with the same clear messages (limit reached, signed out, not running).

---

## 5. Content

### 5.1 Ready-made content packs
- Generated ahead of time by `tools/content-gen`: bulk Gemini calls → validation (schema + dictionary cross-check + language ID) → static JSON packs.
- Per language × level: decks, question bank (several hundred questions per level), grammar explanations, model answers.
- Published as **static files on GitHub Releases** (free hosting, no server); downloaded on demand with checksum verification.
- Bad-item reports go to GitHub Issues (prefilled from the app); fixes ship in the next pack version.

### 5.2 Bundled data & licenses
- **Japanese:** JMdict, KANJIDIC2, KanjiVG (CC BY-SA); Tatoeba sentences (CC BY). Credited in About and `DATA_LICENSES.md`.
- Generated packs: **CC BY-SA**.

### 5.3 Pack interface
Scripts & fonts, level framework, answer normalizer, input helper, reading-aid renderer, text direction, seed loader, prompt fragments.

---

## 6. AI layer

### 6.1 Routing
```
request ─► ready-made pack has it? ──yes──► use it (free, offline)
             │ no
             ▼
         personal provider active? ──yes──► Codex CLI / Claude Code CLI / Ollama·LM Studio / own Gemini key
             │ no
             ▼
         allowance left & online? ──yes──► built-in Gemini via Firebase AI Logic
             │ no
             ▼
         friendly message + offline alternatives + "use your own key"
```
Everything generated live is saved locally.

### 6.2 Built-in cloud AI: Firebase AI Logic
- Firebase AI Logic **web SDK** in the app's webview calls the Gemini Developer API; no Gemini key ships in the app.
- **Abuse protection on desktop is weaker than on mobile.** Firebase App Check's strong attestation (Play Integrity, App Attest) exists only for mobile. On desktop, the options are reCAPTCHA Enterprise or a custom App Check provider, which a determined person could get around. So the main protection is **hard limits**, so that abuse can only use up the shared quota and can never create unexpected cost:
  1. Google Cloud **API quota caps** (requests per day/minute) on the project.
  2. **Budget alerts** and a monthly spend ceiling (Q2).
  3. **Per-install allowance** in the app (F-A3).
  4. App Check (reCAPTCHA Enterprise or custom provider), as validated in the Phase 0 spike.
- Cheapest suitable model per task (e.g. Flash-Lite for question generation), small batches, compact prompts.
- **Error mapping:** quota exhausted → "AI busy for everyone"; App Check failure → "built-in AI unavailable"; network → offline; 5xx → one retry with backoff.

### 6.3 Own key (optional)
- Official Google Gen AI SDK (`@google/genai`) with the learner's key.
- Key stored in the OS keychain (Windows Credential Manager / macOS Keychain); never in backups or logs.
- Errors: 429 → "your Gemini limit reached (resets at midnight Pacific time)"; 400/403 → "key invalid".

### 6.4 AI tasks
Versioned prompts (`prompts/<task>/<version>.md`) + JSON Schemas, shared by the app and the content pipeline:
`generate_question_set` (one prompt card per exam question type), `verify_question_set` (blind solve), `grade_free_text`, `explain`, `build_deck`, `tutor_chat`, `generate_passage`, `mnemonic`, `language_check`.
Gemini structured output (JSON schema) for data tasks; streaming for explanations and chat.

### 6.5 Language capability check
Run by the content pipeline for each Gemini model in use. The app ships the result table and re-checks live only when a learner uses a language not in the table.
1. Ask in English whether the model can read / write / explain the language.
2. Probe with three tiny tasks (write, translate, answer).
3. Verify: script detection + offline language ID (CLD3 / `franc`).
4. Result: *Supported* / *Limited* (warning) / *Not supported* (AI disabled for that language, ready-made content still usable).

### 6.6 Quality & privacy
- Schema validation on every structured reply; one repair retry.
- Dictionary cross-check for objective answers (Enhanced languages).
- Only the request text goes to Google; no learner ID, no history. No analytics.

---

## 7. Data & storage
- One **SQLite** database in the OS app-data folder; versioned migrations.
- Manual **backup/restore** to a single file (learning data only; never the key).

```
profiles(id, ui_locale, explanation_lang, created_at)
target_languages(profile_id, lang_tag, level, daily_new, daily_reviews)
items(id, lang_tag, type, payload_json, level, tags, source[pack|ai|user])
decks · deck_items · cards(id, item_id, template, fsrs_state_json, due_at, suspended)
reviews(id, card_id, grade, answer, elapsed_ms, reviewed_at)
question_sets(id, exam, level, type, stimulus_json, source[pack|live], model, prompt_version, verified_at, flagged)
questions(id, set_id, ord, prompt_json, options_json, answer, explanation_json, item_refs)
quiz_runs · quiz_answers · chat_sessions · chat_messages      -- see EXAM_FORMATS.md §7
packs(lang_tag, level, version, checksum, installed_at)
ai_usage(date, builtin_requests)
language_checks(model, lang_tag, role, result, checked_at)
settings(key, value_json)
```

---

## 8. Architecture

**Tauri 2** desktop app: React + TypeScript UI, Rust native layer. Small installers (~10–20 MB), native webview, and the same stack can target mobile later.

```
UI (React + TS + Vite)
  │
Core (TS): FSRS (ts-fsrs), test engine, packs, AI router, language-check table
  │   ├─ Pack loader (GitHub Releases + checksums)
  │   ├─ Built-in AI (Firebase AI Logic web SDK + App Check + Remote Config)
  │   └─ Own-key AI (@google/genai)
  │
Native (Rust): SQLite (tauri-plugin-sql) · OS keychain · TTS · updater · file dialogs

tools/content-gen (Node): Gemini bulk → validate → JSON packs → GitHub Releases
```

Repo layout:
```
apps/desktop          Tauri app (UI + src-tauri)
packages/core         domain, FSRS, test engine (pure TS, unit-tested)
packages/ai           AI router, Firebase + own-key clients, schemas
packages/packs/ja     Japanese Enhanced pack logic
prompts/              versioned prompt templates
tools/content-gen     content pipeline
docs/                 spec, decisions
```

**Phase 0 spike must confirm:** Firebase AI Logic web SDK and App Check working inside the Tauri webview on Windows (WebView2) and macOS (WKWebView), given its custom origin (`tauri://` / `http://tauri.localhost`). Fallback: call the Gemini API through Firebase from the Rust side, with a custom App Check provider.

Testing: Vitest (core), recorded AI fixtures (no live calls in CI), Playwright against the desktop build, manual checklist per release on Windows 11 and macOS.

CI: GitHub Actions builds Windows and macOS (and Linux) installers and publishes them to GitHub Releases on tag.

---

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| Time to first study | ≤ 60 s from first launch to first review/quiz. |
| Performance | Next card < 100 ms; cold start < 2 s; streamed AI output. |
| Size | Installer < 25 MB; packs downloaded per language/level. |
| Offline | Reviews, ready-made quizzes, saved content work offline. |
| Cost | Hard monthly cap on project AI spend; app keeps working when reached. |
| Accessibility | Full keyboard use, screen-reader labels, scalable fonts, WCAG AA, dark mode. |
| i18n | Externalized UI strings; RTL support. |
| Security | Own key only in OS keychain; network calls only to Google (Gemini/Firebase) and GitHub (packs, updates). |

---

## 10. Key user flows
1. **First run:** download from GitHub → open (first-launch step) → choose UI & explanation language → target language & level → pack downloads → start. One privacy notice.
2. **Daily review** → keyboard-driven → summary.
3. **Quick quiz** → ready-made bank → explanations → misses added to reviews.
4. **Custom quiz / explain / deck builder** → built-in AI (counts against allowance) → saved.
5. **Allowance used up** → message → offline alternatives or "use your own free Gemini key".
6. **Backup / restore** to a file.

---

## 11. Roadmap

| Phase | Scope |
|---|---|
| **0 — Foundation & spike** | Monorepo, CI with Windows/macOS builds to GitHub Releases, Tauri shell, SQLite + migrations, i18n. **Spike:** Firebase AI Logic + App Check in Tauri webview. Firebase project with quota caps and budget alerts. |
| **1 — Content pipeline** | `tools/content-gen`, validation, pack format, **Japanese N5–N4** packs. |
| **2 — MVP (desktop)** | Item browser, FSRS reviews, quick quiz (pack + live), explain, deck builder, AI router + allowance, status messages, dashboard, backup/restore. |
| **3 — Testing depth** | Mock exams, placement, weak-area drill, more question types, listening. |
| **4 — More languages & own key** | Ready-made packs for more languages; own-key option; auto-update. |
| **5 — Output skills** | Tutor chat, writing review, graded reading, mnemonics. |
| **6 — Mobile** | Android (Google Play, Play Integrity App Check, optional Gemini Nano), then iOS. |

**MVP acceptance criteria**
- Installs from GitHub Releases on Windows 11 and macOS (Apple Silicon) following README steps.
- First review reached in ≤ 60 s, no key or login.
- Japanese N5: ≥ 500 items and ≥ 300 validated questions, fully usable offline.
- Custom quiz via built-in Gemini works; allowance and project quota cap are enforced.
- Allowance-used-up, project-cap-reached and offline cases show the right messages, and ready-made content keeps working.

---

## 12. Open questions & notes

### 12.1 Name: Linguarden ✅ (checked 2026-11-29)
- Checked: exact-name web search, App Store / Google Play, trademark listings, GitHub users/orgs and repos, npm / PyPI / crates.io, and look-alike spellings ("Lingua Garden", "LinguaGarden"). Nothing found.
- **Still to do before the first public release:**
  - Register a domain (e.g. `linguarden.com` / `linguarden.app`) if wanted.
  - Run official trademark searches on USPTO, EUIPO and WIPO Global Brand Database (classes 9 and 41).
  - Rename the GitHub repo `Jptest` → `linguarden` (Settings → Repository name; old links redirect).
- Previous choice **Parlavo** was dropped: "Parlavoy" (parlavoy.com) is a nearly identical AI language-learning product, and the `parlavo` GitHub organization is taken.

### 12.2 Cost & funding
**Q1.** Built-in AI tier:
- (a) **Free tier** (Spark): €0, but the limit is shared by all users and Google may use requests to improve its products.
- (b) **Paid tier with a monthly cap** you choose.
- (c) Either of these, plus a donations link (GitHub Sponsors / Ko-fi).

Recommendation: (a) during beta, then (b) + (c) if usage grows.

### 12.3 License
Code: **MIT**. Ready-made packs and bundled data: CC BY-SA / CC BY, as separate files with attribution.

---

## 13. Decision log

| # | Decision | Date |
|---|---|---|
| D2 | No accounts, no sync; learning data stays on device. No custom backend; Google-managed Firebase allowed. | 2026-11-28 |
| D6 | Clear messages on limits and failures. | 2026-11-28 |
| D7 | Only official services; no scraping/reverse-engineered tools. | 2026-11-28 |
| D9 | Any language; live-AI availability decided by a capability check. | 2026-11-28 |
| D12 | Code license MIT; data and packs keep their own licenses. | 2026-11-28 |
| D13 | AI is Google Gemini only. | 2026-11-28 |
| D15 | Zero setup: no key or login needed; own key optional. | 2026-11-28 |
| D16 | Built-in AI via the project's Firebase AI Logic, with hard caps and per-install allowance. | 2026-11-28 |
| D17 | Ready-made content packs generated ahead of time, served from GitHub Releases. | 2026-11-28 |
| D19 | **Desktop first** (Windows, macOS) via GitHub Releases; mobile moved to Phase 6. | 2026-11-29 |
| D20 | ~~App name: Parlavo~~ → dropped after the Parlavoy conflict. | 2026-11-29 |
| D21 | App name: **Linguarden**. | 2026-11-29 |
| D23 | Listening is a separate tab: 5 questions per session, hidden script played with text-to-speech. Every quiz option gets its own explanation. | 2026-11-29 |
| D26 | UI follows Apple's Liquid Glass design language (floating glass sidebar, glass control capsules, concentric corners, system vibrancy on macOS / Mica on Windows) instead of design/mockups.html. Lucide icons; no Apple assets. | 2026-11-29 |
| D28 | Phase 5: tutor chat (role-play scenarios, corrections, new words), writing review, graded reading and memory aids, using the active AI provider and study track. | 2026-11-29 |
| D27 | Phase 4: study tracks for 15 languages (JLPT, TOEIC, HSK, TOPIK, CEFR-style); update notifications via GitHub Releases (signed in-app install optional later). | 2026-11-29 |
| D25 | Desktop users can switch the AI provider to their ChatGPT plan (Codex CLI), Claude plan (Claude Code CLI) or a local model (Ollama / LM Studio), with auto-detection and one-click setup. Built-in Gemini stays the default. CLI terms of use to be verified in Phase 0. | 2026-11-29 |
| D24 | **Accepted.** Listening voices: Qwen3-TTS pre-rendered for ready-made packs; Kokoro / MeloTTS on-device via sherpa-onnx for live questions; OS voices as fallback (see TTS.md). | 2026-11-29 |
| D22 | Quizzes follow the question types of each language's best-known exam (JLPT first); 10 questions, random types, multi-question sets; original questions only. | 2026-11-29 |

*(Earlier decisions D1, D3–D5, D8, D10, D11, D14, D18 were replaced by the ones above.)*
