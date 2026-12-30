// Shared by the tests: a real server on a spare port with an empty database in memory.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { openDb } from '../server/db.js';
import { createApp } from '../server/index.js';
import { questionsFor } from '../content/grade4/index.js';

export async function setup(t, options = {}) {
  const db = openDb(), server = createApp({ db, setupCode: 'SETUP', ...options }).listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); db.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const client = () => {
    let cookie = '';
    const call = async (method, path, body, headers = {}) => {
      const r = await fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' && { 'content-type': 'application/json' }), ...headers }, body: method === 'GET' ? undefined : JSON.stringify(body ?? {}) });
      const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
      const type = r.headers.get('content-type') ?? ''; return { status: r.status, headers: r.headers, body: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
    };
    return { get: p => call('GET', p), post: (p, b, h) => call('POST', p, b, h), put: (p, b) => call('PUT', p, b), patch: (p, b) => call('PATCH', p, b), del: (p, b) => call('DELETE', p, b), cookie: () => cookie };
  };
  const teacher = async (username = 'teach') => { const c = client(), r = await c.post('/api/signup', { setupCode: 'SETUP', name: 'Teacher', username, password: 'long-enough-pw' }); assert.equal(r.status, 200); return c; };
  const roster = async (tc, names = ['Ava'], kind = 'words') => {
    const cls = (await tc.post('/api/t/classes', { name: 'Room 12' })).body, { cards } = (await tc.post(`/api/t/classes/${cls.id}/students`, { students: names.map(name => ({ name })), kind })).body;
    return { cls, cards };
  };
  const student = async (cls, card) => { const c = client(), r = await c.post('/api/login', { role: 'student', classCode: cls.code, username: card.username, secret: card.secret }); assert.equal(r.status, 200, JSON.stringify(r.body)); return c; };
  return { db, base, client, teacher, roster, student };
}
/** Right answers for an open attempt, found by matching choice text with the course. */
export const solve = (a, moduleId, kind) => a.questions.map(q => { const src = questionsFor(moduleId, kind).find(s => s.stem === q.stem && s.choices.every(c => q.choices.includes(c))); return src.correct.map(i => q.choices.indexOf(src.choices[i])); });
export const finish = async (s, moduleId, kind, answers) => { const a = (await s.post(`/api/modules/${moduleId}/attempts`, { kind })).body; return (await s.post(`/api/attempts/${a.id}/submit`, { answers: answers ?? solve(a, moduleId, kind) })).body; };
