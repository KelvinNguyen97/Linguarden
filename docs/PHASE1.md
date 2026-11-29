# Phase 1: Content pipeline

> Status as of 2026-11-29. Design: [EXAM_FORMATS.md](EXAM_FORMATS.md) §3.

## What's built

| Piece | Where |
|---|---|
| Question-set format (zod schema) and text markup: furigana `{漢字\|かんじ}`, underline `〔…〕`, blanks `（　）` / `[1]`, star `★` | `packages/core/src/content` |
| General writing rules sent to the model | `prompts/common/question-set.md` |
| 14 JLPT N5–N4 type cards, each with an original example question | `prompts/exams/jlpt/*.md` |
| Model providers: Gemini (official SDK), any OpenAI-compatible server (Ollama, LM Studio), scripted (tests) | `tools/content-gen/src/providers.ts` |
| Checks: schema, type format, set size, stimulus kind, kanji above the level without furigana, JMdict reading/spelling, "is it Japanese", explanations per option | `tools/content-gen/src/validate.ts` |
| Blind solve: a second model call answers without the key; disagreement or ambiguity rejects the set | `tools/content-gen/src/solve.ts` |
| Generator: up to 3 tries per set, feeding the problems back to the model | `tools/content-gen/src/generate.ts` |
| Data importers: KANJIDIC2 (kanji per level), JMdict (word → readings), from the jmdict-simplified JSON releases | `tools/content-gen/src/data.ts` |
| Store (`content/jlpt/<level>/<type>.jsonl`, reviewable in PRs) and pack builder (`dist/packs/*.json` + manifest + sha256) | `tools/content-gen/src/store.ts` |
| Command-line tool | `pnpm content …` |
| GitHub workflow: generate → open a PR for review; publish → attach packs to a Release | `.github/workflows/content.yml` |

**Tests:** 53 across the repo. All 14 card examples pass every check, and the checks are shown to catch wrong readings, missing furigana, wrong option counts, missing blanks, wrong stimulus, non-Japanese text, solver disagreement and malformed replies.

**Not yet run for real:** no questions have been generated, because that needs a Gemini API key, and the dictionary downloads are blocked in this environment. Both work on GitHub Actions or your computer.

## How to generate the first questions

### Option A: on GitHub (recommended)
1. Merge this branch into `main`. GitHub only offers "Run workflow" for workflows on the default branch.
2. Get a Gemini API key at Google AI Studio and add it as a repository secret named **`GEMINI_API_KEY`** (Settings → Secrets and variables → Actions → New repository secret).
3. Actions tab → **Content** → Run workflow → mode `generate`, level `N5`, count `3`.
4. The run downloads JMdict/KANJIDIC2, generates and checks 3 sets per type, and opens a **pull request** with the new questions.
5. Spot-check the PR (naturalness, one clear answer, explanations), then merge.
6. Run the workflow again with mode `publish` to attach the N5 pack to a GitHub Release.

### Option B: on your computer
```bash
pnpm install
```
Download `jmdict-eng-*.json.zip` and `kanjidic2-en-*.json.zip` from the jmdict-simplified releases on GitHub, unzip, then:
```bash
pnpm content import-data --jmdict path/to/jmdict-eng.json --kanjidic path/to/kanjidic2-en.json
```
```bash
GEMINI_API_KEY=your-key pnpm content generate --level N5 --type kanji_reading --count 5
```
Using a local model instead (free, lower quality, good for trying prompts):
```bash
GEN_PROVIDER=openai-compatible GEN_BASE_URL=http://127.0.0.1:11434/v1 GEN_MODEL=qwen3:8b pnpm content generate --level N5 --type context
```

## Open items

1. **JLPT word lists per level.** There are no official vocabulary lists since 2010. The common community lists (e.g. Tanos) need their licence checked before we bundle them. Until then:
   - the level check covers kanji only (from KANJIDIC2);
   - targets are left to the model.

   `import-data --vocab` accepts a list once chosen.
2. **N3 kanji.** KANJIDIC2 only has the old 4-level JLPT tags, so N3 needs another source (P1, when N3 starts).
3. **Human review sample.** Plan a native-speaker spot check of ~10% of each type before the first public pack.
4. **Cost.** Each accepted set costs about 2–6 model calls (generation + blind solve + retries). Measure on the first run and set `--count` accordingly.

## Next
- Phase 2 (desktop MVP): the app downloads packs, and the quiz, review and listening screens use real content.
