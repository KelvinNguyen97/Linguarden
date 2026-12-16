/**
 * Chinese: CC-CEDICT (words, CC BY-SA 4.0, MDBG) and Make Me a Hanzi (characters and stroke order;
 * dictionary data LGPL, stroke graphics derived from Arphic fonts under the Arphic Public License).
 */
import type { PackWriter, Sense } from "./pack.ts";

const TONE_MARKS: Record<string, string[]> = {
  a: ["ā", "á", "ǎ", "à"], e: ["ē", "é", "ě", "è"], i: ["ī", "í", "ǐ", "ì"], o: ["ō", "ó", "ǒ", "ò"], u: ["ū", "ú", "ǔ", "ù"], ü: ["ǖ", "ǘ", "ǚ", "ǜ"],
};

/** "ni3 hao3" → "nǐ hǎo" (tone 5 / neutral stays bare). */
export function pinyinMarks(numbered: string): string {
  return numbered
    .split(" ")
    .map((syl) => {
      const m = /^([A-Za-zü:]+)([1-5])$/.exec(syl.replace(/u:/g, "ü").replace(/U:/g, "Ü"));
      if (!m) return syl.replace(/u:/g, "ü");
      let s = m[1]!;
      const tone = Number(m[2]);
      if (tone === 5) return s;
      const lower = s.toLowerCase();
      // a/e take the mark; in "ou" the o does; otherwise the last vowel.
      let idx = lower.search(/[ae]/);
      if (idx < 0) idx = lower.indexOf("ou");
      if (idx < 0) {
        for (let i = lower.length - 1; i >= 0; i--) if ("iouü".includes(lower[i]!)) { idx = i; break; }
      }
      if (idx < 0) return s;
      const v = lower[idx]!;
      const marked = TONE_MARKS[v]![tone - 1]!;
      s = s.slice(0, idx) + (s[idx] === v ? marked : marked.toUpperCase()) + s.slice(idx + 1);
      return s;
    })
    .join(" ");
}

/** One CC-CEDICT line: "傳統 传统 [chuan2 tong3] /tradition/traditional/" */
export function parseCedictLine(line: string): { trad: string; simp: string; pinyin: string; glosses: string[] } | null {
  const m = /^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/.exec(line);
  if (!m) return null;
  return { trad: m[1]!, simp: m[2]!, pinyin: m[3]!, glosses: m[4]!.split("/").filter(Boolean) };
}

export function importCedict(w: PackWriter, lines: Iterable<string>): void {
  for (const line of lines) {
    if (line.startsWith("#")) continue;
    const e = parseCedictLine(line);
    if (!e) continue;
    const formOf = e.glosses.map((g) => /^(?:variant|old variant|erhua variant|abbr\.) of ([^\s|[,]+)/.exec(g)?.[1]).find(Boolean);
    const surname = e.glosses.every((g) => g.startsWith("surname "));
    const senses: Sense[] = [{ pos: [], gloss: e.glosses, ...(formOf ? { formOf: formOf.split("|").pop() } : {}) }];
    const rank = surname || formOf || /^[A-Z]/.test(e.pinyin) ? 3 : 2;
    w.entry(e.simp, pinyinMarks(e.pinyin), senses, rank, [e.simp, e.trad]);
  }
}

interface HanziDict { character: string; definition?: string; pinyin: string[]; decomposition?: string; radical?: string; etymology?: { type: string; hint?: string } }
interface HanziGraphics { character: string; strokes: string[] }

export function importMakeMeAHanzi(w: PackWriter, dictLines: Iterable<string>, graphicsLines: Iterable<string>): void {
  for (const line of dictLines) {
    if (!line.trim()) continue;
    const d = JSON.parse(line) as HanziDict;
    w.char(
      d.character,
      {
        meanings: d.definition ? d.definition.split(/;\s*/) : [],
        readings: { pinyin: d.pinyin },
        ...(d.radical ? { radical: d.radical } : {}),
        ...(d.decomposition && d.decomposition !== "？" ? { parts: d.decomposition } : {}),
        ...(d.etymology?.hint ? { hint: `${d.etymology.type}: ${d.etymology.hint}` } : {}),
      },
      null,
    );
  }
  for (const line of graphicsLines) {
    if (!line.trim()) continue;
    const g = JSON.parse(line) as HanziGraphics;
    // Make Me a Hanzi uses a 1024 box with y pointing up.
    w.char(g.character, null, { box: "0 0 1024 1024", paths: g.strokes, transform: "scale(1,-1) translate(0,-900)" });
  }
}
