# Phase 5: Writing, speaking & reading practice

> Status as of 2026-11-29. All features use the active AI provider (Settings → AI) and the current study track (language + level).

## What's new

| Feature | What you can do | Where |
|---|---|---|
| **Tutor chat** | Role-play in the target language at your level: free talk, café, directions, shopping, introductions, job interview, doctor, hotel. The tutor answers in 1–3 short sentences and asks a follow-up question. **Correct me** toggle: each of your messages gets its mistakes listed (original → corrected, with a note). Every reply has **Listen** (text-to-speech) and **Translation**, plus up to 3 new words you can add to reviews with one tap. Conversations are saved. | `screens/Tutor.tsx` |
| **Writing review** | Pick a topic, write, get a score (0–100 for your level), a summary, the corrected text, every mistake typed (grammar, particle, word order, …) with an explanation, and more natural alternatives. | `screens/Writing.tsx` |
| **Graded reading** | Short original texts written for your level on a topic you choose, with furigana/pinyin where needed, a glossary (tap a word to add it to reviews), and 2–4 questions with an explanation for every option. | `screens/Reading.tsx` |
| **Memory aids** | On a review card, **Memory aid** gives a mnemonic and two example sentences; saved so it costs nothing the next time. | `screens/Review.tsx` |

## How it works
- Shared logic in `packages/content/src/skills.ts`: a prompt builder and a strict JSON schema per skill; `runSkill` validates the reply, checks that the text is really in the target language, and retries once with the problems fed back (the same approach as question generation).
- `lib/skill.ts` runs a skill with the active provider; with built-in AI each call counts as one of the 30 daily actions.
- Chats are stored in the `chat_sessions` / `chat_messages` tables and included in backups.

## Verified here
- Tests: content 7 new (prompts, retries, provider errors passing through, reading checks); all packages pass.
- Browser walkthrough with the app's real "Own Gemini key" code path, answering the Gemini requests with canned replies: tutor chat (corrections, translation, new words), writing review, graded reading (glossary → reviews, questions), memory aid on a review card; no console errors.
- Found and fixed: an effect that returned a Promise crashed the tutor screen; AI text with furigana markup is now rendered everywhere.

## Limits
- Not yet tried against a real model: quality depends on the provider and model (small local models may struggle with strict JSON; `runSkill` retries once).
- Voice input (speaking) is not included; replies can be listened to.
- Writing scores are the model's judgement, not an official rubric.
