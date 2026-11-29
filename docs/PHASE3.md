# Phase 3: Testing depth

> Status as of 2026-11-29.

## What's new

| Feature | Details | Where |
|---|---|---|
| **Dark theme, Apple style** | Apple system dark colours (labels, separators, fills, green/red/orange/blue), dark glass sidebar, deeper accent fill so white button text stays readable. **Settings → Appearance: System / Light / Dark**, also applied to the native window so macOS vibrancy and Windows Mica switch with it. | `src/styles.css`, `lib/appearance.ts` |
| **Mock exam** | JLPT-style parts in the real order with approximate counts and timers per level (N5–N1), **Mini (≈⅓)** or **Full**. No explanations until the end; listening plays once; parts end when time runs out. Result: score per scoring section (N5/N4: 言語知識・読解 /120 + 聴解 /60; N3–N1: three sections /60), total /180 vs the pass mark, section minimums, and a review of every answer with per-option explanations. | `screens/Exam.tsx`, `lib/mock.ts` |
| **Level test** | ~12 questions across N5 and N4, no feedback during; suggests the level to study (a level needs ≥ 3 answers and 60% to count as passed) and can switch to it. | `screens/Exam.tsx` |
| **Progress** | Accuracy per question type for the current level, grouped by section, with the weakest types and recent sessions. | `screens/Progress.tsx` |
| **Weak-spot drill** | A 10-question quiz weighted toward the types you get wrong (low accuracy → up to 7× weight; untried types 1.5×). | `lib/quizBuilder.ts` (`weakBoost`) |
| **N3–N1 question types** | New cards with original examples: 語形成, 内容理解(長文), 統合理解 (two texts A/B), 主張理解, 概要理解 (spoken options), 統合理解 listening. All 20 JLPT types now have cards; levels N5–N1 are selectable. | `prompts/exams/jlpt/` |
| **Checks** | Missing kanji list for a level now means "unknown" (skipped with a warning) instead of checking against lower levels only; 概要理解 joins 即時応答 as a spoken-options type. | `packages/content` |

## Verified here
- Tests: core 17, exams 7, content-gen 35 (all 20 card examples pass every check), desktop 6 (mock scoring, section minimums, level suggestion, drill weighting).
- Type-check, web build and Rust build pass.
- Browser walkthrough in dark mode: quiz → results → mini mock exam (3 timed parts, review) → progress → drill → level test → settings → forced Light → N2 two-text question; no console errors.

## Limits
- Mock exams and the level test use whatever is in the question bank. With only the built-in samples a mock is short (the app says how many questions it found); packs or an AI provider fill it.
- Score estimates use raw percentages; the real JLPT uses scaled scores.
- Question counts and timings per level are approximations of the public format.
- N3 has no kanji list yet (KANJIDIC2 only has the old 4-level tags), so N3 level checks are skipped.
