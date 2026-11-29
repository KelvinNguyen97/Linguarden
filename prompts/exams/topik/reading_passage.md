# 읽기 · 긴 글 Longer reading

**Tests:** understanding a longer text (TOPIK II). A set of 2 questions.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }` of 200–400 characters.
- Two questions: a detail or blank-fill, and the main idea or the writer's attitude.

## Rules
- The main-idea answer must be stated or clearly implied.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "topik",
  "level": "TOPIK3",
  "type": "reading_passage",
  "stimulus": {
    "kind": "passage",
    "text": "요즘 회사 근처 공원에서 점심을 먹는 직장인이 늘고 있다. 식당은 사람이 많아서 오래 기다려야 하지만, 공원에서는 조용히 쉬면서 식사를 할 수 있기 때문이다. 한 회사원은 \"도시락을 먹고 잠깐 산책을 하면 오후에 일이 더 잘 된다\"고 말했다. 이에 따라 공원 안에 의자와 그늘을 더 만들자는 의견도 나오고 있다."
  },
  "questions": [
    {
      "prompt": "직장인들이 공원에서 점심을 먹는 이유는 무엇입니까?",
      "options": [
        "식당 음식이 비싸서",
        "조용히 쉬면서 먹을 수 있어서",
        "회사에 식당이 없어서",
        "공원에서 음식을 팔아서"
      ],
      "answer": 1,
      "explanations": [
        "Price is not mentioned.",
        "The text says they can rest quietly while eating.",
        "The company's own canteen is not mentioned.",
        "Food sales in the park are not mentioned."
      ]
    },
    {
      "prompt": "이 글의 중심 내용으로 알맞은 것을 고르십시오.",
      "options": [
        "공원에서 점심을 먹는 직장인이 늘고 있다.",
        "식당에서 오래 기다리는 것이 좋다.",
        "산책은 건강에 좋지 않다.",
        "공원에 의자가 너무 많다."
      ],
      "answer": 0,
      "explanations": [
        "The first sentence states the main topic and the rest explains it.",
        "Waiting at restaurants is presented as a drawback.",
        "The worker says a walk helps his afternoon work.",
        "People want MORE benches, not fewer."
      ]
    }
  ],
  "itemRefs": [
    "늘다",
    "-기 때문이다"
  ]
}
```
