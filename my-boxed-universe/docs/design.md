# My Boxed Universe — design geral e plano da Etapa 1

## Contexto

Jogo novo para a coleção: um simulador de deus e sandbox 3D de mundo aberto. O porão do jogador guarda até 3 caixas de papelão (3 saves), cada uma com um mundo procedural. O jogador governa como deus, desce como semideus ou vive como mortal num RPG.

Decisões suas:
- **Prioridade:** primeiro o deus vendo de cima (moldar terreno, soltar criaturas, criar povos, ver reinos evoluírem).
- **Ritmo:** eu paro ao fim de cada etapa para você testar. A próxima só começa com o seu ok.
- **Idioma:** só inglês.
- **Aparelho mínimo:** celular de 3–4 GB (2020+) ou notebook com vídeo integrado, a 30 quadros por segundo no preset Low.

O pedido inteiro está nas etapas abaixo, nada foi cortado. **Aprovar este plano aprova o design geral e a execução só da Etapa 1.**

## Etapas (cada uma jogável)

| # | Etapa | O que entra |
|---|---|---|
| 1 | **The Box** | Porão, 3 caixas, geração do mundo (7 tamanhos finitos), relevo, biomas, água, cavernas, dia e noite de 24 min, câmera de deus, moldar terreno, saves |
| 2 | **Peoples & Miracles** | Humanos modelados, vilas, reinos, guerras e história; animais pré-modelados de todas as eras; clima, desastres, eras do mundo, velocidade do tempo. Fecha o "deus de cima" |
| 3 | **Demigod** | Avatar em 1ª e 3ª pessoa: voo supersônico que fura montanhas, visão de calor, telecinese, super sentidos, super força, invulnerabilidade, stagger absoluto, controle de clima e geologia; complexos subterrâneos (minas, ruínas, criptas) |
| 4 | **Living Nature** | Gerador de criaturas com regras próprias por ordem, cadeia alimentar completa, plantas com crescimento orgânico |
| 5 | **Workshop** | Bancada no porão: corpo, membros, tamanho, dieta, sons, com animação procedural ao vivo; soltar em qualquer caixa |
| 6 | **Mortal** | RPG: combate, magia do mundo, itens, quests, comércio, relacionamentos, caçar e ser caçado, barcos |
| 7 | **Infinite** | Universo: galáxias, sistemas, planetas com ou sem civilização, fauna própria por planeta |
| 8 | **Finish** | Equilíbrio, desempenho, trilha sonora completa, tutorial |

Som sintetizado, toque, mouse, teclado e tela cheia entram desde a Etapa 1 e crescem junto.

## Design geral

**Visual**
- Porão e visão de longe seguem a imagem 1: maquete isométrica limpa, dentro da caixa, sob a lâmpada.
- De perto segue as imagens 2 a 4: low-poly, texturas de pixels grandes, luz em dithering, baixa resolução ampliada. Esse estilo também alivia celulares fracos.
- A troca entre os dois é contínua no zoom. Há uma opção de tamanho do pixel.

**Escala por zoom.** De longe, uma árvore grande representa um bosque, e poucas casas grandes representam uma vila. Ao aproximar, viram os objetos reais. Assim a caixa se parece com a imagem 1 em qualquer tamanho de mundo, com custo quase constante.

**Sol e bordas**
- Cada caixa tem a sua lâmpada, que balança lentamente de leste a oeste, acende em tom laranja, clareia, vira brasa e apaga.
- 1 minuto real = 1 hora no jogo. O mundo pausa com a caixa fechada.
- Nos mundos finitos, as paredes de papelão aparecem no horizonte como limite. No infinito, cada estrela é uma lâmpada no vazio.

**Tamanhos (lado):** Small 512 m, Medium 1 km, Large 2 km, Massive 4 km, Immense 8 km, Titanic 16 km, Colossal 32 km, Infinite (Etapa 7).

**Simulação em duas camadas**
- *Macro:* uma grade cobre o mundo inteiro com populações por espécie, vegetação, reinos e clima, num Web Worker.
- *Micro:* perto da câmera, essas populações viram indivíduos com corpo e comportamento. Nascimentos, mortes e danos voltam para o macro.

**Criaturas.** Um único formato de genoma (corpo, membros, dieta, sons, comportamento) serve aos animais pré-modelados, ao gerador por ordem e ao Workshop. Por isso o Workshop não exige refazer nada.

**Plantas.** Cada galho recebe luz e energia. Os favorecidos ramificam, os sombreados secam e caem, e bichos, fogo e vento podem quebrá-los. Só as plantas próximas crescem galho a galho; as distantes avançam por idade.

**Regras que escolhi (corrija se discordar)**
- Ao morrer como mortal, você volta a ser deus, o corpo fica no mundo e dá para viver outra vida. Também dá para largar a mortalidade pelo menu.
- Violência em pixels, sem gore detalhado. Romance e casamento sem conteúdo explícito.
- Planetas do infinito são esferas vistas da órbita e mapas que dão a volta quando você pousa.
- Sem multiplayer.

## Tecnologia

- **JavaScript + WebGL2 com three.js 0.188**, shaders próprios e geração em Web Workers. Godot e Unity para web pesam dezenas de MB, e o multithread do Godot pede cabeçalhos que o GitHub Pages não envia.
- **Terreno em duas representações da mesma função:** malha volumétrica (Surface Nets, voxels de 1 m) perto da câmera, com cavernas e buracos reais; quadtree de mapa de alturas ao longe. A emenda some com transição em dithering.
- **Determinismo:** ruído só com hash inteiro, para a mesma seed dar o mesmo mundo em qualquer aparelho.
- **Saves:** IndexedDB guarda seed + alterações, nunca o mundo inteiro. Exportar e importar em arquivo, pois o navegador pode apagar dados.
- **Build:** código em `src/`, empacotado com esbuild em `dist/game.js` (script comum, worker embutido, funciona até abrindo o arquivo direto). O `dist/` vai no commit; `node_modules` não.

## Etapa 1 — The Box

**O que você poderá fazer**
1. Entrar no porão 3D e ver 3 lugares na mesa, cada um com sua lâmpada (apagada se vazio).
2. Criar uma caixa: nome, seed, tamanho, quantidade de terra e água, clima e relevo. As abas se abrem e o mundo se forma aos poucos, no lugar da barra de progresso.
3. Voar como deus, da caixa inteira até a altura dos olhos no chão: girar, inclinar, zoom, ir até um ponto.
4. Moldar: Raise, Lower, Smooth, Flatten, Dig (buraco real, abre cavernas), Water, Drain, Biome e Forest, com raio e força ajustáveis e Undo.
5. Controlar a lâmpada: hora do dia, pausar o ciclo, brilho.
6. Fechar, reabrir, renomear, apagar (com confirmação), exportar e importar.

**Ordem de trabalho em `my-boxed-universe/`**
1. **Base:** salvar este design em `docs/design.md`; `package.json`, build, testes e `.gitignore`; `src/core/` (sorteio, ruído, configurações).
2. **Mundo** (`src/world/`): placas, erosão, rios que chegam ao mar ou a lagos, chuva e temperatura, cerca de 14 biomas, cavernas 3D, camadas de edição em várias resoluções. O pincel custa o mesmo com 4 m ou 2 km de raio.
3. **Terreno** (`src/terrain/`, `src/worker/`): quadtree, Surface Nets, água, fila de trabalhos com cancelamento.
4. **Visual** (`src/render/`): alvo de baixa resolução, dithering, texturas geradas, sombras, céu com lâmpada e paredes de papelão.
5. **Vegetação** (`src/plants/`): cerca de 12 tipos de árvore e arbusto, grama e pedras, com escala por zoom. O crescimento orgânico chega na Etapa 4.
6. **Porão e caixa** (`src/basement/`): cena, abertura da caixa, 3 saves.
7. **Deus** (`src/god/`, `src/ui/`): câmera, ferramentas, HUD em papelão e fita, toque (1 dedo usa a ferramenta ou move, 2 dedos giram e dão zoom), mouse e teclado.
8. **Saves e ajustes** (`src/save/`): autosave, exportar e importar, presets Low, Medium e High, resolução dinâmica, tamanho do pixel, volume, **botão de tela cheia no menu e nas configurações**.
9. **Som** (`src/audio/`): ambiente por bioma e hora, lâmpada, papelão, ferramentas.
10. **Menu do repositório:** `README.md` do jogo, entrada em `GAMES` e banner `boxed` em `drawArt` no `index.html` da raiz, linha na tabela do `README.md` da raiz. Nenhum outro jogo é tocado.

**Limites do preset Low:** até 150 draw calls, 200 mil triângulos, 350 MB de memória e 96 m de terreno volumétrico em volta da câmera.

## Verificação da Etapa 1

- **Testes (`node --test`):** mesma seed gera o mesmo mundo; rios nunca sobem e terminam em água; ruído e biomas contínuos entre blocos; malha volumétrica sem buracos; editar, desfazer, salvar e reabrir devolve o mesmo terreno; arquivo exportado corrompido é recusado sem estragar o save.
- **No navegador (Playwright):** criar uma caixa de cada tamanho, moldar, cavar até uma caverna, recarregar e conferir; desktop, celular em pé e deitado; sem erros no console; abrir pelo menu da raiz e direto pelo arquivo.
- **Visual:** capturas do porão, da caixa inteira, do meio do zoom e do chão, de dia e de noite, comparadas com as suas imagens.
- **Desempenho:** medir os limites acima com CPU reduzida. Este ambiente não tem GPU, então **quadros por segundo reais só no seu aparelho**. O jogo terá um painel opcional com FPS e memória para você me mandar os números.
- **Entrega:** commits e push na branch `claude/sweet-shannon-n6ox1u` e um link privado para testar no celular (nele, exportar arquivo pode ser bloqueado). PR só se você pedir. Depois eu paro e espero seu retorno.

---

# Etapa 2 — Peoples & Miracles

A Etapa 1 foi testada e aprovada no celular ("rodando lisinho"). Esta etapa põe vida na caixa e fecha o "deus de cima".

**O que você poderá fazer**
1. Abrir uma caixa que já tem passado: tribos, vilas, reinos em eras diferentes e animais de todas as eras da Terra. A criação ganha três escolhas: povos, criaturas e quantos anos passam antes de você chegar. Caixas da Etapa 1 ganham vida ao serem abertas.
2. Controlar o tempo: Stop, Live (dia de 24 min), Hours, Seasons e Years.
3. Descer até uma vila e ver pessoas com rotina: plantar, cortar lenha, construir, pescar, conversar, rezar, dormir, fugir e lutar.
4. Tocar em uma pessoa, animal, vila ou exército e ver quem é.
5. Abrir a crônica: reinos, história com data e lugar (tocar leva até lá), espécies e a era do mundo.
6. Usar poderes em quatro grupos: **Land** (Etapa 1), **Life** (povos, animais, bênção, inspiração, guerra, paz), **Sky** (chuva, neve, tempestade, neblina, céu limpo) e **Wrath** (raio, fogo, meteoro, terremoto, vulcão, tornado, maremoto, praga).

**Como funciona**
- **Calendário:** 1 dia = 1 estação, 4 dias = 1 ano. Em Years, um ano leva 2,5 s (um século em cerca de 4 min) e a luz fica parada.
- **Macro** (`src/life/`): vilas, reinos, exércitos, rebanhos, clima e eras do mundo, em passos de um mês. Custa menos de 1 ms por quadro, então roda na página, sem worker. É JavaScript puro, testável fora do navegador.
- **Micro** (`src/life/crowd.js`): perto da câmera, a população da vila, do exército e do rebanho vira indivíduos com corpo e comportamento.
- **Eras dos povos:** Stone, Bronze, Iron, Castles, Sails. Mudam casas, roupas, armas, muros e barcos.
- **Eras do mundo:** Calm, Sun, Rain, Ice, Ash, Wonder, Beasts. Mudam temperatura, colheita, clima e bichos. Alternam sozinhas ou ficam na que você escolher.
- **Criaturas** (`src/creatures/`): um genoma (coluna, cabeça, cauda, pernas, asas, nadadeiras, enfeites, cores, dieta, habitat) vira malha com ossos e animação procedural. É o mesmo formato que o gerador (Etapa 4) e o Workshop (Etapa 5) usarão.
- **Pessoas:** modelo próprio, fora do genoma, com rosto, cabelo, roupa e ferramentas por era e ofício.
- **Escala por zoom:** casas, rebanhos e exércitos seguem a regra das árvores: de longe, poucos e grandes.
- **Desastres** alteram o relevo de verdade. Undo devolve a terra, não as vidas.

**Limites do preset Low nesta etapa:** até 200 draw calls e 220 mil triângulos num quadro com sombras. Medido numa cidade murada: 143 e 202 mil.

**Fica para depois:** complexos subterrâneos (3), cadeia alimentar completa e crescimento orgânico (4), barcos pilotáveis, quests e comércio do jogador (6).

# Lista final (Etapa 8)

Acertos pequenos, combinados para o fim:
- ~~Grama e arbustos nascem no ar sobre ravinas e bocas de caverna.~~ Resolvido na Etapa 2: a checagem de chão firme das vilas serviu também às plantas.
- Pontinhos de sombra quando a luz está muito rasante.
- A mesma caixa aberta em duas abas fica com o último save.

