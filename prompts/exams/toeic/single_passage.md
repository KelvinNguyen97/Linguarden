# Part 7 · Single Passage

**Tests:** reading a notice, ad, email, form or article. A set of 2–4 questions.

## Format
- `stimulus`: `{ "kind": "passage", "title"?: ..., "text": ... }` of 80–250 words.
- Questions ask about purpose, details, inferences and calculations from the text.

## Rules
- Numbers and dates must be consistent; inference questions must have clear support.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "toeic",
  "level": "B1",
  "type": "single_passage",
  "stimulus": {
    "kind": "passage",
    "title": "Greenfield Library: Saturday Workshops",
    "text": "Learn to build a simple website in three Saturday sessions (May 6, 13 and 20), 10 a.m. to noon. The workshop is free for library members; non-members pay $15 per session. Laptops are provided, but space is limited to 12 people. Register at the front desk or call 555-0142 by May 3."
  },
  "questions": [
    {
      "prompt": "What is being advertised?",
      "options": [
        "A job opening at a library",
        "A series of computer classes",
        "A sale of used laptops",
        "A book club meeting"
      ],
      "answer": 1,
      "explanations": [
        "No job is mentioned.",
        "Three sessions on building a website: a series of classes.",
        "Laptops are provided for the class, not sold.",
        "Books and clubs are not mentioned."
      ]
    },
    {
      "prompt": "How much would a non-member pay to attend all the sessions?",
      "options": [
        "$0",
        "$15",
        "$36",
        "$45"
      ],
      "answer": 3,
      "explanations": [
        "Free only for members.",
        "$15 is the price of one session.",
        "$36 doesn't match any combination in the notice.",
        "Three sessions at $15 each = $45."
      ]
    }
  ],
  "itemRefs": [
    "workshop",
    "register"
  ]
}
```
