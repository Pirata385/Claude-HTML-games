# Compositor HD — Gêneros, Moods e Vibes

Gerador **determinístico** de música popular. A partir de uma **semente** e de um **gênero**, um **mood** e uma
**vibe** (cada um pode ficar em "Auto"), ele compõe uma faixa completa — forma, harmonia, hook instrumental,
baixo, bateria e transições — e a sintetiza no próprio navegador a 44,1 kHz, sem samples e sem rede.
**Mesma semente e mesmos parâmetros → a mesma música, nota por nota e amostra por amostra, em qualquer navegador.**

Abra `index.html` direto no navegador (funciona via `file://`) ou pelo menu principal, na aba **Apps**.

## O que ele faz

- **15 gêneros** em quatro grupos: Pop & Rock (Pop, Indie rock, Rock, Punk, Metal), Hip-hop (boom bap, Trap,
  Phonk, Lo-fi), Eletrônica (House, Techno, Drum & bass, Synthwave, EDM / Future bass) e Brasil (Funk carioca),
  cada um com andamentos, grooves, progressões, paleta de instrumentos, mix e "assinatura" próprios.
- **11 moods** (Feliz, Melancólico, Sombrio, Épico, Relaxado, Energético, Romântico, Misterioso, Agressivo,
  Nostálgico, Sonhador) e **10 vibes** (Noite na cidade, Academia, Estudo/foco, Festa, Estrada, Praia/verão,
  Chuva, Espaço, Pôr do sol, Drift) que mudam modo, andamento, energia, densidade, brilho, reverb e textura.
- **Composição** (`js/theory.js`, `js/genres.js`, `js/composer.js`): forma com intro, versos, pré-refrão,
  refrão, drop, ponte, solo e final; harmonia funcional com extensões; hook memorizado que volta igual em todo
  refrão; baixo idiomático (808 com glide, acid, reese, walking…); bateria com variações e viradas; risers,
  builds, drops e finais por gênero.
- **Motor de áudio** (`js/dsp.js`, `js/instruments.js`, `js/inst-*.js`, `js/drums.js`, `js/fx.js`,
  `js/engine.js`): supersaws, 808, reese, acid 303, pianos e teclados FM, guitarras Karplus–Strong com amp,
  kits 808/909/acústicos, sidechain, reverb FDN, delay e master com limitador — tudo matemática determinística.
- **Interface** (`index.html`, `style.css`, `js/app.js`):
  - chips de gênero, mood e vibe com "Auto → Trap" mostrando o que a semente escolheria, semente com dado,
    duração (Curta/Média/Longa) e, em "Avançado", energia, complexidade, andamento, tom e modo;
  - abre já com uma música composta (sem tocar sozinha); "Gerar música" compõe, sintetiza e toca;
  - player fixo com forma de onda clicável (seções e região do loop), loop sem emenda, volume;
  - **Arranjo** (régua de seções com altura pela energia e uma faixa por instrumento com o nível de cada
    compasso), **Mixer** (fader, pan, mudo e solo por faixa — re-sintetiza sem parar a música) e **Acordes**
    (acorde atual em cifra e numeral romano, grade por seção, clique para pular);
  - tema automático, claro ou escuro; funciona no celular (coluna única, chips roláveis, alvos de 44 px).
- **Exportação**: WAV do mix (PCM 16-bit), MIDI (`js/midi.js`: uma faixa por instrumento, bateria no canal
  10, marcadores de seção e de loop), JSON (a partitura Song v2 completa), **stems** por faixa ou agrupados
  (Bateria, Baixo, Harmonia, Melodia, FX) em ZIP (`js/export.js`) e **link compartilhável** (`js/share.js`)
  que reabre exatamente a mesma música.
- **Impressão digital**: um código de 16 dígitos calculado da partitura — igual em qualquer navegador para a
  mesma semente e as mesmas opções.

## Link compartilhável

```
index.html#seed=neon-garoa-42&genre=trap&mood=auto&vibe=noite&key=auto&mode=auto&bpm=auto&length=medium&energy=auto&complexity=0.50
```

`key` aceita `auto`, nomes com ♯/♭ ou #/b (`F#`, `Gb`, `F♯`) e números 0–11; valores inválidos viram "Auto".

## Atalhos

`Espaço` tocar/pausar · `Enter` gerar · `D` semente nova · `L` loop · `S` parar · `←/→` voltar/avançar 5 s ·
`Home` início · `1–9` mudo da faixa · `Shift+1–9` solo da faixa · `E` exportar · `T` tema · `?` ajuda ·
`Esc` fechar menus. Os atalhos ficam desligados enquanto você digita (exceto `Enter` na semente).

## Arquivos

```
index.html, style.css   página do app
js/rng.js               gerador pseudoaleatório com semente (cyrb128 + sfc32, fluxos independentes por fork)
js/theory.js            teoria musical (modos, acordes, progressões, voicings)
js/genres.js            gêneros, moods, vibes, seções e combinações
js/composer.js          parâmetros → Song v2 (forma, harmonia, melodia, arranjo, mix)
js/dsp.js               matemática determinística, tabelas, osciladores e filtros
js/instruments.js       registro de instrumentos; inst-synth.js, inst-guitar.js e drums.js os definem
js/fx.js, js/engine.js  efeitos, vozes, mixer, master e render (com a emenda do loop)
js/export.js            WAV, ZIP e stems
js/midi.js              Song → arquivo MIDI
js/share.js             parâmetros ↔ link (#seed=…)
js/app.js               interface, reprodução e visualização
tests/                  testes automatizados (node:test)
DESIGN.md               especificação completa
```

## Testes

```
cd compositor-hd && node --test tests/*.test.js
```

A especificação está em [`DESIGN.md`](DESIGN.md).
