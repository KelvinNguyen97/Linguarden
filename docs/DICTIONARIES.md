# Offline dictionaries

Linguarden can download one dictionary per language (Settings → Offline dictionaries, or the
Dictionary page). After that, these work with no internet and no AI:

- **Look up**: type a word, or select a word anywhere in the app (questions, passages,
  explanations, tutor chat) to see its reading and meanings in a popup. Inflected forms are found too
  (食べなかった → 食べる, went → go, hablo → hablar, 먹어요 → 먹다). Any entry can be added to reviews.
- **Characters**: kanji and hanzi cards with meanings, readings, stroke count, grade, JLPT level,
  radical and an animated stroke order.
- **Check text**: on the Dictionary page and with “Quick check” on the Writing page. Every word is
  matched against the dictionary; words it doesn't know are marked (useful for spelling and accents).
  English text is also checked for grammar and spelling by [Harper](https://github.com/Automattic/harper),
  which runs inside the app. Japanese text lists the kanji above your JLPT level.

For explanations of grammar in other languages, use the Tutor or Writing review with a local model
(Ollama or LM Studio): that also works offline.

## Sources

| Language | Data | Licence |
| --- | --- | --- |
| Japanese | JMdict and KANJIDIC2 (EDRDG) via jmdict-simplified; KanjiVG stroke order | CC BY-SA 4.0; CC BY-SA 3.0 |
| Chinese | CC-CEDICT (MDBG); Make Me a Hanzi characters and strokes | CC BY-SA 4.0; LGPL / Arphic Public License |
| English | WordNet 3.1 (Princeton) and its irregular-form lists | WordNet License |
| Korean, Spanish, French, German, Italian, Portuguese, Russian, Vietnamese, Indonesian, Thai, Arabic, Hindi | English Wiktionary, extracted by wiktextract / kaikki.org | CC BY-SA 4.0 and GFDL |

Each pack carries its own credit, shown at the bottom of the Dictionary page. The app's code is MIT;
the dictionary files are separate downloads under the licences above.

## Building the packs

`.github/workflows/dictionaries.yml` (run from the Actions tab, or on changes to `tools/dict-build`)
downloads the sources, builds `dict-<lang>.sqlite.gz` with `tools/dict-build`, and uploads them with
`dictionaries.json` (sizes, sha256, licences) to the `dictionaries` release. The app checks the
sha256 before installing. The schema is described in `tools/dict-build/src/pack.ts`.

Sizes (download): Japanese 18 MB, Chinese 18 MB, English 11 MB, Korean 5 MB, Spanish 33 MB,
French 17 MB, German 28 MB, Italian 26 MB, Portuguese 19 MB, Russian 29 MB, others 1–9 MB.
