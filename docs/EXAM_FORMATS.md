# Exam-style quizzes

> Part of the [Linguarden spec](SPEC.md) (§4.3). Status: Draft v0.1 · 2026-11-29

Quizzes follow the **question types of the best-known proficiency test for each language**: JLPT for Japanese, HSK for Chinese, TOEIC / IELTS for English, and so on. A quiz is short (default **10 questions**). Each quiz picks question types **at random** from the types the real test uses at that level, so every quiz is different. Some types come as a **set**: one passage (or notice, or dialogue) with several questions about it, as in the real test.

All questions are **original**, written in the style of the test. Linguarden never copies official or past papers, and it isn't affiliated with any test organizer. "JLPT", "TOEIC", "IELTS", "HSK" etc. are trademarks of their owners and are only used to describe the style.

---

## 1. Concepts

| Term | Meaning |
|---|---|
| **Exam profile** | Data file describing one test: levels, sections, question types and how common each type is. `exams/jlpt.json`, `exams/hsk.json`, … |
| **Question type** | One kind of question in the test, e.g. JLPT 漢字読み (kanji reading). Has a format, a renderer, a generation prompt and validation rules. |
| **Question set** | What gets generated and stored: an optional **stimulus** (passage, notice, dialogue, audio script, two texts) + **1 to n questions** about it. Single questions are sets of size 1. |
| **Quiz** | 10 questions (configurable 5–20) drawn as sets, shown in the real test's section order. |
| **Mock exam** | (P1) Full-length version: all sections, official order, real question counts and timing. |
| **Listening session** | 5 listening questions in the separate **Listening** tab (§9). Not mixed into quizzes. |

## 2. How a quiz is assembled

Input: exam profile, level, sections switched on (vocabulary, grammar, reading), length `N = 10`. Listening is **not** part of quizzes; it has its own tab (§9).

1. **Pick types at random**, weighted by how often each type appears in the real test at that level, so practice feels like the exam. (P1: weights also lean toward the learner's weak types.)
2. **Respect set sizes.** A type is only eligible if its minimum set size fits the remaining count. Example: with 2 questions left, a 3-question reading passage can't be picked, but a 2-question 情報検索 notice or two single questions can. The quiz always ends at exactly `N`.
3. **Keep variety:**
   - at most **one long stimulus** (中文 / 長文 / 統合理解 / 主張理解) per quiz;
   - at most **4 questions of one type**, unless nothing else fits;
   - at least **2 different sections** when `N ≥ 6`.
4. **Fill each slot from the ready-made bank first.** Use questions the learner hasn't seen, or ones they got wrong long enough ago to re-test. Only when the bank has nothing suitable is a new set **generated live** by Gemini.
5. **Order like the real test**: sections in official order, each question labelled with its type (e.g. "問題3 · 文脈規定").

Example of a random N5 quiz:

| # | Section | Type | Set |
|---|---|---|---|
| 1–2 | 文字・語彙 | 漢字読み | 2 singles |
| 3 | 文字・語彙 | 表記 | single |
| 4 | 文字・語彙 | 文脈規定 | single |
| 5 | 文字・語彙 | 言い換え類義 | single |
| 6 | 文法 | 文法形式の判断 | single |
| 7 | 文法 | 文の組み立て (★) | single |
| 8–10 | 読解 | 内容理解(中文) | **1 passage, 3 questions** |

The next quiz might be all vocabulary and grammar, or contain a 4-question 文章の文法 passage plus a 2-question 情報検索 notice.

## 3. Generating a question set with AI

Each question type has a **type card**: a versioned prompt file `prompts/exams/<exam>/<type>.md` with a JSON schema. Gemini receives:

- **What the type tests and its exact format**: number of options (JLPT: 4; listening quick response: 3), where the blank or underline goes, set size.
- **Level limits** from the language pack: the allowed vocabulary, kanji and grammar for the level (e.g. the N5 lists). Words above the level must get furigana, or must not appear.
- **Target items**: words or grammar the question should test. These are taken from the learner's weak items, or randomly from the level list.
- **Distractor rules**: same word class and similar length; plausible but clearly wrong; never a second correct answer.
- **One original example** of the type, written for the project (never an official question).
- **Output schema**: stimulus + questions + options + correct answer + **an explanation for every option**, in the learner's explanation language. The correct option says why it's right; each wrong option says why it's wrong (e.g. "げんき means healthy, not free").

Then it is **verified before anyone sees it**:

1. **Schema check**: right number of options, exactly one marked correct, all options different, and every option has its own explanation.
2. **Level check**: every kanji and word in the stimulus is within the level, or has furigana. The share of above-level words stays under a limit.
3. **Dictionary check** for objective types: the reading in 漢字読み and the spelling in 表記 must match JMdict / KANJIDIC2.
4. **Blind solve**: a second Gemini call answers the questions **without** seeing the answer key. If its answer differs from the key, or it says two options fit, the set is thrown away and regenerated (max 2 tries).
5. **Language ID**: the stimulus really is in the target language.

The **content pipeline** (`tools/content-gen`) runs the same steps in bulk to build the ready-made bank, with an extra human spot-check sample per type. A live quiz costs the learner **1 AI action**, however many internal calls it needs.

## 4. Renderers (UI components)

Every question type maps to one of a small set of renderers, so most new exams need only data and prompts, not new code.

| Renderer | Used by (examples) |
|---|---|
| `choice` (3–4 options, optional underlined target or blank in the sentence) | JLPT 漢字読み, 表記, 文脈規定, 言い換え類義, 文法形式; HSK reading; TOEIC Part 5 |
| `usage` (4 sentences, choose the one using the word correctly) | JLPT 用法 |
| `order` (arrange pieces; answer = the piece in the ★ slot) | JLPT 文の組み立て; HSK 3 sentence ordering |
| `passage-blanks` (one text with numbered blanks, one question per blank) | JLPT 文章の文法; TOEIC Part 6; IELTS summary completion |
| `passage-questions` (text left, questions right; 1–n questions) | JLPT 内容理解 短文/中文/長文, 主張理解; TOEIC Part 7 single passage |
| `multi-text` (texts A and B, or 2–3 related documents) | JLPT 統合理解; TOEIC Part 7 double/triple passages |
| `document` (notice, timetable, ad, form rendered as a styled card) | JLPT 情報検索; TOEIC Part 7 forms |
| `audio-choice` (play the dialogue with text-to-speech, then choose) | JLPT 聴解 (課題理解, ポイント理解, 概要理解, 即時応答); TOEIC Parts 2–4; HSK listening |
| `tfng` (True / False / Not given) | IELTS Reading |
| `free-text` (written answer graded by AI against a rubric) | IELTS Writing; DELE/DELF written expression |

**Audio:** uses the operating system's text-to-speech (macOS includes Japanese voices; Windows needs the Japanese voice installed, and the app explains how). Different voices are used for different speakers in a dialogue. *(P1)*
**Pictures** (JLPT 発話表現, TOEIC Part 1) need images; postponed to P2 (simple generated scenes).

## 5. JLPT question types by level

From the official JLPT test sections. *Check against [jlpt.jp test sections](https://jlpt.jp/e/guideline/testsections.html) in Phase 1. The matrix lives in `exams/jlpt.json`, so official changes are a data update.*

| Section | Type | What it tests | Renderer | Set size | N5 | N4 | N3 | N2 | N1 |
|---|---|---|---|---|---|---|---|---|---|
| 文字・語彙 | 漢字読み Kanji reading | reading of an underlined kanji word | choice | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 表記 Orthography | kanji/katakana for an underlined hiragana word | choice | 1 | ✓ | ✓ | ✓ | ✓ | – |
| | 語形成 Word formation | prefixes, suffixes, compounds | choice | 1 | – | – | – | ✓ | – |
| | 文脈規定 Context | word that fits the blank | choice | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 言い換え類義 Paraphrase | sentence/word with closest meaning | choice | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 用法 Usage | sentence using the word correctly | usage | 1 | – | ✓ | ✓ | ✓ | ✓ |
| 文法 | 文法形式の判断 Grammar form | grammar that fits the blank | choice | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 文の組み立て Sentence composition | order 4 pieces, answer the ★ one | order | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 文章の文法 Text grammar | blanks in a passage | passage-blanks | 3–5 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 読解 | 内容理解(短文) Short passage | main point / detail | passage-questions | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 内容理解(中文) Mid passage | reasons, causes, details | passage-questions | 2–3 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 内容理解(長文) Long passage | overall argument | passage-questions | 3–4 | – | – | ✓ | – | ✓ |
| | 統合理解 Integrated | compare two texts | multi-text | 2–3 | – | – | – | ✓ | ✓ |
| | 主張理解(長文) Thematic | author's claim | passage-questions | 3–4 | – | – | – | ✓ | ✓ |
| | 情報検索 Information retrieval | find info in a notice/ad | document | 1–2 | ✓ | ✓ | ✓ | ✓ | ✓ |
| 聴解 *(P1)* | 課題理解 Task-based | what to do next | audio-choice | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | ポイント理解 Point | key detail | audio-choice | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 概要理解 Summary | speaker's intent | audio-choice | 1 | – | – | ✓ | ✓ | ✓ |
| | 発話表現 Verbal expression *(P2, needs pictures)* | what to say | audio-choice | 1 | ✓ | ✓ | ✓ | – | – |
| | 即時応答 Quick response | best reply (3 options) | audio-choice | 1 | ✓ | ✓ | ✓ | ✓ | ✓ |
| | 統合理解 Integrated listening | combine several speakers' info | audio-choice | 2–3 | – | – | – | ✓ | ✓ |

## 6. Exam profiles for other languages

Each language has a **default exam**. Where two are equally well known, the learner picks one at setup. Languages without a profile use a **generic CEFR profile** (vocabulary in context, grammar fill-in, short and long reading, matching).

| Language | Default exam | Also available | Levels | Notes |
|---|---|---|---|---|
| Japanese | **JLPT** | – | N5–N1 | first profile, MVP |
| English | **TOEIC Listening & Reading** | **IELTS** (Academic / General) | TOEIC score bands; IELTS bands 4–9 | TOEIC is all multiple choice (Parts 1–7, Part 7 has single/double/triple passage sets). IELTS adds T/F/Not given, matching, completion, and Writing (AI-graded, P2). |
| Chinese | **HSK** | – | HSK 1–6 (HSK 3.0 levels 7–9 later) | listening, reading, writing (ordering, character writing). |
| Korean | **TOPIK** | – | TOPIK I (1–2), II (3–6) | reading + listening multiple choice; writing in TOPIK II (P2). |
| Spanish | **DELE** | SIELE | A1–C2 | reading tasks, matching, gap-fill; writing P2. |
| French | **DELF / DALF** | TCF | A1–C2 | |
| German | **Goethe-Zertifikat** | TestDaF | A1–C2 | |
| Italian | **CILS** | CELI | A1–C2 | |
| Portuguese | **CELPE-Bras** (BR) | CAPLE (PT) | levels per exam | |
| Russian | **TORFL (ТРКИ)** | – | A1–C2 | |
| Any other | generic **CEFR** | – | A1–C2 | |

Profiles are added one by one. Each needs the type matrix (from the organizer's public format description), type cards, and validation rules. Writing and speaking sections need AI grading against the organizer's public rubric, and come later.

## 7. Data

```jsonc
// exams/jlpt.json (excerpt)
{
  "id": "jlpt", "language": "ja", "levels": ["N5","N4","N3","N2","N1"],
  "sections": [
    { "id": "vocab", "label": "文字・語彙", "order": 1 },
    { "id": "grammar", "label": "文法", "order": 2 },
    { "id": "reading", "label": "読解", "order": 3 },
    { "id": "listening", "label": "聴解", "order": 4, "requires": "audio" }
  ],
  "types": [
    { "id": "kanji_reading", "label": "漢字読み", "section": "vocab", "renderer": "choice",
      "options": 4, "setSize": [1,1], "levels": { "N5": 7, "N4": 7, "N3": 8, "N2": 5, "N1": 6 },
      "checks": ["dictionary_reading"] },
    { "id": "mid_passage", "label": "内容理解(中文)", "section": "reading", "renderer": "passage-questions",
      "options": 4, "setSize": [2,3], "long": true, "levels": { "N5": 2, "N4": 3, "N3": 6, "N2": 9, "N1": 9 } }
  ]
}
// "levels" values are relative weights (≈ how often the type appears at that level), not exact official counts.
```

Stored sets (SQLite):
```
question_sets(id, exam, level, type, stimulus_json, source[pack|live], model, prompt_version, verified_at, flagged)
questions(id, set_id, ord, prompt_json, options_json, answer, option_explanations_json, item_refs)   -- one explanation per option
audio_scripts(set_id, speakers_json, lines_json, question_audio_json)                               -- listening only; hidden until reveal
quiz_runs(id, exam, level, n, started_at, finished_at)
quiz_answers(run_id, question_id, choice, correct, ms)
```

## 8. Scope

- **MVP:** JLPT N5 and N4, sections 文字・語彙, 文法, 読解 (all their types), renderers `choice`, `usage`, `order`, `passage-blanks`, `passage-questions`, `document`. Per-option explanations everywhere. **Listening tab** with 課題理解, ポイント理解, 即時応答 for N5–N4.
- **P1:** JLPT N3–N1 (adds `multi-text`, 概要理解, 統合理解 listening), mock exam mode, weak-type weighting.
- **P2:** pictures for 発話表現; next exam profiles (HSK, TOEIC, then by demand); writing/speaking grading.

## 9. Listening practice (separate tab)

Listening has its own **Listening** tab and is not mixed into quizzes.

**Session:** 5 questions. Types are picked at random from the listening types the real test uses at that level (N5: 課題理解, ポイント理解, 即時応答; 発話表現 later, when pictures exist). The same set rules apply: an N2/N1 統合理解 set with 2 questions counts as 2.

**How a question works**
1. **Generated as text**, like any other set: a situation line, the dialogue or monologue as speaker-labelled lines, the question, the options, and an explanation for every option. It's verified the same way, plus a check that it sounds natural when spoken (short sentences, no furigana-only tricks).
2. **The text stays hidden.** The learner only hears it. The app reads it with **text-to-speech**, giving each speaker a different voice (or the same voice with a different pitch if only one Japanese voice is installed). The order follows the real test: situation → question → dialogue → question again.
3. **The learner answers like in the test:**
   - 課題理解 / ポイント理解: the options are shown as text, as in the test booklet.
   - 即時応答: the options are **only spoken** (3 options); the screen shows buttons 1, 2, 3.
4. **Replays:** *Practice mode* (default) allows replaying and slowing down (0.8×). *Exam mode* plays once, at normal speed, with no transcript until the end.
5. **Reveal** after each question (practice) or after all 5 (exam mode): correct answer, the **full transcript** with speakers, the **key sentence highlighted**, and why each option is right or wrong. Any line can be played again by clicking it.

**Voices:** high-quality open-source text-to-speech, in three layers. Details and comparison in [TTS.md](TTS.md).
1. **Ready-made listening packs** are voiced ahead of time in the content pipeline with **Qwen3-TTS** (Apache-2.0, 10 languages including Japanese; distinct voices per speaker). They ship as compressed audio files, so they play offline and cost nothing.
2. **Live-generated questions** are voiced on the learner's computer with a small local model (**Kokoro-82M** or **MeloTTS**) running through **sherpa-onnx**, offline on the CPU. The voice model for each language is downloaded on first use.
3. **Fallback:** the operating system's voices, when no local model covers the language.

**Cost:** a live-generated listening session counts as **1 AI action**. Ready-made listening sets cost nothing.
