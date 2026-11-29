# 即時応答 Quick response (listening)

**Tests:** choosing the right reply to a short utterance. One question with 3 options.

## Format
- `stimulus`: a dialogue with ONE line (the utterance), a short `situation`, `question` = `いちばん いい こたえを えらんで ください。`, and `spokenOptions: true`.
- `options`: exactly 3 replies; they are spoken, not printed, so keep each short.
- `prompt` = `いちばん いい こたえを えらんで ください。`

## Rules
- Wrong replies are grammatical but don't answer the utterance (wrong question word, wrong tense, misheard key word).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "quick_response",
  "stimulus": {
    "kind": "dialogue",
    "situation": "みちで 話しています。",
    "lines": [
      [
        "F",
        "すみません、駅は どこですか。"
      ]
    ],
    "question": "いちばん いい こたえを えらんで ください。",
    "spokenOptions": true
  },
  "questions": [
    {
      "prompt": "いちばん いい こたえを えらんで ください。",
      "options": [
        "あそこの {銀行|ぎんこう}の 前です。",
        "電車で 来ました。",
        "三時に {着|つ}きます。"
      ],
      "answer": 0,
      "explanations": [
        "It answers 'where': in front of that bank.",
        "This answers 'how did you come', not 'where is the station'.",
        "This answers 'when', not 'where'."
      ]
    }
  ],
  "itemRefs": [
    "どこ"
  ]
}
```
