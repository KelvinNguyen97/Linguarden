/**
 * Pure look-up logic for the offline dictionary (no I/O, unit-tested): which strings to look up for
 * a selection, Japanese deinflection, English lemmas, and how to rank what the pack returns.
 * The pack schema is described in tools/dict-build/src/pack.ts.
 */

export interface Sense {
  pos: string[];
  gloss: string[];
  note?: string;
  formOf?: string;
}
export interface Entry {
  id: number;
  head: string;
  reading: string | null;
  senses: Sense[];
  rank: number;
}
export interface Hit {
  entry: Entry;
  /** The text in the selection this entry matched. */
  matched: string;
  /** Inflection steps from the matched text back to the dictionary form, e.g. ["negative", "past"]. */
  reasons: string[];
}

/** A string to look up, the text it covers and (Japanese) the word class it must have. */
export interface Candidate {
  term: string;
  matched: string;
  reasons: string[];
  cls?: string;
}

// ---------- Japanese deinflection ----------

type Cls = "v1" | "v5" | "vk" | "vs" | "adj-i" | "masu" | "te" | "stem";
interface Rule {
  from: string;
  to: string;
  in: Cls[];
  out: Cls;
  reason: string;
}

const GODAN: [string, string, string, string, string, string, string][] = [
  // u, a, i, e, o, te, ta
  ["う", "わ", "い", "え", "お", "って", "った"],
  ["く", "か", "き", "け", "こ", "いて", "いた"],
  ["ぐ", "が", "ぎ", "げ", "ご", "いで", "いだ"],
  ["す", "さ", "し", "せ", "そ", "して", "した"],
  ["つ", "た", "ち", "て", "と", "って", "った"],
  ["ぬ", "な", "に", "ね", "の", "んで", "んだ"],
  ["ぶ", "ば", "び", "べ", "ぼ", "んで", "んだ"],
  ["む", "ま", "み", "め", "も", "んで", "んだ"],
  ["る", "ら", "り", "れ", "ろ", "って", "った"],
];

function buildRules(): Rule[] {
  const r: Rule[] = [];
  const add = (from: string, to: string, inn: Cls[], out: Cls, reason: string) => r.push({ from, to, in: inn, out, reason });
  // stem + ending, for the three regular kinds of stem
  const stemEndings = (stem: string, base: string, out: Cls, kind: "i" | "a" | "e" | "o" | "plain") => {
    if (kind === "i" || kind === "plain") {
      add(stem + "ます", base, ["masu"], out, "polite");
      add(stem + "たい", base, ["adj-i"], out, "want to");
      add(stem + "ながら", base, [], out, "while");
      add(stem + "そう", base, [], out, "looks like");
      add(stem + "なさい", base, [], out, "polite command");
      add(stem + "すぎる", base, ["v1"], out, "too much");
      add(stem + "方", base, [], out, "way of");
      add(stem + "かた", base, [], out, "way of");
      add(stem, base, ["stem"], out, "stem");
    }
  };
  for (const [u, a, i, e, o, te, ta] of GODAN) {
    stemEndings(i, u, "v5", "i");
    add(a + "ない", u, ["adj-i"], "v5", "negative");
    add(a + "ず", u, [], "v5", "negative");
    add(a + "れる", u, ["v1"], "v5", "passive");
    add(a + "せる", u, ["v1"], "v5", "causative");
    add(a + "せられる", u, ["v1"], "v5", "causative passive");
    add(e + "る", u, ["v1"], "v5", "potential");
    add(e + "ば", u, [], "v5", "conditional");
    add(e, u, [], "v5", "imperative");
    add(o + "う", u, [], "v5", "volitional");
    add(te, u, ["te"], "v5", "te-form");
    add(ta, u, [], "v5", "past");
    add(ta + "ら", u, [], "v5", "if/when");
    add(ta + "り", u, [], "v5", "-tari");
  }
  // 行く is irregular in the te/ta forms
  for (const [k, base] of [["行", "行く"], ["い", "いく"]] as const) {
    add(k + "って", base, ["te"], "v5", "te-form");
    add(k + "った", base, [], "v5", "past");
    add(k + "ったら", base, [], "v5", "if/when");
  }
  // ichidan: stem = drop る
  stemEndings("", "る", "v1", "plain");
  for (const [end, reason, inn] of [
    ["ない", "negative", ["adj-i"]], ["ず", "negative", []], ["られる", "passive / potential", ["v1"]], ["れる", "potential (colloquial)", ["v1"]], ["させる", "causative", ["v1"]],
    ["させられる", "causative passive", ["v1"]], ["よう", "volitional", []], ["ろ", "imperative", []], ["よ", "imperative", []], ["れば", "conditional", []], ["て", "te-form", ["te"]], ["た", "past", []],
    ["たら", "if/when", []], ["たり", "-tari", []],
  ] as [string, string, Cls[]][])
    add(end, "る", inn, "v1", reason);
  // する and くる (kana and kanji)
  for (const [s, base] of [["", "する"]] as const) {
    for (const [from, reason, inn] of [
      ["した", "past", []], ["して", "te-form", ["te"]], ["しない", "negative", ["adj-i"]], ["します", "polite", ["masu"]], ["しよう", "volitional", []], ["される", "passive", ["v1"]],
      ["させる", "causative", ["v1"]], ["しろ", "imperative", []], ["すれば", "conditional", []], ["したい", "want to", ["adj-i"]], ["したら", "if/when", []], ["できる", "potential", ["v1"]], ["し", "stem", ["stem"]],
    ] as [string, string, Cls[]][])
      add(s + from, base, inn, "vs", reason);
  }
  for (const k of ["来", ""]) {
    const ki = k || "き", ko = k || "こ";
    const base = k ? "来る" : "くる";
    for (const [from, reason, inn] of [
      [ki + "た", "past", []], [ki + "て", "te-form", ["te"]], [ko + "ない", "negative", ["adj-i"]], [ki + "ます", "polite", ["masu"]], [ko + "よう", "volitional", []], [ko + "られる", "passive / potential", ["v1"]],
      [ko + "い", "imperative", []], [k ? "来れば" : "くれば", "conditional", []], [ki + "たい", "want to", ["adj-i"]], [ki + "たら", "if/when", []],
    ] as [string, string, Cls[]][])
      add(from, base, inn, "vk", reason);
  }
  // polite forms back to ます
  for (const [from, reason] of [["ました", "past"], ["ません", "negative"], ["ませんでした", "negative past"], ["ましょう", "let's"], ["まして", "te-form"], ["ませ", "imperative"]] as const)
    add(from, "ます", [], "masu", reason);
  // い-adjectives (also ない/たい forms, which behave like them)
  for (const [from, reason, inn] of [
    ["かった", "past", []], ["くない", "negative", ["adj-i"]], ["くて", "te-form", ["te"]], ["ければ", "conditional", []], ["く", "adverb", []], ["さ", "noun (-ness)", []], ["そう", "looks like", []],
    ["すぎる", "too much", ["v1"]], ["かったら", "if/when", []], ["くなる", "becomes", ["v5"]], ["くありません", "negative (polite)", []],
  ] as [string, string, Cls[]][])
    add(from, "い", inn, "adj-i", reason);
  // て-form compounds back to the te-form
  for (const [from, to, reason, inn] of [
    ["ている", "て", "progressive", ["v1"]], ["ていた", "て", "was doing", []], ["ていない", "て", "not doing", ["adj-i"]], ["てる", "て", "progressive", ["v1"]], ["てた", "て", "was doing", []],
    ["でいる", "で", "progressive", ["v1"]], ["でる", "で", "progressive", ["v1"]], ["てしまう", "て", "completely / regret", ["v5"]], ["でしまう", "で", "completely / regret", ["v5"]],
    ["ちゃう", "て", "completely / regret", ["v5"]], ["じゃう", "で", "completely / regret", ["v5"]], ["ちゃった", "て", "completely (past)", []], ["じゃった", "で", "completely (past)", []],
    ["てください", "て", "please", []], ["でください", "で", "please", []], ["ておく", "て", "in advance", ["v5"]], ["でおく", "で", "in advance", ["v5"]], ["とく", "て", "in advance", ["v5"]],
    ["てある", "て", "has been done", ["v5"]], ["てみる", "て", "try", ["v1"]], ["でみる", "で", "try", ["v1"]], ["てくる", "て", "come to", ["vk"]], ["ていく", "て", "go on", ["v5"]],
    ["てもいい", "て", "may", []], ["でもいい", "で", "may", []], ["ても", "て", "even if", []], ["でも", "で", "even if", []], ["てから", "て", "after", []], ["でから", "で", "after", []],
  ] as [string, string, string, Cls[]][])
    add(from, to, inn, "te", reason);
  return r;
}

const RULES = buildRules();
const FINAL: Cls[] = ["v1", "v5", "vk", "vs", "adj-i"];

/** Every way `word` could be an inflection of a dictionary form (plus the word itself). */
export function deinflectJa(word: string): { base: string; reasons: string[]; cls?: Cls }[] {
  const out: { base: string; reasons: string[]; cls?: Cls }[] = [{ base: word, reasons: [] }];
  const seen = new Set<string>();
  for (let i = 0; i < out.length && i < 400; i++) {
    const cur = out[i]!;
    if (cur.reasons.length >= 5) continue;
    for (const rule of RULES) {
      if (cur.cls && !rule.in.includes(cur.cls)) continue;
      if (!cur.base.endsWith(rule.from) || cur.base.length - rule.from.length + rule.to.length < 1) continue;
      const base = cur.base.slice(0, cur.base.length - rule.from.length) + rule.to;
      if (base === rule.to && rule.to.length <= 1 && !["する", "くる", "来る"].includes(base)) continue;
      const key = base + "|" + rule.out;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ base, reasons: [rule.reason, ...cur.reasons], cls: rule.out });
    }
  }
  return out.filter((c) => !c.cls || FINAL.includes(c.cls));
}

/** カタカナ → ひらがな (so a word written in katakana still finds kana entries). */
export function toHiragana(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

/** Word classes a Japanese entry belongs to, stored as "@v1,v5" at the start of its first note. */
export function entryClasses(e: Entry): string[] {
  const m = /^@([\w,-]+)/.exec(e.senses[0]?.note ?? "");
  return m ? m[1]!.split(",") : [];
}

// ---------- English lemmas ----------

export function lemmasEn(word: string): { base: string; reasons: string[] }[] {
  const w = word.toLowerCase().replace(/[’']s$/, "");
  const out = [{ base: w, reasons: [] as string[] }];
  const add = (base: string, reason: string) => base.length > 1 && !out.some((o) => o.base === base) && out.push({ base, reasons: [reason] });
  const dbl = (stem: string) => (/([bdgklmnprtz])\1$/.test(stem) ? stem.slice(0, -1) : null);
  if (w.endsWith("ies")) add(w.slice(0, -3) + "y", "plural / 3rd person");
  if (w.endsWith("es")) add(w.slice(0, -2), "plural / 3rd person");
  if (w.endsWith("s") && !w.endsWith("ss")) add(w.slice(0, -1), "plural / 3rd person");
  for (const [suf, reason] of [["ing", "-ing form"], ["ed", "past"], ["er", "comparative"], ["est", "superlative"]] as const) {
    if (!w.endsWith(suf)) continue;
    const stem = w.slice(0, -suf.length);
    add(stem, reason);
    add(stem + "e", reason);
    const d = dbl(stem);
    if (d) add(d, reason);
    if (stem.endsWith("i")) add(stem.slice(0, -1) + "y", reason);
  }
  if (w.endsWith("ly")) {
    add(w.slice(0, -2), "adverb");
    if (w.endsWith("ily")) add(w.slice(0, -3) + "y", "adverb");
  }
  return out;
}

// ---------- candidates for a selection ----------

/** Languages written without spaces between words: look up the longest prefix that is a word. */
const UNSPACED = new Set(["ja", "zh", "th", "ko"]);
const EDGE_PUNCT = /^[\s"'“”‘’„«»()[\]{}¡¿!?.,;:、。，．！？「」『』（）【】・…~-]+|[\s"'“”‘’„«»()[\]{}¡¿!?.,;:、。，．！？「」『』（）【】・…~-]+$/gu;

export function cleanSelection(text: string): string {
  return text.normalize("NFC").replace(EDGE_PUNCT, "").replace(/\s+/g, " ").slice(0, 80);
}

export function candidates(lang: string, text: string): Candidate[] {
  const s = cleanSelection(text);
  if (!s) return [];
  const out: Candidate[] = [];
  const push = (c: Candidate) => out.push({ ...c, term: c.term.toLowerCase() });
  if (UNSPACED.has(lang)) {
    // Korean has spaces, but particles and endings stick to the word: work on the first word.
    const base = lang === "ko" ? s.split(" ")[0]! : s.replace(/\s/g, "");
    const chars = [...base];
    for (let n = Math.min(chars.length, lang === "ja" ? 12 : 10); n >= 1; n--) {
      const part = chars.slice(0, n).join("");
      if (lang === "ja") {
        const hira = toHiragana(part);
        for (const d of deinflectJa(part)) push({ term: d.base, matched: part, reasons: d.reasons, cls: d.cls });
        if (hira !== part) for (const d of deinflectJa(hira)) push({ term: d.base, matched: part, reasons: d.reasons, cls: d.cls });
      } else push({ term: part, matched: part, reasons: [] });
    }
    return out;
  }
  // spaced languages: the longest phrase of up to four words first, then the first word alone
  const words = s.split(" ");
  for (let n = Math.min(words.length, 4); n >= 1; n--) {
    const phrase = words.slice(0, n).join(" ").replace(EDGE_PUNCT, "");
    if (!phrase) continue;
    if (lang === "en") for (const l of lemmasEn(phrase)) push({ term: l.base, matched: phrase, reasons: l.reasons });
    else push({ term: phrase, matched: phrase, reasons: [] });
  }
  return out;
}

/**
 * Picks and orders entries for the candidates. `rows` holds every entry found for any candidate term
 * (with the term it was found under). Longer matches win; within one match, common words first.
 */
export function rankHits(lang: string, cands: Candidate[], rows: { term: string; entry: Entry }[], max = 8): Hit[] {
  const hits: (Hit & { order: number })[] = [];
  const seen = new Set<number>();
  cands.forEach((c, order) => {
    for (const r of rows) {
      const suruStem = c.cls === "vs" && c.term.endsWith("する") && r.term === c.term.slice(0, -2);
      if ((r.term !== c.term && !suruStem) || seen.has(r.entry.id)) continue;
      if (lang === "ja" && c.cls) {
        const classes = entryClasses(r.entry);
        // する verbs: 勉強する finds 勉強 (a する noun) too
        if (!classes.includes(c.cls) && !(c.cls === "vs" && r.entry.senses.some((s) => s.pos.includes("する noun")))) continue;
      }
      seen.add(r.entry.id);
      hits.push({ entry: r.entry, matched: c.matched, reasons: c.reasons, order });
    }
  });
  const len = (h: Hit) => [...h.matched].length;
  hits.sort((a, b) => len(b) - len(a) || a.reasons.length - b.reasons.length || a.entry.rank - b.entry.rank || a.order - b.order);
  return hits.slice(0, max).map(({ order: _o, ...h }) => h);
}

/** Extra terms to try for する verbs: 勉強する → 勉強. */
export function extraTerms(cands: Candidate[]): string[] {
  return cands.filter((c) => c.cls === "vs" && c.term.endsWith("する") && c.term.length > 2).map((c) => c.term.slice(0, -2));
}

/** Japanese notes carry the verb class marker for look-ups; hide it when showing the note. */
export function displayNote(note: string | undefined): string | undefined {
  const n = note?.replace(/^@[\w,-]+;?\s*/, "");
  return n || undefined;
}

/** Characters worth a character card: kanji/hanzi. */
export function isHan(c: string): boolean {
  return /\p{Script=Han}/u.test(c);
}
