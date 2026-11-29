# 内容理解(中文) Mid-size passage

**Tests:** understanding a longer text: reasons, details, the writer's feelings. A set of 2–3 questions.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }` of about 200–350 characters at N5/N4.
- 2–3 questions in the order the information appears.

## Rules
- Each question has its own clear evidence in the text; questions must not give away each other's answers.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "mid_passage",
  "stimulus": {
    "kind": "passage",
    "text": "わたしは 毎週 {土曜日|どようび}に 母と スーパーへ 行きます。スーパーは 駅の {近く|ちかく}に あります。いつも {野菜|やさい}と 魚を 買います。\n先週の {土曜日|どようび}は 雨でしたから、スーパーへ 行きませんでした。{日曜日|にちようび}に 父の 車で 行きました。父は 新しい ビールを 買いました。"
  },
  "questions": [
    {
      "prompt": "「わたし」は いつも だれと スーパーへ 行きますか。",
      "options": [
        "父",
        "母",
        "友だち",
        "ひとりで"
      ],
      "answer": 1,
      "explanations": [
        "Father only drove them on Sunday, not 'always'.",
        "The first sentence: 毎週 土曜日に 母と スーパーへ 行きます.",
        "Friends are never mentioned.",
        "She always goes with her mother, not alone."
      ]
    },
    {
      "prompt": "先週の {土曜日|どようび}、どうして スーパーへ 行きませんでしたか。",
      "options": [
        "雨だったから",
        "スーパーが {休み|やすみ}だったから",
        "車が なかったから",
        "いそがしかったから"
      ],
      "answer": 0,
      "explanations": [
        "雨でしたから gives the reason: it rained.",
        "The text never says the shop was closed.",
        "The car is only mentioned for Sunday.",
        "Being busy is never mentioned."
      ]
    },
    {
      "prompt": "{日曜日|にちようび}に ビールを 買ったのは だれですか。",
      "options": [
        "わたし",
        "母",
        "父",
        "わたしと 母"
      ],
      "answer": 2,
      "explanations": [
        "The writer usually buys vegetables and fish; the beer was Father's.",
        "Mother is not mentioned on Sunday.",
        "父は 新しい ビールを 買いました.",
        "Only Father bought beer."
      ]
    }
  ],
  "itemRefs": [
    "毎週",
    "雨"
  ]
}
```
