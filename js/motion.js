"use strict";
// Motion helpers. Charts move from the initial to the current assessment, so the animation itself shows growth.
// Everything is skipped when the device asks for reduced motion or the browser lacks the feature.
const GROWTH_MS = 900;
let growthRun = 0;
function motionAllowed() {
  return (
    typeof requestAnimationFrame === "function" &&
    typeof matchMedia === "function" &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
// Calls draw(progress) from 0 to 1. A newer run or render cancels the previous one.
function animateGrowth(draw) {
  const run = ++growthRun;
  if (!motionAllowed()) return;
  let start;
  const step = (now) => {
    if (run !== growthRun) return;
    start ??= now;
    const time = Math.min(1, (now - start) / GROWTH_MS);
    draw(1 - (1 - time) ** 3);
    if (time < 1) requestAnimationFrame(step);
  };
  draw(0);
  requestAnimationFrame(step);
}
// Cross-fades between two states of the page; update() runs immediately where transitions are unavailable.
function withTransition(update, after = () => {}) {
  if (!motionAllowed() || !document.startViewTransition) {
    update();
    after();
    return;
  }
  const transition = document.startViewTransition(update);
  transition.ready.catch(() => {});
  transition.finished.then(after, after);
}
