import { describe, expect, it } from "vitest";
import { GradedReading, MemoryAid, SkillError, TutorReply, WritingReview, checkReading, inLanguage, memoryAidPrompt, readingPrompt, runSkill, scriptedProvider, tutorPrompt, writingPrompt, type SkillContext } from "../src";

const ctx: SkillContext = { languageName: "Japanese", language: "ja", level: "N4", examName: "JLPT-style", explanationLanguage: "English" };

describe("prompts", () => {
  it("tutor prompt carries role, level, correction rule and history", () => {
    const p = tutorPrompt(ctx, { scenario: "cafe", history: [{ role: "tutor", content: "いらっしゃいませ。" }, { role: "learner", content: "コーヒーをください。" }], message: "ミルクもおねがいします", corrections: true });
    expect(p.system).toContain("café");
    expect(p.system).toContain("N4");
    expect(p.system).toContain("furigana");
    expect(p.system).toContain("LAST message");
    expect(p.prompt).toContain("Tutor: いらっしゃいませ。");
    expect(tutorPrompt(ctx, { scenario: "free", history: [], message: "", corrections: false }).system).toContain("empty array");
  });
  it("writing, reading and memory prompts mention the target language", () => {
    expect(writingPrompt(ctx, { topic: "my weekend", text: "..." }).system).toContain("Japanese teacher");
    expect(readingPrompt(ctx, { topic: "food", knownWords: ["食べる"] }).prompt).toContain("食べる");
    expect(memoryAidPrompt(ctx, { word: "新しい", reading: "あたらしい" }).prompt).toContain("あたらしい");
  });
});

describe("runSkill", () => {
  const reply = { reply: "コーヒーですね。ほかに 何か いかがですか。", translation: "Coffee, then. Anything else?", corrections: [{ original: "ミルクもおねがいします", corrected: "ミルクも おねがいします。", note: "End the sentence with 。" }], newWords: [{ word: "ほかに", meaning: "else" }] };
  it("returns validated data", async () => {
    const out = await runSkill(scriptedProvider([JSON.stringify(reply)]), { system: "s", prompt: "p" }, TutorReply, (r) => inLanguage(r.reply, "ja"));
    expect(out.corrections).toHaveLength(1);
  });
  it("retries once with feedback after bad JSON or failed checks", async () => {
    const llm = scriptedProvider([JSON.stringify({ ...reply, reply: "Sure, coffee." }), JSON.stringify(reply)]);
    const out = await runSkill(llm, { system: "s", prompt: "p" }, TutorReply, (r) => inLanguage(r.reply, "ja"));
    expect(out.reply).toContain("コーヒー");
    expect(llm.calls[1]!.prompt).toMatch(/not in the target language/);
  });
  it("throws SkillError after two failures", async () => {
    await expect(runSkill(scriptedProvider(["nope", "{}"]), { system: "s", prompt: "p" }, WritingReview)).rejects.toBeInstanceOf(SkillError);
  });
  it("passes provider errors straight through", async () => {
    const llm = { id: "x", complete: async () => { throw new Error("limit reached"); } };
    await expect(runSkill(llm, { system: "s", prompt: "p" }, MemoryAid)).rejects.toThrow("limit reached");
  });
});

describe("reading checks", () => {
  it("rejects a passage in the wrong language and malformed questions", () => {
    const r = GradedReading.parse({ title: "t", text: "This is English.", glossary: [{ word: "a", meaning: "a" }, { word: "b", meaning: "b" }, { word: "c", meaning: "c" }], questions: [{ prompt: "q", options: ["1", "2", "3"], answer: 0, explanations: ["a", "b", "c"] }, { prompt: "q2", options: ["1", "2", "3", "4"], answer: 1, explanations: ["a", "b", "c", "d"] }] });
    const problems = checkReading(r, "ja");
    expect(problems.join()).toMatch(/not in the target language/);
    expect(problems.join()).toMatch(/needs 4 options/);
  });
});
