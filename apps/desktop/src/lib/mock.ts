/**
 * JLPT-style mock exam layout per level: test parts (in the real order), approximate question
 * counts and minutes, and the scoring groups used for a rough pass estimate.
 * Counts and times are approximations of the public test format, not official figures; the
 * estimate uses raw percentages, while the real JLPT uses scaled scores.
 */
export interface MockPart {
  id: string;
  label: string;
  sections: string[];
  minutes: number;
  questions: number;
}

export interface ScoreGroup {
  id: string;
  label: string;
  sections: string[];
  max: number;
  /** Minimum section score (sectional pass mark). */
  min: number;
}

export interface MockLayout {
  parts: MockPart[];
  groups: ScoreGroup[];
  /** Overall pass mark out of 180. */
  passTotal: number;
}

const LK = "言語知識";
const groups3 = (): ScoreGroup[] => [
  { id: "lk", label: `${LK}（文字・語彙・文法）`, sections: ["vocab", "grammar"], max: 60, min: 19 },
  { id: "reading", label: "読解", sections: ["reading"], max: 60, min: 19 },
  { id: "listening", label: "聴解", sections: ["listening"], max: 60, min: 19 },
];
const groups2 = (): ScoreGroup[] => [
  { id: "lk", label: `${LK}（文字・語彙・文法）・読解`, sections: ["vocab", "grammar", "reading"], max: 120, min: 38 },
  { id: "listening", label: "聴解", sections: ["listening"], max: 60, min: 19 },
];

export const MOCK: Record<string, MockLayout> = {
  N5: {
    parts: [
      { id: "p1", label: `${LK}（文字・語彙）`, sections: ["vocab"], minutes: 20, questions: 25 },
      { id: "p2", label: `${LK}（文法）・読解`, sections: ["grammar", "reading"], minutes: 40, questions: 21 },
      { id: "p3", label: "聴解", sections: ["listening"], minutes: 30, questions: 24 },
    ],
    groups: groups2(),
    passTotal: 80,
  },
  N4: {
    parts: [
      { id: "p1", label: `${LK}（文字・語彙）`, sections: ["vocab"], minutes: 25, questions: 30 },
      { id: "p2", label: `${LK}（文法）・読解`, sections: ["grammar", "reading"], minutes: 55, questions: 25 },
      { id: "p3", label: "聴解", sections: ["listening"], minutes: 35, questions: 28 },
    ],
    groups: groups2(),
    passTotal: 90,
  },
  N3: {
    parts: [
      { id: "p1", label: `${LK}（文字・語彙）`, sections: ["vocab"], minutes: 30, questions: 35 },
      { id: "p2", label: `${LK}（文法）・読解`, sections: ["grammar", "reading"], minutes: 70, questions: 39 },
      { id: "p3", label: "聴解", sections: ["listening"], minutes: 40, questions: 28 },
    ],
    groups: groups3(),
    passTotal: 95,
  },
  N2: {
    parts: [
      { id: "p1", label: `${LK}（文字・語彙・文法）・読解`, sections: ["vocab", "grammar", "reading"], minutes: 105, questions: 77 },
      { id: "p2", label: "聴解", sections: ["listening"], minutes: 50, questions: 32 },
    ],
    groups: groups3(),
    passTotal: 90,
  },
  N1: {
    parts: [
      { id: "p1", label: `${LK}（文字・語彙・文法）・読解`, sections: ["vocab", "grammar", "reading"], minutes: 110, questions: 71 },
      { id: "p2", label: "聴解", sections: ["listening"], minutes: 55, questions: 37 },
    ],
    groups: groups3(),
    passTotal: 100,
  },
};

/** A shorter mock: about a third of the questions and time. */
export function miniLayout(l: MockLayout): MockLayout {
  return { ...l, parts: l.parts.map((p) => ({ ...p, questions: Math.max(5, Math.round(p.questions / 3)), minutes: Math.max(5, Math.round(p.minutes / 3)) })) };
}

export interface GroupScore {
  group: ScoreGroup;
  answered: number;
  correct: number;
  score: number;
  passed: boolean;
}

export interface MockScore {
  groups: GroupScore[];
  total: number;
  passTotal: number;
  passed: boolean;
}

/** Raw-percentage estimate: each group scaled to its maximum; pass needs the total and every group minimum. */
export function scoreMock(layout: MockLayout, answers: { section: string; correct: boolean }[]): MockScore {
  const groups = layout.groups.map((group) => {
    const mine = answers.filter((a) => group.sections.includes(a.section));
    const correct = mine.filter((a) => a.correct).length;
    const score = mine.length ? Math.round((correct / mine.length) * group.max) : 0;
    return { group, answered: mine.length, correct, score, passed: score >= group.min };
  });
  const total = groups.reduce((n, g) => n + g.score, 0);
  return { groups, total, passTotal: layout.passTotal, passed: total >= layout.passTotal && groups.every((g) => g.passed) };
}

/** Placement: suggests the level to study from accuracy at each level tried. */
export function suggestLevel(acc: Record<string, { answered: number; correct: number }>, available: string[]): string {
  const order = ["N5", "N4", "N3", "N2", "N1"].filter((l) => available.includes(l));
  let suggestion = order[0] ?? "N5";
  for (const l of order) {
    const a = acc[l];
    if (!a || a.answered < 3) break; // too few answers to judge this level
    if (a.correct / a.answered >= 0.6) {
      const next = order[order.indexOf(l) + 1];
      suggestion = next ?? l;
    } else {
      suggestion = l;
      break;
    }
  }
  return suggestion;
}
