/**
 * Scoring for speaking practice (pure, unit-tested): lines up what the learner was asked to say
 * with what speech recognition heard, and marks each part of the sentence.
 *
 * Comparison units are words for languages written with spaces, and characters for Japanese,
 * Chinese, Korean and Thai. Japanese is compared by reading where we know it (furigana, or the
 * offline dictionary), so 気に入って and 気にいって count as the same.
 */
import { parseMarkup, plainText, type Segment, type Stimulus } from "@linguarden/core";
import { toHiragana } from "./lookup";

/** A piece of text as shown, and the units it is compared by (none for spaces and punctuation). */
export interface Seg {
  text: string;
  units: string[];
}

export type Mark = "ok" | "close" | "miss" | "none";

export interface Scored {
  /** 0–100. */
  score: number;
  target: { text: string; mark: Mark }[];
  /** What was heard; "miss" marks words that weren't expected. */
  heard: { text: string; mark: Mark }[];
}

const BY_CHAR = new Set(["ja", "zh", "yue", "ko", "th"]);
const LETTER = /[\p{L}\p{N}]/u;

/** Lower case, full-width folded, Japanese in hiragana. */
export function normUnit(lang: string, s: string): string {
  const n = s.normalize("NFKC").toLowerCase();
  return lang === "ja" ? toHiragana(n) : n;
}

/** Characters with their combining marks (Thai vowels and tones, accents) kept together. */
function clusters(s: string): string[] {
  return s.match(/\P{M}\p{M}*/gu) ?? [];
}

/** Splits plain text into comparison pieces without any dictionary. */
export function segmentPlain(lang: string, text: string): Seg[] {
  if (BY_CHAR.has(lang)) {
    return clusters(text).map((c) => ({ text: c, units: LETTER.test(c) ? [normUnit(lang, c)] : [] }));
  }
  const out: Seg[] = [];
  const re = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu;
  let at = 0;
  for (const m of text.matchAll(re)) {
    if (m.index > at) out.push({ text: text.slice(at, m.index), units: [] });
    out.push({ text: m[0], units: [normUnit(lang, m[0].replace(/’/g, "'"))] });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), units: [] });
  return out;
}

/**
 * The reading of an inflected or written-out form, from a dictionary entry's head and reading:
 * 食べなかった with 食べる/たべる gives たべなかった. Null when it can't be worked out.
 */
export function surfaceReading(surface: string, head: string, reading: string | null): string | null {
  if (/^[\p{Script=Hiragana}\p{Script=Katakana}ー]+$/u.test(surface)) return toHiragana(surface);
  if (!reading) return null;
  const h = [...head];
  const r = [...toHiragana(reading)];
  // drop the kana ending the written form and the reading share
  while (h.length && r.length && toHiragana(h[h.length - 1]!) === r[r.length - 1]) {
    h.pop();
    r.pop();
  }
  const stem = h.join("");
  if (stem && surface.startsWith(stem)) {
    const rest = surface.slice(stem.length);
    if (!/[^\p{Script=Hiragana}\p{Script=Katakana}ー]/u.test(rest)) return r.join("") + toHiragana(rest);
  }
  return patternReading(surface, toHiragana(reading), r.join(""));
}

const KANA = /[\p{Script=Hiragana}\p{Script=Katakana}ー]/u;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Reading of a surface spelled differently from the entry's head (気にいって for 気に入る/きにいる):
 * the longest start of the surface whose kana match the reading, with each run of kanji standing
 * for one or more kana, then the surface's own kana ending.
 */
function patternReading(surface: string, reading: string, stemReading: string): string | null {
  const chars = [...surface];
  const lastKanji = chars.reduce((at, c, i) => (KANA.test(c) ? at : i), -1);
  for (let k = chars.length; k > lastKanji; k--) {
    const head = chars.slice(0, k);
    // a run of kanji needs kana after it to know where it stops, or it ends the word,
    // or it ends the stem (取り扱|った against とりあつか|う)
    const open = k < chars.length && !KANA.test(head[head.length - 1]!);
    let pattern = "^";
    for (let i = 0; i < head.length; i++) {
      if (KANA.test(head[i]!)) pattern += escape(toHiragana(head[i]!));
      else {
        while (i + 1 < head.length && !KANA.test(head[i + 1]!)) i++;
        pattern += "(.+?)";
      }
    }
    if (k === chars.length || open) pattern += "$";
    const m = new RegExp(pattern, "u").exec(open ? stemReading : reading);
    if (m) return m[0] + toHiragana(chars.slice(k).join(""));
  }
  return null;
}

/** A Japanese word with its reading: one piece, compared kana by kana. */
export function readingSeg(text: string, reading: string): Seg {
  return { text, units: [...toHiragana(reading)].filter((c) => LETTER.test(c)) };
}

/**
 * Pieces for the sentence the learner reads (markup allowed). Japanese furigana gives readings;
 * `plain` splits the rest (the dictionary for Japanese, else segmentPlain).
 */
export async function segmentTarget(lang: string, markup: string, plain: (text: string) => Seg[] | Promise<Seg[]> = (t) => segmentPlain(lang, t)): Promise<Seg[]> {
  const walk = async (segs: Segment[]): Promise<Seg[]> => {
    const out: Seg[] = [];
    for (const s of segs) {
      if (s.kind === "text") out.push(...(await plain(s.text)));
      else if (s.kind === "ruby") out.push(...(lang === "ja" ? [readingSeg(s.base, s.reading)] : await plain(s.base)));
      else if (s.kind === "underline") out.push(...(await walk(s.children)));
    }
    return out;
  };
  return walk(parseMarkup(markup));
}

/** Edit-distance alignment; returns which units on each side were matched. */
export function align(a: string[], b: string[]): { a: boolean[]; b: boolean[] } {
  const n = a.length;
  const m = b.length;
  const d: number[][] = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  const ma = Array<boolean>(n).fill(false);
  const mb = Array<boolean>(m).fill(false);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1] && d[i]![j] === d[i - 1]![j - 1]) {
      ma[--i] = true;
      mb[--j] = true;
    } else if (d[i]![j] === d[i - 1]![j - 1]! + 1) {
      i--;
      j--;
    } else if (d[i]![j] === d[i - 1]![j]! + 1) i--;
    else j--;
  }
  return { a: ma, b: mb };
}

function marks(segs: Seg[], matched: boolean[], missing: Mark): Mark[] {
  let k = 0;
  return segs.map((s) => {
    if (!s.units.length) return "none";
    const got = s.units.map(() => matched[k++]!).filter(Boolean).length;
    return got === s.units.length ? "ok" : got > 0 ? "close" : missing;
  });
}

/** Compares the expected pieces with the heard ones. */
export function score(target: Seg[], heard: Seg[]): Scored {
  const tu = target.flatMap((s) => s.units);
  const hu = heard.flatMap((s) => s.units);
  const al = align(tu, hu);
  const matched = al.a.filter(Boolean).length;
  const total = Math.max(tu.length, hu.length);
  const tm = marks(target, al.a, "miss");
  const hm = marks(heard, al.b, "miss");
  return {
    score: total ? Math.round((100 * matched) / total) : 0,
    target: target.map((s, i) => ({ text: s.text, mark: tm[i]! })),
    heard: heard.map((s, i) => ({ text: s.text, mark: hm[i]! })),
  };
}

/** Splits a text into sentences to practise one by one. */
export function sentences(text: string): string[] {
  return (text.match(/[^。！？!?．.\n]+[。！？!?．.]*/gu) ?? []).map((s) => s.trim()).filter((s) => [...s].filter((c) => LETTER.test(c)).length >= 2);
}

/** Sentences worth saying aloud from question sets: dialogue lines and passage sentences without blanks. */
export function bankSentences(sets: { stimulus: Stimulus | null }[]): string[] {
  const out = new Set<string>();
  for (const { stimulus: st } of sets) {
    if (!st) continue;
    const texts = st.kind === "dialogue" ? st.lines.map((l) => l[1]) : st.kind === "texts" ? st.texts.flatMap((x) => sentences(x.text)) : sentences(st.text);
    for (const t of texts) {
      if (/（　）|___|\[\d+\]|★|〔/.test(t)) continue;
      const n = [...plainText(t)].filter((c) => LETTER.test(c)).length;
      if (n >= 4 && n <= 60) out.add(t.trim());
    }
  }
  return [...out];
}
