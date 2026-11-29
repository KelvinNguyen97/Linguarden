/**
 * Text markup used in question sets (docs/EXAM_FORMATS.md):
 *   {漢字|かんじ}   furigana (ruby) over a word
 *   〔...〕          underlined target (e.g. the word asked about in 漢字読み)
 *   （　） or ___    a blank to fill (3+ ASCII underscores for non-Japanese text)
 *   [1] [2] ...      numbered blanks in a passage (文章の文法)
 *   ★               the star slot in 文の組み立て
 */

export type Segment =
  | { kind: "text"; text: string }
  | { kind: "ruby"; base: string; reading: string }
  | { kind: "underline"; children: Segment[] }
  | { kind: "blank" }
  | { kind: "numbered-blank"; n: number }
  | { kind: "star" };

const RUBY = /\{([^{}|]+)\|([^{}|]+)\}/y;

/** Parses markup into segments for rendering. Unknown characters stay plain text. */
export function parseMarkup(src: string): Segment[] {
  const out: Segment[] = [];
  let buf = "";
  const flush = () => {
    if (buf) out.push({ kind: "text", text: buf });
    buf = "";
  };
  for (let i = 0; i < src.length; ) {
    const ch = src[i]!;
    if (ch === "{") {
      RUBY.lastIndex = i;
      const m = RUBY.exec(src);
      if (m) {
        flush();
        out.push({ kind: "ruby", base: m[1]!, reading: m[2]! });
        i = RUBY.lastIndex;
        continue;
      }
    }
    if (ch === "〔") {
      const end = src.indexOf("〕", i + 1);
      if (end > i) {
        flush();
        out.push({ kind: "underline", children: parseMarkup(src.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (src.startsWith("（　）", i)) {
      flush();
      out.push({ kind: "blank" });
      i += 3;
      continue;
    }
    if (ch === "_" && src.startsWith("___", i)) {
      flush();
      out.push({ kind: "blank" });
      while (src[i] === "_") i++;
      continue;
    }
    if (ch === "[") {
      const m = /^\[(\d{1,2})\]/.exec(src.slice(i));
      if (m) {
        flush();
        out.push({ kind: "numbered-blank", n: Number(m[1]) });
        i += m[0].length;
        continue;
      }
    }
    if (ch === "★") {
      flush();
      out.push({ kind: "star" });
      i += 1;
      continue;
    }
    buf += ch;
    i += 1;
  }
  flush();
  return out;
}

/** Plain text as a reader sees it (ruby bases only, no markup). */
export function plainText(src: string): string {
  const walk = (segs: Segment[]): string =>
    segs
      .map((s) =>
        s.kind === "text" ? s.text
        : s.kind === "ruby" ? s.base
        : s.kind === "underline" ? walk(s.children)
        : s.kind === "blank" ? "___"
        : s.kind === "numbered-blank" ? `[${s.n}]`
        : "★",
      )
      .join("");
  return walk(parseMarkup(src));
}

/**
 * Text for text-to-speech. Japanese furigana replaces the kanji (it gives the right reading);
 * other reading aids such as pinyin are dropped and the base text is read.
 */
export function spokenText(src: string, useReading = true): string {
  return src.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, useReading ? "$2" : "$1").replace(/[〔〕]/g, "");
}

/** Text outside ruby markup: kanji here must be within the level or have furigana. */
export function textWithoutRuby(src: string): string {
  return src.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, "");
}

/** Contents of the first 〔underlined〕 target, as plain text. */
export function underlinedTarget(src: string): string | undefined {
  const m = /〔([^〕]+)〕/.exec(src);
  return m ? plainText(m[1]!) : undefined;
}

const KANJI = /[㐀-䶿一-鿿豈-﫿々]/gu;
export function kanjiIn(src: string): string[] {
  return [...new Set(src.match(KANJI) ?? [])];
}

const HIRAGANA = /[ぁ-ゟ]/u;
const KATAKANA = /[゠-ヿ]/u;
const LETTER = /\p{L}/u;

/** Share of letters that are kana or kanji. Used as a simple "is this Japanese?" check. */
export function japaneseRatio(src: string): number {
  let letters = 0;
  let ja = 0;
  for (const ch of plainText(src)) {
    if (!LETTER.test(ch)) continue;
    letters++;
    if (HIRAGANA.test(ch) || KATAKANA.test(ch) || /[㐀-鿿々]/u.test(ch)) ja++;
  }
  return letters === 0 ? 0 : ja / letters;
}

export function isKanaOnly(s: string): boolean {
  return /^[ぁ-ゟ゠-ヿー\s・。、]+$/u.test(s);
}

const SCRIPTS: Record<string, RegExp> = {
  ja: /[\u3041-\u30ff\u3400-\u9fff々ー]/u,
  zh: /[\u3400-\u9fff]/u,
  ko: /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/u,
  latin: /[A-Za-z\u00c0-\u024f]/u,
  cyrillic: /[\u0400-\u04ff]/u,
  arabic: /[\u0600-\u06ff]/u,
  devanagari: /[\u0900-\u097f]/u,
};
const SCRIPT_OF: Record<string, string> = { ja: "ja", zh: "zh", ko: "ko", ru: "cyrillic", uk: "cyrillic", ar: "arabic", hi: "devanagari" };

/** Share of letters written in the expected script for a language (Latin for most European languages). */
export function languageRatio(src: string, lang: string): number {
  const re = SCRIPTS[SCRIPT_OF[lang.split("-")[0]!] ?? "latin"]!;
  let letters = 0;
  let hits = 0;
  for (const ch of plainText(src)) {
    if (!LETTER.test(ch)) continue;
    letters++;
    if (re.test(ch)) hits++;
  }
  return letters === 0 ? 0 : hits / letters;
}
