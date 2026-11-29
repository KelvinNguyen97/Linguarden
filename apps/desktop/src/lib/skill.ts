/** Runs a Phase 5 skill with the active AI provider, applying the built-in daily allowance. */
import type { LLM, SkillContext } from "@linguarden/content";
import type { Track } from "@linguarden/exams";
import { activeLlm, AiError, allowanceLeft, getAiSettings, usesAllowance } from "./ai";
import { store, today } from "./store";

export async function skillContext(track: Track, level: string): Promise<SkillContext> {
  return {
    languageName: track.languageName,
    language: track.language,
    level,
    examName: track.profile.language === "*" ? `${track.profile.name} ${track.languageName}` : track.profile.name,
    explanationLanguage: (await store.getSetting<string>("explanationLanguage")) ?? "English",
  };
}

/** Each call through built-in AI counts as one action. */
export async function withAi<T>(fn: (llm: LLM) => Promise<T>): Promise<T> {
  const settings = await getAiSettings();
  if (usesAllowance(settings) && (await allowanceLeft()) <= 0) throw new AiError("allowance", "");
  const llm = await activeLlm();
  const result = await fn(llm);
  if (usesAllowance(settings)) await store.addUsage(today());
  return result;
}
