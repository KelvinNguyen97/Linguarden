# 統合理解 Integrated listening

**Tests:** combining several pieces of spoken information (N2, N1). A set of 2–3 questions; the first part is often one question, the last part two.

## Format
- `stimulus`: a dialogue where one speaker gives information (e.g. options described on the radio) and others discuss which to choose.
- `options`: printed short labels (e.g. the four options' names), the same for each question; each question asks about a different person's choice.

## Rules
- Each person's choice must follow from combining the information with what they say they want; no option may fit two people's stated needs equally.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N2",
  "type": "integrated_listening",
  "stimulus": {
    "kind": "dialogue",
    "situation": "ラジオを聞きながら、夫と妻が話しています。",
    "lines": [
      [
        "N",
        "市民センターでは、来月から四つの講座が始まります。一つ目は料理教室で、土曜日の午前です。二つ目は英会話で、平日の夜です。三つ目は写真教室で、日曜日の午後、カメラは貸し出します。四つ目はヨガで、平日の朝です。"
      ],
      [
        "M",
        "英会話、行きたいけど、平日の夜は残業が多いからなあ。週末なら行けるんだけど。カメラは持ってないけど、写真はずっと興味があったんだ。"
      ],
      [
        "F",
        "私は朝が苦手だから、早い時間はちょっと…。仕事のあとなら毎日空いてるし、海外旅行の前に話せるようになりたいな。"
      ]
    ],
    "question": "夫と妻は、どの講座に行きますか。"
  },
  "questions": [
    {
      "prompt": "夫はどの講座に行きますか。",
      "options": [
        "料理教室",
        "英会話",
        "写真教室",
        "ヨガ"
      ],
      "answer": 2,
      "explanations": [
        "Cooking is on Saturday, but he never mentions wanting to cook.",
        "He wants English, but weekday evenings clash with overtime.",
        "He can go on weekends, has long wanted photography, and cameras are lent: the Sunday photo class.",
        "Yoga is on weekday mornings, and he never mentions it."
      ]
    },
    {
      "prompt": "妻はどの講座に行きますか。",
      "options": [
        "料理教室",
        "英会話",
        "写真教室",
        "ヨガ"
      ],
      "answer": 1,
      "explanations": [
        "Saturday morning is early, which she says she dislikes.",
        "She is free after work every day and wants to speak before travelling abroad: weekday-evening English.",
        "Photography is never mentioned by her.",
        "Yoga is in the morning, and she is not a morning person."
      ]
    }
  ],
  "itemRefs": [
    "講座"
  ]
}
```
