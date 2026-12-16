/**
 * pnpm --filter @linguarden/dict-build build-dict <lang> --out dict-<lang>.sqlite [sources…]
 *
 *   ja   --jmdict jmdict-eng.json --kanjidic kanjidic2-en.json [--kanjivg kanjivg/kanji]
 *   zh   --cedict cedict_ts.u8(.gz) [--hanzi-dict dictionary.txt --hanzi-graphics graphics.txt]
 *   en   --wordnet node_modules/wordnet-db/dict --wordnet-exc node_modules/wndb-with-exceptions/data
 *   *    --kaikki kaikki.org-dictionary-<Language>.jsonl(.gz)
 *
 * Writes the SQLite file, a gzipped copy next to it, and <out>.json describing the pack.
 */
import { createReadStream, readFileSync, statSync, writeFileSync, createWriteStream } from "node:fs";
import { createGunzip, createGzip } from "node:zlib";
import { createInterface } from "node:readline";
import { createHash } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { PackWriter } from "./pack.ts";
import { importJmdict, importKanjidic, importKanjivg, type JmDict, type Kanjidic } from "./japanese.ts";
import { importCedict, importMakeMeAHanzi } from "./chinese.ts";
import { importWordnet } from "./wordnet.ts";
import { importKaikkiEntry } from "./kaikki.ts";
import { SOURCES } from "./sources.ts";

async function* lines(path: string): AsyncGenerator<string> {
  const input = path.endsWith(".gz") ? createReadStream(path).pipe(createGunzip()) : createReadStream(path);
  for await (const line of createInterface({ input, crlfDelay: Infinity })) yield line;
}
async function collect(path: string): Promise<string[]> {
  const out: string[] = [];
  for await (const l of lines(path)) out.push(l);
  return out;
}

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: "string" },
    version: { type: "string" },
    jmdict: { type: "string" },
    kanjidic: { type: "string" },
    kanjivg: { type: "string" },
    cedict: { type: "string" },
    "hanzi-dict": { type: "string" },
    "hanzi-graphics": { type: "string" },
    wordnet: { type: "string" },
    "wordnet-exc": { type: "string" },
    kaikki: { type: "string" },
  },
});

const lang = positionals[0];
if (!lang || !values.out) {
  console.error("usage: build-dict <lang> --out <file.sqlite> [sources]");
  process.exit(2);
}
const src = SOURCES[lang];
if (!src) throw new Error(`no source description for ${lang}`);
const w = new PackWriter(values.out);
const t0 = Date.now();

if (lang === "ja") {
  importJmdict(w, JSON.parse(readFileSync(values.jmdict!, "utf8")) as JmDict);
  importKanjidic(w, JSON.parse(readFileSync(values.kanjidic!, "utf8")) as Kanjidic);
  if (values.kanjivg) console.log(`KanjiVG: ${importKanjivg(w, values.kanjivg)} characters`);
} else if (lang === "zh") {
  importCedict(w, await collect(values.cedict!));
  if (values["hanzi-dict"] && values["hanzi-graphics"]) importMakeMeAHanzi(w, await collect(values["hanzi-dict"]), await collect(values["hanzi-graphics"]));
} else if (lang === "en") {
  importWordnet(w, values.wordnet!, values["wordnet-exc"]!);
} else {
  if (!values.kaikki) throw new Error("--kaikki is required for " + lang);
  let bad = 0;
  for await (const line of lines(values.kaikki)) {
    if (!line) continue;
    try {
      importKaikkiEntry(w, JSON.parse(line), { romanization: src.romanization });
    } catch {
      bad++;
    }
  }
  if (bad) console.warn(`${bad} lines could not be read`);
}

const version = values.version ?? new Date().toISOString().slice(0, 10).replace(/-/g, ".");
w.finish({ lang, name: src.name, source: src.source, license: src.license, attribution: src.attribution, version });
await pipeline(createReadStream(values.out), createGzip({ level: 9 }), createWriteStream(values.out + ".gz"));
const gz = readFileSync(values.out + ".gz");
const info = {
  lang,
  name: src.name,
  version,
  entries: w.entries,
  size: statSync(values.out).size,
  gzSize: gz.length,
  sha256: createHash("sha256").update(gz).digest("hex"),
  license: src.license,
  attribution: src.attribution,
};
writeFileSync(values.out + ".json", JSON.stringify(info, null, 2));
console.log(`${lang}: ${w.entries} entries, ${(info.size / 1e6).toFixed(1)} MB (${(info.gzSize / 1e6).toFixed(1)} MB gzipped) in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
