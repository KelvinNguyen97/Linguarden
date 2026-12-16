import { describe, expect, it } from "vitest";
import { seededRandom } from "@linguarden/core";
import { jlpt } from "@linguarden/exams";
import { MOCK, miniLayout, scoreMock, suggestLevel } from "../src/lib/mock";
import { buildFromBank, weakBoost } from "../src/lib/quizBuilder";
import type { BankSet } from "../src/lib/store";

const ans = (section: string, n: number, correct: number) =>
  Array.from({ length: n }, (_, i) => ({ section, correct: i < correct }));

describe("mock exam scoring", () => {
  it("passes N5 with good scores in both groups", () => {
    const s = scoreMock(MOCK.N5!, [...ans("vocab", 10, 8), ...ans("reading", 10, 7), ...ans("listening", 10, 6)]);
    expect(s.groups.map((g) => g.score)).toEqual([90, 36]);
    expect(s.total).toBe(126);
    expect(s.passed).toBe(true);
  });
  it("fails when one section is under its minimum, even with a high total", () => {
    const s = scoreMock(MOCK.N3!, [...ans("vocab", 10, 10), ...ans("reading", 10, 10), ...ans("listening", 10, 2)]);
    expect(s.total).toBeGreaterThanOrEqual(95);
    expect(s.groups.find((g) => g.group.id === "listening")!.passed).toBe(false);
    expect(s.passed).toBe(false);
  });
  it("mini mock is about a third", () => {
    const m = miniLayout(MOCK.N4!);
    expect(m.parts.map((p) => p.questions)).toEqual([10, 8, 9]);
  });
});

describe("placement", () => {
  it("suggests the first level below 60%", () => {
    expect(suggestLevel({ N5: { answered: 6, correct: 2 } }, ["N5", "N4"])).toBe("N5");
    expect(suggestLevel({ N5: { answered: 6, correct: 5 }, N4: { answered: 6, correct: 2 } }, ["N5", "N4"])).toBe("N4");
    expect(suggestLevel({ N5: { answered: 6, correct: 6 }, N4: { answered: 6, correct: 5 } }, ["N5", "N4"])).toBe("N4");
    expect(suggestLevel({ N5: { answered: 6, correct: 6 }, N4: { answered: 6, correct: 5 } }, ["N5", "N4", "N3"])).toBe("N3");
    // one N4 answer is not enough to judge N4
    expect(suggestLevel({ N5: { answered: 2, correct: 2 }, N4: { answered: 1, correct: 1 } }, ["N5", "N4"])).toBe("N5");
  });
});

describe("weak-spot drill", () => {
  const set = (id: string, type: string): BankSet => ({
    id, exam: "jlpt", level: "N5", type, stimulus: null, itemRefs: [], source: "sample",
    questions: [{ prompt: "p", options: ["a", "b", "c", "d"], answer: 0, explanations: ["a", "b", "c", "d"] }],
    meta: { model: "", solver: "", promptVersion: "", createdAt: "", warnings: [] },
  });
  it("boosts types with low accuracy", () => {
    const boost = weakBoost([{ type: "kanji_reading", answered: 10, correct: 2 }, { type: "context", answered: 10, correct: 10 }]);
    expect(boost("kanji_reading")).toBeGreaterThan(4);
    expect(boost("context")).toBe(1);
    expect(boost("paraphrase")).toBe(1.5);
  });
  it("picks the weak type much more often", () => {
    const bank = [...Array.from({ length: 10 }, (_, i) => set(`k${i}`, "kanji_reading")), ...Array.from({ length: 10 }, (_, i) => set(`c${i}`, "context"))];
    const boost = weakBoost([{ type: "kanji_reading", answered: 10, correct: 1 }, { type: "context", answered: 10, correct: 10 }]);
    let weak = 0;
    for (let seed = 1; seed <= 50; seed++) {
      const r = buildFromBank({ profile: jlpt, level: "N5", bank, seen: new Map(), n: 4, sections: ["vocab"], boost, random: seededRandom(seed) });
      weak += r.sets.filter((s) => s.type === "kanji_reading").length;
    }
    expect(weak / 200).toBeGreaterThan(0.7);
  });
});

import { compareVersions } from "../src/lib/update";
describe("update check", () => {
  it("compares versions numerically", () => {
    expect(compareVersions("v0.10.0", "0.9.3")).toBe(1);
    expect(compareVersions("0.2.0", "v0.2.0")).toBe(0);
    expect(compareVersions("0.2.0-beta.1", "0.1.9")).toBe(1);
    expect(compareVersions("1.0", "1.0.1")).toBe(-1);
  });
});

describe("suggestLevel", () => {
  it("uses the exam's own levels, not JLPT names", () => {
    expect(suggestLevel({ A2: { answered: 4, correct: 4 }, B1: { answered: 4, correct: 1 } }, ["A2", "B1", "B2"])).toBe("B1");
    expect(suggestLevel({}, ["A2", "B1"])).toBe("A2");
  });
  it("does not judge a level with fewer than 3 answers", () => {
    expect(suggestLevel({ N5: { answered: 1, correct: 0 }, N4: { answered: 0, correct: 0 } }, ["N5", "N4"])).toBe("N5");
    expect(suggestLevel({ N5: { answered: 5, correct: 5 }, N4: { answered: 2, correct: 0 } }, ["N5", "N4"])).toBe("N4");
  });
});

describe("castVoices", () => {
  it("keeps M/F and alternates other speakers", async () => {
    const { castVoices } = await import("../src/lib/speech");
    const c = castVoices([
      { speaker: "M", text: "a" },
      { speaker: "F", text: "b" },
      { speaker: "M", text: "c" },
    ]);
    expect(c.get("M")).toEqual({ female: false, variant: 0 });
    expect(c.get("F")).toEqual({ female: true, variant: 0 });
    const d = castVoices(["A", "B", "C"].map((speaker) => ({ speaker, text: "x" })));
    expect([...d.values()]).toEqual([{ female: true, variant: 0 }, { female: false, variant: 0 }, { female: true, variant: 1 }]);
  });
});
