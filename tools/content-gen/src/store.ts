/**
 * Accepted sets are stored as JSON Lines under content/<exam>/<level>/<type>.jsonl (reviewable in pull requests).
 * Packs are built from them into dist/packs/<exam>-<level>-<version>.json with a manifest and sha256.
 */
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { StoredSet } from "@linguarden/content";

export function setsFile(contentDir: string, exam: string, level: string, type: string): string {
  return join(contentDir, exam, level, `${type}.jsonl`);
}

export function readSets(file: string): StoredSet[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as StoredSet);
}

export function appendSet(file: string, set: StoredSet): boolean {
  if (readSets(file).some((s) => s.id === set.id)) return false;
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, JSON.stringify(set) + "\n");
  return true;
}

export interface PackManifest {
  format: 1;
  exam: string;
  language: string;
  level: string;
  version: string;
  createdAt: string;
  counts: Record<string, number>;
  questions: number;
  sha256: string;
  licenses: string[];
}

export function buildPack(opts: { contentDir: string; outDir: string; exam: string; language: string; level: string; version: string; now?: Date }) {
  const dir = join(opts.contentDir, opts.exam, opts.level);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort() : [];
  const sets = files.flatMap((f) => readSets(join(dir, f))).sort((a, b) => a.type.localeCompare(b.type) || a.id.localeCompare(b.id));
  const counts: Record<string, number> = {};
  for (const s of sets) counts[s.type] = (counts[s.type] ?? 0) + 1;
  const body = JSON.stringify({ sets });
  const sha256 = createHash("sha256").update(body).digest("hex");
  const manifest: PackManifest = {
    format: 1,
    exam: opts.exam,
    language: opts.language,
    level: opts.level,
    version: opts.version,
    createdAt: (opts.now ?? new Date()).toISOString(),
    counts,
    questions: sets.reduce((n, s) => n + s.questions.length, 0),
    sha256,
    licenses: [
      "Questions: original, generated for Linguarden, CC BY-SA 4.0.",
      "Readings checked against JMdict/KANJIDIC2 (EDRDG, CC BY-SA 4.0).",
    ],
  };
  mkdirSync(opts.outDir, { recursive: true });
  const base = `${opts.exam}-${opts.level}-${opts.version}`;
  writeFileSync(join(opts.outDir, `${base}.json`), body);
  writeFileSync(join(opts.outDir, `${base}.manifest.json`), JSON.stringify(manifest, null, 2));
  return { manifest, file: join(opts.outDir, `${base}.json`) };
}
