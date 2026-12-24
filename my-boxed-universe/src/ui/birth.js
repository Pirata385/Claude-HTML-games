// The page on which a new Azhuran learns what it is: nobody chooses horns, elements or the dragon inside.
import { el } from './dom.js';
import { AFFINITY } from '../life/elements.js';
import { BODIES } from '../creatures/dragons.js';
import { depthOf, powerOf, READY } from '../mortal/elements.js';
import { rankOf } from '../life/azhuran.js';
import { hornText, rankText, dragonText } from './court.js';
const cap = (s) => s[0].toUpperCase() + s.slice(1), UP = ['', 'first', 'first two', 'first three', 'first four', 'first five'], RANK = { chosen: 'One such person lives for each element in the whole world. Nobody stands above them, whatever they wear.', royal: 'Only eleven horns may carry the crown.', noble: 'The old houses would open their doors to you.', middle: 'Guards, traders and craftspeople have as many.', common: 'Most people have as many, and the land lives by them.' };
const MOVES = { drake: 'It is low and heavy, and quick on the ground. It does not fly.', wyvern: 'It flies, and walks on its wings.', dragon: 'It flies, and few things on the ground are stronger.', lung: 'It has no wings and flies faster than all others.', hydra: 'Three heads that bite one after the other. It swims well and does not fly.', basilisk: 'Six legs and a body like a wall. It does not fly.' };
// All that was drawn, in words: { horns, rank, about, els: [{ el, n, c }], lines, dragon, moves }
export function revealed(b) {
  const d = depthOf(b.horns), many = b.els.length > 1, lines = [`${b.horns === 1 ? 'You may learn all five arts' : `You may learn the ${UP[d]} arts`} of ${many ? 'each of your elements' : 'your element'}${d > READY ? `; the ${d - READY > 1 ? 'last two' : 'fourth'} still sleep${d - READY > 1 ? '' : 's'}` : ''}. Using one opens the next.`, powerOf(b.horns) === 1 ? 'Your powers have the usual strength.' : `Your powers are ${powerOf(b.horns)} times as strong as usual.`]; if (b.tail === 'club') lines.push('Your tail ends in a club. With empty hands, a hard blow is a blow with the tail, and few stay on their feet.'); else lines.push(`Your tail ${b.tail === 'tuft' ? 'ends in a tuft' : 'is long and smooth'}, and empty hands have claws.`); if (b.wings) lines.push('You have wings of your own and fly without changing.');
  return { horns: hornText(b), rank: rankText(b), about: RANK[rankOf(b.horns)], els: b.els.map((e) => ({ el: e, n: AFFINITY[e].n, c: AFFINITY[e].c })), lines, dragon: dragonText(b), moves: MOVES[b.body] };
}
// go: what happens when the page is closed, in whatever way. Closing it does not draw again.
export function birthPage(ui, m, go) {
  const b = m.blood, f = revealed(b), pic = el('canvas', { class: 'portrait', width: 300, height: 190, role: 'img', 'aria-label': `Your other form, ${f.dragon}` }), id = `${b.body}~${b.coat}`, P = ui.app.living.portraits, D = BODIES[b.body], row = (i, ...k) => el('div', { class: 'come', style: `--i:${i}` }, ...k); let done = false;
  ui.dialog('wide birth', m.name, el('div', { class: 'pages' }, el('div', { class: 'about' }, el('div', { class: 'come', style: '--i:4' }, pic), el('div', { class: 'grow' }, row(0, el('p', { class: 'sum' }, `${f.horns}. ${f.rank}.`), el('p', {}, f.about)), row(1, el('div', { class: 'essence' }, ...f.els.map((e) => el('span', { style: `--e:rgb(${e.c.map(Math.round).join()})` }, e.n)))), row(2, ...f.lines.map((t) => el('p', {}, t))), row(4, el('p', {}, el('b', {}, `Inside you waits a ${f.dragon}, ${D.long} metres long.`), ` ${cap(f.moves)}`))))), el('div', { class: 'end' }, el('button', { class: 'main', onclick: () => ui.closeModal() }, 'Begin this life')));
  ui.modal.mine = 'come'; ui.modal.gone = () => { if (done) return; done = true; setTimeout(go, 0); }; const t0 = performance.now(); let was = -1; const step = () => { if (!pic.isConnected) return; const t = (performance.now() - t0) / 1000; if (t - was > 0.07) { was = t; P.draw(id, pic, { sp: 0, flap: D.wings ? 0.6 : 0 }, t, 0.7 + 0.5 * Math.sin(t * 0.3), 0.66); } requestAnimationFrame(step); }; step();
}
