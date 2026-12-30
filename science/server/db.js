import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS teachers (id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE, hash TEXT NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS classes (id INTEGER PRIMARY KEY, teacher_id INTEGER NOT NULL REFERENCES teachers ON DELETE CASCADE, course TEXT NOT NULL DEFAULT 'grade4', name TEXT NOT NULL, code TEXT NOT NULL UNIQUE COLLATE NOCASE, settings TEXT NOT NULL DEFAULT '{}', created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS students (id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes ON DELETE CASCADE, name TEXT NOT NULL, username TEXT NOT NULL COLLATE NOCASE, local_id TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, hash TEXT NOT NULL, last_active TEXT, created TEXT NOT NULL, UNIQUE (class_id, username));
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, role TEXT NOT NULL, user_id INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS progress (student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, module_id TEXT NOT NULL, video REAL NOT NULL DEFAULT 0, reading INTEGER NOT NULL DEFAULT 0, explore INTEGER NOT NULL DEFAULT 0, video_at TEXT, reading_at TEXT, explore_at TEXT, PRIMARY KEY (student_id, module_id));
CREATE TABLE IF NOT EXISTS attempts (id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, module_id TEXT NOT NULL, kind TEXT NOT NULL, paper TEXT NOT NULL, answers TEXT NOT NULL DEFAULT '[]', state TEXT NOT NULL DEFAULT 'open', void INTEGER NOT NULL DEFAULT 0, points REAL, max REAL, marks TEXT, started TEXT NOT NULL, submitted TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_quiz ON attempts (student_id, module_id) WHERE kind = 'quiz' AND state = 'open' AND void = 0;
CREATE UNIQUE INDEX IF NOT EXISTS one_test ON attempts (student_id, module_id, kind) WHERE kind <> 'quiz' AND void = 0;
CREATE TABLE IF NOT EXISTS labs (student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, module_id TEXT NOT NULL, data TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'draft', rubric TEXT, feedback TEXT NOT NULL DEFAULT '', submitted TEXT, first_submitted TEXT, scored TEXT, PRIMARY KEY (student_id, module_id));
CREATE TABLE IF NOT EXISTS overrides (student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, module_id TEXT NOT NULL, kind TEXT NOT NULL, score REAL NOT NULL, note TEXT NOT NULL, set_at TEXT NOT NULL, PRIMARY KEY (student_id, module_id, kind));
CREATE TABLE IF NOT EXISTS assignments (id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL REFERENCES classes ON DELETE CASCADE, module_id TEXT NOT NULL, kind TEXT NOT NULL, due TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created TEXT NOT NULL, UNIQUE (class_id, module_id, kind));
CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, type TEXT NOT NULL, data TEXT NOT NULL, created TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS live (id INTEGER PRIMARY KEY, class_id INTEGER NOT NULL UNIQUE REFERENCES classes ON DELETE CASCADE, module_id TEXT NOT NULL, question INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'open', round INTEGER NOT NULL DEFAULT 1, started TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS live_answers (live_id INTEGER NOT NULL REFERENCES live ON DELETE CASCADE, student_id INTEGER NOT NULL REFERENCES students ON DELETE CASCADE, round INTEGER NOT NULL, choice INTEGER NOT NULL, PRIMARY KEY (live_id, student_id, round));
CREATE INDEX IF NOT EXISTS notices_by_student ON notices (student_id, id);
CREATE INDEX IF NOT EXISTS attempts_by_student ON attempts (student_id);
`;

/** Open the database. `one`, `all` and `run` take SQL and its values. */
export function openDb(file = ':memory:') {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 4000;');
  raw.exec(SCHEMA);
  const cache = new Map(), stmt = sql => cache.get(sql) ?? (cache.set(sql, raw.prepare(sql)), cache.get(sql));
  return {
    one: (sql, ...v) => stmt(sql).get(...v),
    all: (sql, ...v) => stmt(sql).all(...v),
    run: (sql, ...v) => stmt(sql).run(...v),
    tx(fn) { raw.exec('BEGIN IMMEDIATE'); try { const r = fn(); raw.exec('COMMIT'); return r; } catch (e) { raw.exec('ROLLBACK'); throw e; } },
    close: () => raw.close(),
  };
}
