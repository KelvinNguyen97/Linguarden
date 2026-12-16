/**
 * Output skills (Phase 5): tutor chat, writing review, graded reading, memory aids and speaking practice.
 * Each skill has a prompt builder and a strict JSON schema; `runSkill` validates the reply and
 * retries once with the problems fed back, like the question generator.
 */
import { Question, languageRatio, plainText } from "@linguarden/core";
import { z } from "zod";
import { extractJson, type LLM } from "./llm";

export interface SkillContext {
  /** Target language name in English, e.g. "Japanese". */
  languageName: string;
  /** BCP 47 language, e.g. "ja". */
  language: string;
  /** Exam-style level, e.g. "N4", "B1", "HSK3". */
  level: string;
  examName: string;
  explanationLanguage: string;
}

const READING_AID: Record<string, string> = {
  ja: "Add furigana as {漢字|かんじ} over any kanji above the learner's level.",
  zh: "At HSK1–2 add pinyin as {汉字|hànzì}; above that, no pinyin.",
};

function base(ctx: SkillContext): string {
  return [
    `The learner studies ${ctx.languageName} at level ${ctx.level} (${ctx.examName} style).`,
    `Write ${ctx.languageName} that a ${ctx.level} learner can follow: common words and grammar of that level, short sentences.`,
    READING_AID[ctx.language] ?? "",
    `Explanations, notes and translations are in ${ctx.explanationLanguage}.`,
    "Return ONE JSON object and nothing else.",
  ]
    .filter(Boolean)
    .join("\n");
}

// ------------------------------------------------------------------ tutor chat

export const Correction = z.object({
  original: z.string().min(1),
  corrected: z.string().min(1),
  note: z.string().min(1),
});
export const NewWord = z.object({ word: z.string().min(1), reading: z.string().optional(), meaning: z.string().min(1) });

export const TutorReply = z.object({
  /** Tutor's message in the target language (markup allowed). */
  reply: z.string().min(1),
  /** Translation of the reply into the explanation language. */
  translation: z.string().min(1),
  /** Mistakes in the learner's last message (empty when none or corrections are off). */
  corrections: z.array(Correction).max(5),
  /** Up to 3 useful words from the reply. */
  newWords: z.array(NewWord).max(3),
});
export type TutorReply = z.infer<typeof TutorReply>;

export interface ChatTurn {
  role: "learner" | "tutor";
  content: string;
}

export const SCENARIOS = ["free", "cafe", "directions", "shopping", "self_intro", "job_interview", "doctor", "hotel"] as const;
export type Scenario = (typeof SCENARIOS)[number];
const SCENARIO_TEXT: Record<Scenario, string> = {
  free: "a friendly free conversation about the learner's day and interests",
  cafe: "ordering at a café; you are the server",
  directions: "asking for directions in a city; you are a local",
  shopping: "buying clothes in a shop; you are the shop assistant",
  self_intro: "meeting someone new and introducing yourselves",
  job_interview: "a job interview; you are the interviewer",
  doctor: "a visit to the doctor; you are the doctor",
  hotel: "checking in at a hotel; you are the receptionist",
};

export function tutorPrompt(ctx: SkillContext, o: { scenario: Scenario; history: ChatTurn[]; message: string; corrections: boolean }): { system: string; prompt: string } {
  const system = [
    `You are a patient ${ctx.languageName} conversation partner for role-play: ${SCENARIO_TEXT[o.scenario]}.`,
    base(ctx),
    "Stay in the role. Reply in 1–3 short sentences and end with a question or prompt so the learner keeps talking.",
    o.corrections
      ? "List every mistake in the learner's LAST message in `corrections` (original → corrected, with a short note). Don't correct the tutor's own lines."
      : "Do not correct the learner: `corrections` must be an empty array.",
    'Shape: {"reply": string, "translation": string, "corrections": [{"original","corrected","note"}], "newWords": [{"word","reading"?,"meaning"}]}',
  ].join("\n");
  const transcript = o.history.slice(-12).map((t) => `${t.role === "learner" ? "Learner" : "Tutor"}: ${t.content}`).join("\n");
  const prompt = `${transcript ? `Conversation so far:\n${transcript}\n\n` : ""}Learner's new message: ${o.message || "(the learner hasn't spoken yet: open the conversation)"}`;
  return { system, prompt };
}

// ------------------------------------------------------------------ writing review

export const WritingReview = z.object({
  /** 0–100 for the level: task, accuracy, range. */
  score: z.number().int().min(0).max(100),
  /** Short overall feedback. */
  summary: z.string().min(1),
  /** The learner's text with all mistakes fixed, keeping their meaning. */
  corrected: z.string().min(1),
  errors: z.array(Correction.extend({ type: z.enum(["grammar", "vocabulary", "spelling", "particle", "word_order", "style", "other"]) })).max(20),
  /** 1–3 more natural ways to say key sentences. */
  better: z.array(z.string().min(1)).max(3),
});
export type WritingReview = z.infer<typeof WritingReview>;

export const WRITING_TOPICS = ["my_weekend", "my_town", "favorite_food", "a_trip", "my_job_or_school", "a_letter"] as const;

export function writingPrompt(ctx: SkillContext, o: { topic: string; text: string }): { system: string; prompt: string } {
  const system = [
    `You are an experienced ${ctx.languageName} teacher reviewing a learner's writing.`,
    base(ctx),
    "Fix every real mistake; don't rewrite correct sentences just for style (put style ideas in `better`).",
    "Score 0–100 against what a good writer at this level would produce.",
    'Shape: {"score": number, "summary": string, "corrected": string, "errors": [{"original","corrected","type","note"}], "better": [string]}',
  ].join("\n");
  return { system, prompt: `Topic: ${o.topic}\n\nLearner's text:\n${o.text}` };
}

// ------------------------------------------------------------------ graded reading

export const GradedReading = z.object({
  title: z.string().min(1),
  /** The passage (markup allowed), 120–400 characters/words depending on level. */
  text: z.string().min(1),
  glossary: z.array(NewWord).min(3).max(12),
  questions: z.array(Question).min(2).max(4),
});
export type GradedReading = z.infer<typeof GradedReading>;

export function readingPrompt(ctx: SkillContext, o: { topic: string; knownWords: string[] }): { system: string; prompt: string } {
  const system = [
    `You write graded reading passages for ${ctx.languageName} learners.`,
    base(ctx),
    "Write an ORIGINAL short text: mostly words the learner knows, about 5% new words, all of which go in `glossary`.",
    "Then 2–4 comprehension questions with 4 options, exactly one correct, and an explanation for every option.",
    'Shape: {"title": string, "text": string, "glossary": [{"word","reading"?,"meaning"}], "questions": [{"prompt","options":[4],"answer":number,"explanations":[4]}]}',
  ].join("\n");
  const known = o.knownWords.length ? `\nWords the learner has studied (use some): ${o.knownWords.slice(0, 40).join(", ")}` : "";
  return { system, prompt: `Topic: ${o.topic}${known}` };
}

// ------------------------------------------------------------------ memory aid

export const MemoryAid = z.object({
  mnemonic: z.string().min(1),
  examples: z.array(z.object({ sentence: z.string().min(1), translation: z.string().min(1) })).min(1).max(3),
});
export type MemoryAid = z.infer<typeof MemoryAid>;

export function memoryAidPrompt(ctx: SkillContext, o: { word: string; reading?: string | null; context?: string }): { system: string; prompt: string } {
  const system = [
    `You help ${ctx.languageName} learners remember words.`,
    base(ctx),
    "Give one short, vivid mnemonic (sound, shape of the characters, or a story), then 2 simple example sentences with translations.",
    'Shape: {"mnemonic": string, "examples": [{"sentence","translation"}]}',
  ].join("\n");
  return { system, prompt: `Word: ${o.word}${o.reading ? ` (${o.reading})` : ""}${o.context ? `\nSeen in: ${o.context}` : ""}` };
}

// ------------------------------------------------------------------ speaking practice

export const SpeakingSet = z.object({
  sentences: z
    .array(
      z.object({
        /** One sentence to say aloud (markup allowed, e.g. furigana). */
        text: z.string().min(1),
        translation: z.string().min(1),
        /** Optional pronunciation hint. */
        tip: z.string().optional(),
      }),
    )
    .min(3)
    .max(12),
});
export type SpeakingSet = z.infer<typeof SpeakingSet>;

export function speakingPrompt(ctx: SkillContext, o: { topic: string; count: number; knownWords: string[] }): { system: string; prompt: string } {
  const system = [
    `You write sentences for ${ctx.languageName} speaking and shadowing practice.`,
    base(ctx),
    `Write ${o.count} things people really say in conversation about the topic, from short to a little longer. One sentence each: at most about 25 characters for Japanese, Chinese or Korean, or 14 words for other languages.`,
    "Use natural spoken phrasing, not textbook-stiff sentences. No names of real people or brands.",
    `\`tip\` (optional, in ${ctx.explanationLanguage}): one short hint about pronouncing that sentence (long vowels, double consonants, tones, linking, stress), only when there is something worth noticing.`,
    'Shape: {"sentences": [{"text": string, "translation": string, "tip"?: string}]}',
  ].join("\n");
  const known = o.knownWords.length ? `\nWords the learner has studied (use some): ${o.knownWords.slice(0, 40).join(", ")}` : "";
  return { system, prompt: `Topic: ${o.topic}${known}` };
}

export function checkSpeaking(s: SpeakingSet, language: string): string[] {
  const cjk = ["ja", "zh", "ko"].includes(language);
  return s.sentences.flatMap((x, i) => {
    const out = inLanguage(x.text, language, 0.5).map((p) => `sentences.${i}: ${p}`);
    const plain = plainText(x.text);
    const long = cjk ? [...plain].length > 40 : plain.split(/\s+/).length > 22;
    if (long) out.push(`sentences.${i}: too long for one breath, keep it shorter`);
    return out;
  });
}

// ------------------------------------------------------------------ runner

export class SkillError extends Error {}

/** Calls the model, parses and validates JSON, retries once with the problems. */
export async function runSkill<T>(
  llm: LLM,
  req: { system: string; prompt: string },
  schema: z.ZodType<T>,
  check?: (value: T) => string[],
): Promise<T> {
  let feedback = "";
  let problems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    let raw: unknown;
    try {
      raw = extractJson(await llm.complete({ system: req.system, prompt: req.prompt + feedback, json: true, temperature: 0.7 }));
    } catch (e) {
      if (e instanceof SyntaxError || (e instanceof Error && /JSON/.test(e.message))) {
        problems = ["reply was not a JSON object"];
        feedback = "\n\nYour previous reply was not a valid JSON object. Return only the JSON object.";
        continue;
      }
      throw e; // provider errors (limits, offline, …) go to the caller
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`);
    } else {
      problems = check?.(parsed.data) ?? [];
      if (!problems.length) return parsed.data;
    }
    feedback = `\n\nFix these problems and return the full JSON again:\n- ${problems.join("\n- ")}`;
  }
  throw new SkillError(problems.join("; "));
}

/** The text should be in the target language. */
export function inLanguage(text: string, language: string, min = 0.6): string[] {
  const r = languageRatio(plainText(text), language);
  return r >= min ? [] : [`text is not in the target language (${language}, ratio ${r.toFixed(2)})`];
}

export function checkReading(r: GradedReading, language: string): string[] {
  const out = inLanguage(r.text, language);
  r.questions.forEach((q, i) => {
    if (q.options.length !== 4) out.push(`questions.${i}: needs 4 options`);
    if (q.answer >= q.options.length) out.push(`questions.${i}: answer out of range`);
    if (q.explanations.length !== q.options.length) out.push(`questions.${i}: one explanation per option`);
  });
  return out;
}
