import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { makeLevelData } from "@linguarden/content";
import { fileCards } from "../src/cards";

export const ROOT = resolve(import.meta.dirname, "../../..");
export const PROMPTS = join(ROOT, "prompts");
const n5 = JSON.parse(readFileSync(join(import.meta.dirname, "fixtures/n5-kanji.json"), "utf8")) as { N5: string[] };

export const data = makeLevelData({
  kanji: { N5: n5.N5, N4: [] },
  readings: { 新しい: ["あたらしい"], 電車: ["でんしゃ"], 水: ["みず"] },
});

export const cardTypes = readdirSync(join(PROMPTS, "exams", "jlpt")).filter((f) => !f.startsWith("_")).map((f) => f.replace(/\.md$/, ""));

export const cards = fileCards(PROMPTS);
