// Integer-only hashing, so a seed gives the same world on every device.
export function hashInt(s, x, y = 0, z = 0) {
  let h = (s | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (x | 0), 0x85ebca6b); h ^= h >>> 13;
  h = Math.imul(h ^ (y | 0), 0xc2b2ae35); h ^= h >>> 16;
  h = Math.imul(h ^ (z | 0), 0x27d4eb2f); h ^= h >>> 15;
  h = Math.imul(h, 0x165667b1); h ^= h >>> 14;
  return h >>> 0;
}
export const hash2 = (s, x, y) => hashInt(s, x, y) / 4294967296;
export const hash3 = (s, x, y, z) => hashInt(s, x, y, z) / 4294967296;

export function seedFrom(text) {
  const t = String(text); let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return hashInt(h, t.length, 77);
}

export class Rng {
  constructor(seed) { this.a = hashInt(seed, 1); this.b = hashInt(seed, 2); this.c = hashInt(seed, 3); this.d = 1; for (let i = 0; i < 8; i++) this.next(); }
  next() {
    const t = (((this.a + this.b) | 0) + this.d) | 0; this.d = (this.d + 1) | 0;
    this.a = this.b ^ (this.b >>> 9); this.b = (this.c + (this.c << 3)) | 0;
    this.c = (this.c << 21) | (this.c >>> 11); this.c = (this.c + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(a, b) { return a + (b - a) * this.next(); }
  int(n) { return Math.floor(this.next() * n); }
  pick(list) { return list[this.int(list.length)]; }
}

const A = ['Amber', 'Quiet', 'Lost', 'Humming', 'Paper', 'Golden', 'Hollow', 'Little', 'Drowsy', 'Stray', 'Copper', 'Mossy', 'Second', 'Folded', 'Dusty', 'Bright'];
const B = ['Attic', 'Meadow', 'Harbor', 'Orchard', 'Lantern', 'Parcel', 'Valley', 'Garden', 'Island', 'Cellar', 'Marsh', 'Summit', 'Corner', 'Tide', 'Thicket', 'Morning'];
export const randomName = (r = Math.random) => `${A[Math.floor(r() * A.length)]} ${B[Math.floor(r() * B.length)]}`;
