# ポイント理解 Point comprehension (listening)

**Tests:** catching a key detail (reason, time, thing). One question.

## Format
- Same stimulus format as task_listening.
- The question is given before the dialogue so the learner knows what to listen for.

## Rules
- Several plausible details are mentioned; only one answers the question.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "point_listening",
  "stimulus": {
    "kind": "dialogue",
    "situation": "女の人と 男の人が 話しています。",
    "lines": [
      [
        "M",
        "きのうは 何を しましたか。"
      ],
      [
        "F",
        "{朝|あさ}は {図書館|としょかん}で 本を 読みました。午後は 友だちと {映画|えいが}を 見ました。"
      ],
      [
        "M",
        "いいですね。{夜|よる}は？"
      ],
      [
        "F",
        "{夜|よる}は うちで {手紙|てがみ}を 書きました。"
      ]
    ],
    "question": "女の人は 午後 何を しましたか。"
  },
  "questions": [
    {
      "prompt": "女の人は 午後 何を しましたか。",
      "options": [
        "本を 読みました",
        "{映画|えいが}を 見ました",
        "{手紙|てがみ}を 書きました",
        "かいものを しました"
      ],
      "answer": 1,
      "explanations": [
        "Reading was in the morning (朝).",
        "午後は 友だちと 映画を 見ました.",
        "Writing a letter was at night (夜).",
        "Shopping is never mentioned."
      ]
    }
  ],
  "itemRefs": [
    "午後"
  ]
}
```
