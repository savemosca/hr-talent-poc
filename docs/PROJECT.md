# TalentFlow project documentation

## Purpose and current status

TalentFlow is a local, bilingual web proof of concept for discussing the skills and development of production employees. Its initial use case is a master-project presentation: make information currently recorded in interviews and paper notes easier to explore, and support a conversation about possible progression to roles such as team leader or line supervisor.

The project is a **demonstration**, not a production HR system or an automated promotion tool. The current code, scoring rules and fictional data do not establish a person's potential, predict job performance or make an employment decision. A human reviewer must consider the employee's own interests, evidence, context and agreed development activities.

## How the project evolved

The conversation established these product decisions:

1. Focus on production employees, whose competency frameworks differ from those used for office employees.
2. Provide a web dashboard that can run on a PC without publishing data or depending on a remote service. Use Excel as a familiar way to edit source data and CSV as the import format.
3. Present a person profile, soft-skill assessment, career path and talent matrix. Let users select a person and compare current with initial scores.
4. Include Italian and English, light and dark themes, search, filtering, fictional examples and a clear visual identity.
5. Use a limited number of illustrative manufacturing roles with multiple people in each, so a department filter can show comparable examples.
6. Treat the matrix as a discussion aid, and show target-role gaps, development actions, aspirations and dated evidence directly in the relevant profile tabs.

The visual identity uses dark navy, bright blue and light neutrals, without logos. Its working principles and colors are described in [BRAND.md](BRAND.md). The first visual references informed the original scope, not the current design.

## User workflow

1. Open `index.html` locally in a supported browser; no install or server is required.
2. In **People**, search by name or ID, filter by department. The list is ordered by name and cannot be sorted by score: a ranking would contradict the purpose of the tool as a discussion aid. Each row shows the person's soft / hard weighted averages, and "Outdated assessment" is added when the latest assessment date is more than 12 months old (`STALE_MONTHS` in `app.js`). Open a person from the list. Search filters the list without silently changing the selected person.
3. In **Individual profile**, use **Overview**, **Skills** and **Development** to explore the selected person. The **Individual profile** navigation item is hidden until a person has been opened, then stays available. The selected person remains visible in the profile header and a different person can be selected there without returning to the directory. Overview shows identity, strengths, the soft / hard averages and a notice when the assessments are outdated; target-role gaps, dated assessment evidence and a collapsible guide to the 1–4 scale are in Skills, and the development plan and aspirations are in Development. There is no separate insights switch.
5. In **Department view**, filter by department or role and select a person through either the matrix or the adjacent list. On first entry the role filter is preset to the selected person's role, since the relevance of a skill can differ between roles; choosing a different filter is respected afterwards, and with **All roles** a highlighted notice and a role colour legend are shown. The selected person's scores are shown beside the matrix; open the profile for details. The department view has its own department and role filters.
6. In **Data**, open `outputs/sample-data/TalentFlow-sample-data.xlsx`, save it and use `Convert-Excel.bat` on Windows or `python3 scripts/excel_to_csv.py workbook.xlsx` to generate a CSV, then import it. Alternatively export the `Data` sheet as CSV UTF-8 directly from Excel. The app never writes back to the workbook.

The interface is still a single locally opened application; the four sections are focused views, not separate online services. Main navigation uses buttons, and the profile sections use accessible tabs with arrow-key navigation. The selected view, profile section and filters are restored during the tab session.

The app supports Italian and English. On first use it chooses a supported language from the browser's preferences, defaulting to English if none match. An explicit selection is stored for later visits. The built-in sample is translated for display; imported text is displayed as supplied and is not automatically translated. The app follows the system light/dark preference until a theme is selected manually, then remembers that preference. Reduced-motion settings are respected.

## Architecture and repository

- `index.html`: semantic structure, controls and both language indicators.
- `style.css`: responsive layout, brand styling, light/dark themes and motion settings.
- `js/`: the application code, as plain scripts loaded in the order listed in `index.html` (not ES modules, which browsers refuse to load from `file://`). All scripts share one global scope, as before.
  - `framework.js`: 1–4 scale, matrix threshold, skills, weights, suggested actions and file columns. Change the framework here.
  - `sample-data.js`: fictional sample dataset, as detailed rows (`sampleRows()`) and employee rows (`sampleEmployeeRows()`).
  - `csv.js`: CSV encoding (spreadsheet formula characters are neutralised), parsing and validation.
  - `utils.js`: date helpers, the stale-assessment rule, weighted average and HTML escaping.
  - `motion.js`: growth animation, view transitions and the reduced-motion check.
  - `portraits.js`, `radar.js`: synthetic portrait sprites and the soft-skill radar.
  - `i18n.js`: Italian-to-English translation tables and language detection.
  - `state.js`: application state, theme, photo preference, language switching and storage.
  - `render.js`: rendering of the people list, profile, team view, matrix, matrix table and details.
  - `app.js`: event wiring and start-up.
  - `account.js`: signed-in person, session checks and sign-out; inactive when the page is opened directly.
- `server/`: optional Node.js server without dependencies that serves the dashboard to signed-in people only. It handles local users and Entra ID (OpenID Connect with PKCE) and never receives employee data. See [LOGIN.md](LOGIN.md).
- `outputs/sample-data/TalentFlow-sample-data.xlsx`: fictional editable source workbook and Italian/English instructions.
- `scripts/excel_to_csv.py` and `Convert-Excel.bat`: optional local converter from a saved `.xlsx` workbook to a validated dashboard CSV; Python 3 is required for conversion, but not to run the web dashboard.
- `tests/dashboard.test.cjs` and `tests/test_excel_to_csv.py`: tests of data parsing, calculations, conversion, filters, localization, storage and optional insights.
- `docs/BRAND.md`: working brand direction.
- `README.md`: concise setup, usage, schema and limitations.

Run `node tests/dashboard.test.cjs` from the project directory; it loads the scripts in the order given by `index.html`. Besides logic, it checks that every visible static string in `index.html` has an English translation (brand names and text set from code are listed as exceptions in the test), so a forgotten translation fails the test. `.prettierrc.json` holds the formatting settings; JavaScript and CSS were formatted with Prettier (`npx prettier --write style.css js/*.js`), which is a development convenience and not needed to run the app. The app itself has no build step, backend, external JavaScript library, network dependency or telemetry. The optional converter uses only Python's standard library, works offline, reads cached Excel formula results and does not edit the workbook. It is currently opened as a local file. Automated tests exercise application logic with a simulated DOM; they do not replace accessibility, responsive or multi-browser testing.

## Fictional reference dataset

The built-in sample and workbook contain 50 fictional people across five illustrative cohorts, ten people each: assembly operator, functional testing operator, industrial welder, maintenance technician and logistics operator. Names, scores, targets, histories, dates, evaluators, evidence, interests, actions and career paths are invented. They do not represent real employees, actual job descriptions, company HR practices or an empirical workforce distribution.

The industrial setting is generic. The five role definitions are illustrative project choices; skills and soft-skill weights were supplied by the project requester. The sample is intentionally varied to populate all four matrix quadrants, not to simulate a measured real-world distribution.

All cohorts use the same skills and weights. A skill can still matter more in one role than in another, so equal averages do not necessarily mean equal suitability. For meaningful comparison, filter to a common role and validate the framework with HR and production managers.

## Data model

### Employee format (standard)

The standard file has **one row per employee**. Column titles are compared without case, accents or punctuation, and columns can be in any order.

| Columns | Meaning |
|---|---|
| `Nome`, `Reparto` | Name and department; required for every employee. |
| `Età`, `Ruolo`, `Livello`, `Centro di costo`, `Job description` | Age, role, level, cost center and job description. The columns must exist; cells can be blank. |
| `Soft iniziale - <skill>` (10 columns) | First soft-skill assessment. |
| `Soft attuale - <skill>` (10 columns) | Current-year soft-skill assessment. |
| `Hard iniziale - <skill>` (10 columns) | First hard-skill assessment. |
| `Hard attuale - <skill>` (10 columns) | Current-year hard-skill assessment. |
| `Matricola` | Optional employee ID. Without this column the name identifies the person, and two people with the same name are rejected. |
| `Percorso di carriera`, `Prossimo ruolo`, `Aspirazione`, `Disponibilità`, `Valutatore` | Optional career path (roles separated by `|`), next role, aspiration, availability and assessor. |
| `Data valutazione iniziale`, `Data valutazione attuale` | Optional assessment dates, used for the history and the outdated-assessment notice. |

All 40 score columns must exist. Scores go from 1 to 4, decimals included; a blank cell means "not assessed yet". A person with any blank current score in a group has no average for that group, is marked "Incomplete assessment" and is not placed in the matrix: a partial average would not be comparable.

The file is meant to come from the HR software export. The importer accepts semicolon, tab or comma separators, UTF-8 or Windows-1252 encoding, dates as `YYYY-MM-DD` or `DD/MM/YYYY`, and a separate `Cognome` column. Other columns are ignored and are not kept in browser storage. Each import replaces the whole dataset. Including `Matricola` in the export is recommended.

Skill names, weights and suggested actions are defined in `js/framework.js`, not in the file; `scripts/excel_to_csv.py` repeats the column titles and a test checks that they match.

The importer expands each employee row into the detailed rows described below, so both formats share the same validation and calculations.

### Detailed format

Files with `type` and `skill` columns have **one row per person and skill**. A person is identified by `id`. Profile fields must be repeated consistently across all rows for that ID. Each person must have at least one `soft` and one `hard` row; a skill must not be duplicated within a type for the same person.

#### Required columns

The following headers must exist even if a non-key field is blank. Scores must be numbers in the range 1–4; weights must be positive. Decimal points or commas are accepted.

| Field | Meaning |
|---|---|
| `id`, `name`, `role`, `department`, `tenure_years` | Person identification, current role, department and tenure. |
| `job_description`, `career_path`, `next_role` | Current responsibilities, `|`-separated progression and indicative next role. |
| `type`, `skill` | Skill category (`soft` or `hard`) and name. |
| `initial`, `current` | Initial and current score. These are the two points used in the main radar and scoring. |
| `weight` | Positive weight used in the matrix average for the relevant skill type. |
| `development_action` | Text of a suggested action for the skill. |

#### Optional columns

Older CSV files without these headers remain supported. Missing values are displayed as unavailable, rather than being invented.

| Field | Meaning |
|---|---|
| `target` | Expected skill level for the next role, from 1 to 4. An empty target means no comparison is available for that skill. |
| `age`, `level`, `cost_center` | Age, level and cost center; repeated identically on all of that person's rows. |
| `aspiration` | Person's stated interest or context; must be repeated identically on all of that person's rows. |
| `availability` | Availability expressed by the person; repeated identically on all of that person’s rows. |
| `initial_date`, `current_date` | Dates of the two main scores, in `YYYY-MM-DD` form. |
| `assessor`, `evidence` | Assessor and observation for the skill. |
| `development_owner`, `development_due` | Action owner and review date; date uses `YYYY-MM-DD`. |
| `history` | Optional sequence such as `2023-01-15:2.5|2024-07-15:3.0|2026-01-15:3.5`. Dates must be valid, unique and strictly chronological; values must be between 1 and 4. |

Both formats accept the same separators, encodings and date styles, quoted fields and the original Italian aliases for the required headers. A failed validation leaves the previously loaded dataset in place and displays an error. Date and history checks validate syntax and range; they cannot establish that an observation is genuine. In particular, the app does not currently cross-check history values against the separate initial/current fields or enforce uniform targets/weights for a role.

## Calculations and interpretation

### Radar and strengths

The radar plots the selected person's soft skills on a 1–4 scale, with initial and current values. The nearby list is the precise numeric reference. Main-view strengths are the three soft skills with the highest current score. The three main-view suggestions are attached to the lowest current soft-skill scores; they are configured text from the data, not AI-generated recommendations.

### Score scale

The interface shows illustrative descriptors for each level: 1 Basic (needs continuous supervision), 2 Developing (simple tasks with frequent support), 3 Independent (works independently in normal conditions), 4 Reference (handles unusual situations and passes the skill on). They are examples to make scores comparable between assessors; the real descriptors must be defined and validated with HR and production managers, and may differ by skill.

### Talent matrix

For each person, separately for soft and hard skills:

`weighted average = sum(current score × weight) / sum(weight)`

The horizontal axis is hard-skill average; the vertical axis is soft-skill average. Both range from 1 to 4. A dot shows one person and filters control which people appear. Dots are coloured by role (six colours, repeated if there are more roles) and named on hover, keyboard focus and for the selected person; hovering a row of the colleague list highlights its dot. The axes cross at 2.5, the midpoint of the scale, dividing the matrix into four equal regions. The top-right is highlighted as an area to explore. The threshold and the equal hard-skill weights are placeholders; a high score in the current role does not prove interest in, readiness for or future success in a leadership role.

The main-view matrix indicator is derived only from whether both averages reach 2.5. Its two-decimal display is rounded, but the comparison uses unrounded values. In particular, it is not a separate measurement of potential or a promotion decision. Specific requirements such as safety must be considered on their own merits rather than assumed to be satisfied by an average.

### Role gaps and development details

When enabled and a person is visible:

- **Target-role gaps:** show each supplied target beside the current score. Gap = `max(0, target − current)`. Skills are ordered from the largest gap down. The first five are visible initially; the remainder can be expanded. A missing target is omitted, not treated as zero.
- **Development plan:** when any targets are supplied, suggest actions for up to three skills with the largest positive supplied gaps. If all supplied targets are reached, show that no gap has been recorded for the available targets. If there are no targets at all, use the three lowest soft-skill scores and disclose that basis. Partial target data means the resulting priorities are partial. Owner and review date appear only when supplied; actions need agreement and review by people.
- **Aspirations:** show the optional stated interest, availability and the indicative next role. Missing interests are explicitly shown as not recorded.
- **Assessments and evidence:** a skill selector shows supplied history as a dated bar chart, plus its assessor and evidence. If `history` is absent, dated initial/current points can be shown when dates were provided. When dates or evidence are missing, the app says so. The chart does not itself create annual assessment records.

The demo uses illustrative 2023 and 2026 records. The target-role card is hidden when no target levels are supplied, as with the employee format. The current model stores one assessor and one evidence text per skill, not a separate assessor/evidence for every historical observation. There is no in-app editing workflow or audit history.

## Local persistence and privacy

Language, theme and the photo preference are stored as browser preferences in `localStorage`. The imported CSV and view state (selected person, current view, profile section, search and department filters) are stored in the current tab's `sessionStorage`, so refresh can restore them. Browser behavior such as session restoration or copied tabs may retain or duplicate session data. If session storage is unavailable or full, the app warns that imported data will not survive refresh. The app does not encrypt browser storage. With the optional server, signing out or an expired session removes imported data from the tab. It does not send the data to a server, but device access, browser profiles, backups and synchronization remain outside its control.

The **Show photos and age** option in People hides age and portraits everywhere and shows initials instead. The note next to it explains why: they can influence how scores are read, so they are best hidden in discussions about growth and promotion. Portraits are only shown for the sample data; imported data always uses initials. The 50 fictional sample profiles use locally bundled synthetic portrait art in two sprite images. These illustrations are not identity photographs and are not linked to real workers.

Do not commit real employee data. `.gitignore` excludes ordinary Excel and CSV files while explicitly allowing the fictional example workbook. The sample workbook is the only tracked Excel file intended by the project. Use of real HR data requires HR, IT and privacy review and an appropriate approved operating model.

## Outstanding work before production

- Establish an approved local or internal deployment and security model: authorization by role (the optional server provides sign-in, but everyone has the same permissions), encrypted storage, managed backups, retention, deletion and auditability.
- Design a reliable assessment workflow: dated records, per-observation evidence and assessor, multi-year updates, conflict handling, data export and safe persistence. A CSV import and browser session are not a shared system of record.
- Define and validate competency frameworks, rating anchors, role targets, weighting, thresholds and minimum requirements with HR, production leaders and employees. Confirm consistency before comparing people or departments.
- Separate current-role performance, evidence of leadership behavior, readiness and individual aspirations. Do not present a 2.5 threshold or matrix position as validated potential.
- Add structured review, calibration and challenge of evaluations; define what happens when data is incomplete or assessors disagree.
- Test with representative users, keyboard and assistive technologies, multiple screen sizes and supported browsers. Add real browser tests and broader CSV/error/storage tests.
- Decide whether direct Excel import, user editing, PDF reporting and integrations are actually needed. Preserve an offline option if company policy and project needs require it.
- Maintain the private repository and review access before sharing. The repository contains fictional sample data only; real employee data must remain excluded.
