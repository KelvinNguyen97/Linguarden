/** Loads prompt cards (prompts/common + prompts/exams/<exam>/<type>.md) and renders full prompts. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { QuestionSetInput } from "@linguarden/core";

export const PROMPT_VERSION = "jlpt-v1";

export interface CardContext {
  level: string;
  type: string;
  options: number;
  explanationLanguage: string;
  targets: string[];
  avoid: string[];
}

export function loadCard(promptsDir: string, exam: string, type: string): string {
  return readFileSync(join(promptsDir, "exams", exam, `${type}.md`), "utf8");
}

/** The JSON example embedded in a card. */
export function cardExample(card: string): QuestionSetInput {
  const m = /```json\s*([\s\S]*?)```/.exec(card);
  if (!m) throw new Error("card has no ```json example");
  return JSON.parse(m[1]!) as QuestionSetInput;
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? `{{${k}}}`);
}

export function renderPrompt(promptsDir: string, exam: string, ctx: CardContext): { system: string; prompt: string } {
  const common = readFileSync(join(promptsDir, "common", "question-set.md"), "utf8");
  const vars = {
    level: ctx.level,
    type: ctx.type,
    options: String(ctx.options),
    explanationLanguage: ctx.explanationLanguage,
    targets: ctx.targets.length ? ctx.targets.join("、") : "(any suitable items for the level)",
    avoid: ctx.avoid.length ? ctx.avoid.map((a) => `「${a}」`).join(" ") : "(none)",
  };
  const typeCard = fill(loadCard(promptsDir, exam, ctx.type), vars);
  const system = fill(common, { ...vars, typeCard });
  const prompt = `Write one new ${ctx.type} question set for JLPT ${ctx.level}. Return only the JSON object.`;
  return { system, prompt };
}
