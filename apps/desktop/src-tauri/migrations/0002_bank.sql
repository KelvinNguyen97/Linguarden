-- Question bank keyed by the content id of each set (packs, live generation, sample).
CREATE TABLE IF NOT EXISTS bank_sets (
  uid TEXT PRIMARY KEY,
  exam TEXT NOT NULL,
  level TEXT NOT NULL,
  type TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('pack','live','sample')),
  json TEXT NOT NULL,
  added_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS bank_sets_pick ON bank_sets(exam, level, type);

CREATE TABLE IF NOT EXISTS bank_answers (
  run_id INTEGER NOT NULL REFERENCES quiz_runs(id) ON DELETE CASCADE,
  set_uid TEXT NOT NULL,
  q_index INTEGER NOT NULL,
  choice INTEGER,
  correct INTEGER NOT NULL,
  ms INTEGER,
  answered_at TEXT NOT NULL,
  PRIMARY KEY (run_id, set_uid, q_index)
);
CREATE INDEX IF NOT EXISTS bank_answers_set ON bank_answers(set_uid);
