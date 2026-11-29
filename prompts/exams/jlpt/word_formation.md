# 語形成 Word formation

**Tests:** prefixes, suffixes and compounds (N2).

## Format
- No stimulus. One question.
- `prompt`: a sentence with a blank `（　）` directly before or after a word, where an affix belongs.
- `options`: 4 affixes or compound parts (e.g. 非 / 不 / 無 / 未).

## Rules
- Only one option forms a real, common word in this context; explanations name the word it forms and why the others don't exist or don't fit.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N2",
  "type": "word_formation",
  "stimulus": null,
  "questions": [
    {
      "prompt": "会議中に大声で電話をするなんて、（　）常識だ。",
      "options": [
        "非",
        "不",
        "無",
        "未"
      ],
      "answer": 0,
      "explanations": [
        "非常識 (lacking common sense) is the fixed word for behaviour that ignores social norms.",
        "不 forms words like 不注意 or 不便, but 不常識 is not a word.",
        "無 forms words like 無責任, but 無常識 is not used.",
        "未 means 'not yet' (未経験, 未完成); 未常識 is not a word."
      ]
    }
  ],
  "itemRefs": [
    "非常識"
  ]
}
```
