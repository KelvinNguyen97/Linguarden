# Reading comprehension

**Tests:** understanding a text in {{language}}. A set of 2–4 questions.

## Format
- `stimulus`: `{ "kind": "passage", "title"?: ..., "text": ... }` of 80–300 words depending on level.
- Questions on details, purpose and main idea.

## Rules
- One clearly supported answer per question.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "cefr-es",
  "level": "A2",
  "type": "reading",
  "stimulus": {
    "kind": "passage",
    "title": "Clases de cocina",
    "text": "El centro cultural ofrece clases de cocina española los martes y jueves de 18:00 a 20:00. Cada clase cuesta 12 euros y los ingredientes están incluidos. No es necesario tener experiencia. Para inscribirse, hay que llamar al 555 120 300 antes del viernes."
  },
  "questions": [
    {
      "prompt": "¿Cuándo son las clases?",
      "options": [
        "Los lunes y miércoles",
        "Los martes y jueves",
        "Todos los días",
        "Los fines de semana"
      ],
      "answer": 1,
      "explanations": [
        "Monday and Wednesday aren't mentioned.",
        "Martes y jueves de 18:00 a 20:00.",
        "Only two days a week.",
        "Weekends aren't mentioned."
      ]
    },
    {
      "prompt": "¿Qué incluye el precio?",
      "options": [
        "Los ingredientes",
        "Un libro de recetas",
        "La cena en un restaurante",
        "Un certificado"
      ],
      "answer": 0,
      "explanations": [
        "Los ingredientes están incluidos.",
        "No book is mentioned.",
        "No restaurant is mentioned.",
        "No certificate is mentioned."
      ]
    }
  ],
  "itemRefs": [
    "inscribirse"
  ]
}
```
