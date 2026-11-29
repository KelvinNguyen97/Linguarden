import { z } from "zod";

/** Speaker-labelled line for listening scripts: [speaker, text]. N = narrator. */
export const ScriptLine = z.tuple([z.string().min(1).max(12), z.string().min(1)]);

export const Stimulus = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("passage"), title: z.string().optional(), text: z.string().min(1) }),
  z.object({ kind: z.literal("document"), title: z.string().min(1), text: z.string().min(1) }),
  z.object({ kind: z.literal("texts"), texts: z.array(z.object({ label: z.string(), text: z.string().min(1) })).min(2).max(3) }),
  z.object({
    kind: z.literal("dialogue"),
    situation: z.string().min(1),
    lines: z.array(ScriptLine).min(1),
    /** The question as spoken (read before and after the dialogue). */
    question: z.string().min(1),
    /** Quick-response items: options are spoken, not printed. */
    spokenOptions: z.boolean().optional(),
  }),
]);
export type Stimulus = z.infer<typeof Stimulus>;

export const Question = z.object({
  /** Question text in markup (docs: core/content/markup.ts). */
  prompt: z.string().min(1),
  options: z.array(z.string().min(1)).min(3).max(4),
  /** 0-based index of the correct option. */
  answer: z.number().int().min(0),
  /** One explanation per option, in the explanation language: why right / why wrong. */
  explanations: z.array(z.string().min(1)),
  /** 文章の文法: which numbered blank in the passage this question fills. */
  blank: z.number().int().min(1).optional(),
  /** 文の組み立て: indexes of options in correct order. */
  correctOrder: z.array(z.number().int().min(0)).length(4).optional(),
  /** 文の組み立て: 0-based slot that carries the ★ (default 2, the third slot). */
  starSlot: z.number().int().min(0).max(3).optional(),
  /** 漢字読み / 表記: dictionary form of the target, checked against JMdict. */
  dictionaryForm: z.object({ word: z.string().min(1), reading: z.string().min(1) }).optional(),
});
export type Question = z.infer<typeof Question>;

export const QuestionSet = z
  .object({
    exam: z.string().min(1),
    level: z.string().min(1),
    type: z.string().min(1),
    stimulus: Stimulus.nullable(),
    questions: z.array(Question).min(1).max(5),
    /** Vocabulary / grammar items this set tests (dictionary forms or grammar ids). */
    itemRefs: z.array(z.string()).default([]),
  })
  .superRefine((set, ctx) => {
    set.questions.forEach((q, i) => {
      const at = (msg: string) => ctx.addIssue({ code: "custom", path: ["questions", i], message: msg });
      if (q.answer >= q.options.length) at(`answer ${q.answer} is out of range`);
      if (q.explanations.length !== q.options.length) at("needs exactly one explanation per option");
      if (new Set(q.options.map((o) => o.trim())).size !== q.options.length) at("options must all be different");
      if (q.correctOrder) {
        if (new Set(q.correctOrder).size !== 4 || q.correctOrder.some((x) => x >= q.options.length)) at("correctOrder must use each option once");
        else if (q.correctOrder[q.starSlot ?? 2] !== q.answer) at("answer must be the option in the ★ slot");
      }
    });
  });
export type QuestionSet = z.infer<typeof QuestionSet>;
export type QuestionSetInput = z.input<typeof QuestionSet>;
