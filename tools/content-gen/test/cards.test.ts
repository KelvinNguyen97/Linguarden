import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { examProfiles } from "@linguarden/exams";
import { cardExample, renderPrompt, validateSet } from "@linguarden/content";
import { PROMPTS, cards, data } from "./helpers";

const examDirs = ["jlpt", "toeic", "hsk", "topik", "cefr"];
const cardsOf = (exam: string) => readdirSync(join(PROMPTS, "exams", exam)).filter((f) => f.endsWith(".md") && !f.startsWith("_")).map((f) => f.replace(/\.md$/, ""));

describe.each(examDirs)("%s prompt cards", (exam) => {
  const profile = examProfiles[exam]!;
  it("cover every type in the profile", () => {
    expect(cardsOf(exam).sort()).toEqual(profile.types.map((t) => t.id).sort());
  });
  it.each(cardsOf(exam))("%s example passes all checks", (type) => {
    const ex = cardExample(cards(`${exam}/${type}`));
    const language = profile.language === "*" ? ex.exam.split("-")[1] : profile.language;
    const r = validateSet(ex, profile, data, { type, language });
    expect(r.errors).toEqual([]);
  });
});

describe("prompt rendering", () => {
  it("fills every placeholder for JLPT", () => {
    const { system } = renderPrompt(cards, "jlpt", { level: "N5", type: "context", options: 4, explanationLanguage: "Vietnamese", targets: ["しめる"], avoid: ["さむいですから"] });
    expect(system).not.toMatch(/\{\{\w+\}\}/);
    expect(system).toContain("Vietnamese");
    expect(system).toContain("文脈規定");
    expect(system).toContain('"さむいですから"');
  });
  it("uses the per-exam rules and language name for CEFR", () => {
    const { system, prompt } = renderPrompt(cards, "cefr", { level: "B1", type: "grammar_fill", options: 4, explanationLanguage: "English", targets: [], avoid: [], languageName: "French", examName: "CEFR-style French" });
    expect(system).not.toMatch(/\{\{\w+\}\}/);
    expect(system).toContain("Natural, correct French");
    expect(prompt).toContain("CEFR-style French");
  });
});
