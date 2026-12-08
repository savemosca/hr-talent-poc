"use strict";
// Signed-in person and session checks. Does nothing when index.html is opened directly, without the server.
function clearImportedData() {
  try {
    for (const key of ["talentflow-import", "talentflow-view", "talentflow-user"]) sessionStorage.removeItem(key);
  } catch {}
}
async function checkAccount(active) {
  let response;
  try {
    response = await fetch("/auth/me" + (active ? "" : "?passive"));
  } catch {
    return; // Temporary network problem: the next check decides.
  }
  if (response.status === 401) {
    clearImportedData();
    location.replace("/login?message=expired");
    return;
  }
  if (!response.ok) return;
  const user = await response.json();
  let previous = null;
  try {
    previous = sessionStorage.getItem("talentflow-user");
    sessionStorage.setItem("talentflow-user", user.id);
  } catch {}
  if (previous && previous !== user.id) {
    // Someone else signed in from another tab: their view must not show the previous person's import.
    clearImportedData();
    location.reload();
    return;
  }
  $("account-name").textContent = user.name;
  $("account").hidden = false;
}
if (typeof location !== "undefined" && location.protocol.startsWith("http")) {
  // The dashboard works in the browser, so activity is reported once a minute to keep the session open.
  let active = false;
  for (const type of ["pointerdown", "keydown", "scroll"])
    addEventListener(type, () => (active = true), { passive: true, capture: true });
  setInterval(() => {
    checkAccount(active);
    active = false;
  }, 60000);
  // Also covers pages restored from the browser's back-forward cache after signing out.
  addEventListener("pageshow", (e) => e.persisted && checkAccount(false));
  $("account").onsubmit = clearImportedData;
  checkAccount(true);
}
