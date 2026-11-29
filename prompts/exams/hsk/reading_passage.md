# 阅读 · 长文理解 Longer reading

**Tests:** understanding a longer text (HSK4+). A set of 2–4 questions.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }` of 150–400 characters.
- Questions on details, reasons and the main idea.

## Rules
- Distractors reuse words from the text in a wrong way.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "hsk",
  "level": "HSK4",
  "type": "reading_passage",
  "stimulus": {
    "kind": "passage",
    "text": "以前，我觉得跑步很无聊，所以很少运动。去年，公司附近开了一个公园，同事们每天下班后都去那儿跑步。开始我只是陪他们走走，后来也慢慢跑了起来。现在我每周跑三次，不仅身体好了，睡觉也比以前好多了。我发现，有朋友一起运动，就不会觉得无聊。"
  },
  "questions": [
    {
      "prompt": "作者以前为什么很少运动？",
      "options": [
        "没有时间",
        "觉得跑步无聊",
        "身体不好",
        "公司太远"
      ],
      "answer": 1,
      "explanations": [
        "Time is never mentioned as a reason.",
        "以前，我觉得跑步很无聊，所以很少运动.",
        "Health improved later; it wasn't the reason.",
        "The park is near the company; distance isn't the reason."
      ]
    },
    {
      "prompt": "这段话主要想说明什么？",
      "options": [
        "公园对身体不好",
        "和朋友一起运动不会无聊",
        "每天都应该跑步",
        "下班后应该早点儿睡觉"
      ],
      "answer": 1,
      "explanations": [
        "The park is presented positively.",
        "The last sentence states the main point.",
        "The writer runs three times a week, not every day.",
        "Sleep improved as a result; it's not the main point."
      ]
    }
  ],
  "itemRefs": [
    "无聊",
    "不仅"
  ]
}
```
