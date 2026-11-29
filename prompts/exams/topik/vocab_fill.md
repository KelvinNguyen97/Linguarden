# 읽기 · 어휘 Vocabulary

**Tests:** choosing the word that fits a sentence.

## Format
- No stimulus. One question.
- `prompt`: a sentence with a blank `___`.
- `options`: 4 words of the same form.

## Rules
- Vocabulary at the target TOPIK level.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "topik",
  "level": "TOPIK2",
  "type": "vocab_fill",
  "stimulus": null,
  "questions": [
    {
      "prompt": "배가 고파서 식당에서 밥을 ___.",
      "options": [
        "마셨어요",
        "먹었어요",
        "입었어요",
        "읽었어요"
      ],
      "answer": 1,
      "explanations": [
        "마시다 is for drinks, not rice.",
        "먹다 (eat) goes with 밥: I was hungry, so I ate.",
        "입다 is for clothes.",
        "읽다 is for books."
      ]
    }
  ],
  "itemRefs": [
    "먹다"
  ]
}
```
