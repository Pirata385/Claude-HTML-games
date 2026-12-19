// HUD: panels, dialogs and their updates. Reads what the simulation reports; every change to the world goes
// through app actions that become messages to the simulation.
(function (G) {
  'use strict';
  const L = G.LIFE || (G.LIFE = {});
  const $ = (id) => document.getElementById(id);
  const NF = {};
  const nf = (v, d = 1) => {
    if (v == null || !isFinite(v)) return '—';
    return (NF[d] || (NF[d] = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d }))).format(v);
  };
  const sig = (v, s = 3) => (v == null || !isFinite(v) ? '—' : Math.abs(v) >= 1e-3 && Math.abs(v) < 1e6 ? nf(+v.toPrecision(s), Math.max(0, s - 1 - Math.floor(Math.log10(Math.abs(v) || 1)))) : v.toExponential(s - 1).replace('.', ','));
  const C = (k) => nf(k - 273.15, 1) + ' °C';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const energy = (j) => { const a = Math.abs(j); return a >= 1e24 ? sig(j / 1e24) + ' YJ' : a >= 1e21 ? sig(j / 1e21) + ' ZJ' : a >= 1e18 ? sig(j / 1e18) + ' EJ' : sig(j / 1e15) + ' PJ'; };
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sci = (v, unit) => { if (!v) return '0 ' + unit; const e = Math.floor(Math.log10(Math.abs(v))), m = v / Math.pow(10, e); return `${nf(m, 2)} × 10${String(e).split('').map((c) => (c === '-' ? '⁻' : SUP[+c])).join('')} ${unit}`; };
  const mass = (kg) => { const a = Math.abs(kg); return a >= 1e15 ? sci(kg, 'kg') : a >= 1e12 ? sig(kg / 1e12) + ' Gt' : a >= 1e9 ? sig(kg / 1e9) + ' Mt' : sig(kg / 1e3) + ' t'; };
  const kv = (rows) => '<dl class="kv">' + rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('') + '</dl>';
  const sec = (t) => `<div class="sec">${t}</div>`;

  const TOOLS = [
    { id: 'observar', label: 'Observar', help: 'Clique numa região para ver seus dados. Nada no mundo é alterado.' },
    { id: 'aquecer', label: 'Aquecer', amount: { min: 1, max: 50, step: 1, def: 10, unit: 'K', label: 'Variação' }, radius: true,
      help: 'Injeta calor na região escolhida. O custo em energia depende da capacidade térmica: oceanos exigem muito mais que rocha seca. O calor depois se espalha e é irradiado ao espaço.' },
    { id: 'resfriar', label: 'Resfriar', amount: { min: 1, max: 50, step: 1, def: 10, unit: 'K', label: 'Variação' }, radius: true,
      help: 'Retira calor da região escolhida (contabilizado como energia removida). A região tende a voltar ao equilíbrio com a luz que recebe.' },
    { id: 'agua+', label: 'Água +', amount: { min: 1, max: 2000, step: 1, def: 50, unit: 'm', label: 'Lâmina' }, radius: true,
      help: 'Acrescenta água líquida à temperatura local. A massa entra no balanço do planeta; a água escoa morro abaixo, evapora ou congela.' },
    { id: 'agua-', label: 'Água −', amount: { min: 1, max: 2000, step: 1, def: 50, unit: 'm', label: 'Lâmina' }, radius: true,
      help: 'Remove água líquida (nunca mais do que existe). O gelo e o vapor não são tocados.' },
    { id: 'elevar', label: 'Elevar', amount: { min: 100, max: 6000, step: 100, def: 1000, unit: 'm', label: 'Altura' }, radius: true,
      help: 'Ergue o terreno em forma de domo, como um soerguimento tectônico acelerado. Muda a drenagem, a pressão do ar e a temperatura com a altitude.' },
    { id: 'rebaixar', label: 'Rebaixar', amount: { min: 100, max: 6000, step: 100, def: 1000, unit: 'm', label: 'Profundidade' }, radius: true,
      help: 'Afunda o terreno em forma de bacia. A água próxima escoa para dentro.' },
    { id: 'erupcao', label: 'Erupção', amount: { min: 0.5, max: 5, step: 0.5, def: 1, unit: '×', label: 'Magnitude' },
      help: 'Provoca uma erupção: calor, CO₂ e vapor saem do interior (contabilizados como entrada vulcânica) e cinzas refletem a luz por cerca de um ano.' },
    { id: 'gas', label: 'Gases', global: true,
      help: 'Define a pressão parcial de um gás na atmosfera inteira. Muda a pressão, a capacidade térmica do ar e o efeito estufa. CO₂ e CH₄ retêm radiação infravermelha.' },
    { id: 'estrela', label: 'Estrela', global: true,
      help: 'Ajusta o brilho da estrela dentro do que é plausível para a massa dela. Estrelas reais ficam mais brilhantes devagar ao longo de bilhões de anos.' },
  ];

  const GRAPHS = [
    { id: 'temp', label: 'Temperatura: média, mínima e máxima (°C)', cols: ['Tmean', 'Tmin', 'Tmax'], f: (v) => v - 273.15 },
    { id: 'iceFrac', label: 'Área coberta de gelo (%)', cols: ['iceFrac'], f: (v) => v * 100 },
    { id: 'oceanFrac', label: 'Área de oceano (%)', cols: ['oceanFrac'], f: (v) => v * 100 },
    { id: 'vaporMean', label: 'Vapor d\'água médio (kg/m²)', cols: ['vaporMean'], f: (v) => v },
    { id: 'precipMean', label: 'Precipitação média (mm/dia)', cols: ['precipMean'], f: (v) => v * 86400 },
    { id: 'cloudMean', label: 'Nuvens (%)', cols: ['cloudMean'], f: (v) => v * 100 },
    { id: 'albedo', label: 'Albedo planetário', cols: ['albedo'], f: (v) => v },
    { id: 'energia', label: 'Luz absorvida e radiação emitida (W/m²)', cols: ['absorbedMean', 'olrMean'], f: (v) => v },
    { id: 'pCO2', label: 'CO₂ na atmosfera (bar)', cols: ['pCO2'], f: (v) => v / 1e5 },
    { id: 'P0', label: 'Pressão na superfície (bar)', cols: ['P0'], f: (v) => v / 1e5 },
  ];
  const GRAPH_COLORS = ['#ffcf4a', '#8fd3ff', '#ff7a59'];
  const GAS_NAMES = { N2: 'N₂', O2: 'O₂', CO2: 'CO₂', CH4: 'CH₄', Ar: 'Ar', H2O: 'H₂O (vapor)' };
  const LEVELS = [{ v: 4, label: 'Leve — 2 562 regiões' }, { v: 5, label: 'Padrão — 10 242 regiões' }, { v: 6, label: 'Alta — 40 962 regiões' }];
  const FIELDS = [
    ['Mundo', [['name', 'Nome', 'text'], ['seed', 'Semente', 'text'], ['level', 'Resolução', 'level'], ['spin', 'Estabilização (anos)', 'number', 0, 20, 1]]],
    ['Estrela', [['star.mass', 'Massa (M☉)', 'number', 0.2, 3, 0.05], ['star.luminosity', 'Brilho (L☉)', 'number', 0.01, 200, 0.01]]],
    ['Órbita', [['orbit.distance', 'Distância (UA)', 'number', 0.1, 10, 0.01]]],
    ['Planeta', [['planet.radius', 'Raio (km)', 'number', 1000, 20000, 10], ['planet.gravity', 'Gravidade (m/s²)', 'number', 1, 40, 0.01],
      ['planet.dayHours', 'Duração do dia (h)', 'number', 2, 2000, 0.1], ['planet.obliquity', 'Inclinação do eixo (°)', 'number', 0, 90, 0.1]]],
    ['Atmosfera (bar)', [['atmosphere.N2', 'N₂', 'number', 0, 200, 'any'], ['atmosphere.O2', 'O₂', 'number', 0, 200, 'any'], ['atmosphere.CO2', 'CO₂', 'number', 0, 200, 'any'],
      ['atmosphere.CH4', 'CH₄', 'number', 0, 200, 'any'], ['atmosphere.Ar', 'Ar', 'number', 0, 200, 'any']]],
    ['Água e geologia', [['water.gel', 'Água (m de camada global)', 'number', 0, 10000, 10], ['geology.continents', 'Crosta continental (0–0,9)', 'number', 0, 0.9, 0.05],
      ['geology.activity', 'Atividade geológica (0–5)', 'number', 0, 5, 0.1], ['geology.plates', 'Placas', 'number', 3, 20, 1]]],
  ];
  const getP = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setP = (o, path, v) => { const ks = path.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) a = a[ks[i]] || (a[ks[i]] = {}); a[ks[ks.length - 1]] = v; };

  class HUD {
    constructor(app) {
      const tb = $('topbar'), tl = $('tools'), rs = document.documentElement.style;
      const fit = () => { rs.setProperty('--top', (tb.offsetHeight + 12) + 'px'); rs.setProperty('--bot', (tl.offsetHeight + 12) + 'px'); };
      if (G.ResizeObserver) { const ro = new ResizeObserver(fit); ro.observe(tb); ro.observe(tl); } fit();
      if (G.innerWidth < 700) for (const id of ['maps', 'side']) { $(id).classList.add('collapsed'); $(id).querySelector('.fold').textContent = '+'; }
      this.app = app; this.tool = 'observar'; this.mapMode = 'visual'; this.lastPlanetHtml = ''; this.events = []; this.graph = 'temp';
      this.toolVals = {}; this.radiusKm = 600; this.gas = 'CO2';
      this.buildSpeeds(); this.buildMaps(); this.buildTools(); this.buildTabs(); this.buildGraphs(); this.buildNewWorld(); this.buildDialogs();
    }

    // ---------- top bar ----------
    buildSpeeds() {
      const short = ['⏸', '1 h', '6 h', '1 d', '1 sem', '1 mês', '1 ano', '10 anos'];
      $('speeds').innerHTML = L.SPEEDS.map((s, i) => `<button data-speed="${i}" title="${s.label}${i ? ' (tecla ' + i + ')' : ' (Espaço)'}">${short[i]}</button>`).join('');
      $('speeds').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.app.setSpeed(+b.dataset.speed); });
      document.querySelector('.menu').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.app.action(b.dataset.act); });
    }
    setSpeed(level) { for (const b of $('speeds').children) b.classList.toggle('on', +b.dataset.speed === level); }
    setWorld(info) {
      this.info = info;
      $('worldName').textContent = info.name;
      this.lastPlanetHtml = '';
      const d = info.derived, lm = info.params.star.mass >= 0.43 ? Math.pow(info.params.star.mass, 4) : 0.23 * Math.pow(info.params.star.mass, 2.3);
      this.lumRange = [0.5 * lm, 2.5 * lm];
      this.renderToolOpts();
      this.setLegend();
      void d;
    }
    fmtDate(t) {
      const d = this.info.derived, y = Math.floor(t / d.yearSec), rem = t - y * d.yearSec, day = Math.floor(rem / d.daySec);
      const h = (rem - day * d.daySec) / 3600;
      return { year: y, text: `Ano ${y.toLocaleString('pt-BR')} · dia ${day + 1}` + (this.showHours ? ` · ${nf(h, 0)} h` : '') };
    }
    updateClock(m) {
      this.showHours = m.mode === 'diurnal' || (!m.requested && m.dt <= this.info.derived.daySec / 40);
      $('date').textContent = this.fmtDate(m.tDisplay).text;
      const sp = L.SPEEDS[m.level];
      if (!m.requested) { $('rate').textContent = 'Pausado'; $('rate').className = ''; $('modeLabel').textContent = 'escolha uma velocidade'; return; }
      const u = L.unitSec(sp.unit, this.info.derived), eff = m.rate / u;
      const unit = { h: 'h', dia: 'dia', semana: 'sem', mes: 'mês', ano: 'ano' }[sp.unit];
      $('rate').textContent = `Efetivo: ${nf(eff, eff < 10 ? 2 : 1)} ${unit}/s`;
      $('rate').className = m.behind ? 'behind' : '';
      $('modeLabel').textContent = (m.behind ? 'computador no limite · ' : '') + (L.MODE_LABEL[m.mode] || '');
    }

    // ---------- maps ----------
    buildMaps() {
      $('mapList').innerHTML = L.MAP_MODES.map((m) => `<button data-map="${m.id}" class="${m.id === 'visual' ? 'on' : ''}">${m.label}</button>`).join('');
      $('mapList').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.app.setMap(b.dataset.map); });
      document.querySelectorAll('.fold').forEach((b) => b.addEventListener('click', () => {
        const p = $(b.dataset.fold); p.classList.toggle('collapsed'); b.textContent = p.classList.contains('collapsed') ? '+' : '–';
      }));
    }
    setMap(id) {
      this.mapMode = id;
      for (const b of $('mapList').children) b.classList.toggle('on', b.dataset.map === id);
      this.setLegend();
    }
    setLegend() {
      const m = L.MAP_MODES.find((x) => x.id === this.mapMode), cv = $('legendBar'), ctx = cv.getContext('2d');
      if (!m || !m.stops) {
        $('legend').style.display = 'none';
        return;
      }
      $('legend').style.display = '';
      const g = ctx.createLinearGradient(0, 0, cv.width, 0);
      m.stops.forEach((s, i) => g.addColorStop(i / (m.stops.length - 1), s));
      ctx.fillStyle = g; ctx.fillRect(0, 0, cv.width, cv.height);
      let lo = m.min, hi = m.max, unit = m.unit;
      if (m.rel && this.info) { lo = 0; hi = this.info.derived.S0; }
      if (m.id === 'pres') unit = '× pressão média';
      const f = (v) => (Math.abs(v) >= 1e4 ? sig(v, 2) : nf(v, Math.abs(v) < 1 && v !== 0 ? 2 : 0));
      $('legMin').textContent = f(lo); $('legMax').textContent = f(hi);
      $('legUnit').textContent = unit + (m.log || m.logabs ? ' (log)' : '');
    }
    setExag(x) { $('exagNote').textContent = `Relevo e nuvens com exagero vertical de ${x}× (para ficarem visíveis).`; }

    // ---------- tools ----------
    buildTools() {
      $('toolList').innerHTML = TOOLS.map((t) => `<button data-tool="${t.id}" class="${t.id === 'observar' ? 'on' : ''}">${t.label}</button>`).join('');
      $('toolList').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.setTool(b.dataset.tool); });
      this.renderToolOpts();
    }
    toolDef(id) { return TOOLS.find((t) => t.id === (id || this.tool)); }
    setTool(id) {
      this.tool = id;
      for (const b of $('toolList').children) b.classList.toggle('on', b.dataset.tool === id);
      this.renderToolOpts();
      this.app.toolChanged(this.toolDef());
    }
    renderToolOpts() {
      const t = this.toolDef(), box = $('toolOpts');
      $('toolHelp').textContent = t.help;
      let h = '';
      if (t.amount) {
        const v = this.toolVals[t.id] != null ? this.toolVals[t.id] : t.amount.def;
        h += `<label>${t.amount.label} <input type="range" data-o="amount" min="${t.amount.min}" max="${t.amount.max}" step="${t.amount.step}" value="${v}"><output>${nf(v, t.amount.step < 1 ? 1 : 0)} ${t.amount.unit}</output></label>`;
      }
      if (t.radius) h += `<label>Raio <input type="range" data-o="radius" min="100" max="3000" step="50" value="${this.radiusKm}"><output>${nf(this.radiusKm, 0)} km</output></label>`;
      if (t.id === 'gas') {
        const cur = this.gases ? (this.gases[this.gas] || 0) / 1e5 : 0;
        h += `<label>Gás <select data-o="gas">${['N2', 'O2', 'CO2', 'CH4', 'Ar'].map((g) => `<option value="${g}" ${g === this.gas ? 'selected' : ''}>${GAS_NAMES[g]}</option>`).join('')}</select></label>`;
        h += `<label>Nova pressão parcial (bar) <input type="number" data-o="value" min="0" max="200" step="any" value="${+cur.toPrecision(3)}" style="width:90px"></label>`;
        h += `<span class="note" id="gasNow">atual: ${sig(cur)} bar</span><button class="go" data-o="apply">Aplicar</button>`;
      }
      if (t.id === 'estrela' && this.info) {
        const [lo, hi] = this.lumRange, v = this.info.params.star.luminosity;
        h += `<label>Brilho <input type="range" data-o="value" min="${lo.toFixed(3)}" max="${hi.toFixed(3)}" step="0.01" value="${v}"><output>${nf(v, 2)} L☉</output></label><button class="go" data-o="apply">Aplicar</button>`;
      }
      if (t.id !== 'observar' && !t.global) h += '<span class="note">Clique no planeta para aplicar.</span>';
      box.innerHTML = h;
      box.oninput = (e) => {
        const el = e.target, o = el.dataset.o, out = el.nextElementSibling;
        if (o === 'amount') { this.toolVals[t.id] = +el.value; out.textContent = `${nf(+el.value, t.amount.step < 1 ? 1 : 0)} ${t.amount.unit}`; }
        if (o === 'radius') { this.radiusKm = +el.value; out.textContent = `${nf(this.radiusKm, 0)} km`; this.app.toolChanged(t); }
        if (o === 'value' && t.id === 'estrela') out.textContent = `${nf(+el.value, 2)} L☉`;
      };
      box.onchange = (e) => { if (e.target.dataset.o === 'gas') { this.gas = e.target.value; this.renderToolOpts(); } };
      box.onclick = (e) => {
        if (e.target.dataset.o !== 'apply') return;
        const val = +box.querySelector('[data-o=value]').value;
        if (t.id === 'gas') this.app.applyTool({ tool: 'gas', gas: this.gas, value: val });
        else this.app.applyTool({ tool: 'estrela', value: val });
      };
    }
    toolAction(cell) {
      const t = this.toolDef();
      return { tool: t.id, cell, radius: this.radiusKm, amount: t.amount ? (this.toolVals[t.id] != null ? this.toolVals[t.id] : t.amount.def) : undefined };
    }

    // ---------- side panel ----------
    buildTabs() {
      document.querySelector('.tabs').addEventListener('click', (e) => { const b = e.target.closest('button[data-tab]'); if (b) this.showTab(b.dataset.tab); });
      $('eventList').addEventListener('click', (e) => { const li = e.target.closest('li[data-cell]'); if (li) this.app.focusCell(+li.dataset.cell); });
    }
    showTab(id) {
      document.querySelectorAll('.tabs button[data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === id));
      document.querySelectorAll('#side .tab').forEach((t) => t.classList.toggle('on', t.id === 'tab-' + id));
      $('side').classList.remove('collapsed');
      if (id === 'graficos') this.drawGraph();
    }
    updatePlanet(s, gases, ledger) {
      if (!this.info || !s) return;
      if (gases) this.gases = gases;
      if (ledger) this.ledger = ledger;
      const d = this.info.derived, p = this.info.params, gz = this.gases || {}, lg = this.ledger;
      const net = s.absorbedMean + s.geoMean - s.olrMean;
      let h = `<div class="hero"><div><span>Temperatura</span><b>${nf(s.Tmean - 273.15, 1)} °C</b></div><div><span>Oceano</span><b>${nf(s.oceanFrac * 100, 0)}%</b></div><div><span>Gelo</span><b>${nf(s.iceFrac * 100, 0)}%</b></div></div>`;
      h += sec('Temperatura') + kv([['Mínima', C(s.Tmin)], ['Máxima', C(s.Tmax)], ['Média sobre terra', isFinite(s.Tland) ? C(s.Tland) : '—'], ['Média sobre oceano', isFinite(s.Tocean) ? C(s.Tocean) : '—']]);
      const gel = s.waterTotal / 1000 / (4 * Math.PI * d.R * d.R);
      h += sec('Água') + kv([['Total', `${mass(s.waterTotal)} (${nf(gel, 0)} m de camada global)`], ['Líquida / gelo / vapor', `${nf(s.liquidFrac * 100, 1)} / ${nf(s.iceWaterFrac * 100, 1)} / ${nf(s.vaporFrac * 100, 2)}%`],
        ['Vapor médio na coluna', nf(s.vaporMean, 1) + ' kg/m²'], ['Chuva e neve', nf(s.precipMean * 86400, 2) + ' mm/dia'], ['Evaporação', nf(s.evapMean * 86400, 2) + ' mm/dia'], ['Nuvens', nf(s.cloudMean * 100, 0) + '%']]);
      h += sec('Energia (médias por m²)') + kv([['Luz da estrela no topo', nf(s.insolMean, 1) + ' W/m²'], ['Absorvida', nf(s.absorbedMean, 1) + ' W/m²'], ['Emitida ao espaço', nf(s.olrMean, 1) + ' W/m²'],
        ['Calor interno', nf(s.geoMean, 3) + ' W/m²'], ['Saldo', `<span style="color:${Math.abs(net) < 1 ? 'var(--ok)' : 'var(--acc)'}">${net >= 0 ? '+' : ''}${nf(net, 2)} W/m²</span>`], ['Albedo planetário', nf(s.albedo, 3)]]);
      const P = gz.P0 || s.P0, rows = [['Pressão na superfície', sig(P / 1e5, 4) + ' bar']];
      for (const g of ['N2', 'O2', 'CO2', 'CH4', 'Ar', 'H2O']) if (gz[g] > 0) rows.push([GAS_NAMES[g], `${sig(gz[g] / 1e5)} bar (${sig(gz[g] / P * 100, 3)}%)`]);
      if (gz.mu) rows.push(['Massa molar média', nf(gz.mu * 1000, 2) + ' g/mol']);
      if (gz.H) rows.push(['Altura de escala', nf(gz.H / 1000, 1) + ' km']);
      rows.push(['Aerossóis vulcânicos', nf(s.aerosol, 3)]);
      h += sec('Atmosfera') + kv(rows);
      if (lg) {
        h += sec('Balanço acumulado') + '<p class="note">Tudo que entrou (+) ou saiu (−) do planeta desde a criação. Nada aparece ou some sem um destes termos.</p>';
        h += kv([['Água: vulcões', mass(lg.water.outgas)], ['Água: ferramentas', mass(lg.water.tool)], ['Água: ajustes numéricos', mass(lg.water.clip)],
          ['Energia: luz absorvida', energy(lg.energy.solar)], ['Energia: emitida ao espaço', energy(lg.energy.olr)], ['Energia: calor interno', energy(lg.energy.geo)],
          ['Energia: vulcões', energy(lg.energy.volcanic)], ['Energia: ferramentas', energy(lg.energy.tool)], ['Energia: oceano profundo e rocha', energy(lg.energy.reservoir)],
          ['Energia: ajustes numéricos', energy(lg.energy.clip)], ['CO₂: vulcões', mass(lg.co2.outgas)], ['CO₂: intemperismo das rochas', mass(lg.co2.weathering)], ['CO₂: ferramentas', mass(lg.co2.tool)]]);
      }
      h += sec('Planeta e estrela') + kv([['Raio', nf(p.planet.radius, 0) + ' km'], ['Gravidade', nf(d.g, 2) + ' m/s²'], ['Densidade média', nf(d.density, 0) + ' kg/m³'],
        ['Massa', sig(d.massPlanet / 5.972e24) + ' Terras'], ['Dia', nf(d.daySec / 3600, 1) + ' h'], ['Ano', `${nf(d.yearSec / 86400, 1)} dias terrestres (${nf(d.yearSec / d.daySec, 0)} dias locais)`],
        ['Inclinação do eixo', nf(p.planet.obliquity, 1) + '°'], ['Distância da estrela', nf(p.orbit.distance, 2) + ' UA'], ['Luz recebida (S₀)', nf(d.S0, 0) + ' W/m²'],
        ['Estrela', `${nf(p.star.mass, 2)} M☉ · ${nf(p.star.luminosity, 2)} L☉ · ${nf(d.starTemp, 0)} K`], ['Regiões simuladas', this.app.grid ? this.app.grid.n.toLocaleString('pt-BR') : '—'],
        ['Versão dos modelos', this.info.model]]);
      if (h !== this.lastPlanetHtml) { $('tab-planeta').innerHTML = h; this.lastPlanetHtml = h; }
      if (this.tool === 'gas' && $('gasNow')) $('gasNow').textContent = `atual: ${sig((gz[this.gas] || 0) / 1e5)} bar`;
    }
    updateInspector(r) {
      if (!r) { $('tab-regiao').innerHTML = '<p class="note">Clique no planeta para examinar uma região.</p>'; return; }
      const wind = Math.hypot(r.windU, r.windV), dir = (Math.atan2(r.windU, r.windV) * 180 / Math.PI + 360) % 360;
      const card = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'][Math.round(dir / 45) % 8];
      const lat = `${nf(Math.abs(r.lat), 1)}° ${r.lat >= 0 ? 'N' : 'S'}`, lon = `${nf(Math.abs(r.lon), 1)}° ${r.lon >= 0 ? 'L' : 'O'}`;
      const flags = [r.volcanic ? 'vulcão' : '', r.vent ? 'fonte hidrotermal no fundo' : ''].filter(Boolean).join(', ') || 'nenhum';
      let h = `<p class="note">Região ${r.cell} · ${lat}, ${lon} · ${nf(r.areaKm2, 0)} km². Valores médios da região.</p>`;
      h += sec('Superfície') + kv([['Crosta', r.crust ? 'continental (granítica)' : 'oceânica (basáltica)'], ['Altitude do terreno', nf(r.elev, 0) + ' m'],
        ['Água líquida', r.water >= 1000 ? nf(r.water / 1000, 1) + ' m' : nf(r.water, 1) + ' mm'], ['Gelo e neve', nf(r.ice / 917, 2) + ' m'], ['Placa tectônica', '#' + r.plate], ['Destaques', flags]]);
      h += sec('Ar e clima') + kv([['Temperatura', C(r.T)], ['Pressão', nf(r.pres / 100, 1) + ' hPa'], ['Água ferve a', C(r.boil)],
        ['Umidade relativa', nf(r.rh * 100, 0) + '%'], ['Vapor na coluna', `${nf(r.vapor, 1)} de ${nf(r.satVapor, 1)} kg/m² possíveis`], ['Nuvens', nf(r.cloud * 100, 0) + '%'],
        ['Chuva e neve', nf(r.precip * 86400, 2) + ' mm/dia'], ['Dos quais neve', nf(r.snowfall * 86400, 2) + ' mm/dia'], ['Evaporação', nf(r.evap * 86400, 2) + ' mm/dia'],
        ['Vento', wind < 0.05 ? 'calmo' : `${nf(wind, 1)} m/s rumo ${card}`]]);
      h += sec('Energia') + kv([['Luz da estrela no topo', nf(r.insol, 0) + ' W/m²'], ['Absorvida', nf(r.absorbed, 0) + ' W/m²'], ['Emitida ao espaço', nf(r.olr, 0) + ' W/m²'],
        ['Albedo', nf(r.albedo, 2)], ['Calor interno', nf(r.geo, 3) + ' W/m²'], ['Capacidade térmica', nf(r.C / 1e6, 1) + ' MJ/(m²·K)']]);
      $('tab-regiao').innerHTML = h;
    }

    // ---------- graphs ----------
    buildGraphs() {
      $('graphSel').innerHTML = GRAPHS.map((g) => `<option value="${g.id}">${g.label}</option>`).join('');
      $('graphSel').addEventListener('change', (e) => { this.graph = e.target.value; this.drawGraph(); });
    }
    setHistory(h) { this.history = h; if ($('tab-graficos').classList.contains('on')) this.drawGraph(); }
    drawGraph() {
      const cv = $('graph'), ctx = cv.getContext('2d'), W = cv.width, H = cv.height, h = this.history, g = GRAPHS.find((x) => x.id === this.graph);
      ctx.fillStyle = '#050914'; ctx.fillRect(0, 0, W, H);
      if (!h || h.len < 2 || !this.info) { $('graphInfo').textContent = 'Ainda há poucos dados: deixe o tempo correr.'; return; }
      const yr = this.info.derived.yearSec, t = h.cols.t, n = h.len;
      let lo = Infinity, hi = -Infinity;
      for (const c of g.cols) for (let i = 0; i < n; i++) { const v = g.f(h.cols[c][i]); if (isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v; } }
      if (!(hi > lo)) { hi = lo + 1; lo -= 1; }
      const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
      const x0 = 34, x1 = W - 6, y0 = 8, y1 = H - 18, t0 = t[0], t1 = t[n - 1] > t0 ? t[n - 1] : t0 + 1;
      const X = (v) => x0 + (v - t0) / (t1 - t0) * (x1 - x0), Y = (v) => y1 - (v - lo) / (hi - lo) * (y1 - y0);
      ctx.strokeStyle = '#1d2c50'; ctx.lineWidth = 1; ctx.font = '9px Verdana'; ctx.fillStyle = '#8796b3';
      for (let k = 0; k <= 4; k++) { const v = lo + (hi - lo) * k / 4, y = Math.round(Y(v)) + 0.5; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.fillText(sig(v, 3), 1, y + 3); }
      ctx.fillText(`ano ${nf(t0 / yr, 1)}`, x0, H - 4); const lab = `ano ${nf(t1 / yr, 1)}`; ctx.fillText(lab, x1 - ctx.measureText(lab).width, H - 4);
      g.cols.forEach((c, k) => {
        ctx.strokeStyle = GRAPH_COLORS[k]; ctx.lineWidth = k === 0 ? 2 : 1; ctx.beginPath();
        for (let i = 0; i < n; i++) { const x = X(t[i]), y = Y(g.f(h.cols[c][i])); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
        ctx.stroke();
      });
      const last = g.cols.map((c) => sig(g.f(h.cols[c][n - 1]), 4)).join(' · ');
      $('graphInfo').textContent = `Último valor: ${last}. ${n} amostras; quando o histórico enche, pares de pontos viram médias para caber o período todo.`;
    }

    // ---------- events and messages ----------
    setEvents(list) { this.events = list.slice(); this.renderEvents(); }
    addEvents(list, notify) {
      const shown = [];
      for (const e of list) { this.events.push(e); if (notify && e.type !== 'inicio' && e.type !== 'jogador') shown.push(e); }
      // at high speed events can pile up: at most one notice every 1.5 s, the rest stay in the Eventos tab
      if (shown.length) {
        const t = performance.now();
        if (t - (this.lastEvToast || 0) > 1500) { this.lastEvToast = t; this.toast(shown[shown.length - 1].text + (shown.length > 1 || this.evSkipped ? ` (+${shown.length - 1 + (this.evSkipped || 0)} na aba Eventos)` : ''), 'ev'); this.evSkipped = 0; }
        else this.evSkipped = (this.evSkipped || 0) + shown.length;
      }
      if (this.events.length > 500) this.events.splice(0, this.events.length - 500);
      this.renderEvents();
    }
    renderEvents() {
      if (!this.info) return;
      $('eventList').innerHTML = this.events.slice().reverse().map((e) =>
        `<li ${e.cell >= 0 ? `class="cell" data-cell="${e.cell}" title="Mostrar no planeta"` : ''}><time>${this.fmtDate(e.t).text}</time>${esc(e.text)}</li>`).join('');
    }
    toast(msg, kind) {
      const el = document.createElement('div');
      el.className = 'toast ' + (kind || ''); el.textContent = msg;
      const box = $('toasts'); box.appendChild(el);
      while (box.children.length > 4) box.firstChild.remove();
      setTimeout(() => el.remove(), Math.min(14000, 4000 + msg.length * 40));
    }
    progress(f, label) {
      const p = $('progress');
      if (f == null) { p.hidden = true; return; }
      p.hidden = false; $('progBar').style.width = (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + '%';
      if (label) $('progLabel').textContent = label;
    }
    fatal(msg) { const f = $('fatal'); f.hidden = false; f.innerHTML = `<h2>Não foi possível continuar</h2><p>${esc(msg)}</p>`; }

    // ---------- dialogs ----------
    buildDialogs() {
      document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
      const sf = $('setForm');
      sf.addEventListener('input', () => {
        const f = sf.elements;
        f.exagOut.value = f.exag.value + '×';
        this.app.applySettings({ res: +f.res.value, exag: +f.exag.value, fog: +f.fog.value, clouds: f.clouds.checked, wind: f.wind.checked, autosave: f.autosave.checked });
      });
      $('btnSave').addEventListener('click', () => this.app.save($('saveName').value.trim()));
      $('btnExport').addEventListener('click', () => this.app.exportCurrent());
      $('fileImport').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) this.app.importFile(f); e.target.value = ''; });
      $('slotList').addEventListener('click', (e) => {
        const b = e.target.closest('button[data-slot]'); if (!b) return;
        this.app.slotAction(b.dataset.do, b.dataset.slot);
      });
    }
    settingsValues() { const f = $('setForm').elements; return { res: +f.res.value, exag: +f.exag.value, fog: +f.fog.value, clouds: f.clouds.checked, wind: f.wind.checked, autosave: f.autosave.checked }; }
    loadSettings(s) {
      const f = $('setForm').elements;
      if (s.res != null) f.res.value = s.res; if (s.exag) { f.exag.value = s.exag; f.exagOut.value = s.exag + '×'; }
      if (s.fog != null) f.fog.value = s.fog; if (s.clouds != null) f.clouds.checked = s.clouds; if (s.wind != null) f.wind.checked = s.wind; if (s.autosave != null) f.autosave.checked = s.autosave;
    }
    showSlots(list, persistent, currentName) {
      $('saveName').value = $('saveName').value || currentName || '';
      $('saveWhere').textContent = persistent ? 'Os jogos ficam guardados neste navegador. Exporte um arquivo .life para guardar fora dele.' : 'Este navegador não permite guardar dados nesta página: os jogos salvos duram só até fechar a aba. Exporte um arquivo .life para não perder.';
      $('slotList').innerHTML = list.length ? list.map((s) => `<li><div><b>${esc(s.name)}</b>${s.auto ? ' <small style="display:inline">(automático)</small>' : ''}<small>ano ${nf(s.year, 1)} · ${new Date(s.date).toLocaleString('pt-BR')} · ${nf(s.size / 1048576, 1)} MB</small></div>
        <button data-do="load" data-slot="${esc(s.slot)}" class="go">Carregar</button><button data-do="export" data-slot="${esc(s.slot)}" class="alt">Exportar</button><button data-do="delete" data-slot="${esc(s.slot)}" class="alt" title="Apagar">✕</button></li>`).join('')
        : '<li class="note">Nenhum jogo salvo ainda.</li>';
      if (!$('dlgSaves').open) $('dlgSaves').showModal();
    }

    // ---------- new world ----------
    buildNewWorld() {
      const ids = Object.keys(L.PRESETS);
      $('presetList').innerHTML = ids.map((id) => `<button data-preset="${id}">${esc(L.PRESETS[id].name)}<small>${esc(L.PRESETS[id].desc)}</small></button>`).join('');
      $('presetList').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this.fillPreset(b.dataset.preset); });
      let h = '';
      for (const [title, fields] of FIELDS) {
        h += `<fieldset class="${title === 'Mundo' ? 'wide' : ''}"><legend>${title}</legend>`;
        for (const [name, label, type, min, max, step] of fields) {
          if (type === 'level') h += `<label>${label}<select name="${name}">${LEVELS.map((l) => `<option value="${l.v}">${l.label}</option>`).join('')}</select></label>`;
          else if (type === 'text') h += `<label>${label}<span style="display:flex;gap:3px"><input name="${name}" type="text" maxlength="64">${name === 'seed' ? '<button type="button" id="dice" title="Semente aleatória">🎲</button>' : ''}</span></label>`;
          else h += `<label>${label}<input name="${name}" type="number" min="${min}" max="${max}" step="${step}"></label>`;
        }
        h += '</fieldset>';
      }
      $('newForm').innerHTML = h;
      $('newForm').querySelector('[name=level]').parentElement.style.gridTemplateColumns = '1fr 190px';
      $('newForm').querySelector('[name=name]').parentElement.parentElement.style.gridTemplateColumns = '1fr 190px';
      $('newForm').querySelector('[name=seed]').parentElement.parentElement.style.gridTemplateColumns = '1fr 190px';
      $('newForm').addEventListener('input', () => { this.updateDerived(); for (const b of $('presetList').children) b.classList.remove('on'); });
      $('dice').addEventListener('click', () => { $('newForm').elements.seed.value = Math.random().toString(36).slice(2, 9); this.updateDerived(); });
      $('btnCreate').addEventListener('click', () => { const { params, spin } = this.readForm(); $('dlgNew').close(); this.app.newWorld(params, spin); });
      $('btnNewCancel').addEventListener('click', () => $('dlgNew').close());
      $('btnContinue').addEventListener('click', () => { $('dlgNew').close(); this.app.slotAction('load', 'auto'); });
      $('dlgNew').addEventListener('cancel', (e) => { if (!this.app.grid) e.preventDefault(); });
      this.fillPreset('primordial');
    }
    fillPreset(id) {
      const pr = L.PRESETS[id], f = $('newForm').elements;
      for (const [, fields] of FIELDS) for (const [name] of fields) {
        if (name === 'name') f.name.value = pr.name; else if (name === 'spin') f.spin.value = 2;
        else { const v = getP(pr.params, name); if (v != null) f[name].value = v; }
      }
      for (const b of $('presetList').children) b.classList.toggle('on', b.dataset.preset === id);
      this.updateDerived();
    }
    readForm() {
      const f = $('newForm').elements, params = {};
      for (const [, fields] of FIELDS) for (const [name, , type] of fields) {
        if (name === 'spin') continue;
        const el = f[name];
        setP(params, name, type === 'text' ? el.value : +el.value);
      }
      return { params, spin: Math.max(0, Math.min(20, +f.spin.value || 0)) };
    }
    updateDerived() {
      const { params, spin } = this.readForm();
      let p, d;
      try { p = L.normalizeParams(params); d = L.deriveParams(p); } catch (e) { $('derivedBox').textContent = 'Parâmetros inválidos: ' + e.message; return; }
      const warn = [];
      const chk = (path, label, unit = '') => { const a = getP(params, path), b = getP(p, path); if (typeof a === 'number' && isFinite(a) && Math.abs(a - b) > 1e-9 * Math.max(1, Math.abs(b))) warn.push(`${label} ajustado para ${sig(b, 3)}${unit}`); };
      chk('star.luminosity', 'Brilho da estrela', ' L☉ (plausível para a massa)'); chk('planet.gravity', 'Gravidade', ' m/s² (densidade plausível)');
      for (const g of ['N2', 'O2', 'CO2', 'CH4', 'Ar']) chk('atmosphere.' + g, GAS_NAMES[g], ' bar');
      chk('orbit.distance', 'Distância', ' UA'); chk('planet.radius', 'Raio', ' km'); chk('planet.dayHours', 'Dia', ' h'); chk('water.gel', 'Água', ' m');
      const sc = L.starColor(d.starTemp).map((v) => Math.round(v * 255)).join(',');
      const cells = 10 * Math.pow(4, p.level) + 2;
      $('derivedBox').innerHTML = '<div class="sec">Consequências</div>' + kv([
        ['Ano', `${nf(d.yearSec / 86400, 1)} dias terrestres`], ['Dias locais por ano', nf(d.yearSec / d.daySec, 0)], ['Luz recebida', `${nf(d.S0, 0)} W/m² (Terra: 1361)`],
        ['Temperatura sem efeito estufa', `${nf(d.Teq - 273.15, 0)} °C`], ['Pressão na superfície', sig(d.P0 / 1e5, 3) + ' bar'], ['Massa', sig(d.massPlanet / 5.972e24, 3) + ' Terras'],
        ['Densidade', nf(d.density, 0) + ' kg/m³'], ['Estrela', `<span style="display:inline-block;width:10px;height:10px;background:rgb(${sc});border:1px solid #000"></span> ${nf(d.starTemp, 0)} K`],
        ['Regiões', cells.toLocaleString('pt-BR')]]) +
        `<p class="note">A temperatura sem efeito estufa supõe albedo 0,3; a temperatura real sai da simulação (gases, gelo, nuvens, oceanos). ${spin ? `Antes de começar, ${spin} ano(s) são simulados rapidamente para o clima sair do estado inicial.` : ''}</p>` +
        (warn.length ? '<p class="warn">' + warn.map(esc).join('<br>') + '</p>' : '');
    }
    showNewWorld(canCancel, hasAuto) {
      $('btnNewCancel').hidden = !canCancel; $('btnContinue').hidden = !hasAuto;
      if (!$('dlgNew').open) $('dlgNew').showModal();
    }
  }

  L.HUD = HUD;
  L.HUD_TOOLS = TOOLS;
})(typeof self !== 'undefined' ? self : globalThis);
