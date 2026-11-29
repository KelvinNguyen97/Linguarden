# 읽기 · 짧은 글 Short reading

**Tests:** understanding a notice, ad or short text. One question.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }` or a document of 2–6 lines.
- Typical question: `이 글의 내용과 같은 것을 고르십시오.` (choose what matches the text).

## Rules
- Only one option matches; others change a time, day or condition.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "topik",
  "level": "TOPIK2",
  "type": "reading_short",
  "stimulus": {
    "kind": "passage",
    "text": "도서관 이용 안내\n월요일은 쉽니다.\n평일: 오전 9시 ~ 오후 8시\n주말: 오전 10시 ~ 오후 5시"
  },
  "questions": [
    {
      "prompt": "이 글의 내용과 같은 것을 고르십시오.",
      "options": [
        "주말에는 오후 8시까지 합니다.",
        "월요일에는 도서관에 갈 수 없습니다.",
        "평일에는 오전 10시에 엽니다.",
        "도서관은 매일 엽니다."
      ],
      "answer": 1,
      "explanations": [
        "Weekends close at 5 p.m.",
        "월요일은 쉽니다: closed on Mondays.",
        "Weekdays open at 9 a.m.",
        "It is closed on Mondays, so not every day."
      ]
    }
  ],
  "itemRefs": [
    "이용 안내"
  ]
}
```
