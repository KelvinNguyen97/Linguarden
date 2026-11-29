# Listening

**Tests:** understanding a short dialogue in {{language}}. One question.

## Format
- `stimulus`: dialogue of 2–5 lines (M/F); `question` = the question; options printed.

## Rules
- The answer depends on understanding, e.g. a change of plan.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "cefr-es",
  "level": "A2",
  "type": "listening_dialogue",
  "stimulus": {
    "kind": "dialogue",
    "situation": "Dos amigos hablan por teléfono.",
    "lines": [
      [
        "F",
        "¿Quedamos a las siete en la plaza?"
      ],
      [
        "M",
        "Mejor a las ocho, que salgo tarde del trabajo."
      ],
      [
        "F",
        "Vale, a las ocho entonces."
      ]
    ],
    "question": "¿A qué hora van a quedar?"
  },
  "questions": [
    {
      "prompt": "¿A qué hora van a quedar?",
      "options": [
        "A las seis",
        "A las siete",
        "A las ocho",
        "A las nueve"
      ],
      "answer": 2,
      "explanations": [
        "Six isn't mentioned.",
        "Seven was the first idea, but they changed it.",
        "He suggests eight and she agrees.",
        "Nine isn't mentioned."
      ]
    }
  ],
  "itemRefs": [
    "quedar"
  ]
}
```
