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
  /** Lowest reportable score (TOEIC sections start at 5). */
  floor?: number;
}

export interface MockLayout {
  parts: MockPart[];
  groups: ScoreGroup[];
  /** Overall pass mark, or null when the test has no pass/fail (TOEIC, generic). */
  passTotal: number | null;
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

const TOEIC: MockLayout = {
  parts: [
    { id: "l", label: "Listening", sections: ["listening"], minutes: 45, questions: 100 },
    { id: "r", label: "Reading", sections: ["reading"], minutes: 75, questions: 100 },
  ],
  groups: [
    { id: "listening", label: "Listening", sections: ["listening"], max: 495, min: 0, floor: 5 },
    { id: "reading", label: "Reading", sections: ["reading"], max: 495, min: 0, floor: 5 },
  ],
  passTotal: null,
};

/** Mock layout for any profile: JLPT and TOEIC have their own; others get one part per section kind. */
export function layoutFor(profile: { id: string; sections: { id: string; label: string; requires?: string }[] }, level: string): MockLayout {
  if (profile.id === "jlpt") return MOCK[level] ?? MOCK.N5!;
  if (profile.id === "toeic") return TOEIC;
  const reading = profile.sections.filter((s) => !s.requires);
  const listening = profile.sections.filter((s) => s.requires === "audio");
  const parts: MockPart[] = [];
  const groups: ScoreGroup[] = [];
  if (listening.length) {
    parts.push({ id: "l", label: listening.map((s) => s.label).join(" · "), sections: listening.map((s) => s.id), minutes: 30, questions: 25 });
    groups.push({ id: "l", label: listening.map((s) => s.label).join(" · "), sections: listening.map((s) => s.id), max: 100, min: 0 });
  }
  parts.unshift({ id: "r", label: reading.map((s) => s.label).join(" · "), sections: reading.map((s) => s.id), minutes: 45, questions: 30 });
  groups.unshift({ id: "r", label: reading.map((s) => s.label).join(" · "), sections: reading.map((s) => s.id), max: 100, min: 0 });
  // HSK and TOPIK list listening first, like the real tests
  if (listening.length && (profile.id === "hsk" || profile.id === "topik")) {
    parts.reverse();
    groups.reverse();
  }
  return { parts, groups, passTotal: null };
}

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
  max: number;
  passTotal: number | null;
  passed: boolean | null;
}

/** Raw-percentage estimate: each group scaled to its maximum; pass needs the total and every group minimum. */
export function scoreMock(layout: MockLayout, answers: { section: string; correct: boolean }[]): MockScore {
  const groups = layout.groups.map((group) => {
    const mine = answers.filter((a) => group.sections.includes(a.section));
    const correct = mine.filter((a) => a.correct).length;
    const floor = group.floor ?? 0;
    const score = mine.length ? Math.round(floor + (correct / mine.length) * (group.max - floor)) : floor;
    return { group, answered: mine.length, correct, score, passed: score >= group.min };
  });
  const total = groups.reduce((n, g) => n + g.score, 0);
  const max = layout.groups.reduce((n, g) => n + g.max, 0);
  const passed = layout.passTotal === null ? null : total >= layout.passTotal && groups.every((g) => g.passed);
  return { groups, total, max, passTotal: layout.passTotal, passed };
}

/**
 * Placement: suggests the level to study from accuracy at each level tried.
 * `available` is the exam's levels from easiest to hardest; `acc` counts answered questions only.
 */
export function suggestLevel(acc: Record<string, { answered: number; correct: number }>, available: string[]): string {
  const order = available;
  let suggestion = order[0]!;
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
