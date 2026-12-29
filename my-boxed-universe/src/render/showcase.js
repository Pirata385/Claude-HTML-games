// Things on shelves and racks as they stand in a room: how large, how they lean, and all of them as one shape.
import * as THREE from 'three';
import { Geo } from './geo.js';
import { goodsOf } from './goods.js';
import { ITEMS } from '../mortal/items.js';
import { SHELVES, TRUNK, TURNS, leans } from '../craft/stow.js';
import { turned } from '../inside/kit.js';
// How long arms are on a rack, in metres.
const LONG = { SPEAR: 1.5, STAFF: 1.45, BOW: 1.2, SWORD: 1, AXE: 0.86, PICK: 0.86, HAMMER: 1, CLUB: 0.78, ROD: 1.4, RIFLE: 1.02, SHOTGUN: 0.98, PISTOL: 0.32, REVOLVER: 0.3, SHIELD: 0.66, TORCH: 0.5 };
// How large a thing is on a shelf (k), or in a chest (none): { w, d, h, s }
export function sizeOn(k, id) { const e = goodsOf(id), I = ITEMS[id], S = SHELVES[k], big = !S ? TRUNK.big : S.arms ? (I.knife ? 0.36 : LONG[I.hold] || 0.36) : S.big, s = Math.min(S && S.arms ? 9 : 1.6, big / Math.max(e.w, e.d, e.h * (S ? 0.9 : 0.75))); return { w: e.w * s, d: e.d * s, h: e.h * s, s }; }
export const sizeIn = (id) => sizeOn('', id);
// Where it stands, in the axes of the shelf: at: { x, b, r, up } -> { at, lean, spin, yaw, s }
export function poseOn(k, id, at) {
  const S = SHELVES[k], z = sizeOn(k, id), r = (at.r || 0) / TURNS * Math.PI * 2, up = at.up === undefined ? leans(k, z) : at.up, y = S.y[Math.min(at.b, S.y.length - 1)]; if (!up) return { at: [at.x, y, S.z], lean: 0, spin: 0, yaw: r, s: z.s }; const lean = S.arms ? 1.44 : 1.2, high = Math.abs(z.w * Math.sin(r)) + Math.abs(z.d * Math.cos(r)); return { at: [at.x, y + high / 2 * Math.sin(lean) + 0.004, S.z + (S.arms ? 0 : 0.03)], lean, spin: r, yaw: 0, s: z.s };
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S1 = new THREE.Vector3(), V = new THREE.Vector3(), N = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
// l: [{ p: the piece of furniture, k: 'SHELF' | 'RACK' | 'WARES', id, at: { x, b, r, up } }]. One shape in the axes of the house, or null.
export function showcase(l) {
  const q = new Geo(); for (const { p, k, id, at } of l) {
    const e = goodsOf(id), o = poseOn(k, id, at), [x, z] = turned(o.at[0], o.at[2], p.turn || 0); Q.setFromEuler(E.set(o.lean, o.yaw - (p.turn || 0) * Math.PI / 2, 0, 'YXZ')); if (o.spin) Q.multiply(Q2.setFromAxisAngle(Y, o.spin)); M.compose(P.set(p.x + x, p.y + o.at[1], p.z + z), Q, S1.set(o.s, o.s, o.s)); const a = e.geo.attributes, A = a.position.array, B = a.aN.array, C = a.aC.array;
    for (let i = 0; i < e.n; i++) { V.fromArray(A, i * 3).applyMatrix4(M); N.set(B[i * 4], B[i * 4 + 1], B[i * 4 + 2]).applyQuaternion(Q); q.p.push(V.x, V.y, V.z); q.n.push(N.x, N.y, N.z, 0); const f = C[i * 4 + 3] > 80 && C[i * 4 + 3] < 240 ? 1.2 : 1 /* here a half stands for something else */; q.c.push(Math.min(255, C[i * 4] * f), Math.min(255, C[i * 4 + 1] * f), Math.min(255, C[i * 4 + 2] * f), C[i * 4 + 3] >= 240 ? 255 : 0); }
  } return q.count ? q : null;
}
