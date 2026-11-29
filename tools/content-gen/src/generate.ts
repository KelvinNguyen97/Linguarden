/** Generate → validate → blind-solve, with up to `maxTries` attempts per set. */
import { createHash } from "node:crypto";
import type { ExamProfile, QuestionSet } from "@linguarden/core";
import { PROMPT_VERSION, renderPrompt } from "./cards";
import type { LevelData } from "./data";
import { extractJson, type LLM } from "./providers";
import { blindSolve } from "./solve";
import { validateSet } from "./validate";

export interface StoredSet extends QuestionSet {
  id: string;
  meta: { model: string; solver: string; promptVersion: string; createdAt: string; warnings: string[] };
}

export interface GenerateOptions {
  profile: ExamProfile;
  data: LevelData;
  promptsDir: string;
  level: string;
  type: string;
  generator: LLM;
  solver: LLM;
  explanationLanguage?: string;
  targets?: string[];
  avoid?: string[];
  maxTries?: number;
  now?: () => Date;
  log?: (msg: string) => void;
}

export type GenerateResult = { ok: true; set: StoredSet; tries: number } | { ok: false; tries: number; problems: string[] };

export function setId(set: QuestionSet): string {
  return createHash("sha256").update(JSON.stringify([set.type, set.level, set.stimulus, set.questions.map((q) => [q.prompt, q.options])])).digest("hex").slice(0, 16);
}

export async function generateSet(o: GenerateOptions): Promise<GenerateResult> {
  const type = o.profile.types.find((t) => t.id === o.type);
  if (!type) throw new Error(`unknown type ${o.type}`);
  const maxTries = o.maxTries ?? 3;
  const log = o.log ?? (() => {});
  const { system, prompt } = renderPrompt(o.promptsDir, o.profile.id, {
    level: o.level,
    type: o.type,
    options: type.options,
    explanationLanguage: o.explanationLanguage ?? "English",
    targets: o.targets ?? [],
    avoid: o.avoid ?? [],
  });

  let feedback = "";
  let problems: string[] = [];
  for (let attempt = 1; attempt <= maxTries; attempt++) {
    let raw: unknown;
    try {
      raw = extractJson(await o.generator.complete({ system, prompt: prompt + feedback, json: true, temperature: 0.9 }));
    } catch (e) {
      problems = [`reply was not valid JSON: ${e instanceof Error ? e.message : String(e)}`];
      log(`  try ${attempt}: ${problems[0]}`);
      feedback = `\n\nYour previous reply was not a valid JSON object. Return only the JSON object.`;
      continue;
    }
    const report = validateSet(raw, o.profile, o.data, { type: o.type, level: o.level });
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
