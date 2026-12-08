"use strict";
// Synthetic portrait sprites used by the sample data.
const femalePortraitIds = new Set([
  "P002",
  "P004",
  "P006",
  "P008",
  "P010",
  "P011",
  "P013",
  "P015",
  "P016",
  "P018",
  "P019",
  "P021",
  "P023",
  "P025",
  "P027",
  "P028",
  "P030",
  "P033",
  "P034",
  "P036",
  "P038",
  "P040",
  "P042",
  "P044",
  "P046",
  "P048",
  "P049",
]);
const femalePortraitSlots = [
    1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 40, 42, 44, 46, 49, 50, 51,
  ],
  malePortraitSlots = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 41, 43, 45, 47, 48];
function portraitTile(id) {
  const female = femalePortraitIds.has(id),
    slots = female ? femalePortraitSlots : malePortraitSlots;
  let rank = 0;
  for (let n = 1; n <= Number(String(id).replace(/\D/g, "")); n++)
    if (femalePortraitIds.has(`P${String(n).padStart(3, "0")}`) === female) rank++;
  return slots[Math.min(rank - 1, slots.length - 1)];
}
// The faces are not evenly spaced in the main image, so each one has its own horizontal centre, in pixels.
const faceCentres = [
  [82, 246, 418, 588, 755, 925, 1104, 1270, 1443, 1615],
  [80, 248, 420, 590, 757, 935, 1104, 1281, 1481, 1674],
  [84, 251, 421, 596, 775, 950, 1130, 1303, 1486, 1679],
  [80, 259, 431, 604, 780, 954, 1130, 1310, 1490, 1675],
  [88, 262, 431, 605, 780, 956, 1131, 1311, 1499, 1676],
];
const PORTRAIT_SHEET = { width: 1774, height: 887 };
// Crops a square around the face; narrow enough to leave out the neighbouring portraits.
function portraitStyle(id) {
  const index = portraitTile(id),
    extra = index >= 50,
    size = extra ? 660 : 150,
    centre = extra ? [450, 1338][index - 50] : faceCentres[Math.floor(index / 10)][index % 10],
    top = extra ? 10 : Math.floor(index / 10) * (PORTRAIT_SHEET.height / 5) + 1,
    { width, height } = PORTRAIT_SHEET,
    percent = (value) => (value * 100).toFixed(3) + "%";
  return `background-image:url('assets/portraits/${extra ? "additional-women" : "demo-portrait-sprite"}.png');background-size:${percent(width / size)} ${percent(height / size)};background-position:${percent((centre - size / 2) / (width - size))} ${percent(top / (height - size))}`;
}
