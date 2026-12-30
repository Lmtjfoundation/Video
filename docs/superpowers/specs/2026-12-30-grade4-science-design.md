# Lone Star Science: Grade 4 – design

Approved in conversation on 2026-12-30: "Start with 4th grade because my wife teaches 4th grade science and math. It's not for sale just learning purposes."

## Intent
A Grade 4 teacher in Texas gets a complete, truthful science course her students can log in to, and a gradebook she can export. Later grades reuse the same app. Not commercial.

## Goals
- Every Grade 4 content expectation in 19 TAC §112.6(b)(6)–(13) is taught, practiced in a lab, and tested.
- 12 modules. Each has a narrated, captioned MP4 video, a reading, a hands-on lab, a quiz and a test. One final exam.
- Student login and teacher (admin) login. Teacher sees progress live, grades labs, overrides any grade, reopens tests.
- Gradebook download as XLSX and CSV, for uploading to a district system.

## Non-goals (for now)
- Other grades, and math. The data model has a `course` field so they can be added as content only.
- Copying STEMscopes. Its content is copyrighted. Lessons are original and follow the public 5E teaching model.
- Automatic sync with a district gradebook.

## Anti-goals
- Wrong science, or a claim of state or STEMscopes endorsement.
- An answer key a student can find in the browser.
- Collecting more about children than a display name.

## Rules
- Login: class code + username + password (words) or a four-picture PIN. Teacher sign-up needs a setup code.
- Quiz: unlimited tries, best score counts, answers explained afterwards.
- Test: opens after the quiz is submitted once; one try; teacher can reopen. Answers stay hidden until the teacher releases them.
- Final exam: opens when the teacher opens it; one try.
- Lab: saved as a draft, then submitted; four-part rubric, 0–4 points each; can be returned for revision.
- Module grade: quiz 20%, lab 30%, test 50% (editable). Work without a score is left out of the average, and shown as missing.
- Course grade: module average 80%, final 20% (editable).
- An override needs a note, and the original score is kept.
- TEKS are cited by code and paraphrased.

## Approaches considered
1. **Zero-dependency Node 22 server with SQLite, plain-JavaScript front end (chosen).** One command to run, one file to back up, runs on any host or on a classroom laptop.
2. Next.js + hosted Postgres. More moving parts and accounts for a one-classroom app.
3. Google Classroom / Forms. No single gradebook by standard, and answer keys and labs are awkward.

## Left to the builder
Visual design, module boundaries, file layout.

## Added after approval

- **Explore**: a sixth part in every module, an interactive model with missions. Finishing is recorded but not graded.
- **Stop and think**: each video stops twice for a short question. Not graded.
- **Ask the class**: the teacher shows a question, students vote on their own devices, talk, and can vote again. No names or rankings are shown.
- **Assignments**: the teacher assigns any parts of a module, or the final, with a due date. Students see a list, due labels and updates. Late work is accepted and marked.
- **Curriculum page**: the official wording of each standard and where it is taught and tested. The teacher can link each module to a scope in their own STEMscopes account.
- **Hosting**: an Azure VM behind Caddy, with a domain added later.
