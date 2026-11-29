# Part 6 · Text Completion

**Tests:** grammar, vocabulary and coherence in a short business text. A set of 3–4 questions.

## Format
- `stimulus`: `{ "kind": "passage", "title"?: ..., "text": ... }` (email, memo, notice, article) with numbered blanks `[1]`, `[2]`, …
- One question per blank, in order: `prompt` = `[n]`, `blank` = n.

## Rules
- At least one blank needs the surrounding sentences (tense, reference, connector).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "toeic",
  "level": "B1",
  "type": "text_completion",
  "stimulus": {
    "kind": "passage",
    "title": "To all staff",
    "text": "The cafeteria on the second floor will be closed next week [1] renovations. During this time, lunch [2] in the conference room on the third floor. We apologize for any [3] this may cause.\nFacilities Team"
  },
  "questions": [
    {
      "prompt": "[1]",
      "options": [
        "because",
        "although",
        "due to",
        "so that"
      ],
      "answer": 2,
      "explanations": [
        "'Because' must be followed by a clause, not a noun phrase like 'renovations'.",
        "'Although' shows contrast, which doesn't fit a reason.",
        "'Due to' + noun gives the reason: closed due to renovations.",
        "'So that' introduces a purpose clause."
      ],
      "blank": 1
    },
    {
      "prompt": "[2]",
      "options": [
        "will be served",
        "has served",
        "serving",
        "to serve"
      ],
      "answer": 0,
      "explanations": [
        "Future passive: lunch will be served next week.",
        "Present perfect active doesn't fit a future plan, and lunch doesn't serve.",
        "'Serving' alone can't be the main verb.",
        "'To serve' can't be the main verb of the sentence."
      ],
      "blank": 2
    },
    {
      "prompt": "[3]",
      "options": [
        "inconvenient",
        "inconvenience",
        "inconveniently",
        "inconvenienced"
      ],
      "answer": 1,
      "explanations": [
        "An adjective can't follow 'any' here without a noun.",
        "The noun 'inconvenience' fits: apologize for any inconvenience.",
        "An adverb can't be the object of 'for'.",
        "A past participle doesn't fit after 'any' in this phrase."
      ],
      "blank": 3
    }
  ],
  "itemRefs": [
    "due to",
    "passive future"
  ]
}
```
