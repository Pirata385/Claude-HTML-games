// Interface: top bar, side panel tabs (inspect, life, planet, elements, cataclysm), bottom bar, toasts.
(function () {
  const PR = window.PR;
  const $ = (id) => document.getElementById(id);
  let state, cam;
  let activeTab = 'inspect', refreshTimer = 0, dirtySoon = false, evType = 'meteor', evParams = {};
  const C = PR.chem, G = PR.genome;

  // ---------- formatting ----------
  function fmtAge(y) {
    if (y >= 1e9) return (y / 1e9).toFixed(3) + ' Gyr';
    if (y >= 1e6) return (y / 1e6).toFixed(y >= 1e8 ? 0 : 1) + ' Myr';
    if (y >= 1e3) return (y / 1e3).toFixed(1) + ' kyr';
    return y.toFixed(0) + ' yr';
  }
  function fmtRate(r) {
    if (!r) return 'paused';
    const sec = r * 31557600;
    if (sec < 1.5) return 'real time';
    if (sec < 3600) return (sec / 60).toFixed(sec < 600 ? 1 : 0) + ' min/s';
    if (sec < 86400) return (sec / 3600).toFixed(1) + ' h/s';
    if (r < 0.5) return (sec / 86400).toFixed(1) + ' days/s';
    if (r >= 1e6) return (r / 1e6).toFixed(r >= 1e7 ? 0 : 1) + ' Myr/s';
    if (r >= 1e3) return (r / 1e3).toFixed(0) + ' kyr/s';
    return r.toFixed(1) + ' yr/s';
  }
  const sci = (v, d = 1) => (v === 0 ? '0' : Math.abs(v) >= 0.01 && Math.abs(v) < 1e4 ? (+v.toPrecision(3)).toString() : v.toExponential(d));
  const degC = (K) => (K - 273.15).toFixed(1) + ' °C';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hueCss = (h, l = 55) => `hsl(${h.toFixed(0)},55%,${l}%)`;
  function latlon(i) {
    const { W, H, LAT } = PR.planet;
    const lat = LAT[(i / W) | 0], lon = ((i % W) + 0.5) * 360 / W - 180;
    return `${Math.abs(lat).toFixed(0)}°${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(0)}°${lon >= 0 ? 'E' : 'W'}`;
  }
  function pressureStr(b) { return b >= 0.01 ? b.toPrecision(3) + ' bar' : b >= 1e-6 ? (b * 1e6).toPrecision(3) + ' µbar' : b.toExponential(1) + ' bar'; }
  function concStr(mM) { return mM >= 1 ? mM.toPrecision(3) + ' mM' : mM >= 1e-3 ? (mM * 1e3).toPrecision(3) + ' µM' : mM >= 1e-6 ? (mM * 1e6).toPrecision(3) + ' nM' : mM.toExponential(1) + ' mM'; }

  // ---------- toasts ----------
  let lastEvoToast = 0;
  function toast(n) {
    // Routine speciation is frequent once life radiates: it goes to the chronicle, with at most one
    // pop-up every 20 s. Favourite-lineage, extinction and event notes always pop up.
    if (n.kind === 'evo') { const now = Date.now(); if (now - lastEvoToast < 20000) return; lastEvoToast = now; }
    const el = document.createElement('div');
    el.className = 'toast k-' + n.kind;
    el.textContent = `${fmtAge(n.age)} · ${n.text}`;
    if (n.kind === 'life' && /^Life!/.test(n.text)) {
      const btn = document.createElement('button'); btn.textContent = 'Watch it'; btn.className = 'primary';
      btn.onclick = () => { PR.main.watchFirstLife(); el.remove(); };
      el.appendChild(document.createElement('br')); el.appendChild(btn);
      setTimeout(() => el.remove(), 30000);
    }
    $('toasts').appendChild(el);
    while ($('toasts').children.length > 5) $('toasts').firstChild.remove();
    setTimeout(() => el.remove(), 7200);
    if (activeTab === 'life') dirtySoon = true;
  }

  // ---------- tabs ----------
  function show(tab) {
    activeTab = tab;
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    document.querySelectorAll('.tab').forEach((s) => { s.hidden = s.id !== 'tab-' + tab; });
    if (matchMedia('(max-width: 820px), (max-height: 500px)').matches) $('panel').classList.add('open');
    refresh();
  }

  function refresh() {
    if (!state || !state.world) return;
    const f = { inspect: renderInspect, life: renderLife, planet: renderPlanet, elements: renderElements, events: renderEvents }[activeTab];
    if (f) f();
  }

  // ---------- Inspect ----------
  function renderInspect() {
    const w = state.world, el = $('tab-inspect');
    if (state.selDeme && !w.life.demes.includes(state.selDeme)) {
      // the deme may have died: try the species
      const alt = w.life.demes.find((d) => d.sp === state.selDeme.sp);
      state.selDeme = alt || null;
    }
    let html = '';
    if (state.selDeme) html += demeHTML(state.selDeme);
    else if (state.selSpecies && w.life.species.get(state.selSpecies)) html += speciesHTML(w.life.species.get(state.selSpecies));
    if (state.selCell >= 0) html += cellHTML(state.selCell);
    if (!html) html = `<p class="muted">Click the planet to inspect a place, or a creature when zoomed into the Life scale.</p>
      <p class="muted">Zoom with the wheel or the slider: star system → globe → map → organisms → atoms.</p>`;
    el.innerHTML = html;
    bindCommon(el);
    portraitCanvas = $('portrait');
    if (portraitCanvas) { if (!portraitFB) portraitFB = new PR.pix.FB(160, 110); drawPortrait(); }
  }

  function cellHTML(i) {
    const w = state.world, ocean = w.height[i] < 0;
    const top = PR.geochem.AQ.map((s) => [s, w.aq[s][i]]).filter(([, c]) => c > 1e-9).sort((a, b) => b[1] - a[1]).slice(0, 9);
    const maxC = top.length ? Math.log10(top[0][1] / 1e-9) : 1;
    const metals = ['Fe', 'Ni', 'Mg', 'Mo', 'Zn', 'Cu', 'Mn', 'Co', 'Ca', 'B', 'P', 'W'].map((s) => [s, PR.geochem.availability(w, i, s)]).sort((a, b) => b[1] - a[1]);
    const promise = PR.geochem.abioticPromise(w, i);
    let h = `<h3>Place · ${latlon(i)}</h3><div class="kv">
      <span>Surface</span><span>${ocean ? `sea, ${(-w.height[i]).toFixed(0)} m deep` : `land, ${w.height[i].toFixed(0)} m`}${w.vent[i] > 0 ? ' · hydrothermal vent' : ''}${w.volcano[i] > 0.6 ? ' · volcano' : ''}</span>
      <span>Temperature</span><span>${degC(w.T[i])}${w.T[i] > w.Tboil ? ' (boiling)' : ''}</span>
      <span>Ice cover</span><span>${Math.round(w.ice[i] * 100)}%</span>
      <span>Rain</span><span>${(w.precip[i] * 1000).toFixed(0)} mm/yr</span>
      <span>Sunlight</span><span>${Math.round(w.light[i] * 340)} W/m²</span>
      <span>UV at surface</span><span>${sci(w.uv[i], 2)} × today's Earth</span>
      <span>Water activity</span><span>${w.waterAct[i].toFixed(2)}${w.waterAct[i] < 0.3 ? ' (evaporating pools)' : ''}</span>
      ${ocean ? `<span>pH</span><span>${w.pH.toFixed(1)}</span>` : ''}
      <span>Promise of life</span><span>${promise > 0 ? promise.toExponential(1) : '—'}</span>
    </div>`;
    if (top.length) {
      h += '<h3>Dissolved</h3><table class="data">';
      for (const [s, c] of top) h += `<tr><td>${esc(C.SP[s].name)}</td><td class="n barcell"><i style="width:${Math.max(2, 100 * Math.log10(c / 1e-9) / maxC)}%"></i><span>${concStr(c)}</span></td></tr>`;
      h += '</table>';
    }
    h += '<h3>Elements in reach</h3><p>' + metals.map(([s, a]) => `<span class="pill el" data-el="${s}">${s} ${a.toFixed(2)}</span>`).join('') + '</p>';
    const L = w.life;
    const here = L ? L.demes.filter((d) => d.cell === i).sort((a, b) => b.B - a.B) : [];
    if (here.length) {
      h += '<h3>Living here</h3><div class="list">';
      for (const d of here) {
        const sp = L.species.get(d.sp);
        h += `<div class="item ${state.selDeme === d ? 'sel' : ''}" data-deme="${d.id}"><span class="swatch" style="background:${hueCss(d.g.t.hue)}"></span><span class="grow">${esc(sp ? sp.name : '?')}</span><span class="muted">${sci(d.B)} mol C</span></div>`;
      }
      h += '</div>';
    }
    h += `<p><button data-act="zoomcell" data-cell="${i}">Zoom into this place</button></p>`;
    return h;
  }

  function enzymeRows(g) {
    return g.enz.map((e) => {
      const rx = C.RX[e.rx], fit = C.cofactorFit(rx, e.cof);
      return `<tr><td>${esc(rx.name)}${e.dup ? ' <span class="muted">(spare copy)</span>' : ''}</td><td><span class="pill el" data-el="${e.cof}">${e.cof}</span></td><td class="n">${Math.round(e.eff * 100)}%</td><td class="n">${fit.toFixed(2)}</td></tr>`;
    }).join('');
  }

  function fmtSpeed(v) {
    if (v >= 1) return v.toFixed(1) + ' m/s';
    if (v >= 1e-3) return (v * 1000).toFixed(v >= 0.01 ? 0 : 1) + ' mm/s';
    return (v * 1e6).toFixed(v >= 1e-5 ? 0 : 1) + ' µm/s';
  }
  function demeHTML(d) {
    const w = state.world, L = w.life, sp = L.species.get(d.sp), g = d.g, ph = d.ph;
    const fav = L.favorite === d.sp;
    const N = d.B * 12 / Math.max(1e-30, ph.massG * 0.1);
    const t = g.t;
    let h = `<canvas class="portrait" id="portrait" width="160" height="110"></canvas><h3>Organism</h3><p class="big"><button class="star ${fav ? 'on' : ''}" data-fav="${d.sp}" title="Favourite this lineage">★</button>${esc(sp ? sp.name : '?')}</p>
      <p class="muted">${esc(G.describe(g))}</p><div class="kv">
      <span>Body size</span><span>${PR.formatLength(ph.size)}</span>
      <span>Individuals here</span><span>≈ ${sci(N)}</span>
      <span>Biomass here</span><span>${sci(d.B)} mol C</span>
      <span>Fitness here</span><span>${Math.round((d.perf || 0) * 100)}%</span>
      <span>Optimum temperature</span><span>${degC(t.tOpt)} ± ${t.tWidth.toFixed(0)}</span>
      <span>Habitat</span><span>${ph.land ? 'land' : 'water'} · salt ${t.salt.toFixed(2)}</span>
      <span>UV / O₂ tolerance</span><span>${t.uvTol.toFixed(2)} / ${t.o2Tol.toFixed(2)}</span>
      <span>Top speed</span><span>${fmtSpeed(ph.speed)} · ${ph.blps < 10 ? ph.blps.toFixed(1) : Math.round(ph.blps)} body lengths/s${ph.diet === 'predator' ? ' · hunts' : ''}</span>
      ${ph.legReq ? `<span>Legs</span><span>thickness ${(g.b.appThick * 100).toFixed(0)}% of length (needs ${(ph.legReq * 100).toFixed(0)}% at ${PR.genome.env.g.toFixed(1)} m/s²)</span>` : ''}
      <span>Domain</span><span>${ph.euk ? 'eukaryote' : 'prokaryote'}${g.b.plast ? ' · with chloroplasts' : ''}</span>
      <span>Shell</span><span>${t.shell.toFixed(2)}</span>
      <span>Multicellular</span><span>${ph.multicell ? 'yes' : 'no'} (adhesion ${t.adhesion.toFixed(2)})</span>
      <span>Body plan</span><span>${PR.genome.bodyPlanText(g)}</span>
      <span>Mutation rate</span><span>10<sup>${t.mutRate.toFixed(1)}</sup></span>
    </div>
    <h3>Enzymes</h3><table class="data"><tr class="muted"><td>Reaction</td><td>Metal</td><td class="n">Eff.</td><td class="n">Fit</td></tr>${enzymeRows(g) || '<tr><td colspan=4 class="muted">none</td></tr>'}</table>
    <p class="muted">Fit: how well the metal binds the reaction's key atom, from the periodic-table interaction values (Sabatier principle).</p>
    <p><button data-act="follow" data-sp="${d.sp}">Follow</button> <button data-act="zoomdeme" data-deme="${d.id}">Zoom to it</button>${state.selAgent && state.selAgent.demeId === d.id && state.selAgent.stage !== 'dead' ? ` <button data-act="track" class="${state.mw.track === state.selAgent ? 'on' : ''}">${state.mw.track === state.selAgent ? 'Tracking' : 'Track this individual'}</button>` : ''}</p>`;
    if (sp) h += lineageHTML(sp);
    return h;
  }

  function speciesHTML(sp) {
    const L = state.world.life;
    return `<h3>Species</h3><p class="big"><button class="star ${L.favorite === sp.id ? 'on' : ''}" data-fav="${sp.id}">★</button>${esc(sp.name)}</p>
      <p class="muted">${esc(G.describe(sp.founder))}</p>
      <div class="kv"><span>Appeared</span><span>${fmtAge(sp.born)}</span><span>Status</span><span>${sp.died !== null ? 'extinct at ' + fmtAge(sp.died) : 'alive, ' + sci(sp.B) + ' mol C'}</span></div>
      <h3>Founder's enzymes</h3><table class="data">${enzymeRows(sp.founder)}</table>${lineageHTML(sp)}`;
  }

  function lineageHTML(sp) {
    const L = state.world.life, chain = [];
    let s = sp; while (s && chain.length < 14) { chain.push(s); s = L.species.get(s.parent); }
    return '<h3>Lineage</h3><div class="list">' + chain.map((s) => `<div class="item" data-species="${s.id}"><span class="swatch" style="background:${hueCss(s.hue)}"></span><span class="grow">${esc(s.name)}</span><span class="muted">${fmtAge(s.born)}${s.died !== null ? ' †' : ''}</span></div>`).join('') + (s ? '<div class="muted">…</div>' : '') + '</div>';
  }

  // ---------- Life ----------
  function renderLife() {
    const w = state.world, L = w.life, el = $('tab-life');
    const alive = L ? [...L.species.values()].filter((s) => s.died === null && s.established).sort((a, b) => b.B - a.B) : [];
    let h = '<h3>Biosphere</h3>';
    if (!w.firstLife) {
      const wait = w.abioRate > 0 ? 1 / w.abioRate : Infinity;
      h += `<p>No life yet. Chemistry is running.</p><div class="kv"><span>Prebiotic index</span><span>${w.prebiotic > 0 ? w.prebiotic.toExponential(1) : '0'}</span>
        <span>Expected wait for life</span><span>${isFinite(wait) ? '~' + fmtAge(wait) : 'never, as things stand'}</span></div>
        <p class="muted">Life needs polymers (peptides, RNA), membranes (fatty acids), an energy source and liquid water. Tidal pools that dry out, clays and hydrothermal vents help. Try the "Promise of life" overlay.</p>`;
    } else {
      h += `<div class="kv"><span>First life</span><span>${fmtAge(w.firstLife.age)}</span><span>Species alive</span><span>${alive.length}</span>
        <span>Extinctions</span><span>${L.extinctions}</span><span>Living biomass</span><span>${sci(L.biomass)} mol C</span></div>`;
    }
    h += '<h3>Tree of life</h3><canvas class="tree" id="treeCanvas" width="316" height="220"></canvas><p class="muted">Time runs left to right. Click a branch to select it.</p>';
    if (alive.length) {
      h += '<h3>Living species</h3><div class="list">';
      for (const s of alive.slice(0, 60)) h += `<div class="item ${state.selSpecies === s.id ? 'sel' : ''}" data-species="${s.id}"><button class="star ${L.favorite === s.id ? 'on' : ''}" data-fav="${s.id}">★</button><span class="swatch" style="background:${hueCss(s.hue)}"></span><span class="grow">${esc(s.name)}</span><span class="muted">${sci(s.B)}</span></div>`;
      h += '</div>';
    }
    h += '<h3>Chronicle</h3><div class="chron">' + w.log.slice().reverse().slice(0, 80).map((n) => `<div class="k-${n.kind}"><span class="t">${fmtAge(n.age)}</span>${esc(n.text)}</div>`).join('') + '</div>';
    el.innerHTML = h;
    bindCommon(el);
    drawTree($('treeCanvas'));
  }

  function treeLayout() {
    const L = state.world.life; if (!L) return null;
    let list = [...L.species.values()].filter((s) => s.established);
    if (list.length > 260) {
      const keep = new Set();
      for (const s of list) if (s.died === null) { let x = s; while (x && !keep.has(x.id)) { keep.add(x.id); x = L.species.get(x.parent); } }
      const extinct = list.filter((s) => !keep.has(s.id)).sort((a, b) => b.maxB - a.maxB).slice(0, Math.max(0, 260 - keep.size));
      for (const s of extinct) keep.add(s.id);
      list = list.filter((s) => keep.has(s.id));
    }
    const ids = new Set(list.map((s) => s.id));
    const kids = new Map();
    const roots = [];
    for (const s of list) {
      let p = s.parent; while (p && !ids.has(p)) { const ps = L.species.get(p); p = ps ? ps.parent : null; }
      if (p) { if (!kids.has(p)) kids.set(p, []); kids.get(p).push(s); } else roots.push(s);
    }
    const order = [];
    const visit = (s) => { order.push(s); (kids.get(s.id) || []).sort((a, b) => a.born - b.born).forEach(visit); };
    roots.sort((a, b) => a.born - b.born).forEach(visit);
    const parentOf = new Map(); for (const [p, ks] of kids) for (const k of ks) parentOf.set(k.id, p);
    return { order, parentOf };
  }

  function drawTree(cv) {
    if (!cv) return;
    const w = state.world, L = w.life, g = cv.getContext('2d');
    g.fillStyle = '#0a0d18'; g.fillRect(0, 0, cv.width, cv.height);
    const lay = treeLayout();
    if (!lay || !lay.order.length) { g.fillStyle = '#556'; g.font = '11px monospace'; g.fillText(w.firstLife ? 'No established species.' : 'Nothing has lived yet.', 10, 20); return; }
    const t0 = w.firstLife ? w.firstLife.age : lay.order[0].born, t1 = w.age;
    const X = (t) => 6 + (cv.width - 12) * (t - t0) / Math.max(1, t1 - t0);
    const n = lay.order.length, dy = (cv.height - 12) / Math.max(1, n);
    const Y = new Map(); lay.order.forEach((s, k) => Y.set(s.id, 6 + k * dy + dy / 2));
    cv._hit = [];
    // event markers
    for (const e of w.events) { if (e.age < t0) continue; g.fillStyle = '#ff6a5a33'; g.fillRect(X(e.age) - 1, 0, 2, cv.height); }
    for (const s of lay.order) {
      const y = Y.get(s.id), x0 = X(s.born), x1 = X(s.died !== null ? s.died : t1);
      const p = lay.parentOf.get(s.id);
      const fav = PR.life.isFavClade(L, s.id);
      g.strokeStyle = fav ? '#ffd24a' : s.died !== null ? '#4a5068' : hueCss(s.hue, 60);
      g.lineWidth = s.died === null ? Math.max(1, Math.min(4, Math.log10(s.B + 1) - 4)) : 1;
      if (p) { g.beginPath(); g.moveTo(Math.round(x0) + 0.5, Y.get(p)); g.lineTo(Math.round(x0) + 0.5, y); g.lineWidth = 1; g.stroke(); g.lineWidth = s.died === null ? Math.max(1, Math.min(4, Math.log10(s.B + 1) - 4)) : 1; }
      g.beginPath(); g.moveTo(x0, Math.round(y) + 0.5); g.lineTo(Math.max(x0 + 1, x1), Math.round(y) + 0.5); g.stroke();
      if (state.selSpecies === s.id) { g.strokeStyle = '#fff'; g.strokeRect(x0 - 2, y - 3, Math.max(4, x1 - x0) + 4, 6); }
      cv._hit.push({ y, x0, x1, id: s.id });
    }
    cv.onclick = (e) => {
      const r = cv.getBoundingClientRect(), y = (e.clientY - r.top) * cv.height / r.height;
      let best = null, bd = 1e9;
      for (const hh of cv._hit) { const d = Math.abs(hh.y - y); if (d < bd) { bd = d; best = hh; } }
      if (best) { selectSpecies(best.id); }
    };
  }

  function selectSpecies(id) {
    const L = state.world.life;
    state.selSpecies = id;
    const d = L.demes.filter((x) => x.sp === id).sort((a, b) => b.B - a.B)[0];
    state.selDeme = d || null;
    if (d) state.selCell = d.cell;
    show('inspect');
  }

  // Where the planet sits in its star's habitable zone (insolation, log scale), now and as the
  // star brightens with age.
  function hzBar(w) {
    const hz = w.star.hz; if (!hz) return '';
    const S = w.S0 / 1361 / (w.orbitalForcing || 1), lo = Math.log(hz.outer * 0.6), hi = Math.log(hz.inner * 1.4);
    const pos = (v) => PR.clamp((Math.log(v) - lo) / (hi - lo) * 100, 0, 100).toFixed(1);
    const Lfut = w.star.L0 * (0.7 + 0.3 * Math.min(1, (w.age + 2e9) / (0.46 * w.star.lifetime))) / w.planet.au ** 2;
    const where = S > hz.inner ? 'too close: runaway greenhouse' : S < hz.outer ? 'too far: even thick CO₂ cannot keep it warm' : 'inside the habitable zone';
    return `<div class="hz"><div class="hzband" style="left:${pos(hz.outer)}%;width:${(pos(hz.inner) - pos(hz.outer)).toFixed(1)}%"></div>
      <div class="hzmark" style="left:${pos(S)}%" title="now"></div><div class="hzmark future" style="left:${pos(Lfut)}%" title="in 2 billion years"></div>
      <span class="hzl">outer edge</span><span class="hzr">inner edge</span></div>
      <p class="muted">Habitable zone (Kopparapu et al.): ${where}. ◆ now, ◇ in 2 Gyr as the star brightens.</p>`;
  }

  // ---------- Planet ----------
  function renderPlanet() {
    const w = state.world, s = w.star, p = w.planet, a = w.atm;
    const Pt = w.pressure;
    const gases = Object.entries(a).filter(([k, v]) => typeof v === 'number' && k !== 'O3scale' && v > 1e-12).sort((x, y) => y[1] - x[1]);
    let h = `<h3>${esc(p.name)}</h3><div class="kv">
      <span>Mass / radius</span><span>${p.mass.toFixed(2)} / ${p.radius.toFixed(2)} Earth</span>
      <span>Surface gravity</span><span>${p.g.toFixed(1)} m/s²</span>
      <span>Escape velocity</span><span>${(p.vEsc / 1000).toFixed(1)} km/s</span>
      <span>Orbit</span><span>${p.au.toFixed(2)} AU · year ${(p.year * 365.25).toFixed(0)} days</span>
      <span>Day · axial tilt</span><span>${p.day.toFixed(0)} h · ${p.tilt.toFixed(0)}°</span>
      <span>Sunlight (now)</span><span>${(w.S0 / 1361).toFixed(2)} × Earth</span>
    </div>${hzBar(w)}<div class="kv">
      <span>Mean temperature</span><span>${degC(w.meanT)}</span>
      <span>Surface pressure</span><span>${Pt.toPrecision(3)} bar</span>
      <span>Water boils at</span><span>${degC(w.Tboil)}</span>
      <span>Greenhouse depth τ</span><span>${w.tau.toFixed(2)}</span>
      <span>Ozone shield</span><span>${Math.round(Math.min(1, w.ozone) * 100)}%</span>
      <span>Ocean pH</span><span>${w.pH.toFixed(2)}</span>
    </div>
    <h3>Star · ${esc(s.name)}</h3><div class="kv">
      <span>Mass</span><span>${s.mass.toFixed(2)} Sun</span><span>Temperature</span><span>${s.Teff.toFixed(0)} K</span>
      <span>Luminosity now</span><span>${PR.climate.luminosity(w).toFixed(2)} Sun</span><span>Main-sequence life</span><span>${fmtAge(s.lifetime)}</span></div>
    <h3>Atmosphere</h3><table class="data">${gases.map(([k, v]) => `<tr><td>${esc(C.SP[k] ? C.SP[k].name : k)}</td><td class="n">${pressureStr(v)}</td><td class="n">${(100 * v / Pt).toPrecision(2)}%</td></tr>`).join('')}</table>
    <h3>Escape (Jeans parameter λ)</h3><p>${Object.entries(w.escape).map(([g, j]) => `<span class="pill" title="λ = ${j.lambda.toFixed(0)}">${g} ${j.retained ? 'kept' : '<span class="warn">escaping</span>'}</span>`).join('')}</p>
    <h3>Carbon cycle</h3><div class="kv"><span>Volcanic CO₂</span><span>${sci(w.flux.outgas)} mol/yr</span><span>Weathering sink</span><span>${sci(w.flux.weather)} mol/yr</span><span>· of which seafloor</span><span>${sci(w.flux.seafloor || 0)} mol/yr</span></div>
    <h3>History</h3><canvas class="chart" id="histCanvas" width="316" height="150"></canvas>
    <div class="legend"><span style="color:#ff8a5a">■ temperature</span><span style="color:#6ad0ff">■ O₂ (log)</span><span style="color:#c8c8c8">■ CO₂ (log)</span><span style="color:#d8913a">■ CH₄ (log)</span><span style="color:#7fe08a">■ species</span></div>`;
    $('tab-planet').innerHTML = h;
    drawHistory($('histCanvas'));
  }

  function drawHistory(cv) {
    const w = state.world, H = w.history, g = cv.getContext('2d');
    g.fillStyle = '#0a0d18'; g.fillRect(0, 0, cv.width, cv.height);
    if (H.length < 2) return;
    const t0 = H[0].age, t1 = H[H.length - 1].age, X = (t) => 4 + (cv.width - 8) * (t - t0) / Math.max(1, t1 - t0);
    const line = (f, lo, hi, col) => {
      g.strokeStyle = col; g.lineWidth = 1; g.beginPath();
      H.forEach((h, k) => { const v = PR.clamp((f(h) - lo) / (hi - lo), 0, 1); const y = cv.height - 4 - v * (cv.height - 8); k ? g.lineTo(X(h.age), y) : g.moveTo(X(h.age), y); });
      g.stroke();
    };
    const lg = (v) => Math.log10(Math.max(1e-9, v || 1e-9));
    for (const e of w.events) if (e.age >= t0) { g.fillStyle = '#ff6a5a44'; g.fillRect(X(e.age), 0, 2, cv.height); }
    line((h) => h.T, 200, 400, '#ff8a5a');
    line((h) => lg(h.O2), -8, 0.5, '#6ad0ff');
    line((h) => lg(h.CO2), -5, 1, '#c8c8c8');
    line((h) => lg(h.CH4), -8, -1, '#d8913a');
    const maxS = Math.max(5, ...H.map((h) => h.species));
    line((h) => h.species, 0, maxS, '#7fe08a');
    g.fillStyle = '#8a92ac'; g.font = '10px monospace'; g.fillText(fmtAge(t0), 4, 10); g.fillText(fmtAge(t1), cv.width - 60, 10);
  }

  // ---------- Elements ----------
  function renderElements() {
    const el = $('tab-elements'), sel = PR.EL[state.selElement] || PR.EL.Fe;
    const pos = (e) => e.fblock ? { r: e.period + 2, c: 3 + e.fIndex } : { r: e.period, c: e.group };
    let maxI = 1; for (const e of PR.ELEMENTS) maxI = Math.max(maxI, C.interaction(sel.sym, e.sym));
    const cells = [];
    for (const e of PR.ELEMENTS) {
      const p = pos(e), v = C.interaction(sel.sym, e.sym) / maxI;
      const bg = `hsl(${(1 - v) * 240},70%,${20 + v * 45}%)`;
      cells.push(`<button class="el ${e.sym === sel.sym ? 'sel' : ''}" data-el="${e.sym}" style="grid-row:${p.r};grid-column:${p.c};background:${bg};color:${v > 0.55 ? '#111' : '#eee'}" title="${e.name}: ${C.interaction(sel.sym, e.sym).toFixed(0)} kJ/mol with ${sel.sym}">${e.sym}</button>`);
    }
    const partners = PR.ELEMENTS.filter((e) => e !== sel).map((e) => [e, C.interaction(sel.sym, e.sym), C.CHAR[(sel.Z - 1) * PR.ELEMENTS.length + e.Z - 1]]).sort((a, b) => b[1] - a[1]).slice(0, 8);
    let h = `<h3>Periodic table</h3><p class="muted">Colour: bond energy of each element with <b>${sel.sym}</b> (Pauling's rule from electronegativity and homonuclear bond energies; measured values where known). Click an element.</p>
      <div class="ptable" style="grid-template-rows:repeat(9,auto)">${cells.join('')}<div class="gap" style="grid-row:8;grid-column:1"></div></div>
      <h3>${esc(sel.name)} (${sel.sym})</h3><div class="kv">
      <span>Atomic number</span><span>${sel.Z}</span><span>Atomic mass</span><span>${sel.mass}</span>
      <span>Category</span><span>${sel.category}</span><span>Group / period</span><span>${sel.fblock ? 'f-block' : sel.group} / ${sel.period}</span>
      <span>Electronegativity</span><span>${sel.chi || '—'}</span><span>Usual bonds</span><span>${sel.maxBonds}</span>
      <span>Melting / boiling</span><span>${sel.mp ? sel.mp.toFixed(0) + ' K' : '?'} / ${sel.bp ? sel.bp.toFixed(0) + ' K' : '?'}</span>
      <span>Density</span><span>${sel.density} g/cm³</span><span>Crust abundance</span><span>${sel.crust ? sci(sel.crust) + ' ppm' : 'trace'}</span>
      <span>Covalent radius</span><span>${sel.rcov} pm</span>${sel.radioactive ? '<span>Radioactive</span><span class="warn">yes</span>' : ''}${sel.estimated ? '<span>Data</span><span class="warn">estimated</span>' : ''}
      </div><h3>Strongest partners</h3><table class="data">${partners.map(([e, v, c]) => `<tr><td><span class="pill el" data-el="${e.sym}">${e.sym}</span> ${esc(e.name)}</td><td>${C.CHAR_NAMES[c]}</td><td class="n">${v.toFixed(0)} kJ/mol</td></tr>`).join('')}</table>
      <p><button data-act="elOverlay" data-el="${sel.sym}">Show where ${sel.sym} is available</button></p>`;
    const used = [];
    if (state.world.life) for (const d of state.world.life.demes) for (const e of d.g.enz) if (e.cof === sel.sym) used.push(e.rx);
    if (used.length) h += `<p class="k-life">Life uses ${sel.sym} as an enzyme cofactor (${[...new Set(used)].map((r) => C.RX[r].name.toLowerCase()).join(', ')}).</p>`;
    el.innerHTML = h;
    bindCommon(el);
  }

  // ---------- Events ----------
  function renderEvents() {
    const el = $('tab-events'), T = PR.events.TYPES[evType];
    if (!evParams[evType]) { evParams[evType] = {}; for (const p of T.params) evParams[evType][p.key] = p.value; }
    const vals = evParams[evType];
    let h = '<h3>Choose a cataclysm</h3><div class="evtypes">' + Object.entries(PR.events.TYPES).map(([k, t]) => `<button data-ev="${k}" aria-pressed="${k === evType}">${t.icon} ${esc(t.name)}</button>`).join('') + '</div>';
    h += `<h3>${esc(T.name)}</h3>`;
    for (const p of T.params) {
      if (p.options) h += `<label class="slider"><span>${p.label}</span><select data-param="${p.key}">${p.options.map((o) => `<option ${o === vals[p.key] ? 'selected' : ''}>${o}</option>`).join('')}</select></label>`;
      else {
        const v = vals[p.key];
        const pos = p.log ? Math.log(v / p.min) / Math.log(p.max / p.min) : (v - p.min) / (p.max - p.min);
        h += `<label class="slider"><span>${p.label}</span><span class="pv" data-pv="${p.key}">${fmtParam(v)} ${p.unit || ''}</span><input type="range" min="0" max="1" step="0.001" value="${pos}" data-param="${p.key}" data-log="${p.log ? 1 : 0}"></label>`;
      }
    }
    h += `<p class="muted" id="evDesc">${esc(T.describe(vals))}</p>`;
    const global = evType === 'grb' || evType === 'flare' || evType === 'glaciation' || evType === 'anoxia';
    h += global ? `<p><button class="primary" data-act="fireGlobal">Unleash</button></p>` : `<p><button class="primary" data-act="target">Choose a target on the planet</button> <button data-act="fireRandom">Random target</button></p>`;
    h += '<p class="muted">Time slows down while the event unfolds. The extinction tally arrives once the dust settles.</p>';
    const evs = state.world.events.slice().reverse();
    if (evs.length) h += '<h3>Past cataclysms</h3><div class="chron">' + evs.map((e) => `<div><span class="t">${fmtAge(e.age)}</span>${esc(e.text)}${e.lostPct !== undefined ? ` <b class="${e.lostPct >= 50 ? 'k-extinct' : ''}">−${e.lostPct}% species</b>` : ''}</div>`).join('') + '</div>';
    el.innerHTML = h;
    el.querySelectorAll('[data-ev]').forEach((b) => b.onclick = () => { evType = b.dataset.ev; renderEvents(); });
    el.querySelectorAll('[data-param]').forEach((inp) => {
      const p = T.params.find((x) => x.key === inp.dataset.param);
      inp.oninput = () => {
        if (p.options) vals[p.key] = inp.value;
        else {
          const u = +inp.value;
          let v = p.log ? p.min * Math.pow(p.max / p.min, u) : p.min + (p.max - p.min) * u;
          v = p.step ? Math.round(v / p.step) * p.step : +v.toPrecision(v < 10 ? 2 : 3);
          vals[p.key] = v;
          el.querySelector(`[data-pv="${p.key}"]`).textContent = `${fmtParam(v)} ${p.unit || ''}`;
        }
        $('evDesc').textContent = T.describe(vals);
      };
    });
    bindCommon(el);
  }
  const fmtParam = (v) => (typeof v === 'number' ? (v >= 100 ? Math.round(v).toLocaleString('en') : +v.toPrecision(3)) : v);

  function startTarget() {
    state.targeting = evType;
    $('view').classList.add('targeting');
    if (cam.z < 0.5 || cam.z >= 2) cam.z = 0.85;
    syncZoom();
    setHint(`Click the globe or map to aim the ${PR.events.TYPES[evType].name.toLowerCase()}. Esc cancels.`);
  }
  function cancelTarget() { state.targeting = null; $('view').classList.remove('targeting'); setHint(''); }
  function fireTarget(cell) {
    const type = state.targeting; cancelTarget();
    PR.main.trigger(type, cell, evParams[type]);
    if (activeTab === 'events') renderEvents();
  }

  // ---------- shared bindings ----------
  function bindCommon(root) {
    root.querySelectorAll('[data-fav]').forEach((b) => b.onclick = (e) => {
      e.stopPropagation();
      const L = state.world.life, id = +b.dataset.fav;
      L.favorite = L.favorite === id ? null : id;
      if (L.favorite) { PR.world.note(state.world, `You are following the lineage of ${L.species.get(id).name}.`, 'fav'); state.overlay = { kind: 'lineage' }; $('overlay').value = 'lineage'; state.mapDirty = true; }
      refresh();
    });
    root.querySelectorAll('[data-deme]').forEach((b) => b.onclick = () => {
      const d = state.world.life.demes.find((x) => x.id === +b.dataset.deme);
      if (d) { if (b.dataset.act === 'zoomdeme') PR.main.focusDeme(d); state.selDeme = d; state.selSpecies = d.sp; syncZoom(); refresh(); }
    });
    root.querySelectorAll('[data-species]').forEach((b) => b.onclick = () => selectSpecies(+b.dataset.species));
    root.querySelectorAll('[data-el]').forEach((b) => b.onclick = () => {
      state.selElement = b.dataset.el;
      if (b.dataset.act === 'elOverlay') { state.overlay = { kind: 'element', id: b.dataset.el }; ensureOverlayOption(b.dataset.el); state.mapDirty = true; if (cam.z > 2 || cam.z < 0.5) { cam.z = 1.2; syncZoom(); } return; }
      show('elements');
    });
    root.querySelectorAll('[data-act]').forEach((b) => {
      const act = b.dataset.act;
      if (act === 'zoomcell') b.onclick = () => { PR.main.focusCell(+b.dataset.cell); cam.z = 2.2; syncZoom(); };
      if (act === 'follow') b.onclick = () => { state.world.life.favorite = +b.dataset.sp; state.follow = true; $('btnFollow').classList.add('on'); state.overlay = { kind: 'lineage' }; $('overlay').value = 'lineage'; state.mapDirty = true; refresh(); };
      if (act === 'target') b.onclick = startTarget;
      if (act === 'track') b.onclick = () => { PR.main.track(state.mw.track === state.selAgent ? null : state.selAgent); refresh(); };
      if (act === 'watchlife') b.onclick = () => PR.main.watchFirstLife();
      if (act === 'fireRandom') b.onclick = () => { const w = state.world; PR.main.trigger(evType, w.rng.int(0, w.N - 1), evParams[evType]); renderEvents(); };
      if (act === 'fireGlobal') b.onclick = () => { PR.main.trigger(evType, cam.cell(), evParams[evType]); renderEvents(); };
    });
  }

  function ensureOverlayOption(sym) {
    const grp = $('ovElements');
    if (![...grp.children].some((o) => o.value === 'el:' + sym)) { const o = document.createElement('option'); o.value = 'el:' + sym; o.textContent = sym + ' — ' + PR.EL[sym].name; grp.appendChild(o); }
    $('overlay').value = 'el:' + sym;
  }

  function setHint(t) { $('hint').textContent = t; }
  function hover(c, targeting) {
    if (targeting) { if (c) setHint(`Target: ${latlon(c.cell)} · ${state.world.height[c.cell] < 0 ? 'ocean' : 'land'} — click to fire. Esc cancels.`); return; }
    if (!c || !state.world) { if (!state.targeting) setHint(''); return; }
    const w = state.world, i = c.cell;
    setHint(`${latlon(i)} · ${w.height[i] < 0 ? 'sea ' + (-w.height[i]).toFixed(0) + ' m' : 'land ' + w.height[i].toFixed(0) + ' m'} · ${degC(w.T[i])}${w.life && w.life.cellB[i] > 0 ? ' · life ' + sci(w.life.cellB[i]) + ' mol C' : ''}`);
  }

  // ---------- bottom bar / top bar ----------
  function syncZoom() { $('zoom').value = cam.z; }
  // Speeds in simulated years per real second, from real time to as fast as the computer allows.
  const SPEEDS = { pause: 0, '1s': 1 / 31557600, '1m': 1 / 525960, '1h': 1 / 8766, '1d': 1 / 365.25, '1y': 1, '1k': 1e3, '100k': 1e5, '3M': 3e6, '10M': 1e7, max: Infinity };
  function setSpeed(v) {
    state.speed = v;
    const same = (sv) => sv === v || (sv > 0 && v > 0 && Math.abs(Math.log(sv / v)) < 0.01);
    document.querySelectorAll('.speeds button').forEach((b) => b.classList.toggle('on', same(SPEEDS[b.dataset.speed])));
    // phone controls: a pause button and a speed menu
    const sel = $('speedSel'); if (sel && v > 0) { const k = Object.keys(SPEEDS).find((key) => key !== 'pause' && same(SPEEDS[key])); if (k) sel.value = k; }
    const bp = $('btnPause'); if (bp) { bp.textContent = v === 0 ? '▶' : '❚❚'; bp.classList.toggle('on', v === 0); }
    if (v > 0) lastSpeed = v;
  }
  // full screen (where the browser allows it: not on iPhone Safari)
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function toggleFullscreen() {
    const d = document.documentElement;
    if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else (d.requestFullscreen || d.webkitRequestFullscreen).call(d, { navigationUI: 'hide' });
  }
  let lastSpeed = 100000;
  function togglePause() { if (state.speed === 0) setSpeed(lastSpeed || 100000); else { lastSpeed = state.speed; setSpeed(0); } }

  function onWorld(world) {
    $('worldName').textContent = `${world.planet.name} · ${world.star.name}`;
    $('intro').hidden = true;
    evParams = {};
    refresh();
  }

  // Year, day of the planet's year and local time, when time runs slowly enough to read it.
  function fineClock(w) {
    const p = w.planet, c = state.clock || w.age, days = c * 8766 / p.day;
    const dayOfYear = Math.floor((c / p.year % 1) * (p.year * 8766 / p.day)), frac = days % 1;
    const hh = Math.floor(frac * 24), mm = Math.floor((frac * 24 - hh) * 60);
    return `${Math.floor(c).toLocaleString('en')} yr · day ${dayOfYear + 1} · ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }
  // animated portrait of the selected organism
  let portraitFB = null, portraitCanvas = null;
  function drawPortrait() {
    if (!portraitCanvas || !portraitCanvas.isConnected || !state.selDeme) return;
    PR.organisms.portrait(portraitFB, state.world, state.selDeme.g, state.selDeme.ph, PR.main.animTime());
    portraitCanvas.getContext('2d').putImageData(portraitFB.img, 0, 0);
  }

  let uiClock = 0;
  function tick(dt) {
    const w = state.world;
    $('clock').textContent = state.speed > 0 && state.speed < 3 ? fineClock(w) : fmtAge(w.age);
    $('rate').textContent = (w.age < w.fineUntil ? '⚠ cataclysm · ' : '') + fmtRate(state.effRate);
    const v = PR.main.view();
    const mpp = cam.metresPerPixel(w, v);
    $('scale').querySelector('span').textContent = PR.formatLength(mpp * 80 / v.px);
    if (portraitFB && activeTab === 'inspect') drawPortrait();
    uiClock += dt;
    if (dirtySoon || uiClock > (activeTab === 'events' || activeTab === 'elements' ? 1e9 : 1.2)) { uiClock = 0; dirtySoon = false; refresh(); }
    if (activeTab === 'events' && uiClock > 3) { uiClock = 0; }
  }

  function init(s, c) {
    state = s; cam = c;
    document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => show(b.dataset.tab));
    document.querySelectorAll('.speeds button').forEach((b) => b.onclick = () => setSpeed(SPEEDS[b.dataset.speed]));
    setSpeed(100000);
    $('speedSel').onchange = () => setSpeed(SPEEDS[$('speedSel').value]);
    $('btnPause').onclick = () => togglePause();
    $('btnMenu').onclick = (e) => { e.stopPropagation(); $('menu').classList.toggle('open'); };
    document.addEventListener('pointerdown', (e) => { if (!$('menu').contains(e.target) && e.target !== $('btnMenu')) $('menu').classList.remove('open'); });
    $('menu').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => $('menu').classList.remove('open')));
    const canFull = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
    if (!canFull) $('btnFull').hidden = true;
    $('btnFull').onclick = toggleFullscreen;
    const fsSync = () => $('btnFull').classList.toggle('on', !!fsEl());
    document.addEventListener('fullscreenchange', fsSync); document.addEventListener('webkitfullscreenchange', fsSync);
    $('btnPanelClose').onclick = () => $('panel').classList.remove('open');
    $('zoom').oninput = () => { cam.z = +$('zoom').value; };
    $('zoomIn').onclick = () => { cam.z = PR.clamp(cam.z + 0.15, 0, 4); syncZoom(); };
    $('zoomOut').onclick = () => { cam.z = PR.clamp(cam.z - 0.15, 0, 4); syncZoom(); };
    const ovs = $('ovSpecies');
    for (const sp of ['HCN', 'HCHO', 'AA', 'RIB', 'NUC', 'RNA', 'PEP', 'LIP', 'PO4', 'GLU', 'FEO', 'H2S']) { const o = document.createElement('option'); o.value = 'sp:' + sp; o.textContent = C.SP[sp].name; ovs.appendChild(o); }
    for (const el of ['Fe', 'Ni', 'Mo', 'Mg', 'Zn', 'Cu', 'Ca', 'B']) ensureOverlayOption(el);
    $('overlay').value = 'terrain';
    $('overlay').onchange = () => {
      const v = $('overlay').value;
      state.overlay = v.startsWith('sp:') ? { kind: 'species', id: v.slice(3) } : v.startsWith('el:') ? { kind: 'element', id: v.slice(3) } : { kind: v };
      state.mapDirty = true;
      if (cam.z < 0.5 || cam.z >= 2) { cam.z = 1.1; syncZoom(); }
    };
    $('btnClouds').onclick = () => { state.clouds = !state.clouds; $('btnClouds').classList.toggle('on', state.clouds); };
    $('btnFollow').onclick = () => {
      state.follow = !state.follow; $('btnFollow').classList.toggle('on', state.follow);
      if (state.follow && !(state.world.life && state.world.life.favorite)) toast({ age: state.world.age, text: 'Pick a favourite lineage first (★ in the Life or Inspect tab).', kind: 'info' });
    };
    $('btnPanel').onclick = () => $('panel').classList.toggle('open');
    $('btnNew').onclick = () => { $('seed').value = randomSeed(); $('intro').hidden = false; $('btnContinue').hidden = !PR.save.hasSave(); };
    $('btnSave').onclick = async () => toast({ age: state.world.age, text: (await PR.save.save(state.world)) ? 'Planet saved in this browser.' : 'Could not save (storage full?).', kind: 'info' });
    $('btnLoad').onclick = async () => { const w = await PR.save.load(); if (w) PR.main.startWorld(w); else toast({ age: state.world ? state.world.age : 0, text: 'No saved planet found.', kind: 'info' }); };
    $('btnRandomSeed').onclick = () => { $('seed').value = randomSeed(); };
    $('btnStart').onclick = () => {
      $('btnStart').textContent = 'Forming…';
      setTimeout(() => { PR.main.newWorld($('seed').value.trim() || randomSeed()); $('btnStart').textContent = 'Form the planet'; }, 30);
    };
    $('btnContinue').onclick = async () => { const w = await PR.save.load(); if (w) PR.main.startWorld(w); };
    const q = new URLSearchParams(location.search).get('seed');
    $('seed').value = q || randomSeed();
    $('btnContinue').hidden = !PR.save.hasSave();
    setInterval(() => { if (state.world) PR.save.save(state.world); }, 120000); // autosave
  }
  function randomSeed() {
    const a = ['amber', 'basalt', 'cobalt', 'dune', 'ember', 'fjord', 'glacier', 'helix', 'iris', 'jade', 'kelp', 'lumen', 'magma', 'nebula', 'opal', 'pyrite', 'quartz', 'reef', 'sulfur', 'tide', 'umber', 'vent', 'willow', 'xenon', 'zircon'];
    return a[Math.floor(Math.random() * a.length)] + '-' + Math.floor(Math.random() * 9000 + 1000);
  }

  PR.ui = { init, onWorld, toast, show, refresh, refreshSoon() { dirtySoon = true; }, syncZoom, hover, fireTarget, cancelTarget, togglePause, tick, fmtAge, setSpeed, toggleFullscreen };
})();
