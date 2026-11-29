/**
 * Builds a quiz from the question bank: question types are picked at random, weighted like the
 * real test (packages/core assembleQuiz rules), using sets the learner has seen least.
 */
import type { ExamProfile } from "@linguarden/core";
import type { BankSet } from "./store";

export interface PlannedSet {
  set: BankSet;
}

export interface BuildResult {
  sets: BankSet[];
  questions: number;
  /** Types the real test would include but the bank has nothing fresh for. */
  missingTypes: string[];
}

export function buildFromBank(opts: {
  profile: ExamProfile;
  level: string;
  bank: BankSet[];
  seen: Map<string, number>;
  n: number;
  sections: string[];
  random?: () => number;
  /** Multiplies a type's weight (e.g. weak-area drill). */
  boost?: (typeId: string) => number;
}): BuildResult {
  const random = opts.random ?? Math.random;
  const types = opts.profile.types.filter((t) => opts.sections.includes(t.section) && (t.levels[opts.level] ?? 0) > 0);
  const byType = new Map<string, BankSet[]>();
  for (const s of opts.bank) {
    if (!types.some((t) => t.id === s.type)) continue;
    const list = byType.get(s.type) ?? [];
    list.push(s);
    byType.set(s.type, list);
  }
  // least-seen first, random among equals
  for (const list of byType.values()) list.sort((a, b) => (opts.seen.get(a.id) ?? 0) - (opts.seen.get(b.id) ?? 0) || random() - 0.5);

  const chosen: BankSet[] = [];
  const used = new Set<string>();
  const perType = new Map<string, number>();
  let remaining = opts.n;
  let usedLong = false;
  const missing = types.filter((t) => !byType.get(t.id)?.length).map((t) => t.id);

  for (let guard = 0; remaining > 0 && guard < 200; guard++) {
    const candidates = types.filter((t) => {
      if (t.long && usedLong) return false;
      if ((perType.get(t.id) ?? 0) >= 4) return false;
      return (byType.get(t.id) ?? []).some((s) => !used.has(s.id) && s.questions.length <= remaining);
    });
    if (!candidates.length) break;
    const weight = (t: (typeof types)[number]) => (t.levels[opts.level] ?? 0) * (opts.boost?.(t.id) ?? 1);
    const total = candidates.reduce((n, t) => n + weight(t), 0);
    let r = random() * total;
    const type = candidates.find((t) => (r -= weight(t)) < 0) ?? candidates[candidates.length - 1]!;
    const set = byType.get(type.id)!.find((s) => !used.has(s.id) && s.questions.length <= remaining)!;
    chosen.push(set);
    used.add(set.id);
    perType.set(type.id, (perType.get(type.id) ?? 0) + set.questions.length);
    if (type.long) usedLong = true;
    remaining -= set.questions.length;
  }

  const order = new Map(opts.profile.sections.map((s) => [s.id, s.order]));
  const typeOrder = new Map(opts.profile.types.map((t, i) => [t.id, i]));
  const section = (s: BankSet) => opts.profile.types.find((t) => t.id === s.type)?.section ?? "";
  chosen.sort((a, b) => (order.get(section(a)) ?? 9) - (order.get(section(b)) ?? 9) || (typeOrder.get(a.type) ?? 0) - (typeOrder.get(b.type) ?? 0));
  return { sets: chosen, questions: opts.n - remaining, missingTypes: missing };
}

/** Drill weighting: types answered at least twice get more weight the lower their accuracy; untried types a little more. */
export function weakBoost(stats: { type: string; answered: number; correct: number }[]): (typeId: string) => number {
  const acc = new Map(stats.filter((s) => s.answered >= 2).map((s) => [s.type, s.correct / s.answered]));
  return (typeId) => {
    const a = acc.get(typeId);
    return a === undefined ? 1.5 : 1 + 6 * (1 - a) ** 2;
  };
}
