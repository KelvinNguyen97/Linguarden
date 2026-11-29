/** Prompt cards: pure functions over card text (loading files is the caller's job). */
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

/** Card text by key: "common" and "<exam>/<type>". */
export type CardSource = (key: string) => string;

/** The JSON example embedded in a card. */
export function cardExample(card: string): QuestionSetInput {
  const m = /```json\s*([\s\S]*?)```/.exec(card);
  if (!m) throw new Error("card has no ```json example");
  return JSON.parse(m[1]!) as QuestionSetInput;
}

function fill(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => vars[k] ?? `{{${k}}}`);
}

export function renderPrompt(cards: CardSource, exam: string, ctx: CardContext): { system: string; prompt: string } {
  const vars = {
    level: ctx.level,
    type: ctx.type,
    options: String(ctx.options),
    explanationLanguage: ctx.explanationLanguage,
    targets: ctx.targets.length ? ctx.targets.join("、") : "(any suitable items for the level)",
    avoid: ctx.avoid.length ? ctx.avoid.map((a) => `「${a}」`).join(" ") : "(none)",
  };
  const typeCard = fill(cards(`${exam}/${ctx.type}`), vars);
  const system = fill(cards("common"), { ...vars, typeCard });
  const prompt = `Write one new ${ctx.type} question set for JLPT ${ctx.level}. Return only the JSON object.`;
  return { system, prompt };
}
