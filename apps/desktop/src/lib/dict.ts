/**
 * Offline dictionaries: one SQLite pack per language, downloaded from the "dictionaries" release
 * (built by .github/workflows/dictionaries.yml) into <app config>/dict/<lang>.sqlite and read with
 * the SQL plugin. In the browser dev server, packs are served by the dict-dev Vite plugin instead.
 */
import Database from "@tauri-apps/plugin-sql";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { inTauri } from "./platform";
import { PACK_REPO } from "./packs";
import { candidates, extraTerms, isHan, rankHits, type Entry, type Hit } from "./lookup";
import { readingSeg, segmentPlain, surfaceReading, type Seg } from "./speaking";

export type { Entry, Hit, Sense } from "./lookup";

export interface DictPack {
  lang: string;
  name: string;
  version: string;
  entries: number;
  gzSize: number;
  sha256: string;
  license: string;
  attribution: string;
  file: string;
}

export interface CharCard {
  c: string;
  info: {
    meanings: string[];
    readings: Record<string, string[]>;
    strokes?: number;
    grade?: number;
    jlpt?: number;
    freq?: number;
    radical?: string;
    parts?: string;
    hint?: string;
  } | null;
  strokes: { box: string; paths: string[]; transform?: string } | null;
}

const RELEASE = `https://github.com/${PACK_REPO}/releases/download/dictionaries`;
const devDict = !inTauri && import.meta.env.DEV;

// ---------- storage backend ----------

const open = new Map<string, Promise<Database>>();
let installedCache: Promise<string[]> | null = null;

async function select<T>(lang: string, sql: string, params: unknown[]): Promise<T[]> {
  if (inTauri) {
    let db = open.get(lang);
    if (!db) {
      db = Database.load(`sqlite:dict/${lang}.sqlite`);
      open.set(lang, db);
    }
    return (await db).select<T[]>(sql, params);
  }
  if (devDict) {
    const r = await fetch(`/__dict/${lang}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sql, params }) });
    if (!r.ok) throw new Error(await r.text());
    return (await r.json()) as T[];
  }
  return [];
}

async function closeDb(lang: string) {
  const db = open.get(lang);
  open.delete(lang);
  if (db) await (await db).close().catch(() => undefined);
}

/** Language codes with a pack on this computer. */
export function installedDicts(): Promise<string[]> {
  installedCache ??= (async () => {
    if (inTauri) return invoke<string[]>("dict_installed");
    if (devDict) return ((await (await fetch("/__dict/list")).json()) as string[]);
    return [];
  })().catch(() => []);
  return installedCache;
}

export async function hasDict(lang: string): Promise<boolean> {
  return (await installedDicts()).includes(lang);
}

const listeners = new Set<() => void>();
/** Called after a pack is installed or removed. */
export function onDictChange(f: () => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
function changed() {
  installedCache = null;
  for (const f of listeners) f();
}

/** The packs published on GitHub, with sizes and licences. */
export async function remoteDicts(): Promise<DictPack[]> {
  if (!inTauri) {
    if (devDict) return ((await (await fetch("/__dict/remote")).json()) as { packs: DictPack[] }).packs;
    throw new Error("Dictionaries can be downloaded in the desktop app.");
  }
  const text = await invoke<string>("fetch_url", { url: `${RELEASE}/dictionaries.json` });
  return (JSON.parse(text) as { packs: DictPack[] }).packs;
}

/** Downloads (or updates) a pack. `onProgress` gets 0..1. */
export async function installDict(p: DictPack, onProgress?: (f: number) => void): Promise<void> {
  if (!inTauri) throw new Error("Dictionaries can be downloaded in the desktop app.");
  const un = await listen<{ lang: string; done: number; total: number }>("dict-progress", (e) => {
    if (e.payload.lang === p.lang) onProgress?.(Math.min(1, e.payload.done / (e.payload.total || p.gzSize)));
  });
  try {
    await closeDb(p.lang);
    await invoke("dict_install", { url: `${RELEASE}/${p.file}`, lang: p.lang, sha256: p.sha256 });
    const versions = await dictVersions();
    versions[p.lang] = p.version;
    await saveVersions(versions);
  } finally {
    un();
    changed();
  }
}

export async function removeDict(lang: string): Promise<void> {
  await closeDb(lang);
  if (inTauri) await invoke("dict_remove", { lang });
  const versions = await dictVersions();
  delete versions[lang];
  await saveVersions(versions);
  changed();
}

/** Installed pack versions, kept in settings so the app can offer updates. */
async function dictVersions(): Promise<Record<string, string>> {
  const { store } = await import("./store");
  return (await store.getSetting<Record<string, string>>("dictVersions")) ?? {};
}
async function saveVersions(v: Record<string, string>) {
  const { store } = await import("./store");
  await store.setSetting("dictVersions", v);
}
export { dictVersions };

/** The pack's own description (name, licence, credit). */
export async function dictMeta(lang: string): Promise<Record<string, string>> {
  const rows = await select<{ k: string; v: string }>(lang, "SELECT k, v FROM meta", []);
  return Object.fromEntries(rows.map((r) => [r.k, r.v]));
}

// ---------- look-ups ----------

interface Row {
  term: string;
  id: number;
  head: string;
  reading: string | null;
  senses: string;
  rank: number;
}

const toEntry = (r: Row): Entry => ({ id: r.id, head: r.head, reading: r.reading, rank: r.rank, senses: JSON.parse(r.senses) as Entry["senses"] });

async function rowsFor(lang: string, terms: string[]): Promise<{ term: string; entry: Entry }[]> {
  const uniq = [...new Set(terms)].filter(Boolean);
  if (!uniq.length) return [];
  const out: { term: string; entry: Entry }[] = [];
  for (let i = 0; i < uniq.length; i += 500) {
    const part = uniq.slice(i, i + 500);
    const rows = await select<Row>(
      lang,
      `SELECT t.t AS term, e.id, e.head, e.reading, e.senses, e.rank FROM term t JOIN entry e ON e.id = t.id WHERE t.t IN (${part.map(() => "?").join(",")})`,
      part,
    );
    out.push(...rows.map((r) => ({ term: r.term, entry: toEntry(r) })));
  }
  return out;
}

/** Looks up the word at the start of `text` (a selection or a search). */
export async function lookup(lang: string, text: string, max = 8): Promise<Hit[]> {
  const c = candidates(lang, text);
  if (!c.length) return [];
  const hits = rankHits(lang, c, await rowsFor(lang, [...c.map((x) => x.term), ...extraTerms(c)]), max);
  // inflected forms point at their dictionary form: show that entry too
  const missing = [...new Set(hits.flatMap((h) => h.entry.senses.map((s) => s.formOf)).filter((f): f is string => !!f))].filter(
    (f) => !hits.some((h) => h.entry.head === f),
  );
  if (missing.length) {
    const seen = new Set(hits.map((h) => h.entry.id));
    for (const r of await rowsFor(lang, missing.map((m) => m.toLowerCase()))) {
      if (seen.has(r.entry.id) || r.entry.senses.every((s) => s.formOf)) continue;
      seen.add(r.entry.id);
      const from = hits.find((h) => h.entry.senses.some((s) => s.formOf?.toLowerCase() === r.term));
      hits.splice(hits.indexOf(from!) + 1, 0, { entry: r.entry, matched: from?.matched ?? r.term, reasons: ["base form"] });
    }
  }
  return hits.slice(0, max);
}

export async function charCards(lang: string, chars: string[]): Promise<CharCard[]> {
  const uniq = [...new Set(chars.filter(isHan))].slice(0, 40);
  if (!uniq.length) return [];
  const rows = await select<{ c: string; info: string | null; strokes: string | null }>(lang, `SELECT c, info, strokes FROM chr WHERE c IN (${uniq.map(() => "?").join(",")})`, uniq);
  const by = new Map(rows.map((r) => [r.c, r]));
  return uniq.flatMap((c) => {
    const r = by.get(c);
    return r ? [{ c, info: r.info ? (JSON.parse(r.info) as CharCard["info"]) : null, strokes: r.strokes ? (JSON.parse(r.strokes) as CharCard["strokes"]) : null }] : [];
  });
}

// ---------- checking a text ----------

export interface Token {
  text: string;
  start: number;
  /** "word" = found, "unknown" = a word the dictionary doesn't know, "other" = spaces, numbers, punctuation. */
  kind: "word" | "unknown" | "other";
  hit?: Hit;
}

const LETTER = /[\p{L}\p{M}]/u;
const UNSPACED = new Set(["ja", "zh", "th"]);

/** Splits a text into dictionary words (greedy longest match for languages without spaces). */
export async function analyze(lang: string, text: string): Promise<Token[]> {
  const src = text.slice(0, 4000);
  const tokens: Token[] = [];
  if (UNSPACED.has(lang)) {
    const chars = [...src];
    const offsets: number[] = [];
    let o = 0;
    for (const ch of chars) {
      offsets.push(o);
      o += ch.length;
    }
    let i = 0;
    while (i < chars.length) {
      // look ahead in batches: one query covers the next 24 positions
      const from = i;
      const span = 24;
      const cands = new Map<number, ReturnType<typeof candidates>>();
      for (let p = from; p < Math.min(chars.length, from + span); p++) if (LETTER.test(chars[p]!)) cands.set(p, candidates(lang, chars.slice(p, p + 12).join("")));
      const rows = await rowsFor(lang, [...cands.values()].flatMap((c) => [...c.map((x) => x.term), ...extraTerms(c)]));
      while (i < Math.min(chars.length, from + span)) {
        const ch = chars[i]!;
        if (!LETTER.test(ch)) {
          let j = i;
          while (j < chars.length && !LETTER.test(chars[j]!)) j++;
          tokens.push({ text: chars.slice(i, j).join(""), start: offsets[i]!, kind: "other" });
          i = j;
          continue;
        }
        const hit = rankHits(lang, cands.get(i) ?? [], rows, 1)[0];
        const len = hit ? [...hit.matched].length : 1;
        tokens.push({ text: chars.slice(i, i + len).join(""), start: offsets[i]!, kind: hit ? "word" : "unknown", ...(hit ? { hit } : {}) });
        i += len;
      }
    }
    // join runs of unknown kana/characters into one token
    return tokens.reduce<Token[]>((acc, t) => {
      const last = acc[acc.length - 1];
      if (last && last.kind === "unknown" && t.kind === "unknown") last.text += t.text;
      else acc.push(t);
      return acc;
    }, []);
  }
  const re = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu;
  const words: { text: string; start: number }[] = [];
  for (const m of src.matchAll(re)) words.push({ text: m[0], start: m.index });
  const perWord = words.map((w) => candidates(lang, w.text));
  const rows = await rowsFor(lang, perWord.flatMap((c) => [...c.map((x) => x.term), ...extraTerms(c)]));
  let at = 0;
  words.forEach((w, k) => {
    if (w.start > at) tokens.push({ text: src.slice(at, w.start), start: at, kind: "other" });
    const hit = rankHits(lang, perWord[k]!, rows, 1)[0];
    // a capitalised word inside a sentence is probably a name: don't call it unknown
    const sentenceStart = w.start === 0 || /[.!?。:]\s*$/.test(src.slice(0, w.start));
    const name = !hit && /^\p{Lu}/u.test(w.text) && !sentenceStart;
    tokens.push({ text: w.text, start: w.start, kind: hit || name ? "word" : "unknown", ...(hit ? { hit } : {}) });
    at = w.start + w.text.length;
  });
  if (at < src.length) tokens.push({ text: src.slice(at), start: at, kind: "other" });
  return tokens;
}

/** Japanese split into words with their readings, for speaking practice (needs the ja pack). */
export async function jaSpeechSegs(text: string): Promise<Seg[]> {
  const toks = await analyze("ja", text);
  return toks.flatMap((t) => {
    const r = t.kind === "word" && t.hit ? surfaceReading(t.text, t.hit.entry.head, t.hit.entry.reading) : null;
    return r ? [readingSeg(t.text, r)] : segmentPlain("ja", t.text);
  });
}

export interface GrammarIssue {
  start: number;
  end: number;
  kind: string;
  message: string;
  suggestions: string[];
}

/** English grammar and spelling, checked on this computer with Harper. */
export async function grammarCheck(text: string): Promise<GrammarIssue[]> {
  if (inTauri) return invoke<GrammarIssue[]>("grammar_check", { text });
  return [];
}
export const grammarAvailable = (lang: string) => lang === "en" && inTauri;
