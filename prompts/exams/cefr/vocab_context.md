# Vocabulary in context

**Tests:** choosing the word that fits a sentence in {{language}}.

## Format
- No stimulus. One question.
- `prompt`: one {{language}} sentence with a blank `___`.
- `options`: 4 words of the same word class.

## Rules
- Use the exam id from the task (e.g. `cefr-es`).

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "cefr-es",
  "level": "A2",
  "type": "vocab_context",
  "stimulus": null,
  "questions": [
    {
      "prompt": "Necesito ___ dinero del cajero antes de ir al mercado.",
      "options": [
        "poner",
        "sacar",
        "dejar",
        "llevar"
      ],
      "answer": 1,
      "explanations": [
        "Poner (put) doesn't go with taking money out of an ATM.",
        "Sacar dinero del cajero means to withdraw money from the ATM.",
        "Dejar means to leave something; it's the opposite meaning.",
        "Llevar (carry) doesn't combine with 'del cajero' this way."
      ]
    }
  ],
  "itemRefs": [
    "sacar dinero"
  ]
}
```
