import { describe, expect, it } from "vitest";
import { jlpt } from "@linguarden/exams";
import { cardExample, loadCard, renderPrompt } from "../src/cards";
import { validateSet } from "../src/validate";
import { PROMPTS, cardTypes, data } from "./helpers";

describe("prompt cards", () => {
  it("cover every N5–N4 type", () => {
    const needed = jlpt.types.filter((t) => "N5" in t.levels || "N4" in t.levels).map((t) => t.id);
    expect(cardTypes.sort()).toEqual([...new Set(needed)].sort());
  });

  it.each(cardTypes)("%s example passes all checks", (type) => {
    const ex = cardExample(loadCard(PROMPTS, "jlpt", type));
    const r = validateSet(ex, jlpt, data, { type });
    expect(r.errors).toEqual([]);
  });

  it("renders a prompt with all placeholders filled", () => {
    const { system } = renderPrompt(PROMPTS, "jlpt", { level: "N5", type: "context", options: 4, explanationLanguage: "Vietnamese", targets: ["しめる"], avoid: ["さむいですから"] });
    expect(system).not.toMatch(/\{\{\w+\}\}/);
    expect(system).toContain("Vietnamese");
    expect(system).toContain("文脈規定");
    expect(system).toContain("「さむいですから」");
  });
});
