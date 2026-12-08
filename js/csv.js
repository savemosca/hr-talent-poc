"use strict";
// CSV encoding, parsing and validation.
// Text that starts with =, +, - or @ would be run as a formula by spreadsheet programs, so it is prefixed with a quote.
function csvCell(value) {
  const text = String(value);
  const safe = typeof value !== "number" && /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
function csvEncode(rows, head = headers) {
  return "\ufeff" + [head, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
}
function parseCSV(text) {
  text = text.replace(/^\ufeff/, "");
  // Quoted titles can contain commas, so only separators outside quotes count.
  const first = text.split(/\r?\n/, 1)[0].replace(/"[^"]*"/g, "");
  const sep = [";", "\t"].find((c) => first.includes(c)) || ",";
  let rows = [],
    row = [],
    field = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') {
      if (field) throw Error("Invalid quotes in the CSV file.");
      quoted = true;
    } else if (c === sep) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((v) => v.trim())) rows.push(row);
      row = [];
    } else field += c;
  }
  if (quoted) throw Error("Unclosed quotes in the CSV file.");
  row.push(field);
  if (row.some((v) => v.trim())) rows.push(row);
  return rows;
}
// HR software on Windows often exports in the Windows-1252 encoding instead of UTF-8.
function decodeCSV(buffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}
// Accepts Italian dates such as 15/01/2026 and returns YYYY-MM-DD; anything else is left for validation.
function isoDate(value) {
  const match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}` : value;
}
function validDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function parseHistory(value, row) {
  const points = value.split("|").map((entry) => {
    const [date, raw, ...extra] = entry.trim().split(":");
    const score = Number((raw || "").replace(",", "."));
    if (extra.length || !validDate(date) || !raw || !Number.isFinite(score) || score < SCORE_MIN || score > SCORE_MAX)
      throw Error("Row " + row + ": history must contain YYYY-MM-DD:score entries between 1 and 4.");
    return { date, score };
  });
  if (points.some((p, i) => i > 0 && p.date <= points[i - 1].date))
    throw Error("Row " + row + ": history dates must be unique and chronological.");
  return points;
}
// Headers are compared without case, accents, spaces or punctuation: "Centro di costo" and "centro_di_costo" match.
const headerKey = (title) =>
  title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
const headerAliases = {
  cognome: "surname",
  nominativo: "name",
  cognome_e_nome: "name",
  id_dipendente: "id",
  codice_dipendente: "id",
  centro_costo: "cost_center",
  anzianita_anni: "tenure_years",
  percorso: "career_path",
  tipo: "type",
  iniziale: "initial",
  attuale: "current",
  peso: "weight",
  azione_sviluppo: "development_action",
  ...Object.fromEntries(
    [...employeeColumns, ...optionalEmployeeColumns].map(([key, title]) => [headerKey(title), key]),
  ),
};
const fieldName = (title) => headerAliases[headerKey(title)] || headerKey(title);
const knownFields = new Set([...headers, "surname", ...scoreColumns.map((c) => headerKey(c.title))]);
// Drops columns the dashboard does not use, so other personal data in an HR export is never kept.
function keepKnownColumns(rows) {
  const kept = rows[0].flatMap((title, i) => (knownFields.has(fieldName(title)) ? [i] : []));
  return rows.map((row) => kept.map((i) => row[i] ?? ""));
}
function loadData(rows) {
  if (rows.length < 2) throw Error("The file is empty.");
  // Removes the quote that csvCell and the Excel converter add in front of text that looks like a formula.
  rows = keepKnownColumns(rows).map((row) => row.map((v) => String(v).replace(/^'(?=[=+\-@\t\r])/, "")));
  const head = rows[0].map(fieldName);
  const repeated = head.findIndex((h, i) => head.indexOf(h) !== i);
  if (repeated >= 0) throw Error("Duplicate column: " + rows[0][repeated].trim());
  // Files with a skill or type column use the detailed format; anything else is one row per employee.
  return head.includes("skill") || head.includes("type")
    ? loadSkillRows(head, rows)
    : loadSkillRows(
        headers,
        [headers, ...employeeToSkillRows(head, rows)],
        (n) => Math.floor((n - 1) / SKILLS_PER_PERSON) + 2,
      );
}
const SKILLS_PER_PERSON = framework.soft.length + framework.hard.length;
// Expands each employee row into one row per skill, adding weights and suggested actions from the framework.
function employeeToSkillRows(head, rows) {
  for (const [key, title] of employeeColumns) if (!head.includes(key)) throw Error("Missing required column: " + title);
  const scoreIndex = new Map(scoreColumns.map((c) => [c, head.indexOf(headerKey(c.title))]));
  for (const [column, index] of scoreIndex) if (index < 0) throw Error("Missing required column: " + column.title);
  const hasId = head.includes("id"),
    seen = new Set();
  return rows.slice(1).flatMap((row, n) => {
    const person = Object.fromEntries(
      headers.map((h) => [h, head.includes(h) ? String(row[head.indexOf(h)] ?? "").trim() : ""]),
    );
    const surname = head.includes("surname") ? String(row[head.indexOf("surname")] ?? "").trim() : "";
    person.name = [person.name, surname].filter(Boolean).join(" ");
    if (!hasId) person.id = person.name;
    if (!person.id || !person.name || !person.department)
      throw Error("Row " + (n + 2) + ": " + (hasId ? "check ID, name and department." : "check name and department."));
    if (seen.has(person.id))
      throw Error(
        "Row " +
          (n + 2) +
          ": " +
          (hasId ? "duplicate ID " + person.id + "." : "duplicate name " + person.name + "; add a Matricola column."),
      );
    seen.add(person.id);
    for (const [column, index] of scoreIndex) {
      const raw = String(row[index] ?? "").trim(),
        score = Number(raw.replace(",", "."));
      if (raw && !(score >= SCORE_MIN && score <= SCORE_MAX))
        throw Error("Row " + (n + 2) + ": " + column.title + " must be between 1 and 4.");
    }
    return ["soft", "hard"].flatMap((type) =>
      framework[type].map(({ skill, weight, action }) => {
        const score = (phase) =>
          row[[...scoreIndex].find(([c]) => c.type === type && c.phase === phase && c.skill === skill)[1]];
        const item = {
          ...person,
          type,
          skill,
          weight,
          initial: score("initial"),
          current: score("current"),
          development_action: action,
        };
        return headers.map((h) => item[h]);
      }),
    );
  });
}
// rowNumber maps an index in rows to the line shown in error messages.
function loadSkillRows(head, rows, rowNumber = (n) => n + 1) {
  for (const h of requiredHeaders) if (!head.includes(h)) throw Error("Missing required column: " + h);
  const idx = Object.fromEntries(headers.map((h) => [h, head.indexOf(h)]));
  const byId = new Map();
  for (let n = 1; n < rows.length; n++) {
    const obj = Object.fromEntries(headers.map((h) => [h, String(rows[n][idx[h]] ?? "").trim()]));
    if (!obj.id || !obj.name || !obj.department || !obj.skill || !["soft", "hard"].includes(obj.type.toLowerCase()))
      throw Error("Row " + rowNumber(n) + ": check ID, name, department, type (soft/hard), and skill.");
    obj.type = obj.type.toLowerCase();
    for (const key of ["initial", "current", "weight"]) {
      const raw = obj[key].replace(",", ".");
      // A blank score means "not assessed yet", e.g. for a new employee.
      if (!raw && key !== "weight") {
        obj[key] = null;
        continue;
      }
      if (!raw || !Number.isFinite(Number(raw))) throw Error("Row " + rowNumber(n) + ": " + key + " must be a number.");
      obj[key] = Number(raw);
    }
    if (
      [obj.initial, obj.current].some((score) => score !== null && (score < SCORE_MIN || score > SCORE_MAX)) ||
      obj.weight <= 0
    )
      throw Error("Row " + rowNumber(n) + ": scores must be between 1 and 4 and weight must be positive.");
    if (obj.target) {
      const target = Number(obj.target.replace(",", "."));
      if (!Number.isFinite(target) || target < SCORE_MIN || target > SCORE_MAX)
        throw Error("Row " + rowNumber(n) + ": target must be between 1 and 4.");
      obj.target = target;
    }
    if (obj.age && !(/^\d+$/.test(obj.age) && Number(obj.age) >= 14 && Number(obj.age) <= 100))
      throw Error("Row " + rowNumber(n) + ": age must be a whole number between 14 and 100.");
    for (const field of ["initial_date", "current_date", "development_due"]) {
      obj[field] = isoDate(obj[field]);
      if (obj[field] && !validDate(obj[field]))
        throw Error("Row " + rowNumber(n) + ": " + field + " must use a valid YYYY-MM-DD date.");
    }
    if (obj.history) parseHistory(obj.history, rowNumber(n));
    if (!byId.has(obj.id)) byId.set(obj.id, { ...obj, skills: [] });
    const p = byId.get(obj.id);
    for (const key of [
      "name",
      "role",
      "department",
      "tenure_years",
      "job_description",
      "career_path",
      "next_role",
      "aspiration",
      "availability",
      "age",
      "level",
      "cost_center",
    ])
      if (p[key] !== obj[key]) throw Error("Row " + rowNumber(n) + ": inconsistent personal data for " + obj.id + ".");
    if (p.skills.some((s) => s.type === obj.type && s.skill === obj.skill))
      throw Error("Row " + rowNumber(n) + ": duplicate skill for " + obj.name + ".");
    p.skills.push(obj);
  }
  const result = [...byId.values()];
  for (const p of result)
    if (!p.skills.some((s) => s.type === "soft") || !p.skills.some((s) => s.type === "hard"))
      throw Error(p.name + ": at least one soft skill and one hard skill are required.");
  return result;
}
