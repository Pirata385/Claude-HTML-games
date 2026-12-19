# LIFE: An Emergent World — Design e arquitetura (Parte 1)

Data: 2026-12-19 · Estado: aprovado para a Parte 1

## Intenção

Um jogo 3D em que o jogador cria e altera as condições de um mundo sem vida e
observa as consequências produzidas por regras físicas e químicas simuladas.
Nada é roteirizado: oceanos, gelo, clima e, em partes futuras, química,
protocélulas e vida surgem — ou não — dos mecanismos. A meta de longo prazo é
simular o nascimento de universos, sistemas planetários e, eventualmente, a vida.

O projeto é construído por partes. A Parte 1 é o ambiente planetário (Fase 1 do
documento de visão `PROMPT`): mundo 3D, temperatura, água, regiões, ferramentas
de observação e passagem do tempo.

### Objetivos da Parte 1
- Planeta 3D gerado por semente e parâmetros físicos coerentes (derivados, não contraditórios).
- Clima por balanço de energia e ciclo da água completo, com conservação verificada por testes.
- Tempo controlável (pausa até ~10 anos/s), passos fixos e determinísticos.
- Observação: mapas, inspetor de região, painel planetário, gráficos, registro de eventos.
- Ferramentas do jogador com custo/efeito explicado e contabilizado.
- Salvar/carregar exato, exportação de arquivo e relatório.
- Otimização como prioridade: simulação em Web Worker, dados em arrays tipados, GPU só para desenhar.

### Fora do escopo da Parte 1
Química de espécies, minerais dissolvidos, salinidade, protocélulas, genética,
organismos, ecologia, resolução adaptativa local (planejada; ver Roteiro).

### Anti-objetivos
- Enquadramento de "laboratório" no texto ou na interface (pedido do jogador/autor).
- Animações disfarçadas de ciência; eventos que acontecem "porque o tempo passou".
- Acelerar o tempo pulando processos ou inventando resultados.
- Esconder simplificações.

## Restrições
- Sem Three.js e sem dependências externas; abre direto no navegador (também via `file://`).
- Pasta própria no repositório; único ajuste fora dela é o registro no menu raiz.
- Deve rodar em hardware modesto; qualidade alta opcional.

## Abordagens consideradas

### Renderização
| Opção | Prós | Contras |
| --- | --- | --- |
| **WebGL2 com motor próprio (escolhida)** | Suporte quase universal; controle total da estética PS2 (render em baixa resolução, dithering, sombreamento facetado); zero dependências; pequeno | Escrever shaders e utilitários à mão |
| WebGPU | Compute shaders para campos | Suporte ainda incompleto (Firefox/Linux, celulares antigos) |
| Engine pronta (Babylon.js, PlayCanvas) | Ferramentas prontas | Centenas de KB, build/CDN, controle menor do visual, sobra de recursos |

### Execução da simulação
| Opção | Escolha |
| --- | --- |
| **Web Worker com plano B na thread principal (escolhida)** | A simulação não trava a interface; se o navegador bloquear workers (ex.: `file://` no Chrome), o mesmo código roda na thread principal com orçamento de tempo por quadro |
| Só thread principal | Mais simples, mas compete com a renderização |

### Grade espacial
| Opção | Escolha |
| --- | --- |
| **Grade geodésica (icosaedro subdividido) (escolhida)** | Células quase iguais, 5–6 vizinhos, sem singularidade nos polos; a malha de desenho é a própria grade |
| Latitude/longitude | Células degeneradas nos polos, passo de tempo limitado |
| Cubo-esfera | Bom, mas costuras entre faces complicam fluxos |

## Arquitetura

```
life-emergent-world/
  index.html, style.css
  js/sim/   (sem DOM; roda no worker ou na thread principal)
    core.js        constantes físicas, unidades, RNG determinístico (sfc32), utilidades
    grid.js        grade geodésica: vizinhos, áreas, arestas, bases tangentes
    noise.js       ruído 3D com semente
    worldgen.js    parâmetros, presets, relevo por placas, oceanos, calor geotérmico
    atmosphere.js  composição, pressão, profundidade óptica (efeito estufa), vento diagnóstico
    climate.js     insolação, radiação semi-implícita, transporte de calor implícito (CG)
    hydro.js       evaporação, transporte de vapor, precipitação, fase, escoamento, geleiras
    geology.js     erupções, desgaseificação, intemperismo (ciclo lento do carbono)
    ledger.js      contabilidade de água, energia e carbono; estatísticas; histórico; eventos
    tools.js       intervenções do jogador, sempre contabilizadas
    scheduler.js   níveis de velocidade, modos de passo, relógios
    serialize.js   salvar/carregar binário com versão de modelo
    runtime.js     protocolo de mensagens (mesmo código no worker e no plano B)
    worker.js      entrada do worker
  js/gfx/   gl.js, camera.js, renderer.js (planeta, água, nuvens, atmosfera, estrelas, pós-processo PS2)
  js/ui/    app.js (boot, host da simulação, laço), hud.js (painéis), storage.js (IndexedDB, arquivos)
  tests/    testes Node (conservação, determinismo, estabilidade) e teste de navegador
```

Separação: o estado do mundo vive só na simulação. A interface recebe
"instantâneos" (Float32 por célula) e nunca altera o estado diretamente; pedidos
viram mensagens. A câmera e o que está visível não afetam a simulação.

### Fluxo de um passo (operator splitting)
1. Insolação (instantânea ou média diária, conforme o modo) e albedo.
2. Radiação: absorção solar + calor geotérmico − radiação de onda longa (semi-implícita, estável).
3. Transporte de calor: difusão implícita da temperatura potencial (gradiente conjugado), aplicada em forma de fluxo (conservação exata).
4. Mudanças de fase (gelo ↔ água), limitadas por energia.
5. Evaporação/sublimação (resfriamento latente).
6. Transporte de vapor: advecção pelo vento (upwind, subpassos) + mistura implícita.
7. Precipitação (aquecimento latente), chuva ou neve.
8. Escoamento superficial e fluxo glacial.
9. Diagnósticos: pressão, vento, nuvens, umidade.
10. Relógio geológico lento: desgaseificação, intemperismo, erupções (processo de Poisson com semente).
11. Contabilidade, estatísticas, histórico, detecção de eventos.

### Tempo
Cada nível de velocidade tem modo e passo fixos (determinismo independe do quadro):

| Nível | Simulado por segundo | Modo | Passo |
| --- | --- | --- | --- |
| 1 | 1 hora | diurno | dia/48 |
| 2 | 6 horas | diurno | dia/48 |
| 3 | 1 dia | diurno | dia/48 |
| 4 | 1 semana | diário (insolação média do dia) | 1 dia |
| 5 | 1 mês | diário | 1 dia |
| 6 | 1 ano | sazonal | ano/48 |
| 7 | 10 anos | sazonal | ano/48 |

Se o computador não acompanhar, a velocidade efetiva cai e é mostrada. Nenhum processo é pulado.

### Custo estimado
- Econômico: 10 242 células, ~30 mil arestas. Um passo ≈ 0,5–2 ms em JS otimizado.
- Alto: 40 962 células, ~4× o custo.
- GPU: uma malha estática; por quadro só sobem 3 texturas de dados (~0,5–2 MB a ~15 Hz).

## Modelos (resumo; detalhes em `modelos.md`)
- Balanço de energia por coluna com atmosfera cinza (efeito estufa de CO₂, CH₄, vapor e nuvens), calibrado para ~288 K na Terra atual.
- Ciclo da água com Clausius–Clapeyron, relaxação de evaporação/precipitação, calor latente de vaporização e fusão.
- Pressão hidrostática a partir da massa de gases e gravidade; vento diagnóstico (gradiente de pressão térmica + Coriolis + atrito).
- Escoamento por diferença de altura de coluna d'água; gelo flui lentamente.
- Ciclo lento do carbono (desgaseificação vs. intemperismo de silicatos, tipo WHAK).

## Interface (decisão do autor: sem visual de laboratório)
HUD de jogo com estética PS2: painéis escuros translúcidos com bordas chanfradas,
barras de título com gradiente, números grandes e legíveis. Mundo renderizado em
baixa resolução ampliada sem suavização, iluminação simples, neblina, dithering leve.

## Roteiro (próximas partes)
2. Química: elementos, espécies, ligações válidas, reações conservativas, difusão, salinidade, minerais.
3. Sistemas pré-bióticos: compartimentos, redes autocatalíticas, critérios operacionais de protocélula; resolução adaptativa local conservativa.
4. Evolução: genomas, mutação, hereditariedade, seleção, deriva.
5. Organismos e morfologia procedural.
6. Ecologia emergente.
7. Escala planetária, geologia mais completa e, depois, sistemas estelares e o "nascimento do universo".

## Decisões deixadas ao construtor (tomadas por mim)
- Nome da pasta: `life-emergent-world/`.
- Interface e documentação em português; identificadores de código em inglês.
- Exagero vertical do relevo ajustável e indicado na tela (honestidade visual).
- Preset "Referência: Terra atual" existe para validação da calibração.
