import type { ExamProfile } from "@linguarden/core";
import jlptData from "./jlpt.json";
import toeicData from "./toeic.json";
import hskData from "./hsk.json";
import topikData from "./topik.json";
import cefrData from "./cefr.json";

export const jlpt = jlptData as unknown as ExamProfile;
export const toeic = toeicData as unknown as ExamProfile;
export const hsk = hskData as unknown as ExamProfile;
export const topik = topikData as unknown as ExamProfile;
export const cefr = cefrData as unknown as ExamProfile;
export const examProfiles: Record<string, ExamProfile> = { jlpt, toeic, hsk, topik, cefr };

/** A study track: a language with the exam style used for it. */
export interface Track {
  /** Exam id used to store question sets, e.g. "jlpt" or "cefr-es". */
  exam: string;
  profile: ExamProfile;
  language: string;
  /** Language name in English (for prompts) and in the language itself (for the UI). */
  languageName: string;
  nativeName: string;
}

const CEFR_LANGS: [string, string, string][] = [
  ["es", "Spanish", "Español"],
  ["fr", "French", "Français"],
  ["de", "German", "Deutsch"],
  ["it", "Italian", "Italiano"],
  ["pt", "Portuguese", "Português"],
  ["ru", "Russian", "Русский"],
  ["vi", "Vietnamese", "Tiếng Việt"],
  ["id", "Indonesian", "Bahasa Indonesia"],
  ["th", "Thai", "ไทย"],
  ["ar", "Arabic", "العربية"],
  ["hi", "Hindi", "हिन्दी"],
];

export const tracks: Track[] = [
  { exam: "jlpt", profile: jlpt, language: "ja", languageName: "Japanese", nativeName: "日本語" },
  { exam: "toeic", profile: toeic, language: "en", languageName: "English", nativeName: "English" },
  { exam: "hsk", profile: hsk, language: "zh", languageName: "Chinese (Mandarin)", nativeName: "中文" },
  { exam: "topik", profile: topik, language: "ko", languageName: "Korean", nativeName: "한국어" },
  ...CEFR_LANGS.map(([language, languageName, nativeName]) => ({ exam: `cefr-${language}`, profile: cefr, language, languageName, nativeName })),
];

export function trackFor(exam: string): Track {
  return tracks.find((t) => t.exam === exam) ?? tracks[0]!;
}

/** Prompt-card folder for an exam id (cefr-es → cefr). */
export function cardExam(exam: string): string {
  return exam.startsWith("cefr-") ? "cefr" : exam;
}
