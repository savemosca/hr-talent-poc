# TalentFlow · HR dashboard proof of concept

A local web dashboard for exploring production employees' skills and development. Open `index.html` in a current browser. No installation, account, server or network connection is required for the demonstration. For real use, an optional server adds sign-in with local users and Microsoft Entra ID: see [sign-in](docs/LOGIN.md), which also covers running it in a container. The built-in dataset contains 50 fictional people in five illustrative production roles, with ten people per role: assembly, functional testing, welding, maintenance, and internal logistics. Scores and career paths are invented for demonstration; they do not represent real employees. All 50 profile portraits are synthetic AI-generated faces bundled locally in two sprite images; they do not depict the named fictional employees or actual workers. The industrial setting is generic.

Charts animate from the initial to the current assessment, so the movement shows growth: the radar, bars and averages grow from their first values, and in the matrix a temporary dot travels from the initial to the current position and then disappears. Animations run when a person or view is opened, not on every filter keystroke or language change. Moving between views uses the browser's view transitions where available. All motion is disabled when the browser requests reduced motion.

The theme button switches between light and dark appearance. The selected theme is saved in browser storage; when no preference has been saved, the application uses the device setting. No employee data is stored there.

**Show photos and age** in People hides age and all portraits, showing initials; it is meant for discussions about growth and promotion, where both can influence how scores are read. Age is never used in calculations. The matrix can be used with the keyboard (arrow keys move between dots, Enter selects) and has a **Table view** with the same data. The initial interface language follows the browser language (Italian or English; English fallback). A manually selected language is saved in browser local storage. The selector also translates the built-in sample profiles. Imported text remains in its original language and is not automatically translated. Names or text entered by users are not sent anywhere.

For the full product decisions, architecture, data model, calculations and production gaps, see [project documentation](docs/PROJECT.md).

## Getting started

1. Open `index.html`. In **People**, search by name or ID, filter by department and open a person. The list is ordered by name only and shows each person's soft / hard averages; it deliberately cannot be ranked by score, because the tool supports discussion, not selection. A person whose latest assessment is more than 12 months old is marked as outdated. The **Individual profile** tab appears once a person has been opened. In the profile, switch between **Overview**, **Skills** and **Development**. Target-role gaps and dated evidence appear under Skills; the development plan and aspirations appear under Development.
2. Use **Department view** to filter by department or role. It starts on the role of the selected person, because comparisons are most meaningful within one role; choose **All roles** to see everyone, with points coloured by role and a legend. Select a person from the matrix or the adjacent list (hovering a list row highlights the dot) and open the selected profile. The matrix reflects both filters. Point names appear on hover, focus and for the selected person. Expand the hard-skill breakdown to inspect scores and weights.
3. Under **Data**, open the [example workbook](outputs/sample-data/TalentFlow-sample-data.xlsx), or download the sample CSV. Edit the `Data` sheet and save a copy as CSV UTF-8. Select **Import CSV** or drag the file onto the import area. The application does not read `.xlsx` directly.
4. Imported CSV content, the selected person, navigation, search and department filters are kept in the browser’s session storage for the current tab, so they survive a refresh. Closing the tab normally ends the session; browser session restore may retain it. The original file is never modified. If browser storage is unavailable or full, the app warns that imported data will be lost on refresh.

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

### Detailed format (optional)

Files with `type` and `skill` columns are read as one row per person and skill. This format also carries target levels, evidence, development owners and full history, which the employee format does not. Repeat identical personal information for every row of the same ID; each person needs at least one `soft` and one `hard` skill, without duplicates. The target-role comparison appears only when target levels are supplied. The built-in demonstration uses the employee format, so it shows what an imported file can show.

| Columns | Meaning |
|---|---|
| `id`, `name`, `role`, `department`, `tenure_years` | Person and role information. |
| `job_description` | Description of current duties. |
| `career_path` | Roles separated by `|`, e.g. `Operator|Team leader|Supervisor`. |
| `next_role` | Indicative next role. |
| `type`, `skill` | `soft` or `hard`, and the skill name. |
| `initial`, `current` | Scores between 1 and 4, including decimals. Only these two assessments are compared. |
| `weight` | Positive number indicating the skill's relevance to the weighted average. |
| `development_action` | Suggested development action for this skill. |
| `target` | Optional target level from 1 to 4 for this skill and next role. |
| `aspiration` | Optional expressed interest, repeated identically for each row of the same person. |
| `initial_date`, `current_date` | Optional assessment dates in `YYYY-MM-DD` format. |
| `availability` | Optional availability expressed by the employee, repeated identically for each row of the same person. |
| `assessor`, `evidence` | Optional assessor and observation for the skill. |
| `development_owner`, `development_due` | Optional action owner and review date (`YYYY-MM-DD`). |
| `history` | Optional chronological entries `YYYY-MM-DD:score` separated by `|`, e.g. `2023-01-15:2.5|2024-07-15:3.0`. |

All ten insights fields are optional, as are `age`, `level` and `cost_center`. Files scored on the earlier 1–5 scale must be rescored before import: values above 4 are rejected, but lower values cannot be recognised as belonging to the old scale. Missing values are shown as unavailable. The three-point histories, dates, evidence, targets, aspirations and action owners in the sample are fictional examples, not actual assessments. When target levels exist, the development plan prioritizes the largest gaps; otherwise it displays the lowest soft-skill scores and clearly states the basis. Targets are configured inputs, not validated predictions.

CSV files separated by semicolons or commas are supported, as are decimal points and decimal commas. The original Italian column names from the earlier proof of concept are also accepted. Invalid imports show an error and leave the existing data unchanged.

## Converting an Excel workbook locally

The optional converter creates a dashboard-ready CSV from the workbook's `Data` sheet using Python 3 and the standard library; no additional Python packages are needed. The dashboard itself does not require Python. Save the workbook in Excel before converting it.

On Windows, drag the saved `.xlsx` workbook onto `Convert-Excel.bat`, or double-click that file and enter the workbook path. Python 3 must already be installed and available as `py -3` or `python`. The window reports the location of the resulting `.dashboard.csv`, which you then select with **Import CSV** in the dashboard. It is created next to the workbook; if a file with that name already exists, a numbered filename is chosen instead. The original workbook is never changed.

On macOS, Windows or Linux, run:

```sh
python3 scripts/excel_to_csv.py "path/to/workbook.xlsx"
```

Use `--sheet "Sheet name"` for a sheet other than `Data`, or `--output "path/to/file.csv"` to select a destination. An explicit output file is never overwritten. The converter checks required fields, score ranges, personal-data consistency, duplicate skills, dates and history before writing. Excel date cells are converted to ISO dates. It reads saved formula results without recalculating them; open the workbook in Excel, recalculate and save it first. If a formula has no saved result, the converter reports an error. Encrypted files, legacy `.xls` files and macro-enabled `.xlsm` files are not supported. Conversion and validation are local and make no network calls.

Run `python3 -m unittest discover -s tests -p 'test_excel_to_csv.py' -v` to test the converter. The Windows launcher requires a Windows machine for a native end-to-end test.

## Scoring

Every role uses the same ten soft and ten hard skills, scored from 1 to 4.

| Soft skill | Weight |
|---|---|
| Leadership & People Management | 15% |
| Effective Communication | 10% |
| Teamwork & Collaboration | 10% |
| Problem Solving | 10% |
| Decision Making | 10% |
| Adaptability & Change Management | 10% |
| Results Orientation | 15% |
| Conflict Management | 5% |
| Emotional Intelligence | 10% |
| Organizational Awareness | 5% |

HR's description and three metrics for each soft skill are under **Skills**, "Soft-skill metrics", in their original English wording.

The ten hard skills are: Mechanical and electromechanical assembly; Technical drawing interpretation; Use of hand, power, and pneumatic tools; Quality control and measurement techniques; Functional product testing; ERP/MES systems operation; Lean Manufacturing and 5S; Health and safety compliance; Troubleshooting and defect resolution; Production documentation and reporting. Their weights have not been defined, so each counts 10%.

- The radar compares initial and current soft-skill scores; numbers correspond to the adjacent list.
- Strengths are the three highest current soft skills. Suggestions are the `development_action` text for the three lowest soft skills; they are configured data, not AI-generated advice.
- Each matrix axis uses `sum(current score × weight) / sum(weights)`: X is hard skills and Y is soft skills. Each dot represents a person. The axes cross at **2.5**, the midpoint of the 1–4 scale, so the four quadrants are the same size; the top-right area is labeled as an area to explore, not as a prediction of leadership readiness or automatic promotion. HR and department managers must validate the hard-skill weights and the threshold.
- Under **Skills**, "How to read the scores" lists illustrative descriptors for levels 1–4; they must be validated with HR and production managers before real use. The potential label is a simple matrix-based indicator, not a psychological assessment or prediction. Interviews, context, individual aspirations and human judgment remain essential.

## Tests

Run `npm test` for all JavaScript tests, including sign-in with a simulated Entra ID. `node tests/dashboard.test.cjs` checks import validation, scoring, filtering, empty states, language switching, spreadsheet-formula neutralisation in exported CSV, matrix areas, stale assessments and that every visible string has an English translation.

## Privacy and limitations

The application has no external libraries or telemetry. Opened directly, it uses no cookies or cloud services; the optional server uses session cookies and, if configured, Entra ID for sign-in. Imported data is not transmitted to a server by the application. The imported CSV is stored in browser session storage, which is not encrypted by this application. Language, theme and photo-visibility preferences are stored in local storage; view state is stored in session storage. File access, local storage, backups, device cloud synchronization, and lawful use remain subject to company policies. Never commit real employee data. This is a demonstration, not a production HR system: it has no data encryption, per-person permissions, data audit trail or shared editing, and sign-in exists only when the optional server is used. Dated history is imported as supplied rather than collected through an assessment workflow. Consult HR, IT and privacy teams before using actual employee data.

Possible next steps include yearly history, consistent department-level weight definitions, role filters, assessment evidence, access controls, secure storage and direct Excel import.
