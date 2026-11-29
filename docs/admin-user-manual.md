# ACOPS admin user manual

For the team members who run ACOPS as admins. It covers the 13 admin pages as they work on `main` on 2026-11-29. On-screen labels are in **bold**.

Every admin page reads and writes the real database. Every change is recorded in the audit log, with who made it and what changed.

## 1. Getting started

### Your account

Each team member has a seeded admin account. The account is locked until you set a password, once, on your own machine (in the `backend` folder):

```bash
npm run user:reset-password -- --username <your username>
```

On PowerShell: `node src/cli/reset-staff-password.js --username <your username>`.

The command asks for the new password at a hidden prompt.

| Person | Username |
|---|---|
| Omar | `mora22t` |
| Hamza | `hamzasalah` |
| Kamel | `kamelwalid` |
| Ayman | `aymanessam` |
| Abdelrahman | `abdelrahmanbassem` |

Usernames are not case-sensitive (they are stored in lower case).

### Signing in and out

- Open the app at `http://localhost:5173`, not `127.0.0.1`: the sign-in cookie only works on `localhost`.
- Sign in with your username and password. A session lasts 8 hours.
- **Sign out** is in the account menu at the top right. It ends the session on the server and returns you to the sign-in page.
- If your session ends while you work (it expired, you signed out in another tab, or your password was changed), the app shows a "Sign in to continue" page. After you sign in, it takes you back to the page you were on.

### Navigation, language and theme

- The admin menu, in order: **Dashboard**, **Users**, **University data**, **Courses**, **Programs**, **Study plans**, **Bylaws**, **Credit limits**, **Grade scales**, **Terms**, **Imports**, **Data gaps**, **Audit**. On a phone the menu opens from the menu button.
- The **EN / ع** button switches between English and Arabic (right to left). The sun/moon button switches between light and dark.
- While you are signed in, both choices are also saved to your account, so another browser starts with them. A choice made in this browser always wins over the saved one.

### Rules that apply to every page

- **Nothing is guessed.** When the database has no source for a value, the page shows "—". It never shows 0 or a made-up value.
- **The two bylaws are separate.** Each course, program, grade scale and credit limit belongs to one bylaw. Old and 2025 records are never merged or converted.
- **Seeds win on seeded columns.** Running `npm run db:seed` resets the columns the seed files write. An edit you make to a seeded value (for example a course title) comes back to the seeded value. Columns the seeds do not write keep your edits.

## 2. Dashboard

What it shows:

- Active users by role.
- Courses per bylaw.
- Open data gaps by category.
- A status row for each reference area (bylaws, credit limits, grade scales, plans and so on).

It is read only.

Limits: the last import is always empty, because imports run from the command line (see **Imports**). Gap severity is "—" unless an admin set it on the gap.

## 3. Users

For managing staff accounts: coordinators, advisors and admins. Students create their own accounts at sign-up with their university ID.

**To add a staff account:**

1. Choose **Provision identity**.
2. Enter the username (lower case, used to sign in), the full name and the role. The staff code is optional (for example `FAC-104`).
3. Choose **Provision**.
4. The app shows a temporary password once. Copy it and give it to the person. Only its hash is stored, so it cannot be shown again.

**To edit an account:** open the row's **Actions** menu and choose **Edit details**.

**To deactivate or reactivate an account:** in the row's **Actions** menu, choose **Deactivate** (or **Reactivate**) and confirm. Deactivating:

- ends all of that person's sessions at once;
- stops them from signing in or approving decisions until they are reactivated.

What the server refuses:

- deactivating yourself;
- changing your own role;
- a username that is already taken.

Not available: **Export roster** is disabled. Passwords are never displayed. To reset a lost staff password, use `npm run user:reset-password -- --username <name>`.

## 4. University data

Shows the loaded registration data:

- the student and record counts;
- the registration rows, each with a data check:
  - **Result not resolved yet**: the file has no final result for the attempt;
  - the file's label does not match the stored outcome.

Open a row to see its audit detail.

Not available yet:

- The faculty roster and the snapshot list are empty: there are no tables for them.
- **Initiate snapshot ingestion** answers "not available".

Student data is loaded once with `npm run db:import` (see BRIEF §4).

## 5. Courses

The course catalog of both bylaws, with each course's components (lecture, tutorial, lab) and its prerequisite rules.

**To add a course:**

1. Choose **Define course record**.
2. Enter the bylaw, the code (unique within the bylaw, for example `CSCI 207`; stored in upper case), the title, the credit hours and the source reference.
3. Tick each component the course has and enter its weekly contact hours.
4. Choose **Create course**.

A course never moves to another bylaw. A shared code gets one row per bylaw.

**To edit or deactivate a course:** use the row's **Actions** menu: **View details**, **Edit course**, **Deactivate** or **Reactivate**.

**Prerequisite rules:**

- In **Stored prerequisite rules**, rules in the same group are all required (AND). Different groups are alternatives (OR).
- **To add one:** choose **Add requisite**, pick the requirement and the group, and save. The requirement must belong to the same bylaw.
- **To remove one:** choose the rule's remove action and confirm with **Remove requisite**. Eligibility checks and forecasts use the change immediately.

## 6. Programs

Degree programs grouped by bylaw, each with its tracks.

**To add a program:**

1. Choose **New program**.
2. Enter the bylaw, the code (unique within the bylaw, for example `CS`), the name and the source reference.
3. Choose **Create program**.

The same degree under two bylaws is two rows.

**To add a track:**

1. Choose **Add track** on a program, or **Register new track**.
2. Enter the code (lower case, unique within the program, for example `big_data`), the name and an optional one-line description.
3. Choose **Register track**.

A new track starts as planned. Its status can be set to active, inactive or planned with **Edit**.

Limits: the degree name and the credit split are "—" (no source). Graduation credits come from the program's bylaw.

## 7. Study plans

The official study-plan sheets (templates) and their term-by-term slots. The forecast reads these slots, so change them only from a verified source.

- The list shows each template's bylaw, track, English and math path, slot count, credits and status. A status of "has gaps" means an open data gap affects that bylaw's plans.
- **To view a sheet:** open its row. The **Term sequencing matrix** shows years 1-4 by fall and spring, plus summer where the sheet has summer slots.

**To add a slot:**

1. Choose **Add slot** (or the add button on a term).
2. Choose exactly one course or one elective pool, from the plan's bylaw.
3. Enter the position and the source reference: the sheet and cell, for example `Math_ENGL1_Media, year 2 fall, row 3`.
4. Choose **Add slot**.

Two slots cannot share a position in the same term.

**To change or remove a slot:** use the slot's **Edit slot** or **Remove slot**. Removing a slot changes what forecasts read for that template.

Limits:

- An elective slot whose courses have different credits shows **CH varies** and is not counted in the totals.
- 2025 templates show as blocked where no sheet exists.

## 8. Bylaws

The stored bylaws: pass mark, final-exam minimum, graduation credits, training credits outside the GPA, status and first cohort. **Comparative regulatory specifications** shows the bylaws side by side. "Not stated" means the article gives no number.

**To add a bylaw:**

1. Choose **New bylaw**.
2. Enter the code (lower case letters, digits and `_`, for example `bylaw_2025`), the name and the numbers exactly as the PDF states them.
3. Leave optional values empty when the bylaw does not state them.
4. Choose **Create bylaw**.

New bylaws start as drafts.

**To edit a bylaw:** choose **Edit bylaw**. The code cannot change.

**To delete a bylaw:** this only works when nothing refers to it (no courses, programs, rules or students). Otherwise the app says **This bylaw is still in use**; use **Retire instead** to keep the history.

## 9. Credit limits

The term credit maximums and minimums of each bylaw, with the CGPA band each applies to. Rules are checked in priority order (lower first), and the first match wins.

**To add a rule:**

1. Choose **Add rule**.
2. Enter the bylaw, the priority (unique within the bylaw), the term type, the population, the CGPA band and the credits.
3. Copy the article exactly:
   - Leave **Maximum credits** empty when the article does not state it. Never enter 0 for an unknown value.
   - A rule with no maximum and no minimum is stored as "not stated" and counts as a data gap.

**To change a rule:** use the row's actions:

- **Edit rule**;
- **Delete rule**, after which matching students fall through to the next rule;
- move up or down to change its priority.

What the server refuses:

- a priority that is already taken;
- a minimum above the maximum;
- deleting a rule that a stored forecast used.

## 10. Grade scales

One letter scale per bylaw: each letter's grade points and percentage band, and a comparison of the lowest cutoffs of both bylaws.

**To change the letters:**

1. Choose **Edit letters**.
2. Edit the rows (**Letter**, **Points**, **Lower %**, **Upper %**, **Source**). Use **Add letter** or **Remove** to change the list.
3. Tick **I checked these letters against the bylaw PDF** only if you compared them with the original PDF. Otherwise the scale shows as not verified.
4. Choose **Save letters**.

Saving replaces every letter of the scale.

What the server refuses: grade points outside 0-4, bands outside 0-100, duplicate letters, and overlapping bands.

Grade points feed the CGPA, so every save is logged as a warning in the audit log.

## 11. Terms

The calendar terms (fall, spring, summer per academic year). Enrollments, forecasts and decisions point at terms, so terms are never deleted.

**To add a term:**

1. Choose **New term**.
2. Enter the year, the type, the status, the start and end dates, and whether registration is locked.
3. Choose **Create term**.

New terms start as drafts.

**To change a term:** use the row's actions: **Edit term**, **Lock registration** or **Unlock registration**.

What the server refuses:

- a second term of the same year and type;
- a second active term;
- unlocking a closed term;
- changing the year or type of a term that is already used (enrollments, forecasts or decisions).

## 12. Imports

Meant for uploading catalog and registration files with row-by-row checks.

Not available yet: **Upload file** answers "not available", and the import history is empty. Student and enrollment data is loaded from the command line with `npm run db:import` (BRIEF §4).

## 13. Data gaps

The register of missing or ambiguous rules. The system never fills a gap with a guess. A gap stays open until someone records a confirmed decision.

**To record a gap:**

1. Choose **Record gap**.
2. Describe what is missing or ambiguous and who it affects.
3. Enter the category, the affected entity and the source (for example `2025 bylaw, Art. 10`). Notes are optional.
4. Choose **Record gap**.

Do not enter a guessed value.

**To resolve a gap:**

1. Open the gap.
2. In **Confirmed decision / notes**, cite the decision and where it was confirmed.
3. Choose **Mark resolved**.

Resolving without notes is refused.

Notes:

- Severity and bylaw scope are set by an admin; on seeded gaps they are "—".
- Resolving a gap does not change the data itself. The fix is a change in the table that owns the value, usually a seed (Kamel).
- Coordinators see the same register, read only, on their **Data gaps** page.

## 14. Audit

The append-only log of sign-ins (including failed ones), sign-outs, account changes, reference-data changes, offering-decision saves, data-gap changes and audit exports. Nothing in it can be edited or deleted.

- Search, or filter by action, category, actor, severity, outcome, record type and date. Open an event to see what changed (before and after).
- IP addresses are stored shortened, for example `10.20.x.x`.
- **Export CSV** or **Export filtered CSV** downloads the events. The file is safe to open in Excel (cells that start like a formula are escaped). Every export is itself logged.

## 15. Common questions

**A value shows "—". Is it broken?**
No. The database has no source for that value yet. Do not type a guess. Record a data gap instead.

**I edited a course title, and it changed back.**
Someone ran `npm run db:seed`, which resets the columns the seeds write. Ask Kamel to change the seed if the edit should stay.

**I cannot delete a bylaw or a term.**
Other records point at it. Retire the bylaw instead. Terms are never deleted.

**Where do I set class sizes or the planning term?**
Not in the admin pages. They belong to the forecast engine (Backend B) and are still open questions.

**I forgot my password.**
Run `npm run user:reset-password -- --username <name>` in the backend folder. It also signs out your other sessions.
