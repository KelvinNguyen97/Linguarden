# Grammar

**Tests:** choosing the grammatical form that fits in {{language}}.

## Format
- No stimulus. One question.
- `prompt`: a sentence with a blank `___`.
- `options`: 4 forms (tenses, moods, articles, prepositions).

## Rules
- Test points typical for the level (e.g. A2 past tenses, B1 subjunctive).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "cefr-es",
  "level": "B1",
  "type": "grammar_fill",
  "stimulus": null,
  "questions": [
    {
      "prompt": "Si mañana ___ buen tiempo, iremos a la playa.",
      "options": [
        "hará",
        "hace",
        "haga",
        "hizo"
      ],
      "answer": 1,
      "explanations": [
        "The future is not used after 'si' in real conditions.",
        "Real condition: si + present (hace), future in the main clause (iremos).",
        "The present subjunctive is not used after 'si'.",
        "The past 'hizo' doesn't fit a plan for tomorrow."
      ]
    }
  ],
  "itemRefs": [
    "si + presente"
  ]
}
```
