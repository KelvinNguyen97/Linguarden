# 主張理解(長文) Thematic comprehension

**Tests:** grasping the writer's claim in a long argumentative text (N2, N1). A set of 3–4 questions.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }` of 800–1,100 characters with a clear thesis.
- Questions: meaning of a phrase in context, the reason for a statement, and the writer's overall claim.

## Rules
- Wrong options are plausible general opinions that the writer does not hold or that the text only mentions to reject.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N1",
  "type": "thematic",
  "stimulus": {
    "kind": "passage",
    "text": "失敗を恐れるな、という言葉はよく耳にする。だが、恐れるなと言われて恐れずにいられる人は多くない。むしろ大切なのは、失敗したあとに何をするかではないだろうか。\n\n私の知る職人は、弟子が失敗しても決して叱らなかった。その代わりに、なぜそうなったのかを本人に言葉で説明させたという。説明できるまで次の作業には進ませない。弟子たちは初めこそ戸惑ったが、やがて自分の手の動きを客観的に見る習慣を身につけていった。\n\n失敗そのものに価値があるわけではない。失敗を言葉にし、次の行動に結びつけたとき、はじめてそれは経験と呼べるものになる。恐れを消そうとするより、失敗を振り返る仕組みを持つことのほうが、よほど現実的で、しかも確かな成長につながるのである。"
  },
  "questions": [
    {
      "prompt": "職人が弟子に失敗の理由を説明させたのはなぜか。",
      "options": [
        "弟子を厳しく叱るため",
        "自分の作業を客観的に見られるようにするため",
        "作業を早く終わらせるため",
        "失敗を恐れないようにするため"
      ],
      "answer": 1,
      "explanations": [
        "The text says he never scolded his apprentices.",
        "Explaining made them build the habit of viewing their own hand movements objectively.",
        "They could not move on until they explained, which slows the work, not speeds it.",
        "The writer says removing fear is not the point; reflecting on failure is."
      ]
    },
    {
      "prompt": "「経験と呼べるもの」になるのはどのようなときか。",
      "options": [
        "失敗を恐れなくなったとき",
        "失敗を何度も繰り返したとき",
        "失敗を言葉にして次の行動に結びつけたとき",
        "失敗を人に知られなかったとき"
      ],
      "answer": 2,
      "explanations": [
        "Losing fear is what the writer calls unrealistic.",
        "Repeating failures is not what makes them valuable.",
        "The third paragraph: it becomes experience only when put into words and linked to the next action.",
        "Keeping failures hidden is never suggested."
      ]
    },
    {
      "prompt": "筆者の考えに合うのはどれか。",
      "options": [
        "失敗を恐れないことがいちばん大切だ",
        "失敗そのものに大きな価値がある",
        "失敗を振り返る仕組みを持つことが成長につながる",
        "失敗した人は厳しく指導されるべきだ"
      ],
      "answer": 2,
      "explanations": [
        "The writer questions the slogan 'don't fear failure'.",
        "The writer says failure itself has no value (価値があるわけではない).",
        "The conclusion: a system for reflecting on failure leads to real growth.",
        "The example teacher never scolded; strictness is not the claim."
      ]
    }
  ],
  "itemRefs": [
    "失敗",
    "客観的"
  ]
}
```
