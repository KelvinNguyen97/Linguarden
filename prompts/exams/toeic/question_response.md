# Part 2 · Question–Response (listening)

**Tests:** choosing the best spoken reply to a question or statement. One question with 3 options.

## Format
- `stimulus`: dialogue with ONE line (the question), short `situation`, `question` = `Choose the best response.`, `spokenOptions: true`.
- `options`: 3 short spoken replies. `prompt` = `Choose the best response.`

## Rules
- Distractors repeat or echo words from the question, or answer a different question word (when/where/who).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "toeic",
  "level": "B1",
  "type": "question_response",
  "stimulus": {
    "kind": "dialogue",
    "situation": "At a train station.",
    "lines": [
      [
        "M",
        "When does the next train to Boston leave?"
      ]
    ],
    "question": "Choose the best response.",
    "spokenOptions": true
  },
  "questions": [
    {
      "prompt": "Choose the best response.",
      "options": [
        "Platform four.",
        "In about twenty minutes.",
        "Yes, I took it yesterday."
      ],
      "answer": 1,
      "explanations": [
        "This answers 'where', not 'when'.",
        "This answers 'when' the train leaves.",
        "A yes/no answer doesn't fit a 'when' question."
      ]
    }
  ],
  "itemRefs": [
    "when"
  ]
}
```
