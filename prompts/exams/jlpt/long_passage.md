# 内容理解(長文) Long passage

**Tests:** understanding a long text (N3, N1): the writer's argument, reasons and conclusion. A set of 3–4 questions.

## Format
- `stimulus`: `{ "kind": "passage", "text": ... }`: about 500–700 characters at N3, 900–1,100 at N1.
- 3–4 questions in text order; the last usually asks for the writer's main point.

## Rules
- Distractors restate details from other paragraphs, overgeneralise, or reverse the writer's view.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N3",
  "type": "long_passage",
  "stimulus": {
    "kind": "passage",
    "text": "私の町の図書館は、去年から夜十時まで開くようになった。最初は「そんなに遅くまで誰が来るのか」と言う人も多かった。しかし、実際には仕事の帰りに寄る会社員や、静かな場所で勉強したい高校生で、夜の図書館はいつもにぎやかだ。\n\n図書館の人に話を聞くと、利用者が増えただけではなく、本を借りる人の種類も変わったそうだ。以前は昼間に来られる高齢者や子ども連れが中心だったが、今は二十代、三十代の利用者が二倍以上になった。\n\nもちろん、問題もある。夜に働く職員を増やす必要があり、電気代も上がった。それでも町は、この取り組みを続けると決めた。図書館は本を貸すだけの場所ではなく、だれもが自分の時間を使える場所であるべきだ、という考えからだ。私も、その考えに賛成である。"
  },
  "questions": [
    {
      "prompt": "夜十時まで開くようになって、どうなったか。",
      "options": [
        "思っていたより利用者が少なかった",
        "仕事や勉強のために来る人でにぎやかになった",
        "高齢者の利用者が二倍になった",
        "昼間の利用者がいなくなった"
      ],
      "answer": 1,
      "explanations": [
        "The text says the library is always busy at night, the opposite of few users.",
        "会社員 and 高校生 come after work or to study, so the library is lively (にぎやか).",
        "It is people in their 20s and 30s that more than doubled, not older people.",
        "Nothing says daytime users disappeared; they were simply the main users before."
      ]
    },
    {
      "prompt": "この取り組みの問題として述べられているのはどれか。",
      "options": [
        "本が足りなくなったこと",
        "利用者のマナーが悪くなったこと",
        "職員を増やす必要があり、電気代も上がったこと",
        "高校生がうるさくなったこと"
      ],
      "answer": 2,
      "explanations": [
        "A shortage of books is never mentioned.",
        "Users' manners are not mentioned as a problem.",
        "The third paragraph names more night staff and higher electricity costs.",
        "Students are described as studying quietly, not as noisy."
      ]
    },
    {
      "prompt": "筆者がいちばん言いたいことは何か。",
      "options": [
        "図書館は早く閉めたほうがいい",
        "図書館は、だれもが自分の時間を使える場所であるべきだ",
        "図書館は若い人のための場所だ",
        "電気代を下げる工夫が必要だ"
      ],
      "answer": 1,
      "explanations": [
        "The writer supports the late opening, so this is the opposite view.",
        "The writer ends by agreeing that the library should be a place where anyone can use their own time.",
        "Young users increased, but the writer says the library is for everyone (だれも).",
        "Electricity cost is mentioned as a problem, not as the main point."
      ]
    }
  ],
  "itemRefs": [
    "利用者",
    "取り組み"
  ]
}
```
