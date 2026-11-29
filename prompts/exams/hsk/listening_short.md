# 听力 · 短对话 Short dialogue (listening)

**Tests:** understanding a short dialogue. One question.

## Format
- `stimulus`: dialogue of 2–4 lines between M and F; `situation` short; `question` = the question asked after the dialogue.
- `options`: 4 short printed answers.

## Rules
- The answer requires understanding, not just catching one repeated word.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "hsk",
  "level": "HSK3",
  "type": "listening_short",
  "stimulus": {
    "kind": "dialogue",
    "situation": "男的和女的在说话。",
    "lines": [
      [
        "F",
        "你怎么还不走？电影七点开始。"
      ],
      [
        "M",
        "我在等我妹妹，她说十分钟以后到。"
      ]
    ],
    "question": "男的在等谁？"
  },
  "questions": [
    {
      "prompt": "男的在等谁？",
      "options": [
        "朋友",
        "妹妹",
        "同事",
        "老师"
      ],
      "answer": 1,
      "explanations": [
        "Friends are not mentioned.",
        "我在等我妹妹: he is waiting for his younger sister.",
        "Colleagues are not mentioned.",
        "Teachers are not mentioned."
      ]
    }
  ],
  "itemRefs": [
    "等"
  ]
}
```
