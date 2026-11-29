# 阅读 · 短文理解 Short reading

**Tests:** understanding a short text or exchange. One question.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }` of 40–120 characters (a message, notice or short dialogue).
- One question about a key detail.

## Rules
- HSK1–2 text needs pinyin over every word; HSK3+ none.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "hsk",
  "level": "HSK3",
  "type": "reading_short",
  "stimulus": {
    "kind": "passage",
    "text": "小王：明天下午我们去图书馆吧？\n小李：好啊，不过我上午要去医院看奶奶，下午三点以后才有时间。"
  },
  "questions": [
    {
      "prompt": "小李明天什么时候有时间？",
      "options": [
        "上午",
        "晚上",
        "下午三点以后",
        "一整天"
      ],
      "answer": 2,
      "explanations": [
        "In the morning she visits her grandmother at the hospital.",
        "Evening is not mentioned.",
        "She says she is free only after 3 p.m.",
        "She is busy in the morning, so not the whole day."
      ]
    }
  ],
  "itemRefs": [
    "以后",
    "有时间"
  ]
}
```
