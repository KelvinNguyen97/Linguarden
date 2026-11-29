/**
 * Text markup used in question sets (docs/EXAM_FORMATS.md):
 *   {漢字|かんじ}   furigana (ruby) over a word
 *   〔...〕          underlined target (e.g. the word asked about in 漢字読み)
 *   （　）           a blank to fill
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
        : s.kind === "blank" ? "（　）"
        : s.kind === "numbered-blank" ? `[${s.n}]`
        : "★",
      )
      .join("");
  return walk(parseMarkup(src));
}

/** Text with ruby replaced by its reading, e.g. for text-to-speech. */
export function spokenText(src: string): string {
  return src.replace(/\{([^{}|]+)\|([^{}|]+)\}/g, "$2").replace(/[〔〕]/g, "");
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
