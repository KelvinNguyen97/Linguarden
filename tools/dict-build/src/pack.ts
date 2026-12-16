/**
 * Writes an offline dictionary pack: one SQLite file per language, read by the desktop app
 * (apps/desktop/src/lib/dict.ts). Keep the schema in step with that file.
 *
 *   meta(k, v)               lang, name, source, license, attribution, version, built
 *   entry(id, head, reading, senses, rank)
 *        senses = JSON [{ pos: string[], gloss: string[], note?: string, formOf?: string }]
 *        rank   = 1 common, 2 normal, 3 rare (sorts results)
 *   term(t, id)              every form that should find an entry (lower-cased for alphabetic scripts)
 *   chr(c, info, strokes)    per-character data: info JSON, strokes JSON (SVG path list, may be null)
 */
import { DatabaseSync } from "node:sqlite";
import { existsSync, rmSync } from "node:fs";

export const SCHEMA_VERSION = 1;

export interface Sense {
  pos: string[];
  gloss: string[];
  note?: string;
  formOf?: string;
}

export interface CharInfo {
  /** Meanings in English. */
  meanings: string[];
  /** Readings by kind, e.g. { on: [...], kun: [...] } or { pinyin: [...] }. */
  readings: Record<string, string[]>;
  strokes?: number;
  grade?: number;
  jlpt?: number;
  freq?: number;
  radical?: string;
  parts?: string;
  hint?: string;
}

export interface Strokes {
  /** SVG viewBox for the paths. */
  box: string;
  /** One SVG path "d" per stroke, in writing order. */
  paths: string[];
  /** Extra transform for the <g>, e.g. Make Me a Hanzi's flipped y axis. */
  transform?: string;
}

/** Lower-cases alphabetic text and folds Unicode forms so look-ups match what people type. */
export function normTerm(s: string): string {
  return s.normalize("NFC").trim().toLowerCase();
}

export class PackWriter {
  private db: DatabaseSync;
  private nextId = 1;
  private insEntry;
  private insTerm;
  private insChr;
  entries = 0;

  constructor(path: string) {
    if (existsSync(path)) rmSync(path);
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = OFF;
      PRAGMA synchronous = OFF;
      CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE entry (id INTEGER PRIMARY KEY, head TEXT NOT NULL, reading TEXT, senses TEXT NOT NULL, rank INTEGER NOT NULL DEFAULT 2);
      CREATE TABLE term (t TEXT NOT NULL, id INTEGER NOT NULL, PRIMARY KEY (t, id)) WITHOUT ROWID;
      CREATE TABLE chr (c TEXT PRIMARY KEY, info TEXT, strokes TEXT);
      BEGIN;
    `);
    this.insEntry = this.db.prepare("INSERT INTO entry (id, head, reading, senses, rank) VALUES (?, ?, ?, ?, ?)");
    this.insTerm = this.db.prepare("INSERT OR IGNORE INTO term (t, id) VALUES (?, ?)");
    this.insChr = this.db.prepare(
      "INSERT INTO chr (c, info, strokes) VALUES (?, ?, ?) ON CONFLICT(c) DO UPDATE SET info = COALESCE(excluded.info, info), strokes = COALESCE(excluded.strokes, strokes)",
    );
  }

  meta(values: Record<string, string>) {
    const st = this.db.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)");
    for (const [k, v] of Object.entries(values)) st.run(k, v);
  }

  /** Adds an entry and the forms that should find it. Returns its id. */
  entry(head: string, reading: string | null, senses: Sense[], rank: number, terms: Iterable<string>): number {
    const id = this.nextId++;
    this.insEntry.run(id, head, reading, JSON.stringify(senses), rank);
    for (const t of new Set([...terms].map(normTerm))) if (t) this.insTerm.run(t, id);
    this.entries++;
    if (this.entries % 50000 === 0) this.db.exec("COMMIT; BEGIN;");
    return id;
  }

  /** Points an extra form (e.g. an irregular inflection) at existing entries. */
  alias(term: string, ids: number[]) {
    const t = normTerm(term);
    if (t) for (const id of ids) this.insTerm.run(t, id);
  }

  char(c: string, info: CharInfo | null, strokes: Strokes | null) {
    this.insChr.run(c, info ? JSON.stringify(info) : null, strokes ? JSON.stringify(strokes) : null);
  }

  finish(meta: Record<string, string>) {
    this.meta({ schema: String(SCHEMA_VERSION), built: new Date().toISOString().slice(0, 10), ...meta });
    this.db.exec("COMMIT; VACUUM;");
    this.db.close();
  }
}
