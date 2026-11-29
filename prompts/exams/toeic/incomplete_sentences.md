# Part 5 · Incomplete Sentences

**Tests:** grammar and vocabulary in single business sentences.

## Format
- No stimulus. One question.
- `prompt`: one sentence with a blank `___`.
- `options`: 4 words or phrases, often forms of the same word or similar prepositions/conjunctions.

## Rules
- Workplace context (offices, travel, retail, HR, finance).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "toeic",
  "level": "B1",
  "type": "incomplete_sentences",
  "stimulus": null,
  "questions": [
    {
      "prompt": "The quarterly report must be submitted ___ Friday at 5 p.m.",
      "options": [
        "until",
        "by",
        "since",
        "during"
      ],
      "answer": 1,
      "explanations": [
        "'Until' means an action continues up to a time; submitting is a single action with a deadline.",
        "'By' marks a deadline: submitted no later than Friday at 5 p.m.",
        "'Since' needs a past starting point and a perfect tense.",
        "'During' needs a period of time, not a deadline."
      ]
    }
  ],
  "itemRefs": [
    "by (deadline)"
  ]
}
```
