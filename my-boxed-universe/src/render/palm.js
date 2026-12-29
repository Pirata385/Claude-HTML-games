// A pair of hands over a table, seen from the outside. The same fingers as the hands inside the body (grip.js), but in the
// axes of the table: x to the right, y up, z towards whoever works there. Bent in plain code, for there are only two of them.
import * as THREE from 'three';
import { handGeometry } from './grip.js';
import { FINGERS, KNUCKLE, THUMB } from '../hero/wrap.js';
const M = () => new THREE.Matrix4(), E = new THREE.Euler(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), tone = (C) => [Math.floor(C / 65536) / 255, (Math.floor(C / 256) % 256) / 255, (C % 256) / 255];
let shape = null;
export class Palm {
  // side: 1 the right hand, -1 the left
  constructor(side) { this.side = side; shape = shape || handGeometry(); const n = shape.p.length / 3, g = this.geo = new THREE.BufferGeometry(); this.pos = new Float32Array(n * 3); this.nor = new Float32Array(n * 3); this.col = new Uint8Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aN', new THREE.BufferAttribute(this.nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 4, true)); this.m = Array.from({ length: 12 }, M); this.a = M(); this.now = null; this.want = { p: [0.3 * side, 0.1, 0.5], r: [-0.35, 0.3 * side, 0], curl: 0.3, elbow: [0.34 * side, 0.34, 0.95] }; }
  // The colours of whoever they belong to: tints as in creatures/human.js
  dye(tints, bare = false) { const T = tints.map(tone), paint = [null, T[0], bare ? T[0] : T[1], bare ? T[0] : T[2], T[0].map((v) => Math.min(1, v * 1.12 + 0.05))]; for (let i = 0; i < shape.p.length / 3; i++) { const q = paint[shape.c[i * 4 + 3]] || ONEC; for (let j = 0; j < 3; j++) this.col[i * 4 + j] = Math.min(255, shape.c[i * 4 + j] * q[j]); this.col[i * 4 + 3] = 0; } this.geo.attributes.aC.needsUpdate = true; }
  _turn(m, x, y, z, rx, ry, rz) { E.set(rx, ry, rz, 'YXZ'); return m.compose(V.set(x, y, z), Q.setFromEuler(E), ONE); }
  // k: how far towards the wished pose, 0..1
  move(k) {
    const w = this.want, n = this.now || (this.now = { p: w.p.slice(), r: w.r.slice(), curl: w.curl, elbow: w.elbow.slice() }), s = this.side, m = this.m; for (const f of ['p', 'r', 'elbow']) for (let i = 0; i < 3; i++) n[f][i] += (w[f][i] - n[f][i]) * k; n.curl += (w.curl - n.curl) * k; const c = n.curl; this._turn(m[0], ...n.p, ...n.r);
    FINGERS.forEach(([fx, len], i) => { const q = c * (1 + 0.06 * (i - 1.5)); this._turn(this.a, fx * s, 0, KNUCKLE, -1.42 * q, -0.05 * (i - 1.5) * s * (1 - c), 0); m[1 + i].multiplyMatrices(m[0], this.a); this._turn(this.a, 0, 0, -len, -1.72 * q, 0, 0); m[5 + i].multiplyMatrices(m[1 + i], this.a); }); this._turn(this.a, THUMB[0] * s, THUMB[1] - 0.008 * c, THUMB[2] - 0.006 * c, -(0.35 + 0.55 * c), (0.8 - 1.15 * c) * s, -0.5 * s); m[9].multiplyMatrices(m[0], this.a); this._turn(this.a, 0, 0, -0.034, -0.25 * c, -0.75 * c * s, 0); m[10].multiplyMatrices(m[9], this.a);
    const e = m[0].elements, x = e[12] + e[8] * 0.05, y = e[13] + e[9] * 0.05, z = e[14] + e[10] * 0.05, d = new THREE.Vector3(n.elbow[0] - x, n.elbow[1] - y, n.elbow[2] - z).normalize(), px = new THREE.Vector3(0, 1, 0).cross(d).normalize(), py = new THREE.Vector3().crossVectors(d, px); m[11].makeBasis(px.multiplyScalar(0.78), py.multiplyScalar(0.78), d.multiplyScalar(1.5)).setPosition(x, y, z); this._lay();
  }
  _lay() { const P = shape.p, N = shape.n, n = P.length / 3, f = this.side < 0; for (let i = 0; i < n; i++) { const o = f ? i - i % 3 + 2 - i % 3 : i, q = this.m[shape.part[i]].elements, x = f ? -P[i * 3] : P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = f ? -N[i * 3] : N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; for (let j = 0; j < 3; j++) { this.pos[o * 3 + j] = q[j] * x + q[4 + j] * y + q[8 + j] * z + q[12 + j]; this.nor[o * 3 + j] = q[j] * a + q[4 + j] * b + q[8 + j] * c; } } this.geo.attributes.position.needsUpdate = this.geo.attributes.aN.needsUpdate = true; }
  // Where the finger tips meet, in the axes of the table: what is held hangs there.
  tips(out = [0, 0, 0]) { V.set(0, -0.004, -0.02).applyMatrix4(this.m[6]); out[0] = V.x; out[1] = V.y; out[2] = V.z; return out; }
}
const ONEC = [1, 1, 1];
