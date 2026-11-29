# Text completion

**Tests:** grammar and vocabulary in a short text in {{language}}. A set of 3–5 questions.

## Format
- `stimulus`: `{ "kind": "passage", "title"?: ..., "text": ... }` with numbered blanks `[1]`, `[2]`, …
- One question per blank: `prompt` = `[n]`, `blank` = n.

## Rules
- At least one blank depends on the wider context.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "cefr-es",
  "level": "B1",
  "type": "cloze",
  "stimulus": {
    "kind": "passage",
    "title": "Un mensaje",
    "text": "Hola Marta:\nTe escribo [1] decirte que el sábado no puedo ir al cine. Mi hermano llega de Madrid y tengo que ir a [2] al aeropuerto. ¿Te parece bien si vamos el domingo [3] la tarde?\nUn abrazo,\nLuis"
  },
  "questions": [
    {
      "prompt": "[1]",
      "options": [
        "por",
        "para",
        "de",
        "en"
      ],
      "answer": 1,
      "explanations": [
        "'Por' expresses cause, not purpose here.",
        "'Para' + infinitive expresses purpose: to tell you.",
        "'De' doesn't introduce a purpose.",
        "'En' doesn't fit before 'decirte'."
      ],
      "blank": 1
    },
    {
      "prompt": "[2]",
      "options": [
        "buscando",
        "busco",
        "buscarlo",
        "buscado"
      ],
      "answer": 2,
      "explanations": [
        "After 'ir a' Spanish needs an infinitive, not a gerund.",
        "A conjugated verb can't follow 'ir a'.",
        "Ir a + infinitive with the object pronoun: ir a buscarlo = go to pick him up.",
        "A past participle can't follow 'ir a'."
      ],
      "blank": 2
    },
    {
      "prompt": "[3]",
      "options": [
        "con",
        "a",
        "por",
        "de"
      ],
      "answer": 2,
      "explanations": [
        "'Con la tarde' is not a time expression.",
        "'A la tarde' is not standard for 'in the afternoon'.",
        "Por la tarde = in the afternoon.",
        "'De la tarde' only follows a clock time (a las cinco de la tarde)."
      ],
      "blank": 3
    }
  ],
  "itemRefs": [
    "para + infinitivo",
    "ir a + infinitivo",
    "por la tarde"
  ]
}
```
