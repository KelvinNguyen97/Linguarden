import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { jlpt } from "@linguarden/exams";
import { cardExample, loadCard } from "../src/cards";
import { importKanjiLevels, importReadings } from "../src/data";
import { generateSet } from "../src/generate";
import { extractJson, scriptedProvider } from "../src/providers";
import { solvePrompt } from "../src/solve";
import { appendSet, buildPack, readSets, setsFile } from "../src/store";
import { validateSet } from "../src/validate";
import { PROMPTS, data } from "./helpers";

const example = (type: string) => structuredClone(cardExample(loadCard(PROMPTS, "jlpt", type))) as any;
const solveReply = (answers: number[], ambiguous = false) => JSON.stringify({ answers: answers.map((a) => ({ answer: a, ambiguous })) });

describe("validator catches bad sets", () => {
  it("wrong reading against the dictionary", () => {
    const s = example("kanji_reading");
    s.questions[0].dictionaryForm.reading = "あだらしい";
    expect(validateSet(s, jlpt, data).errors.join()).toMatch(/JMdict has no reading/);
  });
  it("kanji above the level without furigana", () => {
    const s = example("context");
    s.questions[0].prompt = "寒いですから、まどを（　）ください。";
    expect(validateSet(s, jlpt, data).errors.join()).toMatch(/kanji above N5.*寒/);
  });
  it("wrong option count, missing blank, missing stimulus", () => {
    const s = example("grammar_form");
    s.questions[0].prompt = "わたしは パンを 食べます。";
    s.questions[0].options.pop(); s.questions[0].explanations.pop();
    const e = validateSet(s, jlpt, data).errors.join("|");
    expect(e).toMatch(/needs 4 options/);
    expect(e).toMatch(/blank/);
    const m = example("mid_passage"); m.stimulus = null;
    expect(validateSet(m, jlpt, data).errors.join()).toMatch(/stimulus should be passage/);
  });
  it("type not used at the level", () => {
    const s = example("usage"); s.level = "N5";
    expect(validateSet(s, jlpt, data).errors.join()).toMatch(/not used at N5/);
  });
  it("text that isn't Japanese", () => {
    const s = example("context");
    s.questions[0] = { ...s.questions[0], prompt: "It is cold, so please （　） the window.", options: ["close", "open", "wear", "enter"] };
    expect(validateSet(s, jlpt, data).errors.join()).toMatch(/doesn't look like Japanese/);
  });
});

describe("generateSet", () => {
  const base = { profile: jlpt, data, promptsDir: PROMPTS, level: "N5", now: () => new Date("2026-12-01T00:00:00Z") };

  it("accepts a valid set the solver agrees with", async () => {
    const gen = scriptedProvider([JSON.stringify(example("paraphrase"))], "gen");
    const solver = scriptedProvider([solveReply([1])], "solver");
    const r = await generateSet({ ...base, type: "paraphrase", generator: gen, solver });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.tries).toBe(1);
      expect(r.set.meta).toMatchObject({ model: "gen", solver: "solver", promptVersion: "jlpt-v1" });
      expect(r.set.id).toMatch(/^[0-9a-f]{16}$/);
    }
    expect(gen.calls[0]!.system).toContain("言い換え類義");
    expect(solver.calls[0]!.prompt).not.toContain("explanations");
  });

  it("retries with feedback after invalid JSON and failed checks", async () => {
    const bad = example("kanji_reading"); bad.questions[0].dictionaryForm.reading = "あだらしい";
    const gen = scriptedProvider(["not json", JSON.stringify(bad), "```json\n" + JSON.stringify(example("kanji_reading")) + "\n```"]);
    const solver = scriptedProvider([solveReply([0])]);
    const r = await generateSet({ ...base, type: "kanji_reading", generator: gen, solver });
    expect(r.ok && r.tries).toBe(3);
    expect(gen.calls[1]!.prompt).toMatch(/not a valid JSON/);
    expect(gen.calls[2]!.prompt).toMatch(/JMdict has no reading/);
  });

  it("rejects when the blind solver disagrees or finds ambiguity", async () => {
    const gen = scriptedProvider([JSON.stringify(example("mid_passage")), JSON.stringify(example("mid_passage"))]);
    const solver = scriptedProvider([solveReply([1, 0, 1]), solveReply([1, 0, 2], true)]);
    const r = await generateSet({ ...base, type: "mid_passage", generator: gen, solver, maxTries: 2 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join()).toMatch(/more than one option/);
    expect(gen.calls[1]!.prompt).toMatch(/solver chose 1, key says 2/);
  });

  it("gives the solver the listening script but not the answers", () => {
    const s = validateSet(example("task_listening"), jlpt, data).set!;
    const p = solvePrompt(s);
    expect(p).toContain("Listening script");
    expect(p).toContain("お茶");
    expect(p).not.toMatch(/already bought/);
  });
});

describe("data importers", () => {
  it("maps KANJIDIC2 old JLPT levels to N levels", () => {
    const out = importKanjiLevels({ characters: [{ literal: "日", misc: { jlptLevel: 4 } }, { literal: "朝", misc: { jlptLevel: 3 } }, { literal: "鬱", misc: { jlptLevel: null } }] });
    expect(out).toEqual({ N5: ["日"], N4: ["朝"] });
  });
  it("builds word → readings from JMdict", () => {
    const out = importReadings({ words: [{ kanji: [{ text: "新しい" }], kana: [{ text: "あたらしい", appliesToKanji: ["*"] }] }, { kanji: [{ text: "日" }, { text: "陽" }], kana: [{ text: "ひ", appliesToKanji: ["*"] }, { text: "にち", appliesToKanji: ["日"] }] }] });
    expect(out).toEqual({ 新しい: ["あたらしい"], 日: ["ひ", "にち"], 陽: ["ひ"] });
  });
});

describe("store and packs", () => {
  it("appends without duplicates and builds a pack with manifest", async () => {
    const dir = mkdtempSync(join(tmpdir(), "lg-"));
    const content = join(dir, "content");
    const r = await generateSet({ profile: jlpt, data, promptsDir: PROMPTS, level: "N5", type: "context", generator: scriptedProvider([JSON.stringify(example("context"))]), solver: scriptedProvider([solveReply([0])]) });
    if (!r.ok) throw new Error("expected ok");
    const f = setsFile(content, "jlpt", "N5", "context");
    expect(appendSet(f, r.set)).toBe(true);
    expect(appendSet(f, r.set)).toBe(false);
    expect(readSets(f)).toHaveLength(1);
    const { manifest, file } = buildPack({ contentDir: content, outDir: join(dir, "dist"), exam: "jlpt", language: "ja", level: "N5", version: "0.0.1", now: new Date("2026-12-01") });
    expect(manifest).toMatchObject({ counts: { context: 1 }, questions: 1, level: "N5" });
    expect(JSON.parse(readFileSync(file, "utf8")).sets).toHaveLength(1);
  });
  it("extracts JSON from fenced or chatty replies", () => {
    expect(extractJson('Sure!\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(() => extractJson("no json here")).toThrow();
  });
});
