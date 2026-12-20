# Scrawl — The Seven Keys of Heaven

## Contexto

O pedido é um jogo novo para a coleção. É um jogo de ação e exploração em 2D com visão lateral, feito em pixel art fina (pixels pequenos). O jogador desenha a própria criatura parte por parte, e uma animação procedural move o corpo desenhado. Os poderes são sorteados a partir de funções matemáticas e de física, e o jogador troca de poder quando quiser. O mundo é infinito e pode ser destruído pixel por pixel. Os inimigos são feras, entidades e mortos-vivos humanoides. Há artefatos, equipamentos e chefões, e o objetivo final é juntar 7 chaves, abrir o Portão do Céu e derrotar um anjo biblicamente preciso.

Respostas do usuário:
- Visão **lateral**.
- **Corpo livre**: qualquer número de partes, encaixadas em qualquer lugar.
- **As partes mudam o jogo**.
- Ao morrer, o jogador **volta ao último altar**.
- **Todo o jogo em inglês.**

Decisões minhas, que o usuário pode corrigir:
- Nome: **Scrawl — The Seven Keys of Heaven** (scrawl = rabisco), na pasta `scrawl/`.
- Todo texto do jogo fica em inglês: interface, nomes, poderes, chefes e o README do jogo.
- Controles: mouse e teclado, toque no celular e controle (gamepad) básico.
- Som sintetizado, sem arquivos de áudio.
- Ciclo de dia e noite: à noite aparecem mais mortos-vivos.

Regras do repositório (CLAUDE.md):
- Todo o código fica em `scrawl/`.
- A única edição fora dessa pasta é o registro do jogo:
  - no array `GAMES` do `index.html` da raiz;
  - na tabela de jogos do `README.md` da raiz.
- O registro inclui uma cena `scene: 'scrawl'` na função `drawArt` do `index.html` da raiz, que desenha o pequeno banner do cartão, seguindo o padrão das cenas que já existem (`index.html:316`).
- Nenhum outro jogo será aberto.

## Abordagens consideradas

| Abordagem | Vantagem | Problema |
|---|---|---|
| **A. Simulação de "areia caindo" na CPU** (arrays tipados, um material por pixel, mundo em blocos de 64×64, só os blocos ativos são atualizados) e desenho em canvas 2D via `ImageData`. **Escolhida.** | Destruição pixel por pixel de verdade; a colisão das criaturas e as reações entre materiais leem o mesmo array; fácil de depurar e de testar no Node | Exige otimizar: atualizar só os blocos ativos e só as regiões que mudaram |
| B. Mesma simulação na GPU (WebGL2) | Muito rápida | A colisão das criaturas teria que ler dados de volta da GPU; as reações ficam difíceis de combinar com a lógica do jogo; frágil em celular |
| C. Terreno de blocos destrutíveis (estilo Terraria, blocos de 8 px) | Fácil e rápida | Perde a destruição pixel por pixel que foi pedida |

Outras decisões técnicas:
- JavaScript puro, sem bibliotecas.
- Vários `<script src>` clássicos em `scrawl/js/`, compartilhando um objeto global `G`. Não uso módulos ES porque eles não funcionam ao abrir o arquivo direto (`file://`), e o README da raiz diz que os jogos abrem assim.
- Criaturas, inimigos e mundo são desenhados no **mesmo canvas de baixa resolução**. Depois a imagem é ampliada sem suavização (2×, ou 3× em telas grandes). Assim os sprites girados mantêm o mesmo tamanho de pixel do mundo.

## Design do jogo (nomes do jogo em inglês)

### 1. Creature Workshop (o editor de desenho)
- **Tela:** à esquerda, a árvore de partes. No centro, a grade de desenho de 48×48 com zoom. À direita, uma prévia da criatura inteira, já animada.
- **Ferramentas:** Pencil (1, 2 ou 3 px), Eraser, Fill, Picker, Line, Mirror, Undo e Redo. Paleta de 32 cores e um seletor de cor livre.
- **Tipos de parte** (cada um com seu movimento procedural):
  - **Torso** (raiz, obrigatória): balança no ritmo dos passos e se inclina conforme a velocidade.
  - **Head:** olha para a mira, com limite de ângulo e um pequeno atraso.
  - **Arm:** IK de 2 ossos. Balança ao andar, estica na direção da mira quando lança um poder e segura o equipamento na mão.
  - **Leg:** IK de 2 ossos. Planta o pé no chão irregular e dá o passo quando o pé se afasta do ponto de descanso.
    - A marcha muda com o número de pernas: 2 alternam, 4 andam em diagonais, 6 em tripé, 1 vai pulando.
    - Sem pernas, a criatura rasteja ondulando.
  - **Tail / Tentacle:** cortados em 4 a 8 segmentos, numa corrente com física de Verlet e balanço senoidal. O Tentacle é mais mole e tem ruído no movimento.
  - **Wing:** bate quando a criatura voa (rotação e compressão horizontal), abre para planar e fica dobrada no chão.
  - **Eye:** segue a mira e pisca.
  - **Jaw:** abre ao morder.
  - **Ornament** (chifre, antena, espinho): rígido, com um leve tremor elástico.
- **Encaixe:**
  1. O jogador clica no **pivot** (ponto de articulação) do desenho da parte.
  2. Arrasta a parte na prévia até onde ela vai encaixar. A parte que estiver embaixo vira a mãe; uma lista também permite escolher a mãe.
  3. Escolhe se a parte fica na frente ou atrás. As partes de trás são desenhadas um pouco mais escuras, para dar profundidade na visão lateral.
  4. O botão **"Mirror pair"** cria o membro do outro lado.
- **Membros:**
  - A ponta é o pixel desenhado mais distante do pivot.
  - O joelho ou cotovelo fica no meio. Um controle ajusta a posição e outro inverte a direção da dobra.
  - O jogo corta o desenho ao longo do eixo do membro para formar os segmentos.
- **Limite:** 16 partes por criatura.
- **Outras opções:**
  - "Randomize" gera uma criatura pelo gerador de sprites.
  - 4 criaturas prontas.
  - Exportar e importar a criatura como código.
  - O editor também abre nos **altares**, para redesenhar o corpo durante o jogo.

### 2. O corpo muda o jogo
| Parte | Efeito |
|---|---|
| Tamanho total (número de pixels) | vida máxima e massa; criaturas maiores ficam mais lentas e pulam menos |
| Pernas (quantidade e comprimento) | velocidade e altura do pulo; com 4 ou mais, a criatura gruda em paredes |
| Braços | os poderes saem da mão; cada braço segura um item; sem braços, os poderes saem da cabeça e custam mais mana |
| Asas (área em relação à massa) | voo que gasta stamina; asas pequenas só planam |
| Cauda | menos empurrão ao levar golpes; chicotada corpo a corpo |
| Tentáculos | nado mais rápido; gruda no teto |
| Cabeças e olhos | alcance da visão no escuro (luz) |
| Mandíbula | mordida, dano físico |

**Dano por pixel:**
- Cada golpe arranca pixels ao redor do ponto atingido, na parte acertada. Os pixels arrancados voam como partículas de sangue ou icor.
- Uma parte se solta quando perde mais de 60% dos pixels ou leva um golpe cortante forte. Ela cai no chão como um pedaço de carne.
- Perder uma parte tira as capacidades que ela dava.
- O HP regenera devagar fora de combate. As partes perdidas voltam quando o jogador descansa num altar.
- Os inimigos seguem as mesmas regras.

### 3. Mundo infinito e destruição por pixel
- **Geração:** o mundo é dividido em blocos de 64×64, gerados a partir de uma semente com ruído simplex. É infinito para os lados e para baixo. Para cima há céu e nuvens.
- **Biomas da superfície:** Ashen Plains, Dead Forest, Bone Desert, Mire, Tundra, Volcanic Ridge.
- **Camadas subterrâneas:** Caves, Catacombs, Fungal Grottos, Crystal Depths, Magma. Mais fundo vem o **Abyss**, que se repete cada vez mais difícil.
- **Materiais** (cerca de 28): air, dirt, grass, stone, bedrock (muito dura), sand, gravel, snow, ice, water, lava, oil, acid, slime, blood, wood, leaves, bone, coal, gold ore, crystal, glass, obsidian, ash, fire, smoke, steam, poison gas, ectoplasm. No Céu também há cloud e light.
  - Cada material tem: estado (sólido fixo, pó, líquido, gás ou fogo), densidade, dureza, inflamabilidade, condutividade, ponto de fusão e uma paleta de 3 a 4 tons, com variação de pixel a pixel.
- **Reações:**
  - O fogo se espalha e vira fumaça e cinza.
  - Água com lava vira obsidiana e vapor.
  - Areia aquecida vira vidro.
  - Gelo e neve derretem perto do calor.
  - O ácido dissolve tudo, exceto vidro e bedrock.
  - A eletricidade corre pela água e pelo metal.
  - O óleo boia na água.
- **Destruição:**
  - Sólidos ficam onde estão, sem desabar em bloco.
  - Explosões abrem crateras e lançam pixels voando. Quando param, esses pixels viram cascalho, pó ou o próprio material de origem.
  - Pós e líquidos escorrem.
- **Estruturas** (também pela semente): ruínas, criptas, torres, baús, altares e os covis dos guardiões.
- **Save do mundo:**
  - Só os blocos modificados são salvos, compactados com RLE.
  - Se o localStorage encher, os blocos alterados mais distantes são descartados e voltam a ser gerados pela semente.

### 4. Poderes gerados por matemática e física
Cada poder combina **Emission × Trajectory × Payload × Modifiers**.

**Como o poder é montado:**
- A raridade dá um orçamento de força. As raridades são Common, Rare, Epic, Legendary e Holy.
- O orçamento é dividido entre dano, quantidade, raio e duração. O custo de mana sai do mesmo cálculo.
- Cada poder tem:
  - um nome gerado, como "Incandescent Archimedean Spiral" ou "Gravitational Lemniscate";
  - a **fórmula visível**, como `r(θ) = cos(5θ)`;
  - um ícone que desenha a trajetória.

**Componentes:**
- **Trajectories:** straight, sine, Archimedean spiral, logarithmic spiral, polar rose, Bernoulli lemniscate, Lissajous, cycloid, ballistic parabola, boomerang, double helix, Brownian motion, pursuit curve (teleguiado), Lévy flight, Lorenz attractor, golden-angle phyllotaxis (137,5°), branching lightning (L-system).
- **Emissions:** single, fan, ring, continuous beam, burst, rain, expanding wave, fractal split (o projétil se divide no caminho), orbitals (escudo ao redor do jogador), mine, summoned construct.
- **Payloads:**
  - explosão;
  - gravity well (inverso do quadrado);
  - repulsão e shockwave;
  - black hole (apaga pixels e puxa);
  - fogo e calor;
  - gelo;
  - chain lightning;
  - ácido;
  - emissor de material (água, lava, areia, óleo, slime);
  - transmutação (troca o material de uma área);
  - resonance (destrói pela dureza);
  - time dilation;
  - magnetismo;
  - teleporte;
  - holy light.
- **Modifiers:** pierce, bounce (com coeficiente de restituição), split on hit, crescimento exponencial, drag, fuse delay, multicast.

**Afinidades:**
- Mortos-vivos são fracos contra fogo e luz.
- Entidades são fracas contra eletricidade e resonance.
- Feras são fracas contra gelo e ácido.

**Como ganhar e usar:**
- O jogador começa com 3 poderes comuns.
- **Tomes** em ruínas e baús dão poderes novos. Os chefes deixam cair poderes Rare ou melhores.
- Há 4 slots ativos, que o jogador troca a qualquer momento com as teclas 1–4 ou a roda do mouse.
- O **Grimoire** (Tab) guarda o resto dos poderes e pausa o jogo.
- Nos altares, **Soul Shards** pagam **Reforge** (sorteia um componente de novo) ou **Empower** (sobe o nível do poder).

### 5. Equipamentos e artefatos
- **Equipment** encaixa no corpo desenhado:
  - Slots: head (helms, crowns), torso (armor), hand (staves, blades, shields; um por braço) e amulet.
  - Atributos: defesa, mana, velocidade, bônus por tipo de payload e resistências.
  - Os itens são sprites procedurais desenhados por cima dos pontos de encaixe.
  - Cada item tem raridade e afixos.
- **Artifacts:** cerca de 30 relíquias passivas únicas, com até 6 equipadas ao mesmo tempo, todas com tema de matemática ou física. Exemplos:
  - Euclid's Compass: +1 split.
  - Foucault's Pendulum: orbitais mais rápidos.
  - Golden Ratio: crítico de 1,618×.
  - Möbius Strip: o projétil atravessa uma parede uma vez.
  - Cracked Hourglass: câmera lenta com HP baixo.
  - Hooke's Law: ricochetes ganham dano.
- **Codex:** registra inimigos, chefes, artefatos e materiais encontrados.

### 6. Inimigos
- **Como são feitos:**
  - Usam **o mesmo sistema de partes e animação** da criatura do jogador.
  - O gerador de sprites pinta as partes: formas de elipse e cápsula combinadas, com ruído, sombreamento, contorno de 1 px e a paleta da família.
  - Cada inimigo tem variações aleatórias.
- **Beasts:** lobos, javalis, insetos gigantes, morcegos, serpentes, aranhas e um verme cavador que come o terreno.
  - Comportamento: investida, bote, mordida e matilha.
- **Entities:** wisps, aglomerados de olhos, massas de tentáculos e sombras que atravessam o terreno.
  - Flutuam e lançam poderes com trajetórias matemáticas.
- **Undead humanoids:**
  - zumbis, que mancam com animação procedural;
  - esqueletos arqueiros, cujas flechas fazem parábola;
  - ghouls rastejantes;
  - cavaleiros mortos;
  - necromantes, que levantam mortos a partir do material bone.
- **Dificuldade:**
  - Cresce com a distância da origem e com a profundidade.
  - Champions são mini-chefes: inimigos maiores, com afixos.
- **IA:** máquina de estados (patrulhar, perseguir, atacar, fugir).
- **Recompensas:** os inimigos deixam cair Soul Shards e itens.

### 7. Os 7 guardiões das chaves
- **Covis:**
  - Ficam cada vez mais longe da origem, em posições definidas pela semente.
  - Os lados se alternam, e alguns covis ficam em profundidade.
- **Bússola "The Calling":** aponta para o guardião vivo mais próximo.
- **Chefes:** cada um tem 2 ou 3 fases e deixa uma chave e um poder Rare.

Os guardiões:
1. **The Mother Worm** (fera): verme segmentado que devora o terreno e sai do chão.
2. **The Ossuary King** (morto-vivo): desaba num monte de ossos, se remonta e invoca esqueletos.
3. **The Eye Hive** (entidade): dispara feixes em Lissajous; cada olho é destruído separadamente.
4. **The Magma Behemoth** (fera): deixa rastro de lava e faz gêiseres de magma.
5. **The Drowned Bride** (morto-vivo): controla ondas de água nas ruínas alagadas.
6. **The Geometer** (entidade): corpo fractal (Sierpinski/Koch) que se divide em cópias menores quando ferido.
7. **The Ash Dragon** (fera morta-viva): dragão de ossos que voa e cospe fogo.

### 8. Heaven's Gate e o anjo
- **Ascensão:** com as 7 chaves, o altar da origem abre um feixe de luz. O jogador sobe por ele até **Heaven**, um mapa fixo e finito, com nuvens, pilares de ouro, luz e o portão.
- **O anjo:** surge com o texto **"BE NOT AFRAID"** e se revela em três formas, fiéis ao texto bíblico.
  1. **Ophanim** (Ezequiel 1:15–21; 10:12):
     - Rodas dentro de rodas, com aros cheios de olhos.
     - Os anéis são 3D projetados em 2D e giram em eixos cruzados.
     - Os olhos seguem o jogador e disparam feixes. O jogador destrói cada olho pixel por pixel.
  2. **Cherub** (Ezequiel 1:5–14; 10:14):
     - Quatro faces: homem, leão, boi e águia.
     - Quatro asas, com mãos humanas sob elas.
     - Pernas retas e pés de bezerro que brilham como bronze polido.
     - Brasas de fogo se movem entre os seres.
     - Ele dispara e volta como um relâmpago (Ez 1:14).
     - Cada face tem um ataque.
  3. **Seraph** (Isaías 6:2–7):
     - Seis asas: duas cobrem o rosto, duas cobrem os pés e duas voam.
     - Arde em chamas e clama "Holy, holy, holy".
     - Ataca com brasas do altar.
     - Na fase final, as asas que cobrem o rosto se abrem.
- **Vitória:** final com créditos. Depois o jogador pode continuar explorando.

### 9. Interface e fluxo
- **Menu principal:** New Game (3 save slots), Continue, Workshop, Settings.
- **HUD:** HP, mana, stamina, os 4 slots de poder com o ícone da fórmula, as 7 chaves, minimapa e bússola.
- **Telas:** Grimoire, Inventory (um boneco com a sua criatura e o equipamento), Artifacts, Map, Codex, Pause.
- **Altares:** salvar, curar, regenerar partes, reforge e empower de poderes, redesenhar a criatura.
- **Morte:** o jogador renasce no último altar. Os Soul Shards ficam caídos no lugar da morte.
- **Controles:**

| Ação | Teclado e mouse |
|---|---|
| Andar | A / D |
| Pular (segurar = voar) | W ou Espaço |
| Descer | S |
| Mirar | mouse |
| Lançar o poder | botão esquerdo |
| Ataque corpo a corpo (usa a melhor parte) | botão direito |
| Trocar o poder | 1–4 ou roda do mouse |
| Interagir | E |
| Grimoire | Tab |
| Inventory | I |
| Map | M |
| Pausar | Esc |

  - **Toque:** analógico esquerdo para mover, analógico direito para mirar e lançar, mais botões na tela.
  - **Gamepad:** os mesmos comandos.
- **Settings:** escala do pixel, qualidade da simulação, volume, tremor de tela.

### 10. Desempenho
- **Simulação:**
  - Cada bloco guarda o retângulo que mudou, e blocos parados dormem.
  - Só simula a área da tela mais uma margem de 1 bloco.
  - Atualiza de baixo para cima, alternando a direção a cada quadro.
- **Luz:**
  - O mapa de luz é calculado em ¼ da resolução.
  - Lava, fogo e cristais brilham.
  - Cavernas são escuras e só os olhos da criatura iluminam.
- **Qualidade adaptativa:** quando o tempo de quadro sobe, a margem simulada diminui.
- **Metas:** 60 fps no computador. No celular, uso uma escala maior e uma área de simulação menor.

## Arquivos

Todos novos, em `scrawl/`:
```
index.html        casca, CSS, canvas, contêineres de interface, <script> em ordem
README.md         documentação do jogo (em inglês)
docs/design.md    este design (o documento de design fica dentro da pasta do jogo, pela regra do CLAUDE.md)
js/core.js        namespace G, RNG mulberry32, hash, ruído simplex, utilidades de vetores
js/materials.js   tabela de materiais, paletas, reações
js/world.js       blocos, geração (biomas, cavernas), leitura e escrita de pixels, RLE
js/structures.js  ruínas, criptas, altares, covis, baús
js/sim.js         simulação da areia caindo, regiões sujas, calor e reações
js/particles.js   pixels voando, entulho, sangue, faíscas
js/destruction.js API de escavar, explodir, transmutar e aplicar força
js/rig.js         árvore de partes → esqueleto, corte de membros em segmentos, IK de 2 ossos, correntes de Verlet, marcha
js/creature.js    física contra o terreno, atributos vindos do corpo, dano por pixel, partes que se soltam
js/spritegen.js   pintor procedural de partes, itens e ícones
js/editor.js      Creature Workshop
js/powers.js      gerador de poderes, nome, fórmula, ícone, projéteis no jogo
js/items.js       equipamentos, artefatos, tabelas de drop
js/enemies.js     famílias, modelos, IA
js/bosses.js      os 7 guardiões e as 3 formas do anjo
js/render.js      câmera, desenho do mundo, luz, entidades, HUD
js/ui.js          menus, Grimoire, Inventory, Map, Codex, controles de toque
js/audio.js       sintetizador WebAudio
js/save.js        slots, exportar e importar
js/main.js        laço do jogo e estados (menu, editor, jogo, céu, final)
tests/run.js      testes de lógica no Node (node:test + vm carregando os scripts)
tests/smoke.js    teste de fumaça com Playwright
```

Edições fora da pasta (só o registro):
- `index.html` da raiz: entrada no `GAMES` e cena `scrawl` em `drawArt`.
- `README.md` da raiz: uma linha na tabela de jogos.

## Ordem de construção

Cada etapa termina com commit e push em `claude/elegant-brown-czhj24`.
1. Núcleo, materiais, geração do mundo, simulação e desenho na tela. Resultado: um mundo infinito com areia, água e lava, onde já dá para cavar.
2. Esqueleto (rig), criatura e editor. Resultado: o jogador desenha uma criatura que anda, pula e voa com animação procedural.
3. Poderes, projéteis e destruição.
4. Gerador de sprites, as três famílias de inimigos, IA, dano por pixel, partes que se soltam e drops.
5. Estruturas, altares, equipamentos e artefatos, Inventory e Grimoire, save.
6. Os 7 guardiões, as chaves e a bússola.
7. Ascensão, Heaven, o anjo em 3 fases e o final.
8. Som, toque e gamepad, Settings, Codex, polimento, README e registro no menu.

## Verificação

**Testes de lógica:** `node scrawl/tests/run.js` verifica:
- determinismo do RNG e da geração por semente;
- conservação de massa na simulação (a contagem de pixels de areia e de água não muda);
- reações, por exemplo água + lava → obsidiana;
- RLE e save: ida e volta devolve exatamente os mesmos dados;
- o corte dos membros não perde pixels;
- o IK alcança o alvo quando ele está ao alcance;
- 1000 poderes gerados com trajetórias finitas e custo de mana dentro da faixa;
- atributos derivados do corpo (pernas dão velocidade, asas dão voo).

**Teste de fumaça:** `node scrawl/tests/smoke.js`, com Playwright no Chromium já instalado.
1. Abre o jogo, cria uma criatura pronta e entra no mundo.
2. Anda, lança um poder de cada tipo de payload e cava.
3. Verifica que o console não tem erros e que o jogo passa de 50 fps no Chromium sem interface.
4. Tira capturas do editor, da superfície, de uma caverna, de um chefe (chamado por um comando de depuração) e do anjo.

**Conferência final:** abro o `index.html` da raiz, confirmo que o cartão aparece e abre o jogo, e olho as capturas uma por uma.
