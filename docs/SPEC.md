# Product & Technical Specification

> Working title: **Jptest** (rename pending, see §12.1)
> Status: **Draft v0.5** · Last updated: 2026-11-28
> v0.5: **zero-setup AI for everyone**. Learners no longer bring a key; the app supplies AI itself through built-in content, on-device Gemini Nano, and the project's own Gemini access via Firebase. See §6 and decisions D15–D18.

---

## 1. Vision

A cross-platform, open-source app that **anyone can install and immediately use** to study and test languages with AI. **No account, no key, no setup.** It started with Japanese, and Japanese remains the first language with full built-in content.

AI comes from three layers, cheapest first:
1. **Ready-made content** shipped with the app (decks, question banks, explanations), generated ahead of time with AI. Most daily study needs no live AI at all.
2. **On-device AI** (Gemini Nano) on phones that have it: free, offline, private.
3. **Cloud AI** (Google Gemini) provided **by the project** through Firebase, protected against abuse and capped so costs can't run away.

### 1.1 Goals
- G1. Learn: vocabulary, characters, grammar and reading, with AI explanations.
- G2. Retain: spaced repetition (SRS).
- G3. Test: quizzes, placement tests and mock exams, graded and explained.
- G4. Practise output: writing and conversation, corrected by AI.
- G5. **Zero setup**: install → choose languages → start. No key, no login.
- G6. On-device data: no account, no sync; learning history stays on the device.
- G7. Offline-first: reviews and ready-made content work without network.
- G8. Sustainable cost: the project's AI spend has a hard cap; the app degrades gracefully when the cap is reached.

### 1.2 Non-goals
- User accounts, cloud sync, or storing learner data on any server.
- Any link between desktop and phone.
- AI providers other than Google Gemini.
- A custom backend server written and run by this project (only Google-managed Firebase services are used).
- Handwriting recognition and pronunciation scoring in v1.

---

## 2. Platforms & distribution

| Platform | Priority | Channel |
|---|---|---|
| **Android** 8.0+ | P0 | **Google Play** (main) + APK on GitHub Releases |
| **Windows** 10/11 | P0 | GitHub Releases (`.msi`/`.exe`) |
| **macOS** 12+ | P0 | GitHub Releases (`.dmg`) |
| **iOS** | P2 | App Store |
| Linux | P2 | GitHub Releases |

- **Why Google Play for Android:** "anyone can install" is much easier through the Play Store than sideloading. Also, the abuse protection for the cloud AI (Firebase App Check with **Play Integrity**) is designed for Play-installed apps; a sideloaded APK will likely fail that check. The GitHub APK would then get ready-made content and on-device AI only. *(To be confirmed in the Phase 0 spike.)*
- Desktop builds are unsigned at first. The README explains the Windows SmartScreen and macOS Gatekeeper first-launch steps.
- In-app update check (desktop) against GitHub Releases (P1).

---

## 3. Languages

### 3.1 Capability-driven
- Any language (BCP 47 tag) can be a **target language** or the **explanation language**.
- Each AI model in use (cloud Gemini, Gemini Nano) gets a **language capability check** (§6.5) before a language is used with it: *Supported / Limited / Not supported*.
- With cloud Gemini nearly all major languages pass; Gemini Nano supports fewer. The app uses cloud Gemini (if available) for languages Nano can't handle.

### 3.2 Levels of support

| Level | What you get | Languages |
|---|---|---|
| **Enhanced** | Bundled dictionary data + **ready-made content packs** (decks, quizzes, explanations) for all levels; level framework (JLPT, HSK, CEFR…); input & reading aids. | **Japanese** first; then the most-requested languages. |
| **Ready-made** | Ready-made content packs (generated and reviewed ahead of time), generic Unicode handling, CEFR levels. | Grows over time (e.g. the most-spoken languages). |
| **Live AI only** | Everything generated on demand by Gemini; saved locally after first use. | Any language Gemini supports. |

### 3.3 App interface language
UI strings ship as locale files: English first, others via community translations on GitHub.

---

## 4. Functional requirements

Priority: **P0** = MVP, **P1** = next, **P2** = later.

### 4.1 Study
- **F-S1 (P0)** Browse items by level / tag / deck; item page with reading, meaning, examples, audio (device TTS).
- **F-S2 (P0)** "Explain this": ready-made explanation if one exists, otherwise live AI.
- **F-S3 (P1)** Lessons. **F-S4 (P1)** Graded reading.
- **F-S5 (P0)** AI deck builder ("30 A1 Spanish food words"), using live AI.
- **F-S6 (P2)** Import text / subtitles.

### 4.2 Spaced repetition
- **F-R1 (P0)** FSRS queue. **F-R2 (P0)** Typed answers with fuzzy matching and input helpers.
- **F-R3 (P0)** Daily limits. **F-R4 (P1)** Leech mnemonics. **F-R5 (P2)** Anki / CSV.

### 4.3 Testing
- **F-T1 (P0)** Quick quiz: drawn from the **ready-made question bank** first; live AI tops it up when the bank is used up or the topic is custom.
- **F-T2 (P0)** Multiple choice, cloze, reading, meaning, translation (free text graded by live AI; if AI is unavailable, the learner self-grades against model answers).
- **F-T3 (P1)** More question types. **F-T4 (P1)** Mock exams. **F-T5 (P1)** Placement. **F-T6 (P1)** Weak-area drill.
- **F-T7 (P0)** Every answer explained. **F-T8 (P0)** Everything generated is saved and reusable offline.

### 4.4 Conversation & writing (P1)
Tutor chat and writing review, live AI only. Voice mode P2.

### 4.5 Progress
- **F-P1 (P0)** Dashboard per target language. **F-P2 (P1)** Per-skill breakdown, test history.

### 4.6 AI behaviour (no settings needed)
- **F-A1 (P0)** **No setup.** AI works right after install. There is no key or login screen.
- **F-A2 (P0)** **Automatic routing** per request: ready-made content → on-device Gemini Nano (if the phone has it and the task/language is suitable) → cloud Gemini.
- **F-A3 (P0)** **Fair-use allowance**: each install gets a daily allowance of cloud AI actions (e.g. 30/day, tunable remotely via Firebase Remote Config). A small meter shows what's left. Ready-made content and on-device AI don't count.
- **F-A4 (P0)** **Clear status messages**:
  - *"You've used today's AI allowance. It refreshes tomorrow. Reviews and ready-made quizzes still work."*
  - *"AI is busy for everyone right now (daily project limit reached). Try again later."*
  - *"You're offline."*
  - *"This language isn't supported by the on-device AI; using cloud AI instead"* (or not available).
- **F-A5 (P0)** With no AI at all, the app stays fully usable with ready-made and saved content.
- **F-A6 (P0)** One-time **privacy notice** at first launch: what is sent to Google, and that it's used only to answer the request. Wording depends on the Gemini tier in use (§6.3).
- **F-A7 (P2)** Advanced, hidden by default: "Use my own Gemini key" for heavy users who want no allowance limit.

---

## 5. Content

### 5.1 Ready-made content packs (main cost saver)
- Generated **ahead of time** by a pipeline in this repo (`tools/content-gen`) that calls Gemini in bulk, validates every item (schema + dictionary cross-check + language ID), and outputs static JSON packs.
- Packs per language × level: decks, question bank (several hundred questions per level), explanations for common grammar points, model answers for translation questions.
- Published as **static files on GitHub Releases** (free hosting, no server); the app downloads packs on demand and verifies a checksum.
- Community can report bad items → fixed in the next pack version.

### 5.2 Bundled data
- **Japanese:** JMdict, KANJIDIC2, KanjiVG (CC BY-SA); Tatoeba sentences (CC BY). Credited in About and `DATA_LICENSES.md`.
- Generated packs are licensed **CC BY-SA** (simplest, since they're partly derived from CC BY-SA dictionaries).

### 5.3 Pack interface
Scripts & fonts, level framework, answer normalizer, input helper, reading-aid renderer, text direction, seed loader, prompt fragments.

---

## 6. AI layer

### 6.1 Routing

```
request ──► ready-made pack has it? ──yes──► use it (free, offline)
              │ no
              ▼
          Gemini Nano available & language Supported & task fits? ──yes──► on-device (free, offline)
              │ no
              ▼
          cloud allowance left & online? ──yes──► Gemini via Firebase AI Logic
              │ no
              ▼
          friendly message + offline alternatives
```
Everything generated live is saved locally and reused.

### 6.2 On-device: Gemini Nano
- Android **ML Kit GenAI Prompt API** (on top of AICore). Free, offline, no data leaves the phone.
- **Device support is limited** (e.g. Google Pixel 10 series and some Xiaomi, Honor and vivo models at the time of writing). The app checks availability at runtime and never depends on it.
- Small model, so it's used for **light tasks**: hints, short explanations, simple grading, mnemonics. Heavy tasks (question batches, essay grading) go to cloud.
- The API is in alpha/early release, so Phase 0 includes an evaluation.
- iOS later: Apple's on-device Foundation Models, same role.

### 6.3 Cloud: Gemini via Firebase AI Logic
- **Firebase AI Logic** client SDK calls the Gemini Developer API **without any API key inside the app**. Google's Firebase project acts as the gateway; no custom server.
- **Firebase App Check** ensures requests come from the genuine app: **Play Integrity** on Android, reCAPTCHA / custom provider on desktop (to be validated in the Phase 0 spike).
- **Cost control**, from hardest to softest limit:
  1. **Billing tier choice** (open question Q2):
     - *Spark / free tier*: no cost, but limits are shared by all users of the app, and Google may use the data to improve its products.
     - *Blaze / paid*: pay per token, higher limits, data not used for training.
  2. **Hard caps**: Google Cloud API quota caps (requests per day/minute) + budget alerts, so spend cannot exceed the cap.
  3. **Per-install daily allowance** (F-A3), enforced in the app and tunable via Remote Config.
  4. **Cheapest suitable model** per task (e.g. Flash-Lite for question generation), small batches, compact prompts.
- **Error mapping:** quota exhausted → "AI busy for everyone"; App Check failure → treated as "cloud AI unavailable on this install"; network → offline; 5xx → one retry with backoff.

### 6.4 AI tasks
Versioned prompts (`prompts/<task>/<version>.md`) + JSON Schemas, shared by the app **and** the content pipeline:
`generate_exercises`, `grade_free_text`, `explain`, `build_deck`, `tutor_chat`, `generate_passage`, `mnemonic`, `language_check`.

### 6.5 Language capability check
For each model in use and each language. Cached; re-run when the model changes.
1. Ask (in English) whether the model can read/write/explain the language → JSON self-report.
2. Probe with three tiny tasks (write, translate, answer).
3. Verify offline: script detection + offline language ID (e.g. CLD3 / `franc`).
4. Result: *Supported* / *Limited* (warning) / *Not supported* (route elsewhere or disable AI for that language).

For cloud Gemini, results are **pre-computed by the content pipeline** and shipped in a small table. Live checks are then needed only for Gemini Nano, so learners don't spend their allowance on checks.

### 6.6 Quality & privacy
- Schema validation on every structured reply; one repair retry.
- Dictionary cross-check for objective answers (Enhanced languages).
- Report-bad-question button.
- Only the request text is sent to Google; no learner ID, no learning history. No analytics by default. *(Firebase App Check and Remote Config are required; Firebase Analytics is not included.)*

---

## 7. Data & storage
- One **SQLite** database per device; versioned migrations.
- Optional manual **backup/restore** file (learning data only).

```
profiles(id, ui_locale, explanation_lang, created_at)
target_languages(profile_id, lang_tag, level, daily_new, daily_reviews)
items(id, lang_tag, type, payload_json, level, tags, source[pack|ai|user])
decks · deck_items · cards(id, item_id, template, fsrs_state_json, due_at, suspended)
reviews(id, card_id, grade, answer, elapsed_ms, reviewed_at)
exercises(id, lang_tag, type, payload_json, item_refs, source[pack|nano|cloud], model, prompt_version, flagged)
tests · test_exercises · attempts · answers · chat_sessions · chat_messages
packs(lang_tag, level, version, checksum, installed_at)
ai_usage(date, cloud_requests)                     -- local daily allowance counter
language_checks(model, lang_tag, role, result, checked_at)
settings(key, value_json)
```

---

## 8. Architecture *(proposed)*

**Tauri 2**: one codebase for Android, Windows, macOS (iOS later); React + TypeScript UI, Rust/Kotlin native layer.

```
UI (React + TS) ──► Core (TS): FSRS, test engine, packs, AI router, language check
                         │
                         ├─ Pack loader (GitHub Releases, checksums)
                         ├─ Gemini Nano (Kotlin plugin → ML Kit GenAI)        [Android]
                         └─ Gemini cloud (Firebase AI Logic + App Check)
Native: SQLite · TTS · secure storage

tools/content-gen  (Node, runs in CI or locally) ─► Gemini bulk ─► validate ─► JSON packs ─► GitHub Releases
```

**Phase 0 spike must confirm:** (1) Firebase AI Logic + App Check from a Tauri Android app (may need a native Kotlin plugin rather than the web SDK), (2) App Check options for desktop, (3) ML Kit Prompt API through a Tauri plugin, (4) SQLite, TTS, IME. If Tauri can't do (1) or (3) cleanly, the fallback is **Kotlin/Compose for Android + Tauri for desktop**, sharing the TypeScript core.

Repo layout: `apps/app`, `packages/core`, `packages/ai`, `packages/packs/*`, `prompts/`, `tools/content-gen`, `docs/`.

---

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| Time to first study | ≤ 60 s from first launch to first review/quiz, no typing beyond choosing languages. |
| Performance | Next card < 100 ms; cold start < 3 s on mid-range Android; streamed AI output. |
| Size | APK < 40 MB; packs downloaded per language/level. |
| Offline | Reviews, ready-made quizzes and saved content work offline. |
| Cost | Project AI spend has a hard monthly cap (amount set by the owner); the app keeps working when the cap is reached. |
| Abuse | Cloud AI only usable from genuine app installs (App Check). |
| Accessibility | Screen-reader labels, scalable fonts, WCAG AA, dark mode, keyboard-only review on desktop. |
| i18n | Externalized UI strings; RTL support. |

---

## 10. Key user flows
1. **First run:** install from Play Store → choose UI & explanation language → choose target language & level → (ready-made pack downloads) → start. One privacy notice. No key, no login.
2. **Daily review** → due cards → summary (no AI needed).
3. **Quick quiz** → from ready-made bank → explanations → misses added to reviews.
4. **Custom quiz** ("restaurant vocabulary, N4") → Gemini Nano or cloud → saved for later.
5. **Allowance used up** → message + ready-made alternatives.
6. **Unusual language** (no pack) → live AI builds a starter deck → saved locally.

---

## 11. Roadmap

| Phase | Scope |
|---|---|
| **0 — Foundation & spike** | Monorepo, CI, Tauri shell, SQLite, i18n. **Spike:** Firebase AI Logic + App Check (Android & desktop), ML Kit Prompt API, Play Integrity with Play vs sideload. Firebase project with caps and budget alerts. |
| **1 — Content pipeline** | `tools/content-gen`, validation, pack format, Japanese N5–N4 packs, publishing to GitHub Releases. |
| **2 — MVP** | Item browser, FSRS reviews, quick quiz (pack + live), explain, AI router + allowance, status messages, dashboard. Android (Play internal testing) + Windows + macOS. |
| **3 — On-device** | Gemini Nano on supported Android phones. |
| **4 — More content & tests** | Packs for more languages, mock exams, placement, weak-area drill, more question types. |
| **5 — Output skills & iOS** | Tutor chat, writing review, graded reading; iOS with Apple on-device models. |

**MVP acceptance criteria**
- Fresh install on Android (from Play internal testing) reaches the first review in ≤ 60 s with no key or login.
- Japanese N5 pack: ≥ 500 items and ≥ 300 validated questions, usable fully offline.
- Custom quiz generated via cloud Gemini with App Check enforced; requests from a modified/unofficial build are rejected.
- Allowance-used-up, project-cap-reached and offline cases each show the right message, and ready-made content keeps working.
- Monthly cloud spend stays under the configured cap in a load test.

---

## 12. Open questions & notes

### 12.1 App name: checked candidates (2026-11-28)
Searched the web, Apple App Store / Google Play listings, GitHub repositories and online trademark listings. **No search can make a name 100% safe.** Before publishing, confirm with an official search on **USPTO** (US), **EUIPO** (EU) and **WIPO Global Brand Database**, and check domain availability.

| Name | Meaning | Apps found | GitHub | Trademarks found | Verdict |
|---|---|---|---|---|---|
| **Parlavo** | Italian "I was speaking / I used to speak" | none | none | none | ✅ clear |
| **Polyglade** | poly (many) + glade: "a clearing of many languages" | none | none | none | ✅ clear |
| **Glossiq** | gloss (language/notes) + IQ | none in language learning | a few unrelated repos (glossary tool, car wash) | none exact (one unrelated look-alike "GLOSILQ" for sewing machines) | ✅ mostly clear (close to Glossika, LexIQ) |
| Glossa | — | several | — | **registered "GLOSSA" mark, software + language education** | ❌ |
| Lingrove | — | language-learning browser plugin and macOS app on GitHub | yes | registered for building materials | ❌ |
| Lingomi | — | "Lingomy" (635k+ installs) | — | — | ❌ too close |
| Vocabri | — | existing vocabulary app | — | — | ❌ |
| Talkora | — | existing AI language app | — | — | ❌ |
| Kotobird | — | likely existing app (privacy-policy repo found) | yes | — | ❌ |

**Q1.** Pick one of **Parlavo**, **Polyglade**, **Glossiq** (or ask for more candidates).

### 12.2 Cost & funding
**Q2.** Who pays for cloud AI?
- (a) **Free tier only** (Spark): €0, but shared limits, so popular days hit the cap, and Google may use requests to improve its products.
- (b) **Paid tier with a hard cap** you set (e.g. $X/month): better limits and privacy.
- (c) (a) or (b) plus **donations** (GitHub Sponsors / Ko-fi) shown in the app.

Recommendation: start with (a) during beta, move to (b) + (c) if the app grows.

### 12.3 License
Code: **MIT**. Ready-made packs and bundled data: CC BY-SA / CC BY, as separate files with attribution.

---

## 13. Decision log

| # | Decision | Date |
|---|---|---|
| D1 | Platforms: Android, Windows, macOS; iOS later. | 2026-11-28 |
| D2 | No accounts, no sync; learning data stays on device. No custom backend; Google-managed Firebase services allowed (D16). | 2026-11-28 |
| D6 | Clear messages on limits and failures. | 2026-11-28 |
| D7 | Only official services; no scraping/reverse-engineered tools. | 2026-11-28 |
| D9 | Any language; availability decided per model by a capability check. | 2026-11-28 |
| D10 | Desktop via GitHub Releases; ~~Android via APK~~ → Android via **Google Play** + APK (D18). | 2026-11-28 |
| D11 | Rename the app (§12.1). | 2026-11-28 |
| D12 | Code license MIT; data keeps its own licenses. | 2026-11-28 |
| D13 | AI is **Google Gemini** only (cloud + Gemini Nano on-device). | 2026-11-28 |
| D14 | Desktop and phone are independent. | 2026-11-28 |
| D15 | ~~Learner brings own Gemini key~~ → **zero setup**: no key or login for learners; own key only as hidden advanced option. | 2026-11-28 |
| D16 | Cloud AI through the project's Firebase AI Logic + App Check, with hard caps and per-install daily allowance. | 2026-11-28 |
| D17 | Ready-made content packs generated ahead of time and served as static files from GitHub Releases, to minimize live AI use. | 2026-11-28 |
| D18 | Android published on Google Play (needed for easy install and Play Integrity / App Check). | 2026-11-28 |

*(D3, D4, D5, D8 retired: replaced by D9, D15–D16 and D13.)*
