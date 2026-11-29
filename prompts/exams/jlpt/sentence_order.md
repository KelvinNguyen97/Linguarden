# 文の組み立て Sentence composition

**Tests:** putting four pieces in order; the answer is the piece in the ★ slot.

## Format
- No stimulus. One question.
- `prompt`: a sentence with four slots `＿＿` and one `★`, e.g. `つくえの ＿＿ ＿＿ ★ ＿＿ あります。`
- `options`: the 4 pieces, shuffled.
- `correctOrder`: indexes of options in the right order. `starSlot`: 0-based slot of the ★ (default 2).
- `answer`: the option in the ★ slot (`correctOrder[starSlot]`).

## Rules
- Only one order is grammatical and natural.
- Explanations say where each piece goes and why.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "sentence_order",
  "stimulus": null,
  "questions": [
    {
      "prompt": "つくえの ＿＿ ＿＿ ★ ＿＿ あります。",
      "options": [
        "ほん",
        "うえ",
        "が",
        "に"
      ],
      "answer": 0,
      "explanations": [
        "ほん is the thing that exists, so it goes in the 3rd slot (★), just before が.",
        "うえ follows つくえの ('top of the desk'), so it is 1st.",
        "が marks the subject of あります, so it is last.",
        "に marks where something is, so it follows うえ in the 2nd slot."
      ],
      "correctOrder": [
        1,
        3,
        0,
        2
      ],
      "starSlot": 2
    }
  ],
  "itemRefs": [
    "にあります"
  ]
}
```
