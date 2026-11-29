import { describe, expect, it } from "vitest";
import { QuestionSet } from "../src";

const base = {
  exam: "jlpt", level: "N5", type: "kanji_reading", stimulus: null,
  questions: [{ prompt: "〔水〕を のみます。", options: ["みず", "みつ", "すい", "みすい"], answer: 0, explanations: ["a", "b", "c", "d"] }],
};

describe("QuestionSet schema", () => {
  it("accepts a valid set", () => expect(QuestionSet.safeParse(base).success).toBe(true));
  it("rejects missing explanations", () => {
    const bad = structuredClone(base); bad.questions[0]!.explanations = ["a"];
    expect(QuestionSet.safeParse(bad).success).toBe(false);
  });
  it("rejects duplicate options and out-of-range answers", () => {
    const dup = structuredClone(base); dup.questions[0]!.options[1] = "みず";
    const oor = structuredClone(base); oor.questions[0]!.answer = 4;
    expect(QuestionSet.safeParse(dup).success).toBe(false);
    expect(QuestionSet.safeParse(oor).success).toBe(false);
  });
  it("checks the star slot of sentence-order questions", () => {
    const q = { prompt: "つくえの ＿＿ ＿＿ ★ ＿＿ あります。", options: ["うえ", "に", "ほん", "が"], answer: 2, correctOrder: [0, 1, 2, 3], explanations: ["a", "b", "c", "d"] };
    expect(QuestionSet.safeParse({ ...base, type: "sentence_order", questions: [q] }).success).toBe(true);
    expect(QuestionSet.safeParse({ ...base, type: "sentence_order", questions: [{ ...q, answer: 1 }] }).success).toBe(false);
  });
});
