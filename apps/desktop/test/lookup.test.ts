import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { candidates, deinflectJa, extraTerms, lemmasEn, rankHits, type Entry } from "../src/lib/lookup";

let nextId = 1;
const entry = (head: string, reading: string | null, cls: string | null, rank = 1, pos: string[] = []): Entry => ({
  id: nextId++,
  head,
  reading,
  rank,
  senses: [{ pos, gloss: [head], ...(cls ? { note: `@${cls}` } : {}) }],
});

/** A tiny dictionary: term → entries. */
function fakeDict(list: [string[], Entry][]) {
  return (terms: string[]) => list.flatMap(([ts, e]) => ts.filter((t) => terms.includes(t)).map((term) => ({ term, entry: e })));
}

function look(lang: string, text: string, query: ReturnType<typeof fakeDict>) {
  const c = candidates(lang, text);
  return rankHits(lang, c, query([...c.map((x) => x.term), ...extraTerms(c)]));
}

describe("Japanese deinflection", () => {
  const bases = (w: string) => deinflectJa(w).map((d) => `${d.base}:${d.cls ?? "-"}:${d.reasons.join("+")}`);
  it("handles common verb and adjective forms", () => {
    expect(bases("食べなかった")).toContain("食べる:v1:negative+past");
    expect(bases("読んでいます")).toContain("読む:v5:te-form+progressive+polite");
    expect(bases("行った")).toContain("行く:v5:past");
    expect(bases("書きたい")).toContain("書く:v5:want to");
    expect(bases("高くなかった")).toContain("高い:adj-i:negative+past");
    expect(bases("来ました")).toContain("来る:vk:polite+past");
    expect(bases("勉強しました")).toContain("勉強する:vs:polite+past");
    expect(bases("飲ませられる")).toContain("飲む:v5:causative passive");
  });
});

describe("English lemmas", () => {
  it("strips regular endings", () => {
    const b = (w: string) => lemmasEn(w).map((l) => l.base);
    expect(b("studies")).toContain("study");
    expect(b("running")).toContain("run");
    expect(b("making")).toContain("make");
    expect(b("bigger")).toContain("big");
    expect(b("John's")).toContain("john");
  });
});

describe("look-ups", () => {
  const ja = fakeDict([
    [["食べる", "たべる"], entry("食べる", "たべる", "v1")],
    [["食べ物", "たべもの"], entry("食べ物", "たべもの", null)],
    [["食う"], entry("食う", "くう", "v5")],
    [["勉強"], entry("勉強", "べんきょう", null, 1, ["noun", "する noun"])],
    [["ひと"], entry("人", "ひと", null)],
    [["テレビ"], entry("テレビ", null, null)],
  ]);
  it("finds the longest word at the start of a Japanese selection", () => {
    const hits = look("ja", "食べ物が好きです", ja);
    expect(hits[0]!.entry.head).toBe("食べ物");
    expect(hits[0]!.matched).toBe("食べ物");
  });
  it("deinflects and checks the word class", () => {
    const hits = look("ja", "食べなかった。", ja);
    expect(hits[0]!.entry.head).toBe("食べる");
    expect(hits[0]!.reasons).toEqual(["negative", "past"]);
    // 食べ → 食う would need a godan class; it is not offered as a deinflection of 食べなかった
    expect(hits.some((h) => h.entry.head === "食う" && h.matched === "食べなかった")).toBe(false);
  });
  it("finds する nouns from their verb forms", () => {
    expect(look("ja", "勉強しました", ja)[0]!.entry.head).toBe("勉強");
  });
  it("finds kana entries for katakana and the reverse", () => {
    expect(look("ja", "ヒト", ja)[0]!.entry.head).toBe("人");
    expect(look("ja", "「テレビ」", ja)[0]!.entry.head).toBe("テレビ");
  });
  it("prefers phrases, then lemmas, for spaced languages", () => {
    const en = fakeDict([
      [["give up"], entry("give up", null, null)],
      [["give"], entry("give", null, null)],
      [["study"], entry("study", null, null)],
    ]);
    expect(look("en", "gave up. ", fakeDict([[["gave up"], entry("give up", null, null)]]))[0]!.entry.head).toBe("give up");
    expect(look("en", "Give up now", en)[0]!.entry.head).toBe("give up");
    expect(look("en", "Studies,", en)[0]!.entry.head).toBe("study");
  });
  it("uses the first word with particles for Korean", () => {
    const ko = fakeDict([[["학교"], entry("학교", "hakgyo", null)]]);
    const hits = look("ko", "학교에서 공부해요", ko);
    expect(hits[0]!.entry.head).toBe("학교");
    expect(hits[0]!.matched).toBe("학교");
  });
});

// Optional: run against real packs (LINGUARDEN_DICT_DIR=/path/with/real-ja.sqlite …).
const DIR = process.env.LINGUARDEN_DICT_DIR;
describe.skipIf(!DIR || !existsSync(join(DIR, "real-ja.sqlite")))("real packs", () => {
  it("looks up words in the published packs", async () => {
    const { DatabaseSync } = await import("node:sqlite");
    const run = (lang: string, text: string) => {
      const db = new DatabaseSync(join(DIR!, `real-${lang}.sqlite`));
      const c = candidates(lang, text);
      const terms = [...new Set([...c.map((x) => x.term), ...extraTerms(c)])];
      const rows = db
        .prepare(`SELECT t.t AS term, e.id, e.head, e.reading, e.senses, e.rank FROM term t JOIN entry e ON e.id = t.id WHERE t.t IN (${terms.map(() => "?").join(",")})`)
        .all(...terms) as { term: string; id: number; head: string; reading: string | null; senses: string; rank: number }[];
      db.close();
      return rankHits(lang, c, rows.map((r) => ({ term: r.term, entry: { id: r.id, head: r.head, reading: r.reading, rank: r.rank, senses: JSON.parse(r.senses) } })));
    };
    const top = (lang: string, text: string) => { const h = run(lang, text)[0]; return h && `${h.entry.head}|${h.matched}|${h.reasons.join("+")}`; };
    expect(top("ja", "食べなかったです")).toBe("食べる|食べなかった|negative+past");
    expect(top("ja", "日本語を勉強しています")).toBe("日本語|日本語|");
    expect(top("ja", "勉強しています")).toMatch(/^勉強/);
    expect(top("ja", "行ってきます")).toBe("行ってきます|行ってきます|");
    expect(top("ja", "読みました")).toBe("読む|読みました|polite+past");
    expect(top("zh", "我们学习中文")).toBe("我们|我们|");
    expect(top("es", "hablo español")).toMatch(/^hablar\|hablo/);
    expect(top("ko", "먹어요")).toMatch(/^먹다\|먹어요/);
  });
});
