# 文脈規定 Contextually-defined words

**Tests:** choosing the word that fits the context.

## Format
- No stimulus. One question.
- `prompt`: a sentence with one blank `（　）`.
- `options`: 4 words of the same word class and form.

## Rules
- Only one option makes sense in the context; the others fit grammatically but not in meaning.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "context",
  "stimulus": null,
  "questions": [
    {
      "prompt": "さむいですから、まどを（　）ください。",
      "options": [
        "しめて",
        "あけて",
        "きて",
        "はいって"
      ],
      "answer": 0,
      "explanations": [
        "It is cold, so 'please close the window': しめて.",
        "あけて means open; opening the window would make it colder.",
        "きて (wear / come) does not go with まど.",
        "はいって means enter; you do not enter a window."
      ]
    }
  ],
  "itemRefs": [
    "しめる"
  ]
}
```
