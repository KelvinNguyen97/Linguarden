/**
 * English: Princeton WordNet 3.1 (the wordnet-db package). An English–English dictionary with
 * definitions and examples, plus the irregular-form lists (went → go) from wndb-with-exceptions.
 * WordNet 3.1 © Princeton University, WordNet License (permissive, attribution).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PackWriter, Sense } from "./pack.ts";

const POS_FILES = [
  ["noun", "noun"],
  ["verb", "verb"],
  ["adj", "adjective"],
  ["adv", "adverb"],
] as const;

interface Synset { words: string[]; gloss: string[]; examples: string[] }

/** One data.* line → synset words, definitions and quoted examples. */
export function parseDataLine(line: string): Synset | null {
  if (line.startsWith("  ")) return null;
  const bar = line.indexOf(" | ");
  if (bar < 0) return null;
  const f = line.slice(0, bar).split(" ");
  const count = parseInt(f[3]!, 16);
  const words: string[] = [];
  for (let i = 0; i < count; i++) words.push(f[4 + i * 2]!.replace(/\(\w+\)$/, "").replace(/_/g, " "));
  const examples: string[] = [];
  const gloss: string[] = [];
  for (const part of line.slice(bar + 3).trim().split(/;\s*/)) {
    const ex = /^"(.*)"?$/.exec(part.trim());
    if (ex) examples.push(ex[1]!.replace(/"$/, ""));
    else if (part.trim()) gloss.push(part.trim());
  }
  return { words, gloss, examples };
}

export function importWordnet(w: PackWriter, dictDir: string, excDir: string): void {
  // lemma → senses in WordNet's frequency order, with a usage count for ranking
  const byLemma = new Map<string, { groups: { tagged: number; senses: Sense[] }[]; tagged: number }>();
  for (const [file, label] of POS_FILES) {
    const synsets = new Map<string, Synset>();
    for (const line of readFileSync(join(dictDir, `data.${file}`), "utf8").split("\n")) {
      const s = parseDataLine(line);
      if (s) synsets.set(line.slice(0, 8), s);
    }
    for (const line of readFileSync(join(dictDir, `index.${file}`), "utf8").split("\n")) {
      if (!line || line.startsWith("  ")) continue;
      const f = line.trim().split(" ");
      const lemma = f[0]!.replace(/_/g, " ");
      const synCnt = Number(f[2]);
      const pCnt = Number(f[3]);
      const tagged = Number(f[5 + pCnt]);
      const offsets = f.slice(6 + pCnt, 6 + pCnt + synCnt);
      const rec = byLemma.get(lemma) ?? { groups: [], tagged: 0 };
      rec.tagged += tagged;
      const group = { tagged, senses: [] as Sense[] };
      rec.groups.push(group);
      for (const off of offsets.slice(0, 8)) {
        const s = synsets.get(off);
        if (!s) continue;
        const syn = s.words.filter((x) => x.toLowerCase() !== lemma).slice(0, 4);
        group.senses.push({ pos: [label], gloss: [s.gloss.join("; ") || s.words.join(", ")], ...(s.examples.length || syn.length ? { note: [s.examples[0] && `“${s.examples[0]}”`, syn.length && `Also: ${syn.join(", ")}`].filter(Boolean).join(" · ") } : {}) });
      }
      byLemma.set(lemma, rec);
    }
  }
  const ids = new Map<string, number>();
  for (const [lemma, rec] of byLemma) {
    // most-used part of speech first (run: verb before noun)
    const senses = rec.groups.sort((a, b) => b.tagged - a.tagged).flatMap((g) => g.senses);
    if (!senses.length) continue;
    ids.set(lemma, w.entry(lemma, null, senses, rec.tagged >= 20 ? 1 : rec.tagged > 0 ? 2 : 3, [lemma]));
  }
  for (const file of ["noun", "verb", "adj", "adv"]) {
    for (const line of readFileSync(join(excDir, `${file}.exc`), "utf8").split("\n")) {
      const [form, ...bases] = line.trim().split(" ");
      if (!form) continue;
      const hit = bases.map((b) => ids.get(b.replace(/_/g, " "))).filter((x): x is number => x !== undefined);
      if (hit.length) w.alias(form.replace(/_/g, " "), hit);
    }
  }
}
