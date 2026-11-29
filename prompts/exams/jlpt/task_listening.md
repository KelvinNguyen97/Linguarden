# 課題理解 Task-based comprehension (listening)

**Tests:** what someone will do next, after hearing instructions or a discussion. One question.

## Format
- `stimulus`: a dialogue: `situation` (narrator's first line), `lines` as `[speaker, text]` (F = woman, M = man), and `question` (read before and after).
- `prompt` = the question text; `options` = 4 short printed answers.
- The script is hidden from the learner and played with text-to-speech.

## Rules
- Natural spoken Japanese. Include at least one change of plan or correction so that listening carefully matters.
- Every option is mentioned or implied in the dialogue; only one matches what the person will actually do.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "task_listening",
  "stimulus": {
    "kind": "dialogue",
    "situation": "男の人と 女の人が 話しています。",
    "lines": [
      [
        "F",
        "あしたの パーティー、{飲み物|のみもの}は もう 買いましたか。"
      ],
      [
        "M",
        "ジュースは 買いました。でも、{お茶|おちゃ}は まだです。"
      ],
      [
        "F",
        "じゃあ、{お茶|おちゃ}を おねがいします。コップは わたしが {持って|もって} いきます。"
      ],
      [
        "M",
        "わかりました。ケーキは？"
      ],
      [
        "F",
        "ケーキは {田中|たなか}さんが {作ります|つくります}よ。"
      ]
    ],
    "question": "男の人は 何を 買いますか。"
  },
  "questions": [
    {
      "prompt": "男の人は 何を 買いますか。",
      "options": [
        "ジュース",
        "{お茶|おちゃ}",
        "コップ",
        "ケーキ"
      ],
      "answer": 1,
      "explanations": [
        "He already bought juice: ジュースは 買いました.",
        "Tea is not bought yet, and she asks him to get it.",
        "The woman will bring the cups.",
        "Tanaka-san is making the cake."
      ]
    }
  ],
  "itemRefs": [
    "飲み物"
  ]
}
```
