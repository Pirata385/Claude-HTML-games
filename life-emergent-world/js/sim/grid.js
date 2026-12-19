// Geodesic grid: subdivided icosahedron. Each mesh vertex is a cell; its region is the polygon formed
// by the centroids of the incident triangles (these polygons tile the sphere exactly).
// Everything is on the unit sphere: areas in steradians, lengths in radians. Multiply by R (or R²).
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});

  function triArea(ax, ay, az, bx, by, bz, cx, cy, cz) {
    // spherical triangle area (Van Oosterom & Strackee)
    const det = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
    const den = 1 + (ax * bx + ay * by + az * bz) + (bx * cx + by * cy + bz * cz) + (cx * ax + cy * ay + cz * az);
    return Math.abs(2 * Math.atan2(det, den));
  }
  function arc(ax, ay, az, bx, by, bz) {
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    return Math.atan2(Math.hypot(cx, cy, cz), ax * bx + ay * by + az * bz);
  }

  function buildGrid(level) {
    const t = (1 + Math.sqrt(5)) / 2;
    const P = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
    let F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
      3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    for (let i = 0; i < P.length; i += 3) { const r = Math.hypot(P[i], P[i + 1], P[i + 2]); P[i] /= r; P[i + 1] /= r; P[i + 2] /= r; }
    for (let s = 0; s < level; s++) {
      const cache = new Map(), NF = [];
      const mid = (a, b) => {
        const key = a < b ? a * 4194304 + b : b * 4194304 + a;
        let m = cache.get(key);
        if (m === undefined) {
          let x = P[3 * a] + P[3 * b], y = P[3 * a + 1] + P[3 * b + 1], z = P[3 * a + 2] + P[3 * b + 2];
          const r = Math.hypot(x, y, z); x /= r; y /= r; z /= r;
          m = P.length / 3; P.push(x, y, z); cache.set(key, m);
        }
        return m;
      };
      for (let f = 0; f < F.length; f += 3) {
        const a = F[f], b = F[f + 1], c = F[f + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        NF.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
      }
      F = NF;
    }
    const n = P.length / 3, nf = F.length / 3;
    const pos = Float64Array.from(P), tris = Uint32Array.from(F);

    // face centroids (on the sphere)
    const fc = new Float64Array(nf * 3);
    for (let f = 0; f < nf; f++) {
      const a = tris[3 * f], b = tris[3 * f + 1], c = tris[3 * f + 2];
      let x = pos[3 * a] + pos[3 * b] + pos[3 * c], y = pos[3 * a + 1] + pos[3 * b + 1] + pos[3 * c + 1], z = pos[3 * a + 2] + pos[3 * b + 2] + pos[3 * c + 2];
      const r = Math.hypot(x, y, z); fc[3 * f] = x / r; fc[3 * f + 1] = y / r; fc[3 * f + 2] = z / r;
    }
    // incident faces per vertex (CSR)
    const fStart = new Int32Array(n + 1);
    for (let i = 0; i < F.length; i++) fStart[tris[i] + 1]++;
    for (let i = 0; i < n; i++) fStart[i + 1] += fStart[i];
    const fill = fStart.slice(0, n), fList = new Int32Array(F.length);
    for (let f = 0; f < nf; f++) for (let k = 0; k < 3; k++) fList[fill[tris[3 * f + k]]++] = f;

    // order faces counter-clockwise around each vertex; neighbours follow the same order
    const nbrStart = fStart, nbr = new Int32Array(F.length), ordF = new Int32Array(F.length);
    const nextOf = (f, v) => { const k = tris[3 * f] === v ? 0 : tris[3 * f + 1] === v ? 1 : 2; return tris[3 * f + (k + 1) % 3]; };
    const prevOf = (f, v) => { const k = tris[3 * f] === v ? 0 : tris[3 * f + 1] === v ? 1 : 2; return tris[3 * f + (k + 2) % 3]; };
    for (let v = 0; v < n; v++) {
      const s = fStart[v], e = fStart[v + 1], cnt = e - s;
      let f = fList[s];
      for (let k = 0; k < cnt; k++) {
        ordF[s + k] = f; nbr[s + k] = nextOf(f, v);
        const want = prevOf(f, v);
        for (let m = s; m < e; m++) { const g = fList[m]; if (nextOf(g, v) === want) { f = g; break; } }
      }
    }

    // cell areas, polygons, lat/lon and tangent bases
    const area = new Float64Array(n), lat = new Float64Array(n), lon = new Float64Array(n);
    const sinLat = new Float64Array(n), cosLat = new Float64Array(n), east = new Float64Array(3 * n), north = new Float64Array(3 * n);
    const poly = new Float32Array(F.length * 3);
    for (let v = 0; v < n; v++) {
      const x = pos[3 * v], y = pos[3 * v + 1], z = pos[3 * v + 2];
      const s = fStart[v], e = fStart[v + 1];
      let A = 0;
      for (let k = s; k < e; k++) {
        const f1 = ordF[k], f2 = ordF[k + 1 < e ? k + 1 : s];
        A += triArea(x, y, z, fc[3 * f1], fc[3 * f1 + 1], fc[3 * f1 + 2], fc[3 * f2], fc[3 * f2 + 1], fc[3 * f2 + 2]);
        poly[3 * k] = fc[3 * f1]; poly[3 * k + 1] = fc[3 * f1 + 1]; poly[3 * k + 2] = fc[3 * f1 + 2];
      }
      area[v] = A;
      lat[v] = Math.asin(Math.max(-1, Math.min(1, z))); lon[v] = Math.atan2(y, x);
      sinLat[v] = z; cosLat[v] = Math.sqrt(Math.max(0, 1 - z * z));
      const h = Math.hypot(x, y) || 1e-12;
      east[3 * v] = -y / h; east[3 * v + 1] = x / h; east[3 * v + 2] = 0;
      north[3 * v] = -z * x / h; north[3 * v + 1] = -z * y / h; north[3 * v + 2] = h;
    }

    // unique edges; face length = arc between the centroids of the two triangles sharing the edge
    const ne = F.length / 2;
    const ea = new Int32Array(ne), eb = new Int32Array(ne), elen = new Float64Array(ne), eface = new Float64Array(ne);
    const edirA = new Float64Array(2 * ne), edirB = new Float64Array(2 * ne), nbrEdge = new Int32Array(F.length);
    const tang = (ax, ay, az, bx, by, bz, v, out, o) => {
      const d = ax * bx + ay * by + az * bz;
      let tx = bx - ax * d, ty = by - ay * d, tz = bz - az * d; const r = Math.hypot(tx, ty, tz); tx /= r; ty /= r; tz /= r;
      out[o] = tx * east[3 * v] + ty * east[3 * v + 1] + tz * east[3 * v + 2];
      out[o + 1] = tx * north[3 * v] + ty * north[3 * v + 1] + tz * north[3 * v + 2];
    };
    let ec = 0;
    for (let a = 0; a < n; a++) {
      const s = fStart[a], e = fStart[a + 1];
      for (let k = s; k < e; k++) {
        const b = nbr[k];
        if (b < a) continue;
        const fA = ordF[k], fB = ordF[k > s ? k - 1 : e - 1]; // faces on both sides of edge (a,b)
        ea[ec] = a; eb[ec] = b;
        elen[ec] = arc(pos[3 * a], pos[3 * a + 1], pos[3 * a + 2], pos[3 * b], pos[3 * b + 1], pos[3 * b + 2]);
        eface[ec] = arc(fc[3 * fA], fc[3 * fA + 1], fc[3 * fA + 2], fc[3 * fB], fc[3 * fB + 1], fc[3 * fB + 2]);
        tang(pos[3 * a], pos[3 * a + 1], pos[3 * a + 2], pos[3 * b], pos[3 * b + 1], pos[3 * b + 2], a, edirA, 2 * ec);
        tang(pos[3 * b], pos[3 * b + 1], pos[3 * b + 2], pos[3 * a], pos[3 * a + 1], pos[3 * a + 2], b, edirB, 2 * ec);
        ec++;
      }
    }
    // map every neighbour slot to its edge index
    const edgeKey = new Map();
    for (let e = 0; e < ne; e++) edgeKey.set(ea[e] * 4194304 + eb[e], e);
    for (let a = 0; a < n; a++) for (let k = fStart[a]; k < fStart[a + 1]; k++) {
      const b = nbr[k]; nbrEdge[k] = edgeKey.get(a < b ? a * 4194304 + b : b * 4194304 + a);
    }
    return { level, n, nf, pos, tris, nbrStart, nbr, nbrEdge, area, lat, lon, sinLat, cosLat, east, north,
      ne, ea, eb, elen, eface, edirA, edirB, polyStart: fStart, poly };
  }

  // Greedy walk to the cell whose centre is closest to the unit vector (x,y,z).
  function nearestCell(g, x, y, z, start) {
    let cur = start | 0;
    if (start === undefined || cur < 0 || cur >= g.n) {
      let bd = -2; for (let i = 0; i < 12; i++) { const d = g.pos[3 * i] * x + g.pos[3 * i + 1] * y + g.pos[3 * i + 2] * z; if (d > bd) { bd = d; cur = i; } }
    }
    let best = g.pos[3 * cur] * x + g.pos[3 * cur + 1] * y + g.pos[3 * cur + 2] * z;
    for (;;) {
      let nxt = -1;
      for (let k = g.nbrStart[cur]; k < g.nbrStart[cur + 1]; k++) {
        const b = g.nbr[k], d = g.pos[3 * b] * x + g.pos[3 * b + 1] * y + g.pos[3 * b + 2] * z;
        if (d > best) { best = d; nxt = b; }
      }
      if (nxt < 0) return cur;
      cur = nxt;
    }
  }

  // Cells within an angular radius (radians) of a cell, breadth-first. Returns an array of indices.
  function cellsWithin(g, c, radius) {
    const out = [c], seen = new Set(out), cx = g.pos[3 * c], cy = g.pos[3 * c + 1], cz = g.pos[3 * c + 2], cosR = Math.cos(radius);
    for (let q = 0; q < out.length; q++) {
      const a = out[q];
      for (let k = g.nbrStart[a]; k < g.nbrStart[a + 1]; k++) {
        const b = g.nbr[k];
        if (seen.has(b)) continue;
        seen.add(b);
        if (g.pos[3 * b] * cx + g.pos[3 * b + 1] * cy + g.pos[3 * b + 2] * cz >= cosR) out.push(b);
      }
    }
    return out;
  }

  L.buildGrid = buildGrid;
  L.nearestCell = nearestCell;
  L.cellsWithin = cellsWithin;
})(typeof self !== 'undefined' ? self : globalThis);
