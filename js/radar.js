"use strict";
// Radar chart of soft skills.
const RADAR = { width: 480, height: 372, x: 240, y: 186, radius: 128 };
function radarPoint(index, count, value) {
  const angle = (2 * Math.PI * index) / count - Math.PI / 2,
    distance = (RADAR.radius * value) / SCORE_MAX;
  return [RADAR.x + Math.cos(angle) * distance, RADAR.y + Math.sin(angle) * distance];
}
const radarPolygon = (values) => values.map((v, i) => radarPoint(i, values.length, v).join(",")).join(" ");
// Splits a skill name into short lines that fit beside the chart.
function labelLines(text) {
  return text.split(" ").reduce((lines, word) => {
    const last = lines.length - 1;
    if (last >= 0 && (lines[last] + " " + word).length <= 18) lines[last] += " " + word;
    else lines.push(word);
    return lines;
  }, []);
}
function radar(skills) {
  const n = skills.length;
  let svg = `<svg viewBox="0 0 ${RADAR.width} ${RADAR.height}" role="img" aria-label="${language === "en" ? "Radar chart of initial and current soft skills" : "Grafico radar delle soft skill iniziali e attuali"}">`;
  for (let k = 1; k <= SCORE_MAX; k++)
    svg += `<polygon class="radar-grid" points="${radarPolygon(skills.map(() => k))}"/>`;
  skills.forEach((s, i) => {
    const [x, y] = radarPoint(i, n, SCORE_MAX),
      [lx, ly] = radarPoint(i, n, SCORE_MAX * 1.12),
      side = Math.abs(lx - RADAR.x) < 5 ? "middle" : lx > RADAR.x ? "start" : "end",
      lines = labelLines(`${i + 1}. ${s.skill}`),
      // Labels above and below the chart grow away from it.
      shift = side === "middle" ? Math.sign(ly - RADAR.y) * ((lines.length - 1) * 6.5) : 0,
      top = ly + shift - ((lines.length - 1) * 13) / 2;
    svg += `<line class="radar-grid" x1="${RADAR.x}" y1="${RADAR.y}" x2="${x}" y2="${y}"/><g class="radar-label" data-skill="${i}"><text class="radar-name" text-anchor="${side}" dominant-baseline="middle">${lines.map((line, k) => `<tspan x="${lx}" y="${top + k * 13}">${escapeHtml(line)}</tspan>`).join("")}</text><text class="radar-number" x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="middle">${i + 1}</text></g>`;
  });
  for (const key of ["initial", "current"]) {
    const values = skills.map((s) => s[key]);
    svg += `<g class="radar-series radar-series--${key}">${values.every((v) => v !== null) ? `<polygon points="${radarPolygon(values)}"/>` : ""}`;
    values.forEach((value, i) => {
      if (value === null) return;
      const [x, y] = radarPoint(i, n, value);
      svg += `<circle data-skill="${i}" cx="${x}" cy="${y}" r="3.5"/>`;
    });
    svg += "</g>";
  }
  for (let k = 1; k <= SCORE_MAX; k++)
    svg += `<text class="radar-level" x="${RADAR.x + 5}" y="${radarPoint(0, n, k)[1] + 9}">${k}</text>`;
  return svg + "</svg>";
}
// Draws the current series part-way between the initial and the current assessment.
function drawRadarGrowth(skills, progress) {
  const series = $("radar").querySelector(".radar-series--current");
  if (!series) return;
  const values = skills.map((s) => {
    const from = s.initial ?? 0;
    return from + ((s.current ?? from) - from) * progress;
  });
  series.querySelector("polygon")?.setAttribute("points", radarPolygon(values));
  series.querySelectorAll("circle").forEach((circle) => {
    const i = Number(circle.dataset.skill),
      [x, y] = radarPoint(i, values.length, values[i]);
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
  });
}
