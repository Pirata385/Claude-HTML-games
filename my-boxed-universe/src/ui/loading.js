// While the game loads, the first picture of the opening (basement/intro.js) stands in index.html, so that it is there before
// anything else is. From here it learns how far things are, and makes room for the real thing. The strip of tape at its lower
// edge only shows when it takes longer; it creeps along until the first word comes from the game.
const box = document.getElementById('boot'), tape = box && box.querySelector('b');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const loading = {
  to(k) { if (!tape) return; const now = new DOMMatrixReadOnly(getComputedStyle(tape).transform).a; tape.style.animation = 'none'; tape.style.transform = `scaleX(${now})`; void tape.offsetWidth; tape.style.transform = `scaleX(${Math.max(now, k)})`; },
  async done() { if (!box) return; this.to(1); await wait(120); box.classList.add('away'); wait(450).then(() => box.remove()); },
  drop() { if (box) box.remove(); },
};
