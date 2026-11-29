# 文法形式の判断 Grammar form

**Tests:** choosing the particle or grammar form that fits.

## Format
- No stimulus. One question.
- `prompt`: a sentence with one blank `（　）`.
- `options`: 4 particles or grammar forms.

## Rules
- Distractors are forms learners confuse at this level (に/で/を, conjugations, similar patterns).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "grammar_form",
  "stimulus": null,
  "questions": [
    {
      "prompt": "わたしは {毎朝|まいあさ} パン（　）食べます。",
      "options": [
        "を",
        "に",
        "で",
        "が"
      ],
      "answer": 0,
      "explanations": [
        "を marks the object of an action: パンを 食べます.",
        "に marks a time or destination, not what you eat.",
        "で marks the place or means of an action, not the food.",
        "が marks the subject; the subject here is わたし (with は)."
      ]
    }
  ],
  "itemRefs": [
    "を"
  ]
}
```
