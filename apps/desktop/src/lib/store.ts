/**
 * Local data. In the desktop app it lives in SQLite (src-tauri/migrations); in a plain browser
 * (UI previews) an in-memory store with the same interface is used.
 */
import type { StoredSet } from "@linguarden/content";
import { createScheduler, type Card, type ReviewGrade } from "@linguarden/core";
import { getDb } from "./db";
import { inTauri } from "./platform";

export type SetSource = "pack" | "live" | "sample";
export interface BankSet extends StoredSet {
  source: SetSource;
}
export type RunKind = "quiz" | "listening" | "drill" | "mock" | "placement";

export interface AnswerRecord {
  setUid: string;
  qIndex: number;
  choice: number | null;
  correct: boolean;
  ms: number;
}

export interface RunSummary {
  id: number;
  kind: RunKind;
  level: string;
  n: number;
  correct: number;
  startedAt: string;
}

export interface ReviewCard {
  id: number;
  word: string;
  reading: string | null;
  context: string;
  note: string;
  card: Card;
}

export interface TypeStat {
  type: string;
  level: string;
  answered: number;
  correct: number;
}

export interface ChatMessage {
  id: number;
  role: "learner" | "tutor";
  content: string;
  extra: unknown;
}
export interface ChatSession {
  id: number;
  lang: string;
  scenario: string;
  createdAt: string;
}

export interface Stats {
  questionsAnswered: number;
  accuracy: number | null;
  streakDays: number;
  dueReviews: number;
  stages: Record<"seed" | "sprout" | "leaf" | "bloom", number>;
}

export interface Store {
  addSets(sets: StoredSet[], source: SetSource): Promise<number>;
  sets(exam: string, level: string): Promise<BankSet[]>;
  /** set uid → times answered */
  answeredCounts(): Promise<Map<string, number>>;
  startRun(kind: RunKind, exam: string, level: string, n: number): Promise<number>;
  saveAnswer(runId: number, a: AnswerRecord): Promise<void>;
  finishRun(runId: number): Promise<void>;
  recentRuns(limit: number): Promise<RunSummary[]>;
  typeStats(): Promise<TypeStat[]>;
  addReview(word: string, reading: string | null, context: string, note: string): Promise<boolean>;
  dueReviews(now: Date): Promise<ReviewCard[]>;
  allReviews(): Promise<ReviewCard[]>;
  saveReview(id: number, card: Card, grade: ReviewGrade): Promise<void>;
  createChat(lang: string, scenario: string): Promise<number>;
  addChatMessage(sessionId: number, role: "learner" | "tutor", content: string, extra?: unknown): Promise<void>;
  chatMessages(sessionId: number): Promise<ChatMessage[]>;
  recentChats(lang: string, limit: number): Promise<ChatSession[]>;
  usage(date: string): Promise<number>;
  addUsage(date: string): Promise<number>;
  getSetting<T>(key: string): Promise<T | undefined>;
  setSetting(key: string, value: unknown): Promise<void>;
  exportAll(): Promise<object>;
  importAll(data: object): Promise<void>;
}

const nowIso = () => new Date().toISOString();
export const today = () => new Date().toLocaleDateString("sv"); // YYYY-MM-DD in local time

function streak(days: Set<string>): number {
  let n = 0;
  const d = new Date();
  if (!days.has(d.toLocaleDateString("sv"))) d.setDate(d.getDate() - 1); // today not done yet: count from yesterday
  while (days.has(d.toLocaleDateString("sv"))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function stageOf(card: Card): keyof Stats["stages"] {
  if (card.reps === 0) return "seed";
  if (card.stability < 7) return "sprout";
  if (card.stability < 21) return "leaf";
  return "bloom";
}

function reviveCard(json: string): Card {
  const c = JSON.parse(json) as Card & { due: string; last_review?: string };
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined } as Card;
}

// ---------------------------------------------------------------- memory store (browser previews)

class MemoryStore implements Store {
  bank = new Map<string, BankSet>();
  runs: (RunSummary & { finished: boolean })[] = [];
  answers: (AnswerRecord & { runId: number; at: string })[] = [];
  reviews: ReviewCard[] = [];
  usageByDay = new Map<string, number>();
  chats: ChatSession[] = [];
  chatMsgs: (ChatMessage & { sessionId: number })[] = [];
  settings = new Map<string, unknown>();

  async addSets(sets: StoredSet[], source: SetSource) {
    let n = 0;
    for (const s of sets) if (!this.bank.has(s.id)) (this.bank.set(s.id, { ...s, source }), n++);
    return n;
  }
  async sets(exam: string, level: string) {
    return [...this.bank.values()].filter((s) => s.exam === exam && s.level === level);
  }
  async answeredCounts() {
    const m = new Map<string, number>();
    for (const a of this.answers) if (a.qIndex === 0 && a.choice !== null) m.set(a.setUid, (m.get(a.setUid) ?? 0) + 1);
    return m;
  }
  async startRun(kind: RunKind, _exam: string, level: string, n: number) {
    const id = this.runs.length + 1;
    this.runs.push({ id, kind, level, n, correct: 0, startedAt: nowIso(), finished: false });
    return id;
  }
  async saveAnswer(runId: number, a: AnswerRecord) {
    this.answers.push({ ...a, runId, at: nowIso() });
    const r = this.runs.find((x) => x.id === runId);
    if (r && a.correct) r.correct++;
  }
  async finishRun(runId: number) {
    const r = this.runs.find((x) => x.id === runId);
    if (r) r.finished = true;
  }
  async recentRuns(limit: number) {
    return this.runs.filter((r) => r.finished).slice(-limit).reverse();
  }
  async typeStats() {
    const m = new Map<string, TypeStat>();
    for (const a of this.answers) {
      const set = this.bank.get(a.setUid);
      if (!set || a.choice === null) continue;
      const k = `${set.type}|${set.level}`;
      const t = m.get(k) ?? { type: set.type, level: set.level, answered: 0, correct: 0 };
      t.answered++;
      if (a.correct) t.correct++;
      m.set(k, t);
    }
    return [...m.values()];
  }
  async addReview(word: string, reading: string | null, context: string, note: string) {
    if (this.reviews.some((r) => r.word === word)) return false;
    this.reviews.push({ id: this.reviews.length + 1, word, reading, context, note, card: createScheduler().newCard() });
    return true;
  }
  async dueReviews(now: Date) {
    return this.reviews.filter((r) => r.card.due <= now);
  }
  async allReviews() {
    return this.reviews;
  }
  async saveReview(id: number, card: Card) {
    const r = this.reviews.find((x) => x.id === id);
    if (r) r.card = card;
  }
  async createChat(lang: string, scenario: string) {
    const id = this.chats.length + 1;
    this.chats.push({ id, lang, scenario, createdAt: nowIso() });
    return id;
  }
  async addChatMessage(sessionId: number, role: "learner" | "tutor", content: string, extra?: unknown) {
    this.chatMsgs.push({ id: this.chatMsgs.length + 1, sessionId, role, content, extra: extra ?? null });
  }
  async chatMessages(sessionId: number) {
    return this.chatMsgs.filter((m) => m.sessionId === sessionId);
  }
  async recentChats(lang: string, limit: number) {
    return this.chats.filter((c) => c.lang === lang).slice(-limit).reverse();
  }
  async usage(date: string) {
    return this.usageByDay.get(date) ?? 0;
  }
  async addUsage(date: string) {
    const n = (this.usageByDay.get(date) ?? 0) + 1;
    this.usageByDay.set(date, n);
    return n;
  }
  async getSetting<T>(key: string) {
    return this.settings.get(key) as T | undefined;
  }
  async setSetting(key: string, value: unknown) {
    this.settings.set(key, value);
  }
  async exportAll() {
    return { format: 1, runs: this.runs, answers: this.answers, reviews: this.reviews, settings: [...this.settings] };
  }
  async importAll() {}
}

// ---------------------------------------------------------------- SQLite store (desktop app)

class SqlStore implements Store {
  private async db() {
    const d = await getDb();
    if (!d) throw new Error("database unavailable");
    return d;
  }
  async addSets(sets: StoredSet[], source: SetSource) {
    const d = await this.db();
    let n = 0;
    for (const s of sets) {
      const r = await d.execute(
        "INSERT OR IGNORE INTO bank_sets (uid, exam, level, type, source, json, added_at) VALUES ($1,$2,$3,$4,$5,$6,$7)",
        [s.id, s.exam, s.level, s.type, source, JSON.stringify(s), nowIso()],
      );
      n += r.rowsAffected;
    }
    return n;
  }
  async sets(exam: string, level: string) {
    const rows = await (await this.db()).select<{ json: string; source: SetSource }[]>("SELECT json, source FROM bank_sets WHERE exam = $1 AND level = $2", [exam, level]);
    return rows.map((r) => ({ ...(JSON.parse(r.json) as StoredSet), source: r.source }));
  }
  async answeredCounts() {
    const rows = await (await this.db()).select<{ set_uid: string; n: number }[]>("SELECT set_uid, COUNT(*) AS n FROM bank_answers WHERE q_index = 0 AND choice IS NOT NULL GROUP BY set_uid");
    return new Map(rows.map((r) => [r.set_uid, r.n]));
  }
  async startRun(kind: RunKind, exam: string, level: string, n: number) {
    const r = await (await this.db()).execute("INSERT INTO quiz_runs (kind, exam, level, n, started_at) VALUES ($1,$2,$3,$4,$5)", [kind, exam, level, n, nowIso()]);
    return r.lastInsertId ?? 0;
  }
  async saveAnswer(runId: number, a: AnswerRecord) {
    await (await this.db()).execute(
      "INSERT OR REPLACE INTO bank_answers (run_id, set_uid, q_index, choice, correct, ms, answered_at) VALUES ($1,$2,$3,$4,$5,$6,$7)",
      [runId, a.setUid, a.qIndex, a.choice, a.correct ? 1 : 0, a.ms, nowIso()],
    );
  }
  async finishRun(runId: number) {
    await (await this.db()).execute("UPDATE quiz_runs SET finished_at = $1 WHERE id = $2", [nowIso(), runId]);
  }
  async recentRuns(limit: number) {
    const rows = await (await this.db()).select<{ id: number; kind: RunKind; level: string; n: number; correct: number; started_at: string }[]>(
      `SELECT r.id, r.kind, r.level, r.n, r.started_at, COALESCE(SUM(a.correct), 0) AS correct
       FROM quiz_runs r LEFT JOIN bank_answers a ON a.run_id = r.id
       WHERE r.finished_at IS NOT NULL GROUP BY r.id ORDER BY r.id DESC LIMIT $1`,
      [limit],
    );
    return rows.map((r) => ({ id: r.id, kind: r.kind, level: r.level, n: r.n, correct: r.correct, startedAt: r.started_at }));
  }
  async typeStats() {
    const rows = await (await this.db()).select<{ type: string; level: string; answered: number; correct: number }[]>(
      "SELECT s.type, s.level, COUNT(*) AS answered, SUM(a.correct) AS correct FROM bank_answers a JOIN bank_sets s ON s.uid = a.set_uid WHERE a.choice IS NOT NULL GROUP BY s.type, s.level",
    );
    return rows.map((r) => ({ ...r, correct: r.correct ?? 0 }));
  }
  async addReview(word: string, reading: string | null, context: string, note: string) {
    const d = await this.db();
    const exists = await d.select<{ id: number }[]>("SELECT id FROM items WHERE lang_tag = 'ja' AND type = 'review' AND json_extract(payload_json, '$.word') = $1", [word]);
    if (exists.length) return false;
    const item = await d.execute("INSERT INTO items (lang_tag, type, payload_json, source) VALUES ('ja', 'review', $1, 'user')", [JSON.stringify({ word, reading, context, note })]);
    const card = createScheduler().newCard();
    await d.execute("INSERT INTO cards (item_id, template, fsrs_state_json, due_at) VALUES ($1, 'word', $2, $3)", [item.lastInsertId, JSON.stringify(card), card.due.toISOString()]);
    return true;
  }
  private async reviewRows(where: string, params: unknown[]) {
    const rows = await (await this.db()).select<{ id: number; payload_json: string; fsrs_state_json: string }[]>(
      `SELECT c.id, i.payload_json, c.fsrs_state_json FROM cards c JOIN items i ON i.id = c.item_id WHERE c.suspended = 0 ${where} ORDER BY c.due_at`,
      params,
    );
    return rows.map((r) => {
      const p = JSON.parse(r.payload_json) as { word: string; reading: string | null; context: string; note: string };
      return { id: r.id, ...p, card: reviveCard(r.fsrs_state_json) };
    });
  }
  dueReviews(now: Date) {
    return this.reviewRows("AND c.due_at <= $1", [now.toISOString()]);
  }
  allReviews() {
    return this.reviewRows("", []);
  }
  async saveReview(id: number, card: Card, grade: ReviewGrade) {
    const d = await this.db();
    await d.execute("UPDATE cards SET fsrs_state_json = $1, due_at = $2 WHERE id = $3", [JSON.stringify(card), card.due.toISOString(), id]);
    await d.execute("INSERT INTO reviews (card_id, grade, reviewed_at) VALUES ($1, $2, $3)", [id, grade, nowIso()]);
  }
  async createChat(lang: string, scenario: string) {
    const r = await (await this.db()).execute("INSERT INTO chat_sessions (lang_tag, scenario, created_at) VALUES ($1, $2, $3)", [lang, scenario, nowIso()]);
    return r.lastInsertId ?? 0;
  }
  async addChatMessage(sessionId: number, role: "learner" | "tutor", content: string, extra?: unknown) {
    await (await this.db()).execute("INSERT INTO chat_messages (session_id, role, content, corrections_json) VALUES ($1, $2, $3, $4)", [sessionId, role, content, extra === undefined ? null : JSON.stringify(extra)]);
  }
  async chatMessages(sessionId: number) {
    const rows = await (await this.db()).select<{ id: number; role: "learner" | "tutor"; content: string; corrections_json: string | null }[]>("SELECT id, role, content, corrections_json FROM chat_messages WHERE session_id = $1 ORDER BY id", [sessionId]);
    return rows.map((r) => ({ id: r.id, role: r.role, content: r.content, extra: r.corrections_json ? JSON.parse(r.corrections_json) : null }));
  }
  async recentChats(lang: string, limit: number) {
    const rows = await (await this.db()).select<{ id: number; lang_tag: string; scenario: string; created_at: string }[]>("SELECT id, lang_tag, scenario, created_at FROM chat_sessions WHERE lang_tag = $1 ORDER BY id DESC LIMIT $2", [lang, limit]);
    return rows.map((r) => ({ id: r.id, lang: r.lang_tag, scenario: r.scenario, createdAt: r.created_at }));
  }
  async usage(date: string) {
    const rows = await (await this.db()).select<{ builtin_requests: number }[]>("SELECT builtin_requests FROM ai_usage WHERE date = $1", [date]);
    return rows[0]?.builtin_requests ?? 0;
  }
  async addUsage(date: string) {
    const d = await this.db();
    await d.execute("INSERT INTO ai_usage (date, builtin_requests) VALUES ($1, 1) ON CONFLICT(date) DO UPDATE SET builtin_requests = builtin_requests + 1", [date]);
    return this.usage(date);
  }
  async getSetting<T>(key: string) {
    const rows = await (await this.db()).select<{ value_json: string }[]>("SELECT value_json FROM settings WHERE key = $1", [key]);
    return rows[0] ? (JSON.parse(rows[0].value_json) as T) : undefined;
  }
  async setSetting(key: string, value: unknown) {
    await (await this.db()).execute(
      "INSERT INTO settings (key, value_json) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json",
      [key, JSON.stringify(value)],
    );
  }
  async exportAll() {
    const d = await this.db();
    const tables = ["settings", "quiz_runs", "bank_answers", "items", "cards", "reviews", "ai_usage", "chat_sessions", "chat_messages"];
    const out: Record<string, unknown[]> = {};
    for (const t of tables) out[t] = await d.select(`SELECT * FROM ${t}`);
    return { format: 1, app: "linguarden", exportedAt: nowIso(), tables: out };
  }
  async importAll(data: object) {
    const d = await this.db();
    const tables = (data as { tables?: Record<string, Record<string, unknown>[]> }).tables;
    if (!tables) throw new Error("Not a Linguarden backup file");
    const allowed = ["settings", "quiz_runs", "bank_answers", "items", "cards", "reviews", "ai_usage", "chat_sessions", "chat_messages"];
    for (const t of allowed) {
      for (const row of tables[t] ?? []) {
        const cols = Object.keys(row).filter((c) => /^[a-z_]+$/.test(c));
        if (!cols.length) continue;
        await d.execute(`INSERT OR REPLACE INTO ${t} (${cols.join(",")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")})`, cols.map((c) => row[c]));
      }
    }
  }
}

export const store: Store = inTauri ? new SqlStore() : new MemoryStore();

export async function stats(): Promise<Stats> {
  const runs = await store.recentRuns(1000);
  const answered = runs.reduce((n, r) => n + r.n, 0);
  const correct = runs.reduce((n, r) => n + r.correct, 0);
  const reviews = await store.allReviews();
  const stages = { seed: 0, sprout: 0, leaf: 0, bloom: 0 };
  for (const r of reviews) stages[stageOf(r.card)]++;
  const due = reviews.filter((r) => r.card.due <= new Date()).length;
  return {
    questionsAnswered: answered,
    accuracy: answered ? correct / answered : null,
    streakDays: streak(new Set(runs.map((r) => new Date(r.startedAt).toLocaleDateString("sv")))),
    dueReviews: due,
    stages,
  };
}
