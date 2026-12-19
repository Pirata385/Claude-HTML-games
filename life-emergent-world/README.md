# LIFE — Mundo Emergente

Um jogo de simulação científica em 3D. Você não cria seres vivos nem escolhe resultados. Você define as
condições de um planeta e observa o que a física produz.

As condições que você define:

- a estrela;
- a órbita;
- o tamanho e a gravidade;
- os gases da atmosfera;
- a quantidade de água;
- a atividade geológica.

O que a física produz a partir delas:

- clima e estações;
- oceanos e gelo;
- chuva e vento;
- vulcões e o ciclo lento do carbono.

O jogo está sendo feito por partes. Esta é a **Parte 1: o ambiente planetário**. As próximas partes trarão:

- química pré-biótica;
- compartimentos e metabolismo;
- se as condições permitirem, vida, evolução e ecossistemas;
- depois, sistemas estelares e o nascimento de universos.

## Como abrir

Abra `index.html` no navegador.

- **Por `http://`** (qualquer servidor estático): a simulação roda num Web Worker, sem travar a imagem.
- **Por `file://`**: o navegador pode bloquear o worker. O jogo então roda a mesma simulação na página, com um orçamento de tempo por quadro, e continua funcionando.

**Requisitos:** navegador com WebGL2 (Chrome, Edge, Firefox ou Safari atualizados). Nada para instalar, sem dependências.

## Como jogar

1. **Novo mundo.** Escolha um mundo pronto ou ajuste os parâmetros.
   - Mundos prontos: Terra primordial, mundo oceânico, gelado, estufa, árido, e a Terra atual como referência.
   - O painel "Consequências" mostra o que decorre das escolhas: ano, luz recebida, temperatura sem efeito estufa, pressão, massa e densidade.
   - Valores impossíveis são ajustados ao limite plausível, com aviso. Por exemplo, uma estrela não pode ser 10× mais brilhante do que a massa dela permite.
2. **Resolução.**
   - Leve: 2 562 regiões.
   - Padrão: 10 242 regiões.
   - Alta: 40 962 regiões.
3. **Tempo.** Na barra de cima, de 1 hora/s a 10 anos/s.
   - Se o computador não acompanhar, a velocidade efetiva cai e aparece em amarelo.
   - Nenhum processo é pulado para "ir mais rápido".
4. **Observar.**
   - **Mapas:** visual, temperatura, pressão, umidade, chuva, água, gelo, relevo, calor interno, luz da estrela, vento e nuvens.
   - **Inspetor:** clique numa região.
   - **Painel do planeta:** médias, gases, energia, água e o balanço acumulado.
   - **Gráficos** do histórico.
   - **Eventos:** por exemplo, "surgiram capas de gelo permanentes", ou uma erupção.
5. **Ferramentas.**
   - As ferramentas: aquecer, resfriar, pôr ou tirar água, elevar ou rebaixar terreno, provocar erupção, mudar gases, mudar o brilho da estrela.
   - Cada uma explica o que faz e quanto custa em energia ou massa.
   - Tudo é contabilizado.
6. **Salvar.**
   - **Jogos salvos** guarda no navegador (IndexedDB), exporta e importa arquivos `.life`.
   - Há salvamento automático a cada 3 minutos.
   - Carregar continua a simulação exatamente de onde parou.
7. **Relatório.** Baixa um resumo em Markdown com os parâmetros, o estado atual, os eventos e o histórico em CSV.

### Controles

| Ação | Mouse / toque | Teclado |
| --- | --- | --- |
| Girar | arrastar | setas ou WASD |
| Aproximar | roda ou pinça | `+` / `−` |
| Pausar / continuar | — | `Espaço` |
| Velocidade | barra de cima | `1` a `7` (`0` pausa) |
| Trocar mapa | painel Mapas | `M` (`Shift+M` volta) |
| Examinar região / aplicar ferramenta | clique | — |
| Voltar ao modo observar | — | `Esc` |

## Os modelos, em resumo

Detalhes, equações, limitações e classificação de cada um em [`docs/modelos.md`](docs/modelos.md).

- **Planeta:** grade geodésica (icosaedro subdividido) com fluxos por volumes finitos.
- **Clima:**
  - balanço de energia por coluna com atmosfera cinza;
  - efeito estufa de CO₂, CH₄, vapor e nuvens, alargado pela pressão;
  - calibrado para ~14 °C na Terra atual.
- **Calor:** transporte por difusão implícita da temperatura potencial, exatamente conservativo.
- **Água:**
  - Clausius–Clapeyron;
  - evaporação e chuva integradas exatamente no tempo;
  - calor latente;
  - neve e gelo;
  - escoamento morro abaixo;
  - geleiras.
- **Ar:** pressão hidrostática pela massa dos gases e pela gravidade; vento pelo equilíbrio entre pressão, Coriolis e atrito.
- **Geologia lenta:**
  - desgaseificação;
  - intemperismo de silicatos (termostato do CO₂);
  - erupções aleatórias, com semente;
  - aerossóis.
- **Conservação:** água, energia e CO₂ só mudam por termos nomeados (luz, emissão, vulcões, ferramentas…). Os testes verificam o fechamento.
- **Determinismo:** mesmo estado + mesmas ações ⇒ mesmo resultado, bit a bit, inclusive depois de salvar e carregar.

### Limitações principais (Parte 1)

- A atmosfera tem uma camada só.
- O vento é diagnóstico: sem tempestades nem ciclones.
- O oceano não tem correntes nem sal.
- Não há tectônica em movimento nem erosão.
- A órbita é circular.
- O termostato do carbono age em 10⁵–10⁶ anos, lento demais para ver em poucos minutos.
- O relevo e as nuvens aparecem exagerados na imagem (25×, ajustável e indicado na tela).

## Desempenho

Medido em `node tests/bench.js`, numa máquina de nuvem com 4 núcleos (um núcleo usado). Navegadores modernos
ficam na mesma ordem.

| Resolução | Regiões | Modo | ms/passo | Velocidade máxima sustentável |
| --- | --- | --- | --- | --- |
| Leve (4) | 2 562 | diurno | 1,7 | 12 dias/s |
| Leve (4) | 2 562 | diário | 2,3 | 1,2 ano/s |
| Leve (4) | 2 562 | sazonal | 2,7 | 7,8 anos/s |
| Padrão (5) | 10 242 | diurno | 6,6 | 3,1 dias/s |
| Padrão (5) | 10 242 | diário | 10,2 | 3,2 meses/s |
| Padrão (5) | 10 242 | sazonal | 11,9 | 1,8 ano/s |
| Alta (6) | 40 962 | diurno | 28,4 | 0,7 dia/s |
| Alta (6) | 40 962 | diário | 41,0 | 24 dias/s |
| Alta (6) | 40 962 | sazonal | 53,5 | 4,7 meses/s |

Em resumo:

- Na resolução padrão, todas as velocidades até 1 ano/s são sustentadas.
- 10 anos/s pede a resolução leve.
- A imagem é desenhada em baixa resolução (360 linhas, ajustável) e ampliada sem suavização, no estilo PS2. Isso mantém a placa de vídeo folgada.

## Estrutura

```
index.html, style.css      página e HUD
js/sim/                    simulação pura (roda no worker, na página ou no Node)
  core, grid, noise, atmosphere, worldgen, climate, hydro, geology,
  ledger, scheduler, tools, serialize, runtime, worker
js/gfx/                    renderizador WebGL2 próprio (sem bibliotecas)
js/ui/                     app (host, câmera, laço), hud (painéis), storage (salvar/arquivos)
docs/                      design.md, plan-parte1.md, modelos.md
tests/                     testes (Node e Playwright)
```

## Testes

```
node --test tests/*.test.js     # grade, geração, conservação, estabilidade, ferramentas, salvar/carregar
node tests/render-check.mjs     # renderizador: todos os mapas desenham, clique acha a região
node tests/e2e.mjs              # jogo completo por http:// (worker) e file:// (sem worker)
node tests/bench.js             # desempenho por resolução e modo
```

Os testes de navegador usam Playwright com Chromium. Eles não fazem parte do jogo.
