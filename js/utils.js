"use strict";
// Small shared helpers: dates, weighted average, escaping.
const STALE_MONTHS = 12;
function isStale(date) {
  const d = new Date(date + "T00:00:00Z"),
    n = new Date();
  return (n.getUTCFullYear() - d.getUTCFullYear()) * 12 + n.getUTCMonth() - d.getUTCMonth() > STALE_MONTHS;
}
// Weighted average of the current (or initial) scores, or null when any is missing: a partial average would not be comparable.
function average(skills, phase = "current") {
  if (skills.some((s) => s[phase] === null)) return null;
  return skills.reduce((a, s) => a + s[phase] * s.weight, 0) / skills.reduce((a, s) => a + s.weight, 0);
}
const averageOf = (person, type, phase) =>
  average(
    person.skills.filter((s) => s.type === type),
    phase,
  );
const isAssessed = (person) => averageOf(person, "soft") !== null && averageOf(person, "hard") !== null;
// Signed difference, e.g. "+0,3"; empty when either score is missing.
function formatChange(from, to, digits = 1) {
  if (from === null || to === null) return "";
  const change = Number((to - from).toFixed(digits));
  return (change > 0 ? "+" : change < 0 ? "−" : "±") + formatScore(Math.abs(change), digits);
}
function formatScore(score, digits = 1) {
  if (score === null) return "—";
  const text = Number(score).toFixed(digits);
  return language === "en" ? text : text.replace(".", ",");
}
// Weight of a skill as a share of its group, e.g. "15%".
function weightShare(skill, group) {
  return Math.round((skill.weight / group.reduce((a, s) => a + s.weight, 0)) * 100) + "%";
}
function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
}
