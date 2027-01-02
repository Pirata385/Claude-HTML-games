// What the boats of a town bring home: the commonest fish of its own water, asked for once and kept (fish.js, life/waters.js).
import { watersOf } from '../life/waters.js';
import { localCatch } from './fish.js';
const kept = new WeakMap();
// [[id, weight]], the commonest first; empty where there is no water, or nothing in it.
export function haulOf(l, t) { if (!l || !l.w || !t || !Number.isFinite(t.x)) return []; let m = kept.get(l); if (!m) kept.set(l, (m = new Map())); const k = `${t.id}|${Math.round(t.x)}|${Math.round(t.z)}`; let L = m.get(k); if (!L) { const W = watersOf(l); L = W.dead ? [] : localCatch(W, t.x, t.z, 8); if (m.size > 80) m.clear(); m.set(k, L); } return L; }
