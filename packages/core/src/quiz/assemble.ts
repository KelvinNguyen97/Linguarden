import type { ExamProfile, QuestionType, QuizSlot } from "./types";

export interface AssembleOptions {
  level: string;
  /** Total number of questions (default 10). */
  n?: number;
  /** Section ids to draw from (default: all sections without a `requires`). */
  sections?: string[];
  /** Random number generator in [0, 1). Inject a seeded one for tests. */
  random?: () => number;
  /** Max questions of one type, unless nothing else fits (default 4). */
  maxPerType?: number;
}

/** Small deterministic PRNG (mulberry32), handy for tests and reproducible quizzes. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted<T>(items: T[], weight: (t: T) => number, random: () => number): T | undefined {
  const total = items.reduce((s, t) => s + weight(t), 0);
  if (total <= 0) return undefined;
  let r = random() * total;
  for (const t of items) {
    r -= weight(t);
    if (r < 0) return t;
  }
  return items[items.length - 1];
}

/**
 * Picks question types at random, weighted by how common they are at the level,
 * so that the quiz has exactly `n` questions. Rules (docs/EXAM_FORMATS.md §2):
 * - a type is eligible only if its minimum set size fits the remaining count;
 * - at most one long stimulus per quiz;
 * - at most `maxPerType` questions of one type unless nothing else fits;
 * - at least two sections when n >= 6 (when the level offers two);
 * - slots are returned in the real test's section order.
 */
export function assembleQuiz(profile: ExamProfile, opts: AssembleOptions): QuizSlot[] {
  const n = opts.n ?? 10;
  const random = opts.random ?? Math.random;
  const maxPerType = opts.maxPerType ?? 4;
  if (!Number.isInteger(n) || n < 1) throw new Error("n must be a positive integer");

  const sectionIds = new Set(
    opts.sections ?? profile.sections.filter((s) => !s.requires).map((s) => s.id),
  );
  const pool = profile.types.filter(
    (t) => sectionIds.has(t.section) && (t.levels[opts.level] ?? 0) > 0,
  );
  if (pool.length === 0) throw new Error(`No question types for level ${opts.level}`);
  if (!pool.some((t) => t.setSize[0] === 1)) {
    throw new Error("Profile needs at least one single-question type to fill a quiz exactly");
  }

  const slots: QuizSlot[] = [];
  const perType = new Map<string, number>();
  let usedLong = false;
  let remaining = n;
  const poolSections = new Set(pool.map((t) => t.section));
  const wantSections = n >= 6 ? Math.min(2, poolSections.size) : 1;

  const eligible = (t: QuestionType, strict: boolean) =>
    t.setSize[0] <= remaining &&
    !(t.long && usedLong) &&
    (!strict || (perType.get(t.id) ?? 0) + t.setSize[0] <= maxPerType);

  while (remaining > 0) {
    const usedSections = new Set(slots.map((s) => s.section));
    const needNewSection = usedSections.size < wantSections && remaining <= n / 2;
    let candidates = pool.filter((t) => eligible(t, true));
    if (needNewSection) {
      const fresh = candidates.filter((t) => !usedSections.has(t.section));
      if (fresh.length) candidates = fresh;
    }
    if (candidates.length === 0) candidates = pool.filter((t) => eligible(t, false));
    const type = pickWeighted(candidates, (t) => t.levels[opts.level] ?? 0, random);
    if (!type) throw new Error("Could not fill the quiz");

    const already = perType.get(type.id) ?? 0;
    const maxSize = Math.min(type.setSize[1], remaining, Math.max(type.setSize[0], maxPerType - already));
    const size = type.setSize[0] + Math.floor(random() * (maxSize - type.setSize[0] + 1));

    slots.push({ typeId: type.id, section: type.section, size });
    perType.set(type.id, already + size);
    if (type.long) usedLong = true;
    remaining -= size;
  }

  const sectionOrder = new Map(profile.sections.map((s) => [s.id, s.order]));
  const typeOrder = new Map(profile.types.map((t, i) => [t.id, i]));
  return slots.sort(
    (a, b) =>
      (sectionOrder.get(a.section) ?? 99) - (sectionOrder.get(b.section) ?? 99) ||
      (typeOrder.get(a.typeId) ?? 0) - (typeOrder.get(b.typeId) ?? 0),
  );
}
