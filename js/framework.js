"use strict";
// Assessment framework shared by every role: scale, matrix threshold, skills, weights and file columns.
const SCORE_MIN = 1,
  SCORE_MAX = 4,
  THRESHOLD = (SCORE_MIN + SCORE_MAX) / 2;
// Position of a score along an axis, from 0% (lowest level) to 100% (highest level).
const scorePercent = (score) => ((score - SCORE_MIN) / (SCORE_MAX - SCORE_MIN)) * 100;
const hardAction = "Concordare con il responsabile formazione pratica e verifica sul campo.";
// Weights are percentages and add up to 100 within each type. Hard-skill weights were not defined, so they are equal.
// Soft-skill descriptions and metrics are HR's own wording and are shown untranslated.
const framework = {
  soft: [
    {
      skill: "Leadership & People Management",
      description:
        "Ability to positively influence others, team engagement, delegation effectiveness, manages performance and engagement.",
      metrics: [
        "Inspires and motivates team members",
        "Provides effective coaching and feedback",
        "Develops talent and supports employee growth",
      ],
      weight: 15,
      action: "Affiancare un team leader e coordinare una breve riunione di reparto.",
    },
    {
      skill: "Effective Communication",
      description:
        "Clarity in verbal and written communication, active listening skills, quality of information sharing.",
      metrics: [
        "Delivers clear and concise messages",
        "Demonstrates active listening",
        "Adapts communication style to different audiences",
      ],
      weight: 10,
      action: "Allenare passaggi di consegna chiari e chiedere feedback ai colleghi.",
    },
    {
      skill: "Teamwork & Collaboration",
      description:
        "Willingness to support team members, knowledge sharing, participation in team projects, peer feedback.",
      metrics: [
        "Builds positive working relationships",
        "Shares knowledge and best practices",
        "Contributes to collective team goals",
      ],
      weight: 10,
      action: "Partecipare a un’attività interfunzionale e condividere obiettivi e risultati.",
    },
    {
      skill: "Problem Solving",
      description:
        "Ability to identify root causes, quality of proposed solutions, autonomy in resolving issues, effectiveness of corrective actions.",
      metrics: [
        "Identifies root causes of issues",
        "Proposes practical and effective solutions",
        "Resolves problems in a timely manner",
      ],
      weight: 10,
      action: "Analizzare un problema ricorrente con il metodo dei 5 perché.",
    },
    {
      skill: "Decision Making",
      description: "Evaluates risks and opportunities; demonstrates sound judgment; takes accountability for outcomes.",
      metrics: [
        "Makes timely decisions",
        "Evaluates risks and opportunities effectively",
        "Takes accountability for outcomes",
      ],
      weight: 10,
      action: "Discutere casi pratici con il responsabile e motivare le scelte.",
    },
    {
      skill: "Adaptability & Change Management",
      description:
        "Embraces change; adjusts to new priorities; learns new skills quickly; supports others during transitions.",
      metrics: [
        "Embraces change positively",
        "Adjusts quickly to new priorities",
        "Supports others during transitions",
      ],
      weight: 10,
      action: "Svolgere un affiancamento su una diversa postazione.",
    },
    {
      skill: "Results Orientation",
      description:
        "Achieves objectives; meets deadlines; demonstrates persistence; focuses on quality, efficiency, and business impact.",
      metrics: ["Achieves assigned objectives", "Consistently meets deadlines", "Maintains high standards of quality"],
      weight: 15,
      action: "Concordare un obiettivo misurabile e verificarne periodicamente i risultati.",
    },
    {
      skill: "Conflict Management",
      description:
        "Addresses disagreements constructively; facilitates resolution; maintains professional relationships; promotes a positive work environment.",
      metrics: [
        "Addresses disagreements constructively",
        "Facilitates fair and effective resolutions",
        "Maintains positive working relationships",
      ],
      weight: 5,
      action: "Esercitare ascolto attivo e confronto costruttivo con un tutor.",
    },
    {
      skill: "Emotional Intelligence",
      description:
        "Demonstrates self-awareness; manages emotions effectively; shows empathy; builds trust and strong interpersonal relationships.",
      metrics: ["Demonstrates self-awareness", "Shows empathy toward others", "Manages emotions under pressure"],
      weight: 10,
      action: "Chiedere un riscontro a un collega dopo una situazione impegnativa e rifletterne con un tutor.",
    },
    {
      skill: "Organizational Awareness",
      description:
        "Understands company dynamics and priorities; navigates organizational structures effectively; aligns actions with business needs.",
      metrics: [
        "Understands business priorities and goals",
        "Considers the impact of decisions across functions",
        "Effectively manages stakeholder relationships",
      ],
      weight: 5,
      action: "Partecipare a un incontro con un altro reparto per conoscerne processi e priorità.",
    },
  ],
  hard: [
    "Mechanical and electromechanical assembly",
    "Technical drawing interpretation",
    "Use of hand, power, and pneumatic tools",
    "Quality control and measurement techniques",
    "Functional product testing",
    "ERP/MES systems operation",
    "Lean Manufacturing and 5S",
    "Health and safety compliance",
    "Troubleshooting and defect resolution",
    "Production documentation and reporting",
  ].map((skill) => ({ skill, weight: 10, action: hardAction })),
};

// Detailed format: one row per person and skill.
const requiredHeaders = [
  "id",
  "name",
  "role",
  "department",
  "tenure_years",
  "job_description",
  "career_path",
  "next_role",
  "type",
  "skill",
  "initial",
  "current",
  "weight",
  "development_action",
];
const optionalHeaders = [
  "initial_date",
  "current_date",
  "assessor",
  "evidence",
  "target",
  "aspiration",
  "development_owner",
  "development_due",
  "history",
  "availability",
  "age",
  "level",
  "cost_center",
];
const headers = [...requiredHeaders, ...optionalHeaders];

// Employee format (the standard one): one row per person, as [field, column title].
const employeeColumns = [
  ["name", "Nome"],
  ["age", "Età"],
  ["role", "Ruolo"],
  ["level", "Livello"],
  ["cost_center", "Centro di costo"],
  ["department", "Reparto"],
  ["job_description", "Job description"],
];
const scoreColumns = [
  ["soft", "initial", "Soft iniziale"],
  ["soft", "current", "Soft attuale"],
  ["hard", "initial", "Hard iniziale"],
  ["hard", "current", "Hard attuale"],
].flatMap(([type, phase, label]) =>
  framework[type].map(({ skill }) => ({ type, phase, skill, title: `${label} - ${skill}` })),
);
const optionalEmployeeColumns = [
  ["id", "Matricola"],
  ["career_path", "Percorso di carriera"],
  ["next_role", "Prossimo ruolo"],
  ["aspiration", "Aspirazione"],
  ["availability", "Disponibilità"],
  ["initial_date", "Data valutazione iniziale"],
  ["current_date", "Data valutazione attuale"],
  ["assessor", "Valutatore"],
];
const employeeHeaders = [
  ...employeeColumns,
  ...scoreColumns.map((c) => [c.title, c.title]),
  ...optionalEmployeeColumns,
].map(([, title]) => title);
