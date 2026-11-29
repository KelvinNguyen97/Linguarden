# Part 7 · Multiple Passages

**Tests:** connecting information across 2–3 related texts. A set of 3–5 questions.

## Format
- `stimulus`: `{ "kind": "texts", "texts": [{ "label": "Email 1", "text": ... }, { "label": "Email 2", "text": ... }] }`.
- At least one question needs information from both texts.

## Rules
- Keep facts consistent between the texts.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "toeic",
  "level": "B2",
  "type": "multiple_passages",
  "stimulus": {
    "kind": "texts",
    "texts": [
      {
        "label": "Email 1",
        "text": "To: Bright Office Supplies\nFrom: Dana Kim\nI ordered 20 boxes of printer paper (order #4417) on June 2, but only 15 boxes arrived yesterday. Could you send the rest? We need them before our training day on June 12."
      },
      {
        "label": "Email 2",
        "text": "Dear Ms. Kim,\nWe apologize for the error. The remaining boxes will be shipped tomorrow and should arrive within three business days. As a thank-you for your patience, we have added a 10% discount to your next order."
      }
    ]
  },
  "questions": [
    {
      "prompt": "Why did Ms. Kim write to Bright Office Supplies?",
      "options": [
        "To cancel an order",
        "To change a delivery address",
        "To report that part of an order is missing",
        "To ask about a discount"
      ],
      "answer": 2,
      "explanations": [
        "She wants the rest of the order, not to cancel it.",
        "No address change is mentioned.",
        "Only 15 of 20 boxes arrived, so part of the order is missing.",
        "The discount is offered by the company afterwards."
      ]
    },
    {
      "prompt": "How many boxes will be shipped?",
      "options": [
        "5",
        "10",
        "15",
        "20"
      ],
      "answer": 0,
      "explanations": [
        "20 ordered − 15 received = 5 remaining.",
        "10 is not mentioned.",
        "15 already arrived.",
        "20 was the full order."
      ]
    },
    {
      "prompt": "What does the company offer Ms. Kim?",
      "options": [
        "Free delivery",
        "A discount on a future order",
        "A full refund",
        "An extra box of paper"
      ],
      "answer": 1,
      "explanations": [
        "Free delivery is not mentioned.",
        "A 10% discount on her next order.",
        "No refund is offered.",
        "No extra box is offered."
      ]
    }
  ],
  "itemRefs": [
    "order",
    "shipped"
  ]
}
```
