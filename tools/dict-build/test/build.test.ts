import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { PackWriter } from "../src/pack.ts";
import { importJmdict, importKanjidic, importKanjivg, kanjivgPaths, type JmDict } from "../src/japanese.ts";
import { importCedict, parseCedictLine, pinyinMarks } from "../src/chinese.ts";
import { parseDataLine } from "../src/wordnet.ts";
import { importKaikkiEntry } from "../src/kaikki.ts";

const fixture = (f: string) => join(import.meta.dirname, "fixtures", f);

function tmpPack() {
  const dir = mkdtempSync(join(tmpdir(), "dict-"));
  const path = join(dir, "t.sqlite");
  return { path, w: new PackWriter(path) };
}
function lookup(path: string, t: string) {
  const db = new DatabaseSync(path);
  const rows = db.prepare("SELECT e.head, e.reading, e.senses, e.rank FROM term t JOIN entry e ON e.id = t.id WHERE t.t = ? ORDER BY e.rank").all(t) as { head: string; reading: string | null; senses: string; rank: number }[];
  db.close();
  return rows.map((r) => ({ ...r, senses: JSON.parse(r.senses) }));
}

const sense = (pos: string[], gloss: string[], extra: Partial<Record<string, string[]>> = {}) => ({
  partOfSpeech: pos, appliesToKanji: ["*"], appliesToKana: ["*"], misc: [], field: [], info: [], gloss: gloss.map((text) => ({ lang: "eng", text })), ...extra,
});

const jm: JmDict = {
  tags: { v5k: "Godan verb with 'ku' ending", vi: "intransitive verb", uk: "word usually written using kana alone" },
  words: [
    { id: "1", kanji: [{ text: "行く", common: true, tags: [] }], kana: [{ text: "いく", common: true, tags: [] }], sense: [sense(["v5k-s", "vi"], ["to go", "to move"]), sense([], ["to proceed"])] },
    { id: "2", kanji: [], kana: [{ text: "ありがとう", common: true, tags: [] }], sense: [sense(["int"], ["thank you"], { misc: ["uk"] })] },
  ],
};

describe("Japanese", () => {
  it("imports JMdict words with every spelling as a look-up term", () => {
    const { path, w } = tmpPack();
    importJmdict(w, jm);
    w.finish({ lang: "ja" });
    const [go] = lookup(path, "いく");
    expect(go!.head).toBe("行く");
    expect(go!.reading).toBe("いく");
    expect(go!.rank).toBe(1);
    expect(go!.senses[0].note).toContain("@v5");
    expect(go!.senses[0].pos).toContain("godan verb");
    expect(go!.senses[1].pos).toEqual(go!.senses[0].pos); // sense 2 inherits the POS
    expect(lookup(path, "行く")).toHaveLength(1);
    expect(lookup(path, "ありがとう")[0]!.senses[0].note).toBe("word usually written using kana alone");
  });

  it("reads KanjiVG stroke paths in order and merges them with KANJIDIC2", () => {
    const paths = kanjivgPaths(readFileSync(fixture("098df.svg"), "utf8"));
    expect(paths).toHaveLength(9);
    expect(paths[0]).toMatch(/^M/);
    const { path, w } = tmpPack();
    importKanjidic(w, {
      characters: [
        {
          literal: "食",
          radicals: [{ type: "classical", value: 184 }],
          misc: { grade: 2, strokeCounts: [9], frequency: 328, jlptLevel: 4 },
          readingMeaning: { groups: [{ readings: [{ type: "ja_on", value: "ショク" }, { type: "ja_kun", value: "た.べる" }], meanings: [{ lang: "en", value: "eat" }] }], nanori: [] },
        },
      ],
    });
    const dir = mkdtempSync(join(tmpdir(), "kvg-"));
    mkdirSync(join(dir, "kanji"));
    copyFileSync(fixture("098df.svg"), join(dir, "kanji", "098df.svg"));
    expect(importKanjivg(w, join(dir, "kanji"))).toBe(1);
    w.finish({ lang: "ja" });
    const db = new DatabaseSync(path);
    const row = db.prepare("SELECT info, strokes FROM chr WHERE c = '食'").get() as { info: string; strokes: string };
    const info = JSON.parse(row.info);
    expect(info.readings.kun).toEqual(["た.べる"]);
    expect(info.jlpt).toBe(5);
    expect(info.radical).toBe("⾷");
    expect(JSON.parse(row.strokes).paths).toHaveLength(9);
  });
});

describe("Chinese", () => {
  it("turns numbered pinyin into tone marks", () => {
    expect(pinyinMarks("ni3 hao3")).toBe("nǐ hǎo");
    expect(pinyinMarks("lu:4 se4")).toBe("lǜ sè");
    expect(pinyinMarks("dou1 zhe5")).toBe("dōu zhe");
    expect(pinyinMarks("gui4")).toBe("guì");
    expect(pinyinMarks("Bei3 jing1")).toBe("Běi jīng");
  });
  it("parses CC-CEDICT lines and finds both scripts", () => {
    expect(parseCedictLine("傳統 传统 [chuan2 tong3] /tradition/traditional/")).toEqual({ trad: "傳統", simp: "传统", pinyin: "chuan2 tong3", glosses: ["tradition", "traditional"] });
    const { path, w } = tmpPack();
    importCedict(w, ["# comment", "傳統 传统 [chuan2 tong3] /tradition/traditional/", "着 着 [zhe5] /aspect particle/"]);
    w.finish({ lang: "zh" });
    expect(lookup(path, "傳統")[0]!.reading).toBe("chuán tǒng");
    expect(lookup(path, "传统")[0]!.head).toBe("传统");
  });
});

describe("WordNet", () => {
  it("splits definitions from examples", () => {
    const s = parseDataLine('01926311 38 v 02 run 0 go 0 001 @ 01835496 v 0000 | move fast by using one\'s feet; "Don\'t run--you\'ll be out of breath"; "The children ran to the store"  ');
    expect(s).toEqual({ words: ["run", "go"], gloss: ["move fast by using one's feet"], examples: ["Don't run--you'll be out of breath", "The children ran to the store"] });
  });
});

describe("Wiktionary (kaikki)", () => {
  it("adds inflected forms as look-up terms and keeps form-of links", () => {
    const { path, w } = tmpPack();
    importKaikkiEntry(w, {
      word: "hablar", pos: "verb", senses: [{ glosses: ["to speak"], examples: [{ text: "Hablo español.", english: "I speak Spanish." }] }],
      forms: [{ form: "hablo", tags: ["first-person", "present"] }, { form: "es-conj", tags: ["inflection-template"] }], sounds: [{ ipa: "/aˈβlaɾ/" }],
    });
    importKaikkiEntry(w, { word: "hablo", pos: "verb", senses: [{ glosses: ["first-person singular present indicative of hablar"], form_of: [{ word: "hablar" }], tags: ["form-of"] }] });
    importKaikkiEntry(w, { word: "Madrid", pos: "name", senses: [{ glosses: ["capital of Spain"] }] });
    w.finish({ lang: "es" });
    const hits = lookup(path, "hablo");
    expect(hits.map((h) => h.head)).toEqual(["hablar", "hablo"]);
    expect(hits[0]!.senses[0].note).toContain("I speak Spanish.");
    expect(hits[1]!.senses[0].formOf).toBe("hablar");
    expect(lookup(path, "es-conj")).toHaveLength(0);
    expect(lookup(path, "madrid")).toHaveLength(0);
  });
});
