// Writes a copy of the database to DATA_DIR/backups and keeps the newest 14. Safe while the site is running.
import { mkdir, readdir, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const data = resolve(process.env.DATA_DIR ?? join(import.meta.dirname, '../data')), dir = join(data, 'backups'); await mkdir(dir, { recursive: true, mode: 0o700 });
const file = join(dir, `science-${new Date().toISOString().replace(/[:.]/g, '-')}.db`), db = new DatabaseSync(join(data, 'science.db'));
db.prepare('VACUUM INTO ?').run(file); db.close();
const copy = new DatabaseSync(file, { readOnly: true }), ok = copy.prepare('PRAGMA integrity_check').get().integrity_check; copy.close(); if (ok !== 'ok') throw new Error(`The copy is damaged: ${ok}`);
for (const old of (await readdir(dir)).filter(f => /^science-.*\.db$/.test(f)).sort().slice(0, -14)) await rm(join(dir, old));
console.log(`Saved ${file}`);
