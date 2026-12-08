"use strict";
// Whoever signs in next in this tab must not find data imported by the previous person.
try {
  for (const key of ["talentflow-import", "talentflow-view", "talentflow-user"]) sessionStorage.removeItem(key);
} catch {}
