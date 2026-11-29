# 統合理解 Integrated comprehension

**Tests:** comparing two texts on the same topic (N2, N1). A set of 2–3 questions.

## Format
- `stimulus`: `{ "kind": "texts", "texts": [{ "label": "A", "text": ... }, { "label": "B", "text": ... }] }`, each 250–400 characters, giving different views on one question.
- Typical questions: what both A and B say; how A and B differ.

## Rules
- Both texts must be needed to answer; options mix points from only one text.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "jlpt",
  "level": "N2",
  "type": "integrated",
  "stimulus": {
    "kind": "texts",
    "texts": [
      {
        "label": "A",
        "text": "在宅勤務が広がり、通勤の時間がなくなった。その分、家族と過ごす時間や自分の勉強に使う時間が増えたという人は多い。また、会社にとってもオフィスの費用を減らせるという利点がある。ただし、同僚と顔を合わせる機会が減るため、新しく入った社員が仕事を覚えにくいという問題もある。"
      },
      {
        "label": "B",
        "text": "在宅勤務には、通勤しなくてよいという大きな利点がある。しかし、仕事と生活の区別がつきにくく、気がつくと夜遅くまで働いているという声も聞く。私は、週に数日は会社に行き、残りを家で働くというやり方が、多くの人にとって現実的だと考える。"
      }
    ]
  },
  "questions": [
    {
      "prompt": "AとBのどちらにも述べられていることは何か。",
      "options": [
        "在宅勤務では通勤しなくてよい",
        "在宅勤務では会社の費用が減る",
        "在宅勤務では働きすぎてしまう",
        "在宅勤務は週に数日がよい"
      ],
      "answer": 0,
      "explanations": [
        "Both A (通勤の時間がなくなった) and B (通勤しなくてよい) mention no commute.",
        "Lower office costs appear only in A.",
        "Working too late appears only in B.",
        "The mixed schedule is only B's suggestion."
      ]
    },
    {
      "prompt": "在宅勤務の問題について、AとBはどのように述べているか。",
      "options": [
        "AもBも、新しい社員が仕事を覚えにくいと述べている",
        "Aは新しい社員が仕事を覚えにくいことを、Bは仕事と生活の区別がつきにくいことを挙げている",
        "AもBも、問題は特にないと述べている",
        "Aは働きすぎを、Bは費用の問題を挙げている"
      ],
      "answer": 1,
      "explanations": [
        "Only A mentions new employees.",
        "A's problem is new staff learning the job; B's is work and life blurring.",
        "Both texts name a problem.",
        "This swaps the texts: overwork is B's point, and costs are a benefit in A."
      ]
    }
  ],
  "itemRefs": [
    "在宅勤務"
  ]
}
```
