// Molecular scale: a live box of atoms sampled from the water under the camera. Bonds are springs
// whose stiffness and rest length come from the element table (interaction energy, covalent radii);
// atoms with free valence bond when they meet; thermal kicks at the cell's temperature break weak
// bonds (Boltzmann factor e^(−D/RT)). The same table drives the planet-scale chemistry.
(function (root) {
  const PR = root.PR = root.PR || {};
  const P = PR.pix;
  const EL = PR.EL, C = PR.chem;

  // Build a plausible bond graph for a formula: heavy atoms chained, hydrogens fill free valence,
  // leftover valence on neighbours becomes double/triple bonds.
  function topology(formula) {
    const atoms = [];
    for (const [sym, n] of Object.entries(C.parseFormula(formula))) for (let k = 0; k < n; k++) atoms.push(sym);
    const heavy = atoms.map((s, i) => [s, i]).filter(([s]) => s !== 'H').sort((a, b) => EL[b[0]].maxBonds - EL[a[0]].maxBonds);
    const hyd = atoms.map((s, i) => [s, i]).filter(([s]) => s === 'H');
    const val = atoms.map((s) => Math.max(1, EL[s].maxBonds || 1));
    const bonds = [];
    const free = (i) => val[i] - bonds.filter((b) => b[0] === i || b[1] === i).reduce((s, b) => s + b[2], 0);
    for (let k = 1; k < heavy.length; k++) { // attach each heavy atom to the earliest heavy atom with room
      const i = heavy[k][1];
      const j = heavy.slice(0, k).map((h) => h[1]).find((a) => free(a) > (a === heavy[0][1] ? 0 : 1)) ?? heavy[k - 1][1];
      bonds.push([j, i, 1]);
    }
    for (const [, h] of hyd) {
      const j = heavy.map((x) => x[1]).sort((a, b) => free(b) - free(a))[0];
      if (j !== undefined && free(j) > 0) bonds.push([j, h, 1]);
      else if (hyd.length > 1 && heavy.length === 0) { const o = hyd.find(([, x]) => x !== h && free(x) > 0); if (o) bonds.push([h, o[1], 1]); }
    }
    for (const b of bonds) while (b[2] < 3 && atoms[b[0]] !== 'H' && atoms[b[1]] !== 'H' && free(b[0]) > 0 && free(b[1]) > 0) b[2]++;
    return { atoms, bonds };
  }

  class Box {
    constructor() { this.atoms = []; this.bonds = []; this.key = ''; this.T = 300; }
    // composition: list of [formula, weight]
    fill(world, cell, wpx, hpx, scale) {
      this.key = cell + ':' + wpx + 'x' + hpx;
      this.atoms = []; this.bonds = [];
      this.W = wpx * scale; this.H = hpx * scale; // in picometres
      this.T = Math.max(150, world.T[cell] + 40 * world.vent[cell]);
      const ocean = world.height[cell] < 0 || world.precip[cell] > 0.04;
      const mix = [];
      if (ocean) mix.push(['H2O', 30]);
      const atm = world.atm;
      for (const g of ['N2', 'CO2', 'CH4', 'O2', 'H2', 'NH3', 'H2S']) if ((atm[g] || 0) > 1e-6) mix.push([C.SP[g].f, (ocean ? 1.5 : 12) * Math.pow(atm[g] / (world.pressure || 1), 0.4)]);
      for (const s of ['HCN', 'HCHO', 'AA', 'RIB', 'NUC', 'LIP', 'PO4', 'GLU', 'FEO']) {
        const c = world.aq[s][cell];
        if (c > 1e-7) mix.push([C.SP[s].f, PR.clamp(Math.log10(c / 1e-7) * 0.8, 0.3, 6)]);
      }
      if (ocean) { mix.push(['NaCl', 1.2]); }
      const area = (this.W * this.H) / 1e4; // in Å²
      let budget = PR.clamp(Math.round(area / 22), 40, 260);
      const tot = mix.reduce((s, m) => s + m[1], 0);
      const rng = new PR.RNG(cell * 7 + 1);
      for (const [f, wgt] of mix) {
        let n = Math.round(budget * wgt / tot / Math.max(1, C.parseFormula(f) ? Object.values(C.parseFormula(f)).reduce((a, b) => a + b, 0) / 3 : 1));
        if (wgt > 0 && n === 0 && rng.chance(0.6)) n = 1;
        for (let k = 0; k < n; k++) this.addMolecule(f, rng.range(0, this.W), rng.range(0, this.H), rng);
      }
      for (const a of this.atoms) { const v = this.thermalSpeed(a.el) ; a.vx = rng.normal() * v; a.vy = rng.normal() * v; }
    }
    addMolecule(formula, x, y, rng) {
      const top = topology(formula), base = this.atoms.length;
      const n = top.atoms.length;
      top.atoms.forEach((sym, k) => {
        const a = k / Math.max(1, n) * Math.PI * 2, r = n > 1 ? 40 + n * 12 : 0;
        this.atoms.push({ el: EL[sym], x: x + Math.cos(a) * r * rng.range(0.6, 1), y: y + Math.sin(a) * r * rng.range(0.6, 1), vx: 0, vy: 0, nb: 0 });
      });
      for (const [i, j, o] of top.bonds) this.bond(base + i, base + j, o);
    }
    bond(i, j, order) {
      const A = this.atoms[i], B = this.atoms[j];
      const D = C.bondEnergy(A.el.sym, B.el.sym, order);
      this.bonds.push({ i, j, order, D, r0: (A.el.rcov + B.el.rcov) * (order === 1 ? 1 : order === 2 ? 0.87 : 0.78) });
      A.nb += order; B.nb += order;
    }
    thermalSpeed(el) { return Math.sqrt(this.T / 300) * 260 / Math.sqrt(el.mass); } // pm per step, scaled
    step(dt) {
      const at = this.atoms, n = at.length, Wd = this.W, Hd = this.H;
      const fx = new Float32Array(n), fy = new Float32Array(n);
      const wrap = (d, L) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d);
      // Bonds are stiff compared with the thermal motion; explicit springs on hydrogen would blow up,
      // so they are solved as position constraints after integration (below). The pair repulsion
      // between atoms two bonds apart is what opens up bond angles.
      // non-bonded repulsion + gentle attraction (grid-free O(n²) is fine for a few hundred atoms)
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const A = at[i], B = at[j];
        const dx = wrap(B.x - A.x, Wd), dy = wrap(B.y - A.y, Hd);
        const d2 = dx * dx + dy * dy; if (d2 > 90000) continue;
        const d = Math.sqrt(d2) || 1, rmin = (A.el.rcov + B.el.rcov) * 1.35;
        let f = 0;
        if (d < rmin) f = -0.8 * (rmin - d) / d; else if (d < rmin * 1.8) f = 0.004 * (d - rmin) / d;
        fx[i] += f * dx; fy[i] += f * dy; fx[j] -= f * dx; fy[j] -= f * dy;
        // bond formation when atoms with free valence collide and the pair binds strongly
        if (d < rmin * 0.95 && Math.random() < 0.05) {
          const fa = Math.max(0, A.el.maxBonds) - A.nb, fb = Math.max(0, B.el.maxBonds) - B.nb;
          if (fa > 0 && fb > 0 && C.interaction(A.el.sym, B.el.sym) > 200 && !this.bonds.some((b) => (b.i === i && b.j === j) || (b.i === j && b.j === i))) this.bond(i, j, 1);
        }
      }
      // thermostat + integration
      const RT = 8.314e-3 * this.T;
      for (let i = 0; i < n; i++) {
        const a = at[i], m = a.el.mass;
        a.vx = (a.vx + fx[i] / m * dt * 40) * 0.985; a.vy = (a.vy + fy[i] / m * dt * 40) * 0.985;
        const v = this.thermalSpeed(a.el) * 0.12;
        a.vx += (Math.random() - 0.5) * v; a.vy += (Math.random() - 0.5) * v;
        a.x = (a.x + a.vx * dt + Wd) % Wd; a.y = (a.y + a.vy * dt + Hd) % Hd;
      }
      // bond constraints (mass-weighted projection) and removal of the stretching velocity
      for (let it = 0; it < 3; it++) for (const b of this.bonds) {
        const A = at[b.i], B = at[b.j];
        const dx = wrap(B.x - A.x, Wd), dy = wrap(B.y - A.y, Hd), d = Math.hypot(dx, dy) || 1;
        const wa = 1 / A.el.mass, wb = 1 / B.el.mass, corr = (d - b.r0) / d / (wa + wb) * 0.8;
        A.x = (A.x + dx * corr * wa + Wd) % Wd; A.y = (A.y + dy * corr * wa + Hd) % Hd;
        B.x = (B.x - dx * corr * wb + Wd) % Wd; B.y = (B.y - dy * corr * wb + Hd) % Hd;
        if (it === 0) {
          const ux = dx / d, uy = dy / d, rel = (B.vx - A.vx) * ux + (B.vy - A.vy) * uy, imp = rel / (wa + wb) * 0.9;
          A.vx += ux * imp * wa; A.vy += uy * imp * wa; B.vx -= ux * imp * wb; B.vy -= uy * imp * wb;
        }
      }
      // thermal bond breaking: Boltzmann factor of the bond energy
      for (let k = this.bonds.length - 1; k >= 0; k--) {
        const b = this.bonds[k];
        if (Math.random() < 0.3 * Math.exp(-b.D / (RT * 8))) {
          at[b.i].nb -= b.order; at[b.j].nb -= b.order; this.bonds.splice(k, 1);
        }
      }
    }
    // molecules currently in the box (connected components), for the legend
    census() {
      const n = this.atoms.length, parent = Array.from({ length: n }, (_, i) => i);
      const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
      for (const b of this.bonds) parent[find(b.i)] = find(b.j);
      const groups = new Map();
      for (let i = 0; i < n; i++) { const r = find(i); if (!groups.has(r)) groups.set(r, {}); const g = groups.get(r); g[this.atoms[i].el.sym] = (g[this.atoms[i].el.sym] || 0) + 1; }
      const out = {};
      for (const g of groups.values()) {
        const order = Object.keys(g).sort((a, b) => (a === 'C' ? -1 : b === 'C' ? 1 : a === 'H' ? -1 : b === 'H' ? 1 : a.localeCompare(b)));
        const f = order.map((s) => s + (g[s] > 1 ? g[s] : '')).join('');
        out[f] = (out[f] || 0) + 1;
      }
      return Object.entries(out).sort((a, b) => b[1] - a[1]);
    }
  }

  PR.molecular = { Box, topology };
})(typeof window !== 'undefined' ? window : globalThis);
