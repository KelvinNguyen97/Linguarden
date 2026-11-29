import { describe, expect, it } from "vitest";
import { assembleQuiz, seededRandom } from "@linguarden/core";
import { examProfiles, trackFor, tracks } from "../src";

describe.each(Object.values(examProfiles))("$id profile", (p) => {
  it("has a valid type matrix", () => {
    const sections = new Set(p.sections.map((s) => s.id));
    for (const t of p.types) {
      expect(sections.has(t.section), t.id).toBe(true);
      expect(t.setSize[0]).toBeLessThanOrEqual(t.setSize[1]);
      for (const lvl of Object.keys(t.levels)) expect(p.levels).toContain(lvl);
    }
  });
  it("builds random 10-question quizzes at every level", () => {
    for (const level of p.levels) {
      for (let seed = 1; seed <= 50; seed++) {
        const q = assembleQuiz(p, { level, random: seededRandom(seed) });
        expect(q.reduce((s, x) => s + x.size, 0)).toBe(10);
      }
    }
  });
});

describe("tracks", () => {
  it("map exam ids to profiles", () => {
    expect(trackFor("cefr-es").profile.id).toBe("cefr");
    expect(trackFor("cefr-es").language).toBe("es");
    expect(new Set(tracks.map((t) => t.exam)).size).toBe(tracks.length);
  });
});
