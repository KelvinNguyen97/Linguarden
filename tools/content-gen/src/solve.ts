/** Blind solve: a second model call answers the set WITHOUT the key; disagreement rejects the set. */
import { plainText, type QuestionSet } from "@linguarden/core";
import { z } from "zod";
import { extractJson, type LLM } from "./providers";

const SolveReply = z.object({
  answers: z.array(z.object({ answer: z.number().int().min(0), ambiguous: z.boolean() })),
});

export function solvePrompt(set: QuestionSet): string {
  const s = set.stimulus;
  const stim =
    !s ? ""
    : s.kind === "dialogue" ? `Listening script (situation: ${plainText(s.situation)}):\n${s.lines.map(([who, t]) => `${who}: ${plainText(t)}`).join("\n")}\n\n`
    : s.kind === "texts" ? s.texts.map((t) => `${t.label}:\n${plainText(t.text)}`).join("\n\n") + "\n\n"
    : `${"title" in s && s.title ? plainText(s.title) + "\n" : ""}${plainText(s.text)}\n\n`;
  const qs = set.questions
    .map((q, i) => {
      const extra = q.correctOrder ? ` (arrange the pieces; answer with the piece that goes in slot ${(q.starSlot ?? 2) + 1}, marked ★)` : "";
      return `Q${i + 1}. ${plainText(q.prompt)}${extra}\n${q.options.map((o, j) => `  ${j}) ${plainText(o)}`).join("\n")}`;
    })
    .join("\n\n");
  return `${stim}${qs}`;
}

export interface SolveResult {
  agree: boolean;
  problems: string[];
}

export async function blindSolve(llm: LLM, set: QuestionSet): Promise<SolveResult> {
  const reply = await llm.complete({
    system:
      "You are an expert Japanese teacher checking JLPT practice questions. For each question, pick the 0-based index of the single best option. " +
      'Set "ambiguous" to true if more than one option could reasonably be correct or none is correct. ' +
      'Return JSON only: {"answers":[{"answer":number,"ambiguous":boolean}, ...]} in question order.',
    prompt: solvePrompt(set),
    json: true,
    temperature: 0,
  });
  const parsed = SolveReply.safeParse(extractJson(reply));
  if (!parsed.success || parsed.data.answers.length !== set.questions.length) {
    return { agree: false, problems: ["solver reply was malformed"] };
  }
  const problems: string[] = [];
  parsed.data.answers.forEach((a, i) => {
    const key = set.questions[i]!.answer;
    if (a.ambiguous) problems.push(`q${i + 1}: solver says more than one option fits (or none)`);
    else if (a.answer !== key) problems.push(`q${i + 1}: solver chose ${a.answer}, key says ${key}`);
  });
  return { agree: problems.length === 0, problems };
}
