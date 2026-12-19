# LIFE Parte 1 (ambiente planetário) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Planeta 3D gerado por parâmetros, com clima por balanço de energia e ciclo da água conservativos, tempo controlável, observação, ferramentas, salvar/carregar.

**Architecture:** Simulação pura em `js/sim/` (scripts clássicos que se registram em `self.LIFE`, rodam no worker, na thread principal e no Node). Renderização WebGL2 própria em `js/gfx/` lê instantâneos Float32 por célula como texturas. HUD em `js/ui/`.

**Tech Stack:** JavaScript ES2020 sem dependências, WebGL2, Web Worker, IndexedDB, `node --test`, Playwright (só testes).

**Spec:** `docs/design.md` (+ documento de visão `PROMPT`).

## Global Constraints
- Sem Three.js e sem dependências de runtime; abre por `http://` e por `file://` (plano B sem worker).
- Unidades SI: K, Pa, m, s, kg/m² para água/gelo/vapor, J/m² para energia por área, W/m² para fluxos.
- Arrays de estado em `Float64Array`; GPU recebe `Float32Array`.
- Texto de interface e docs em português; nada de "laboratório" na interface.
- Determinismo: mesmo estado + mesma sequência de passos/ferramentas ⇒ estado idêntico bit a bit.
- Todo ganho/perda de água, energia e CO₂ passa por um termo nomeado do livro-razão (`ledger`).

## Review Focus
1. Parâmetros extremos no diálogo de novo mundo (sem água, 100% água, estrela muito forte/fraca, gravidade baixa) → mundo gera sem NaN e simula estável. Teste: `stability.test.js` "extreme presets".
2. Velocidade máxima por muitos passos → sem NaN, temperaturas em [30, 3000] K. Teste: `stability.test.js` "seasonal long run".
3. Navegador que bloqueia worker (`file://`) → plano B roda o mesmo código. Teste: `tests/e2e.mjs` com `file://`.
4. Salvar no meio da simulação e carregar → continuação idêntica. Teste: `serialize.test.js`.
5. Ferramentas aplicadas repetidamente (remover água de célula seca, rebaixar fundo oceânico) → nada negativo, livro-razão fecha. Teste: `tools.test.js`.

---

### Task 1: Núcleo, RNG e grade geodésica
**Files:** Create `js/sim/core.js`, `js/sim/grid.js`, `tests/helpers.js`, `tests/grid.test.js`
**Interfaces — Produces:**
- `LIFE.C` (SIGMA 5.670374e-8, LV 2.501e6, LF 3.34e5, CW 4186, CP_AIR 1004, RV 461.5, RGAS 8.314, T0 273.15, DAY 86400, AU 1.496e11, SOLAR 1361, GRAV 6.674e-11, MSUN 1.989e30, RHO_W 1000, RHO_ICE 917).
- `LIFE.RNG(seedStr)` → `{next(), int(n), normal(), getState(): number[4], setState(a)}` (sfc32 + cyrb128).
- `LIFE.buildGrid(level)` → `{level,n,pos,tris,nbrStart,nbr,area,lat,lon,sinLat,cosLat,east,north,ne,ea,eb,elen,eface,edirA,edirB,polyStart,poly}` (esfera unitária; `area` em sr; `edirA[2e]` = componentes leste/norte da direção a→b em a).
- `LIFE.nearestCell(grid,x,y,z,start)` → índice (caminhada gulosa).
- [ ] Testes: n = 10·4^L+2; 12 células com 5 vizinhos; vizinhança simétrica; Σarea = 4π (|erro| < 1e-9); ne = 3n−6; `nearestCell` igual à força bruta em 200 pontos aleatórios; RNG com mesma semente ⇒ mesma sequência e `setState` retoma.
- [ ] Implementar; rodar `node --test tests/`; commit.

### Task 2: Geração do mundo
**Files:** Create `js/sim/noise.js`, `js/sim/atmosphere.js` (funções puras), `js/sim/worldgen.js`, `tests/worldgen.test.js`
**Interfaces — Produces:**
- `LIFE.PRESETS` ids: `primordial` (padrão), `oceanico`, `gelado`, `estufa`, `arido`, `terra-atual`.
- `LIFE.normalizeParams(p)`, `LIFE.deriveParams(p)` → `{S0,daySec,yearSec,omega,R,g,area,gasMass,P0,mu,Teq}`.
- `LIFE.atmo.satColumn(T,g)` (kg/m²), `LIFE.atmo.boilingPoint(P)`, `LIFE.atmo.refresh(W)`.
- `LIFE.createWorld(params,onProgress)` → estado `W` (campos em design.md; `W.water/ice/vapor/T/C/elev/geo/...`).
- [ ] Testes: mesma semente ⇒ `elev` idêntico; massa de água inicial = GEL·ρ·4πR² (rel < 1e-9); fração continental ±0.05 do pedido; `oceanico` sem terra emersa > 5%.
- [ ] Implementar (placas Voronoi deformadas + ruído; nível do mar por bissecção; calor geotérmico em dorsais e plumas); commit.

### Task 3: Passo físico e contabilidade
**Files:** Create `js/sim/climate.js`, `js/sim/hydro.js`, `js/sim/geology.js`, `js/sim/ledger.js`, `js/sim/scheduler.js`; tests `conservation.test.js`, `stability.test.js`
**Interfaces — Produces:** `LIFE.step(W, mode, dt)`; `LIFE.SPEEDS` (tabela de design.md); `LIFE.ledger.totals(W)` → `{water,energy,co2}`; `W.ledger.{water,energy,co2}` termos acumulados; `LIFE.computeStats(W)`; `LIFE.History`; `LIFE.logEvent(W,type,text,cell)`.
- [ ] Testes: para `diurnal`, `daily`, `seasonal`, 150 passos: |Δágua − Σtermos| / total < 1e-10; |Δenergia − Σtermos| / Σ|termos| < 1e-8; |ΔCO₂ − Σtermos| < 1e-6·total; sem NaN.
- [ ] Testes de estabilidade: 30 anos sazonais em `terra-atual` (nível 4) ⇒ T média em [283, 294] K; todos os presets 5 anos ⇒ T em [30, 3000] K, sem NaN.
- [ ] Implementar (radiação semi-implícita; difusão implícita por CG em forma de fluxo; advecção upwind com subpassos limitados; relaxações exponenciais; fases limitadas por energia); calibrar; commit.

### Task 4: Ferramentas, salvar/carregar, runtime
**Files:** Create `js/sim/tools.js`, `js/sim/serialize.js`, `js/sim/runtime.js`, `js/sim/worker.js`; tests `tools.test.js`, `serialize.test.js`
**Interfaces — Produces:** `LIFE.applyTool(W,{tool,cell,radius,amount,gas,value})` → `{ok,msg}`; `LIFE.saveState(W)` → `ArrayBuffer`; `LIFE.loadState(buf)` → `W`; `LIFE.Runtime(post)` com mensagens `init|speed|tool|inspect|ack|save|load|report` → `progress|ready|snap|inspect|saved|report|error`.
- [ ] Testes: cada ferramenta fecha o livro-razão; remover água nunca deixa negativo; salvar→carregar→N passos ≡ N passos direto (bit a bit em `T`, `water`, `vapor`, `ice`).
- [ ] Implementar; commit.

### Task 5: Renderização WebGL2 com estética PS2
**Files:** Create `js/gfx/gl.js`, `js/gfx/camera.js`, `js/gfx/renderer.js`
**Interfaces — Produces:** `new LIFE.Renderer(canvas)`; `.setGrid({pos:Float32Array,tris:Uint32Array,n,texW,texH,poly,polyStart,windSample})`; `.setFields(f32, simInfo)`; `.render(camera, view)`; `LIFE.OrbitCamera`; mapas: `visual,temp,pres,umid,chuva,agua,gelo,relevo,geo,insol,vento`.
- [ ] Verificação por captura Playwright (planeta visível, mapas mudam a imagem).

### Task 6: HUD, host e integração
**Files:** Create `index.html`, `style.css`, `js/ui/app.js`, `js/ui/hud.js`, `js/ui/storage.js`, `tests/e2e.mjs`, `tests/bench.js`, `README.md`, `docs/modelos.md`; Modify root `index.html` (GAMES), root `README.md` (tabela)
- [ ] e2e: http e file:// carregam sem erros de console, canvas não vazio, clique abre inspetor, troca de velocidade avança o relógio, salvar/carregar pela UI.
- [ ] bench: passos/s por modo nos níveis 5 e 6 registrados no README.
- [ ] Commit e push.
