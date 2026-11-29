# 읽기 · 문법 Grammar

**Tests:** choosing the grammar form (endings, particles, connectors) that fits.

## Format
- No stimulus. One question.
- `prompt`: a sentence with a blank `___`.
- `options`: 4 forms of the same verb or 4 particles.

## Rules
- Distractors are forms learners confuse at this level.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "topik",
  "level": "TOPIK3",
  "type": "grammar_fill",
  "stimulus": null,
  "questions": [
    {
      "prompt": "비가 많이 ___ 우산을 가지고 가세요.",
      "options": [
        "오지만",
        "오니까",
        "오려고",
        "오는데도"
      ],
      "answer": 1,
      "explanations": [
        "-지만 shows contrast; rain is a reason here, not a contrast.",
        "-(으)니까 gives a reason for advice: it's raining a lot, so take an umbrella.",
        "-(으)려고 shows intention; rain has no intention.",
        "-는데도 means 'even though', which contradicts the advice."
      ]
    }
  ],
  "itemRefs": [
    "-(으)니까"
  ]
}
```
