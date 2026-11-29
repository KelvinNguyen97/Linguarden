# 情報検索 Information retrieval

**Tests:** finding information in a notice, ad, schedule or price list. A set of 1–2 questions.

## Format
- `stimulus`: `{ "kind": "document", "title": ..., "text": ... }`; use line breaks and simple lists (`・`) so it can be shown as a notice card.
- Questions describe a person's situation and ask what they should do / pay / choose.

## Rules
- Answering needs combining two pieces of information (e.g. time + price rule). Numbers must be consistent and the arithmetic correct.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "info_retrieval",
  "stimulus": {
    "kind": "document",
    "title": "さくらプール",
    "text": "あいている 時間：午前九時～午後八時\n休み：{月曜日|げつようび}\nりょうきん：\n・大人 500円（午後五時から 300円）\n・子ども 200円"
  },
  "questions": [
    {
      "prompt": "ジョンさん（大人）は {金曜日|きんようび}の 午後七時に プールへ 行きます。いくら はらいますか。",
      "options": [
        "200円",
        "300円",
        "500円",
        "800円"
      ],
      "answer": 1,
      "explanations": [
        "200円 is the price for children; John is an adult.",
        "Adults pay 300円 from 5 p.m., and 7 p.m. is after 5.",
        "500円 is the adult price before 5 p.m.",
        "800円 adds two prices; one adult pays one price."
      ]
    }
  ],
  "itemRefs": [
    "りょうきん"
  ]
}
```
