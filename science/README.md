# Lone Star Science

A web app that teaches the science content standards in the Texas TEKS, one course for each grade. Grade 3 (19 TAC §112.5), Grade 4 (§112.6) and Grade 5 (§112.7) are ready. The other grades come next. Students sign in and learn. The teacher assigns work, watches progress, scores labs and downloads grades.

It was made for one classroom. It is not for sale.

## What is in it

Grade 3 has 15 modules and covers all 22 of its content standards. Grade 4 has 12 and covers all 20. Grade 5 has 14 and covers all 19. Every module has seven parts:

| Part | What the student does | 5E step |
| --- | --- | --- |
| Watch | A narrated, captioned video of about two minutes that stops for two short questions, then takes a closer look with a fair test, a common mistake or a real case | Engage |
| Explore | An interactive model with missions to finish | Explore |
| Read | Five short sections with pictures, a word list and read-aloud | Explain |
| Lab | A hands-on investigation: data table, claim, evidence, reasoning | Elaborate |
| Quiz | 8 questions, as many tries as needed, best score counts | Evaluate |
| Test | 10 questions, one try, answers shown when the teacher releases them | Evaluate |
| Final test | 12 new questions on the whole module, one try. It opens after the test. Its answers are shown separately | Evaluate |

Each course also has a final exam: 45 questions in Grade 3, 48 in Grade 4 and 56 in Grade 5. Module grades start at quiz 15%, lab 25%, test 30% and final test 30%. The teacher can change this.

**Teacher tools:** gradebook, assignments with due dates, questions for the whole class, lab scoring, results by standard, a curriculum page with the official TEKS wording, login cards to print, and grade downloads (Excel and CSV).

**Student updates:** a bell shows new work, changed due dates, scored or returned labs, and released answers. Late work is accepted and marked late.

## TEKS and STEMscopes

- The lessons, questions, labs and videos are original. They were written to the TEKS. `content/<course>/official.js` holds the official wording.
- STEMscopes is a licensed product. **None of its lessons are in this app.** Each module shows the matching scope name for its grade, taken from the state's August 2023 review ([Grade 3](https://im.tea.texas.gov/sites/default/files/2024-12/STEMscopes%20Grade%203.pdf), [Grade 4](https://im.tea.texas.gov/sites/default/files/2024-12/STEMscopes%20Grade%204.pdf), [Grade 5](https://im.tea.texas.gov/sites/default/files/2024-12/STEMscopes%20Grade%205.pdf)). The matching was done by topic, so check it against your edition. On the Curriculum page the teacher can change a name or add the link from their own account.
- This project is not endorsed by the Texas Education Agency or by STEMscopes.
- A certified teacher should review each module before using it. **Lessons** shows every answer key and lab note. Do each lab once yourself before class.

## Run it on a computer

You need Node 22.13 or newer. There is nothing to install.

```bash
cd science
npm start        # http://localhost:3000
npm test
```

The first start prints a **teacher setup code**. Choose *I am a teacher*, then *Create a teacher account*, and enter it.

| Setting | Meaning | Default |
| --- | --- | --- |
| `PORT`, `HOST` | Where it listens | `3000`, all addresses |
| `DATA_DIR` | Database and backups | `science/data` |
| `SETUP_CODE` | Your own setup code | made once, kept in `DATA_DIR/setup-code.txt` |
| `TRUST_PROXY` | Set to `1` only behind an HTTPS proxy you control | off |

## Put it on an Azure VM

The scripts make a small Ubuntu VM with HTTPS, automatic security updates and a nightly backup. SSH is not opened to the internet. The app has to be on the branch you deploy (`main` unless you set `BRANCH`).

1. Open [Azure Cloud Shell](https://shell.azure.com) and choose Bash.
2. Run this. Pick your own site name in place of `room12-science`.

   ```bash
   git clone --depth 1 --filter=blob:none --sparse https://github.com/lmtjfoundation/video.git
   cd video && git sparse-checkout set science && cd science/deploy/azure
   bash create.sh room12-science
   ```

   Everything goes in a resource group called `Sciencescope`. Set `GROUP` to use another name.

3. It prints the web address and the teacher setup code.

**Update later:** `git pull`, then `bash update.sh room12-science`

**Add your own domain later:** at your domain company, add an A record that points at the VM's public IP. Then run `bash update.sh room12-science science.yourdomain.org`. The certificate is made for you.

**Cost:** Azure bills for the VM, its disk and its public address until you delete the resource group. Check the [Azure price calculator](https://azure.microsoft.com/pricing/calculator/) for `B2als v2` first (or `B2pls v2`, the ARM version, which the script uses when Azure does not offer the first one to your account). `az group delete -n Sciencescope` deletes everything, **including student work**. Download the grades first.

**Backups:** 14 nightly copies stay in `/var/lib/science/backups` on the same VM. They protect against mistakes, not against losing the VM. Download the spreadsheet regularly and consider Azure Backup.

## Student privacy

- The app stores names, optional student IDs, sign-in times, answers and grades. It has no ads, no trackers, no outside services and asks for no student email. The read-aloud button uses the voice built into the browser. Some browser voices are processed online.
- These are education records. **Get your district's approval before you enter real students.** First name and last initial is enough.
- Passwords are stored as one-way hashes. Losing a card means printing a new one.
- **Answer keys are in this repository.** While it is public, anyone can read them. Make it private before you use the tests for grades. The Azure scripts download from a public repository, so a private one needs a deploy key added to them.

## Where things are

`content/<course>/` lessons and questions, one folder for each grade · `public/js/explore/` activities · `public/` the site · `server/` API, grading, spreadsheets · `deploy/azure/` hosting · `tools/video/` how the videos are made · `test/` tests
