/** Generate → validate → blind-solve, with up to `maxTries` attempts per set. */
import type { ExamProfile, QuestionSet } from "@linguarden/core";
import { PROMPT_VERSION, renderPrompt, type CardSource } from "./cards";
import type { LevelData } from "./levelData";
import { extractJson, type LLM } from "./llm";
import { blindSolve } from "./solve";
import { validateSet } from "./validate";

export interface StoredSet extends QuestionSet {
  id: string;
  meta: { model: string; solver: string; promptVersion: string; createdAt: string; warnings: string[] };
}

export interface GenerateOptions {
  profile: ExamProfile;
  data: LevelData;
  cards: CardSource;
  level: string;
  type: string;
  generator: LLM;
  solver: LLM;
  explanationLanguage?: string;
  /** Exam id stored on sets (e.g. "cefr-es"); defaults to the profile id. */
  exam?: string;
  /** Target language (for generic profiles) and its English name for prompts. */
  language?: string;
  languageName?: string;
  targets?: string[];
  avoid?: string[];
  maxTries?: number;
  now?: () => Date;
  log?: (msg: string) => void;
}

export type GenerateResult = { ok: true; set: StoredSet; tries: number } | { ok: false; tries: number; problems: string[] };

/** Stable 16-hex-digit id from the set's content (two 32-bit FNV-1a hashes; not cryptographic). */
export function setId(set: QuestionSet): string {
  const text = JSON.stringify([set.type, set.level, set.stimulus, set.questions.map((q) => [q.prompt, q.options])]);
  const fnv = (seed: number) => {
    let h = seed >>> 0;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  };
  return fnv(0x811c9dc5) + fnv(0x01000193 ^ text.length);
}

export async function generateSet(o: GenerateOptions): Promise<GenerateResult> {
  const type = o.profile.types.find((t) => t.id === o.type);
  if (!type) throw new Error(`unknown type ${o.type}`);
  const maxTries = o.maxTries ?? 3;
  const log = o.log ?? (() => {});
  const cardDir = o.profile.id;
  const examId = o.exam ?? o.profile.id;
  const { system, prompt } = renderPrompt(o.cards, cardDir, {
    level: o.level,
    type: o.type,
    options: type.options,
    explanationLanguage: o.explanationLanguage ?? "English",
    targets: o.targets ?? [],
    avoid: o.avoid ?? [],
    languageName: o.languageName,
    examName: o.profile.language === "*" && o.languageName ? `${o.profile.name} ${o.languageName}` : o.profile.name,
  });
  const examLine = `\n\nUse "exam": "${examId}" in the JSON.`;

  let feedback = "";
  let problems: string[] = [];
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    let raw: unknown;
    try {
      raw = extractJson(await o.generator.complete({ system, prompt: prompt + examLine + feedback, json: true, temperature: 0.9 }));
    } catch (e) {
      problems = [`reply was not valid JSON: ${e instanceof Error ? e.message : String(e)}`];
      log(`  try ${attempt}: ${problems[0]}`);
      feedback = `\n\nYour previous reply was not a valid JSON object. Return only the JSON object.`;
      continue;
    }
    const report = validateSet(raw, o.profile, o.data, { type: o.type, level: o.level, language: o.language });
    if (!report.ok || !report.set) {
      problems = report.errors;
      log(`  try ${attempt}: ${problems.join("; ")}`);
      feedback = `\n\nYour previous attempt had these problems; write a NEW set that avoids them:\n- ${problems.join("\n- ")}`;
      continue;
    }
    const solved = await blindSolve(o.solver, report.set);
    if (!solved.agree) {
      problems = solved.problems;
      log(`  try ${attempt}: blind solve disagreed: ${problems.join("; ")}`);
      feedback = `\n\nA checker found these questions ambiguous or keyed wrongly; write a NEW set with one clearly correct answer per question:\n- ${problems.join("\n- ")}`;
      continue;
    }
    const set = report.set;
    return {
      ok: true,
      tries: attempt,
      set: {
        ...set,
        id: setId(set),
        meta: { model: o.generator.id, solver: o.solver.id, promptVersion: PROMPT_VERSION, createdAt: (o.now ?? (() => new Date()))().toISOString(), warnings: report.warnings },
      },
    };
  }
  return { ok: false, tries: maxTries, problems };
}
