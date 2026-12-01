/**
 * Keeps the question bank stocked: loads the bundled sample once, and when fresh questions run
 * low, generates new sets live with the active AI provider (same rules and checks as the pipeline).
 */
import { generateSet, makeLevelData } from "@linguarden/content";
import type { Track } from "@linguarden/exams";
import i18n from "../i18n";
import { activeLlm, AiError, allowanceLeft, getAiSettings, usesAllowance } from "./ai";
import { cards, sampleSets } from "./content";
import { store, today } from "./store";

export interface TopUp {
  generated: number;
  /** Shown to the learner when AI couldn't help (limit reached, not set up, …). */
  message?: string;
}

export async function ensureSample(): Promise<void> {
  if (await store.getSetting<boolean>("sampleLoaded")) return;
  await store.addSets(sampleSets(), "sample");
  await store.setSetting("sampleLoaded", true);
}

export function aiErrorMessage(e: unknown): string {
  const code = e instanceof AiError ? e.code : "failed";
  return i18n.t(`aiError.${code}`);
}

export async function topUpBank(opts: { track: Track; level: string; sections: string[]; want?: number; maxNew?: number; onProgress?: (note: string) => void }): Promise<TopUp> {
  await ensureSample();
  const want = opts.want ?? 10;
  const profile = opts.track.profile;
  const types = profile.types.filter((t) => opts.sections.includes(t.section) && (t.levels[opts.level] ?? 0) > 0);
  const bank = (await store.sets(opts.track.exam, opts.level)).filter((s) => types.some((t) => t.id === s.type));
  const seen = await store.answeredCounts();
  const fresh = bank.filter((s) => !seen.get(s.id));
  const freshQuestions = fresh.reduce((n, s) => n + s.questions.length, 0);
  if (freshQuestions >= want) return { generated: 0 };

  const settings = await getAiSettings();
  let llm;
  try {
    if (usesAllowance(settings) && (await allowanceLeft()) <= 0) throw new AiError("allowance", "");
    llm = await activeLlm();
  } catch (e) {
    return { generated: 0, message: bank.length ? `${aiErrorMessage(e)} ${i18n.t("live.usingSaved")}` : i18n.t("live.emptyLevel", { reason: aiErrorMessage(e) }) };
  }

  // generate for the types with the fewest fresh sets, weighted toward common types
  const freshByType = new Map(types.map((t) => [t.id, fresh.filter((s) => s.type === t.id).length]));
  const order = [...types].sort((a, b) => (freshByType.get(a.id)! - freshByType.get(b.id)!) || (b.levels[opts.level]! - a.levels[opts.level]!));
  const maxNew = opts.maxNew ?? 3;
  const data = makeLevelData({});
  let generated = 0;
  let lastError: unknown;
  if (usesAllowance(settings)) await store.addUsage(today()); // one live quiz = one AI action
  for (const type of order.slice(0, maxNew)) {
    opts.onProgress?.(i18n.t("live.writing", { n: generated + 1, total: maxNew, type: type.label }));
    try {
      const res = await generateSet({ profile, exam: opts.track.exam, language: opts.track.language, languageName: opts.track.languageName, data, cards, level: opts.level, type: type.id, generator: llm, solver: llm, explanationLanguage: (await store.getSetting<string>("explanationLanguage")) ?? "English", avoid: bank.filter((s) => s.type === type.id).slice(-10).map((s) => s.questions[0]!.prompt), maxTries: 2 });
      if (res.ok) generated += await store.addSets([res.set], "live");
    } catch (e) {
      lastError = e;
      if (e instanceof AiError && ["limit", "auth", "offline", "not_installed", "not_running"].includes(e.code)) break;
    }
  }
  return { generated, message: generated === 0 && lastError ? `${aiErrorMessage(lastError)} ${i18n.t("live.usingSaved")}` : undefined };
}
