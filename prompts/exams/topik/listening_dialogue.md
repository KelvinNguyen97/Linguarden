# 듣기 · 대화 Dialogue (listening)

**Tests:** understanding a short dialogue. One question.

## Format
- `stimulus`: dialogue of 2–4 lines (M/F); `question` = the question; options printed.

## Rules
- Typical questions: what the man/woman will do next, or what matches the dialogue.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "topik",
  "level": "TOPIK2",
  "type": "listening_dialogue",
  "stimulus": {
    "kind": "dialogue",
    "situation": "남자와 여자가 이야기하고 있습니다.",
    "lines": [
      [
        "M",
        "이 책 언제까지 돌려줘야 해요?"
      ],
      [
        "F",
        "다음 주 금요일까지요. 늦으면 하루에 백 원씩 내야 해요."
      ]
    ],
    "question": "남자는 책을 언제까지 돌려줘야 합니까?"
  },
  "questions": [
    {
      "prompt": "남자는 책을 언제까지 돌려줘야 합니까?",
      "options": [
        "오늘",
        "다음 주 금요일",
        "이번 주 금요일",
        "내일"
      ],
      "answer": 1,
      "explanations": [
        "Today isn't mentioned.",
        "다음 주 금요일까지요: by next Friday.",
        "It's next week's Friday, not this week's.",
        "Tomorrow isn't mentioned."
      ]
    }
  ],
  "itemRefs": [
    "언제까지"
  ]
}
```
