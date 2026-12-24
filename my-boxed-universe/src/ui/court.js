// Words and pages about the Azhurans: horns, elements, the dragon in somebody, and the court of a realm.
import { el } from './dom.js';
import { AFFINITY } from '../life/elements.js';
import { rankOf, RANKS } from '../life/azhuran.js';
import { SPECIES } from '../creatures/species.js';
import { nameOf } from '../creatures/dragons.js';
import { courtOf, adult } from '../life/court.js';
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven'], low = (s) => s.charAt(0).toLowerCase() + s.slice(1), and = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`), an = (s) => `${/^[aeiou]/.test(s) ? 'an' : 'a'} ${s}`;
export const hornText = (b) => `${NUM[b.horns]} ${b.horns === 1 ? 'horn' : 'horns'}`;
export const elementText = (b) => and(b.els.map((e) => AFFINITY[e].n.toLowerCase()));
export const dragonText = (b) => nameOf(b.body, b.coat, SPECIES[b.body].name);
export const bloodText = (b) => `${hornText(b)}, ${elementText(b)}${b.wings ? ', with wings' : ''}. In the other form ${an(dragonText(b))}.`;
export const rankText = (b) => RANKS[rankOf(b.horns)].name;
// The rows of the court for a realm's page.
export function courtRows(l, k) {
  const C = courtOf(l, k), age = (p) => Math.floor(l.year - p.born), row = (p, what) => el('div', { class: 'line flat' }, el('span', { class: 'grow' }, el('b', {}, p.name), el('small', {}, `${what}, ${age(p)}. ${bloodText(p.b)}`))), o = [el('h3', {}, 'The court')]; if (!C.ruler.b) return []; o.push(row({ ...C.ruler, b: C.ruler.b }, C.ruler.regent ? 'Regent, for want of eleven horns' : C.ruler.sex ? 'Queen' : 'King')); if (C.heir) o.push(row(C.heir, 'Heir, too young for the crown')); for (const c of C.kids) o.push(row(c, c.b.horns === 11 ? `${c.sex ? 'Daughter' : 'Son'} and heir` : c.sex ? 'Daughter' : 'Son')); for (const h of C.houses) o.push(row(h.head, h.name));
  o.push(el('h3', {}, 'The chosen')); if (C.chosen.length) for (const c of C.chosen) o.push(row(c, `Chosen of ${AFFINITY[c.el].n.toLowerCase()}${adult(l, c) ? '' : ', still a child'} at ${l.town(c.t).name}`)); else o.push(el('p', { class: 'none' }, 'No one with a single horn lives in this realm.')); return o;
}
export { low };
