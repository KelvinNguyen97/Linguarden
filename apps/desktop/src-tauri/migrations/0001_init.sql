-- Linguarden initial schema (docs/SPEC.md §7, docs/EXAM_FORMATS.md §7).
-- JSON columns hold structured payloads; timestamps are ISO-8601 UTC strings.

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY,
  ui_locale TEXT NOT NULL DEFAULT 'en',
  explanation_lang TEXT NOT NULL DEFAULT 'en',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS target_languages (
  profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  lang_tag TEXT NOT NULL,
  exam TEXT,
  level TEXT,
  daily_new INTEGER NOT NULL DEFAULT 10,
  daily_reviews INTEGER NOT NULL DEFAULT 200,
  PRIMARY KEY (profile_id, lang_tag)
);

CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY,
  lang_tag TEXT NOT NULL,
  type TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  level TEXT,
  tags TEXT,
  source TEXT NOT NULL CHECK (source IN ('pack','ai','user'))
);
CREATE INDEX IF NOT EXISTS items_lang_level ON items(lang_tag, level);

CREATE TABLE IF NOT EXISTS decks (
  id INTEGER PRIMARY KEY,
  lang_tag TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('builtin','user','ai'))
);

CREATE TABLE IF NOT EXISTS deck_items (
  deck_id INTEGER NOT NULL REFERENCES decks(id) ON DELETE CASCADE,
  item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  PRIMARY KEY (deck_id, item_id)
);

CREATE TABLE IF NOT EXISTS cards (
  id INTEGER PRIMARY KEY,
  item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  template TEXT NOT NULL,
  fsrs_state_json TEXT NOT NULL,
  due_at TEXT NOT NULL,
  suspended INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS cards_due ON cards(suspended, due_at);

CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY,
  card_id INTEGER NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  grade TEXT NOT NULL CHECK (grade IN ('again','hard','good','easy')),
  answer TEXT,
  elapsed_ms INTEGER,
  reviewed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS question_sets (
  id INTEGER PRIMARY KEY,
  exam TEXT NOT NULL,
  level TEXT NOT NULL,
  type TEXT NOT NULL,
  stimulus_json TEXT,
  source TEXT NOT NULL CHECK (source IN ('pack','live')),
  model TEXT,
  prompt_version TEXT,
  verified_at TEXT,
  flagged INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS question_sets_pick ON question_sets(exam, level, type, flagged);

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY,
  set_id INTEGER NOT NULL REFERENCES question_sets(id) ON DELETE CASCADE,
  ord INTEGER NOT NULL,
  prompt_json TEXT NOT NULL,
  options_json TEXT NOT NULL,
  answer INTEGER NOT NULL,
  option_explanations_json TEXT NOT NULL,
  item_refs TEXT
);

CREATE TABLE IF NOT EXISTS audio_scripts (
  set_id INTEGER PRIMARY KEY REFERENCES question_sets(id) ON DELETE CASCADE,
  speakers_json TEXT NOT NULL,
  lines_json TEXT NOT NULL,
  question_audio_json TEXT,
  audio_path TEXT
);

CREATE TABLE IF NOT EXISTS quiz_runs (
  id INTEGER PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('quiz','listening','mock','placement','drill')),
  exam TEXT NOT NULL,
  level TEXT NOT NULL,
  n INTEGER NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS quiz_answers (
  run_id INTEGER NOT NULL REFERENCES quiz_runs(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id),
  choice INTEGER,
  correct INTEGER NOT NULL,
  ms INTEGER,
  PRIMARY KEY (run_id, question_id)
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id INTEGER PRIMARY KEY,
  lang_tag TEXT NOT NULL,
  scenario TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  corrections_json TEXT
);

CREATE TABLE IF NOT EXISTS packs (
  lang_tag TEXT NOT NULL,
  level TEXT NOT NULL,
  version TEXT NOT NULL,
  checksum TEXT NOT NULL,
  installed_at TEXT NOT NULL,
  PRIMARY KEY (lang_tag, level)
);

CREATE TABLE IF NOT EXISTS ai_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  provider TEXT NOT NULL DEFAULT 'builtin' CHECK (provider IN ('builtin','codex','claude','ollama','lmstudio','gemini_key')),
  model TEXT,
  config_json TEXT,
  key_ref TEXT
);
INSERT OR IGNORE INTO ai_settings (id, provider) VALUES (1, 'builtin');

CREATE TABLE IF NOT EXISTS ai_usage (
  date TEXT PRIMARY KEY,
  builtin_requests INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS language_checks (
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  lang_tag TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('target','explanation')),
  result TEXT NOT NULL CHECK (result IN ('supported','limited','unsupported')),
  details_json TEXT,
  checked_at TEXT NOT NULL,
  PRIMARY KEY (provider, model, lang_tag, role)
);
