# Lone Star Science Implementation Plan

> Executed natively in one session with superpowers:executing-plans conventions.

**Goal:** A full-stack Grade 4 science course with student and teacher logins, 12 TEKS-aligned modules and an exportable gradebook.

**Architecture:** `science/server` (node:http + node:sqlite) owns accounts, attempts, answer keys and grades. `science/content/grade4` holds lessons as JS modules. `science/public` is a plain ES-module single-page app. `science/tools` renders the MP4 lessons from canvas scenes and offline speech.

**Tech Stack:** Node ≥ 22.13, no runtime dependencies. Playwright + ffmpeg only for rendering videos.

**Spec:** `docs/superpowers/specs/2026-12-30-grade4-science-design.md`

## Global Constraints
- No answer key, `correct` flag or explanation is sent before an attempt is submitted.
- Minimum student data: display name, username, optional local ID.
- Every question carries a TEKS code that exists in `content/grade4/teks.js`.

## Review Focus
1. Two tabs submit the same test → one graded attempt, no error page.
2. Refresh or lost Wi-Fi in a test → answers already chosen are still there.
3. A teacher requests another teacher's class or student → 404.
4. A student name starting with `=` in an export → plain text, not a formula.
5. A whole class on one school IP logs in with some typos → only the mistyped account is slowed.

## Tasks
- [ ] 1. `server/db.js`, `server/auth.js`: schema, scrypt passwords, sessions, lockout. Test: `test/auth.test.js`
- [ ] 2. `content/grade4/*`: standards, 12 modules, final exam. Test: `test/content.test.js` (every TEKS code covered by reading, lab, quiz, test; unique options; counts)
- [ ] 3. `server/grading.js`, `server/api.js`: attempts, labs, gradebook. Test: `test/api.test.js`, including Review Focus 1–3 and 5
- [ ] 4. `server/xlsx.js`: XLSX and CSV export. Test: `test/export.test.js`, including Review Focus 4
- [ ] 5. `tools/video/*`: scene engine, narration, captions, MP4s, figures
- [ ] 6. `public/*`: student and teacher screens, checked in a real browser at phone, Chromebook and desktop widths
- [ ] 7. README, Dockerfile, final verification
