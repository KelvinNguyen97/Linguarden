# Phase 4: More languages & updates

> Status as of 2026-11-29.

## What's new

| Feature | Details | Where |
|---|---|---|
| **Study tracks** | 15 languages, each with an exam style: Japanese (JLPT), English (TOEIC-style Listening & Reading), Chinese (HSK 1–6), Korean (TOPIK I–II), and CEFR-style A1–C2 for Spanish, French, German, Italian, Portuguese, Russian, Vietnamese, Indonesian, Thai, Arabic and Hindi. | `packages/exams` |
| **Language picker** | Sidebar pill → menu of languages and levels; every screen (quiz, listening, mock exam, level test, progress, library) follows the chosen track; level remembered per track; fonts switch for Chinese and Korean. | `App.tsx`, `lib/track.tsx` |
| **New question types** | TOEIC Parts 2–7 (Part 1 photos later), HSK listening and reading, TOPIK listening/vocabulary/grammar/reading, CEFR vocabulary/grammar/cloze/reading/listening. 27 new prompt cards with original examples (English, Chinese, Korean, Spanish), all passing the checks. | `prompts/exams/{toeic,hsk,topik,cefr}` |
| **Language-aware checks** | "Is this the target language?" by script for each language; kanji level checks only for Japanese; spoken-option types declared in profiles; `___` blanks for non-Japanese text. | `packages/content`, `packages/core` |
| **Voices** | Listening and mock exams read in the track's language with the OS voices; pinyin is never read aloud in place of the characters. | `lib/speech.ts` |
| **Mock exams for every track** | JLPT and TOEIC layouts (TOEIC sections on the 5–495 scale); a generic two-part layout for the others. | `lib/mock.ts` |
| **Packs for every exam** | Content workflow takes an `exam` (e.g. `toeic`, `hsk`, `cefr-es`) and `level`; pack tags `content-<exam>-<level>-<version>`; Library shows the current track's packs. Workflow inputs are passed via environment variables. | `.github/workflows/content.yml`, `pnpm content --exam …` |
| **Update notifications** | Once a day the app checks GitHub Releases for a newer app version (tag `v*`) and shows a banner with Download / Later; Settings → About has "Check for updates". | `lib/update.ts` |
| **Own key** | Already done in Phase 2 (Settings → Own Gemini key). | |

## Signed in-app installs (optional next step)
The banner opens the release page. To install updates inside the app instead:
1. On your computer run `pnpm tauri signer generate -w ~/.tauri/linguarden.key` (keep the private key secret).
2. Add GitHub secrets `TAURI_SIGNING_PRIVATE_KEY` (+ `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` if set).
3. Then the Tauri updater plugin can be enabled with the public key; tauri-action will publish `latest.json`.

## Limits
- Examples and question types are original approximations of each exam's public format; no official content.
- Chinese/Korean/other languages have no level word lists yet, so level checks there rely on the model and the blind solve.
- Writing sections (HSK, TOPIK, CEFR) and TOEIC Part 1 (photos) are not included.
