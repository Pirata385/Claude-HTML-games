// First steps: one small thing to do at a time, ticked off by doing it. Only words and conditions; guide.js draws the card.
// now: how things are, was: how they were when the step began. point: the button that a step is about.
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const CHAPTERS = {
  god: { name: 'First steps', end: 'That is how a god begins. The handbook in the settings knows the rest.', steps: [
    { id: 'move', touch: 'Drag with one finger to move over your world.', keys: 'Drag with the mouse to move over your world.', done: (n, w) => far(n, w) > Math.max(10, w.D * 0.06) },
    { id: 'close', touch: 'Pinch to come closer, down to the grass if you like.', keys: 'Scroll to come closer, down to the grass if you like.', done: (n) => n.D < 160 },
    { id: 'shape', touch: 'Choose Raise below, then press on the land and hold.', keys: 'Choose Raise below, then hold the mouse on the land.', point: '[data-tool=raise]', done: (n, w) => n.strokes > w.strokes },
    { id: 'meet', touch: 'Take the hand again and tap a person, a beast or a town to get to know it.', keys: 'Take the hand again (0) and click a person, a beast or a town to get to know it.', point: '[data-tool=hand]', done: (n) => n.card },
    { id: 'time', touch: 'The arrows beside the clock change the pace of time. Speed it up and let some years go by.', keys: 'The arrows beside the clock, or the full stop key, speed up time. Let some years go by.', point: '.flow button:last-child', done: (n) => n.flow > 1 },
    { id: 'miracle', touch: 'Tap Land below to see the other tools. Open Sky and send rain.', keys: 'Click Land below to see the other tools. Open Sky and send rain.', point: '.groups', done: (n, w) => n.casts > w.casts },
    { id: 'down', touch: 'The figure at the top left takes you down there: as a god in a body, or as a mortal.', keys: 'The figure at the top left, or G, takes you down there: as a god in a body, or as a mortal.', point: '.descend', done: (n) => !!n.came },
  ] },
  hero: { name: 'A god in a body', end: 'Nothing here can stop you now. Rise whenever you want to be a god above again.', steps: [
    { id: 'walk', touch: 'The left thumb walks, the right one looks. Take a few steps.', keys: 'Click to hold the mouse, then walk with W A S D.', done: (n, w) => far(n, w) > 8 },
    { id: 'fly', touch: 'Tap the wings and fly.', keys: 'Press Space twice, or F, and fly.', point: '.thumb.fly', done: (n) => n.fly },
    { id: 'fast', touch: 'The double arrow makes you fast. Mountains will not stop you.', keys: 'Hold Shift in flight. Mountains will not stop you.', point: '.thumb.boost', done: (n) => n.speed > 90 },
    { id: 'burn', touch: 'Choose Heat vision, hold the big button and draw a line across something.', keys: 'Press 2 for Heat vision, hold the mouse button and draw a line across something.', point: '[data-power=heatray]', done: (n, w) => n.burnt > w.burnt },
    { id: 'level', touch: 'It has five strengths. Choose another one above the powers and try it.', keys: 'It has five strengths. R goes through them; try another one.', point: '.kinds', done: (n, w) => n.heat !== w.heat && n.burnt > w.burnt },
    { id: 'clap', touch: 'Choose Thunderclap, hold the big button, look at a hill and let go.', keys: 'Press 4 for Thunderclap, hold the mouse button, look at a hill and let go.', point: '[data-power=clap]', done: (n, w) => n.claps > w.claps },
    { id: 'hands', touch: 'Choose Hands, and you can do all that a mortal does: talk, trade, make things, learn magic. The bag is at the top.', keys: 'Press 8 for Hands, and you can do all that a mortal does: talk with E, trade, make things, learn magic. I opens the bag.', point: '[data-power=hands]', done: (n) => !!n.hands },
  ] },
  mortal: { name: 'A mortal life', end: 'The rest is yours to find out. Look after yourself.', steps: [
    { id: 'walk', touch: 'The left thumb walks, the right one looks. Find a tree.', keys: 'W A S D walks, the mouse looks. Find a tree.', done: (n, w) => far(n, w) > 10 },
    { id: 'wood', touch: 'Strike a tree with the big button until it falls, then gather the wood.', keys: 'Strike a tree with the left button until it falls, then gather the wood with E.', done: (n, w) => n.wood > w.wood },
    { id: 'bag', touch: 'Open your bag. A tap on a thing shows what it is good for.', keys: 'Press I to open your bag and see what each thing is good for.', done: (n) => n.bag },
    { id: 'make', touch: 'Make something: the hammer shows what your hands can do.', keys: 'Press K and make something with your hands.', done: (n, w) => n.made > w.made },
    { id: 'talk', touch: 'Find people and talk to one. Towns are marked on the strip above.', keys: 'Find people and talk to one with E. Towns are marked on the strip above.', done: (n, w) => n.met > w.met },
    { id: 'work', touch: 'Ask somebody for work, and do it. Coins open many doors.', keys: 'Ask somebody for work, and do it. Coins open many doors.', done: (n, w) => n.tasks > w.tasks },
    { id: 'door', touch: 'Walk up to the door of a house and go in. By day most of them are open.', keys: 'Walk up to the door of a house and go in with E. By day most of them are open.', done: (n) => !!n.inside },
  ] },
  space: { name: 'An endless box', end: 'Billions of bulbs are waiting. Nobody has counted them.', steps: [
    { id: 'turn', touch: 'Drag to turn around this world.', keys: 'Drag with the mouse to turn around this world.', done: (n, w) => Math.abs(n.yaw - w.yaw) > 0.4 },
    { id: 'out', touch: 'Pinch outwards until you see its neighbours, and tap another world.', keys: 'Scroll out until you see its neighbours, and click another world.', done: (n, w) => !!n.at && n.at !== w.at },
    { id: 'land', touch: 'Go down there and look around.', keys: 'Go down there and look around.', point: '.found .main', done: (n, w) => n.worlds > w.worlds },
  ] },
  bench: { name: 'Your workshop', end: 'It is yours. Set it free in any of your boxes and see how it gets on.', steps: [
    { id: 'pull', touch: 'Pull one of the round handles on the body.', keys: 'Pull one of the round handles on the body with the mouse.', done: (n, w) => n.plan !== w.plan },
    { id: 'chance', touch: 'The dice above vary it by chance. Try a few times.', keys: 'The dice above vary it by chance. Try a few times.', done: (n, w) => n.plan !== w.plan },
    { id: 'voice', touch: 'Open Voice and let it speak.', keys: 'Open Voice and let it speak.', done: (n, w) => n.calls > w.calls },
  ] },
};
export const chapterOf = (s) => (s.mode === 'space' ? 'space' : s.mode === 'bench' ? 'bench' : s.mode !== 'play' ? null : s.on ? (s.mortal ? 'mortal' : 'hero') : 'god');
// Where the player is in each chapter. The text is what the settings remember: "god:3,hero:x"; x is over or skipped.
export class Progress {
  constructor(text) { this.at = {}; for (const e of String(text || '').split(',')) { const [k, v] = e.split(':'); if (!CHAPTERS[k]) continue; const n = v === 'x' ? 'x' : Math.floor(Number(v)); if (n === 'x' || (n >= 0 && n < CHAPTERS[k].steps.length)) this.at[k] = n; } this.was = null; this.key = ''; }
  get text() { return Object.entries(this.at).map(([k, v]) => `${k}:${v}`).join(','); }
  step(s) { const c = chapterOf(s); return !c || this.at[c] === 'x' ? null : CHAPTERS[c].steps[this.at[c] || 0]; }
  // Returns { done, end, chapter } when the step at hand was just done.
  look(s) {
    const came = s.on && this.key.startsWith('god/'), q = came ? { ...s, on: false, came: true } : s, c = chapterOf(q), e = this.step(q); if (!e) { this.key = ''; return null; } const key = `${c}/${e.id}`; if (key !== this.key) { this.key = key; this.was = { ...q }; if (!q.came) return null; }
    if (!e.done(q, this.was)) { if (came) { this.key = ''; } return null; } const n = (this.at[c] || 0) + 1, end = n >= CHAPTERS[c].steps.length; this.at[c] = end ? 'x' : n; this.key = ''; return { done: e, end, chapter: c };
  }
  skip(c) { this.at[c] = 'x'; this.key = ''; } off() { for (const c of Object.keys(CHAPTERS)) this.at[c] = 'x'; } again() { this.at = {}; this.key = ''; }
}
