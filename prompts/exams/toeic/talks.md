# Part 4 · Talks (listening)

**Tests:** understanding a short talk: announcement, voicemail, tour, news. A set of 3 questions.

## Format
- `stimulus`: dialogue with ONE speaker (`M` or `F`) giving a talk of 80–140 words; `situation` like `Questions 1–3 refer to the following announcement.`; `question` = the first question.
- 3 questions with printed options.

## Rules
- Include at least one number, time or place that a question depends on.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "toeic",
  "level": "B1",
  "type": "talks",
  "stimulus": {
    "kind": "dialogue",
    "situation": "Questions 1–3 refer to the following announcement.",
    "lines": [
      [
        "F",
        "Good morning, shoppers. Today only, all winter coats are thirty percent off on the third floor. Our café on the ground floor is also offering free coffee with any purchase over fifty dollars. Please note that the store will close early today, at six p.m., for inventory. Thank you for shopping with us."
      ]
    ],
    "question": "Where is the announcement being made?"
  },
  "questions": [
    {
      "prompt": "Where is the announcement being made?",
      "options": [
        "At a train station",
        "In a department store",
        "At a restaurant",
        "In an office"
      ],
      "answer": 1,
      "explanations": [
        "Trains are not mentioned.",
        "Shoppers, coats on the third floor and a café: a department store.",
        "The café is only one part of the store.",
        "It's addressed to shoppers, not staff."
      ]
    },
    {
      "prompt": "What is on sale today?",
      "options": [
        "Coffee makers",
        "Winter coats",
        "Summer shoes",
        "Gift cards"
      ],
      "answer": 1,
      "explanations": [
        "Coffee is free with a purchase, not on sale.",
        "Winter coats are thirty percent off.",
        "Shoes are not mentioned.",
        "Gift cards are not mentioned."
      ]
    },
    {
      "prompt": "Why will the store close early?",
      "options": [
        "For a holiday",
        "For inventory",
        "For repairs",
        "For a staff meeting"
      ],
      "answer": 1,
      "explanations": [
        "No holiday is mentioned.",
        "It closes at six p.m. for inventory.",
        "Repairs are not mentioned.",
        "A meeting is not mentioned."
      ]
    }
  ],
  "itemRefs": [
    "inventory",
    "percent off"
  ]
}
```
