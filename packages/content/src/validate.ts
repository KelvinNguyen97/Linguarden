/** Checks a generated question set before it can be used (docs/EXAM_FORMATS.md §3). */
import {
  QuestionSet,
  isKanaOnly,
  languageRatio,
  kanjiIn,
  plainText,
  textWithoutRuby,
  underlinedTarget,
  type ExamProfile,
  type QuestionType,
  type Stimulus,
} from "@linguarden/core";
import type { LevelData } from "./levelData";

export interface Report {
  ok: boolean;
  errors: string[];
  warnings: string[];
  set?: QuestionSet;
}

const STIMULUS_FOR: Record<string, Stimulus["kind"] | null> = {
  choice: null,
  usage: null,
  order: null,
  "passage-blanks": "passage",
  "passage-questions": "passage",
  "multi-text": "texts",
  document: "document",
  "audio-choice": "dialogue",
};

/** Kana trailing a written word (okurigana), e.g. 新しい → しい. */
function trailingKana(word: string): string {
  const m = /[ぁ-ゟ]+$/u.exec(word);
  return m ? m[0] : "";
}

function stimulusTexts(s: Stimulus | null): string[] {
  if (!s) return [];
  switch (s.kind) {
    case "passage":
      return [s.title ?? "", s.text];
    case "document":
      return [s.title, s.text];
    case "texts":
      return s.texts.map((t) => t.text);
    case "dialogue":
      return [s.situation, s.question, ...s.lines.map((l) => l[1])];
  }
}

export function validateSet(raw: unknown, profile: ExamProfile, data: LevelData, expect?: { type?: string; level?: string; language?: string }): Report {
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsed = QuestionSet.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `schema ${i.path.join(".")}: ${i.message}`), warnings };
  }
  const set = parsed.data;
  if (expect?.type && set.type !== expect.type) errors.push(`type is ${set.type}, expected ${expect.type}`);
  if (expect?.level && set.level !== expect.level) errors.push(`level is ${set.level}, expected ${expect.level}`);

  const type: QuestionType | undefined = profile.types.find((t) => t.id === set.type);
  if (!type) return { ok: false, errors: [...errors, `unknown type ${set.type}`], warnings };
  if (!(set.level in type.levels)) errors.push(`${type.id} is not used at ${set.level}`);
  if (set.questions.length < type.setSize[0] || set.questions.length > type.setSize[1]) {
    errors.push(`needs ${type.setSize[0]}–${type.setSize[1]} questions, got ${set.questions.length}`);
  }
  set.questions.forEach((q, i) => {
    if (q.options.length !== type.options) errors.push(`q${i + 1}: needs ${type.options} options, got ${q.options.length}`);
  });

  const wantStim = STIMULUS_FOR[type.renderer] ?? null;
  const gotStim = set.stimulus?.kind ?? null;
  if (wantStim !== gotStim) errors.push(`stimulus should be ${wantStim ?? "null"}, got ${gotStim ?? "null"}`);
  if (set.stimulus?.kind === "dialogue") {
    const spoken = Boolean(type.spokenOptions);
    if (Boolean(set.stimulus.spokenOptions) !== spoken) errors.push(spoken ? `${set.type} needs spokenOptions: true` : `${set.type} options are printed, not spoken`);
  }

  // ---- type-specific format checks
  set.questions.forEach((q, i) => {
    const at = (m: string) => errors.push(`q${i + 1}: ${m}`);
    const target = underlinedTarget(q.prompt);
    switch (set.type) {
      case "kanji_reading": {
        if (!target) at("prompt needs an underlined 〔target〕");
        if (!q.options.every(isKanaOnly)) at("options must be kana readings");
        if (!q.dictionaryForm) at("needs dictionaryForm");
        else {
          const stem = q.dictionaryForm.reading.slice(0, q.dictionaryForm.reading.length - trailingKana(q.dictionaryForm.word).length);
          if (!q.options[q.answer]!.startsWith(stem)) at(`correct option should start with ${stem} (from ${q.dictionaryForm.word} ${q.dictionaryForm.reading})`);
        }
        break;
      }
      case "orthography": {
        if (!target) at("prompt needs an underlined 〔target〕");
        else if (!isKanaOnly(target)) at("the underlined target must be written in kana");
        if (!q.dictionaryForm) at("needs dictionaryForm");
        else {
          const w = q.dictionaryForm.word;
          const stem = w.slice(0, w.length - trailingKana(w).length);
          if (!q.options[q.answer]!.startsWith(stem)) at(`correct option should start with ${stem}`);
        }
        break;
      }
      case "context":
      case "grammar_form":
        if (!q.prompt.includes("（　）")) at("prompt needs one blank （　）");
        break;
      case "paraphrase":
        if (!target) at("prompt needs an underlined 〔...〕 phrase");
        break;
      case "usage":
        if (!target) at("prompt needs the underlined 〔word〕");
        else if (!q.options.every((o) => plainText(o).includes(target))) at(`every option must use ${target}`);
        break;
      case "sentence_order":
        if (!q.correctOrder) at("needs correctOrder");
        if (!q.prompt.includes("★") || (q.prompt.match(/＿＿/g) ?? []).length !== 3) at("prompt needs three ＿＿ slots and one ★");
        break;
    }
    if (type.renderer === "passage-blanks") {
        if (q.blank !== i + 1) at(`blank should be ${i + 1}`);
        if (set.stimulus?.kind === "passage" && !set.stimulus.text.includes(`[${i + 1}]`)) at(`passage is missing [${i + 1}]`);
    }
  });

  // ---- dictionary check (kanji reading / orthography)
  for (const [i, q] of set.questions.entries()) {
    if (!q.dictionaryForm) continue;
    const known = data.readings(q.dictionaryForm.word);
    if (known === null) warnings.push(`q${i + 1}: dictionary not loaded; ${q.dictionaryForm.word} not checked`);
    else if (!known.includes(q.dictionaryForm.reading)) errors.push(`q${i + 1}: JMdict has no reading ${q.dictionaryForm.reading} for ${q.dictionaryForm.word} (known: ${known.join("、") || "none"})`);
  }

  // ---- level check: kanji outside the level need furigana
  const language = expect?.language ?? (profile.language === "*" ? "en" : profile.language);
  const allowed = language === "ja" ? data.allowedKanji(set.level) : null;
  const shown = [
    ...stimulusTexts(set.stimulus),
    ...set.questions.flatMap((q) => [q.prompt, ...(set.type === "orthography" ? [] : q.options)]),
  ];
  if (!allowed) {
    if (language === "ja") warnings.push(`no kanji list for ${set.level}; level check skipped`);
  }
  else {
    const over = new Set(shown.flatMap((t) => kanjiIn(textWithoutRuby(t))).filter((k) => !allowed.has(k)));
    if (over.size) errors.push(`kanji above ${set.level} without furigana: ${[...over].join(" ")}`);
  }

  // ---- language and explanations
  const ratio = languageRatio(shown.join(""), language);
  if (ratio < (language === "ja" || language === "zh" || language === "ko" ? 0.75 : 0.9)) errors.push(`text doesn't look like ${language} (ratio ${ratio.toFixed(2)})`);
  set.questions.forEach((q, i) => {
    if (new Set(q.explanations).size !== q.explanations.length) errors.push(`q${i + 1}: explanations repeat`);
    if (q.explanations.some((e) => e.trim().length < 8)) warnings.push(`q${i + 1}: an explanation is very short`);
  });

  return { ok: errors.length === 0, errors, warnings, set };
}
