# 概要理解 Summary comprehension (listening)

**Tests:** the speaker's main point or intention in a monologue or conversation (N3 and above). One question.

## Format
- `stimulus`: a dialogue with mostly ONE speaker (a talk, announcement or voicemail); `spokenOptions: true`. The question is asked only AFTER the talk, so `question` is read once at the end.
- `options`: 4 short summaries, spoken (not printed).

## Rules
- The answer is the overall point, never a single detail; distractors are details or partial summaries.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N3",
  "type": "summary_listening",
  "stimulus": {
    "kind": "dialogue",
    "situation": "ラジオで、医者が話しています。",
    "lines": [
      [
        "M",
        "夜、なかなか眠れないという人が増えています。眠る前にスマートフォンを見ると、画面の光で頭が起きてしまいます。また、休みの日に昼まで寝ていると、体の時計がずれてしまいます。毎朝同じ時間に起きて、朝の光を浴びること、そして寝る一時間前には画面を見ないこと。これだけで、ずいぶん眠りやすくなりますよ。"
      ]
    ],
    "question": "医者は何について話していますか。",
    "spokenOptions": true
  },
  "questions": [
    {
      "prompt": "医者は何について話していますか。",
      "options": [
        "スマートフォンの正しい使い方",
        "よく眠るための生活の習慣",
        "休みの日の過ごし方",
        "朝ごはんの大切さ"
      ],
      "answer": 1,
      "explanations": [
        "Phones are one example inside the talk, not its topic.",
        "The whole talk is about habits that help you sleep: same wake time, morning light, no screens before bed.",
        "Weekend sleeping-in is one detail used as a warning.",
        "Breakfast is never mentioned."
      ]
    }
  ],
  "itemRefs": [
    "習慣"
  ]
}
```
