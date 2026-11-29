/**
 * Usage (from repo root):
 *   pnpm content import-data --jmdict <jmdict-eng.json> --kanjidic <kanjidic2-en.json> [--vocab <vocab-levels.json>]
 *   pnpm content generate --level N5 --type kanji_reading --count 10
 *   pnpm content generate --exam toeic --level B1 --all --count 3   (exams: jlpt, toeic, hsk, topik, cefr-es, cefr-fr, …)
 *   pnpm content generate --level N5 --all --count 5          (every N5 type except listening unless --listening)
 *   pnpm content validate --level N5                          (re-check stored sets with current rules)
 *   pnpm content pack --level N5 --version 2026.12.0
 * Env: GEMINI_API_KEY, GEN_MODEL, SOLVER_MODEL, or GEN_PROVIDER=openai-compatible + GEN_BASE_URL for local models.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { cardExam, trackFor } from "@linguarden/exams";
import { generateSet, validateSet } from "@linguarden/content";
import { fileCards } from "./cards";
import { importKanjiLevels, importReadings, loadLevelData, writeJson } from "./data";
import { providerFromEnv } from "./providers";
import { appendSet, buildPack, readSets, setsFile } from "./store";

const ROOT = resolve(import.meta.dirname, "../../..");
const PROMPTS = join(ROOT, "prompts");
const CONTENT = join(ROOT, "content");
const DATA = join(ROOT, "data", "ja");
const DIST = join(ROOT, "dist", "packs");

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    exam: { type: "string", default: "jlpt" },
    level: { type: "string" },
    type: { type: "string" },
    all: { type: "boolean", default: false },
    listening: { type: "boolean", default: false },
    count: { type: "string", default: "1" },
    version: { type: "string" },
    jmdict: { type: "string" },
    kanjidic: { type: "string" },
    vocab: { type: "string" },
    lang: { type: "string", default: "English" },
  },
});

async function main() {
  const cmd = positionals[0];
  const track = trackFor(values.exam!);
  const profile = track.profile;
  const exam = track.exam;
  const level = values.level ?? profile.levels[0]!;

  if (cmd === "import-data") {
    if (values.kanjidic) writeJson(DATA, "kanji-levels.json", importKanjiLevels(JSON.parse(readFileSync(values.kanjidic, "utf8"))));
    if (values.jmdict) writeJson(DATA, "readings.json", importReadings(JSON.parse(readFileSync(values.jmdict, "utf8"))));
    if (values.vocab) writeJson(DATA, "vocab-levels.json", JSON.parse(readFileSync(values.vocab, "utf8")));
    console.log(`data written to ${DATA}`);
    return;
  }

  const data = loadLevelData(DATA);

  if (cmd === "generate") {
    const types = values.all
      ? profile.types.filter((t) => level in t.levels && (values.listening || t.section !== "listening")).map((t) => t.id)
      : [values.type ?? "kanji_reading"];
    const generator = providerFromEnv(process.env, "generate");
    const solver = providerFromEnv(process.env, "solve");
    const count = Number(values.count);
    let made = 0;
    let failed = 0;
    for (const type of types) {
      const file = setsFile(CONTENT, exam, level, type);
      for (let i = 0; i < count; i++) {
        const existing = readSets(file);
        const vocab = data.vocab(level);
        const targets = vocab ? [vocab[Math.floor(Math.random() * vocab.length)]!] : [];
        console.log(`${type} ${i + 1}/${count}${targets.length ? ` (target ${targets[0]})` : ""}`);
        const res = await generateSet({
          profile, exam, data, cards: fileCards(PROMPTS), level, type, generator, solver,
          explanationLanguage: values.lang, targets, languageName: track.languageName, language: track.language,
          avoid: existing.slice(-15).map((s) => s.questions[0]!.prompt),
          log: console.log,
        });
        if (res.ok && appendSet(file, res.set)) {
          made++;
          console.log(`  ✓ accepted after ${res.tries} tr${res.tries === 1 ? "y" : "ies"}${res.set.meta.warnings.length ? ` (warnings: ${res.set.meta.warnings.join("; ")})` : ""}`);
        } else if (!res.ok) {
          failed++;
          console.log(`  ✗ rejected: ${res.problems.join("; ")}`);
        }
      }
    }
    console.log(`done: ${made} accepted, ${failed} rejected`);
    if (made === 0 && failed > 0) process.exitCode = 1;
    return;
  }

  if (cmd === "validate") {
    let bad = 0;
    for (const t of profile.types.filter((x) => level in x.levels)) {
      for (const s of readSets(setsFile(CONTENT, exam, level, t.id))) {
        const r = validateSet(s, profile, data, { type: t.id, level, language: track.language });
        if (!r.ok) {
          bad++;
          console.log(`${t.id} ${s.id}: ${r.errors.join("; ")}`);
        }
      }
    }
    console.log(bad ? `${bad} set(s) fail current rules` : "all stored sets pass");
    if (bad) process.exitCode = 1;
    return;
  }

  if (cmd === "pack") {
    const version = values.version ?? new Date().toISOString().slice(0, 10).replaceAll("-", ".");
    const { manifest, file } = buildPack({ contentDir: CONTENT, outDir: DIST, exam, language: track.language, level, version });
    console.log(`${file}: ${manifest.questions} questions in ${Object.values(manifest.counts).reduce((a, b) => a + b, 0)} sets, sha256 ${manifest.sha256}`);
    return;
  }

  console.log("commands: import-data | generate | validate | pack  (see src/cli.ts header)");
  process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
