# 言い換え類義 Paraphrases

**Tests:** finding the expression with the closest meaning.

## Format
- No stimulus. One question.
- `prompt`: a sentence with an underlined word or phrase `〔...〕`.
- `options`: 4 full sentences; one has the same meaning as the prompt.

## Rules
- Wrong options change the meaning: opposite, related-but-different, or a different time or person.
- Keep the rest of each sentence identical to the prompt where possible.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "paraphrase",
  "stimulus": null,
  "questions": [
    {
      "prompt": "きのうは 〔ひまでした〕。",
      "options": [
        "きのうは いそがしかったです。",
        "きのうは いそがしくなかったです。",
        "きのうは げんきでした。",
        "きのうは たのしかったです。"
      ],
      "answer": 1,
      "explanations": [
        "ひま means free, not busy. This is the opposite.",
        "ひま (free time) means the same as いそがしくない (not busy).",
        "げんき means healthy or energetic, not free.",
        "たのしい means fun. Being free does not mean it was fun."
      ]
    }
  ],
  "itemRefs": [
    "ひま"
  ]
}
```
