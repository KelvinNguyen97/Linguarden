import { describe, expect, it } from "vitest";
import { assembleQuiz, seededRandom } from "@linguarden/core";
import { jlpt } from "../src";

describe("JLPT profile", () => {
  it("has a valid type matrix", () => {
    const sections = new Set(jlpt.sections.map((s) => s.id));
    for (const t of jlpt.types) {
      expect(sections.has(t.section), t.id).toBe(true);
      expect(t.setSize[0]).toBeLessThanOrEqual(t.setSize[1]);
      for (const lvl of Object.keys(t.levels)) expect(jlpt.levels).toContain(lvl);
    }
  });

  it.each(jlpt.levels)("builds 200 random 10-question quizzes at %s", (level) => {
    for (let seed = 1; seed <= 200; seed++) {
      const quiz = assembleQuiz(jlpt, { level, random: seededRandom(seed) });
      expect(quiz.reduce((s, x) => s + x.size, 0)).toBe(10);
      expect(quiz.some((x) => x.section === "listening")).toBe(false);
    }
  });

  it("builds a 5-question listening session", () => {
    const s = assembleQuiz(jlpt, { level: "N5", n: 5, sections: ["listening"], random: seededRandom(3) });
    expect(s.reduce((a, x) => a + x.size, 0)).toBe(5);
    expect(s.every((x) => x.section === "listening")).toBe(true);
  });
});
