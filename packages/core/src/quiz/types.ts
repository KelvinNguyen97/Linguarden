export type Renderer =
  | "choice"
  | "usage"
  | "order"
  | "passage-blanks"
  | "passage-questions"
  | "multi-text"
  | "document"
  | "audio-choice"
  | "tfng"
  | "free-text";

export interface ExamSection {
  id: string;
  label: string;
  order: number;
  /** e.g. "audio": only used when audio is available (listening tab). */
  requires?: string;
}

export interface QuestionType {
  id: string;
  label: string;
  section: string;
  renderer: Renderer;
  options: number;
  /** [min, max] questions per set. Single questions are [1, 1]. */
  setSize: [number, number];
  /** Passage-length stimulus; at most one per quiz. */
  long?: boolean;
  /** Relative weight per level; a type is only valid at levels listed here. */
  levels: Record<string, number>;
  checks?: string[];
  /** Options are spoken, not printed (listening). */
  spokenOptions?: boolean;
}

export interface ExamProfile {
  id: string;
  name: string;
  /** BCP 47 language, or "*" for generic profiles (CEFR) used with any language. */
  language: string;
  levels: string[];
  /** Display names for levels, e.g. { "B1": "B1 · TOEIC 550+" }. */
  levelLabels?: Record<string, string>;
  sections: ExamSection[];
  types: QuestionType[];
}

/** One slot of an assembled quiz: a question set of a given type and size. */
export interface QuizSlot {
  typeId: string;
  section: string;
  size: number;
}
