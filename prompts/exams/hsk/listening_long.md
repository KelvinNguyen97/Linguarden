# 听力 · 长对话 Longer dialogue (listening)

**Tests:** understanding a longer conversation (HSK4+). A set of 2–3 questions.

## Format
- `stimulus`: dialogue of 5–8 lines; `question` = the first question.
- 2–3 questions with printed options.

## Rules
- Questions follow the order of the conversation.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "hsk",
  "level": "HSK4",
  "type": "listening_long",
  "stimulus": {
    "kind": "dialogue",
    "situation": "男的和女的在说话。",
    "lines": [
      [
        "M",
        "这个周末你有什么打算？"
      ],
      [
        "F",
        "本来想去爬山，可是天气预报说会下雨。"
      ],
      [
        "M",
        "那我们去看那个新的画展吧，在博物馆三楼。"
      ],
      [
        "F",
        "好主意！我们周六上午去，人可能少一点儿。"
      ]
    ],
    "question": "女的本来周末想做什么？"
  },
  "questions": [
    {
      "prompt": "女的本来周末想做什么？",
      "options": [
        "看画展",
        "爬山",
        "去博物馆工作",
        "在家休息"
      ],
      "answer": 1,
      "explanations": [
        "The exhibition is the man's suggestion.",
        "本来想去爬山: she originally wanted to go hiking.",
        "Working at the museum isn't mentioned.",
        "Resting at home isn't mentioned."
      ]
    },
    {
      "prompt": "他们决定什么时候去看画展？",
      "options": [
        "周五晚上",
        "周六上午",
        "周六下午",
        "周日上午"
      ],
      "answer": 1,
      "explanations": [
        "Friday isn't mentioned.",
        "She suggests Saturday morning, when there may be fewer people.",
        "She chooses the morning, not the afternoon.",
        "Sunday isn't mentioned."
      ]
    }
  ],
  "itemRefs": [
    "本来",
    "画展"
  ]
}
```
