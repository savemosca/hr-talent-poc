"use strict";
// Event wiring and start-up.
function localizedError(message) {
  if (language === "en") return message;
  return message
    .replace("age must be a whole number between 14 and 100.", "l’età deve essere un numero intero tra 14 e 100.")
    .replace("check ID, name and department.", "controlla matricola, nome e reparto.")
    .replace("check name and department.", "controlla nome e reparto.")
    .replace("duplicate ID ", "matricola duplicata: ")
    .replace("duplicate name ", "nome duplicato: ")
    .replace("; add a Matricola column.", "; aggiungi la colonna Matricola.")
    .replace("Duplicate column: ", "Colonna duplicata: ")
    .replace("target must be between 1 and 4.", "il livello atteso deve essere tra 1 e 4.")
    .replace("must use a valid YYYY-MM-DD date.", "deve essere una data valida nel formato AAAA-MM-GG.")
    .replace(
      "history must contain YYYY-MM-DD:score entries between 1 and 4.",
      "lo storico deve contenere voci AAAA-MM-GG:punteggio tra 1 e 4.",
    )
    .replace(
      "history dates must be unique and chronological.",
      "le date dello storico devono essere uniche e in ordine cronologico.",
    )
    .replace("This is an Excel file: save it as CSV first.", "Questo è un file Excel: salvalo prima come CSV.")
    .replace("The file is empty.", "Il file è vuoto.")
    .replace("Missing required column: ", "Colonna obbligatoria mancante: ")
    .replace("Invalid quotes in the CSV file.", "Virgolette non valide nel file CSV.")
    .replace("Unclosed quotes in the CSV file.", "Virgolette non chiuse nel file CSV.")
    .replace(/^Row /, "Riga ")
    .replace(
      "check ID, name, department, type (soft/hard), and skill.",
      "controlla ID, nome, reparto, tipo (soft/hard) e competenza.",
    )
    .replace("must be a number.", "deve essere un numero.")
    .replace(
      "scores must be between 1 and 4 and weight must be positive.",
      "i punteggi devono essere tra 1 e 4 e il peso deve essere positivo.",
    )
    .replace("must be between 1 and 4.", "deve essere tra 1 e 4.")
    .replace("inconsistent personal data for ", "dati personali incoerenti per ")
    .replace("duplicate skill for ", "competenza duplicata per ")
    .replace(
      "at least one soft skill and one hard skill are required.",
      "sono richieste almeno una soft skill e una hard skill.",
    );
}
for (const view of ["people", "profile", "team", "data"]) $("nav-" + view).onclick = () => setMainView(view);
for (const tab of ["overview", "skills", "development"]) {
  $("tab-" + tab).onclick = () => setProfileTab(tab);
  $("tab-" + tab).onkeydown = (e) => {
    const tabs = ["overview", "skills", "development"];
    const index = tabs.indexOf(tab);
    let next;
    if (e.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
    else if (e.key === "ArrowLeft") next = tabs[(index + tabs.length - 1) % tabs.length];
    else if (e.key === "Home") next = tabs[0];
    else if (e.key === "End") next = tabs[tabs.length - 1];
    if (next) {
      e.preventDefault();
      setProfileTab(next, true);
    }
  };
}
$("people-list").onclick = (e) => {
  const button = e.target.closest("[data-person]");
  if (!button || !dataset.some((p) => p.id === button.dataset.person)) return;
  current = button.dataset.person;
  profileTab = "overview";
  linkPhoto(button);
  setMainView("profile");
};
$("team-list").onclick = (e) => {
  const button = e.target.closest("[data-person]");
  if (!button || !dataset.some((p) => p.id === button.dataset.person)) return;
  current = button.dataset.person;
  render();
  const selected = [...$("team-list").querySelectorAll("[data-person]")].find(
    (item) => item.dataset.person === current,
  );
  if (selected) selected.focus({ preventScroll: true });
};
$("back-to-people").onclick = () => setMainView("people");
$("open-skills").onclick = () => setProfileTab("skills");
$("open-development").onclick = () => setProfileTab("development");
$("team-open-profile").onclick = () => setMainView("profile");
function updateTeamFilter() {
  const group = dataset.filter(
    (p) => (!teamDepartment || p.department === teamDepartment) && (!teamRole || p.role === teamRole),
  );
  if (group.length && !group.some((p) => p.id === current)) current = group[0].id;
  render();
}
$("team-department").onchange = (e) => {
  teamTouched = true;
  $("team-list").scrollTop = 0;
  teamDepartment = e.target.value;
  if (teamRole && !dataset.some((p) => p.role === teamRole && (!teamDepartment || p.department === teamDepartment)))
    teamRole = "";
  updateTeamFilter();
};
$("team-role").onchange = (e) => {
  teamTouched = true;
  $("team-list").scrollTop = 0;
  teamRole = e.target.value;
  updateTeamFilter();
};
$("history-skill").onchange = (e) => {
  historySkill = e.target.value;
  const person = dataset.find((p) => p.id === current);
  if (person) renderAdvanced(localizePerson(person));
};
$("photos").onchange = (e) => {
  showPhotos = e.target.checked;
  try {
    localStorage.setItem("talentflow-photos", showPhotos ? "on" : "off");
  } catch {}
  render();
};
$("theme").onclick = () => {
  darkTheme = !darkTheme;
  try {
    localStorage.setItem("talentflow-theme", darkTheme ? "dark" : "light");
  } catch {}
  withTransition(updateTheme);
};
// Pointing at a skill highlights it both in the radar and in the list.
for (const id of ["radar", "skill-list"]) {
  const highlight = (skill) => {
    for (const area of ["radar", "skill-list"])
      $(area)
        .querySelectorAll("[data-skill]")
        .forEach((el) => el.classList.toggle("is-highlighted", el.dataset.skill === skill));
  };
  $(id).onmouseover = (e) => highlight(e.target.closest("[data-skill]")?.dataset.skill);
  $(id).onmouseleave = () => highlight(undefined);
}
$("search").oninput = (e) => {
  searchTerm = e.target.value.trim().toLocaleLowerCase();
  render();
};
$("department").onchange = (e) => {
  selectedDepartment = e.target.value;
  render();
};
$("clear-filters").onclick = () => {
  searchTerm = "";
  selectedDepartment = "";
  $("search").value = "";
  render();
  $("search").focus();
};
$("import").onclick = () => $("file").click();
$("language").onchange = (e) => {
  language = e.target.value;
  try {
    localStorage.setItem("talentflow-language", language);
  } catch {}
  applyLanguage();
};
$("person").onchange = (e) => {
  current = e.target.value;
  render();
};
$("template").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csvEncode(sampleEmployeeRows(), employeeHeaders)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "talentflow-sample.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
async function importFile(file) {
  if (!file) return;
  try {
    if (/\.xlsx?$/i.test(file.name)) throw Error("This is an Excel file: save it as CSV first.");
    const rows = parseCSV(decodeCSV(await file.arrayBuffer()));
    const next = loadData(rows);
    sessionDataSaved = false;
    try {
      sessionStorage.removeItem("talentflow-import");
      sessionStorage.setItem("talentflow-import", JSON.stringify({ name: file.name, rows: keepKnownColumns(rows) }));
      sessionDataSaved = true;
    } catch {}
    dataset = next;
    datasetRevision++;
    usingSample = false;
    importedFilename = file.name;
    current = dataset[0].id;
    selectedDepartment = "";
    teamDepartment = "";
    teamRole = "";
    searchTerm = "";
    $("search").value = "";
    $("error").hidden = true;
    updateNotice();
    render();
  } catch (err) {
    $("error").textContent =
      (language === "en" ? "Import failed: " : "Importazione non riuscita: ") + localizedError(err.message);
    $("error").hidden = false;
  }
}
$("file").onchange = async (e) => {
  await importFile(e.target.files[0]);
  e.target.value = "";
};
// A file dropped outside the drop area must not replace the page.
document.ondragover = document.ondrop = (e) => e.preventDefault();
let dragDepth = 0;
const markDrop = (active) => $("drop-area").classList.toggle("is-dragging", active);
$("drop-area").ondragenter = () => markDrop(++dragDepth > 0);
$("drop-area").ondragleave = () => markDrop(--dragDepth > 0);
$("drop-area").ondrop = (e) => {
  e.preventDefault();
  dragDepth = 0;
  markDrop(false);
  importFile(e.dataTransfer.files[0]);
};
$("open-people").onclick = () => setMainView("people");
// What HR looks at for each soft skill; the same for every person.
$("soft-metrics").innerHTML = framework.soft
  .map(
    (s, i) =>
      `<section><h3>${i + 1}. ${escapeHtml(s.skill)} <small>${s.weight}%</small></h3><p>${escapeHtml(s.description)}</p><ul>${s.metrics.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul></section>`,
  )
  .join("");
applyLanguage();
