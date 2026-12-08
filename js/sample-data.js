"use strict";
// Fictional sample dataset, as [name, years of service]. Role, scores and other details are derived below.
const samplePeople = [
  ["Marco Bianchi", 8],
  ["Giulia Conti", 5],
  ["Luca Ferrari", 7],
  ["Sara Moretti", 3],
  ["Andrea Rossi", 4],
  ["Amina Benali", 6],
  ["Daniel Kowalski", 9],
  ["Elena Romano", 6],
  ["Ravi Patel", 2],
  ["Sofia Hernández", 7],
  ["Mei Chen", 4],
  ["Omar Diallo", 3],
  ["Francesca Greco", 10],
  ["Alex Morgan", 5],
  ["Nadia Popescu", 3],
  ["Valentina Serra", 2],
  ["Youssef Amrani", 5],
  ["Chiara Lombardi", 8],
  ["Anna Müller", 11],
  ["Pietro Marini", 14],
  ["Fatima Zahra", 4],
  ["Mateusz Nowak", 7],
  ["Beatrice Ricci", 10],
  ["Samuel Okoro", 13],
  ["Laura Moretti", 3],
  ["Emil Johansson", 6],
  ["Sofia Rinaldi", 9],
  ["Priya Sharma", 12],
  ["Alessandro Fontana", 2],
  ["Marta Colombo", 5],
  ["David Williams", 8],
  ["Ibrahim Hassan", 11],
  ["Claudia Villa", 14],
  ["Nina Petrova", 4],
  ["Filippo Gallo", 7],
  ["Grace Mensah", 10],
  ["Tomás Silva", 13],
  ["Aisha Khan", 3],
  ["Federico De Luca", 6],
  ["Maya Rodriguez", 9],
  ["Stefano Caruso", 12],
  ["Leila Haddad", 2],
  ["Thomas Dubois", 5],
  ["Giorgia Riva", 8],
  ["Andrei Ionescu", 11],
  ["Isabella Costa", 14],
  ["Hugo Ferreira", 4],
  ["Sara Esposito", 7],
  ["Keiko Tanaka", 10],
  ["Marco Mancini", 13],
];
// Fictional, generic factory roles.
const roleProfiles = [
  {
    role: "Operatore assemblaggio",
    department: "Assemblaggio",
    costCenter: "CC-1100",
    description: "Assemblaggio di componenti industriali, uso delle istruzioni operative e controllo delle anomalie.",
    path: "Operatore assemblaggio|Operatore esperto|Team leader|Capo linea",
    next: "Operatore esperto",
  },
  {
    role: "Addetto collaudo funzionale",
    department: "Collaudo",
    costCenter: "CC-1200",
    description: "Esecuzione dei test funzionali, registrazione dei risultati e segnalazione delle anomalie.",
    path: "Addetto collaudo funzionale|Addetto collaudo esperto|Team leader|Responsabile collaudo",
    next: "Addetto collaudo esperto",
  },
  {
    role: "Saldatore industriale",
    department: "Saldatura",
    costCenter: "CC-1300",
    description: "Preparazione dei componenti, saldatura e controllo visivo nel rispetto delle procedure.",
    path: "Saldatore industriale|Saldatore esperto|Team leader|Capo reparto",
    next: "Saldatore esperto",
  },
  {
    role: "Tecnico manutenzione",
    department: "Manutenzione",
    costCenter: "CC-2100",
    description: "Controlli preventivi, diagnostica di primo livello e supporto agli interventi sugli impianti.",
    path: "Tecnico manutenzione|Tecnico esperto|Coordinatore manutenzione|Responsabile manutenzione",
    next: "Tecnico esperto",
  },
  {
    role: "Operatore logistico",
    department: "Logistica interna",
    costCenter: "CC-3100",
    description: "Movimentazione dei materiali, approvvigionamento delle postazioni e controllo delle scorte.",
    path: "Operatore logistico|Operatore logistico esperto|Team leader logistico|Responsabile logistica",
    next: "Operatore logistico esperto",
  },
];
// One value per group of five people, chosen so that the sample spans all four matrix areas.
const softLevels = [1.8, 2.1, 2.4, 2.6, 2.7, 2.9, 3.1, 3.2, 3.4, 3.6];
const hardLevels = [3.3, 1.9, 3, 2.2, 3.5, 2.4, 1.8, 3.2, 2.2, 3.6];
const sampleGrades = ["D1", "D2", "C1", "C2", "C3", "B1"];
const softTargets = [3, 3, 3, 3, 2.5, 2.5, 3, 3, 3, 2.5];
const hardTargets = [3, 3, 3, 3, 3, 2.5, 3, 3.5, 3, 3];
const clampScore = (value) => Math.max(SCORE_MIN, Math.min(SCORE_MAX, Math.round(value * 10) / 10));
// Detailed rows (one per person and skill) behind the built-in demonstration.
function sampleRows() {
  return samplePeople.flatMap(([name, tenure], index) => {
    const role = roleProfiles[index % roleProfiles.length],
      rank = Math.floor(index / roleProfiles.length),
      offset = ((index % 5) - 2) * 0.1;
    const person = {
      id: `P${String(index + 1).padStart(3, "0")}`,
      name,
      role: role.role,
      department: role.department,
      tenure_years: tenure,
      job_description: role.description,
      career_path: role.path,
      next_role: role.next,
      age: 21 + tenure + ((index * 7) % 23),
      level: sampleGrades[Math.min(sampleGrades.length - 1, Math.floor(tenure / 2.5))],
      cost_center: role.costCenter,
      initial_date: "2023-01-15",
      current_date: "2026-01-15",
      assessor: "Responsabile di reparto",
      evidence: "Esempio simulato: osservazione da verificare.",
      aspiration: "Disponibile a esplorare un percorso di coordinamento.",
      availability: "Disponibilità da discutere durante il colloquio.",
      development_owner: "Responsabile e collaboratore",
      development_due: "2026-12-15",
    };
    const skillRows = (type, level, step, spread, targets) =>
      framework[type].map(({ skill, weight, action }, i) => {
        const current = clampScore(level + offset + (((i * step + index * 2) % 7) - 3) * spread),
          initial = clampScore(current - (0.2 + (i % 4) * 0.1));
        const row = {
          ...person,
          type,
          skill,
          initial,
          current,
          weight,
          development_action: action,
          target: targets[i],
          history: `2023-01-15:${initial}|2024-07-15:${clampScore((initial + current) / 2)}|2026-01-15:${current}`,
        };
        return headers.map((h) => row[h]);
      });
    return [
      ...skillRows("soft", softLevels[rank], 3, 0.1, softTargets),
      ...skillRows("hard", hardLevels[rank], 5, 0.1, hardTargets),
    ];
  });
}
// The same people in the employee format, one row each: content of the downloadable example.
function sampleEmployeeRows() {
  return loadData([headers, ...sampleRows()]).map((p) => {
    // Numbers stay numbers so that spreadsheets can calculate with them.
    const field = ([key]) => (key === "age" ? Number(p[key]) : p[key]);
    return [
      ...employeeColumns.map(field),
      ...scoreColumns.map((c) => p.skills.find((s) => s.type === c.type && s.skill === c.skill)[c.phase]),
      ...optionalEmployeeColumns.map(field),
    ];
  });
}
