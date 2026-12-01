# Compositor 16-bit — Música Procedural

Gerador **determinístico** de músicas 16-bit (estilo SNES / Mega Drive). A partir de uma semente, ele compõe uma
faixa de jogo completa usando teoria musical de verdade e a toca num sintetizador próprio. **Mesma semente e
mesmos parâmetros → a mesma música, nota por nota e amostra por amostra.**

Abra `index.html` direto no navegador (funciona via `file://`) ou pelo menu principal, na aba **Apps**.

## O que ele faz

- **Composição com teoria musical** (`js/theory.js`, `js/composer.js`): modos gregos e escalas menores,
  harmonia funcional (cadeia de Markov tônica → pré-dominante → dominante), dominantes secundárias, empréstimo
  modal, napolitano, cadências autênticas/plagais/meias/deceptivas/modais, condução de vozes sem quintas e
  oitavas paralelas, modulação por acorde pivô e subida de um tom no final, forma com introdução, temas A/B,
  ponte e final, melodias em sentença ou período construídas a partir de motivos (sequência, inversão,
  fragmentação, clímax), contracanto inspirado no contraponto, baixo idiomático por estilo e bateria com viradas.
- **Oito estilos:** Mundo Aberto, Vilarejo, Masmorra, Batalha, Chefão, Fundo do Mar, Lojinha e Créditos Finais.
  Tonalidade, modo, andamento, duração e complexidade podem ficar em "Auto" (escolhidos pela semente) ou ser fixados.
- **Sintetizador 16-bit** (`js/synth.js`): 32 kHz como o DSP do SNES, tabelas de onda com interpolação
  gaussiana, FM de 2 operadores no estilo Mega Drive, Karplus–Strong, três kits de bateria com ruído LFSR,
  eco com filtro FIR de 8 coeficientes, limitador suave e saída quantizada em 16 bits.
- **Interface** (`index.html`, `style.css`, `js/app.js`): piano roll sincronizado, acorde atual em numeral
  romano, linha do tempo da forma, mudo/solo por canal, loop sem emenda, link compartilhável com todos os
  parâmetros, impressão digital da música e exportação em WAV, MIDI (`js/midi.js`) e JSON.

## Atalhos

`Espaço` tocar/pausar · `Enter` gerar · `D` semente aleatória · `L` loop · `S` parar · `←/→` voltar/avançar 5 s ·
`1–8` mudo do canal · `Shift+1–8` solo do canal.

## Arquivos

```
index.html, style.css   página do app
js/rng.js               gerador pseudoaleatório com semente (cyrb128 + sfc32, fluxos independentes por fork)
js/theory.js            motor de teoria musical
js/composer.js          semente → objeto Song (forma, harmonia, melodia, arranjo)
js/synth.js             Song → áudio PCM 16-bit, WAV
js/midi.js              Song → arquivo MIDI
js/app.js               interface, reprodução e visualização
tests/                  testes automatizados (node:test)
DESIGN.md               documento de design
```

## Testes

```
cd compositor16 && node --test tests/*.test.js
```
