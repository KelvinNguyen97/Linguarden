# 内容理解(短文) Short passage

**Tests:** understanding a short text (memo, note, email). One question.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }` of about 80–150 characters at N5/N4.
- One question about the main point or a key detail.

## Rules
- The answer must be stated or clearly implied in the text; distractors mix details from the text incorrectly.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "short_passage",
  "stimulus": {
    "kind": "passage",
    "text": "リンさんへ\nあしたの テストは 九時からです。えんぴつと けしゴムを わすれないで ください。じしょは つかいません。\n{山田|やまだ}"
  },
  "questions": [
    {
      "prompt": "リンさんは あした 何を {持って|もって} 行きますか。",
      "options": [
        "えんぴつと けしゴム",
        "えんぴつと じしょ",
        "じしょだけ",
        "けしゴムと じしょ"
      ],
      "answer": 0,
      "explanations": [
        "The note says not to forget a pencil and an eraser.",
        "The dictionary is not used: じしょは つかいません.",
        "The dictionary is not needed at all.",
        "The eraser is right, but the dictionary is not used."
      ]
    }
  ],
  "itemRefs": [
    "わすれる"
  ]
}
```
