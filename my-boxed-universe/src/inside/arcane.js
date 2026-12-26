// The school of magic from inside: how its rooms are laid out. put: see plan.js
export const ORDER = ['ember', 'frost', 'root', 'storm', 'tide', 'star'], TONES = [12, 0, 10, 1, 9, 5]; // the six elements as they stand in the hall, and the colours of their crystals (render/furniture.js)
export function arcane(q, put, shelve) {
  const S = { sure: true }, cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, L = q.z1 - q.z0, W = q.x1 - q.x0;
  // The hall under the tower: six crystals around a pattern on the floor.
  if (q.kind === 'atrium') { put(q, 'GLOBE', 0, cz, 0, S); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; put(q, 'CRYSTAL', s * 2.55, q.z1 - 3 - (i >> 1) * 3.65, 0, { ...S, c: TONES[i], el: ORDER[i] }); } for (const z of [cz - 3.2, cz + 3.2]) put(q, 'RUG2', 0, z, 1, { c: 4 }); for (const s of [-1, 1]) { put(q, 'BANNER', s * 2.4, q.z0 + 0.05, 0, { c: 1 }); put(q, 'BENCH', s * 4, q.z1 - 1.2, 0); } for (const z of [-3.4, 3.4]) put(q, 'CHANDELIER', 0, cz + z, 0); }
  if (q.kind === 'lesson') { put(q, 'BOARD', cx, q.z0 + 0.05, 0, S); put(q, 'DESK', cx + W * 0.28, q.z0 + 1.15, 2); for (let z = q.z0 + 3.4; z < q.z1 - 0.7; z += 1.55) for (const s of [-1.75, 0, 1.75]) put(q, 'SCHOOLDESK', cx + s - 0.3, z, 2); put(q, 'CHANDELIER', cx, cz, 0); }
  if (q.kind === 'arcana') { for (const turn of [0, 3]) shelve(q, ['magic', 'magic', 'magic'], turn, 1.6); put(q, 'TABLE', cx + 0.3, cz + 0.2, 0); put(q, 'STOOL', cx + 0.3, cz + 1, 2); put(q, 'CHANDELIER', cx, cz, 0); }
  // The training hall: the middle stays free.
  if (q.kind === 'arena') { for (const x of [-4.8, 0, 4.8]) put(q, 'DUMMY', x, q.z0 + 1.1, 0, S); for (const s of [-1, 1]) { for (const z of [q.z0 + 1.2, q.z1 - 1.2]) put(q, 'BRAZIER', s * (W / 2 - 1.1), z, 0, S); for (let z = q.z0 + 3.6; z < q.z1 - 2.6; z += 2.4) put(q, 'BENCH', s * (W / 2 - 0.45), z, s > 0 ? 1 : 3); } for (const x of [-4.3, 0, 4.3]) put(q, 'BANNER', x, q.z0 + 0.05, 0, { c: 1 }); for (const x of [-3.6, 3.6]) for (const z of [-3.6, 3.6]) put(q, 'CHANDELIER', x, cz + z, 0); }
}
