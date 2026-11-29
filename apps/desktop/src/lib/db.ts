import Database from "@tauri-apps/plugin-sql";
import { inTauri } from "./native";

let db: Database | null = null;

/** Opens the local SQLite database. Migrations run on the Rust side at startup. */
export async function getDb(): Promise<Database | null> {
  if (!inTauri) return null;
  db ??= await Database.load("sqlite:linguarden.db");
  return db;
}

export async function getSetting<T>(key: string): Promise<T | undefined> {
  const d = await getDb();
  if (!d) return undefined;
  const rows = await d.select<{ value_json: string }[]>("SELECT value_json FROM settings WHERE key = $1", [key]);
  const row = rows[0];
  return row ? (JSON.parse(row.value_json) as T) : undefined;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  const d = await getDb();
  if (!d) return;
  await d.execute(
    "INSERT INTO settings (key, value_json) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json",
    [key, JSON.stringify(value)],
  );
}
