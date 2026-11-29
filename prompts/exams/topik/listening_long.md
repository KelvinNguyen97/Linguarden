# 듣기 · 긴 대화 Longer listening

**Tests:** understanding a longer dialogue or talk (TOPIK II). A set of 2 questions.

## Format
- `stimulus`: dialogue of 5–8 lines or an interview; `question` = the first question.
- Two questions with printed options.

## Rules
- One question on a detail, one on the speaker's intention or the main idea.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "topik",
  "level": "TOPIK3",
  "type": "listening_long",
  "stimulus": {
    "kind": "dialogue",
    "situation": "남자와 여자가 이야기하고 있습니다.",
    "lines": [
      [
        "F",
        "요즘 회사에서 자전거로 출근하는 사람이 많아졌네요."
      ],
      [
        "M",
        "네, 회사에서 자전거 주차장을 만들고 샤워실도 생겼거든요."
      ],
      [
        "F",
        "그래서 저도 다음 달부터 자전거를 타 보려고요."
      ],
      [
        "M",
        "좋네요. 처음에는 일주일에 두 번 정도로 시작해 보세요."
      ]
    ],
    "question": "자전거로 출근하는 사람이 많아진 이유는 무엇입니까?"
  },
  "questions": [
    {
      "prompt": "자전거로 출근하는 사람이 많아진 이유는 무엇입니까?",
      "options": [
        "버스가 없어서",
        "회사에 자전거 주차장과 샤워실이 생겨서",
        "회사가 자전거를 줘서",
        "건강 검사를 해서"
      ],
      "answer": 1,
      "explanations": [
        "Buses are not mentioned.",
        "The man says the company built bike parking and showers.",
        "Free bikes are not mentioned.",
        "Health checks are not mentioned."
      ]
    },
    {
      "prompt": "남자는 여자에게 무엇을 권합니까?",
      "options": [
        "매일 자전거를 타라고",
        "처음에는 일주일에 두 번 정도 타라고",
        "버스를 타라고",
        "샤워실을 만들라고"
      ],
      "answer": 1,
      "explanations": [
        "He suggests starting slowly, not every day.",
        "처음에는 일주일에 두 번 정도로 시작해 보세요.",
        "He doesn't suggest the bus.",
        "The company already made the showers."
      ]
    }
  ],
  "itemRefs": [
    "-거든요",
    "-아/어 보세요"
  ]
}
```
