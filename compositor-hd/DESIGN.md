# Compositor HD — Documento de Design (fonte única da verdade)

Leitores: quatro agentes implementando **em paralelo, sem conversar**. Tudo que cruza fronteiras entre áreas está aqui; o resto, decida dentro da sua área sem mudar interface pública. Prosa pt-BR; identificadores/código/comentários em inglês; todo texto visível em pt-BR.

## 1. Visão geral & princípios

App da aba **Apps** (já registrado em `../index.html` `APPS` e no `README.md` raiz: não mexer). Evolui o Compositor 16-bit: de uma **semente** + **gênero, mood e vibe** (cada um pode ficar "Auto"), compõe uma faixa completa de música popular (forma, harmonia, hook instrumental, baixo, bateria, transições) e a renderiza num **motor procedural moderno** a 44,1 kHz (supersaws, 808 com glide, reese, FM keys, guitarras Karplus–Strong com amp, kits 808/909/acústicos, sidechain, reverb, master). Sem samples, sem rede.

- **Determinismo total**: mesma semente + parâmetros ⇒ Song JSON idêntico e PCM idêntico amostra a amostra **em qualquer navegador**.
  - Proibido `Math.random`, `Date`, `crypto` na composição/render (só a UI sorteia sementes). `performance.now()` só decide *quando ceder* o event loop.
  - Proibido `Math.sin/cos/tan/exp/log/log2/pow/tanh/atan/cbrt/hypot` no render **e na construção de tabelas** (precisão dependente do motor JS). Use `HD.DSP.M` (§3.6), feito só de `+ − × ÷` e `Math.sqrt/floor/round/abs/min/max/fround/imul` (exatos em IEEE-754; JS não usa FMA). O compositor também não usa transcendentais (nem `rng.gaussian`); números no JSON arredondados (`r3`).
  - Aleatoriedade só via `HD.RNG` + `fork(label)` por assunto; no áudio, ruído `xorshift32` semeado por `note.seed`.
  - Saída independente do chunk: chunks múltiplos de `BLOCK = 128`; controle indexado pela idade da voz/posição absoluta.
- **Offline/`file://`**: scripts clássicos UMD (global `HD`), sem módulos ES, build, npm, CDN ou fontes. Workers não funcionam em `file://`: render na thread principal, fatiado.
- **Performance**: 3 min densos em **≤ ~8 s** no Chromium; compor ≤ 500 ms; memória: resultado 2 × Float32 (≈ 64 MB/3 min) + o `AudioBuffer`, sem outras cópias inteiras.
- **Nada importado de `../compositor16/`**: copiar/forkar.

Reaproveitamento: `rng.js` **copiado** (já existe, não editar) · `theory.js` **fork** (A: API inteira + §3.2) · `composer.js` **reescrito** (A) copiando do 16-bit células rítmicas, motivo/contorno, Viterbi contra acordes, correção de paralelas, `cleanNotes`, `swingMap`, `analyze` · `synth.js` → **reescrito** em `engine/fx/export` (B) e `dsp`/instrumentos (C), reaproveitando eventos ordenados, roubo mono/bateria, controle por idade da voz, flush-to-zero, job assíncrono e **loopSeam** (renders X/Y) · `midi.js` **fork** (D: TPB 96, programas, CCs) · `app.js/index.html/style.css` **reescritos** (D), reaproveitando a matemática de posição (latência, âncoras), destrave do iOS, hash e download.

## 2. Arquitetura e divisão de trabalho

```
compositor-hd/  index.html style.css README.md DESIGN.md
  js/rng.js         HD.RNG          (existe)
  js/theory.js      HD.Theory       (A) fork + extensões
  js/genres.js      HD.Genres       (A) gêneros, moods, vibes, seções, combine()
  js/composer.js    HD.Composer     (A) params -> Song v2
  js/dsp.js         HD.DSP          (C) matemática determinística, tabelas, osciladores, filtros
  js/instruments.js HD.Instruments  (C) registro + renderNote
  js/inst-synth.js  (C) synths, pads, keys, baixos synth, vocal chop, FX sonoros
  js/inst-guitar.js (C) guitarras, violão, baixos elétricos, inserts amp/cab
  js/drums.js       (C) kits
  js/fx.js          HD.FX           (B) EQ, comp, saturação, ducking, reverb, delay, limiter
  js/engine.js      HD.Engine       (B) vozes, mixer, buses, master, render, loopSeam
  js/export.js      HD.Export       (B) WAV, ZIP stored, stems
  js/midi.js HD.MIDI · js/share.js HD.Share · js/app.js UI   (D)
  tests/*.test.js
```

| Área | Arquivos exclusivos | Testes |
|---|---|---|
| **A** Harmonia & Compositor | theory.js, genres.js, composer.js | theory, genres, composer |
| **B** Motor de áudio | fx.js, engine.js, export.js | fx, engine, export, integration |
| **C** Instrumentos & kits | dsp.js, instruments.js, inst-synth.js, inst-guitar.js, drums.js | dsp, instruments, drums |
| **D** Interface | index.html, style.css, app.js, midi.js, share.js, README.md | midi, share |

Dependências só pelas APIs daqui. B usa `HD.DSP` e o registro de C, mas seus testes usam um **instrumento stub** em `opts.instruments`; só `integration.test.js` exige A+B+C (`t.skip` se faltar módulo). **C entrega `dsp.js` primeiro** (API congelada em §3.6). A não depende de B/C (valida chaves contra `HD.Genres.INSTRUMENT_KEYS`, cópia de §8). `midi.js`/`share.js` são puros.

Ordem de carga (fim do `<body>`, sem defer): `rng, theory, genres, composer, dsp, instruments, inst-synth, inst-guitar, drums, fx, engine, export, midi, share, app` (todos `js/*.js`). UMD do 16-bit: `module.exports = factory(require('./dsp.js'))` ou `root.HD = root.HD || {}; root.HD.FX = factory(root.HD.DSP)`. Arquivos de instrumentos recebem `(DSP, Instruments)` e chamam `Instruments.register(def)`. Testes: `cd compositor-hd && node --test tests/*.test.js` (Node 22, `node:test`, sem deps); cada área testa também a carga estilo navegador (`vm`, sem `module`).

## 3. APIs

Convenções: `midi` inteiro (60 = C4); `pc` 0..11; **TPB = 96** ticks/semínima; áudio em amostras inteiras; `vel` 0..1; dB numérico. Argumento inválido de programação lança `Error` pt-BR prefixado pelo módulo; enum de usuário inválido vira `'auto'`/padrão.

**3.1 `HD.RNG`** (existe): `create(seed)` → `next, float, int (inclusivo), chance, pick, weighted(obj|[[v,w]]), shuffle, gaussian` (**proibido** no compositor), `fork(label)`; `hashString`, `fingerprint(str) -> 16 hex`.

**3.2 `HD.Theory`** (fork, A): toda a API pública do `theory.js` 16-bit, mesmo comportamento (13 `MODES`, `parseRoman` com numerais relativos ao modo, `generateProgression(rng, {tonic, mode, length, cadence, style, chromaticism, sevenths, startOnTonic})`, `voiceChord`, `romanFor`, `nearestChordMidi`, `stepInScale`…). `Chord = {roman, root, quality, pcs, symbol, func, degree, chromatic, borrowed, secondaryOf}`. Novas (puras):
- `MODE_BRIGHTNESS = {lydian:6, ionian:5, mixolydian:4, majorPentatonic:4, dorian:3, aeolian:2, minorPentatonic:2, blues:2, melodicMinor:2, harmonicMinor:1, phrygianDominant:1, phrygian:1, locrian:0}`.
- `realizeProgression(romans, tonic, mode) -> Chord[]` (lança `Theory.realizeProgression: numeral inválido "x"`).
- `extendChord(chord, level 0|1|2, tonic, mode) -> Chord`: 1 = sétima diatônica do modo-pai (dominante → `dom7`, `dim` → `m7b5`); 2 = nona se a 9ª está na escala (`maj9/min9/dom9`), senão sétima; `sus/aug` intactos; `roman` re-parseado coerente.
- `powerChord(rootPc, low, high, n=3) -> midi[]` = `[r, r+7, r+12]` (n=2 sem oitava), menor `r ≥ low` com topo ≤ `high` (senão desce uma oitava).
- `voiceChordStyle(chord, style, prev|null, {low, high, voices}) -> midi[]` ascendente; `close` (= `voiceChord`) · `open` (fundamental embaixo + drop-2, 5 notas, ≥ 1,5 oitava) · `power` · `guitar` (EADGBE 40/45/50/55/59/64, formas E/A com pestana ou aberto, 1 nota por corda, 4–6 cordas, abertura ≤ 4 trastes) · `rootless` (3-7-9[-5/13]; tríade → 3-5-8) · `stab` (3–4 notas fechadas, sem fundamental dobrada) · `shell` (1-3-7). Com `prev`, menor movimento total (empate: mais grave). Estilo desconhecido lança.
- `bassApproach(from, to, tonic, mode, kind) -> midi`: `chromatic` (±1 do lado de `from`), `diatonic`, `fifth` (5ª abaixo), `octave`. `transposeKey(tonic, semis) -> pc`.

**3.3 `HD.Genres`** (A): `GENRES {id: GenreDef}` e `GENRE_IDS` (ordem de exibição), `GROUPS [{id, label, genres}]`, `MOODS/MOOD_IDS`, `VIBES/VIBE_IDS` (§6), `SECTION_TYPES`, `ROLES` (§4), `LENGTHS = {short:{label:'Curta', target:[95,130], range:[75,150]}, medium:{'Média', [150,200], [130,225]}, long:{'Longa', [210,260], [190,300]}}` (s), `INSTRUMENT_KEYS`, `INSTRUMENT_RANGES`, `KIT_KEYS` (cópias de §8), `DRUM_LANES` (§5.0).
- `get(id)` (lança `Genres: gênero desconhecido "x"`); `parseGrid(str, stepsPerBar=16) -> [{step, vel, n, flam}]` (lança em caractere inválido ou comprimento não múltiplo); `parseForm('I4 V8 …') -> [{type, bars}]`.
- `combine(g, m, v) -> Profile` (puro, ids concretos; §6) = `{modeWeights, bpmRange, swing, energyBias, density, brightness, colorLevel, chromaticism, minorBias, reverb:{mix,size}, delayMix, lofi, width, palette, production, texture}`.
- `GenreDef = {id, label, group, desc, bpm, meters:[[m,w]], swing:{p, range, unit}, modes:[[mode,w]], progStyle:[[style,w]], progs:{verse, pre, chorus, drop, bridge, breakdown: [[romans[],w]]}, hr:[[chordsPerBar,w]], forms:{short,medium,long:[[str,w]]}, kits:[[key,w]], grooves:{lo,a,b,…: {lane: grid}}, fill, humanize, leadMode, comp, bassStyle, palette:{role:[[key,w,params?]]}, production[], mix, moods:{id:w}, vibes:{id:w}}` (conteúdo em §5).

**3.4 `HD.Composer`** (A): `TPB = 96`, `VERSION = 1`. `compose(params) -> Song` com `params = {seed (obrigatória), genre, mood, vibe: id|'auto', tonic: 0..11|'auto', mode: heptatônico|'auto', bpm: 60..200|'auto', length: 'short'|'medium'|'long' ('medium'), energy: 0..1|'auto', complexity: 0..1 (.5)}`; lança `Composer.compose: parâmetros ausentes` / `…: a semente não pode ser vazia`; números limitados. `resolveParams(params) -> {seed, genre, mood, vibe, tonic, mode, bpm, meter, length, energy, complexity}` (mesmos forks; a UI mostra "Auto → Trap"). `analyze(song) -> Stats` (§7.9).

**3.5 `HD.Engine`** (B): `SAMPLE_RATE = 44100`, `BLOCK = 128`. `renderSync(song, opts)` e `render(song, opts) -> Promise` (rejeita `Error('cancelled')`), bit a bit iguais entre si e para qualquer `_chunkSamples`. `opts = {instruments (HD.Instruments), mutes {id:true}, trackOverrides {id:{volumeDb, pan}}, only: id[] (stem, §9.5), makeupDb (stems), tailSec 3, loopSeam true, onProgress(f), cancel {cancelled}, sampleRate (testes), _chunkSamples}`. `RenderResult = {sampleRate, length, durationSec, left, right (Float32Array), peak, rmsDb, makeupDb, loopStartSample, loopEndSample, loopSeam {startSample, left, right}|null, meters {hop:1024, tracks {id: Uint8Array}} (byte = 255·clamp((dB+60)/60)), stem}`. `tickToSec`, `secToTick`, `tickToSample(song, tick, sr) = round(tick·60·sr/(bpm·96))` (único arredondamento para notas, loop, seções). Instrumento desconhecido → `Instruments.fallback(role)` + um `console.warn`; notas inválidas ignoradas.

**3.6 `HD.DSP`** (C; ★ = usado por B):
- ★`M = {PI, TWO_PI, sin, cos, tan, exp, exp2, log, log2, pow, tanh}`: `sin/cos` redução por `floor(x/2π)` + polinômio grau ≥ 11 em [−π/2, π/2] (erro ≤ 2e-9); `exp2` = 2^floor exato × polinômio grau ≥ 7; `log2` normaliza m∈[1,2) por ×/÷2 + série atanh até s^15; demais derivados.
- ★`dbToGain`, `gainToDb` (piso −120), `midiToHz` (fracionário; tabela `HZ[128]`), `softClip(x) = x(27+x²)/(27+9x²)` (|x| ≥ 3 → ±1), `hardClip(x,t)`, `makeNoise(seed) -> {next() ∈ [−1,1)}` (xorshift32 13/17/5; seed 0 → 0x9E3779B9), `hash32(a,b,c)`, `biquad(type, f, q, gainDb, sr) -> {b0,b1,b2,a1,a2}` (RBJ: lp hp bp notch peak lowshelf highshelf allpass), `onePoleCoef(fc,sr)`, `timeCoef(sec,sr)`, `svfCoef(fc,q,sr)` (TPT), `FLUSH = 1e-20`.
- Para instrumentos: `SIN[4097]`, `getTable(shape, hz, sr) -> Float32Array(2049)` (mip-map por oitava, harmônicos < 0,45·sr; saw square tri pulse25 pulse12), `velAmp(v) = 0.15 + 0.85·v^1.5`, envelopes/osciladores a critério de C. Tabelas só com `M`.

**3.7 Interface de instrumentos (contrato B ↔ C).** `HD.Instruments` (C): `register(def)` (valida, congela; duplicada/inválida lança) · `get(key) -> def|null` · `has` · `list()` · `fallback(role)` (drums `kit909`, perc `kit808`, bass `synthBass`, pad/chords `padWarm`, fx `riser`, texture `vinyl`, resto `sawLead`) · `CATALOG` (§8 como dados) · `renderNote(key, note, {params, sr=44100, bpm=120, seconds}) -> {left, right, sampleRate}` (harness com a convenção do motor, incluindo insert).

```
InstrumentDef { key, label, family: synth|keys|guitar|bass|drums|fx|vox, kind: melodic|drums,
  voiceMode: poly|mono|legato, range:[lo,hi], maxVoices, tailSec, midiProgram,
  params: {name: {def, min, max}},          // estáticos por faixa (track.params)
  createVoice(env) -> Voice, createInsert?(env) -> Insert,   // insert processa a SOMA da faixa (amp/cab, Leslie)
  pieces?: {gm: name}, choke?: [[closers], [choked]] }        // kits
env (1 por faixa) = {sr, invSr, block:128, bpm, beatSec, params (def ⊕ track.params, limitados), trackSeed, shared:{}}
NoteEvent = {midi (kit: GM), vel, gate (amostras ≥ 1), index, seed = hash32(trackSeed, index, 0),
  glideFrom: midi|null, glideSamples, accent, pm, dead, bend, vib, vowel}
Voice { start(note); process(outL, outR, offset, n) -> alive (SOMA em [offset, offset+n), n ≤ 128);
  noteOff() (amostra exata); legato(note) (mono/legato: novo alvo sem reataque, glide se glideSamples > 0);
  kill(samples) (fade linear; depois process → false) }
Insert { process(L, R, n) in place em Float64Array [0,n); tailSec }   // zeros após silêncio ⇒ zeros
```
Regras para C: começa em 0 (sem clique), sem NaN/Inf, `|x| < FLUSH → 0`; estado Float64; controle a cada `CTRL = 32` amostras **pela idade da voz**; sem alocação por amostra; só `M` para transcendentais; ruído e fase inicial de `note.seed`. **Calibração**: nota sustentada no meio do range, vel .8 → RMS ≈ 0,125 (−18 dBFS) por canal; bateria: pico ≤ .7 (kick ≈ .5). **Custo/voz/amostra**: leve ≤ 10 ns, médio ≤ 25 ns, pesado (supersaw, piano) ≤ 60 ns; insert ≤ 40 ns.
Regras de B: `poly` = 1 voz/nota; mesma altura em gate → `noteOff` na anterior; acima de `maxVoices` rouba a mais antiga em release, senão a mais antiga (`kill`). `mono`: nota nova mata a anterior, exceto `glide` com a anterior em gate → `legato`. `legato`: notas sobrepostas/encostadas → `legato` (glide só com `glide`). Bateria: 1 voz/golpe; mesma peça → `kill` (49/51/52/55/57 soam, máx. 3); `choke`. Teto global 64 vozes. Gate = `tickToSample(fim) − tickToSample(início)`; `glideSamples` de `params.glideMs` (60 ms). `kill(round(.003·sr))` e `noteOff` na amostra exata (o motor fatia o bloco).

**3.8 `HD.FX`** (B): fábricas com `process(L, R, n)` in place e `reset()`: `createEQ(eq, sr)`, `createCompressor(comp, sr)`, `createSaturator(drive)`, `createDucker(duck, triggers: Int32Array, sr, bpm)` (`process(L,R,n,pos)`), `createReverb(reverb, sr)`, `createDelay(delay, sr, bpm)` (100 % wet), `createWidth(w)`, `createLimiter({ceilingDb, lookaheadMs, releaseMs}, sr)`.

**3.9 `HD.Export`** (B): `toWAV(result) -> ArrayBuffer` (PCM 16-bit estéreo, `round(x·32767)` ±32767, sem dither) · `crc32(bytes)` (0xEDB88320; `"123456789"` → 0xCBF43926) · `zipStored([{name, data}]) -> Uint8Array` (método 0, nomes UTF-8 flag 11, data DOS fixa 1980-01-01, central directory + EOCD, sem ZIP64) · `stemGroups(song)` → Bateria (drums, perc), Baixo, Harmonia (chords*, pad, arp), Melodia (lead, counter, vox), FX (fx, texture), vazios omitidos · `renderStems(song, {grouped, mutes, trackOverrides, makeupDb, instruments, onProgress, cancel}) -> Promise<{files, zip}>`: uma faixa/grupo por vez com `Engine.render(…, {only, loopSeam:false})` → `toWAV`, liberando os floats; `NN-<slug>.wav` + `LEIA-ME.txt` (título, gênero, mood, vibe, tom, BPM, semente, "soma dos stems ≈ mix sem limitador"); faixas mudas excluídas.

**3.10 `HD.MIDI`, `HD.Share`** (D): `MIDI.fromSong(song) -> Uint8Array` — SMF 1, divisão 96; trilha 0 com título, "Compositor HD — semente: …", tempo, compasso, armadura (lógica 16-bit), marcadores de seção e `loopStart/loopEnd`; uma trilha por faixa (máx. 15): nome, programa (`PROGRAMS` de §8), bateria canal 10, CC7 `round(127·√dbToGain(volumeDb))`, CC10 pan, CC91 reverb, CC94 delay; sobreposições como no 16-bit; `accent` → vel +.15. `Share.normalize(p)`, `Share.toHash(p)` = `#seed=…&genre=trap&mood=auto&vibe=noite&key=auto|C|Db…&mode=auto&bpm=auto|142&length=medium&energy=auto|0.70&complexity=0.50`, `Share.fromHash(str) -> Params|null` (aceita ♯/♭ e 0–11); `fromHash(toHash(p))` = `normalize(p)`.

## 4. Song format v2 (`format: 'hd-song'`)

O compositor escreve **todos** os campos (explícitos); o motor tolera ausências com os padrões entre parênteses.

```
Song = {
  format:'hd-song', version:2, generator:'compositor-hd/1',
  seed, params:{seed, genre, mood, vibe, tonic, mode, bpm, length, energy, complexity},   // já resolvidos
  title, genre, mood, vibe, labels:{genre, mood, vibe},           // ids + rótulos pt-BR
  tonic, mode, keyName, bpm, timeSig:[n,d], ticksPerBeat:96, ticksPerBar, stepsPerBar,   // 16 (4/4), 12 (3/4, 6/8), 24 (12/8)
  swing:{amount, unit},           // amount 0..0.5 (fração do passo; 0.17 ≈ MPC 58%), unit 16|8 — JÁ aplicado às notas
  totalTicks, durationSec, loop:{startTick, endTick}|null,
  energyCurve:[{tick, energy}],   // início de cada seção + ponto final
  sections:[Section], tracks:[Track], automation:[Lane], buses:{drums,bass,music,lead,fx: Bus},
  fx:{reverb:Reverb, delay:Delay}, master:Master, stats:Stats
}
Section = {id:'chorus2', type, label:'Refrão 2', index, startTick, lengthTicks, bars, energy (0..1),
           tonic, mode, transitionIn:'none'|'riser'|'build'|'drop'|'impact'|'cut'|'fadeIn',
           chords:[{startTick, durTicks, roman, symbol, root, quality, pcs, func}]}
Track = {id, name, role, instrument, params:{}, bus, mix:Mix, notes:[Note]}
Mix   = {volumeDb (0), pan (0, −1..1), width (1, 0..1.5), sends:{reverb (0), delay (0)} (0..1, pós-fader),
         eq:EQ, drive:{type:'soft'|'tape'|'hard'|'bit', drive 0..1, mix 0..1}|null,
         comp:Comp|null, duck:{source:trackId, notes:[gm], depth 0..1, attackMs, holdMs, releaseBeats}|null}
EQ    = {hpf:Hz|0, lpf:Hz|0, low:{f, g}, mid:{f, g, q}, high:{f, g}}       // g em dB; 0 = desligado
Comp  = {thresholdDb, ratio, attackMs, releaseMs, kneeDb, makeupDb}
Bus   = {volumeDb, eq:EQ, comp:Comp|null, drive|null, duck|null}
Reverb= {type:'room'|'plate'|'hall', decaySec, size 0.5..1.6, predelayMs, damping Hz, hpf Hz, width 0..1, returnDb, duck|null}
Delay = {beats (0.25|0.5|0.75|1|0.333), feedback 0..0.7, lpf Hz, hpf Hz, pingPong:bool, returnDb}
Master= {eq:{low:{f,g}, high:{f,g}}, glue:Comp|null, tape:{drive}|null, lofi:{amount}|null, width, targetRmsDb, ceilingDb:−1}
Note  = {tick, dur, midi, vel, glide?, accent?, pm?, dead?, bend?, vib?, vowel?}
Lane  = {target, points:[[tick, value], …], curve:'lin'|'exp'}
```
- **Notas**: inteiros, ordenadas por `tick`/`midi`, `dur ≥ 1`, `tick+dur ≤ totalTicks`; cortadas nas fronteiras do loop (como no 16-bit); papéis mono (`bass, lead, counter, vox`) sem ataques simultâneos; bateria em GM (§5.0), `dur = 24`. Articulações só quando verdadeiras: `glide` (portamento desde a nota anterior), `accent` (acid: +filtro/+vol; bateria: +vel), `pm` (palm mute), `dead` (abafada), `bend` (semitons alcançados linearmente até o fim: dive de 808, bend, riser), `vib` 0..1, `vowel` 0..4 (a e i o u). Stutter/chop = notas expandidas pelo compositor.
- **Automação**: linear por partes (`exp` = linear em log, para Hz), constante fora dos pontos, avaliada por bloco e suavizada 5 ms. Alvos: `track:<id>.volumeDb|pan|lpf|hpf|send.reverb|send.delay`, `bus:<id>.lpf|hpf|volumeDb`, `master.volumeDb|hpf`.
- `SECTION_TYPES` (código, rótulo, energia base): intro I Intro .30 · verse V Verso .50 · pre P Pré-refrão .62 · chorus C Refrão .82 · post Q Pós-refrão .75 · build B Build .65 · drop D Drop 1.0 · breakdown K Breakdown .35 · bridge R Ponte .55 · solo S Solo .80 · outro O Outro .30.
- `ROLES` (rótulo/bus): drums Bateria/drums · perc Percussão/drums · bass Baixo/bass · chords Harmonia/music · pad Pad/music · arp Arpejo/music · lead Lead/lead · counter Resposta/lead · vox Vocal chop/lead · fx Efeitos/fx · texture Textura/fx. `track.id` = papel (2ª instância: `chords2`, pan oposto); ordem fixa drums, perc, bass, chords, chords2, pad, arp, lead, counter, vox, fx, texture (máx. 12); `name` = rótulo (+ " 2").

## 5. Gêneros

### 5.0 Notação das grades (`Genres.parseGrid`)
Uma string por faixa de bateria, 1 caractere por semicolcheia (16/compasso em 4/4; 12 em 3/4 e 6/8; 24 em 12/8); 1 ou 2 compassos. Faixas → GM: `K`36 bumbo · `k`35 bumbo 2/sub · `S`38 caixa · `C`39 palma · `X`37 aro · `H`42 chimbal fechado · `P`44 chimbal pedal · `O`46 aberto · `R`51 ride · `B`53 cúpula · `Y`49 crash · `N`52 china · `T`50 tom agudo · `M`47 tom médio · `F`43 surdo · `W`56 cowbell · `A`54 pandeirola · `Z`70 shaker · `Q`62 conga abafada · `J`63 conga aberta · `L`64 conga grave · `G`29 scratch. Caracteres: `.` pausa · `g` 0,30 · `o` 0,55 · `x` 0,80 · `X` 1,00 · `2`/`3`/`4` rulo de n golpes iguais no passo (0,6 subindo +0,08) · `f` flam (graça 0,35 três ticks antes + 0,8). Grooves por gênero: `lo` (energia < 0,45), `a` (0,45–0,8), `b` (> 0,8); a cada 4 compassos o 4º usa variação (ghosts `g`, kick extra) e o último compasso da seção usa a virada (`fill`, §7.6).

### 5.1 Tabela-resumo

| id (rótulo) | BPM | compasso/feel | swing (p; faixa; unit) | modos (pesos) | kit | baixo | lead | comping |
|---|---|---|---|---|---|---|---|---|
| `pop` (Pop) | 96–124 | 4/4 | 0 | ionian 5, aeolian 2, mixolydian 1 | kitAcoustic 1, kit909 1 | popSync | topline | pianoPop |
| `indieRock` (Indie rock) | 110–145 | 4/4 (6/8 .1) | 0 | ionian 3, mixolydian 2, dorian 1.5, aeolian 1.5 | kitAcoustic | root8 | topline | strum / power8 |
| `rock` (Rock) | 100–140 | 4/4 | 0 | mixolydian 3, ionian 3, aeolian 2 | kitAcoustic | root8 | riff | powerPM→power8 |
| `punk` (Punk) | 160–200 | 4/4 corrido | 0 | ionian 4, mixolydian 2, aeolian 2 | kitAcoustic | root8 | riff | power8 |
| `metal` (Metal) | 90–180 | 4/4 (12/8 .1) | 0 | aeolian 3, phrygian 3, harmonicMinor 1.5, phrygianDominant .7 | kitMetal | gallop | riff | chug / tremolo |
| `boomBap` (Hip-hop boom bap) | 82–96 | 4/4 | 1; .12–.22; 16 | dorian 3, aeolian 3, ionian 1 | kitLofi | boomBap | loop | rhodes |
| `trap` (Trap) | 130–160 | 4/4 meio-tempo | 0 | aeolian 3, harmonicMinor 2, phrygian 1.5 | kitTrap | 808trap | loop | padHold |
| `phonk` (Phonk) | 115–145 | 4/4 | 0 | phrygian 3, aeolian 3, harmonicMinor 1.5 | kitTrap 1, kit808 1 | 808phonk | riff (cowbell) | phonkLoop |
| `lofi` (Lo-fi) | 70–90 | 4/4 | 1; .14–.25; 16 | dorian 3, ionian 2, aeolian 2, lydian .5 | kitLofi | walking .4 / boomBap .6 | loop | rhodes |
| `house` (House) | 118–128 | 4/4 4-on-the-floor | .5; .05–.12; 16 | dorian 3, aeolian 2, ionian 2, mixolydian 1 | kit909 | houseOff | drop | stabOff |
| `techno` (Techno) | 125–138 | 4/4 | 0 | aeolian 3, phrygian 2, dorian 2 | kit909 | acid .6 / rumble .4 | drop | padHold |
| `dnb` (Drum & bass) | 170–176 | 4/4 meio-tempo | 0 | aeolian 3, dorian 2, ionian 1 | kitBreak | reese | drop | padHold |
| `synthwave` (Synthwave) | 80–118 | 4/4 | 0 | aeolian 3, dorian 1.5, ionian 1.5 | kitSynthwave | pulse8 | topline | padHold + arp |
| `edm` (EDM / Future bass) | 128–160 | 4/4 (≥140: drop meio-tempo) | 0 | ionian 3, aeolian 2, lydian 1 | kit909 1, kitTrap 1 | edmSub | drop | futureChop |
| `funkCarioca` (Funk carioca) | 125–135 (.25: 148–152) | 4/4 | .3; .04–.08; 16 | aeolian 3, phrygian 2, dorian 1, harmonicMinor 1 | kitFunk | funk808 | riff | stab |

Grupos: Pop & Rock (pop, indieRock, rock, punk, metal) · Hip-hop (boomBap, trap, phonk, lofi) · Eletrônica (house, techno, dnb, synthwave, edm) · Brasil (funkCarioca).

Presets `mix` (reverb tipo/decay s · delay beats→papéis · sidechain depth→papéis · glue ratio, tape, lofi, targetRmsDb): pop plate 1.6 · .5→lead · .3→pad,chords · 2,.15,0,−10 | indieRock room 1.2 · .75→lead · — · 2,.25,0,−10.5 | rock room 1.0 · .75→lead · — · 2,.3,0,−10 | punk room .8 · — · — · 3,.35,0,−9.5 | metal room .9 · .5→lead · — · 2,.2,0,−9.5 | boomBap room .9 · — · — · 2,.4,.15,−11 | trap hall 2.4 · .5→lead · .25→bass · 2,.2,0,−9.5 | phonk plate 1.4 · .75→lead,vox · .4→bass · 2,.5,.25,−9.5 | lofi room 1.4 · .75→lead · — · 1.5,.4,.55,−13 | house plate 1.6 · .75→chords · .6→pad,bass,chords · 2,.15,0,−9.5 | techno hall 3.0 · .75→chords,lead · .5→bass,pad · 2,.15,0,−9.5 | dnb hall 2.2 · .5→lead · .4→pad · 2,.15,0,−9 | synthwave hall 2.8 · .75→lead,arp · .25→pad · 2,.25,0,−10.5 | edm hall 2.5 · .5→lead · .7→pad,chords,bass,arp · 2,.1,0,−9 | funkCarioca room .7 · — · — · 3,.25,0,−9. Sidechain sempre com `source:'drums', notes:[35,36]`, `releaseBeats` .5 (edm/house .4).

### 5.2 Especificação por gênero
Cada bloco: progressões, forma, grooves (`lo` omitido = K`x.......x.......` X`....o.......o...` H`o.o.o.o.o.o.o.o.`), fill, Pal. (paleta), Sig. (assinatura). Numerais relativos ao modo (V verso, P pré, C refrão, D drop, K breakdown, R ponte); fora do modo → variante listada ou `generateProgression`. Forma média; `( … )` opcional (0× curta, 1× média, até 2× longa). Pal.: em ordem de peso 3/2/1. Sig.: obrigatória.

**pop** — V `I V vi IV` · `vi IV I V` · `I vi IV V`; P `IV V` · `ii IV V V`; C `I V vi IV` · `IV I V vi`; R `vi V IV IV` · `IV V iii vi`; menor `i VI III VII` · `i VII VI VII`. Forma `I4 V8 P4 C8 (V8 P4 C8) Q4 R8 C8 C8 O4`. a K`x.....x.x.......` S`....X.......X...` H`x.x.x.x.x.x.x.x.` · b K`x.....x.x.x.....` S`....X.......X...` C`....X.......X...` H`xoxoxoxoxoxoxoxo` O`..............x.`; fill `snare16`. Pal.: lead sawLead/pluck/squareLead · chords piano/gtrClean/gtrAcoustic · pad padWarm · arp pluck · counter bells · vox vocalChop · bass synthBass/bassFinger. Sig.: hook que volta idêntico em todo refrão; pós-refrão com vocal chop; modulação +1/+2 semitons no último refrão (p .35); riser + crash antes do refrão.

**indieRock** — V `I iii IV IV` · `I V vi IV` · `vi IV I V`; C `IV V I vi` · `I IV vi V`; mixolídio `I VII IV I`; R `ii IV vi V`. Forma `I8 V8 C8 (V8 C8) R8 S8 C8 O4`. a K`x.....x...x.....` S`....X.......X...` H`x.x.x.x.x.x.x.x.` · b K`x.x...x...x.x...` S`....X.......X...` H`xxxxxxxxxxxxxxxx` O`..x...x...x...x.`; fill `toms`. Pal.: lead gtrClean/squareLead · chords gtrCrunch (dobrada: chords + chords2, pan ±.6) · arp gtrClean (16ths) · pad organ/padAir · counter bells · bass bassPick. Sig.: guitarra lead com delay 0.75, arpejo de guitarra limpa no verso, humanize 3 ticks, refrão com chimbal 16ths "dance-punk" em energia alta.

**rock** — V `I IV V IV` · mixo `I VII IV I` · menor `i VI VII i` · `i VII VI VII`; C `I V IV IV` · `IV I V V`; R `vi IV I V` · menor `iv VI VII VII`. Forma `I4 V8 P4 C8 (V8 P4 C8) S8 C8 C8 O4`. a K`x.....x.x.......` S`....X.......X...` H`x.x.x.x.x.x.x.x.` · b K`x.x...x.x.x.....` S`....X.......X...` R`x.x.x.x.x.x.x.x.`; fill `toms`. Pal.: lead gtrDist/sawLead · chords gtrDist dobrada · pad organ · bass bassPick. Sig.: intro = riff só de guitarra 2 compassos e depois a banda entra; verso em power chord palm-mute (`pm`), refrão aberto; solo pentatônico; final "big ending" (acorde segurado, rulo de tons, crash).

**punk** — V `I IV V IV` · `I V vi IV` · `I IV I V`; C `IV I V I` · `I V IV V`; R `vi IV V V`; menor `i VI VII VII`. Forma `I4 V8 C8 (V8 C8) R8 C8 C8 O2`. a (skank) K`x...x...x...x...` S`..X...X...X...X.` H`x.x.x.x.x.x.x.x.` · b K`x.x...x.x.x...x.` S`....X.......X...` Y`x...x...x...x...`; fill `snare8`. Pal.: chords gtrDist dobrada · lead gtrDist · bass bassPick (sem pad). Sig.: colcheias palhetadas para baixo em tudo, contagem de baquetas (GM 31 ×4) na intro (p .5), final seco no acorde (`cut`).

**metal** — V `i i VI VII` · frígio `i II i VII` · `i VI III VII`; C `VI VII i i` · `i VI VII v` · harm. `i VI V V`; K `i` (pedal); R `iv VI VII VII`. Forma `I8 V8 P4 C8 (V8 P4 C8) K8 S8 C8 O4`. lo K`x.......x.......` R`x...x...x...x...` · a (galope) K`x.xxx.xxx.xxx.xx` S`....X.......X...` H`x.x.x.x.x.x.x.x.` · b (blast, energia ≥ .9) K`x.x.x.x.x.x.x.x.` S`.x.x.x.x.x.x.x.x` Y`x.......x.......` · breakdown K`x..x..x...x..x..` S`........X.......` N`x.......x.......`; fill `toms16`. Pal.: chords gtrDist dobrada (gain .9, scoop .6, tight .8; pan ±.8) · lead gtrDist · pad strings/choirPad · bass bassPick (drive). Sig.: chugs palm-mute em 16ths na tônica grave (E2/D2) travados com o bumbo, galope `x.xx`, breakdown meio-tempo com china, tremolo picking no refrão, baixo uma oitava abaixo da guitarra.

**boomBap** — V `i7 iv7` · `ii7 V7 Imaj7 vi7` · `Imaj7 vi7 ii7 V7`; C `VImaj7 v7 i7 i7` · igual ao verso; R `iv7 v7`. Forma `I4 C8 V16 C8 (V16 C8) O4` (C = hook). lo K`x.......x.......` H`o.o.o.o.o.o.o.o.` · a K`x......x..x.....` S`....X.......X...` H`x.x.x.x.x.x.x.x.` · b K`x......x.xx..x..` S`....X..g....X..g` H`x.xxx.x.x.xxx.x.` O`..............o.`; fill `scratch` (G no último tempo). Pal.: lead piano/epianoFM/bells/strings · chords epianoFM · pad strings · bass bassFinger/sub · texture vinyl. Sig.: swing MPC, caixa atrasada +4 ticks, "sample" em loop de 2 compassos com `lpf` 4–6 kHz e vinil, baixo seco seguindo o bumbo.

**trap** — V `i VI` · `i iv` · `i VI III VII` · harm. `i V` · frígio `i II`; C igual; R `VI VII`. Forma `I4 C8 V16 C8 (V16 C8) O4`. (caixa no tempo 3) lo K`x...............` H`x.x.x.x.x.x.x.x.` · a K`x.....x...x..x..` C`........X.......` H`xxxxxxxxxxxxxxxx` · b K`x.....xx..x..x..` C`........X.......` H`xxxx3xxxxxx4xx3x` O`......o.......o.`; o compositor insere 1–3 rulos (`2/3/4`) por compasso nos hats (prob. ∝ energia·complexidade); fill `trapRoll` (palma em tercina + dive do 808 `bend −12`). Pal.: lead bells/piano/pluck/strings/squareLead · pad padAir/choirPad · bass bass808 (drive .3) · vox vocalChop. Sig.: 808 com glide (oitava acima no fim do compasso), "808 drop" (1 tempo de silêncio total antes do refrão), loop melódico de sino/piano com reverb hall.

**phonk** — Variante por `fork('phonk:variant')`: drift .6 / memphis .4. Progs: V `i II` · `i VI VII i` · `i iv`; D `i i VI VII` · `i II i VII`; K `VI VII`. Forma `I4 V8 D16 (K8 D16) O4`. Grooves drift: lo K`x...x...x...x...` · a K`x...x...x...x...` C`....X.......X...` O`..x...x...x...x.` · b K`x...x...x..xx...` C`....X.......X...` H`.xx..xx..xx..xx.` O`..x...x...x...x.`; memphis: lo K`x.....x.x.......` X`....o.......o...` · a K`x.....x...x.....` C`....X.......X...` H`xxxxxxxxxxxxxxxx` (rulos como trap) · b = a + O`......o.......o.`; fill `trapRoll`. Pal.: lead **cowbellPhonk** · chords choirPad/padWarm (registro grave) · bass bass808 (drive .8, dist .7) · vox vocalChop · texture vinyl. Sig.: riff de cowbell 808 de 1–2 compassos em 16ths sincopadas (frígio), 808 distorcido com glide, chops vocais "Memphis" (vowel a/o, `pitch` −5) respondendo ao riff, master com tape .5 e lofi .25.

**lofi** — V `ii9 V9 Imaj9 Imaj9` · `Imaj7 vi7 ii7 V7` · `IVmaj7 iii7 vi7 vi7` · dórico `i9 IV9`; C `IVmaj7 V7 iii7 vi7` · `ii7 V7 iii7 vi7`; R `IVmaj7 iii7 ii7 V7`. Forma `I4 V8 C8 (V8 C8) R8 C8 O4`. lo K`x.......x.......` X`....o.......o...` · a K`x......x..x.....` S`....x.......x...` H`o.o.o.o.o.o.o.o.` · b K`x......x.xx.....` S`....x..g....x...` H`x.xxx.x.x.xxx.x.`; fill `minimal`. Pal.: lead piano/epianoFM/gtrClean/bells · chords epianoFM/piano (voicing `rootless`) · pad padAir · bass bassFinger/sub · texture vinyl (chuva → rain). Sig.: master lofi .55 (wow/flutter + passa-baixa), textura contínua, swing forte, sem crash, fim com fade em que fica só a textura.

**house** — V `i7 iv7` · dórico `i7 IV9` · `vi IV I V`; D `vi IV I V` · `i7 VI III VII`; K `IV V iii vi`. Forma `I16 V16 B8 D16 (K16 B8 D16) O16`. lo K`x...x...x...x...` O`..x...x...x...x.` · a K`x...x...x...x...` C`....X.......X...` H`x.x.x.x.x.x.x.x.` O`..x...x...x...x.` Z`gggggggggggggggg` · b = a + A`....x.......x...`; build = caixa acelerando (§7.7); fill `roll`. Pal.: chords piano/organ (stabs) · lead pluck/organ · pad padWarm · bass synthBass/fmBass · vox vocalChop. Sig.: 4-on-the-floor, chimbal aberto no contratempo, baixo no contratempo, intro/outro de 16 compassos só de bateria (DJ), filtro passa-baixa abrindo na entrada.

**techno** — V `i` · `i VII` · `i iv`; D `i` · frígio `i II`; K `VI VII`. Forma `I16 V16 B8 D32 (K16 B8 D32) O16`. lo K`x...x...x...x...` O`..x...x...x...x.` · a K`x...x...x...x...` C`....x.......x...` H`gxgxgxgxgxgxgxgx` X`...o..o....o..o.` · b = a + O`..x...x...x...x.` R`x.x.x.x.x.x.x.x.`; fill `none` (transição por subtração). Pal.: bass acid/sub · lead pluck/bells (motivos de 1–3 notas) · chords padWarm (dub chord com delay) · pad padAir. Sig.: hipnótico (mudanças a cada 8/16 compassos), acid com `accent`/`glide` e cutoff automatizado (`track:bass.lpf`), rumble = sub em 16ths fora do tempo + reverb, breakdown só com pad e delay longo.

**dnb** — V `i VI III VII` · liquid `Imaj7 iii7 vi7 IVmaj7` · `i iv`; D igual + `VI VII i i`; K `IVmaj7 V iii vi`. Forma `I16 B8 D32 (K16 B8 D32) O16`. lo H`x.x.x.x.x.x.x.x.` Z`gggggggggggggggg` · a (2-step) K`x.........x.....` S`....X.......X...` H`x.x.x.x.x.x.x.x.` · b (amen) K`x.x.......xx....` S`....X..g.g..X..g` H`x.x.x.x.x.x.x.x.`; fill `amenChop` (reordena as 8 fatias de 2 passos do compasso com rng; fatia 0 fica no início). Pal.: bass reese + sub (duas faixas não; o reese tem sub interno) · pad padWarm/strings · lead piano/pluck · arp pluck. Sig.: break picotado, reese com `lpf` em movimento, pads e piano liquid com hall, drop com impacto, intro de 16 compassos só pads + hats.

**synthwave** — V `i VI III VII` · `i VI VII i` · `vi IV I V`; C `VI VII i i` · `i VII VI VII` · `IV V vi vi`; R `iv VI VII VII`. Forma `I8 V8 C8 (V8 C8) S8 C8 O8`. a K`x.......x.......` S`....X.......X...` H`x.x.x.x.x.x.x.x.` · b K`x...x...x...x...` S`....X.......X...` H`oooooooooooooooo`; fill `toms` (gated). Pal.: lead sawLead/squareLead/brass · pad padWarm/strings (width 1.3) · arp pluck (16ths) · bass synthBass/fmBass. Sig.: caixa com reverb gated (no kit), baixo pulsando em colcheias de oitava, arpejo sincronizado ao delay, lead com vibrato, solo de brass/lead no `S`.

**edm** — V `IV V iii vi` · `vi IV I V` · `I V vi IV`; B `IV V`; D `IVmaj7 V7 iii7 vi7` · `IV V iii vi` · `vi IV I V`; K `IV V vi vi`. Forma `I8 V8 B8 D16 (V8 B8 D16) O8`. lo K`x.......x.......` O`..x...x...x...x.` · a (4otf) K`x...x...x...x...` C`....X.......X...` O`..x...x...x...x.` · b (future, bpm ≥ 140) K`x.....x...x.....` C`........X.......` H`x.x.x.x.x.x.x.x.`; build = caixa 1/4 → 1/8 → 1/16 → 1/32 em 8 compassos + riser + HPF; fill `roll`. Pal.: chords supersaw · lead pluck/supersaw · arp pluck · bass synthBass/sub · vox vocalChop · pad padAir. Sig.: supersaws com sidechain .7 e chops de volume em 1/16 tercina (`futureChop`), "drop gap" (1 tempo de silêncio + impacto), vocal chops agudos no drop, downlifter após o drop.

**funkCarioca** — Variante 150 (p .25): BPM 148–152, groove b em todo drop. Progs: V `i` · `i VII VI VII` · `i iv`; D `i VI VII i` · frígio `i II`; K `VI VII`. Forma `I4 V8 D8 (V8 D8) K4 D8 O4`. Grooves (tamborzão): lo K`x.......x.......` L`..x..x....x..x..` · a K`x..x..x...x..x..` C`....X.......X...` L`..x..x.x..x..x.x` Q`x.....x.x.....x.` · b K`x..x..x.x..x..x.` C`....X.......X...` L`.xx..x.x.xx..x.x` A`x.x.x.x.x.x.x.x.`; fill `tambor` (congas 16ths + palmas em rulo). Pal.: bass bass808 (decay longo, drive .4) · lead squareLead/brass/cowbellPhonk · chords brass (stabs) · vox vocalChop · fx impact. Sig.: bumbo 3-3-2 + congas/tons 808, 808 longo na tônica a cada bumbo, "montagem" de vocal chops picotados (stutter 1/16, vowel a/e/o) em pergunta-resposta, sem chimbal no verso, reverb curto e master alto.

## 6. Moods e vibes

Moods (cor emocional). Colunas: multiplicadores de modo (não listado = 1; "maiores" = ionian/lydian/mixolydian) · BPM % · ΔEnergia · ΔDensidade · Brilho · Cor (nível de `extendChord`) · Croma · ΔReverb · minorBias:

| id (rótulo) | modos | BPM | E | D | brilho | cor | croma | rev | minorBias |
|---|---|---|---|---|---|---|---|---|---|
| `feliz` (Feliz) | ionian 2, mixolydian 1.5, lydian 1.3, menores .35 | +4 | +.10 | +.10 | +.20 | 0 | .10 | 0 | −.5 |
| `melancolico` (Melancólico) | aeolian 2, dorian 1.3, ionian .6 | −6 | −.10 | −.10 | −.15 | 1 | .20 | +.15 | +.6 |
| `sombrio` (Sombrio) | phrygian 2.5, harmonicMinor 1.8, aeolian 1.3, maiores .15 | −3 | 0 | 0 | −.25 | 0 | .30 | +.10 | +.8 |
| `epico` (Épico) | aeolian 1.5, harmonicMinor 1.3, ionian 1.2 | +2 | +.15 | +.15 | +.10 | 0 | .20 | +.20 | +.2 |
| `relaxado` (Relaxado) | dorian 1.5, ionian 1.3, lydian 1.2 | −10 | −.20 | −.20 | −.10 | 2 | .15 | +.10 | 0 |
| `energetico` (Energético) | mixolydian 1.3, ionian 1.2 | +8 | +.20 | +.20 | +.15 | 0 | .10 | −.10 | −.2 |
| `romantico` (Romântico) | ionian 1.5, lydian 1.2 | −5 | −.10 | −.10 | 0 | 2 | .25 | +.10 | 0 |
| `misterioso` (Misterioso) | dorian 1.5, phrygian 1.5, harmonicMinor 1.3, lydian 1.2 | −2 | −.05 | −.05 | −.10 | 1 | .40 | +.15 | +.4 |
| `agressivo` (Agressivo) | phrygian 2, phrygianDominant 2, aeolian 1.5, maiores .2 | +6 | +.25 | +.20 | +.10 | 0 | .15 | −.15 | +.7 |
| `nostalgico` (Nostálgico) | ionian 1.3, mixolydian 1.2, aeolian 1.2 | −4 | −.05 | 0 | −.15 | 1 | .20 | +.05 | +.1 |
| `sonhador` (Sonhador) | lydian 2, ionian 1.3, dorian 1.2 | −6 | −.10 | −.10 | +.05 | 2 | .20 | +.25 | 0 |

Extras: `agressivo` drive +.2; `nostalgico` tape +.15, lofi +.1; `sonhador` delay +.15, width +.2; `epico` peso ×1.5 para strings/choirPad.

Vibes (contexto/textura): BPM % · ΔE · ΔD · brilho · ΔReverb · ΔDelay · Δlofi · Δwidth · textura · viés de paleta (×1.5 se o instrumento já está na paleta do gênero para aquele papel):

| id (rótulo) | BPM | E | D | brilho | rev | dly | lofi | width | textura | viés |
|---|---|---|---|---|---|---|---|---|---|---|
| `noite` (Noite na cidade) | 0 | 0 | 0 | −.10 | +.10 | +.10 | 0 | +.10 | — | epianoFM, padWarm, sawLead |
| `academia` (Academia) | +6 | +.25 | +.20 | +.10 | −.15 | 0 | 0 | 0 | — | bass808, gtrDist; drive +.2 |
| `estudo` (Estudo/foco) | −8 | −.25 | −.25 | −.15 | 0 | 0 | +.15 | 0 | vinyl | lead −3 dB, densidade do lead −30 % |
| `festa` (Festa) | +4 | +.20 | +.15 | +.15 | 0 | 0 | 0 | 0 | — | vocalChop, supersaw; sidechain +.1 |
| `estrada` (Estrada) | +2 | +.10 | 0 | +.05 | 0 | +.10 | 0 | +.10 | — | gtrClean, sawLead, strings |
| `praia` (Praia/verão) | 0 | +.05 | 0 | +.20 | 0 | +.05 | 0 | +.10 | — | mallet, gtrAcoustic, pluck; maiores ×1.3 |
| `chuva` (Chuva) | −6 | −.15 | −.10 | −.20 | +.15 | +.10 | +.20 | 0 | rain | piano, padAir |
| `espaco` (Espaço) | −4 | −.05 | −.10 | 0 | +.30 | +.20 | 0 | +.30 | — | padAir, bells, pluck(arp); lydian ×1.3 |
| `pordosol` (Pôr do sol) | −3 | 0 | 0 | +.05 | +.10 | +.10 | +.10 | +.10 | — | epianoFM, gtrClean, padWarm |
| `drift` (Drift) | +5 | +.20 | +.10 | 0 | 0 | 0 | +.10 | 0 | — | cowbellPhonk, bass808 (dist +.3) |

Afinidades (peso para "Auto"; não listados = 0.3): pop feliz 3 romantico 2 energetico 2 | festa 2 praia 2 estrada 1 · indieRock nostalgico 3 melancolico 2 feliz 2 | estrada 3 pordosol 2 · rock energetico 3 agressivo 2 epico 2 | estrada 3 academia 2 · punk agressivo 3 energetico 3 | festa 2 academia 2 · metal agressivo 3 sombrio 3 epico 2 | academia 3 noite 1 · boomBap nostalgico 3 relaxado 2 | noite 2 estudo 2 · trap sombrio 3 agressivo 2 melancolico 2 | noite 3 academia 2 · phonk sombrio 3 agressivo 3 misterioso 2 | drift 4 noite 2 academia 2 · lofi relaxado 3 nostalgico 3 sonhador 2 | estudo 4 chuva 3 · house energetico 3 feliz 2 | festa 4 praia 2 noite 2 · techno misterioso 3 sombrio 2 energetico 2 | noite 3 festa 2 espaco 1 · dnb energetico 3 epico 2 | noite 2 estrada 2 academia 2 · synthwave nostalgico 4 sonhador 2 | noite 4 estrada 3 · edm feliz 3 epico 3 energetico 2 | festa 4 · funkCarioca energetico 3 agressivo 2 feliz 2 | festa 4 praia 2.

**`combine(g, m, v)`** (puro): `modeWeights` = peso do gênero × mult. mood × mult. vibe, só para modos do gênero (se tudo zerar, os do gênero) · `bpmRange` = faixa do gênero deslocada por (BPM%mood + BPM%vibe)·meio-da-faixa, limitada a [lo·0,94, hi·1,06] ∩ [60,200]; `house, techno, dnb, funkCarioca` limitam exatamente à faixa do gênero · `energyBias` = ΔE soma, limitado ±.35 · `density`, `brightness` = soma limitada ±.5 · `colorLevel` = cor do mood (só aplicada em pop, indieRock, boomBap, trap, lofi, house, dnb, synthwave, edm) · `chromaticism` = croma do mood · reverb/delay/lofi/width = base do gênero + deltas (lofi 0..0.8; width 0.6..1.5) · swing do gênero (+0.03 de `relaxado/romantico/pordosol/praia` só se p > 0) · paleta com vieses · `production` = união · `texture` = textura da vibe, senão a do gênero (`vinyl` em boomBap/lofi/phonk), nunca em rock/punk/metal · `minorBias` do mood (substitui `progTags` em `Profile`).

**Auto e controles contínuos** (forks no compositor): `genre` `fork('auto:genre').pick(GENRE_IDS)` · `mood` `fork('auto:mood:'+g).weighted(afinidades)` · `vibe` `fork('auto:vibe:'+g+':'+m)` · `meter` `fork('auto:meter:'+g)` · `mode` `fork('auto:mode').weighted(modeWeights)` (modo do usuário aceito se heptatônico) · `tonic` `fork('auto:tonic')` com pesos do 16-bit; gêneros de guitarra ×2 em E, ×1,5 em A/D (metal: E, D, C#) · `bpm` `fork('auto:bpm').int(bpmRange)` · **Energia** `auto` = `clamp(0.55 + energyBias + fork('auto:energy').float(−.05,.05), .15, .95)`; energia de seção = `clamp(base(type) + (E−.55)·.6 + .04·(repetição do tipo) + (.08 no último refrão/drop), .1, 1)` → camada de groove, presença de papéis, velocidades (±.1), drive. **Complexidade** (0..1): densidade rítmica do lead/arp, extensões (+1 nível se ≥ .7), croma +.2·c, frequência de viradas e rulos, ghosts, presença de counter/arp, prob. de 2 acordes/compasso.

## 7. Composição (`composer.js`)

Forks por assunto (`form`, `harmony:<type>`, `hook`, `lead:<type>`, `counter`, `chords`, `arp`, `bass`, `drums`, `drums:humanize`, `fx`, `mix`, `title:<genre>`): mudar Complexidade não muda título, forma nem bateria.

**7.1 Forma.** Candidatos = formas do gênero × grupo opcional {0,1,2}× × escala {1; ½ em V/C se todos ≥ 8 compassos}; score = `|dur−alvo|/alvo` + penalidade fora de `range` (1 + excesso/10) + `(1−w/wMax)·.06` + `fork('form').float(0,.05)`; menor vence. Ids `chorus2`, rótulos "Refrão 2". `loop` = início da 1ª seção após a intro → início do outro (null sem intro/outro), com turnaround (último acorde conduz por quinta/grau ao primeiro, como `connectSections` do 16-bit) e virada no fim.

**7.2 Harmonia.** Arquétipo de `progs[type]` com fallback (pre→verse; post/drop/solo→chorus; build→pre→verse; breakdown→bridge→verse; intro→verse; outro→chorus); peso ×(1+minorBias) se começa menor, ×(1−minorBias) se maior (mín. .1); descarta o que não parseia no modo; sem candidato → `generateProgression` (len 4; cadência `authentic` no refrão, `half` no pré, `none` no resto; `style` de `progStyle`; `sevenths = colorLevel/2`). Ritmo `hr` (1/compasso; ½ em trap/techno/phonk; 2 com prob. ∝ complexidade em pop/punk). Repete até encher a seção; mesmo tipo = mesmo arquétipo; refrão = progressão do verso com p .3; `extendChord(colorLevel)` (não em power chords). Lift final (pop .35, edm .2, rock .15): tônica +1/+2 nas seções seguintes.

**7.3 Lead** (sem voz: synth/guitarra "canta"). Herdar do 16-bit células (durações ×2), motivo, sentença/período, sequência, inversão, fragmentação, clímax, Viterbi contra acordes, correção de paralelas com o baixo.
- `topline`: refrão de 8 compassos = gancho 2 (pergunta) + resposta 2 (cadência em 3ª/fundamental) + gancho repetido/sequenciado + cadência. **O gancho é memorizado e idêntico em todos os refrões**; o último pode variar (ornamentos, oitava acima no fim, p .5). Verso 3–5 st abaixo, notas repetidas e pausas; pré = sequência ascendente até a 5ª; ponte = motivo invertido. `counter` responde nas pausas ≥ 1 tempo (2–4 notas, 3ª/6ª abaixo).
- `loop`: motivo de 1–2 compassos adaptado aos acordes (`nearestChordMidi` nos fortes), repetido, variando a cada 4ª vez; verso pode ficar sem lead.
- `riff`: 1–2 compassos em pentatônica/blues (rock, punk) ou frígio/eólio (metal, phonk, funk), ≥ 60 % das notas nos passos do bumbo, transposto pela fundamental; metal com pedal grave e `pm`. Solo `S`: frases pentatônicas, `bend` +1/+2, corridas de 16ths, clímax agudo.
- `drop`: stabs/plucks em grade de 16ths sincopada (`x..x..x...x..x..`) com o topo dos acordes; techno: 1–2 notas + automação de filtro.
- Limites: acorde em tempo forte ≥ 70 %, `stepRatio` ≥ .5 (topline), salto ≤ 12, 0 trítonos, recuperação ≥ 70 %.

**7.4 Comping (`comp`, grades de 16ths, `voiceChordStyle`)**: `pianoPop` (MD `x..x..x...x..x..` verso / colcheias refrão, `open` [52,79]; ME fundamental nos tempos 1/3) · `strum` (`guitar`, `x...x.x...x.x.x.`; descida grave→agudo 1 tick/corda, subida 4 cordas agudas; vel .8/.55) · `power8` · `powerPM` (`pm`, 1 passo, acento aberto na troca) · `chug` (power grave seguindo a faixa K com `pm`, aberto na caixa, galope `x.xx`) · `tremolo` (16ths) · `rhodes` (`rootless` [52,76], +3 ticks, `x.....x...x.....`) · `stabOff` (`stab` [60,79] em `..x...x...x...x.`) · `padHold` (`open` [48,84] segurado) · `futureChop` (supersaw `open` com gate `x.xx.x.xx.x.x.xx` ou tercinas, `bend` −1 no fim da frase) · `phonkLoop` (`close` [43,67]) · `stab` (`x.......x..x....`). `pad` = `padHold`; `arp` = up/down/updown/pluckSeq em 16ths [60,84].

**7.5 Baixo (`bassStyle`)**: `popSync` (`x..x..x.x.......` + oitava no passo 15, aproximação p .4) · `root8` (colcheias, `pm` no verso) · `gallop` (segue K) · `boomBap` (nos passos do bumbo: 1/5/8) · `808trap` (nos bumbos, longo, `glide` à oitava no fim de 2 compassos p .5, `bend −12` no fim de seção) · `808phonk` (idem + parte do ritmo do cowbell) · `walking` (semínimas; acorde em 1/3) · `houseOff` (`..x...x...x...x.`) · `acid` (sequência de 1 compasso, 8–12 16ths: 1/8ª/♭7/5, `accent` p .3, `glide` p .25, muta a cada 4) · `rumble` (`.xxx.xxx.xxx.xxx`) · `reese` (segurado por acorde) · `pulse8` (`x.X.x.X.` 1/8ª) · `edmSub` (segurado no drop) · `funk808` (longo em cada bumbo). Ranges: baixo [28,55], 808 [24,48], acid [36,60].

**7.6 Bateria.** Groove pela energia; variação no 4º compasso; virada no último (1 tempo/2 tempos/1 compasso por energia e complexidade): `snare16`, `snare8`, `toms`, `toms16`, `roll`, `scratch`, `trapRoll`, `amenChop`, `tambor`, `minimal`, `none`. Crash após virada para seção de energia ≥. Humanize ±`humanize` ticks e vel ±.05 em gêneros acústicos e boomBap/lofi; eletrônicos exatos. Ghosts com complexidade > .5; bumbo duplo no metal com E ≥ .85.

**7.7 Transições** (`transitionIn` + notas/automação): `riser` (fx, 2–8 compassos antes do refrão/drop) · `build` (caixa 1/4→1/32 com vel subindo; `bus:music.hpf` 20→600 Hz, volta no drop) · `reverseCrash` (termina na fronteira) · `impact` + crash no drop/refrão · drop gap (só fx no último tempo antes do drop: trap, edm, phonk) · `downlifter` no breakdown · intro house/techno `bus:music.lpf` 400→18000 · `noiseSweep` (dnb, techno) · rock/punk/metal: só virada + crash, sem faixa fx.

**7.8 Final**: `fade` (pop, house, techno, dnb, synthwave, lofi, edm: `master.volumeDb` 0→−40 nos últimos 4–8 compassos, papéis saindo) · `bigEnding` (indieRock, rock, punk, metal: acorde segurado no último compasso com crash e rulo) · `cut` (boomBap, trap, phonk, funk: golpe único de bumbo+808 e silêncio). Último acorde = tônica.

**7.9 Stats (`analyze`)**: `strongBeatChordToneRatio`, `stepRatio`, `maxLeap`, `tritoneLeaps`, `leapRecoveryRatio`, `outOfKeyUnjustified` (lead), `hookRepeatRatio` (notas do lead dos refrões 2…n−1 iguais — tick relativo e midi — às do 1º), por faixa `noteCount/ranges/polyphonyMax`, `outOfRange` (vs `INSTRUMENT_RANGES`), `monoOverlaps`, `drumHitsPerBar`, `sections` (`'intro:4 verse:8 …'`), `durationSec`, `loop {barAligned, endChord, startChord}`, `finalChordIsTonic`, `leadMode`, `meter`.

## 8. Instrumentos e kits (C)

`INSTRUMENT_KEYS`/`INSTRUMENT_RANGES` de A e `PROGRAMS` de D copiam esta tabela. Modo: P poly (máx. vozes), M mono, L legato.

| key | rótulo | fam. | receita | gêneros | range | modo | GM |
|---|---|---|---|---|---|---|---|
| supersaw | Supersaw | synth | 7 serras wavetable, `detune` curva JP-8000, fases de `seed`, pan alternado, HPF na fundamental, SVF LP + env | edm, synthwave, pop | 48–96 | P6 | 81 |
| sawLead | Lead Serra | synth | 2 serras ±7 c + sub −12, SVF LP env, glide, vibrato atrasado | pop, synthwave, trap | 55–96 | M | 81 |
| squareLead | Lead Quadrado | synth | pulso com PWM lento, LP | pop, funk, trap | 55–96 | M | 80 |
| pluck | Pluck | synth | serra+quadrado, LP com env de 150 ms | edm, house, dnb | 48–96 | P8 | 84 |
| padWarm | Pad Quente | synth | 3 serras detune, LP 1,2 kHz·brilho, A 0,4 s R 1 s | vários | 36–88 | P6 | 89 |
| padAir | Pad Etéreo | synth | triângulo+seno + ar (ruído BP), A 0,8 s | lofi, trap | 48–96 | P6 | 88 |
| choirPad | Coral | vox | serra → 3 formantes BP ("a/o"), A lento | phonk, metal | 43–84 | P6 | 52 |
| strings | Cordas | synth | 3 serras ensemble, A 0,25 s, vibrato | metal, synthwave | 36–96 | P8 | 48 |
| brass | Metais | synth | 2 serras + pulso, env de filtro "bwaa", scoop −1 st | synthwave, funk | 48–84 | P6 | 61 |
| epianoFM | Piano Elétrico | keys | FM 2-op 1:1 (índice decai, vel→índice) + tine 14:1 no ataque | lofi, boomBap | 36–96 | P8 | 4 |
| piano | Piano | keys | modal: 12 parciais inarmônicos (B≈4e-4), decaimento em 2 estágios por parcial, martelo (ruído 5 ms), vel→brilho | pop, lofi, house | 21–108 | P10 | 0 |
| organ | Órgão | keys | 9 drawbars aditivos + key click; insert Leslie (AM + delay modulado 0,8/6,7 Hz) | house, rock | 36–96 | P8 | 16 |
| bells | Sinos | keys | FM razão 3,5, decay 1,5 s | trap, pop | 60–108 | P8 | 14 |
| mallet | Marimba | keys | 3 modos (1; 3,9; 10,7) + ataque de ruído | pop | 48–96 | P8 | 12 |
| gtrClean | Guitarra Limpa | guitar | Karplus–Strong (ruído filtrado pela posição da palheta, allpass de afinação) + insert amp limpo + cab | indie, lofi | 40–88 | P6 | 27 |
| gtrCrunch | Guitarra Crunch | guitar | KS + insert drive médio (waveshaper 2× oversampling) + cab | indie, rock | 40–88 | P6 | 29 |
| gtrDist | Guitarra Distorcida | guitar | KS + insert alto ganho 2 estágios (2×) + tone stack + cab; params gain, tone, scoop, tight | rock, punk, metal | 35–88 | P6 | 30 |
| gtrAcoustic | Violão | guitar | KS aço + corpo (BP 110/220 Hz) | pop | 40–88 | P6 | 25 |
| bassFinger | Baixo (dedo) | bass | KS escuro, ataque macio | pop, lofi | 28–60 | M | 33 |
| bassPick | Baixo (palheta) | bass | KS brilhante + clique + drive leve | rock, metal | 28–60 | M | 34 |
| bass808 | 808 | bass | seno + env de pitch (+12 st→0 em 40 ms), `decay`, `drive` (softClip), `dist` (clip + LP), glide | trap, phonk, funk | 24–55 | L | 38 |
| sub | Sub | bass | seno + 2º harmônico leve | dnb, techno, edm | 24–55 | L | 38 |
| reese | Reese | bass | 2 serras ±12 c + sub, LP 4 polos (`cutoff`) | dnb | 24–55 | L | 39 |
| acid | Acid 303 | bass | serra/quadrado → ladder 4 polos ressonante, env de filtro, `accent`, glide 60 ms | techno | 36–60 | L | 87 |
| synthBass | Baixo Synth | bass | serra+quadrado, LP env curta | pop, house, synthwave | 28–60 | M | 38 |
| fmBass | Baixo FM | bass | FM 2-op, índice com env rápida | house, synthwave | 28–60 | M | 39 |
| cowbellPhonk | Cowbell Phonk | synth | 2 quadrados f e 1,48·f → BP 2f Q3 → decay 0,15–0,6 s → drive | phonk, funk | 60–96 | P4 | 113 |
| vocalChop | Vocal Chop | vox | serra com jitter (seed) → 3 formantes BP por `vowel` (a 800/1150/2900, e 400/1700/2600, i 300/2200/3000, o 450/800/2830, u 325/700/2530), `formant`, `pitch` | pop, edm, phonk, funk | 48–84 | M | 54 |
| riser | Riser | fx | ruído BP 300→8000 Hz + serra subindo `bend`, volume crescente até o gate | eletrônicos, pop | — | P2 | 98 |
| downlifter | Downlifter | fx | ruído BP descendo + pitch caindo | idem | — | P2 | 98 |
| impact | Impacto | fx | seno 60→35 Hz + ruído + cauda 2,5 s | idem | — | P2 | 118 |
| noiseSweep | Varredura | fx | ruído branco BP (sobe se `bend` ≥ 0) | dnb, techno | — | P2 | 98 |
| reverseCrash | Prato Reverso | fx | ruído metálico, env exponencial invertida que termina no gate | idem | — | P2 | 119 |
| vinyl | Vinil | fx | chiado LP −45 dB + estalos esparsos (Poisson via `makeNoise`) | lofi, boomBap, phonk | — | P1 | 96 |
| rain | Chuva | fx | ruído rosa LP 3 kHz + gotas (pings BP aleatórios) | vibe chuva | — | P1 | 96 |

Kits (`kind:'drums'`, `KIT_KEYS`): `kit808` (kick seno longo 0,6–1,2 s, caixa 2 tons + ruído, palma 4 rajadas, hats 6 quadrados metálicos, cowbell 540/800, congas seno) · `kit909` (kick com clique e drive 0,3 s, caixa tom + ruído, hats ruído + metal) · `kitTrap` (kick curto punchy, palma em camadas, hats curtos brilhantes) · `kitAcoustic` (kick 60 Hz + batedor, caixa com esteira, 3 toms afinados, hats/ride/crash, ambiência curta embutida) · `kitMetal` (kick seco com clique 4 kHz, caixa estalada, china) · `kitLofi` (acústico/808 saturado + LP 7 kHz) · `kitBreak` (acústico brilhante comprimido, estilo amen) · `kitFunk` (kick 808 boom, palma seca, congas/tons 808, aro, pandeirola) · `kitSynthwave` (Linn: caixa com reverb gated = ruído de 250 ms cortado, toms eletrônicos). Todo kit responde a 29 (scratch: ruído BP com varredura), 31 (baquetas), 35–57, 62–64, 70, 82; demais números → vizinho mais próximo (tabela como `GM_MAP` do 16-bit). `choke`: [[42,44],[46]]. Programa GS no MIDI: kitAcoustic/kitBreak/kitFunk 0, kitMetal 16, kit909/kitSynthwave 24, kit808/kitTrap/kitLofi 25.

## 9. Áudio (B)

**9.1 Cadeia por bloco de 128 amostras**: vozes → buffer da faixa (Float64 estéreo) → insert (C) → strip: EQ (hpf, low, mid, high, lpf; biquads só se ativos) → drive → comp → duck → volume (+automação, suavizado 5 ms) → pan (balanço: `gL = pan>0 ? cos(pan·π/2) : 1`, `gR` simétrico; centro = unidade) → width (M/S) → bus + sends pós-fader. Buses: EQ → comp → drive → duck → volume → soma do master. Retornos: reverb e delay → `returnDb` → duck opcional → master. Master: EQ → glue → tape (soft assimétrico + pré/de-ênfase) → lofi (LP 12→6 kHz·amount, wow/flutter = delay modulado ±1,5 ms·amount a 0,5 e 6 Hz, bitcrush 10 bits se amount ≥ .5, chiado −60 dB·amount) → width → `master.volumeDb` → buffer pré-limitador (o próprio `left/right` do resultado) + medição. **Passo 2** (também fatiado): `makeupDb = clamp(targetRmsDb − rmsDb, −6, +9)`, ganho + limitador (lookahead 1,5 ms lendo à frente no buffer — sem atraso de saída —, release 60 ms, clamp duro no teto −1 dBFS). Loudness: RMS de `(L+R)/2` com HPF 60 Hz em blocos de 400 ms, ignorando blocos < −45 dBFS.

**9.2 Gain staging** (`ROLE_MIX`, o compositor ajusta ±3 dB por gênero/energia): volumeDb drums 0, perc −8, bass −3 (808 −2), chords −7, pad −12, arp −11, lead −5, counter −9, vox −8, fx −10, texture −18; pan chords ±.25 (chords2 oposto), arp +.35, counter −.3, perc +.2; HPF 120–200 Hz em tudo menos baixo/bateria; LP do baixo 5 kHz (808: 3 kHz); sends pad .35, lead .25, chords .2, arp .3, vox .3, drums .08, bass 0. Pico esperado antes do glue ≈ −6 dBFS.

**9.3 FX**: EQ RBJ (coeficientes recalculados por bloco só se automatizados) · compressor: detector de pico estéreo ligado, attack/release one-pole, computador de ganho a cada 16 amostras em dB (`M.log2/exp2`), joelho suave, interpolação linear · saturador: `soft` = softClip normalizado, `tape` = assimétrico + shelves, `hard` = clamp, `bit` = 2^(16−12·drive) níveis + sample-hold 1+7·drive, mix · ducker: gatilhos = amostras das notas `notes` da faixa `source` (calculados do Song, mesmo se a fonte estiver muda ou fora de `only`); ganho `1 − depth·s`, rampa de ataque (2 ms), hold (10 ms), release em `releaseBeats·beatSec` com curva (1−x)²; gatilho novo parte do ganho atual · reverb FDN-8: pré-delay, HPF/damping na entrada, 2 allpass difusores por canal (142/107 e 379/277 amostras ×sr/44100, g .7), linhas de [29,7 37,1 41,1 43,7 53,9 59,3 67,1 73,3] ms × size (inteiros ímpares), matriz Hadamard (WHT rápida ×1/√8), LP one-pole por linha, ganho `10^(−3·len/(decay·sr))` via `M.exp2`, linhas 0 e 5 moduladas ±6 amostras (0,31/0,47 Hz, interp. linear), L = linhas pares, R = ímpares; `room` +6 reflexões iniciais, `plate` damping 7 kHz, `hall` size 1,3 e pré-delay 25 ms · delay: tempo `beats·beatSec` em amostras (máx. 2 s), feedback com LP/HP no laço, ping-pong.

**9.4 loopSeam**: idêntico ao 16-bit (renders X/Y da janela, `SEAM_PRE` 6 s, `SEAM_T` 6 s, hold 20 s, fade 0,2 s, seam = Y − X) passando pela cadeia inteira com o mesmo `makeupDb` e limitador novo; gatilhos de ducking entram nas janelas como notas (deslocados). É exato para cadeia linear e aproximado com compressores (erro de wrap < −40 dB). WAV = render linear.

**9.5 Stems** (`only`): vozes das outras faixas puladas; buses e retornos processados; master com EQ/tape/lofi/width, **sem** glue e limitador; ganho = `opts.makeupDb` (a UI passa o do mix atual); clamp ±1.

**9.6 Performance**: tabelas mip-map e `SIN`; zero alocação nos laços; scratch Float64Array(128) por faixa pré-alocado; pular strip de faixa sem vozes e com insert/cauda em silêncio > `tailSec`; pular retorno com energia < 1e-7 por ≥ 1 s; teto de 64 vozes; chunk de 16384 amostras; `render()` executa passos até ~12 ms e cede via `MessageChannel` (fallback `setTimeout 0`; nunca `setTimeout` por passo, o clamp de 4 ms custaria segundos). Orçamento (3 min densos, Chromium): vozes ≤ 4 s, strips/buses ≤ 1 s, reverb+delay ≤ 0,6 s, master+limitador ≤ 0,5 s, seam ≤ 0,8 s.

## 10. Interface (D) — direção de arte

Ferramenta musical moderna: superfícies planas, respiro, um destaque, tipografia do sistema, nada de pixel art. `<title>Compositor HD — Gêneros, Moods e Vibes</title>`, `lang="pt-BR"`, `color-scheme: light dark`, favicon SVG inline, `← Menu` para `../index.html#apps`.

**Tokens** (`:root`; escuro em `prefers-color-scheme: dark` e `[data-theme=dark]`; `[data-theme=light]` força claro; Auto/Claro/Escuro em `localStorage['hd.theme']`). Claro: `--bg #f7f7f8 --surface #fff --surface-2 #f1f2f4 --border #e4e5e9 --text #0e0f13 --text-2 #5b5f6b --text-3 #8a8f9c --accent #6d4aff --accent-soft #ece8ff --on-accent #fff --danger #e5484d --ok #12a594`. Escuro: `--bg #0e0f13 --surface #16181d --surface-2 #1d2027 --border #2a2e37 --text #e8e9ed --text-2 #a1a6b3 --text-3 #6b7180 --accent #8b74ff --accent-soft #241d45 --danger #ff6369 --ok #3dd6b5`. Seções: intro/outro #94a3b8, verse #60a5fa, pre #a78bfa, chorus #f472b6, post #e879f9, build #f59e0b, drop #f43f5e, breakdown #22d3ee, bridge #34d399, solo #facc15. Papéis: drums #f59e0b, perc #fb923c, bass #22d3ee, chords #a78bfa, pad #818cf8, arp #34d399, lead #f472b6, counter #e879f9, vox #fde047, fx/texture #94a3b8. Fonte `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif` (mono `ui-monospace, Menlo, Consolas, monospace`), 12/13/14/16/20/28 px, pesos 400/500/600, `tabular-nums` em tempos. Espaço 4/8/12/16/24/32/48; raios 6 controles, 12 cards, 999 chips; sombra clara `0 1px 2px rgb(0 0 0/.06), 0 4px 16px rgb(0 0 0/.06)`, escuro só borda; transições 150 ms (nenhuma com `prefers-reduced-motion`). Ícones SVG inline 20 px, traço 1,75 (play, pause, stop, loop, dado, compartilhar, download, volume, chevron, sol/lua, fechar, faísca).

**Componentes**: chips de gênero (agrupados por `GROUPS`)/mood/vibe (`role="radiogroup"`, setas, "Auto" primeiro) · segmentado Duração · sliders Energia/Complexidade com valor ("Energia 70 %"; Auto = trilho tracejado) · botão primário "Gerar música" · **barra do player** fixa: play/pause, stop, `1:02 / 3:12`, forma de onda (picos min/max por pixel calculados uma vez, canvas com DPR, marcadores de seção, região do loop, clique/arraste = seek), loop, volume · **card da música**: título, pílulas (gênero · mood · vibe · tom · BPM · duração), impressão digital, Compartilhar, Exportar ▾ (WAV, MIDI, JSON, Stems por faixa, Stems agrupados, Copiar link) · abas **Arranjo** (régua de seções com largura ∝ duração e altura ∝ energia; uma lane por faixa na cor do papel com células por compasso e nível de `result.meters`; cursor; clique = seek) | **Mixer** (strip: nome, instrumento, medidor, fader −24…+6 dB, pan, M, S) | **Acordes** (acorde atual grande, símbolo + numeral, grade por seção) · toasts acima do player (3 s, `aria-live`).

```
Desktop >= 1024 px                                      Celular < 720 px
+--------------+---------------------------------+     | <- Menu  Compositor HD |
| <- Menu  Compositor HD               [Tema][?]  |     | [card da musica]       |
| CRIAR        | Titulo   [Compartilhar][Exportar]|     | Criar v (chips rolam)  |
| Genero/Mood/ | trap . sombrio . noite . F#m 142 |     | [ Gerar musica ]       |
| Vibe (chips) | [Arranjo][Mixer][Acordes]        |     | [Arranjo|Mixer|Acordes]|
| Semente [dado]| |intro|refrao|verso|...        |     | lanes                  |
| > Avancado   | Bateria M S ####..               |     +------------------------+
| [Gerar]      | Baixo   M S ..####               |     | > 1:02 ~onda~  [loop]  |
| > [] 1:02/3:12  ~~~~ forma de onda ~~~~  loop  vol |
```
Painel 320 px; 720–1023 px: painel vira card no topo; celular: coluna única, alvos ≥ 44 px, `safe-area-inset-bottom`, sem rolagem horizontal.

**Interações**: ao abrir aplica o hash (ou semente sorteada `neon-garoa-42`, `Math.random` só aqui) e compõe+renderiza sem autoplay; Gerar compõe, renderiza e toca (o gesto destrava o áudio, iOS incluso). Mute/solo/volume/pan → `mutes`/`trackOverrides` e re-render com debounce de 400 ms; o áudio antigo segue tocando e troca com crossfade de 30 ms na mesma posição. Reprodução com um único `AudioBuffer` do render linear (depois a UI solta `result.left/right`; WAV/stems leem `getChannelData`). Loop: fontes agendadas (timer 200 ms): `[0, loopEnd)`, e a cada volta um buffer pequeno `original[ls..ls+T] + loopSeam` seguido do principal de `ls+T` a `loopEnd`; posição como no 16-bit (latência, âncoras). Atalhos: `Espaço` tocar/pausar · `Enter` gerar · `D` semente nova · `L` loop · `S` parar · `←/→` ±5 s · `Home` · `1–9` mudo · `Shift+1–9` solo · `E` exportar · `T` tema · `?` ajuda · `Esc` (ignorados em campo de texto, exceto Enter na semente). Estados: módulo faltando (erro claro), vazio ("Escolha um gênero e gere sua primeira música"), compondo, renderizando ("Sintetizando… 42 %" na barra + skeleton nas lanes; gerar de novo cancela), pronto, erro (banner amigável + detalhe no console). Acessibilidade: contraste AA, anel de foco 2 px `--accent`, `aria-pressed` em M/S/loop, `aria-valuetext` nos sliders, forma de onda `role="slider"` (setas ±5 s), rótulos em botões de ícone. Compartilhar: `Share.toHash` via `history.replaceState`; botão copia o link (Clipboard API + fallback) → "Link copiado".

## 11. Testes e checklist de aceitação

Cada área inclui um **lint** dos próprios arquivos: nada de `Math.random|Date|performance.now|gaussian|Math.(sin|cos|tan|exp|log|pow|tanh)` fora das exceções de §1.
- **A**: theory (fork + `realizeProgression`, `extendChord`, `powerChord`, cada estilo de `voiceChordStyle` — ordenado, no range, `guitar` tocável —, `bassApproach`); genres (≥ 12 gêneros completos; grades válidas; paleta ∈ `INSTRUMENT_KEYS`, kits ∈ `KIT_KEYS`; arquétipos parseiam em ≥ 1 modo do gênero; `combine` para todo g×m×v); composer (JSON idêntico; Complexidade não muda título/forma/bateria; gêneros × durações dentro de `range`; validador do esquema §4; métricas §7.3; `hookRepeatRatio` ≥ .8; caráter: house 4×4 no drop, trap com rulos e glide, metal bumbo duplo em E alta, punk ≥ 160 BPM, lofi com swing e textura, funk com congas, dnb 170–176; turnaround; < 500 ms).
- **B**: fx (EQ por senoide, curva do compressor ±1 dB, ducker nos gatilhos, RT60 ±25 %, eco na amostra exata, limitador nunca acima do teto e transparente abaixo); engine (API; sync = async = chunks diferentes; stub com início/gate exatos; regras poly/mono/legato/bateria; mutes lineares; `only`; automação; makeup ±1 dB; sem NaN; loopSeam exato em cadeia linear; 3 min densos < 15 s no Node); export (WAV; ZIP relido com CRC/tamanhos/nomes UTF-8; vetor crc32; soma dos stems ≈ mix pré-limitador); integration (todo gênero compõe e renderiza 20 s sem avisos; toda chave de paleta registrada).
- **C**: dsp (`M` vs `Math` ≤ 2e-9); instruments (todo o catálogo registrado; sem NaN, começa em 0, silencia após gate+`tailSec`; afinação ±10 cents; calibração −18 ± 4 dBFS; vel monotônica; glide chega ao alvo; determinismo; `kill` em 3 ms; insert estável; custo ≤ 2× orçamento); drums (todo kit responde às notas mapeadas, pico .05–.7; centróide kick < caixa < hat; choke).
- **D**: midi (cabeçalho, divisão 96, trilhas, canal 10, pares on/off, programas, CCs, marcadores, bytes determinísticos); share (ida e volta, normalização, ♯/♭, inválidos → auto).

**Checklist manual**:
1. Abre por `file://` e pelo menu (Apps) sem erros no console; tema segue o sistema; seletor de tema funciona.
2. Gerar em Auto: compõe < 1 s, progresso visível, toca em ≤ ~8 s.
3. Mesma semente + parâmetros ⇒ mesma impressão digital; WAVs do Chrome e do Firefox com o mesmo `sha256sum`.
4. Os 15 gêneros soam reconhecíveis: trap (rulos + 808 glide), phonk (cowbell + 808 sujo), house (4×4 + sidechain), funk (tamborzão + chops), metal (chugs + bumbo duplo), lo-fi (vinil + swing), dnb (break + reese), synthwave (caixa gated + arpejo), rock/punk (guitarras dobradas), pop/edm (hook que volta, build + drop).
5. Mesma semente, "Feliz" vs "Sombrio" muda o clima; vibe "Chuva" adiciona chuva.
6. Energia/Complexidade mudam densidade sem mudar título e forma.
7. Arranjo e Acordes sincronizados; clique pula.
8. Mixer: mute/solo/volume re-renderizam sem parar a música.
9. Loop: a volta é contínua, sem clique.
10. WAV, MIDI (DAW: faixas nomeadas, bateria no canal 10), JSON e os dois ZIPs de stems abrem; stems alinhados.
11. Link compartilhado abre a mesma música em outra aba.
12. Celular: coluna única, player fixo, chips roláveis, sem rolagem horizontal; toca no iOS.
13. Atalhos e navegação só por teclado com foco visível.
