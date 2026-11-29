# 漢字読み Kanji reading

**Tests:** reading of a kanji word in context.

## Format
- No stimulus. One question.
- `prompt`: a short sentence with the target word underlined: `〔新しい〕`. Other words are mostly kana.
- `options`: 4 readings in hiragana.
- `dictionaryForm`: the target's dictionary form and reading, e.g. `{"word": "新しい", "reading": "あたらしい"}`.

## Rules
- Distractors are realistic reading mistakes: voicing (た/だ), long vowels (こう/こ), small っ, on'yomi vs kun'yomi, swapped kana.
- The target must be a common {{level}} word written in kanji that a {{level}} learner is expected to read.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "kanji_reading",
  "stimulus": null,
  "questions": [
    {
      "prompt": "きのう 〔新しい〕 くつを 買いました。",
      "options": [
        "あたらしい",
        "あだらしい",
        "あらたしい",
        "あたしらい"
      ],
      "answer": 0,
      "explanations": [
        "新しい is read あたらしい (new).",
        "Wrong voicing: there is no だ in あたらしい.",
        "ら and た are swapped; あらたしい is not a word.",
        "The kana are in the wrong order; the reading ends in -らしい."
      ],
      "dictionaryForm": {
        "word": "新しい",
        "reading": "あたらしい"
      }
    }
  ],
  "itemRefs": [
    "新しい"
  ]
}
```
