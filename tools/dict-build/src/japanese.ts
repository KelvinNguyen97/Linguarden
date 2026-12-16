/**
 * Japanese: JMdict (words), KANJIDIC2 (kanji) via jmdict-simplified JSON, and KanjiVG (stroke order).
 * JMdict and KANJIDIC2 © EDRDG, CC BY-SA 4.0. KanjiVG © Ulrich Apel, CC BY-SA 3.0.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { PackWriter, Sense } from "./pack.ts";

interface JmText { text: string; common: boolean; tags: string[]; appliesToKanji?: string[] }
interface JmSense {
  partOfSpeech: string[];
  appliesToKanji: string[];
  appliesToKana: string[];
  misc: string[];
  field: string[];
  info: string[];
  gloss: { lang: string; text: string }[];
}
interface JmWord { id: string; kanji: JmText[]; kana: JmText[]; sense: JmSense[] }
export interface JmDict { tags: Record<string, string>; words: JmWord[] }

/** Short, readable part-of-speech labels for the most common JMdict tags. */
const POS: Record<string, string> = {
  n: "noun", pn: "pronoun", "adj-i": "い-adjective", "adj-na": "な-adjective", "adj-no": "の-adjective", "adj-pn": "pre-noun", "adj-t": "たる-adjective",
  adv: "adverb", "adv-to": "adverb (と)", aux: "auxiliary", "aux-v": "auxiliary verb", "aux-adj": "auxiliary adjective", conj: "conjunction", cop: "copula",
  ctr: "counter", exp: "expression", int: "interjection", pref: "prefix", suf: "suffix", prt: "particle", num: "numeric",
  v1: "ichidan verb", "v1-s": "ichidan verb", v5u: "godan verb", v5k: "godan verb", "v5k-s": "godan verb", v5g: "godan verb", v5s: "godan verb", v5t: "godan verb",
  v5n: "godan verb", v5b: "godan verb", v5m: "godan verb", v5r: "godan verb", "v5r-i": "godan verb", "v5u-s": "godan verb", v5aru: "godan verb",
  vk: "くる verb", vs: "する noun", "vs-i": "する verb", "vs-s": "する verb", vz: "ずる verb", vt: "transitive", vi: "intransitive",
};

/** Conjugation class used by the app's deinflector, from JMdict POS tags. */
export function verbClass(pos: string[]): string | null {
  for (const p of pos) {
    if (p === "v1" || p === "v1-s") return "v1";
    if (p.startsWith("v5")) return "v5";
    if (p === "vk") return "vk";
    if (p === "vs-i" || p === "vs-s") return "vs";
    if (p === "adj-i" || p === "adj-ix") return "adj-i";
  }
  return null;
}

export function importJmdict(w: PackWriter, dict: JmDict): void {
  for (const word of dict.words) {
    const common = word.kanji.some((k) => k.common) || word.kana.some((k) => k.common);
    const head = word.kanji[0]?.text ?? word.kana[0]!.text;
    const reading = word.kanji.length ? word.kana[0]!.text : null;
    let lastPos: string[] = [];
    const senses: Sense[] = [];
    const classes = new Set<string>();
    for (const s of word.sense) {
      const pos = s.partOfSpeech.length ? s.partOfSpeech : lastPos;
      lastPos = pos;
      const vc = verbClass(pos);
      if (vc) classes.add(vc);
      const gloss = s.gloss.filter((g) => g.lang === "eng").map((g) => g.text);
      if (!gloss.length) continue;
      const notes = [...s.misc.map((m) => dict.tags[m] ?? m), ...s.field.map((f) => dict.tags[f] ?? f), ...s.info];
      senses.push({ pos: [...new Set(pos.map((p) => POS[p] ?? dict.tags[p] ?? p))], gloss, ...(notes.length ? { note: notes.join("; ") } : {}) });
    }
    if (!senses.length) continue;
    // The verb class rides along on the first sense so the app can check a deinflection fits.
    if (classes.size) senses[0]!.note = [`@${[...classes].join(",")}`, senses[0]!.note].filter(Boolean).join("; ");
    const terms = [...word.kanji.map((k) => k.text), ...word.kana.map((k) => k.text)];
    w.entry(head, reading, senses, common ? 1 : word.kanji.length && !word.kanji.some((k) => !k.tags.includes("rK")) ? 3 : 2, terms);
  }
}

interface KdChar {
  literal: string;
  radicals: { type: string; value: number }[];
  misc: { grade: number | null; strokeCounts: number[]; frequency: number | null; jlptLevel: number | null };
  readingMeaning: { groups: { readings: { type: string; value: string }[]; meanings: { lang: string; value: string }[] }[]; nanori: string[] } | null;
}
export interface Kanjidic { characters: KdChar[] }

export function importKanjidic(w: PackWriter, kd: Kanjidic): void {
  for (const c of kd.characters) {
    const groups = c.readingMeaning?.groups ?? [];
    const on: string[] = [];
    const kun: string[] = [];
    const meanings: string[] = [];
    for (const g of groups) {
      for (const r of g.readings) if (r.type === "ja_on") on.push(r.value);
      else if (r.type === "ja_kun") kun.push(r.value);
      for (const m of g.meanings) if (m.lang === "en") meanings.push(m.value);
    }
    const rad = c.radicals.find((r) => r.type === "classical")?.value;
    w.char(
      c.literal,
      {
        meanings,
        readings: { on, kun, ...(c.readingMeaning?.nanori.length ? { nanori: c.readingMeaning.nanori } : {}) },
        ...(c.misc.strokeCounts[0] ? { strokes: c.misc.strokeCounts[0] } : {}),
        ...(c.misc.grade ? { grade: c.misc.grade } : {}),
        // KANJIDIC2 keeps the old four-level JLPT; map 4→N5, 3→N4, 2→N3/N2, 1→N1.
        ...(c.misc.jlptLevel ? { jlpt: c.misc.jlptLevel === 4 ? 5 : c.misc.jlptLevel === 3 ? 4 : c.misc.jlptLevel === 2 ? 3 : 1 } : {}),
        ...(c.misc.frequency ? { freq: c.misc.frequency } : {}),
        ...(rad ? { radical: String.fromCodePoint(0x2f00 + rad - 1) } : {}),
      },
      null,
    );
  }
}

/** Stroke paths from one KanjiVG SVG, in order. */
export function kanjivgPaths(svg: string): string[] {
  const out: { n: number; d: string }[] = [];
  for (const m of svg.matchAll(/<path\s[^>]*id="kvg:[0-9a-f]+-s(\d+)"[^>]*\sd="([^"]+)"/g)) out.push({ n: Number(m[1]), d: m[2]! });
  // id may come after d in some files
  for (const m of svg.matchAll(/<path\s[^>]*\sd="([^"]+)"[^>]*id="kvg:[0-9a-f]+-s(\d+)"/g)) if (!out.some((o) => o.n === Number(m[2]))) out.push({ n: Number(m[2]), d: m[1]! });
  return out.sort((a, b) => a.n - b.n).map((o) => o.d);
}

/** Reads KanjiVG's kanji/ folder (one 0xxxx.svg per character; variant files are skipped). */
export function importKanjivg(w: PackWriter, dir: string): number {
  let n = 0;
  for (const f of readdirSync(dir)) {
    const m = /^([0-9a-f]{5})\.svg$/.exec(f);
    if (!m) continue;
    const paths = kanjivgPaths(readFileSync(join(dir, f), "utf8"));
    if (!paths.length) continue;
    const c = String.fromCodePoint(parseInt(m[1]!, 16));
    if (!/\p{Script=Han}/u.test(c)) continue;
    w.char(c, null, { box: "0 0 109 109", paths });
    n++;
  }
  return n;
}
