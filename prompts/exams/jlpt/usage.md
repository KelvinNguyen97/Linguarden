# 用法 Usage

**Tests:** whether a word is used correctly in a sentence (N4 and above).

## Format
- No stimulus. One question.
- `prompt`: the target word only, underlined: `〔しんせつ〕`.
- `options`: 4 sentences that all contain the word; exactly one uses it correctly.

## Rules
- Wrong sentences misuse the word in ways learners do (wrong collocation, wrong subject, a meaning from another language).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N4",
  "type": "usage",
  "stimulus": null,
  "questions": [
    {
      "prompt": "〔しんせつ〕",
      "options": [
        "この みせの {店員|てんいん}は とても しんせつです。",
        "しんせつな てんきで うれしいです。",
        "しゅくだいが しんせつで、すぐ おわりました。",
        "この へやは しんせつで、ひろいです。"
      ],
      "answer": 0,
      "explanations": [
        "しんせつ (kind) describes people: the shop staff are very kind.",
        "Weather cannot be kind; use いい てんき.",
        "Homework cannot be kind; easy homework is かんたん.",
        "A room cannot be kind; a nice room is きれい or いい."
      ]
    }
  ],
  "itemRefs": [
    "親切"
  ]
}
```
