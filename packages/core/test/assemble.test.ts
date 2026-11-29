import { describe, expect, it } from "vitest";
import { assembleQuiz, seededRandom, type ExamProfile } from "../src";

const profile: ExamProfile = {
  id: "t", name: "Test", language: "xx", levels: ["L1"],
  sections: [
    { id: "vocab", label: "V", order: 1 },
    { id: "reading", label: "R", order: 2 },
    { id: "listening", label: "L", order: 3, requires: "audio" },
  ],
  types: [
    { id: "single", label: "s", section: "vocab", renderer: "choice", options: 4, setSize: [1, 1], levels: { L1: 10 } },
    { id: "other", label: "o", section: "vocab", renderer: "choice", options: 4, setSize: [1, 1], levels: { L1: 10 } },
    { id: "mid", label: "m", section: "reading", renderer: "passage-questions", options: 4, setSize: [2, 3], long: true, levels: { L1: 30 } },
    { id: "long", label: "l", section: "reading", renderer: "passage-questions", options: 4, setSize: [3, 4], long: true, levels: { L1: 30 } },
    { id: "listen", label: "x", section: "listening", renderer: "audio-choice", options: 3, setSize: [1, 1], levels: { L1: 50 } },
  ],
};

const total = (q: { size: number }[]) => q.reduce((s, x) => s + x.size, 0);

describe("assembleQuiz", () => {
  it("always returns exactly n questions", () => {
    for (let seed = 1; seed <= 500; seed++) {
      for (const n of [1, 2, 5, 10, 20]) {
        expect(total(assembleQuiz(profile, { level: "L1", n, random: seededRandom(seed) }))).toBe(n);
      }
    }
  });

  it("uses at most one long stimulus", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const q = assembleQuiz(profile, { level: "L1", random: seededRandom(seed) });
      expect(q.filter((s) => s.typeId === "mid" || s.typeId === "long").length).toBeLessThanOrEqual(1);
    }
  });

  it("never picks a set larger than the remaining count", () => {
    const q = assembleQuiz(profile, { level: "L1", n: 2, random: seededRandom(7) });
    expect(q.every((s) => s.typeId !== "long")).toBe(true);
  });

  it("excludes sections that require audio unless asked", () => {
    for (let seed = 1; seed <= 100; seed++) {
      expect(assembleQuiz(profile, { level: "L1", random: seededRandom(seed) }).some((s) => s.section === "listening")).toBe(false);
    }
  });

  it("returns slots in section order", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const order = assembleQuiz(profile, { level: "L1", random: seededRandom(seed) }).map((s) => (s.section === "vocab" ? 1 : 2));
      expect([...order].sort()).toEqual(order);
    }
  });

  it("varies between quizzes", () => {
    const shapes = new Set<string>();
    for (let seed = 1; seed <= 50; seed++) shapes.add(JSON.stringify(assembleQuiz(profile, { level: "L1", random: seededRandom(seed) })));
    expect(shapes.size).toBeGreaterThan(4); // tiny profile: only a few shapes are possible
  });
});
