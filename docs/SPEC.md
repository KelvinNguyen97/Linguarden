# Jptest — Product & Technical Specification

> Status: **Draft v0.1** · Last updated: 2026-11-28
> Open questions are collected in §12. Anything marked *(proposed)* is a default awaiting confirmation.

---

## 1. Vision

An AI-powered app for **studying and testing a foreign language**, with **Japanese as the first-class target** and an architecture that lets other languages be added as "language packs".

The AI layer is **pluggable**: the user chooses which model powers the app — a cloud model (Claude, OpenAI/Codex) or a **local LLM** (Ollama, LM Studio, llama.cpp) for offline, free, private use.

### 1.1 Goals
- G1. Learn: structured lessons, vocabulary, kanji, and grammar with AI explanations.
- G2. Retain: spaced repetition (SRS) so reviewed items are remembered long-term.
- G3. Test: quizzes and mock exams (e.g. JLPT-style) with automatic, explained grading.
- G4. Practice production: free-form writing and conversation graded/corrected by AI.
- G5. Provider freedom: works with Claude, OpenAI, or a local model; switchable at any time.
- G6. Works offline (core SRS + stored content) when no AI provider is reachable.

### 1.2 Non-goals (v1)
- Social features, leaderboards, multiplayer.
- Hosting a public SaaS with accounts and billing.
- Native mobile apps (a responsive/PWA web UI covers phones initially).
- Handwriting recognition and pronunciation scoring (candidates for later phases).

---

## 2. Target user & personas

| Persona | Need |
|---|---|
| **Self-learner (primary — you)** | Daily reviews, targeted practice on weak points, JLPT prep. |
| **Exam crammer** | Timed mock tests by level, score report, weak-area drill. |
| **Multi-language learner** | Same workflow for a second language (e.g. Korean, Spanish). |

v1 is **single-user, local-first** *(proposed)*.

---

## 3. Core concepts (domain model)

| Concept | Description |
|---|---|
| **Language pack** | Defines a language: scripts, input helpers, level framework (JLPT N5–N1, CEFR A1–C2, …), item types, seed content, prompt templates. |
| **Item** | A learnable unit: vocabulary word, kanji, grammar point, sentence, kana. Has fields (reading, meaning, examples, tags, level). |
| **Deck** | A collection of items (built-in, user-created, or AI-generated). |
| **Card** | A specific way to test an item (e.g. *kanji → reading*, *meaning → word*, *listen → meaning*). One item → many cards. |
| **Review** | One answer to a card, with grade and timestamp; feeds the SRS scheduler. |
| **Exercise** | A generated question (MCQ, cloze, translation, reorder, …) possibly not tied to SRS. |
| **Test / Exam** | An ordered set of exercises with time limit, sections and scoring rules. |
| **Attempt** | One sitting of a test; stores answers, scores, AI feedback. |
| **Learner profile** | Target language(s), level, daily goals, weak areas (derived), preferences. |
| **AI provider profile** | Provider type, endpoint, model, API key reference, per-task model overrides. |

---

## 4. Functional requirements

Priority: **P0** = MVP, **P1** = next, **P2** = later.

### 4.1 Study
- **F-S1 (P0)** Browse items by level / tag / deck; item detail page with reading, meaning, examples, audio (TTS).
- **F-S2 (P0)** "Explain this" — AI explanation of any item, grammar point or sentence, in the user's native language, at their level.
- **F-S3 (P1)** Lessons: AI-assembled lesson for a topic/grammar point (explanation → examples → mini-quiz).
- **F-S4 (P1)** Reading practice: AI-generated graded passages using only known vocab/kanji + a few new ones; tap a word for gloss and "add to deck".
- **F-S5 (P2)** Import content: paste text / URL / subtitles → extract vocab into a deck.

### 4.2 Spaced repetition
- **F-R1 (P0)** Daily review queue using **FSRS** scheduling (Again/Hard/Good/Easy).
- **F-R2 (P0)** Typed answers with fuzzy matching; for Japanese, romaji→kana conversion while typing.
- **F-R3 (P0)** New-cards-per-day and review limits.
- **F-R4 (P1)** Leech detection: items failed repeatedly get an AI mnemonic and extra example sentences.
- **F-R5 (P2)** Anki `.apkg` / CSV import & export.

### 4.3 Testing
- **F-T1 (P0)** Quick quiz: pick level/topic/count → AI generates exercises → instant grading + explanations.
- **F-T2 (P0)** Exercise types (MVP): multiple choice, cloze (fill-in-blank), reading (kanji→kana), meaning, translation (free-text, AI-graded).
- **F-T3 (P1)** Further types: sentence reordering, particle choice, listening (TTS audio → question), error correction, conjugation drills.
- **F-T4 (P1)** Mock exam mode: JLPT-style sections (Vocabulary, Grammar, Reading, Listening), timer, section scores, pass/fail estimate.
- **F-T5 (P1)** Placement test: adaptive test that estimates level and seeds the learner profile.
- **F-T6 (P1)** Weak-area drill: generate a test from items/grammar with the worst recent accuracy.
- **F-T7 (P0)** Every graded answer shows: correct answer, why, and (for free text) a corrected version with per-error notes.

### 4.4 Conversation & writing
- **F-C1 (P1)** Chat practice with an AI tutor in the target language; role-play scenarios (restaurant, job interview…); level-limited vocabulary; inline corrections toggle; furigana on AI messages.
- **F-C2 (P1)** Writing review: submit a paragraph → AI returns corrections, naturalness score, and alternative phrasings.
- **F-C3 (P2)** Voice mode: speech-to-text input + TTS output.

### 4.5 Progress
- **F-P1 (P0)** Dashboard: reviews due, streak, items learned per level, accuracy trend.
- **F-P2 (P1)** Per-skill breakdown (vocab / kanji / grammar / reading / listening) and test history.

### 4.6 Settings & AI providers
- **F-A1 (P0)** Configure one or more AI provider profiles; test-connection button.
- **F-A2 (P0)** Per-task model routing (e.g. cheap/local model for exercise generation, stronger model for grading & explanations).
- **F-A3 (P0)** Graceful degradation: if no provider is available, SRS and stored content still work; AI features show a clear disabled state.
- **F-A4 (P1)** Token/cost usage display per provider.

---

## 5. Japanese language pack (first pack)

- **Scripts:** hiragana, katakana, kanji; furigana rendering (`<ruby>`), toggle on/off/“only for unknown kanji”.
- **Input:** OS IME supported; built-in romaji→kana conversion (e.g. `wanakana`) for answer fields.
- **Levels:** JLPT N5 → N1 tagging on items and generated content.
- **Item types:** kana, kanji (meanings, on/kun readings, stroke count, components), vocabulary (reading, part of speech, pitch accent optional), grammar points, sentences.
- **Answer checking:** accept kana/kanji variants of the same word; normalize full/half-width; accept multiple valid readings.
- **Stroke order (P1):** KanjiVG animated SVGs.
- **Seed data** (licenses must be respected & attributed):
  - JMdict / EDICT (vocabulary) — CC BY-SA
  - KANJIDIC2 (kanji) — CC BY-SA
  - KanjiVG (stroke order) — CC BY-SA
  - Tatoeba (example sentences) — CC BY
- **TTS:** browser Web Speech API (free) by default; optional higher-quality cloud/local TTS later.

**Other languages** plug in via the same pack interface (scripts, level framework, normalizer, seed loader, prompt fragments).

---

## 6. AI layer

### 6.1 Provider abstraction
A single internal interface, independent of vendor:

```ts
interface LLMProvider {
  id: string;
  complete(req: {
    system: string;
    messages: ChatMessage[];
    schema?: JSONSchema;      // request structured JSON output
    maxTokens?: number;
    stream?: boolean;
  }): Promise<LLMResult> | AsyncIterable<LLMChunk>;
  healthCheck(): Promise<boolean>;
}
```

Adapters (each uses the vendor's official SDK where one exists):

| Adapter | Backend | Notes |
|---|---|---|
| `anthropic` | Claude API (official `@anthropic-ai/sdk`) | Default model `claude-opus-5-5`, configurable. Structured outputs via `output_config.format`. |
| `openai` | OpenAI API (Codex / GPT models) | Official `openai` SDK. |
| `openai-compatible` | Ollama, LM Studio, llama.cpp server, vLLM | Base URL + model name; local models need JSON-repair fallback. |

### 6.2 AI tasks
Each task has a prompt template, an output JSON schema and a default model tier.

| Task | Output | Tier |
|---|---|---|
| `generate_exercises` | list of exercises (type, prompt, options, answer, explanation, level, item refs) | fast/cheap or local |
| `grade_free_text` | score 0–100, verdict, errors[] (span, type, fix, note), corrected text | strong |
| `explain` | markdown explanation + examples | strong |
| `tutor_chat` | message + optional corrections[] | strong |
| `generate_passage` | text + glossary + questions | medium |
| `mnemonic` | short mnemonic + example sentences | fast |

### 6.3 Quality & safety rules
- All structured responses are **validated against JSON Schema** (e.g. Zod); invalid → one repair retry → fallback/error.
- **Answer verification:** for objective items (readings, meanings), generated answers are cross-checked against the dictionary data when possible; mismatches are flagged or discarded.
- Generated exercises are **cached/stored** so a test can be retaken and reviewed without regenerating.
- User can **report a bad question**; reported items are excluded and logged.
- Prompts are versioned files in the repo (`prompts/`), not inline strings.
- Content level control: prompts receive the learner's level and a sample of known vocabulary.

### 6.4 Privacy & keys
- API keys stored locally only (OS keychain or encrypted config), never committed or logged.
- Local-LLM mode sends nothing off the machine.
- No telemetry by default.

---

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Performance | Review screen next-card < 100 ms; quiz of 10 items generated < 15 s on cloud models; stream long explanations. |
| Offline | SRS, stored decks and past tests usable with no network. |
| Portability | Runs on Windows, macOS, Linux; phone via browser. |
| Data | All user data in one local SQLite file; export/backup to JSON. |
| Accessibility | Keyboard-only review flow; adjustable font size (kanji legibility); WCAG AA contrast; dark mode. |
| i18n | UI in English first; UI strings externalized (Vietnamese UI candidate). |
| Testability | Provider adapters mockable; deterministic tests for SRS scheduler and answer normalization. |

---

## 8. Architecture *(proposed)*

```
┌──────────────── Web UI (React + Vite, PWA) ────────────────┐
│  Study · Review · Tests · Chat · Dashboard · Settings       │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTP/JSON + SSE (streaming)
┌──────────────────────────▼──────────────────────────────────┐
│ Local server (Node.js + TypeScript, Fastify)                 │
│  ├─ Domain services: SRS (FSRS), Tests, Decks, Progress      │
│  ├─ Language packs: ja (first), …                            │
│  ├─ AI orchestrator: task → prompt → provider → validate     │
│  │     └─ Providers: anthropic | openai | openai-compatible  │
│  └─ Storage: SQLite (Drizzle ORM)                            │
└──────────────────────────────────────────────────────────────┘
```

- **Language:** TypeScript end-to-end (shared types/schemas between UI and server).
- **Monorepo:** `apps/web`, `apps/server`, `packages/core` (domain + SRS), `packages/lang-ja`, `packages/ai` (providers + prompts).
- **Packaging (P1):** wrap as a desktop app with **Tauri** for a one-click install; the same server can also run in Docker for home-server use.
- **Testing:** Vitest (unit), Playwright (E2E), recorded-fixture tests for AI tasks.

---

## 9. Data model (initial sketch)

```
languages(id, code, name)
items(id, language_id, type, payload_json, level, tags, source)
decks(id, language_id, name, kind[builtin|user|ai])
deck_items(deck_id, item_id)
cards(id, item_id, template, fsrs_state_json, due_at)
reviews(id, card_id, grade, answer, elapsed_ms, reviewed_at)
exercises(id, language_id, type, payload_json, item_refs, generated_by, prompt_version, flagged)
tests(id, kind[quiz|mock|placement|drill], config_json, created_at)
test_exercises(test_id, exercise_id, order)
attempts(id, test_id, started_at, finished_at, score_json)
answers(id, attempt_id, exercise_id, response, correct, score, feedback_json)
chat_sessions(id, scenario, created_at) / chat_messages(id, session_id, role, content, corrections_json)
provider_profiles(id, kind, base_url, model, key_ref, task_routing_json)
settings(key, value_json)
```

---

## 10. Key user flows

1. **First run:** choose target language → (optional) placement test → set daily goal → configure AI provider (or skip and use offline).
2. **Daily review:** dashboard → “Review (N due)” → card → type/choose answer → grade → next; end summary.
3. **Quick quiz:** Tests → choose level, topic, types, count → generate (progress indicator) → answer → results with explanations → “add missed items to SRS”.
4. **Mock exam:** choose N-level → timed sections → score report by section → weak-area drill suggestion.
5. **Tutor chat:** pick scenario → converse → toggle corrections → save new words to deck.

---

## 11. Roadmap

| Phase | Scope |
|---|---|
| **0 — Foundation** | Monorepo, CI, SQLite schema, provider abstraction with all 3 adapters, settings UI. |
| **1 — MVP** | Japanese pack (N5–N4 seed data), item browser, FSRS reviews, quick quiz (F-T1/T2/T7), explain, dashboard. |
| **2 — Testing depth** | Mock exams, placement, weak-area drill, more exercise types, listening via TTS. |
| **3 — Production skills** | Tutor chat, writing review, reading passages, leech mnemonics. |
| **4 — Expansion** | Second language pack, Anki import/export, desktop packaging, voice mode. |

**MVP acceptance criteria**
- Can review ≥ 500 N5 vocabulary items with correct FSRS scheduling across days.
- Can generate and take a 10-question N5 quiz with each of: Claude, OpenAI, and a local Ollama model.
- ≥ 95% of generated exercises pass schema validation (after one repair retry) on the cloud providers.
- App fully usable for reviews with networking disabled.

---

## 12. Open questions

1. **Platform:** local web app + PWA (proposed), desktop-first (Tauri), or mobile-first?
2. **Users:** single-user local only (proposed), or multi-user with accounts/sync later?
3. **Native/UI language** for explanations: English, Vietnamese, or selectable?
4. **Second language** to support after Japanese (affects how generic the pack interface must be early on)?
5. **"Codex":** do you mean OpenAI's models via the OpenAI API, or driving the Codex/Claude Code CLI agents? (Spec assumes the APIs.)
6. **Local LLM hardware:** which model size can you run (e.g. 7–14B vs 30B+)? Determines which tasks can default to local.
7. **Content sourcing:** OK to rely on CC BY-SA datasets (requires attribution and share-alike for derived data)?
8. **Budget:** any monthly cap on cloud API spend that the app should enforce?
