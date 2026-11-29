# 文章の文法 Text grammar

**Tests:** grammar and connectives within a short text. A set of 3–5 questions.

## Format
- `stimulus`: `{ "kind": "passage", "title": ..., "text": ... }` with numbered blanks `[1]`, `[2]`, … (e.g. a student's short essay).
- One question per blank, in order. Each question: `prompt` = `[n]`, `blank` = n, 4 options.

## Rules
- Blanks test particles, conjunctions, verb forms and sentence-final forms that depend on the surrounding text.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N5",
  "type": "text_grammar",
  "stimulus": {
    "kind": "passage",
    "title": "わたしの {週末|しゅうまつ}",
    "text": "わたしは {土曜日|どようび}に 友だち [1] 山へ 行きました。山は 高くて たいへんでした。でも、天気が [2]、たのしかったです。{日曜日|にちようび}は つかれましたから、どこへも [3]。"
  },
  "questions": [
    {
      "prompt": "[1]",
      "options": [
        "と",
        "を",
        "が",
        "で"
      ],
      "answer": 0,
      "explanations": [
        "と means 'with' a person: 友だちと 行きました.",
        "を marks an object; you do not 'go a friend'.",
        "が would make the friend the subject, but わたし is.",
        "で marks a place or means, not a companion."
      ],
      "blank": 1
    },
    {
      "prompt": "[2]",
      "options": [
        "よかったから",
        "わるかったから",
        "よかったが",
        "よくなかったから"
      ],
      "answer": 0,
      "explanations": [
        "Good weather is the reason it was fun: よかったから.",
        "Bad weather would not make the trip fun.",
        "が (but) shows contrast, which does not fit with でも already used.",
        "Not-good weather is not a reason for fun."
      ],
      "blank": 2
    },
    {
      "prompt": "[3]",
      "options": [
        "行きませんでした",
        "行きました",
        "行きます",
        "行きたいです"
      ],
      "answer": 0,
      "explanations": [
        "どこへも needs a negative verb: did not go anywhere.",
        "どこへも cannot be used with an affirmative verb.",
        "This is about Sunday (past), and どこへも needs a negative.",
        "Wanting to go contradicts being tired, and どこへも needs a negative."
      ],
      "blank": 3
    }
  ],
  "itemRefs": [
    "と",
    "から",
    "どこへも"
  ]
}
```
