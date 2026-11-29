# 表記 Orthography

**Tests:** writing a word in kanji or katakana.

## Format
- No stimulus. One question.
- `prompt`: a sentence with the target written in hiragana and underlined: `〔でんしゃ〕`.
- `options`: 4 spellings; the correct one plus look-alike kanji or katakana mistakes.
- `dictionaryForm`: the correct spelling and its reading.

## Rules
- Distractors use visually similar kanji (電/雷, 休/体) or wrong katakana (シ/ツ, ソ/ン), never random characters.
- Options may contain kanji above {{level}} (they are distractors), but the prompt may not.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "orthography",
  "stimulus": null,
  "questions": [
    {
      "prompt": "〔でんしゃ〕で がっこうへ いきます。",
      "options": [
        "電車",
        "雷車",
        "電東",
        "雪車"
      ],
      "answer": 0,
      "explanations": [
        "電車 (でんしゃ, train) = 電 electricity + 車 vehicle.",
        "雷 means thunder (かみなり), not electricity.",
        "東 means east; the second kanji must be 車.",
        "雪 means snow (ゆき); the first kanji must be 電."
      ],
      "dictionaryForm": {
        "word": "電車",
        "reading": "でんしゃ"
      }
    }
  ],
  "itemRefs": [
    "電車"
  ]
}
```
