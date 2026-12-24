// One 64 x 64 texture holds four pixel patterns: grass, rock, sand, leaves (R, G, B, A). 0.5 is neutral.
import * as THREE from 'three';
import { hash2 } from '../core/rng.js';
// Soft clouds without seams, for whatever flickers: three sizes of them in R and G, a finer one in B.
export function cloudTexture() {
  const n = 64, d = new Uint8Array(n * n * 4), at = (s, x, y, m) => { const gx = x / n * m, gy = y / n * m, X = Math.floor(gx), Y = Math.floor(gy), h = (a, b) => hash2(s, a % m, b % m), f = (t) => t * t * (3 - 2 * t), fx = f(gx - X), fy = f(gy - Y); return (h(X, Y) * (1 - fx) + h(X + 1, Y) * fx) * (1 - fy) + (h(X, Y + 1) * (1 - fx) + h(X + 1, Y + 1) * fx) * fy; }, sum = (s, x, y, m) => (at(s, x, y, m) * 0.55 + at(s + 1, x, y, m * 2) * 0.3 + at(s + 2, x, y, m * 4) * 0.15 - 0.5) * 1.5 + 0.5;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, c = (v) => Math.max(0, Math.min(255, v * 255)); d[i] = c(sum(21, x, y, 4)); d[i + 1] = c(sum(31, x, y, 4)); d[i + 2] = c(sum(41, x, y, 8)); d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function detailTexture() {
  const n = 64, d = new Uint8Array(n * n * 4), w = (v) => ((v % n) + n) % n;
  const tileNoise = (s, x, y, c) => { const gx = x / c, gy = y / c, X = Math.floor(gx), Y = Math.floor(gy), m = n / c, h = (a, b) => hash2(s, ((a % m) + m) % m, ((b % m) + m) % m), fx = gx - X, fy = gy - Y; return (h(X, Y) * (1 - fx) + h(X + 1, Y) * fx) * (1 - fy) + (h(X, Y + 1) * (1 - fx) + h(X + 1, Y + 1) * fx) * fy; };
  const step = (v, k) => Math.round(v * k) / k;
  // rock: angular plates from a wrapped Voronoi
  const pts = []; for (let i = 0; i < 26; i++) pts.push([hash2(9, i, 0) * n, hash2(9, i, 1) * n, hash2(9, i, 2)]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, g = 0.45 * tileNoise(1, x, y, 8) + 0.3 * hash2(2, x >> 1, y >> 1) + 0.25 * hash2(3, x, y);
    let a = 1e9, b = 1e9, id = 0; for (const p of pts) { const dx = Math.abs(w(x - p[0] + n / 2) - n / 2), dy = Math.abs(w(y - p[1] + n / 2) - n / 2), q = Math.max(dx, dy) + 0.35 * Math.min(dx, dy); if (q < a) { b = a; a = q; id = p[2]; } else if (q < b) b = q; }
    const rock = b - a < 1.1 ? 0.12 : 0.36 + id * 0.36 + (hash2(4, x, y) - 0.5) * 0.14, sand = 0.5 + 0.14 * Math.sin(y / n * 6.2832 * 5 + 2.2 * Math.sin(x / n * 6.2832)) + (hash2(5, x, y) - 0.5) * 0.24;
    const leaf = 0.55 * tileNoise(6, x, y, 8) + 0.45 * hash2(7, x >> 1, y >> 1);
    d[i] = 255 * step(g, 6); d[i + 1] = 255 * step(rock, 8); d[i + 2] = 255 * step(sand, 8); d[i + 3] = 255 * step(leaf, 5);
  }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}
