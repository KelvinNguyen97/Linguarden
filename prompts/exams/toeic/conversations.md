# Part 3 · Conversations (listening)

**Tests:** understanding a workplace conversation. A set of 3 questions.

## Format
- `stimulus`: dialogue between 2–3 speakers (M, F), 4–8 lines; `situation` like `Questions 1–3 refer to the following conversation.`; `question` = the first question.
- 3 questions with printed options: usually topic, a detail, and what someone will do next.

## Rules
- Each answer is paraphrased, not repeated word for word, from the conversation.

## Example (original, for format only; do not reuse its content)
```json
{
  "exam": "toeic",
  "level": "B1",
  "type": "conversations",
  "stimulus": {
    "kind": "dialogue",
    "situation": "Questions 1–3 refer to the following conversation.",
    "lines": [
      [
        "F",
        "Hi Tom, is the small meeting room free at two? I need it for a client call."
      ],
      [
        "M",
        "Sorry, the sales team booked it until three. But the room on the fifth floor is open all afternoon."
      ],
      [
        "F",
        "That works. Could you send me the video link for the call, too?"
      ],
      [
        "M",
        "Sure, I'll email it to you right after lunch."
      ]
    ],
    "question": "What does the woman want to do?"
  },
  "questions": [
    {
      "prompt": "What does the woman want to do?",
      "options": [
        "Reserve a room for a call",
        "Meet the sales team",
        "Change a client's address",
        "Leave work early"
      ],
      "answer": 0,
      "explanations": [
        "She asks for a room for a client call.",
        "The sales team is only mentioned as having booked the room.",
        "No address is discussed.",
        "Leaving early is not mentioned."
      ]
    },
    {
      "prompt": "Why is the small meeting room unavailable?",
      "options": [
        "It is being cleaned",
        "Another team has booked it",
        "The video system is broken",
        "It is too small"
      ],
      "answer": 1,
      "explanations": [
        "Cleaning is not mentioned.",
        "The sales team booked it until three.",
        "The video link is a separate request.",
        "Its size is not the problem."
      ]
    },
    {
      "prompt": "What will the man do after lunch?",
      "options": [
        "Call the client",
        "Book a fifth-floor room",
        "Email a video link",
        "Meet the woman"
      ],
      "answer": 2,
      "explanations": [
        "The woman makes the client call.",
        "The fifth-floor room is simply available; he doesn't say he'll book it.",
        "He says he will email the link right after lunch.",
        "No meeting between them is planned."
      ]
    }
  ],
  "itemRefs": [
    "booked",
    "available"
  ]
}
```
