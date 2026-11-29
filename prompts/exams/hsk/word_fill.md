# 阅读 · 选词填空 Word fill

**Tests:** choosing the word that fits a sentence.

## Format
- No stimulus. One question.
- `prompt`: one sentence with a blank `___`.
- `options`: 4 words of the same word class.
- HSK1–2: give pinyin over every word with `{汉字|pīnyīn}`; HSK3 and above: no pinyin.

## Rules
- Only words from the target HSK level or below.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "hsk",
  "level": "HSK3",
  "type": "word_fill",
  "stimulus": null,
  "questions": [
    {
      "prompt": "我每天早上七点___床。",
      "options": [
        "站",
        "起",
        "坐",
        "走"
      ],
      "answer": 1,
      "explanations": [
        "站 means stand; 站床 is not a word.",
        "起床 means get out of bed: I get up at seven every morning.",
        "坐 means sit; 坐床 doesn't fit.",
        "走 means walk; 走床 is not a word."
      ]
    }
  ],
  "itemRefs": [
    "起床"
  ]
}
```
