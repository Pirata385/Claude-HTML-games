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

# Etapa 3 — Demigod

A Etapa 2 foi aprovada ("gostei de tudo"). Junto vieram dois pedidos, feitos antes desta etapa: pixels mais nítidos (**Fine** refeito e **Ultra** novo) e um layout folgado para o celular deitado.

**O que você poderá fazer**
1. **Descer** da visão de deus para um corpo, em qualquer ponto do mundo, e **subir** de volta quando quiser.
2. **Criar a sua forma:** corpo, pele, cabelo, roupa, cores, capa, coroa. Fica salva na caixa e pode mudar a qualquer hora.
3. **Andar, correr, pular, nadar e voar**, em 3ª ou 1ª pessoa. O voo acelera até passar a barreira do som e fura montanhas: o túnel fica.
4. **Usar os poderes no corpo a corpo com o mundo:**
   - *Strength:* soco que arremessa gente, bichos, árvores e casas. Segurar carrega o golpe e abre uma cratera.
   - *Heat vision:* raios dos olhos que queimam, derretem e cavam.
   - *Mind:* telecinese. Pega pessoa, animal, árvore, pedaço de chão ou casa inteira, carrega e arremessa.
   - *Stagger:* stagger absoluto. Ninguém fica de pé, nem quem voa; exércitos perdem a formação.
   - *Sky* e *Earth:* clima e geologia no ponto mirado, com as mesmas regras dos poderes de deus.
   - *Senses:* super sentidos. O mundo escurece e os vivos brilham através da pedra, com nomes e distâncias; lugares escondidos aparecem.
   - *Time:* parar o tempo e andar por ele.
5. **Ser invulnerável:** quedas viram crateras, armas não ferem. O povo reage: ajoelha, foge ou, se você matou gente dele, ataca em vão.
6. **Explorar os subterrâneos:** minas, criptas e salões perdidos, com entrada na superfície, corredores, salas, luz de tochas e cristais. A crônica ganha a aba **Depths** com a lista deles.

**Como funciona**
- **Corpo** (`src/hero/hero.js`): JavaScript puro, testável fora do navegador. Anda sobre a mesma função de densidade que gera a malha, então cavernas, túneis e buracos valem para os pés e para os olhos. Acima de 50 m/s a rocha não segura: cada trecho vira uma escavação, e o voo inteiro é um único Undo.
- **Escala:** no corpo, a escala vertical é 1. Ao ganhar altura, árvores e casas seguem a mesma regra de zoom do deus, então o custo não cresce.
- **Subterrâneos** (`src/world/deep.js`): cada complexo é uma lista de salas e corredores somada à densidade. São planejados uma vez, longe de vilas e água, e gravados na caixa. Caixas antigas ganham os seus ao serem abertas, sem mover nada do que já existe na superfície.
- **Tempo:** no corpo, só Stop ou Live. Estações e anos continuam sendo coisa de deus.
- **Vidas:** quem morre pela mão do avatar sai da população de verdade, e a fé da vila cai.
- **Toque:** alavanca na esquerda, arrastar na direita olha, botões de ação sob o polegar. **Teclado e mouse:** W A S D, mouse preso à mira (ou arrastar, se o navegador recusar).

**Limites do preset Low:** os mesmos da Etapa 2 (200 draw calls, 220 mil triângulos), também debaixo da terra e em voo. Medido numa cidade grande: 153 e 209 mil; num salão subterrâneo: 50 e 104 mil.

**Fica para depois:** habitantes e tesouros dos subterrâneos, diálogos e missões (6); criaturas geradas (4).

# Etapa 4 — Living Nature

A Etapa 3 foi aprovada ("ficou bom"). Dois ajustes vieram antes: o **Fine** ficou leve (desenhava até 4 vezes os pontos do Normal) e o jogador passou a definir a **velocidade máxima de voo**.

**O que você poderá ver e fazer**
1. **Árvores que crescem galho a galho.** Cada galho disputa luz. O favorecido ramifica, o sombreado seca, fica nu na árvore e cai. Uma árvore sozinha abre a copa; dentro da mata ela sobe com o tronco limpo.
2. **Uma vida inteira:** muda, jovem, adulta, velha, tronco seco, e outra muda no lugar. Em Years dá para assistir. As folhas mudam de cor no outono, caem no inverno e voltam na primavera.
3. **Flora própria de cada mundo:** as espécies de árvore, arbusto, trepadeira e planta rasteira nascem da semente do mundo e do clima, com nome.
4. **Árvores que sofrem:** animais altos comem as folhas e quebram galhos, lenhadores derrubam, vento, raio e os seus poderes arrancam pedaços. O que foi quebrado fica quebrado, e a árvore se refaz em volta.
5. **Criaturas nativas:** cada mundo gera as suas, em 17 ordens. Cada ordem tem regras próprias de corpo, tamanho, dieta, defesa, cor e andar, e o clima muda o resultado.
6. **Cadeia alimentar completa:** plantas, herbívoros, predadores e carniceiros. Rebanhos seguem o verde, passam fome, são caçados, se extinguem, e de tempos em tempos surge uma espécie nova a partir de outra.
7. **Fichas:** toque numa planta ou bicho para saber a espécie, a idade e o que está fazendo. A crônica mostra o retrato de cada espécie, o que ela come e quem a come.

**Como funciona**
- **Crescimento** (`src/plants/grow.js`): um modelo de competição por luz. Uma grade de sombra diz quanta luz chega a cada gema, a árvore reparte a energia entre os galhos, e os que não se pagam morrem. É determinístico: a mesma semente e os mesmos cortes dão a mesma árvore. Por isso uma árvore ferida cabe em poucos números no save.
- **Flora** (`src/plants/flora.js`): cada tipo de planta do mapa vira uma espécie daquele mundo, com parâmetros sorteados dentro das regras do clima.
- **Desenho:** todas as formas ficam numa só textura e saem em poucas chamadas de desenho, quantas espécies houver. É isso que permite centenas de formas no preset Low.
- **Indivíduos** (`src/plants/grove.js`): só as árvores que sofreram algo guardam estado próprio.
- **Ordens** (`src/creatures/orders.js`): cada ordem é um conjunto de regras que gera um genoma no mesmo formato dos animais modelados. O Workshop (Etapa 5) usará o mesmo formato, então o genoma inteiro fica gravado na caixa.
- **Ecossistema** (`src/life/web.js`): cada célula do mundo guarda quanto verde e quanta carniça há. As regras de quem come quem vêm do corpo: tamanho, velocidade, defesa, bando, hábitat.

**Limites do preset Low:** os mesmos (200 draw calls, 220 mil triângulos). Medido numa cidade grande: 146 e 199 mil.

**Fica para depois:** oficina de criaturas (5); domar, caçar e colher como mortal (6).

# Etapa 5 — Workshop

**Ideia central.** A oficina não tem um formato próprio de corpo. Uma criatura da oficina é um *plano*: o genoma pronto de qualquer espécie (modelada, nativa de uma caixa ou inventada na hora) mais uma lista de ajustes. O jogo aplica os ajustes ao genoma e o resultado passa pelo mesmo construtor de corpos, pela mesma animação e pela mesma cadeia alimentar de todas as outras. Por isso qualquer bicho serve de ponto de partida e nada no mundo precisa saber que ele foi feito à mão.

**Plano** (`src/workshop/plan.js`, funções puras)
- `base`: genoma de partida, inteiro dentro do plano (o save não depende de outra espécie).
- `m`: ajustes do corpo, todos com valor neutro: comprimento, altura e largura do tronco, barriga, arco, inclinação; pescoço; cabeça, focinho, boca, olhos, dentes; pares de pernas (0 a 4), comprimento, grossura, abertura, pé, garras; braços; cauda.
- `parts`: peças presas ao corpo (chifres, galhada, presas, tromba, bico, crista, juba, vela, placas, espinhos, casco, asas, nadadeiras, lã...), cada uma com tamanho, forma e cor.
- `col`: cores e desenho da pele. `size`: altura em metros.
- `life`: meio (terra, água, ar), dieta, tamanho do grupo, temperamento, onde vive, hábitos.
- `voice`: os números da voz.
- Peças e pernas acompanham o corpo: seus pontos de apoio passam pela mesma transformação do tronco e da cabeça.

**O que o corpo decide.** Velocidade, perigo, armadura, massa e se alcança as folhas altas saem do corpo, com as mesmas regras das ordens nativas. O jogador escolhe dieta e hábitos; a oficina mostra na hora quem ele caçaria e quem o caçaria.

**Bancada** (`src/workshop/bench.js`, `src/ui/workshop.js`)
- Cena no porão: mesa, base giratória, luminária que faz sombra de verdade, régua e um boneco de papel de 1,75 m para comparar tamanhos.
- Dois jeitos de modelar: controles por abas e pontos para arrastar direto no corpo. O ponto segue o dedo porque o jogo calcula quanto cada ajuste move aquele ponto na tela.
- A criatura fica viva o tempo todo: andar, correr, comer, chamar, atacar, descansar.
- Desfazer guarda cada mudança. Tudo funciona com mouse, toque e teclado, em pé e deitado.

**Voz.** Uma voz é um punhado de números (tom, duração, força, aspereza, curva, repetição, sopro) que alimenta o sintetizador. Toda espécie ganha uma, tirada do tamanho, do meio e da ordem, então os bichos do mundo passam a soar diferentes entre si.

**Coleção e caixas**
- A coleção fica no mesmo banco dos saves e pode ser exportada e importada por arquivo.
- Soltar: direto da oficina em qualquer caixa ocupada (a manada chega quando a caixa abrir) ou, dentro da caixa, pela ferramenta Beasts, grupo "Yours".
- A espécie solta é copiada para o save da caixa. Mudar o plano depois não altera quem já vive lá.
- Uma espécie nativa pode ser levada para a oficina pela página dela.

# Etapa 6 — Mortal

A Etapa 5 foi aprovada ("ficou ótimo"). Junto veio um pedido, feito antes: a **velocidade máxima** do voo e a da super velocidade ficam num mostrador ao lado da ampulheta, cada uma com seu limite.

**Ideia central.** O mundo não ganha uma cópia "de RPG". O mortal vive no mesmo mundo do deus: as vilas, reinos, guerras, manadas, árvores e subterrâneos que já existem viram comércio, trabalho, perigo e lugar para explorar. O que ele faz fica: quem morre sai da população, árvore derrubada continua no chão, túnel cavado continua aberto.

**Começar e terminar uma vida**
- Descer oferece dois caminhos: como deus num corpo ou como mortal. O avatar também pode abrir mão dos poderes onde estiver.
- Uma vida nova é a de um **estranho** (nome e aparência à escolha) ou a de **alguém que já mora ali** (tocar na pessoa e escolher "Live this life"): você herda nome, idade, ofício, ferramentas e conhecidos.
- Dá para largar a vida e voltar a ser deus a qualquer hora; ela espera onde parou.
- Morrer devolve a divindade. O corpo fica no lugar com tudo que carregava, e outra vida pode ir buscar.

**O corpo**
- Vida, fôlego e fome. Cair machuca, nadar cansa, frio e fogo ferem. Dormir passa a noite.
- Sem voo e sem poderes. Habilidades crescem com o uso: lâminas, arco, mineração, madeira, caça, fala, ofício, magia e navegação.

**Fazer**
- **Combate:** golpe leve e pesado, bloqueio, esquiva, arco. Cada bicho e pessoa tem vida tirada do corpo e do ofício, foge ou revida conforme o temperamento.
- **Minerar:** a picareta cava o terreno de verdade. Veios de carvão, cobre, estanho, ferro, prata, ouro e gemas aparecem na rocha conforme a profundidade.
- **Colher, derrubar, pescar, esfolar**, e fabricar na mão, na fogueira, na bancada, na fornalha ou na bigorna. Acampamento próprio: fogueira, tenda, bancada, fornalha, bigorna, baú.
- **Montar e domar:** quem alimenta um animal pode conquistá-lo. Vale para nativos e para criaturas da oficina; as que voam levam o mortal pelo ar.
- **Barcos:** jangada e veleiro, comprados no cais ou construídos.

**Gente**
- Conversar, negociar, presentear, cortejar (só entre adultos), casar, chamar para andar junto. Cada pessoa lembra de você.
- **Trabalho:** missões nascem do estado do mundo: lobos perto da vila, falta de ferro, carta para outro reino, relíquia numa cripta, bandidos na estrada, tratado de paz entre reinos em guerra.
- **Lei:** crime vira recompensa pela sua cabeça naquele reino. Guardas cobram multa ou prendem; caçadores vêm atrás de quem foge.
- Feras caçam o mortal como caçam qualquer presa, e à noite são mais ousadas.

**Magia do mundo.** Poderes de mortal vêm de **fontes** espalhadas pela caixa, de seis elementos ligados ao lugar (brasa, gelo, raiz, tempestade, maré, estrela). Beber de uma fonte ensina feitiços, e a energia volta mais rápido na terra daquele elemento. Mundos estranhos e a Era das Maravilhas fortalecem a magia.

**Subterrâneos habitados.** Criptas têm mortos que andam, minas têm ninhos, salões têm guardiões de pedra. Cada lugar tem um chefe e um tesouro, e fica vazio depois de vencido.

**Como funciona**
- `src/mortal/`: JavaScript puro, testável fora do navegador: itens e receitas (`items`), a pessoa (`self`), veios (`ore`), preços (`trade`), conversas (`talk`), missões (`quests`), feitiços e fontes (`magic`), moradores dos subterrâneos, tesouros e bandidos (`lairs`), o que a caixa lembra dos seus mortais (`book`). `hands` liga tudo ao corpo, no lugar dos poderes do avatar, e `stead` desenha o que foi construído.
- Inimigos e companheiros entram na mesma multidão das pessoas e bichos, então desenho, física e poderes de deus valem para eles.
- Tudo cabe no save da caixa: a pessoa, o que construiu, o que limpou, quem conhece.

**Limites do preset Low:** os mesmos (200 draw calls, 220 mil triângulos).

**Decisões tomadas ao construir**
- O mundo para enquanto uma folha (bolsa, conversa, comércio) está aberta.
- Uma vida por vez em cada caixa. Começar outra encerra a que esperava e deixa um túmulo com a bolsa.
- Os anos que passam enquanto o mortal espera contam: ele pode morrer de velhice.
- Entregas são pagas por quem recebe, na hora; os outros trabalhos, por quem pediu.
- Romance e casamento só entre adultos e sem cena. Só dá para viver a vida de quem tem 18 anos ou mais.
- Moradores das criptas e bandidos aparecem só para mortais. Para o deus e o avatar, os subterrâneos seguem vazios.
- A cada três anos os bandidos mudam de lugar.
- Raios, meteoros e tornados ferem o mortal como ferem todo mundo.

# Etapa 7 — Infinite

A Etapa 6 foi aprovada ("ficou ótimo"). Quatro ajustes vieram antes: minérios em 3D com forma própria, ícones em pixel art, pássaros só a céu aberto e longe do mar, e bichos em volta de quem anda.

**Ideia central.** O tamanho *Infinite* não é um mapa maior, é um universo dentro da caixa. Ele é feito de quatro escalas, uma dentro da outra: **universo → galáxia → sistema → planeta**. Nada é guardado além do que você tocou: tudo sai da semente e de um endereço curto (galáxia, estrela, planeta, lua), então o universo não acaba e o mesmo endereço dá sempre o mesmo mundo. O planeta em que você pousa é um mundo completo, com tudo que as caixas finitas já têm.

**O que você poderá fazer**
1. Criar uma caixa *Infinite*. Na mesa, ela guarda uma galáxia de lampadinhas.
2. Afastar o zoom de um planeta até o sistema, a galáxia e as outras galáxias, e mergulhar em qualquer outra. Cada estrela é uma lâmpada pendurada no vazio.
3. Ver na ficha o que há em cada mundo antes de descer: ar, água, frio ou calor, vida, gente, ruínas.
4. Pousar. Visto da órbita ele é uma esfera; ao descer, o mapa se desenrola, e quem anda sempre em frente volta ao ponto de partida.
5. **Como avatar:** voar para fora da atmosfera, cruzar o sistema, sair dele, atravessar a galáxia e pousar em outro lugar, sem menu.
6. **Como mortal:** cada mundo com ar tem um **portão** antigo. Cristais o acendem e ele leva a outros mundos. A bolsa e as habilidades vão junto; o que foi construído fica.
7. **Como deus do espaço:** puxar a cordinha de uma estrela (apaga e acende), quebrar um planeta em pedaços, dar vida a um mundo morto.

**Mundos**
- Tipos: jardim, oceano, selva, deserto, gelo, vulcânico, estranho, rocha morta (sem ar, crateras, céu preto de dia) e gigante gasoso (sem chão, só luas).
- Cada planeta tem a sua cor de céu, de água, de solo e de folhas, a cor da sua estrela, a sua flora e a sua própria fauna nativa. Nenhuma espécie se repete entre planetas. Animais da Terra só no primeiro mundo.
- Civilização: alguns têm vilas e reinos, outros só bichos, outros só ruínas de quem já se foi.

**Como funciona**
- **Universo** (`src/cosmos/universe.js`, puro): galáxias numa grade sem fim, estrelas, planetas e luas a partir de `semente + endereço`.
- **Planeta** (`src/cosmos/planet.js`, puro): transforma o endereço nos parâmetros do gerador que já existe. O gerador ganha um modo *toro*: placas, ruído, erosão, rios e clima dão a volta, e os dois polos são frios.
- **Dar a volta.** O terreno desenha cópias além da borda. Ao cruzá-la, quem anda e tudo em volta são deslocados de uma vez, sem que nada mude na tela. Vilas e subterrâneos ficam longe da emenda.
- **Curvatura.** Um passo no desenho dobra o mapa em volta de quem olha: pouco no chão, uma bola inteira do alto. A física continua plana.
- **Espaço** (`src/cosmos/space.js`): uma cena por escala. As esferas usam o mapa real do planeta quando você chega perto, e um esboço com os mesmos continentes de longe.
- **Saves:** a caixa guarda onde você está e o que mudou no espaço. Cada planeta visitado tem o seu próprio registro, no mesmo formato de uma caixa. Exportar leva todos juntos.

**Regras que escolhi**
- Um mundo descansa enquanto ninguém está nele, como uma caixa fechada.
- O dia tem 24 minutos em todos.
- Mortais não descem em mundos sem ar.
- Criaturas da oficina enviadas a uma caixa infinita chegam no próximo mundo em que você pousar.

**Limites do preset Low:** os mesmos (200 draw calls, 220 mil triângulos), também no espaço.

**Decisões tomadas ao construir**
- Planetas têm mapas de 1, 2 ou 4 km de lado. A altura do ar é de 80% disso (entre 700 e 1700 m); acima começa o espaço.
- A curvatura cresce com a altura para que nunca apareça mais do que existe no mapa.
- No espaço, distâncias e velocidades são mostradas 100 vezes maiores do que são desenhadas.
- Apagar uma estrela congela os seus mundos; acender de novo derrete a neve aos poucos.
- Dar vida a uma rocha morta traz ar, chuva e uma fauna própria, e as crateras ficam.
- Um planeta quebrado perde o registro para sempre. As luas dele continuam girando em volta dos pedaços.
- O portão fica perto de uma vila, se houver. Mesma estrela custa 1 cristal; as quatro estrelas mais próximas, 3.
- Quem atravessa leva bolsa, habilidades e feitiços. Laços, dívidas, tarefas e animais ficam naquele mundo e estão lá na volta.

# Etapa 8 — Finish

Antes dela, dois pedidos do jogador:
- **Visão de calor em cinco níveis** (`src/hero/heat.js`): *Burn* só queima; *Cut* é a de sempre e a padrão; *Melt* derrete a rocha em valas e poças de lava, que escorre ladeira abaixo; *Vaporize* corta 34 m e não deixa nada dos vivos; *Split worlds* corta até o fundo do mundo e corre sozinha até o horizonte. Nesse nível, olhar para um planeta ou lua no céu o parte em dois. Num planeta do infinito, segurar no chão faz o corte dar a volta e o mundo sob os pés se quebra, com aviso antes. No espaço, o avatar corta mirando. Na caixa de papelão o corte para na parede: a caixa aguenta.
  - O corte de um planeta é um anel que cresce dos dois lados do ponto tocado (`src/cosmos/seam.js`, só números). Soltar cedo fecha a ferida. Fechado o anel, as metades se afastam, esfarelam e viram os mesmos destroços do "Shatter it".
  - Cortes largos usam o pincel `gash`, que baixa o terreno em linha reta com paredes íngremes. Não gastam a lista de buracos e aparecem de longe. O fundo com lava fica seco mesmo abaixo do nível do mar.
- **Thunderclap** no lugar do Stagger (`src/hero/clap.js`): um anel corre pelo chão e derruba todos quando passa por eles, de 48 a 185 m; o trovão vai na direção do olhar, de 130 a 560 m, e fura a montanha que estiver na frente.

## O que entra
- **Música** (`src/audio/score.js` compõe, `music.js` toca). Tudo sintetizado, sem arquivos. A caixa de música toca o tema do jogo; cada mundo tem o seu próprio motivo, tirado da semente. Os climas são porão, dia e noite de cima, campo, vila, subterrâneo, perigo, guerra, oficina, espaço e fim de um mundo. Entre uma peça e outra há silêncio, para se ouvir o ambiente. Volume separado.
- **Primeiros passos** (`src/ui/guide.js`): um cartão com um passo de cada vez, que se cumpre fazendo, para deus, avatar, mortal, espaço e oficina. Aponta o botão certo, fala a língua do aparelho (toque ou teclado), pode ser pulado e refeito nas configurações.
- **Handbook**: tudo o que se pode fazer, em páginas curtas, no menu e nas configurações.
- **Equilíbrio**: medir séculos de história em vários mundos e a primeira semana de um mortal; ajustar o que sair da curva; escolha de dificuldade para a vida mortal (Gentle, Fair, Harsh).
- **Desempenho**: medir carga, memória ao abrir e fechar mundos, custo por quadro no Low com o processador 4 vezes mais lento; quando baixar a resolução não basta, o jogo passa a cortar detalhes sozinho.
- **Acabamento**: memória de vídeo tomada pelo aparelho (o jogo salva e oferece reabrir), escuridão sob cavernas ainda não montadas no lugar do céu, a lista final abaixo, a opção de tremor da tela e o que aparecer nas verificações.

## Decisões tomadas ao construir
- O nível da visão de calor volta ao *Cut* a cada visita, para ninguém partir um planeta sem querer; *Split worlds* explica o que faz na primeira vez.
- No espaço a visão de calor é sempre a mais forte: as outras não alcançam. O sol-lâmpada também apaga se for olhado por uns dois segundos, e pode ser religado pela corda.
- Crianças continuam a salvo de todos os níveis: são encontradas ao lado do corte.
- Quebrar um planeta não tem volta (o *Undo* só vale para o terreno). As luas de um planeta quebrado continuam em órbita, e os destroços ficam no céu delas.
- O corte que dá a volta leva uns 10 segundos em qualquer planeta, e avisa aos 22%.
- Impérios sem rival se cansam depois de 25 anos e as cidades se rebelam. Antes, em mundos pequenos, um reino só podia mandar em tudo por 310 anos; medido em seis mundos, o máximo agora fica perto de 120.
- A dificuldade muda dano, fome, cura e a distância em que caçadores notam alguém. Preços e tarefas não mudam. Quem já vivia continua no *Fair*, e dá para trocar nas configurações.
- A música é composta por regras (escala do mundo, quatro frases, a melodia pousa no acorde) e tocada com osciladores. Não há como eu ouvir: conferi volume, afinação e quantidade de vozes por medição.
- Os primeiros passos aparecem para todos, também para quem já tinha caixas, e um toque no X dispensa cada capítulo.

# Lista final (Etapa 8)

Acertos pequenos, combinados para o fim:
- ~~Grama e arbustos nascem no ar sobre ravinas e bocas de caverna.~~ Resolvido na Etapa 2: a checagem de chão firme das vilas serviu também às plantas.
- ~~Pontinhos de sombra quando a luz está muito rasante.~~ Procurados na Etapa 8 ao amanhecer e ao entardecer, em campo e em montanha com neve: não aparecem mais.
- ~~A mesma caixa aberta em duas abas fica com o último save.~~ Resolvido na Etapa 8: só uma aba tem a chave de cada caixa (`src/save/lock.js`).


# Versão 1.1

Pedidos do jogador depois da 1.0, na ordem em que foram feitos:
- **Bichos perto da água** (`src/life/crowd.js`): giravam porque o caminho e o desvio brigavam a cada quadro. Agora escolhem um lado e o seguem, e desistem com calma. Caçadores não freiam mais diante da presa.
- **Terreno mais rápido** (`src/terrain/tile.js`, `manager.js`): a rocha de cada quadrado perto fica na memória, e um buraco só muda as células que toca. Quadrados cavados vêm primeiro e sem plantas; grama, árvores e minério seguem quando as mãos descansam. Uma linha de trabalho fica livre enquanto alguém mexe na terra.
- **Grande onda** (`src/god/surge.js`): era uma ondulação de 4 a 8 m que só saía perto do mar. Agora é uma parede de água reta, de 9 m para cima, que vem do mar mais próximo, passa pelo ponto apontado e deixa a terra alagada por uns segundos. Sem mar, brota do chão.
- **Perto demais** (`src/hero/crush.js`): soco carregado, Thunderclap e pouso forte estouram quem está a poucos metros. Crianças são só empurradas e caem sem se ferir.
- **Barreira do som** (`src/hero/boom.js`): névoa antes, cone, três anéis, estalo duplo e uma onda no chão. A super velocidade agora chega a Mach 1,4 e também rompe a barreira.
- **Tochas** (`src/mortal/torch.js`): no chão ou na parede para onde se olha, até 400 por mundo. O cenário passou a aceitar oito luzes de fogo em vez de quatro.
- **Avatar como mortal** (`src/mortal/soul.js`): há uma pessoa dentro do avatar, com bolsa, habilidades, feitiços, laços e bichos, salva com a aparência dele. A opção *Hands* na barra de poderes usa as mesmas mãos do mortal. Não sente fome, não se cansa e não morre; a mana volta depressa e os golpes valem por quatro.
- **Mãos em primeira pessoa** (`src/hero/grasp.js`, `src/render/grip.js`): malha própria com cinco dedos, pose por números para cada ato, e a ferramenta tirada do corpo que já existia. São desenhadas na frente de tudo, então parede nenhuma as corta.
- **Mundos fatiados** (`src/cosmos/seam.js`, `pieces.js`, `canyon.js`): quem corta vê um disco, e a linha desenhada nele é o fio de uma lâmina que segue a linha de visão até o outro lado. Um mapa de 96 x 96 pontos diz de que lado cada ponto está; as paredes internas saem da própria linha. Os pedaços se afastam 17% do raio e ficam. O corte feito do chão usa o traço desenhado ali e dá a volta.
- **Telas menores** (`src/ui/style.css`): o que se usa pouco foi para um menu de três linhas. Em telas com menos de 560 px de altura ou 640 px de largura os ícones têm 36 px, com área de toque maior que o desenho, e as ferramentas só mostram a figura.

## Decisões tomadas ao construir
- Mundo fatiado não some do save e aceita pouso. Só o quarto corte, ou o "Shatter it" do deus, o desfaz de vez.
- Um risco curto cicatriza; passando da metade do disco, o corte termina sozinho. Olhar parado corta de cima a baixo.
- Vilas no caminho do corte são perdidas quando alguém pousa pela primeira vez depois dele.
- O avatar não é caçado por bichos selvagens, mas bandidos e guardiões atacam, sem efeito.
- As mãos do avatar não abrem portão entre mundos: ele voa.

# Versão 1.1.1

Correções pedidas depois da 1.1:
- **Pessoas presas ou girando** (`src/life/ways.js`): cada casa era um círculo que empurrava, e muitos destinos ficavam dentro dele. Em nove vilas, 39% dos trajetos travavam. Agora cada vila tem um mapa de quadrados de um metro com casas, muros, água, buracos e desníveis, e todos andam pelo menor caminho. Na mesma simulação, nenhum trajeto trava. O chão é lido aos poucos, poucas linhas por quadro, e as casas são postas por cima quando mudam.
- **Planta das construções** (`src/build/foot.js`): uma lista só, conferida por teste contra o que é desenhado, serve ao corpo do jogador, à câmera, às pessoas e às portas.
- **Cercas e muros** (`src/life/ring.js`): contorno em 90 direções em volta das casas, puxado para dentro até achar chão firme, sem cortar plantações. Rua, estrada e ponte passam por um portão. Onde não há por onde, o muro para. Um golpe forte abre uma brecha, consertada em uma estação.
- **Estradas** (`src/life/marks.js`): saem da vila por uma rua, e não por dentro das casas. Onde o chão falta, há ponte de margem a margem. Se o terreno de uma estrada muda, ela se refaz na virada do ano.
- **Pontes e cais** (`src/life/decks.js`): têm piso. Quem vem da margem anda por cima, quem está embaixo continua embaixo. Caravanas e exércitos viajam pelas estradas, fazem curva em coluna e apertam as fileiras na ponte.
- **Obras** (`BUILD_V` em `src/render/shaders.js`): a casa que sobe é cortada na altura das paredes, em vez de achatada, com andaime em volta. Só as casas em obra usam esse material, que é mais caro.
- **Modelos fechados** (`src/build/models.js`): poço, ruínas, forte visto de longe, barcos, carroça e beirais tinham faces abertas. Um teste procura faces abertas e sobrepostas em todos os modelos.
- **Porão**: a galáxia era desenhada sempre no centro da tela; agora acompanha a caixa dela. As setas voltaram cada uma ao seu lado nas telas de toque.

# Versão 1.1.2

- **Soco**: um toque (menos de um terço da carga) só derruba e lança a poucos passos, e tomba árvores. Ninguém morre disso e o chão fica inteiro, mesmo em voo rápido. Estourar e abrir cratera pedem carga.
- **Thunderclap em quatro forças** (`force` em `src/hero/clap.js`): o toque estoura a cabeça de quem está ao lado; com pouca carga cava uma concha rasa e leva a metade de cima do corpo; com meia carga o buraco se abre em cone; com carga total tudo no alcance estoura e o cone segue por 420 m, até 36 m de raio.
- **Corpo pela metade** (`rend` em `src/life/remains.js`): um plano no pescoço ou na cintura separa o que estoura do que cai inteiro.

# Etapa 10 — Indoors & Citizens (1.2)

## Interiores (`src/inside/`)
- **Um bolso na rocha.** O interior fica escavado bem abaixo da própria construção. O mundo responde pela densidade dele (`world.indoor`), então corpo, câmera, lutas, conversas, luzes e pedaços funcionam como nas criptas. Lá dentro não se desenha nem céu nem terreno.
- **Planta** (`plan.js`): dado puro, tirado do tipo da construção, do estilo do povo, da era e da semente. Cômodos retangulares, portas entre eles, escadas em rampa, móveis encostados nas paredes ou no meio, sem fechar caminho nenhum. A porta da rua fica em z = 0 e a casa cresce para -z.
- **Móveis** (`kit.js`): uma lista só, com tamanho, uso, luz e custo, serve às casas do povo e à do jogador.
- **Quem está em casa**: os moradores daquela casa. À noite todos; de dia, quem não aparece na rua. Cada um vai aos lugares que a hora pede: cama, mesa, lareira, oficina, altar.
- **Portas**: casas abertas de dia, trancadas à noite para estranhos. Forçar a porta e tirar o que é dos outros são crimes quando alguém vê.
- **Avatar**: dentro de casa usa só as mãos.

## Cidadania
- Governante, ancião ou guarda aceitam quem é bem visto, quem já cumpriu três tarefas no reino ou quem paga. Cidadão compra terreno, tem desconto, paga imposto por ano e pode ser chamado à guerra. Crimes graves expulsam.

## Casa própria
- Terreno comprado no lugar de uma casa da vila. Obra com materiais ou com construtores pagos. Quatro níveis; o lado de fora acompanha.
- Móveis escolhidos numa lista, com prévia, giro e encaixe de 25 cm. Cama, baú, bancada e lareira funcionam.
- Se a casa cai, o que havia nela fica num baú nos escombros.

## Decisões da 1.2
- **Por que um bolso sob o chão do mundo:** corpo, câmera, lutas, luz, sangue e flechas já perguntam ao mundo "aqui é sólido?". A casa só responde no lugar dele. Ela fica 90 m abaixo do fundo do mundo, não entra no que é salvo e nunca aparece de fora.
- **O interior nasce do tipo, do nível e da semente da construção.** A mesma casa é sempre igual, e uma casa que sobe de nível muda por dentro também.
- **Móveis são colocados com regra, não no acaso:** cada peça só fica se todas as portas, escadas e lugares de uso continuarem ao alcance. O teste anda com o corpo por todos os cômodos.
- **Moradores são os mesmos da rua.** Quem está fora quando se entra não está em casa. Mortos pelo jogador não voltam.
- **Cidadania vale por mundo**, como amigos e dívidas. Quem nasce numa vila já é do reino dela.
- **A casa é da caixa, não da vida.** A próxima vida a encontra como estava. No máximo quatro por caixa, uma por vila.
- **Terreno** é um lugar do plano da vila que ninguém ocupou, então nenhuma casa do povo sai do lugar.
- **Crianças** nunca são feridas por golpes. Só correm.
- **Limites:** nenhum interior passa de 45 desenhos e cerca de 25 mil triângulos.

# Versão 1.2.1
- **Câmera tremendo perto de parede e teto.** O braço da câmera crescia a cada quadro e a parte livre era medida em passos cujo tamanho dependia do próprio braço, então ele encurtava e crescia sem parar. Agora (`src/hero/arm.js`) a linha medida é sempre a mesma, da cabeça até onde a câmera quer ficar, com o ponto de parada achado por bisseção. Encurta na hora, volta devagar. Quem encosta numa parede não conta como dentro dela.

# Etapa 11 — Industrial & Modern (1.3)

## Eras
- **Industrial** aos 700 pontos de saber (por volta do ano 560) e **Moderna** aos 1050 (por volta do 800). Cada campo alimenta mais gente, então as cidades chegam a três vezes o tamanho.
- Na criação da caixa escolhe-se em que era os povos começam. **Inspire** também leva a elas.

## Cidade
- O centro antigo fica onde está; suas casas são refeitas uma a uma no estilo novo. Igreja, castelo, moinho e salão continuam antigos.
- **Bairro novo** (`src/life/district.js`), guardado em `t.far`: uma ou duas avenidas em anel além das últimas casas, com casas dos dois lados e lotes grandes para fábrica, escola, hospital, usina e prédios. Só em chão firme e plano. Campos no caminho somem.
- **Estação** na beira da cidade. **Porto** no mar mais próximo, quando o cais antigo fica num rio ou lago raso; uma rua leva até ele.
- **Aeroporto** nas capitais e nas cidades com mais de 160 habitantes. A pista (116 m, inclinação de até 6%) só é escolhida quando faz falta, longe de trilhos, estradas, casas e campos que já existem; o que vem depois desvia dela. Caixas pequenas (512 m) não têm espaço para pistas.

## Ligações
- **Trilhos** entre cidades que já têm estrada. O traçado contorna as cidades, é suavizado e nunca sobe mais que 10%: onde o chão some, vira viaduto.
- **Estradas** viram calçamento e depois asfalto.
- **Navios** seguem só por água funda, longe da margem, entre portos do mesmo mar.
- Trens, carros, navios e aviões andam por esses caminhos o tempo todo, com posição dada pelo relógio, sem guardar nada.

## Mundo
- Quem está ligado aprende mais rápido com quem está na frente. Povos se misturam: parte dos moradores tem outra origem.
- **Liga mundial** quando três reinos chegam à era moderna. Membros brigam menos. Mas guerra na era industrial puxa os aliados dos dois lados.

## Jogador
- **Veículos:** carro, trem com destino à escolha, navio a vapor e avião.
- **Armas de fogo:** pistola, revólver, rifle e espingarda, com munição. Compradas ou feitas. Não ferem crianças.
- Todo prédio novo tem interior, e a casa própria ganha mais dois níveis nessas eras.

# Ajustes antes da etapa 12
- **Água e buracos** (`src/world/pools.js`): um rio acaba onde seu leito sumiu, e cai em cascata pela borda. Um buraco ligado a um rio ou lago enche até a borda mais baixa, com no máximo 12 mil m³. O cálculo vem em fatias de 3 ms, um instante depois da escavação, e entra no mesmo passo de desfazer. Caixas antigas são revistas ao abrir.
- **Thunderclap:** depois do primeiro anel, um segundo (1,9 s). No topo: cone de 860 m, nuvens abertas ao meio por 55 s (`src/render/gap.js`) e, entre 240 e 900 m, todos surdos e atordoados por 26 s.
- **Ragdoll** (`src/life/doll.js`): o esqueleto vira pontos e hastes, com peso, chão e um resto de tônus. Vale para pessoas e bichos. `dolls.js` escolhe quem é simulado: 12 corpos ao mesmo tempo no Low, 26 no Medium, 44 no High. Quem parou não custa nada.
- **Mira por cima do ombro** (`src/hero/sight.js`): se a linha da câmera acaba ao lado ou atrás da cabeça, os próprios olhos miram. Casas contam pelas paredes reais, não por um círculo.

# Etapa 12 — Archaen (1.4)

## Raças
- `src/life/races.js` descreve cada raça em dados: tamanho das vilas, força, voo, modo de vida. Uma cultura pode ter uma raça; as seis culturas humanas não mudam. O próximo povo é uma linha em `races.js` e uma cultura em `names.js`.

## Vilas
- De 3 a 6 famílias, em lugares altos, longe das cidades. Cada vila é seu próprio clã: sem reino maior, estradas, guerras, liga ou eras.
- Quando há famílias demais, uma parte voa para fundar outra vila. Cada tamanho de caixa comporta um número pequeno delas.
- Quase não negociam: às vezes alguém desce a uma cidade vizinha. Exércitos que sobem até lá voltam sem armas.

## Corpo
- Humano com marcas: olhos que brilham de leve, sardas como estrelas, cabelos brancos, azuis, violeta ou verde-água.
- Voam sem romper a barreira do som, correm muito rápido, carregam pedras e troncos e resistem a golpes que matariam um humano. Sem visão de calor nem outros poderes.

## Surgimento
- Mundos novos podem nascer com eles. Caixas antigas os recebem pela ferramenta **People**, que ganha a escolha da raça, ou por migração na caixa infinita, onde famílias trocam de planeta.

## Jogar como um
- Escolha da raça ao nascer, ou assumir a vida de um que já existe. Voo e força gastam fôlego e fome. Ainda se fere e morre.
- Na caixa infinita, quem sobe até o ar acabar escolhe outro planeta do mesmo sistema.

## O que ficou decidido na construção
- **Fôlego:** cerca de 95 s de voo de cruzeiro (até 16 m/s) ou 33 s a toda (58 m/s). Sem fôlego, cai. Queda até 40 m/s não machuca; bater numa montanha a mais de 22 m/s, sim.
- **Resistência:** o jogador sente 30% de cada golpe. Os NPCs têm 4,5 vezes a vida de um humano, e um golpe que estouraria um humano só os derruba na primeira vez.
- **Força:** de mãos vazias, arranca árvores e levanta pedras, anda mais devagar com elas e as arremessa. Quem destrói casas assim responde pelo crime.
- **Casas:** torres redondas com uma beirada e porta no alto, um andar de quartos e uma sala com telescópio. No centro, uma fogueira; perto, um círculo de pedras onde alguns flutuam à noite.
- **Convivência:** humanos não podem morar na vila. Quem é da raça entra sem pagar, e lá não há imposto.
- **Caixa nova:** a opção *Archaen* vem ligada. Na infinita, o primeiro mundo sempre os tem e cerca de 30% dos outros com vida também.

# Etapa 13 — Fôlego, cidade própria e filhos (1.5)

## Botões no celular
- O navegador não gera o evento `click` para o segundo dedo na tela. `src/ui/taps.js` escuta os toques no documento inteiro e aciona o botão quando mais de um dedo está na tela. Vale para tudo que for criado depois, sem código por botão.

## Fôlego
- Perícia nova em `items.js`. Correr dá a maior parte da experiência; nadar, lutar, cortar e cavar dão um pouco. Cada nível aumenta a reserva em 1,5%.
- Archaen têm 60% a mais de fôlego e se recuperam mais depressa. No nível 0 chegam a 58 m/s no ar; no 50, a 343 m/s (Mach 1) no ar e 456 km/h no chão.
- O regulador é o mesmo do semideus, num botão no canto superior esquerdo. Só aparece para quem tem velocidade para regular.
- A essa velocidade, quem estiver no caminho é arremessado. Crianças só são empurradas.

## Troncos
- A árvore arrancada quebra ao bater no chão, em `src/mortal/drops.js`, e deixa toras e gravetos conforme o tamanho. Pega-se andando por cima.

## Cidade própria
- `src/life/claim.js` tem as regras. A bandeira pede chão seco e plano, fora das fronteiras de outros reinos. Perto de uma cidade sua ela a expande (até 6 bandeiras); mais longe, funda outra.
- O reino do jogador (`k.led`) não declara guerra, não funda cidades e não vira ruína sozinho. O jogador recebe a renda do ano em vez de pagar imposto.
- Ao partir, o mais velho assume e o reino volta a se governar. Sem ninguém, a cidade vira ruínas.
- Na morte, assume o filho adulto mais velho do jogador; se não houver, o mais velho da cidade.

## Filhos
- `src/mortal/kin.js` guarda a família. Os filhos são moradores comuns, com números a partir de 9000: têm casa, rotina, escola, conversa e ofício. Crescem seis vezes mais rápido que o mundo e ficam adultos em 3 anos.
- Os filhos do semideus herdam de 0 a 2 poderes: força, voo, velocidade, visão de calor, mente, Thunderclap, raio e terra. Cerca de 12% não herdam nenhum. O primeiro aparece aos 6 anos, o segundo aos 10.
- Quem herdou pode passar adiante: cada poder tem 50% de chance de seguir para o filho.
- Ao lado do jogador, o filho adulto usa os poderes contra quem ameaça. Quem joga como ele paga cada poder com fôlego e alcança só uma parte da força do semideus.
- Crianças continuam sem poder ser feridas.

# Etapa 14 — A mão que fecha (1.6)

- Com algo na telecinese, segurar **R** (ou o botão novo no celular) esmaga aos poucos. As regras e as formas estão em `src/hero/squeeze.js`, e a ligação com o jogo em `src/hero/clutch.js`.
- **Rocha:** a partir de cerca de 30% vira uma lança. **Árvore:** a copa se dobra sobre o tronco e vira uma estaca. **Casa:** amassa até virar um bloco pesado. **Seres vivos:** encolhem e estouram no fim. A mão não fecha em crianças.
- Ao soltar R, a forma fica. No fim explode, com onda de choque.
- **Lança arremessada:** voa quase reta, abre um túnel e atravessa casas, árvores e pessoas. Vai de 12 a 95 m de rocha, conforme a pressão. Quando perde a força, fica cravada.
- **Planetas e luas:** `src/cosmos/clench.js`. O anel da mira enche duas vezes: na primeira o mundo racha, e só no fim da segunda, a potência máxima, ele implode e se despedaça. Leva cerca de 7 s num planeta, menos numa lua e mais num gigante gasoso. Soltando antes, ele se recupera. Funciona do espaço e do chão de um mundo vizinho.
- **Herdeiros** do semideus com o poder Mind chegam a 70%: fazem a lança, mas não a explosão nem planetas. Esmagar gasta mais fôlego.

# Etapa 15 — Dragões (1.7)

## Corpos
- `src/creatures/dragons.js` tem as formas, as cores e as medidas. São genomas comuns, montados por `body.js`: por isso retratos, oficina, bonecos de pano e corpos partidos funcionam sem código próprio.

| Corpo | Comprimento | Anda | Voa | Elementos | Vida |
|---|---|---|---|---|---|
| Drake | 5 m | 15 m/s | não | terra, plantas | 300 |
| Wyvern | 7 m | 9 m/s | 24 m/s | água, ar | 360 |
| Dragon | 10 m | 12 m/s | 24 m/s | fogo, terra, plantas | 680 |
| Lung dragon | 16 m | 8 m/s | 29 m/s | ar, água, plantas | 520 |
| Hydra | 10 m | 9 m/s | não, nada | três dos cinco | 760 |
| Basilisk | 13 m | 10 m/s | não | terra, água, plantas, fogo | 720 |

- `body.js` ganhou pescoços e cabeças extras, segundo par de olhos, pernas presas em qualquer osso, asa de couro com dedos articulados (fecha como leque) e asa que serve de pata.
- `pose.js` mistura a pose de chão e a de voo pela altura (`air`, 0 a 1). O Lung não bate nada: uma onda percorre a cauda, o corpo e o pescoço.
- Luz, Sombra e Plasma têm cores próprias em qualquer corpo, menos na Hydra. Entre os selvagens, 3,5% nascem assim.
- Corpos longos são uma corrente de colunas (`src/life/beads.js`), para que espada, flecha, bala, mira e sopro acertem a cabeça e a cauda, não só o meio.

## No mundo
- `src/life/brood.js`: cada dragão é um bando de um só, com ninho, pelagem e elemento. Uma caixa média tem até 4, no máximo dois por espécie. Eles não morrem de fome; quase nunca nasce outro.
- O sorteio é próprio, então uma caixa sem dragões é idêntica à que seria antes.
- **Ataques:** de 9 a 22 anos de intervalo no mundo inteiro, só os que voam. Longe da câmera o resultado é sorteado; as pessoas às vezes o matam, mais nas eras com pólvora. Perto dela, ele voa sobre a cidade, sopra em gente e casas, e guardas atiram.
- Nos planetas da caixa infinita, dois em cada cinco mundos verdes têm dragões, e o primeiro sempre.

## Perto da câmera
- `src/life/wyrm.js`: descansa, decola, circula, caça do ar e pousa. Avisa antes de lutar; quem anda agachado ou fica parado é notado bem mais tarde. Com menos de 22% da vida, foge para o ninho.
- `src/life/breath.js`: os oito sopros. Ele puxa o ar por meio segundo antes, e essa é a hora de desviar.

| Elemento | Sopro | Efeito |
|---|---|---|
| Ar | vendaval | pouco dano, arremessa |
| Água | jato | empurra |
| Plantas | espinhos | prende os pés |
| Terra | cascalho | dano alto, empurra pouco |
| Fogo | chamas | incendeia |
| Luz | raio | alcance maior, ofusca |
| Sombra | trevas | cura o dragão, rouba fôlego |
| Plasma | raios | salta para outros, trava |

- Crianças só fogem: nenhum sopro as fere.

## Domar e montar
- `src/mortal/tamer.js`: de 2 a 4 pedaços de carne ou peixe por refeição, de 5 a 9 refeições. Menos quando está ferido, a comida é boa ou a perícia de caça é alta. Só aceita calmo ou com menos de metade da vida.
- Montado, um pulo decola. O botão direito (ou a chama no celular) sopra para onde se olha. Queimar gente com ele é crime como qualquer outro.
- Missões podem pedir a morte de um dragão. Domá-lo também conta.

# Etapa 16 — Azhurans (1.8)

## Som refeito
- **Problema:** o som era sintetizado ao vivo, com 54 a 112 peças novas por segundo na thread de áudio e a menor reserva que o navegador dá. Num celular ocupado com o 3D ela atrasava, e o som cortava e arranhava. O volume não estourava (pico de 0,84).
- **Solução:** o mesmo princípio de Ring of The Beakeds, do Água-Tinta e do Compositor 16-bit. Tudo é onda pronta, calculada antes por um worker só do som (`src/worker/sounds.js`), a 32 kHz. O contexto é aberto para reprodução (`latencyHint`), com cola, limitador e borda suave no fim.
- As ondas não têm harmônicos acima de metade da taxa, os laços emendam sem costura e a música chega em partes de 4 s, com 9 s de folga.
- Medido na mesma cena de luta: de 112 para 18 peças por segundo e de 71 para 19 ms de processamento por segundo, com o mesmo volume médio (0,103 contra 0,112).
- Ajuste **Does the sound crackle?**: guarda mais áudio pronto (0,25 s) para aparelhos que ainda falharem.

## Nascimento (`src/life/azhuran.js`)
- Um número por pessoa decide tudo: chifres, elementos, corpo de dragão, cor, cauda e asas. Em 100 mil sorteios nenhuma regra é quebrada.
- 2 a 4 chifres: 74%. 5 a 7: 21%. 8 a 10: 4,6%. 11: 0,3%, ou 60% entre filhos da realeza. O ofício vem da classe.
- Luz, Sombra e Plasma somam 1,5% e vêm sempre sozinhos. Hydra só com três elementos, em um de cada quatro casos.
- 1 chifre não sai do sorteio comum: `life.chosen` guarda no máximo um por elemento. O lugar só reabre 5 anos depois da morte.

## Corpo (`src/creatures/azhuran.js`)
- O corpo humano mais doze ossos: quatro da cauda e quatro de cada asa. Pele e cabelo são os dos humanos, sem escama.
- Chifres em pares, um no meio para números ímpares, um sozinho para os escolhidos, onze retos em volta da testa.
- A máscara de roupas está cheia, então chifres, caudas e asas usam os lugares de chapéus e armas de fogo, que esse povo não usa. O corpo do jogador é montado sob medida.
- A pele da asa já tem a cor do dragão (quinta cor por instância, em `a1.w`).

## Reinos (`src/life/court.js`, `life.js`, `races.js`)
- `apart` continua sendo só dos Archaen. `social()` diz quem participa de estradas, comércio e guerra; `rails()`, quem recebe trem, fábrica, carro e poste.
- `crag()` procura alturas e mede ali mesmo se cabe uma cidade com palácio.
- Só 11 chifres reinam. Sem herdeiro, regência de uma casa nobre até achar um. Cada pessoa da corte tem uma porta fixa na capital (0 a 17), para ser reencontrada.
- Força na guerra: 1,35 por soldado e mais 35% por escolhido adulto. Em dez mundos de 300 anos ficam com 14% a 40% do povo.
- Quem é vivido pelo jogador não morre de velhice na simulação nem se encontra no trono. Quem assume a vida de alguém muito velho ganha de 4 a 8 anos (`upto`), cerca de 6 a 13 horas de jogo. Quando a vida acaba, o trono ou o chifre passa adiante.

## Arquitetura (`src/build/azhuran.js`)
- Treze prédios em quatro fases para as sete eras. Plataformas e varandas são usadas de verdade por quem voa.
- Interiores novos: sala com fogo e quarto da varanda, berçário, templo com um cristal por elemento. Paredes de pedra escura em quatro níveis (`LOOKS.azhur`). Um teste passa por todos os povos, prédios e eras e exige cores, título, gente e horário.

## Perto da câmera (`src/life/hornfolk.js`)
- Na outra forma o agente vira um animal do tipo do seu dragão e usa voo, luta e sopro que já existiam. Volta sempre a ser pessoa, e morre como pessoa.
- No máximo 3 (Low) ou 5 transformados por vez, mais um em luta. Crianças não podem ser feridas em nenhuma forma. O sopro de um guarda poupa a cidade dele.

## Cidades na rocha (`src/world/undercity.js`, `src/life/burrow.js`)
- A cidade traz a própria rede de caminhos, retas no meio dos túneis, então ninguém procura rota: mais de 99% dos trajetos chegam ao fim.
- `digCities()` procura uma vez por capital, num raio de cerca de 100 m, duas medidas e seis profundidades. Onde a rocha é fina, o reino fica sem.
- Os moradores são as mesmas pessoas da cidade de cima, vistas aqui enquanto o jogador está embaixo.
- Veios de minério não aparecem nas salas. Em salas fechadas a superfície deixa de ser desenhada, o que tira uns 80 mil triângulos (também em salões e criptas): no Low, de 295 para cerca de 180 mil na caverna.

# Etapa 17 — Sangue de dragão (1.9)

## Três ajustes antes da etapa
- **Fogo de perto:** `src/render/flames.js` desenha línguas de fogo sobre o que queima (grama, árvores, casas, corpos, tochas, fogueiras). Entre 48 e 72 m elas dão lugar às partículas antigas. `src/life/blaze.js` guarda há quanto tempo cada lugar queima, e os shaders escurecem e abrem brasas no que está em chamas.
- **Implosão:** `src/render/lens.js` dobra a imagem final em volta de até 8 pontos, com um miolo escuro. O que está na mão da telecinese grava alfa 0 para não ser dobrado junto.
- **Lança de terra:** `src/hero/spear.js` calcula o lançamento que chega ao ponto mirado, com a ponta para a frente. Atravessa paredões de que consegue sair, fica fincada no resto e impala até quatro corpos. Crianças não são tocadas.
- **Partículas:** folhas, gotas, chuva e faíscas têm forma própria em vez de quadrados.

## Nascimento (`src/ui/birth.js`, `wanderer` em `src/life/court.js`)
- O sorteio é o do mundo. Uma chance em mil dá o chifre único, só se algum elemento estiver sem escolhido; enquanto essa vida durar, ninguém mais nasce com ele.
- Fechar a página não sorteia de novo.
- Quem assume uma vida recebe a prática nos elementos conforme a idade e a classe.

## Forma dragão (`src/mortal/form.js`, `dragon.js`)
- O corpo é um agente da multidão preso ao herói. Voo, sopro e pose são os de um dragão montado.
- Vida ×3, dano ×3, dor pela metade, esforço ×1,5, recuperação ×0,4. A vida é guardada como fração, então trocar de forma não cura.
- Tamanho de 0,66 (2 chifres) a 0,96 (11) do selvagem, 1,05 para um escolhido.
- Vida zero devolve à forma humana com 15%, e a forma só volta em 45 s. Um arquivo nunca guarda um dragão.
- `fits()` mede o espaço em volta. Dentro de casas não funciona.
- Humanos que não são azhurans correm de quem está nessa forma.

## Habilidades (`src/mortal/elements.js`, `src/life/arts.js`)
- `elements.js` só tem dados e regras: 40 habilidades, custo, teto por chifres, força e prática exigida.
- `arts.js` age no mundo e não sabe quem chama. Quem lança descreve a própria mão, quem poupa e o que significa um golpe seu. Por isso jogador e NPCs usam o mesmo código, e os testes rodam sem tela.
- Magia dos poços e habilidades do sangue são separadas e dividem a mana e a mão que lança (`hot`).

| Chifres | Alcance na árvore | Força | Mana |
|---|---|---|---|
| 2 a 3 | 2 | 0,6 a 0,75 | 40 a 45 |
| 4 a 5 | 3 | 0,9 a 1 | 50 a 55 |
| 6 a 8 | 4 | 1,2 a 1,6 | 60 a 70 |
| 9 a 11 | 5 | 1,9 a 2,6 | 75 a 85 |
| 1 | 5 | 4 | 110 |

## NPCs (`src/life/adept.js`)
- Sangue, classe e idade dizem o que cada um sabe. Quem trabalha no campo conhece só a primeira; dragões selvagens, duas do seu elemento que caibam num corpo daquele tamanho.
- Antes de cada uma há 0,55 s de aviso com brilho na mão ou na boca. Entre duas passam de 5 a 11 s, e só um começa a cada 0,6 s.
- Poupam a própria gente e quem só está por perto. Véu, espelho e corrente de ar ascendente são só do jogador.

# Etapa 18 — Domínio (2.0)

## As grandes habilidades (`src/life/mastery.js`)
- São a 4ª e a 5ª de cada elemento, em arquivo próprio pelo tamanho. São métodos de `ArtWorld` e seguem as mesmas regras de `arts.js`.
- Tudo o que tocam passa por `src/life/means.js`: funil, dobra da luz, terreno, lava, escuridão, objetos no chão, arma do jogador.
- **Terreno:** fenda, montanha e lava alteram o mundo de verdade, numa única etapa de desfazer. Só o jogador faz isso, e nunca dentro de uma cidade nem debaixo da terra. Na mão de um NPC a fenda é só desenhada, e ninguém mais usa a montanha.
- **Esporos:** quem respira fica com um inimigo novo entre os vizinhos por 1,6 s (`mad`). **Ímã:** `bare` são os segundos sem arma. **Santuário:** `rings`, consultado antes de qualquer golpe.
- **Eclipse:** escurece o céu; para quem chamou, os vivos brilham como nos supersentidos.

| Elemento | 4ª | 5ª |
|---|---|---|
| Ar | Vacuum | Cyclone |
| Água | Whirlpool | Great wave |
| Plantas | Spores | Living forest |
| Terra | Fissure | Mountain |
| Fogo | Wall of fire | Eruption |
| Luz | Sanctuary | Sunfall |
| Sombra | Grasp | Eclipse |
| Plasma | Magnet | Nova |

## Prática
- Degraus em 0, 3, 7, 12 e 18, e a forma pura em 22 (antes 0, 3, 8, 16 e 28). A quinta habilidade pede de 120 a 240 usos.
- Quem tem um chifre só aprende o seu elemento 1,6 vez mais depressa.

## Forma pura (`pureOf` em `elements.js`, `src/life/aura.js`, `pureMaterial` em `shaders.js`)
- Só para um chifre, na forma dragão, a partir do nível 22. É passiva.
- O corpo é o mesmo, pintado por outro programa: oito aparências, com pontos sólidos ou ausentes em vez de transparência, para não precisar ordenar nada. Custa uma chamada de desenho.
- Os cantos se movem por ruído calculado da posição, não da normal; por isso o corpo continua fechado.
- `aura.js` solta partículas, línguas de fogo e luz ao longo do corpo.
- Força ×1,4 além do ×1,4 da forma dragão, e cada habilidade tem um efeito próprio (`PURER`).
- Os escolhidos das cidades também a têm quando se transformam.

## Filhos (`childBlood` em `src/life/azhuran.js`, `src/mortal/kin.js`)
- Chifres: média dos pais com variação de até 2,4. Um escolhido conta como 9,5. Um chifre nunca é herdado, e 11 só quando um dos pais tem 11.
- Com um pai de outro povo, 68% dos chifres. Com o semideus, nada se perde.
- Elementos só dos pais. Luz, sombra e plasma passam em 34% dos casos e vêm sozinhos.
- O sangue fica no registro da criança. As de caixas antigas continuam como eram, sorteadas do número delas.

## Corte (`src/mortal/errands.js`)
- Cinco tarefas: prova de um elemento (ensina), duelo na forma dragão (às vezes com um amuleto), carta pelo ar com prazo, transformação para as crianças verem, conversa com um escolhido.
- Só em cidades dos azhurans e só de quem é da corte. Cada uma conta como duas para virar cidadão.

## Equilíbrio (`tests/balance2.test.mjs`)
- Medido numa arena sem tela: dano por mana contra um e contra cinco. Floresta viva, parede de fogo e ciclone baixaram; onda, redemoinho, fenda, montanha, erupção e garras de sombra subiram.
- Vida e força do dragão agora seguem o tamanho: 1 para sete chifres, 0,80 para dois, 1,16 para onze e 1,27 para um. A mordida passou o melhor aço, o que antes não acontecia.
- Sangue de fogo aquece, e um dragão sente menos frio.

# Correções depois da 2.0 (2.0.1)

## Distorção do espaço
- Existe só enquanto o botão de esmagar está apertado, na mão (`src/hero/clutch.js`) e em planetas (`src/cosmos/clench.js`). Ao soltar, some em um décimo de segundo (`Lenses.let`). Em planetas, "apertado" conta por quadro e não por tempo: em um celular lento um quadro dura mais do que qualquer margem em segundos. A explosão final não distorce nada.
- Nenhuma habilidade dos elementos usa mais o efeito. A transformação em dragão, que ainda o usava como provisório, ganhou uma animação própria (ver "Ajustes: animais, mapa e transformação").

## Faces que brigavam (z-fighting)
Medido na tela: o mesmo quadro parado, com o plano próximo movido um pouco. O que muda de cor está brigando. A cena `flicker` repete essa medição.

- **Causa 1, posições em `float32`.** Os shaders somavam a posição do mundo inteiro antes de olhar da câmera. A 7 km do centro sobram de 1 a 4 mm de erro, a mesma espessura das camadas de um quadro, de uma tela ou de uma roupa. Agora `roll(B, q)` em `shaders.js` mede tudo a partir do olho antes de somar.
- **Causa 2, camadas finas vistas de longe.** Molduras e vidros ficam de 13 a 22 mm à frente da parede, e o buffer de profundidade perde isso a partir de 80 a 150 m. `src/render/layers.js` descobre pela própria forma o que está na frente do quê, uma vez por modelo (28 ms para todos os prédios), e `lift()` puxa cada camada alguns passos para perto do olho, em qualquer distância.
- **Arrumação das salas:** móveis altos podiam parar na frente de quadros, espelhos e lousas, porque a regra comparava alturas erradas (`fitsIn` em `src/inside/plan.js`).

| A 9,5 km do centro | Antes | Depois |
|---|---|---|
| Casa moderna, 5 objetos | 18.240 pixels | 0 |
| Escritório, 5 objetos | 14.526 | 0 |
| Rua, 8 vistas de 45 a 230 m | 21.999 | 1.105, folhas de árvores distantes |

## Mira através das casas
- `Powers._along` procurava gente antes e só olhava as casas se não achasse ninguém, então a telecinese pegava quem estava atrás da parede. Agora uma parede na frente ganha. Quem está diante da casa, encostado nela ou no telhado continua sendo o alvo (`tests/sight.test.mjs`).

## Estações de fabricação
- Cada receita pertence a uma estação só (`STATIONS` e `recipesAt` em `src/mortal/items.js`), e a tela mostra apenas a lista da estação aberta.
- **Fogueira, lareira, fogão:** só comida. **Fornalha:** só barras. **Bigorna:** espadas, armaduras e ferramentas de metal, escudo de ferro, joias, armas de fogo e munição. **Bancada:** baú, barcos, couro, escudo de madeira, arco longo, poções, pólvora, veículos e a própria bigorna, além de tudo que a mão faz. **Mão** (tecla K): só o básico.
- A bigorna é feita na bancada com 4 barras de bronze ou 3 de ferro, mais 2 madeiras, então ninguém precisa de uma bigorna para ter a primeira.
- A ferraria da cidade, vista da rua, oferece bigorna, fornalha e bancada em abas separadas. Dentro dela, cada móvel abre a sua (`tests/stations.test.mjs`, cena `stations` do e2e).

## Corpos sobre o relevo (`src/creatures/lay.js`, `src/life/relief.js`)

**O problema.** `pose.js` move todos como se o mundo fosse um piso. A inclinação vinha de um único ponto à frente e girava o corpo em volta do quadril, mas os pés eram devolvidos a um plano horizontal invisível. A cauda não sabia do terreno. E o bicho que o jogador monta, ou em que se transforma, recebia inclinação zero (`_ride` em `src/mortal/hands.js`).

**Caminhos pensados**

| Caminho | A favor | Contra |
|---|---|---|
| Só alinhar o corpo inteiro à normal | Barato, simples | Corpo longo continua rígido: enterra a cabeça no vale e a cauda na encosta |
| Deformar a malha no shader pela altura do chão | Sem custo na CPU | Estica ossos e dentes, não dobra pernas, e golpes e ragdoll não saberiam da pose |
| **Dobrar a pose de piso sobre o relevo, osso por osso** (escolhido) | Vale para qualquer esqueleto e qualquer ação, e todos que usam os ossos veem a mesma pose | Custa CPU por bicho visível |

**Como funciona**
- A pose de piso diz o que cada parte *quer* fazer. O que nela está perto do chão continua perto do chão de verdade; o que ela carrega no alto fica com o corpo e só desvia. Por isso pastar, deitar, saltar e morder não precisaram de regra própria.
- **Tronco:** arfagem, rolagem e curva da coluna pelos apoios de trás, do meio e da frente. Desce até os pés alcançarem o chão, sobe se um pé pisa alto demais ou se a barriga encosta.
- **Cauda:** elo por elo, cada um segue o plano do chão embaixo dele. Na beira de um precipício ela segue reta, em vez de perseguir o fundo, e um apoio sobre um buraco não conta como apoio.
- **Pescoço e cabeça:** buscam o nível, e todas as juntas dividem o desvio.
- **Pés:** cada um vai ao chão que existe embaixo dele e se inclina com ele. A perna abre para o lado, e a articulação desliza um pouco dentro do corpo, como uma escápula.
- **Cada espécie do seu jeito, sem tabela.** `measure` lê da pele pronta: distância entre apoios, largura, altura da perna, espessura e a parte de baixo. Corpo longo e baixo deita na encosta, corpo alto e estreito fica em pé e as pernas compensam, quem anda em duas pernas mantém o equilíbrio. Nativos e bichos da oficina entram sozinhos.
- **O chão** é uma grade com o mesmo passo e os mesmos triângulos do terreno desenhado perto da câmera, então o pé pisa no que se vê. Cada altura é calculada uma vez e guardada; `Terrain.touch` avisa o que mudou. Pontes, água para quem nada e chão de caverna contam.
- `beads.js` usa a mesma grade: golpes, tiros e sopros acertam o corpo onde ele está.
- Quem está longe sente menos pontos, e quem não aparece na tela não custa nada.

**De quebra.** Correndo, pastando, deitando ou mordendo, corpos baixos já afundavam até em piso plano: o basilisco corria com 69% da altura dentro do chão. O limite agora é o solo, não a pose.

**O que fica de fora.** Pessoas seguem como antes. A navegação não mudou: o caminho e a posição do bicho são os mesmos. Mortos longe demais para o ragdoll ainda podem afundar. Tronco tem dois ossos, então num vale mais curto que ele o meio não encosta.

**Medido** em 60 pontos do mapa `x3` com montanhas em 0,9 e inclinação média de 0,30, parado e andando. Parte do corpo abaixo do chão e erro dos pés, em % da altura do bicho:

| | Corpo enterrado, p95 / máximo | | Pés fora do chão, p95 | |
|---|---|---|---|---|
| | Antes | Depois | Antes | Depois |
| Basilisco | 53 / 120 | 0 / 0 | 85 | 5 |
| Crocodilo | 41 / 80 | 0 / 0 | 94 | 2 |
| Hidra | 12 / 33 | 0 / 0 | 20 | 0 |
| Dragão | 0 / 19 | 0 / 0 | 17 | 1 |
| Cervo | 0 / 0 | 0 / 0 | 13 | 1 |

Os pés que restam no ar estão sobre bocas de caverna. Custo por bicho visível e por quadro, em Node: cervo de 3 para 15 µs, dragão de 5 para 23, basilisco de 5 para 29. Quem voa ou está fora da tela não paga nada, e quem fica parado não calcula alturas novas. Provas em `tests/land.test.mjs`, com todas as espécies, 4 mundos de nativos e bichos da oficina.

## Rochas de minério, geodos e solo

**Pedido.** Os minérios deixam de ficar encrustados no solo. Ficam em rochas que se sobressaem e soltam um pouco a cada batida da picareta certa, até se esgotar; aí a pedra se estilhaça e dá mais um pouco de minério e pedras. Podem ser achados nas cavernas ou cavando. Picaretas melhores abrem buracos um pouco maiores, a última quase do tamanho do jogador. Cristais vêm em geodos. As pedras da superfície se estilhaçam e somem. De 1 a 11 m o solo é marrom e quase nunca dá pedra; dali para baixo é cinza e dá pedra.

**Caminhos vistos**

| | A favor | Contra |
|---|---|---|
| Rochas dentro da malha do terreno, como os veios de antes | Nenhum desenho a mais | Não perdem pedaços nem se quebram sem refazer o quadrado inteiro |
| Rochas guardadas na caixa, uma a uma | Simples de ler | A caixa cresce com o mundo, e caixas antigas não teriam nenhuma |
| **Rochas que seguem da semente, e a caixa guarda só o que já foi batido** (escolhido) | Valem em caixas antigas e planetas, e quase não ocupam lugar | É preciso descobrir quais estão à vista |

**Como funciona**
- **Onde:** os veios são os de antes (`veinOf`), e cada um agora é um punhado de 4 a 8 rochas. Perto de uma caverna a rocha encosta na parede; longe, fica enterrada até um túnel chegar nela. A busca usa o terreno sem buracos (`World.grown`), então cavar nunca muda o lugar de uma rocha.
- **À vista:** 14 pontos na superfície dizem se há ar em volta. A que um túnel só roçou sai um pouco da parede, a que perde todo apoio cai até o piso, e uma explosão bem maior que uma picareta a destrói. De cima do chão só aparecem as que ficam perto de uma abertura.
- **Batida:** cada golpe solta de 1 a 3 unidades, de um total de 4 a 9. O que não cabe na bolsa fica na rocha. No fim ela se parte de verdade, com a mesma física dos troncos, e dá mais 1 a 3 de minério e 2 a 4 de pedra. Picareta fraca só avisa de qual precisa.
- **Geodo:** casca opaca com uma rachadura. Abre em dois tempos, virado para o lado livre, e só solta de 3 a 6 cristais quando quebra.
- **Pista:** quem cava ao lado de uma rocha escondida vê um brilho da cor do minério naquele lado da parede.
- **Pedras da superfície:** quebrada, a pedra conta como árvore derrubada que nunca volta. A caixa lembra as últimas 1500 árvores e pedras.
- **Solo:** `rocky` decide a cor e o que a picareta acha, com uma transição de cerca de 1 m em volta dos 11. Rocha nua recebe a luz do fogo com menos laranja, senão o cinza parecia terra à luz da tocha.

**Buracos.** Largura da abertura na parede, em metros. O jogador tem 1,8:

| Picareta | Antes | Agora |
|---|---|---|
| Pedra | 1,7 | 1,7 |
| Bronze | 1,9 | 2,0 |
| Ferro | 2,0 | 2,2 |
| Aço | 2,2 | 2,5 |

A primeira versão encolhia todos, até 1,1 na de pedra, para que a de aço ficasse quase do tamanho do jogador. O dono do jogo preferiu a de pedra como era e as seguintes um pouco maiores.

**De quebra.** Em túneis abaixo do nível do mar a mira batia numa água que não estava lá, e o golpe caía no próprio rosto. No inverno nevava dentro de túneis fechados.

**Medido.** Em 40 cavernas do mapa `x3`, 23 rochas em 24 m de cada uma. Em 200 túneis retos entre 6 e 32 m de fundo, de 1 a 3 rochas a cada 100 m com a picareta de bronze, e outras 2 a 5 que brilham atrás da parede. Achar o que está à vista custa de 0,02 a 0,23 ms por quadro em Node, no pior 3,6. No Low, visto de 12 m de altura, de 220 para 217 mil triângulos. Provas em `tests/ore.test.mjs` e `tests/lodes.test.mjs`, e no navegador em `mining`.

# Expansão de minérios

**Pedido.** Minérios novos e, com eles, armas, armaduras, arcos e acessórios; uma fonte de calor nova, a Calorisita; tempo para fundir e cozinhar; dois minérios máximos com poderes de noite e de dia; poços mágicos só para humanos. Feito em cinco etapas, cada uma testada pelo dono do jogo em uma página privada antes da seguinte.

**Respostas do dono do jogo.** Os metais antigos ganham o que faltava. O carvão derrete tudo, só que devagar. A Calorisita só explode na fornalha. A picareta de aço para no tungstênio, e a de tungstênio tira o resto. A qualidade do equipamento dos inimigos vem do tempo jogado no mundo, não do que o jogador tem.

## Minérios (`src/mortal/ore.js`, `src/render/lodes.js`)
- Os veios antigos ficam idênticos (assinatura fixa em `tests/ore.test.mjs`), então caixas salvas não mudam. Os 17 novos ocupam cerca de 30% das células que estavam vazias.
- Vesperita e Amanhesita são cristais que saem da rocha, têm luz própria e acendem a caverna. Essa luz é uma só, a da rocha acesa mais próxima, para não pesar.
- **Rochas que piscavam.** Em um poço aberto até o céu a altura escavada fazia o fundo contar como superfície. Agora vale a altura do terreno como cresceu.
- **Rochas que saltavam.** O lugar era recalculado a cada buraco. Agora vem do primeiro buraco que tocou a rocha; o que perde apoio cai aos poucos, com poeira e baque.

## Calor (`src/mortal/heat.js`, `src/ui/forge.js`, `src/mortal/blast.js`)
- O andamento segue do tempo que passou no mundo (`life.year`), então a fornalha trabalha sem ninguém olhando e continua depois de salvar. Fica em `book.works`.
- Pedras de cores diferentes somam calor (`n / quantas pede`) e somam risco (`n / quantas estilhaçam`). Abaixo do limite não há risco nenhum; acima dele, um sorteio a cada dez segundos, mais provável a cada pedra.
- Um uso é uma carga de cinco barras. O desgaste é a média por cor, para não ocupar mais lugares na bolsa.
- A explosão tem pavio de 1,9 s, para dar tempo de correr, um só clarão, e nunca tira o último pedaço de vida.

## Metais (`src/mortal/metals.js`, `src/mortal/edge.js`)
- Uma tabela gera as peças, e cada propriedade é um número com nome (`PERKS`) que soma entre arma, armadura e bracelete, com teto.
- O metal cabe em um número que cada corpo já mandava ao shader: arma + 32 × armadura + 1024 × bracelete. Nenhuma chamada de desenho a mais.
- O aço dava mais dano em todo golpe. Isso passava a forma de dragão, então vale só no golpe carregado.

## Cristais (`src/mortal/feats.js`)
- Seis poderes sobre o motor das artes (`ArtWorld`), que já sabia lidar com paredes, aliados e projéteis. Quem está em paz não é atingido, a não ser que se mire nele.
- Quem mira um pouco ao lado ou além de alguém quer dizer esse alguém (`_meant`), senão a luz caía no chão atrás do grupo.
- Fora da hora a peça perde o poder e parte da força, e ainda passa o aço.

## Inimigos (`src/mortal/outfit.js`)

| | Comum | Chefe |
|---|---|---|
| Gentil | até 1 peça | 1 ou 2 |
| Normal | 1 ou 2 | 2 ou 3 |
| Difícil | 2 ou 3 | 3 |

- A primeira versão seguia o equipamento do jogador. O dono do jogo preferiu o tempo jogado no mundo: bronze aos 20 min, aço em 1 h 30, tungstênio em 4 h 30, o melhor em 8 h. Só conta o tempo como mortal, somando todas as vidas, e fica em `book.played`.
- As propriedades valem contra o jogador do mesmo jeito. Parte da vida e da força cresce com o metal, para que uma luta continue sendo uma luta no fim do jogo.

## Poços (`src/mortal/recoil.js`, `src/creatures/skeleton.js`)
- Humanos aprendem como antes, e o avatar também, por ser deus. Os outros perdem um quarto da vida, nunca abaixo de 5%, e não aprendem nada. Quem já sabia um feitiço continua com ele.
- **Tempestade:** o corpo vira silhueta e os ossos aparecem por cima, com os chifres, a cauda e as asas de quem os tem. Pisca 2,6 vezes por segundo, abaixo do limite de 3 recomendado para quem é sensível a luz. A vista sai da primeira pessoa enquanto dura e depois volta.
- **Brasa** queima a garganta, **gelo** congela, **raiz** prende os pés, **estrela** escurece e gira a vista (sem giro com "The screen shakes" desligado). **Maré** é só água.


# Crônicas e legado

Os reinos passam a ter memória, e ela fica em lugares que se podem visitar: estantes, praças, bibliotecas e escolas de magia. Feito em cinco etapas, cada uma jogada e aprovada antes da seguinte.

**Respostas do dono do jogo.** Livros em inglês, como o jogo. Escola com graus e provas. Cinco magias novas por elemento, 42 no total.

## Livros (`src/books/`, `src/render/tome.js`, `src/ui/reader.js`)
- **Nada é salvo.** Um livro é um lugar e um número: a seed, a vila, a estante e o ano dizem título, autor e texto. O mesmo livro é sempre o mesmo, e com os anos sai da estante para dar lugar a outro.
- O livro é desenhado em uma tela própria, porque a do jogo tem pontos grandes demais para letras. A folha é uma malha que se curva, e a tela só redesenha quando algo se move.
- Quem começa com o mundo tem um passado inventado (`lore.js`), e todos os livros e estátuas daquele reino usam o mesmo.
- **Memória que falha (`fade.js`).** Uma cópia a cada 35 anos, mais ou menos, com um erro. Vila diferente, erro diferente. Desastres guardam só a data e a força, no máximo seis por vila.

## Reis lembrados (`src/life/memory.js`, `honour.js`, `src/build/statue.js`, `src/render/gallery.js`)
- Cada governo vira uma linha: nome, anos, jeito de governar e um renome calculado. Até 24 por reino.
- Estátuas em 12 modelos repetidos. Quadros são pinceladas em uma malha só por casa, então não custam chamadas de desenho.

## Bibliotecas e escolas (`src/life/halls.js`, `src/build/learned.js`, `src/build/academy.js`)
- Ficam em uma lista própria (`t.halls`), fora do plano da vila, e nunca usam os dados da vida. Um teste compara o mesmo mundo com e sem elas: as mesmas guerras, as mesmas casas nos mesmos lugares.
- Se a vila cresce para cima de uma, a casa ganha, e outra é erguida em outro lugar.
- Os seis cristais da torre têm um código de material só deles (`GEM`), para brilharem cada um na sua cor à noite. As janelas continuam da cor da lâmpada.

## Livros do jogador (`src/books/own.js`, `src/ui/quill.js`, `stacks.js`)
- Até 40 por caixa, 32 páginas cada. São registrados em `ITEMS` antes de a bolsa ser lida, senão sumiriam ao carregar.

## Escola de magia (`src/mortal/academy.js`, `mage.js`, `trials.js`, `src/life/sorcery.js`, `grand.js`, `src/ui/school.js`)

| Grau | Pede | Prova | Libera |
|---|---|---|---|
| Novice | 60 moedas | | ataque, defesa e dom de um elemento |
| Apprentice | Magic 5 | dez luzes em movimento | ataque e defesa de todos |
| Adept | Magic 12 | um minuto entre formas conjuradas | úteis e dons, nível II, 2 dons, manto |
| Mage | Magic 20 | o guardião de pedra, só com magia | grandes magias, nível III, 3 dons, cajado |
| Archmage | Magic 30 | um tratado escrito e deixado na escola | 4 dons, tudo custa 20% menos, retrato no átrio |

- **Motor:** as magias são métodos do `ArtWorld`, o mesmo das artes dos Azhurans, que já sabia lidar com paredes, aliados, crianças e projéteis. Cores e formas são próprias.
- **Nível III:** cada uma das 36 magias que se lançam ganha um efeito escrito em `THIRD`. Os das escolas estão em `AFTER` (`grand.js`), os dos poços em `hands.js`.
- **Provas:** as luzes contam como alguém que só a magia acerta (`ArtWorld.marks`). Durante uma prova a vida tem um piso (`m.floor`), então ninguém morre. Quem assiste não é atingido.
- **Dons** são propriedades com nome, as mesmas dos metais (`PERKS`), somadas às do equipamento.
- O tratado precisa de 60 palavras e tem de ser do próprio jogador. Ele fica na estante de magia e é copiado para outras escolas com o tempo. O retrato guarda só as roupas e cores de quem posou, junto do prédio: se a escola cai, o quadro vai com ela.
- Antes do jogador, as molduras do átrio têm archmages inventados pela seed.
- **Sair do corpo com uma magia ativa** fazia a magia procurar um corpo que não existia mais. Agora ela termina onde o corpo estava. Valia também para as artes dos Azhurans.
- **Ficou de fora:** magos entre os inimigos e escolas para outras raças.

# Ajustes: animais, mapa e transformação

## Medo dos animais (`src/life/wary.js`, `fight.js`)
- Nenhum animal foge do jogador por natureza. Cada golpe direto ensina a espécie dele, em um raio de 170 m, a ter medo por dois dias. O medo cai em linha reta e volta ao máximo a cada golpe.
- Quem tem medo foge de mais longe no começo e de mais perto no fim. Um caçador faminto volta a arriscar à noite, quando o medo já caiu à metade. Dragões têm regras próprias e ficam de fora.
- A lista pertence à pessoa e a cada mundo, com até 24 lições.

## Domados e sósias (`Crowd.vacate`)
- **O defeito:** cada animal de um bando tem um número. Ao domar ou matar um, o número ficava livre e o jogo criava ali mesmo outro igual, selvagem, enquanto o último do bando sumia. O sósia fugia e parecia ser o domado.
- **A solução:** o último do bando assume o número de quem saiu.
- O dragão do jogador e os domados contavam como predadores soltos e assustavam quem estivesse a 9 m. Não contam mais.
- Quando o jogador voa, os domados esperam embaixo.

## Animais que esperam (`src/life/rest.js`)
- Com alguém em um corpo, um animal que já apareceu na tela não some. Fora da vista e a mais de 45 m ele para no tempo: não se move, não é desenhado e não custa nada. Volta no mesmo lugar assim que entra na tela, sem surgir aos poucos. O bando dele também espera.
- Mais perto que isso a vida segue às costas do jogador, senão um lobo congelaria ao ser perdido de vista. Quem está fugindo ou lutando termina antes de parar.
- Até 400 esperam por vez; além disso, saem os mais distantes. Não são gravados no arquivo: ao reabrir a caixa, os bandos estão no mesmo lugar, mas cada animal é colocado de novo.

## Transformação em dragão (`src/creatures/shift.js`, `Figures._drawTurn`)
- Cada osso do dragão tem um lugar no corpo humano: o focinho no rosto, as patas da frente nos braços, a cauda na cauda. Na wyvern, os braços viram as asas; na hidra, as outras cabeças saem da primeira.
- Cada parte vira e cresce no seu tempo, da cauda às asas, em 3,2 s (2,1 s na volta). Os pés ficam no chão.
- Os dois corpos são desenhados juntos. O humano se estica sobre os mesmos ossos, a pele toma a cor do dragão e as escamas aparecem uma a uma por cima dela.
- O corpo fica parado e não ataca enquanto muda. Só quem é de outro povo e vê acontecer corre, uma vez. Os moradores das cidades mudam do mesmo jeito.

## Família e chifres
- **O defeito:** ao virar companheiro ou cônjuge, a pessoa era anotada sem o sangue. Um nobre ganhava outros chifres, e em casa não havia nenhum. Agora povo e sangue são anotados, e o que um arquivo antigo não tem é procurado na vila.
- O cônjuge mora na casa do jogador como um habitante a mais (`WED`), sai para trabalhar das 6h50 às 17h40, almoça em casa e volta.

## Mapa (`src/mortal/atlas.js`, `pins.js`, `src/ui/map.js`)
- A terra é pintada uma vez em uma imagem de até 640 pontos, poucas linhas por quadro, com luz do noroeste. Tudo o que muda é desenhado por cima.
- Até 20 marcas do jogador, com nome e cor. A bússola aponta para qualquer sinal e avisa ao chegar.
- O minimapa pinta só 240 m em volta e refaz o pedaço quando se anda. Desligado por padrão.

## Carne assada
- Quem morre em chamas (`ablaze`, `sear`) dá carne ou peixe assado. Vale para sopro, magia, armas quentes, visão de calor, meteoro, vulcão e raio.

# Ajustes: montarias (dezembro de 2026)

## Onde o cavaleiro senta (`src/creatures/seat.js`)
- **O defeito:** a altura do assento vinha de um número só do plano do corpo, no meio da espinha, menos 86 cm. Corcova, crista, largura, inclinação e o balanço dos ossos ficavam de fora, e as pernas tinham sempre a mesma abertura. Em 39 montáveis, quase todos os grandes engoliam as pernas ou metade do corpo, e os marinhos levavam o jogador com água pelo peito.
- **A solução:** a pele do animal vira um relevo visto de cima. Dali saem o lugar mais plano e livre das costas, a altura exata, e quanto as pernas precisam abrir para não entrar no corpo. Vale para as espécies da Terra, as nativas de cada mundo e as da oficina, sem lista escrita à mão.
- O cavaleiro usa a mesma matriz dos ossos que movem a pele naquele ponto: inclina-se na ladeira, balança no galope e vira com o dragão.
- Na água, o animal flutua com as costas logo acima da superfície.
- Quem desce fica ao lado do animal, longe o bastante para o corpo dele, e não mais dentro.

## Quem não se monta
- Regra pelas partes do corpo (`armed`): espinhos nas costas, placas, vela, casco ou couraça. Anquilossauro, estegossauro, espinossauro, dimetrodonte, gliptodonte, dunkleosteus, drake e basilisco. O que fica na cauda não conta, nem calombos rasos na pele, como os do tiranossauro.
- Wyvern, dragão, lung e hidra têm uma crista fina, que agora falha no lugar da sela.
- Eles continuam podendo ser domados e seguem o jogador. Só não carregam ninguém.

## Selas (`src/creatures/tack.js`, `src/mortal/saddle.js`)
- Bancada: 5 couros, 2 madeiras, 1 vareta. Também com fazendeiros e comerciantes. Uma sela serve em qualquer animal, fica nele e é salva com ele. Se o animal morre ou é solto, ela volta para a bolsa.
- O modelo (manta, assento, abas, barrigueira e estribos) é costurado sobre o relevo de cada espécie e preso aos ossos da pele. Um desenho a mais por animal selado.

## Sem sela
- Passo de 85%, galope de 66%, voo de 72%. O animal responde devagar e desvia sozinho.
- **Equilíbrio:** cai acima de meia velocidade, com curva fechada, salto e pancada; volta parado ou ao passo. Sem prática, um galope reto dura uns seis segundos. Riding and sailing 20 dobra esse tempo.
- Ao zerar, o jogador cai ao lado, se machuca pela velocidade e nunca morre disso. No ar, o animal desce primeiro.
- Antes a sela não existia, então os animais já domados começam sem ela.
- Um animal marinho em terra só se arrasta, em vez de galopar.

# Ajustes: voadores que pousam (dezembro de 2026)
- **O defeito:** aves, pterossauros e insetos só sabiam girar em volta do bando, de 9 a 23 m de altura. Não havia pouso no código, nem pernas nos corpos. Os dragões já pousavam (metade do tempo no chão) e não mudaram.

## O corpo (`src/creatures/shanks.js`, `pose.js`)
- `footed` dá pernas a quem voa na hora de montar o corpo, a partir das medidas dele. Por isso vale também para as nativas de caixas antigas, e nada do que está salvo muda.
- Aves ficam em duas pernas. Quem tem asas de pele anda de quatro, apoiado nos punhos, como os pterossauros. Insetos usam as pernas que já tinham.
- Asa dobrada: as penas deslizam umas sobre as outras. O osso encolhe no comprimento e na largura, a borda da frente desce pelo flanco e a ponta fica sobre a cauda.
- No chão: bicar, cabeça sob a asa, espreguiçar, boiar, dormir. No pouso, pés estendidos e corpo empinado; na decolagem, batida mais forte.

## O bando (`src/life/alight.js`)
- Voa de 40 a 95 s, pousa de 55 a 125 s. De noite dorme no chão; as espécies noturnas dormem de dia. Ao chegar perto, um bando já pode estar pousado.
- O lugar é aberto, plano, sem árvore, arbusto, pedra ou rua, e de preferência a uns 27 m do jogador, onde dá para ver. Quem vive de peixe fica na margem ou boiando. Carniceiros descem em volta do animal morto.
- Descem um por vez, cada um no seu espaço. Quem está alto demais perde altura em círculos, depois desce em linha reta, freia, flutua no último metro e fecha as asas. Poeira ou respingo, e o som das asas.
- Um caçador a poucos metros, ou um golpe, levanta o bando inteiro. Uma pessoa andando não assusta: eles só olham.

## Domar
- Comida pode ser lançada a um que está no ar, até 34 m. Ele vê, desce e come, e os outros vêm atrás. A última parte da confiança só se ganha no chão.
- O domado acompanha voando e pousa perto quando a pessoa para. Os grandes levam gente: monta-se no chão, o salto decola, e descer devagar pousa. A pé são lentos.

# Ajustes: família, crianças, animais que esperam, estábulo (dezembro de 2026)

## Família sem teleporte (`src/life/abroad.js`, `src/inside/visit.js`)
- **O defeito:** ao entrar em casa, o cônjuge que estava na rua era tirado de lá e posto dentro. Ao sair, a multidão da vila era refeita do zero, e todos apareciam em outro lugar.
- Agora a porta anota onde cada morador da vila estava e o que fazia. Quem está fora continua fora. Quem está dentro continua dentro quando o jogador sai, e só aparece na rua quando resolve sair. Vale para a vila inteira, não só para a família.
- Quem já estava a caminho de casa entra pela porta alguns segundos depois. Depois de horas (dormir), ninguém espera achar os outros no mesmo lugar.
- Na rua e dentro valem as mesmas horas (`due`). Mesmo assim, de vez em quando alguém resolve sair ou ficar na rua.

## Visitas (`src/mortal/callers.js`)
- Cônjuge e filhos a partir dos 3 anos, na mesma vila, na rua ou em casa. A primeira visita vem depois de 50 a 110 s, as outras a cada 3 a 6 minutos.
- A pessoa anda até uns 2,5 m, espera 30 s com uma exclamação sobre a cabeça e volta à sua vida. Acompanha se o jogador andar. Nada abre sozinho, e ignorar não custa nada.
- Não vem de noite na rua, em cerco, em luta, em voo ou no barco. Quem escuta ouve um assunto próprio, às vezes com resposta para escolher ou um presente.

## Crianças (`src/mortal/small.js`)
- Todas as menores de 14 falam como crianças: cumprimento, "What is new?", presentes e recusas. As menores de 6 usam frases curtas.
- As novidades saem do mundo real visto de baixo: bichos por perto, poços, criptas, guerra, escola, trem, estátua, estação do ano. Lugares citados também vão para a bússola.

## Animais que esperam (`src/mortal/keep.js`)
- Um segundo botão (Y) manda esperar ou vir junto. Também na página People, um por um ou todos.
- Quem tem patas senta, os outros deitam. O lugar fica salvo com o animal. A mais de 150 m ninguém o simula, e ele está lá na volta. O mapa mostra onde.
- Animal grande não entra mais na casa junto com o jogador: espera na porta. Quem foi mandado esperar também fica fora.

## Estábulo (`src/build/stables.js`, `src/inside/barn.js`)
- Opcional, a partir da cabana, na mesma folha de melhorar a casa: 18 madeira, 6 pedra e 1 tecido, ou 110 moedas. Fica pronto em 4 horas do mundo.
- Encosta numa parede da casa, sem tapar porta, rua, vizinho nem terreno livre. Sem espaço, fica o mais perto possível. Quando a casa cresce, ele abre lugar.
- Quatro versões, uma por estilo de povo, com o telhado da casa. Três baias; os grandes demais ficam na frente.
- Cai com a casa ou com um desastre em cima dele. Os animais sobrevivem e esperam nos escombros, e metade do material fica num baú.

## A igreja dos Azhurans
- **O defeito:** o templo tem oito lados, e um canto ficava para a frente. A porta, plana, afundava 33 cm na pedra. Agora há uma parede na frente, e a entrada ganhou degrau, dois chifres e uma luz. A torre das eras finais tinha o mesmo problema, menor, e também foi corrigida. Um teste confere as portas de todos os prédios deles.

# Regra permanente: histórias novas a cada update (pedido do dono do jogo)
- **Todo update acrescenta pelo menos uma história a cada categoria de livro que já existe**, mesmo que o update seja sobre outra coisa. Uma por categoria basta. Categoria nova, só quando ele pedir.
- As categorias são os valores de `kind` em `src/books/tales.js`: Fable, Ghost story, Legend, Love story, Voyage, Diary, Songs, Riddles, Omens, Sayings, Treatise, Cookery, Mystery e Teaching. Vale também para as vidas de moradores (`src/books/lives.js`).
- Histórias novas entram **no fim** da lista, com o mês em que entraram. No meio, mudariam a conta das estantes. O `id` não pode repetir o de um livro de fatos (`facts.js`).
- Textos em inglês, com variações entre colchetes. `tests/books.test.mjs` procura buracos, pontuação e nomes repetidos. Vale ler algumas em voz alta antes de entregar.
- Dezembro de 2026 (`right`, `coat`, `shod`, `salt`, `milestones`, `straw`, `songs2`, `riddles2`, `dreams`, `uncle`, `whence`, `pie`, `turned`, `tail`).
- Dezembro de 2026, com as classes (`counter`, `flag`, `ninthmaster`, `buckles`, `parcel`, `patience`, `songs3`, `riddles3`, `bench`, `mastersaid`, `bang`, `helmet`, `screw`, `rank`), e a vida do mecânico em `lives.js`.
- Dezembro de 2026, com a escolha do terreno, as brincadeiras e a viagem (`nest`, `hooves`, `breadway`, `window`, `fourdays`, `stableboy`, `songs4`, `riddles4`, `hoofsigns`, `cart`, `standpoint`, `provisions`, `crumbs`, `smallhorn`), e a vida do carreteiro em `lives.js`.
- **O 2.5 (lã, comércio e entregas) saiu sem a sua rodada.** Fica registrado, para não se repetir.
- Dezembro de 2026, no 2.6, com oficinas, roupas, cabelos e espelhos (`barber`, `nightloom`, `beard`, `button`, `chestward`, `nail`, `songs5`, `riddles5`, `mirrorsigns`, `chair`, `sock`, `ironhot`, `tidied`, `firstcoat`), e a vida do barbeiro em `lives.js`.
- Dezembro de 2026, no 2.7, com Hyrans, Harpins, montarias e vidas longas (`stillrunning`, `ladder`, `folded`, `lastgarland`, `movedtown`, `guestbook`, `songs6`, `riddles6`, `featherfall`, `startline`, `loading`, `secondhelping`, `dropped`, `leaving`), e em `lives.js` duas vidas de Hyrans e duas de Harpins. `folded` só os Harpins contam, `leaving` só os Hyrans.

# Planejado para outra sessão: update de navegações e comércio
Pedido do dono do jogo em dezembro de 2026. Nada disto existe ainda.

## Contos de marinheiro (categoria nova de livro)
- Pessoas contam as suas viagens em alto-mar: tempestade, calmaria, ilhas, bichos do fundo, portos estranhos, motim, o que se vê da gávea, o que se come no terceiro mês.
- **Só aparecem da era das navegações em diante.** Ela já existe no jogo: é a Age of Sails, a era 4 em `src/life/eras.js`.
- Técnica: `kind: 'Sailor’s tale'` em `src/books/tales.js` com `era: [4, 6]`, peso maior em vilas com porto (`t.plan.dock`), e a categoria na estante de contos da biblioteca (`SUBJECTS` em `src/books/library.js`).
- Começar com 5 ou 6 contos, para não repetir logo, e depois um por update, como nas outras categorias.
- Marinheiros também podem contar em conversa, no cais e na taverna, como os anciãos já fazem com as lendas.
- As duas histórias de Voyage que se passam no mar (`wall`, `island`) continuam onde estão.

## O que combina com isso (a decidir com ele)
- Rotas de comércio por mar entre vilas com porto, com preço diferente em cada uma.
- Barcos maiores, tripulação, carga, e o risco da viagem.
- O navio e as passagens da Era Industrial já existem (`src/mortal/journey.js`) e servem de base.

# Ajustes: Azhurans, viagens, animais, sexo do mortal (dezembro de 2026)

## Azhurans na forma de dragão são gente (`somebody` em `src/life/hornfolk.js`)
- **O defeito:** na outra forma, a pessoa vira um agente do tipo animal, com a espécie do dragão dela. A oferta de comida só olhava a espécie, então guardas e crianças podiam ser alimentados como dragões selvagens.
- Agora o jogo pergunta se há alguém ali. Conversa, comércio, amizade, crime e o nome na tela valem nas duas formas. O dragão para e olha para quem chega perto, e a saudação muda.

## Viajar tendo família (`src/mortal/absence.js`)
- Com o cônjuge (ou um filho, se não há cônjuge) existe "I have to go away for a while". Vale por dois dias, ou até a volta.
- **Avisou:** ninguém se preocupa. Na volta há um Hunter’s stew e um presente sorteado de um dos filhos, que ele mesmo traz se estiver acordado e por perto. Passando de 8 dias, comentam que "logo" demorou.
- **Não avisou:** só conta a mais de 1 km da vila onde a família mora (`AFAR`, pedido do dono do jogo). Mais perto que isso ninguém sente falta, por mais tempo que passe, e os dias passados de novo dentro desse raio não contam. Em caixas pequenas (512 m) essa distância não existe. A preocupação sobe com 1 dia, 2 dias e meio e 5 dias fora. O jogador lê um aviso a cada nível, e na volta cônjuge e filhos têm falas próprias, com resposta para escolher. Não custa amizade.
- Ausência de menos de 6 horas do mundo não é viagem. Quem viaja junto não sente falta.

## Animais que esperam (`src/life/leisure.js`)
- Primeiro sentam ou deitam, depois vivem em volta do lugar: andam, comem, farejam, olham, bocejam, descansam e dormem, mais à noite. O raio vai de 3,6 m a 13 m, conforme o tamanho.
- Não entram na água nem em parede, e voltam se forem espantados. Debaixo da terra ficam parados.

## Homem ou mulher
- A tela de nascer tem a escolha **Sex**. O avatar segue o corpo escolhido no espelho.
- Só se casa com o sexo oposto. Casamentos de arquivos antigos continuam como estão.
- Quem dá à luz é a mulher. Se for o jogador, a página People e a de habilidades dizem quanto falta, e o nascimento tem um texto próprio. Se ela morre antes, a criança não vem.

# Trabalhos e classes (dezembro de 2026), em seis etapas
Pedido do dono do jogo. Ordem: 1. prefeitura e oficina; 2. renome, cartas e os outros ofícios; 3. povos e carreira militar; 4 a 6. as oito classes. Ele testa entre as etapas.

## Etapa 1: prefeitura e oficina
- **Prefeitura (`townhall` em `src/life/halls.js`, função `civic`):** toda cidade social da Idade do Bronze em diante tem uma, na lista própria `t.halls`. Não joga os dados do mundo. Se a cidade constrói o seu salão grande (`hall`, acima de 120 habitantes), a prefeitura dá lugar a ele, e o atendente trabalha lá.
- **Onde não há prefeitura** (Idade da Pedra, aldeias Archaen), o ancião ou o governante anota o ofício.
- **Ofícios (`src/mortal/callings.js`):** tabela única com o que cada um faz, as ferramentas e a matéria-prima. Um por vez, guardado em `m.calling`. A ordem da tabela é a ordem das placas (`SIGN0`...), então ofício novo entra no fim.
- **Chifres:** abaixo de 5, só cozinheiro, fazendeiro e coletor (`LOW`, pedido do dono do jogo). Um chifre só abre tudo.
- **Fazendeiro (`src/mortal/fields.js`):** cada nível da loja dá um campo da própria cidade, o mais perto dela. Semear trigo (9 h) ou repolho (13 h), capinar para adiantar e colher. O campo do jogador tem relógio próprio; os da cidade seguem a estação.
- **Coletor:** acha mais em cada planta e às vezes mel. Os dois vendem produtos sem receita (`goods`) e recebem encomendas por quantidade.
- **Oficina (`src/inside/shops.js`):** mora na página da caixa (`book.shops`), como as casas, e passa para os herdeiros. Ocupa um lote da cidade (`t: 'work'`). Uma por cidade, três por caixa, três níveis com 9 tipos de mercadoria cada.
- **Venda:** por hora do mundo, conforme população, renome e preço. A cidade tem um limite do que gasta por dia, então a oficina rende perto de caçar e minerar. Sozinha vende um terço; com ajudante, quase tudo.
- **Com o jogador dentro (`src/inside/customers.js`):** os fregueses são moradores de verdade, que entram, olham, pagam ou esperam no balcão com um "!".
- **Pedidos:** só do que é possível fazer naquela era e com aquela habilidade. No prazo dão renome; atrasados tiram.
- **Peças novas:** móveis, roupas, joias, sabão, sopas e outras mercadorias (`goods`). Móvel feito por você vai para o depósito da sua casa.
- **Desenho:** `src/build/civic.js`. A placa é um modelo à parte, com o mesmo desenho do ícone.

## Etapa 2: renome, cartas e os outros ofícios
- **Renome (`fame`, 0 a 100, cinco graus):** vendas, pedidos no prazo, entrega em pessoa, qualidade (`fineOf`: mão muito acima do que a receita pede) e encomendas reais sobem; atraso e promessa quebrada descem. Moradores comentam em "What is new?" (`talkOf`), e a partir de Respected até os de outras cidades.
- **Cartas (`src/inside/post.js`, textos em `letters.js`):** abaixo de 8 de renome ninguém escreve. Depois, o número por dia e o alcance (`REACH`, em distâncias entre cidades) crescem com o grau. Famoso para cima, a coroa também escreve: paga mais, e falhar custa mais. A carta viaja: só aparece na caixa quando o entregador chega.
- **Caixa de correio:** entre a janela e a porta (`mailOf` em `foot.js`), com bandeirinha levantada enquanto houver carta fechada.
- **Entregar:** você mesmo (de graça, mais renome; ou deixando com o atendente da prefeitura), entregador (150 m por hora, taxa pela distância) ou caravana (66 m por hora, sai a cada 8 h, metade da taxa quando já há pacote para a mesma cidade). O pagamento volta numa carta. Com ajudante, vai para o caixa.
- **Na estrada:** entregadores e caravanas são gente do povo (`life.post`, fora da simulação e do arquivo). A posição vem só da hora, então salvar e voltar não perde nada. Acampamento de bandidos a menos de 45 m do caminho pode roubar (30% entregador, 16% caravana); derrubar o acampamento limpa a estrada. Em guerra, só o jogador passa.
- **Encomendas por quantidade (`big`):** para quem vende produtos sem receita. Entrega aos poucos; o que já foi entregue é pago mesmo se o resto não vier (70%).
- **Lenhador, mineiro, caçador, pescador:** barraca própria e bônus no trabalho (`MORE` em `src/mortal/jobs.js`).
- **Comerciante (`market.js`):** cada cidade tem quatro mercadorias de sobra (62% do valor) e quatro em falta (162%), pela terra em volta e pela estação. Compra e vende com o atendente da prefeitura, e manda caravanas próprias (uma por nível da casa).
- **Curandeiro (`healing.js`):** pacientes no balcão, os outros sentam. A primeira frase pode ser várias coisas; olhar de perto decide. Acertar sem olhar paga e rende mais. Na peste, cada quatro curados encurtam a doença da cidade.
- **Construtor (`townwork.js`):** a próxima obra que a cidade faria de qualquer jeito, ou uma ruína. Leva o material, ergue com as mãos (`b.site` impede que outros mexam) e recebe na hora. Casa pronta traz uma família.
- **Diplomata (`envoy.js`):** presentes, pactos e paz. O governante ouve três argumentos, e qual vale depende da fama dele (o Cruel, o Sábio...). Muda a relação de verdade entre os reinos.
- **Chifres:** cada ofício tem o seu mínimo (`horns`): 2 para a terra, madeira, pedra e cozinha, 5 para os outros, 8 para diplomata. Um chifre só abre tudo.

## Etapa 3: povos e carreira militar
- **Conquista (`src/life/conquest.js`):** aldeia Archaen com gente bastante manda uma legião pelo ar contra a cidade mais próxima que ela consegue vencer. A cidade que perde não é destruída: `t.under = { by, since, n, dead, paid }`. Continua no seu reino, com o seu governante, mas usa a bandeira da aldeia, paga tributo e tem de 2 a 5 vigias.
- **Como acaba:** revolta (a chance cresce com os anos), liga dos vizinhos (`league`: esquecem as guerras entre si e marcham juntos), aldeia que some, ou alguém derruba o último vigia. O jogador que faz isso ganha moedas, amizade da cidade e boas ações.
- **Limites:** cada aldeia segura no máximo 3 cidades (`HOLDS`), e nenhuma legião sai quando 40% das cidades já pagam (`SHARE`). Reino guiado pelo jogador não é alvo. Medido em cinco mundos por séculos: em média um quarto a um terço das cidades sob domínio, sempre em disputa; eras no mesmo ritmo e população 20 a 25% menor onde há muitas aldeias.
- **Dados próprios:** tudo usa `hash2`, então um mundo sem Archaen segue exatamente igual (há teste). Caixas existentes com o povo passam a ter conquistas.
- **Na tela:** a legião voa como uma família em viagem; os vigias (`life.watch`, fora da simulação e do arquivo) pairam sobre os telhados e descem à praça. Uniforme branco com armadura, capa escura, vermelha para quem lidera. A ferramenta War do deus numa aldeia manda a legião.
- **Carreira (`src/mortal/career.js`, no mundo `service.js`, telas `src/ui/service.js`):** quem serve não tem outro ofício. `m.career` fica na caixa, como o ofício.
  - **Exército (humanos e Azhurans):** Recruit, Soldier, Sergeant, Captain. Ordens: ronda, vigília, caça, acampamento, covil, defesa da cidade, marcha. Soldo por dia. Sargento leva 2 soldados, capitão 4. Três ordens perdidas custam uma patente.
  - **Legião (Archaen):** Fledgling, Warden, Enforcer, Subduer, Tribune, Legate, Conqueror. Chamada às sete no anel de pedras, de uniforme, até as nove (dia sim, dia não a partir da quarta patente; nenhuma no topo). Três faltas custam uma patente. Só conta a manhã que o jogador viveu. Ordem perdida: uma patente a menos e castigo. Ordens próprias: voo rápido, tributo, subjugar uma cidade (derrubar quem pega em armas e falar com o governante). No topo escolhe-se o próximo alvo.
  - Ferir quem a ordem manda ferir não é crime. Libertar uma cidade sendo da legião é expulsão.
- **Azhurans:** soldado pede 5 chifres, ou um só. **Treino do templo (`temple.js`, provas em `trials.js`):** cinco passos diante do altar, um por dia, só para quem tem um chifre: luzes, sombras, mais luzes, mais sombras e o primeiro guardião, que só o próprio elemento fere. Cada passo dá 7% de força às artes e tira 5% do custo. Vai com a pessoa para outros mundos.
- **Aldeias Archaen:** ofício com o mais velho, oficina, moedas e imposto como em qualquer cidade. As cartas vão pelo ar, em linha reta: 720 m por hora o voador, 400 m por hora os carregadores, e nenhum bandido no caminho.
- **Consertado no caminho:** o mapa dava erro com uma encomenda de longe aceita ou com um entregador na estrada (etapa 2), e o jato de fogo dentro de um prédio queimava a cidade por cima.

## Etapa 4: classes, parte 1
- **Regras (`src/mortal/classes.js`):** classe é opcional e uma por vez. `m.cls = { id, xp: { classe: pontos }, hand: [técnicas], souls }`. Nível 1 a 20 pelo dano e pelas vitórias daquele jeito de lutar, técnicas nos níveis 1, 5, 10 e 16. Uma pessoa sem classe joga exatamente como antes.
- **Ganha e perde:**
  - **Swordfighter:** espadas mais fortes e rápidas, anda mais rápido, bloqueio perfeito mais fácil. Arcos e armas de fogo um terço mais fracos e mais lentos.
  - **Archer:** arcos mais fortes, rápidos e de tiro mais longo, passo silencioso. Menos vida, lâminas mais fracas.
  - **Reaper:** foices mais fortes; quem cai deixa uma alma que cura e paga as técnicas. Menos vida, e feridas quase não fecham sozinhas.
- **Técnicas (`src/mortal/skills.js`, `H.skills`):** cada uma pede arma, fôlego, e às vezes flechas ou almas, e tem espera própria. Só atingem quem está em luta ou é inimigo.
  - Espadachim: Lunge, Counter, Whirl, A thousand cuts. Arqueiro: Three arrows, Pinning arrow, Rain of arrows (acompanha o alvo, mais devagar do que alguém corre), Through and through. Ceifeiro: Harvest, Pull of souls, Shroud of souls, Sentence.
- **Quatro espaços acima do cinto:** técnicas, artes e magias dividem os mesmos quatro (`four`, `yieldTo`). Teclas 6 a 9 ou os botões redondos. Uma a mais empurra a última.
- **Equipamento (`src/mortal/regalia.js`, desenho em `src/creatures/regalia.js`):** 12 peças em três qualidades, 36 itens, 36 receitas nos ofícios de ferreiro, carpinteiro, alfaiate e joalheiro. Campo `piece` no item (o campo `kit` é dos móveis). O acessório usa o lugar novo `aide` e não disputa com as relíquias. Os bônus ficam em `own` e só valem para a classe; para os outros é equipamento comum.
- **Medido:** a primeira qualidade não passa do aço para quem não tem classe. Para a classe, cerca de 20% a mais de dano por segundo no nível 1 e 55 a 65% no nível 20.
- **Mestres (`src/mortal/masters.js`):** campo de treino perto da prefeitura (bonecos, alvo, armeiro), lugar calculado, nada salvo. Capitais ensinam espada e arco; as outras cidades, um ou os dois; aldeias Archaen, nenhum. Presentes das 7 às 20 horas. O eremita do Ceifeiro mora junto de uma cripta, de preferência longe das cidades, e há pelo menos um por mundo com cripta. A prefeitura diz onde está o mais próximo.
- **Trocar:** 400 moedas e um duelo. Os dois começam inteiros, e perde quem chegar primeiro a um terço; ninguém morre (`a.floor`). Perder não custa nada. O nível antigo fica guardado.

## Etapa 5: classes, parte 2
- **Quem pode (`who`, `rank` em `classes.js`):** Battlemage só humanos, Peacekeeper só Archaen a partir de Enforcer (terceira patente), Bestial só Azhurans. Um deus em corpo pode tudo. O nome é Battlemage porque "Mage" já é um grau da escola.
- **Battlemage:** mais mana, magias mais baratas e fortes; armas um terço mais fracas, armadura de metal atrapalha as magias. Cajado e grimório soltam uma luz (`GLINT`) a cada golpe. Técnicas: Channel (parado, puxa mana), Twin spell (a próxima magia acontece duas vezes), Barrier (cúpula de 3,4 m por 8 s: ninguém entra, nem flecha), Overload (10 s de magia livre e mais forte, depois mana a zero).
- **Peacekeeper:** punhos e marreta; nada o segura nem derruba (`poise`); arcos e armas de fogo não servem; armas leves golpeiam um quarto mais devagar (2.5.2; antes era o voo). Técnicas: Ground blow, Seize and throw (quem está no caminho também cai), Kneel, Fall from the sky. Com manoplas (`glove`) ainda se levantam árvores e rochas.
- **Bestial:** garras, artes do sangue e forma de dragão (`wyrm`); tudo que tem cabo quase não machuca. Só uma arma, as garras de osso. Técnicas: Rend (feridas que sangram), Roar (`a.awe`: foge por alguns segundos), Half a dragon (15 s), Heart of the dragon. Rend, Roar e Heart também valem na forma dragão.
- **Mestres:** diante da escola de magia (sem escola no mundo, na maior cidade humana), junto ao anel de pedras, diante do templo dos elementos (`posts` em `masters.js`). O duelo do mago é à distância.
- **Encomendas:** cada povo só pede o equipamento das classes que pode ter (`PEOPLE`, `suits`). O grimório é feito pelo encadernador.
- **Medido (dano por segundo, só a arma):** Peacekeeper com manoplas Veteran no nível 1 igual a uma espada de aço nas mãos dele; no nível 20, cerca do dobro. Bestial com garras Veteran começa um pouco acima do aço e termina perto do Swordfighter do mesmo povo, sem contar as artes.

## Etapa 6: classes, parte 3, e acabamento
- **Quem pode:** Gunner e Machinist são de qualquer povo, da era 5 (vapor) em diante. O mestre exige que o reino dele já tenha chegado lá.
- **Gunner:** armas de fogo mais fortes, recarga mais rápida, tiros mais juntos (`steady`) e alcance maior (`range`). De perto, um terço mais fraco; magias mais caras e fracas. Fuzil de assalto (automático) e fuzil de precisão (`gun.scope`: mirar abre a luneta em primeira pessoa, `H.scoping`). Técnicas: Burst, Grenade (2 de pólvora), Combat roll (sai com a arma carregada, 4 s sem errar), Mark (15 s: todo golpe 40% mais forte, as balas acham o alvo, e a marca passa ao próximo).
- **Machinist:** a pé, um terço mais fraco e com menos vida. Nas máquinas: casco (`plate`), velocidade (`drive`), dano (`cannon`), conserto (`fix`). Técnicas que valem também ao volante (`ride`): Quick repair, Smoke, Special rounds, Turret.
- **Máquinas (`src/mortal/arsenal.js` dados, `src/mortal/war.js` regras, `src/build/warfare.js` desenho):** carro blindado, tanque e lança-foguetes, um de cada para as eras 5 e 6. São itens de colocar no chão (`war: 1`) e dirigem com `hero/wheels.js`: lagartas giram no lugar e passam por cima de árvores.
  - Três peças cada (casco, torre, cano), cada uma girando por conta própria sobre o casco inclinado (`stance`). A torre tem velocidade; o anel amarelo mostra para onde o cano aponta de verdade.
  - Metralhadora acerta na hora. Projéteis e foguetes voam, batem em terreno, casas e corpos e explodem com raio; os foguetes sobem em curva (`lob`) por cima de quem está no meio.
  - `m.plate`: enquanto alguém está dentro, o casco recebe tudo. Zerado, queima, joga a pessoa fora sem matar, e fica como carcaça até ser erguido (4 ferro, 2 aço). Um quarto do casco custa 2 ferros. `hp` do casco é salvo com a caixa.
  - Munição nova: Cannon shells e Rockets. Garagens vendem, o ofício Mechanic fabrica, ninguém encomenda por carta.
- **Mestres:** Range master e Chief engineer perto da prefeitura das capitais humanas (e em cidades grandes, um ou os dois), com sacos de areia e tambores. A partir da era 5; antes disso ninguém ensina, e a prefeitura diz por quê.
- **Equilíbrio (dano por segundo, com recarga, equipamento e nível do mesmo passo):** no nível 20, Swordfighter 175 a 186, Archer 142 a 178, Reaper 129 mais almas, Peacekeeper 281 (só de perto), Bestial 226, Gunner 133 a 209, Machinist 76 a 86 a pé. O bônus de nível 20 do Peacekeeper caiu de 75% para 60%.
- **Preços:** nenhuma peça custa mais para fazer do que vale, e nenhuma é dinheiro fácil. Há teste para as duas pontas.
- Testes em `tests/war.test.mjs`; no navegador, `tank` e `kinclasses`.

# Ajuste: cada bando no seu território (dezembro de 2026)
- **O defeito:** perto do jogador, os bichos vinham de uma malha de quadrados de 64 m e outra de 32 m, e cada quadrado sorteava o seu bando sem olhar os vizinhos. Medido em quatro mundos: 10 a 15 bandos de até 7 espécies num raio de 120 m, outra espécie a uns 30 m, caçador e presa a 17 m, e nenhum lugar vazio.
- **Regra nova (`src/life/range.js`):** cada espécie tem um espaço em volta do bando, conforme tamanho e dentes (`roomOf`), e a distância entre dois bandos (`gapOf`) soma os dois e cresce 20% entre caçador e presa. Vale também entre bandos da mesma espécie. Terra, água e ar não se atrapalham.
- **Perto da câmera (`wilds.js`):** uma malha por ambiente. Entre dois candidatos próximos demais fica o de maior prioridade, e os bandos da simulação valem mais que todos. Resultado: 1 ou 2 bandos em 120 m e lugares sem ninguém.
- **Na caixa inteira (`web.js`, `life.js`):** bandos nascem afastados, evitam a terra dos outros ao andar e contornam quem está no caminho. Um bando só se divide se houver terra livre por perto.
- **Caçadas:** os caçadores agora ficam longe da presa e saem para caçar até 150 m, de vez em quando, e voltam andando.
- Custo: cerca de 3,5 ms por ano simulado num mundo médio (antes 2 ms). Nada disso precisa ser salvo.
- Mundos novos com a mesma seed têm história um pouco diferente de antes, porque os bandos andam por outros caminhos.

# Ajuste: o que está na mão fica na mão (primeira pessoa, dezembro de 2026)
- **O defeito:** a mão e o objeto eram colocados cada um por sua conta. O cabo de quase tudo está 2,5 cm fora do ponto que o jogo tomava por ele, e esse ponto já caía além dos dedos. Medido: o cabo a 9 cm do pulso, o punho fechado acaba em 6. O arco nem tocava a mão, a segunda mão dos golpes ficava no ar, o escudo não tinha onde segurar, e magias e gestos abriam a mão com a arma nela.
- **Regra nova (`src/hero/wrap.js`):** uma tabela diz por onde cada coisa se segura (`HOLDS`, `PIECE_HOLDS`): meio do cabo, grossura, inclinação, quanto cabo sobra para baixo. `seat` e `close` calculam o vão do punho e quanto cada dedo dobra para encostar no cabo, grosso ou fino, reto ou atravessado.
- **Montagem (`src/render/grip.js`):** primeiro a coisa, depois a mão em volta dela (`_thing`, `_fist`). O pulso cede até uns 60 graus na direção do cotovelo. A mão com algo dentro nunca abre.
- **Segunda mão:** machado, picareta, clava, montante e foice longa, se houver cabo; arma longa pela madeira da frente. Na pose só se diz `grip` (quanto segura) e `at` (em que ponto do cabo).
- **Arco:** a mão fica um pouco abaixo do meio, a flecha passa por cima do punho, e a corda dobra e vem com os dedos.
- **Escudo:** ganhou uma barra atrás, só na primeira pessoa.
- Testes em `tests/hold.test.mjs`: medem as malhas desenhadas, para cada objeto em cada gesto. Coisa nova na mão precisa de uma linha em `HOLDS`.

# Ajustes: terreno, brincadeiras e viagem (dezembro de 2026)
Pedido do dono do jogo, depois das classes.
- **Escolher o terreno (`src/life/lots.js`, tela `src/ui/survey.js`, desenho `src/render/plat.js`):** casa e oficina deixam de usar só os lotes do plano da cidade. A câmera do jogador (`rider.plan`) olha a vila de cima, sempre com luz de dia. O chão onde o meio do prédio cabe fica claro, o resto escuro.
  - `Ground.fits(tipo, x, z, giro)` confere o contorno do prédio no maior tamanho que ele pode ter: água, buraco, inclinação (até 2,9 m), prédios, portas dos vizinhos, ruas, praça, plantações em uso, muralha, trilhos e os lotes grandes (templo, salão, castelo), que ficam para a cidade. O motivo aparece escrito (`WHY`).
  - Prédio do jogador em lugar livre tem número a partir de `FREE` (1000) e guarda o giro (`r`). `blocked(t)` diz quais lotes do plano a cidade perde; `planWith` faz avenidas e estradas novas desviarem; `giveUp` devolve terra de plantação que ninguém semeou.
  - Casas antigas continuam nos lotes delas.
- **Crianças e animais (`src/mortal/games.js`):** `chase`, `fetch` (só patas), `feed` (só quem come plantas), `pat`, `gaze` (os grandes demais) e `brush`. Cada criança e cada animal guardam o jogo em `a.game`; a multidão chama `child` e `beast`. No máximo três jogos por vez, de dia, sem perigo, com animais que esperam ou com o jogador parado.
  - O filho só pede para escovar um animal que alcança (`wishes`), de preferência uma montaria. Com a permissão (`allow`), sai de casa se preciso, vai até ele e escova dos dois lados. "Not alone": espera o jogador chegar. O animal fica com `groom` por um dia.
  - Dentro de casa, a criança também faz carinho nos animais que moram lá.
- **Viagem rápida (`src/mortal/travel.js`, tela `src/ui/travel.js`):** cada metro por segundo da corrida, ou da montaria, vale 15 m por hora de estrada, 12 horas por dia. A pé (6,3 m/s) são uns 1.100 m por dia; a cavalo com sela, uns 2.100. Asas vão em linha reta. Água funda é de barco, 120 m por hora.
  - Comida: horas andando e horas de descanso, na mesma escala da barra (`EATS`), vezes a fome da dificuldade. Só conta o que está na bolsa. `rations` come primeiro o mais simples e nada a mais.
  - Não sai: com inimigo atrás, em barco ou carro, debaixo da terra, em forma de dragão, no meio de um duelo. A família que não foi avisada conta os dias desde o fim do primeiro quilômetro, e nenhum se o destino fica a menos que isso.
  - O mundo anda as mesmas horas (`life.advance`). Animais que seguem e quem acompanha chegam junto; quem espera fica.
- Testes: `lots`, `games`, `travel`; no navegador `survey`, `surveythumb`, `playmates`, `trips`, `tripthumb`.

# Lã, comércio vivo e entregas de verdade (2.5, dezembro de 2026), em seis etapas

Pedido: tecido só pelo tear; estabelecimentos com donos NPC, com a loja do caçador em toda vila; caravanas e entregadores que existem no mundo. Uma etapa por vez, cada uma completa e testada.

## Etapa 1: lã, linho, corda e tear

- **Lã (`src/mortal/fleece.js`, só regras):** `hasFleece` diz que bicho tem lã (`BARE`, em `creatures/species.js`), `shear` marca `book.shorn[quem] = ano` e devolve quantos fardos saem: 1 com as mãos, 2 ou 3 com faca, mais 1 para o fazendeiro. A lã volta depois de `REGROWS` = 3 dias. O bicho da vila é lembrado pela vaga no cercado (`p<vila>.<n>`), o próprio pelo nome; domar leva a marca junto.
  - O corpo tosquiado é outro genoma (`sheep~shorn`), que não aparece na lista de espécies: sem a peça da lã, mais magro, cor de pele. `stead.js` acerta `a.shorn` uma vez por segundo.
  - `herdOf(t, era)` (`life/crowd.js`): o gado principal de antes (vaca, ovelha ou galinha) nas mesmas vagas, e mais duas ovelhas; vilas da Idade da Pedra têm só o par. Bicho morto ou domado só é reposto depois de meio ano (`REPLACE`); antes voltava na hora.
- **Linho:** planta 23 (`P.FLAX`), por último nas listas de campo e savana, para nada mudar de lugar em mundos antigos. No campo é `CROPS.flax` (11 horas, 22 a 32), com o modelo `K.FLAX`; verde, usa o do trigo novo. "Sow this field" abre uma folha com as três sementes.
- **Corda e tear:** 2 linhos → corda, à mão. `STATIONS.loom` é estação própria: 2 lãs ou 3 linhos → tecido, e nenhuma outra receita faz tecido. O tear custa madeira, gravetos e corda; vai no chão (`PLACED.loom`) ou em casa (`KIT.LOOM`), com a mesma forma (`THINGS.LOOM`). Os teares das cabanas também funcionam.
- **Comércio:** lã, linho e corda no fim de `WARES` e de `GOODS`; o alfaiate compra lã e linho e tece; o carpinteiro faz teares; o fazendeiro vende os dois.
- Testes: `fleece`; no navegador `wool` e `farm`.

## Etapa 2: facas, ossos e chifres

- **Carcaça (`src/mortal/carcass.js`, só regras):** `lootOf(espécie, tamanho, { how, roast, knife }, rnd)` devolve o que sai de um bicho morto. Sem faca é o mesmo de antes, sem sorte nenhuma. Com faca na mão, cada tipo de coisa tem a chance `EDGES` de vir mais um: osso 12%, pedra 15%, bronze 20%, ferro 25%, aço 30%.
- **Facas:** `knife_bone` a `knife_steel`, com `knife` = a chance. O modelo é uma peça desenhada à parte (`DRAW.knife` em `creatures/regalia.js`, qualidades 0 a 4), segurada como uma espada (`PIECE_HOLDS.knife`). As de metal levam um osso no cabo. Caçadores e ferreiros vendem.
- **Osso:** faca, cabo, flecha no lugar da pedra, `broth` (caldo que esquenta) e `bonemeal`. A farinha vai no campo uma vez por plantio (`strew`, marca `f.b`) e poupa um quarto do tempo.
- **Chifre:** `cup`, `comb` e `bugle`. A trompa (`_blowHorn`) chama os animais que esperam a até 320 m e espanta bichos pequenos (`shies`) a até 38 m; precisa de 9 segundos de fôlego entre um toque e outro.
- Testes: `carcass`; no navegador `knife` e `farm` (farinha de osso).

## Etapa 3: estabelecimentos dos moradores e loja do caçador

- **Regras (`src/life/firms.js`):** lista própria `t.firms`, ao lado de `t.b`, como as casas de saber (`halls.js`), e dentro de `standing(t)`. Assim porta, parede, desenho, incêndio e golpe já valem para elas, e nem os construtores nem os dados do mundo mudam. O teste "a world goes the very same way with shops as without" garante isso. Cada loja: `{ t: 'work', id, tr, s, x, z, r, p, l, e, y, o, n }`; `s` começa em -100 e desce, `o` é a vaga do dono na cidade e `n` o nome dele.
- **Quantas:** o caçador em toda vila, de qualquer povo e desde a Pedra. As outras só fora dos Archaen: `min(8, 1 + (pop - 14) / 26)`, uma de cada ofício, na ordem que o acaso da cidade dá (`ranked`), conforme a era. Diplomata, joalheiro, encadernador e mecânico pedem cidade maior; pescador pede cais. A cidade não abre concorrente do jogador (`life.trades`, posto por `stead.js`). Abre uma por ano, e às vezes uma loja muda de ofício (`renew`). Cidade de save antigo recebe todas prontas, uma cidade por passo.
- **Dono (`ownerOf`):** morador adulto de 18 a 58 anos ao abrir, de preferência com ocupação parecida; fica até os 70. Uma vez por ano `keepers` confere quem morreu. Entre os Azhurans vale `mayOwn`: `seatOf` do ofício (2, 5 ou 8 chifres) ou 1 chifre. Sem ninguém que sirva, a loja não abre. `src/life/people.js` (`dweller`) diz quem mora em cada vaga; saiu de dentro do `Crowd`.
- **Caçador e açougue:** a idade de uma loja é `ageIn` (a do reino; nas aldeias dos Archaen, que não têm eras, a do povo mais adiantado do mundo). `shopOf('hunter', era)` vira `butcher` da Era das Navegações (4) em diante, com nome, placa (`K.SIGNMEAT`, `signKind`) e estoque próprios.
- **Preços e estoque (`src/mortal/stalls.js`):** `goodsOf` muda com a estação; metais raros e classes acima da primeira ficam de fora. `payFor` paga 0,74 do valor (até 0,92 com amizade e lábia) pela matéria-prima, o preço comum pelo que a loja faz, e nada pelo resto; o comerciante compra tudo. `careFor` é o preço do curandeiro.
- **Por dentro (`inside/visit.js`):** `this.firm` é a loja em que se está; os cômodos são os das oficinas do jogador. O dono fica no balcão ou na bancada do ofício, 2 a 5 vizinhos entram durante o dia, olham as prateleiras e pagam (`_browse`). Fecha de noite, em guerra, para procurados e sem dono. A compra usa a folha de comércio de sempre (`ui/trades.js`, `stall`).
- **Na rua (`Crowd._shops`):** o dono passa o dia na loja e às vezes fica à porta; os outros entram de vez em quando em qualquer loja, a do jogador também.
- **Mapa:** camada "Shops", só de perto. Quem governa uma cidade vê a lista das lojas.
- **Acerto:** a pausa entre duas tentativas de erguer uma biblioteca vivia fora do save; agora é `t.sought`, e um mundo carregado segue igual ao que não foi fechado.
- Testes: `firms`; no navegador `stalls`.

## Etapa 4: caravanas de verdade

- **Regras (`src/life/caravans.js`):** são unidades do mundo (`life.units`, `kind: 'caravan'`), no lugar do sorteio raro de antes. Uma para cada duas cidades, de 1 a 6 por mundo (`wantOf`). Ciclo: `march` (68 m por hora; mais rápido no Vapor e na Era Moderna), `rest` (24 h exatas, seja qual for o tamanho do passo) e `broken`. Cada uma roda de 10 a 22 anos e outra toma o lugar. Usam dados próprios (`hash2`), então o resto do mundo não sente quantas vezes são jogados; o dado mensal antigo continua sendo jogado para um mundo sem cidades seguir igual.
- **Para onde ir (`pick`):** uma ou duas cidades adiante pela estrada, antes as que faz tempo não veem ninguém, sem voltar direto, e às vezes por fora das estradas ou pelo mar. Cidade com oficina do jogador (`life.awaits`) sem visita há 40 h é chamada. Vila ocupada por guardiões ou em guerra com o reino da caravana fica de fora. Medido: toda cidade recebe visita a cada 50 a 90 horas.
- **Roda quebrada:** 1 viagem em 8 (`SNAG`), de 3 a 8 horas, com lugar e duração sorteados na saída (`u.snag`). Matar a mula também para a caravana por 5 horas.
- **Efeito no mundo:** riqueza, ciência, relações e doença por visita foram divididos para o total por ano ficar igual ao das caravanas raras. Comparado em 8 mundos por 90 anos: população 711 e 756, riqueza 80,8 e 81,6, guerras sem aumento.
- **Mercadoria (`src/mortal/vans.js`):** a carga é o que sobra na cidade de onde vêm (24% mais barato) e um pouco de tudo; pagam acima do valor pelo que falta aonde vão. Na troca (`fair`), uma coisa conta mais do que renderia em moedas. O teste garante que ninguém enriquece comprando e vendendo à mesma caravana.
- **Entregas (`inside/post.js`):** o pacote vai com a caravana que descansa na cidade da oficina (`offer`, `send`, `entrust`), e o destino entra na rota dela. Chegou, `life.brought` guarda até a oficina saber. Aviso na tela quando a roda quebra. Caravana destruída perde o pacote; guerra devolve; bandidos a menos de 45 m do caminho ainda roubam. Pacotes de saves antigos terminam pelas regras antigas, e as aldeias dos Archaen continuam com seus carregadores até a etapa 6.
- **À vista (`src/life/camping.js`, `Crowd`, `stead._post`):** na estrada, a mula puxa a carroça e quatro pessoas andam ao lado. Na cidade, carroça, tenda e fogueira num lugar livre (`spot`), alguém atendendo, outros sentados ou carregando; de noite dormem e um vigia. Moradores vêm olhar de dia. Com a roda quebrada, a carroça tomba (`CARTDOWN`) e dois consertam. No mar, um barco.
- **Conversa (`src/ui/vans.js`):** comprar e vender, trocar, perguntar o caminho e mandar pacotes. A tela de pedidos diz onde a caravana está, quando vem a próxima, e aponta a bússola.
- **Mapa:** camada "On the road" com todas as caravanas, de onde vêm, para onde vão e quando chegam; a que leva algo seu aparece em destaque na camada de trabalho.
- **Acertos no caminho:** loja não nasce mais encostada no castelo grande da Era do Vapor; o herdeiro vazio de uma corte Azhuran volta igual do save; morador de cidade sem casas prontas não derruba o jogo.
- Testes: `caravans` (11); no navegador `vans`.

## Etapa 5: entregadores de verdade

- **Regras (`src/life/couriers.js`):** 1 a 4 por cidade conforme a população (`couriersIn`), nas mesmas vagas de moradores por anos. Uma viagem é só número: `life.riders = [{ id, t, i, to, y0, y1, y2, mine, f, halt, lost }]`. Sai na hora, para 0,4 h à porta e volta; `standOf` diz onde está, `turnBack` faz dar meia-volta (roubo ou cidade que sumiu), `fell` é quem foi derrubado no caminho. Preço e velocidade são os de antes (150 m por hora, mais no Vapor e na Era Moderna).
- **Cartas dos moradores (`letters`):** cada cidade olha uma vez por hora, de dia, se alguém escreveu, com acaso próprio (`hash2`). O teste garante que nada disso muda o resto do mundo.
- **Quem são (`src/life/posting.js`):** `couriersOf` escolhe moradores sem outro ofício fixo. Quem está na estrada não está na rua, nem em casa, nem na sala (`outOf`). Em cena, o cavaleiro monta (`astride`), o cavalo contorna paredes (`trot`) e um barco leva os dois pela água. Na Idade da Pedra vão a pé.
- **Baias (`src/life/mews.js`, `src/build/stables.js`):** uma fileira de baias coberta ao lado da prefeitura, uma por cavalo, no estilo do povo e da era, com placa de carta. O portão fica aberto enquanto o cavalo está fora. Não é salva e os construtores não a enxergam: `ground` procura um lugar livre de casas, portas, ruas, campos e muros, e a fileira sai do caminho quando a cidade precisa do chão. Um golpe a derruba por um quarto de ano. Cidade sem prefeitura tem uma baia só, perto do centro.
- **Sala (`inside/plan.js`, `couriers`):** último cômodo de `townhall` e `hall`, para os outros não mudarem. Balcão de frente para a porta, prateleiras de pacotes, sela no cavalete e mapa das estradas na parede (`PARCELS`, `SADDLE`, `ROUTES` em `kit.js`). Os entregadores atendem, arrumam os pacotes, sentam; quem recebe um pacote sai andando na hora (`Visit.dispatch`). Se a cidade tem prefeitura e salão, a sala que vale é a da prefeitura.
- **O que se manda (`src/ui/post.js`, `src/mortal/parcels.js`):** pedido da oficina (`post.send`), presente para um conhecido de outra cidade (uma coisa; a amizade sobe como num presente em mãos) ou coisas para casa ou oficina própria (até 60 por cavalo). Ninguém sabe como foi antes de o entregador voltar, a não ser quem está lá. Sem ninguém para receber, o pacote volta e espera no balcão. `book.parcels` passa por `cleanParcels`.
- **Tela de pedidos:** os botões de envio saíram. Ela diz onde ficam os entregadores, quanto custa e demora, e aponta a bússola (`M.track = 'post<cidade>'`). As aldeias dos Archaen continuam com os botões até a etapa 6.
- **Mapa:** todo entregador aparece na camada "On the road" com um sinal próprio (cabeça de cavalo), origem, destino e chegada; os que levam algo seu ficam na camada de trabalho, maiores.
- **Acertos no caminho:** o pátio dos mestres de armas (`masters.js`) agora desvia das lojas dos moradores e das baias, e os mestres da Era do Vapor procuram lugar mais longe quando a cidade está cheia. No celular deitado, os botões do mapa não encostam mais no de fechar.
- Testes: `couriers` (12), `post`; no navegador `couriers`.

## Etapa 6: era moderna e quem voa (versão 2.5.0)

- **Delivery office (`HALLS.depot`, `src/build/depot.js`):** toda cidade que comercia ganha o prédio na Era Moderna, logo depois da prefeitura; em mundo salvo já moderno ele aparece pronto. Fachada de tijolo com torre, envelope e portões de garagem; o dos Azhurans (`ZDEPOT`) tem telhado de escamas, chifres e um estandarte com a carta. `houseOf` passa a apontar para ele, e a sala da prefeitura e do salão é murada (`planInside(…, { shut })`): o resto da planta não sai do lugar.
- **Por dentro (`depot` em `inside/plan.js`):** balcões de frente para a rua, bancos, mapa das estradas, depósito de pacotes atrás e um escritório ao lado. Os entregadores trabalham ali e há fregueses de dia; de noite fecha.
- **Vagas e carros:** as baias viram vagas (`BAY` em `mews.js`: mais largas, chão mais plano, sem portão, nada que caia). `VAN` é um furgão na cor do reino. `Traffic._vans` põe os parados e os que andam na mesma lista dos outros carros, então batida, desvio e som já valem para eles. Quem está ao volante fica escondido no carro (`drive` em `posting.js`): sai da vaga de frente, anda na pista da direita, dá a volta no que estiver no caminho, para ao lado da porta do destino, onde o entregador desce, e entra de ré na vaga. Outros carros ultrapassam (`_pass`).
- **Como cada um viaja (`mannerOf`, `wayOf`, `goesBy`):** `air`, `car`, `horse` ou `foot`. O voo é em linha reta, a 720 m por hora, e bandido de estrada não alcança. Guardado como `r.air` na viagem; viagem antiga sem isso termina por terra.
- **Azhurans:** os entregadores são escolhidos entre os que têm asas numa das formas (`soars`); medido, todos os das cidades testadas voam. Em cena viram dragão junto à placa (`beside` procura lugar para um dragão), sobem, cruzam o céu e pousam antes de falar (`bring` em `hornfolk.js`). Sem espaço para virar, correm alguns passos antes. Quem não tem asas usa cavalo; nunca carro.
- **Archaen:** 1 ou 2 por aldeia (`couriersIn`), junto à placa no centro. São escolhidos antes de tudo entre os coletores: quem carrega lenha faz falta numa aldeia pequena. Voam, ou andam quando é a menos de 280 m por terra seca. Os moradores escrevem só para os seus; o jogador manda para qualquer lugar. Os antigos carregadores e os botões da tela de pedidos saíram; o que já estava com eles chega pelas regras de antes.
- **Desenho:** com as lojas de tantos ofícios, só as placas somavam 36 desenhos por quadro. De longe todas são a mesma tábua e contam como uma (`BOARDS` em `render/builds.js`). O que está atrás da câmera já não é desenhado, só faz sombra (`k.back`): as últimas de cada tipo na lista. O corte fica 43° além da borda da tela, olha o pé e o topo, e quem se vira depressa recebe lista nova no mesmo quadro. Conferido ponto a ponto em 36 poses: a imagem é a mesma. A paliçada de longe ganhou pontas e entra mais cedo. Medido no Low de celular, em 21 cidades: em média menos triângulos que antes das lojas.
- **Mapa e conversa:** três sinais, cabeça de cavalo, furgão e asas. No balcão e na estrada cada um fala do seu jeito de viajar.
- Testes: `couriers` (17), `inside`, `build`; no navegador `office`.

## Consertos (versão 2.5.1)

- **Golpes no subsolo (`src/life/hollow.js`):** quem era lançado testava só um ponto à frente, nunca o teto, e a busca do chão, começando dentro da rocha, devolvia um lugar mais alto: o corpo subia pela pedra até a grama. O pior era o boneco (`doll.js`), que não conhecia parede nenhuma; bastava uma mão na rocha. Medido em seis masmorras, 31% dos empurrões simples e até 78% dos fortes acabavam na superfície. Agora `hurl` e `shove` andam em passos de 22 cm e olham joelho, peito, largura e teto; `_base` nunca sobe pela rocha; `release` devolve ao vão mais próximo quem a pedra fechou; e cada junta do boneco volta para o último ponto livre (`_walls`). Vale também dentro das casas.
- **Inimigos das missões (`src/mortal/foes.js`):** só cidades com mais de 24 habitantes têm guardas, mas a ordem de subjugar escolhe as mais fracas a partir de 10. Medido: 9 de 9 ordens impossíveis. Uma vez por segundo `Foes` olha tudo o que o jogador aceitou (tarefas e ordens) e completa o que falta: moradores que pegam em armas (`subdue`, `march`, `war`), gente do exército que vem (`defend`, `war`), a manada da caça (`drive`), o bando no lugar marcado com capitão (`bandAt`), o chefe da masmorra, e o baú que já tinha sido aberto antes do pedido (`relic`). Só conta quem pode ser encontrado, e só chega quem falta. Terminada a tarefa, vão embora. Bater neles não é crime.
- **Mortes que contam:** quem o jogador arremessa ou atropela voando e morre na queda conta para a missão (`_broken`, até 12 segundos depois do golpe). O capitão morto por outra causa também encerra o bando. Numa vila sem governante nem ancião, qualquer adulto fala por ela.
- **Voo do Peacekeeper:** a classe tirava um quarto da velocidade de voo. Como se chega a ela subindo na legião, parecia que o fôlego a mais deixava a pessoa mais lenta (nível 6: 258 km/h; nível 9 com a classe: 216). Sem essa perda; a classe continua sem jeito para arcos e armas de fogo. `topsOf` só cresce com o treino.
- **Avisos no ar:** plantas, poços, estátuas, fogueiras, forjas e camas mediam a distância só no plano. Agora contam a altura (`_over`, `_plant`), e acima de 16 m/s nada do chão aparece. Comida só para quem está mesmo perto; os que voam continuam podendo ser alimentados do ar.
- Testes: `hollow` (8), `foes` (9), `classes`; no navegador `rebels`.

## Peacekeeper: armas leves (versão 2.5.2)

- No lugar da perda de voo, a classe tira 25% da velocidade de ataque com armas corpo a corpo leves (`light: 0.75` em `CLASSES`, aplicado em `handOf`). Leve (`isLight`) é a arma de mão, sem arco nem fogo, que golpeia em menos de 0,7 s: manoplas, garras, facas, espadas de uma mão, bastões, porretes, lanças e a chave do mecânico.
- Não muda: marreta, espadão, foice, corrente, machado e picareta (então cortar árvore e minerar seguem iguais), nem as mãos nuas, que não são arma.
- **Medido (dano por segundo):** no nível 20, manoplas Master 211 (eram 281) e marreta Master 195. Ainda o mais forte de perto; Swordfighter 175 a 186. Uma espada de aço nas mãos dele cai de 130 para 97.

## Subjugar uma cidade: contador e rendição (versão 2.5.3)

- **Causa:** a opção de rendição ficava entre as conversas que somem quando o jogador é procurado (`T.wanted`). Um golpe num morador que não luta já dá 30 pontos, e 25 bastam: a missão parava em "fale com o governante" sem ter o que dizer. O tributo tinha o mesmo defeito.
- **`demand` (`ui/service.js`):** vem antes de tudo na conversa, com preço na cabeça ou cerco. Enquanto alguém luta, "Surrender" aparece travado e diz quantos faltam; depois abre a conversa: o que será deles, os termos (manter as casas ou ajoelhar, só palavras) e a rendição. `opening` dá a fala inicial de cada momento.
- **Quem fala (`_word`, `speaks`, `leader`):** governante, senão nobre ou ancião, senão qualquer adulto; quem está escondido em casa não impede os outros. Vencida a luta (`beaten`), ninguém mais ataca, nem por causa do preço na cabeça; o líder sai de casa e vem até o jogador (`_yields`). Se não sobrou ninguém, a cidade é tomada depois de 15 segundos.
- **Contador (`leftOf` em `foes.js`, `_count` em `ui/mortal.js`):** "Enemies left: N" sob a bússola, para a missão seguida ou para aquela em cujo lugar se está (até 130 m). Vale para subjugar, marchar, defender, guerra, caça, duelo, bando e masmorra. Com a luta vencida, a bússola aponta para o líder, pelo nome.
- Testes: `foes` (11); no navegador `rebels` e `service`.

# Trabalhar com as próprias mãos, roupas e aparência (2.6, dezembro de 2026), em oito etapas

Pedido: cada bancada com uma tela própria, de arrastar, em tempo real; roupas de tecido só no tear; baús de organização livre; estantes em três dimensões; inventário com o personagem; mais cabelos, barbas e roupas. Decisões do dono do jogo:

- a câmera desce até a bancada de verdade, e o mundo segue vivo atrás;
- o atalho de fazer direto fica sempre disponível;
- capricho só dá bônus, nunca falha nem perde material;
- roupas vestem e aquecem um pouco, em lugares separados da armadura;
- textos de explicação somem depois de 5 segundos;
- **no inventário os itens são em pixel art.** As formas 3D são para mesas, baús e estantes;
- **só modo paisagem.** Não há telas, ajustes nem testes para o celular em pé: nele o jogo para e pede para virar o aparelho.

## Etapa 1: a mesa, a bancada e o feito à mão

- **Regras (`src/craft/`, sem desenho):** `steps.js` diz que gestos uma receita pede (`stepsOf`), com que ferramenta e quantas vezes; `couldBe` diz o que as peças postas na tábua podem virar. `gestures.js` lê a mão (`Meter`: batidas, vai e vem, círculos, linha, segurar) e dá nota de 0 a 1. `layout.js` diz onde fica cada coisa.
- **Capricho:** até 15% de chance de sobrar uma peça (`SPARE`) e até 25% a mais de Craft (`LEARN`). `canMake`, `make` e `craftFor` continuam decidindo o que pode ser feito. Nada sai da bolsa antes de a peça ficar pronta; fechar no meio ou ser atacado devolve tudo.
- **Tela (`ui/worktop.js`):** uma classe para todas as estações, com um ajudante por ofício (`loomwork`, `firework`, `anvilwork`). `render/table.js` desenha a mesa, as mãos e as ferramentas por cima do mundo; `render/goods.js` dá forma a todos os itens.
- **Sem bancada:** um pano no chão. Nadando, voando ou montado, abre só o caderno de receitas.

## Etapa 2: tear

- Fiar, tecer (o pano cresce a cada passada) e costurar pelo molde (`craft/patterns.js`). Oito cores de linha, guardadas por tipo de roupa (`Mortal.dyes`, `craft/dyes.js`).
- Tudo que leva tecido e se veste saiu da bancada. Chapéu, couro, livros e móveis ficaram nela. Um teste vigia isso.

## Etapa 3: fogo e fornalha

- Fogueira, lareira, fogão e fogo da cidade: espeto, panela e pedra quente. Virar ou mexer na hora certa adianta o cozimento; nada queima.
- Fornalha: fole, metal líquido, molde e tenaz. Tempo, consumo e risco de explosão são os de antes (`mortal/heat.js`).

## Etapa 4: bigorna

- Aquecer, bater onde brilha, dobrar no chifre, mergulhar e montar cabo, couro ou pedra. Cada família de peça tem a sua sequência. Tocar numa barra mostra o que ela faz.

## Etapa 5: baús e estantes

- **Baú (`ui/trunk.js`, regras em `craft/stow.js`):** as coisas ficam onde se quer, giradas e empilhadas. A pilha é `[id, n, x, z, giro, slot?]`. Baús antigos abrem arrumados.
- **Estantes (`ui/shelves.js`):** estante, suporte de armas e prateleiras da loja, coisa por coisa, com etiqueta de preço na loja. O que está lá é desenhado no quarto (`render/showcase.js`).
- **Lista de slots:** Settings, Chests, Slots (`ui/slotbox.js`, `craft/slots.js`). Cada pilha vai para o slot que se escolhe. Pedido depois da etapa.

## Etapa 6: roupas e inventário

- **Roupas (`craft/clothes.js`):** 15, em cinco lugares (`head`, `top`, `legs`, `feet`, `back`), com calor de 0,05 a 0,15 (chapéu de palha e sandálias não aquecem). A capa de viagem foi para as costas, pode ser usada com armadura e caiu de 0,75 para 0,45.
- **No corpo (`creatures/attire.js`):** outra malha sobre os mesmos ossos, porque a máscara do corpo está cheia (48 de 48 partes). Só o que se veste é montado.
- **O que se veste não fica na bolsa.** `Mortal.wear` move de um para o outro; `spare` conta só a bolsa, `count` conta tudo, `everything` e `allOf` juntam os dois (túmulos). Saves antigos guardavam a peça nos dois lugares: `cleanMortal` tira a da bolsa uma vez, e a marca `apart` diz que já foi feito.
- **Tela (`ui/wardrobe.js`):** `hero/before.js` põe a câmera na frente do personagem, para o lado onde há espaço, desviando de paredes, móveis e fogo. Sem espaço, `Portraits.figure` desenha o corpo inteiro. `mortal/wearing.js` diz o que muda antes de vestir.

## Etapa 7: cabelos, barbas e espelhos

- **Nomes e sorteio (`creatures/styles.js`):** 16 cabelos e 8 opções de barba. Os números dos quatro cabelos antigos não mudaram; "Beard: yes" virou Full. O sorteio de cada morador também não: do cabelo simples que ele já tinha sai um do mesmo tipo.
- **Formas (`creatures/hair.js`):** uma malha pequena por estilo, desenhada só de perto. `creatures/closeup.js` decide o que do corpo simples some e o que entra por cima, inclusive debaixo de chapéu e capuz.
- **Custo medido** numa capital, na qualidade alta: 212 desenhos por quadro em média, contra 201 antes, com os mesmos triângulos.
- **Onde escolher (`ui/stylist.js`):** ao nascer, em "Your form" e no espelho de casa. Na vida em curso a escolha fica em `Mortal.cut`. O avatar guarda peças e cores em `look.on` e `look.tone`.

## Etapa 8: acabamento (versão 2.6.0)

- Manual, `README.md`, este documento, 14 histórias e a vida do barbeiro.
- Rodada completa: 1.400 testes de regras e as 128 cenas do navegador. As cenas de celular só usam medidas deitadas; `portrait` confere o aviso de virar o aparelho.
- Corrigido na rodada: duas animações do CSS tinham o mesmo nome (`beckon`), e o botão apontado nos primeiros passos crescia e sumia em vez de ganhar contorno.
- Testes novos do 2.6: `clothes`, `hair`, `slots`, `stow`, `heat`, `forge`, `loom`, `craft`; no navegador `handwork`, `loomwork`, `cookfire`, `smelt`, `smithy`, `tablesthumb`, `trunk`, `shelves`, `slots`, `outfit`, `outfittouch` e `looks`.

## Fora deste update

Barbeiro na vila, tingir armadura, suporte de armadura com peças reais e guarda-roupa como baú.

# Ícone, carregamento e abertura (2.6.1, dezembro de 2026)

Pedido: ícone do APK mais fiel ao jogo (caixa de papelão aberta com um mundo dentro e uma lâmpada pendurada), tela de carregamento e uma abertura simples com o nome do jogo. Depois ele pediu que as duas fossem uma só.

- **Ícone do app (`android/icon.svg`):** formas planas e cores sólidas, por escolha do dono do jogo. `node tools/icon.mjs` desenha todos os tamanhos. O recorte redondo do Android mostra só os dois terços do meio.
- **Ícone no estilo do jogo (`desktop/`):** guardado para uma versão de desktop, com cantos arredondados e quadrado.
- **A abertura é a tela de carregamento, a pedido do dono do jogo.** O primeiro quadro dela, o porão escuro com a caixa fechada, fica no próprio `index.html` e aparece antes do jogo. Quando o jogo chega, a lâmpada acende na mesma cena. O enquadramento depende só da altura, então a imagem coincide em qualquer tela deitada. A fita de progresso só aparece se demorar mais de 0,8 s (`src/ui/loading.js`).
- **Se o porão, a caixa ou o começo da abertura mudarem,** rodar `npm run build` e depois `node tools/opening.mjs`, que refaz essa imagem.
- **Abertura (`src/basement/intro.js`):** cerca de seis segundos no porão de verdade: a lâmpada acende, a caixa abre, um mundo cresce (`little.js`), o nome aparece ao lado, e a tela escurece até o menu. Toque ou tecla pula, sem apertar nada do menu. Quem pede menos movimento vê a cena parada. No app já sai com som; no navegador, só depois do primeiro toque.
- Testes: `little`; no navegador `intro`. As outras cenas pulam a abertura.

# Fogos dentro de casa e som do ambiente (2.6.2, dezembro de 2026)

- **O defeito:** fornalha, lareira e fogão paravam enquanto o jogador estava dentro do prédio e andavam de uma vez quando ele saía. O tempo dos fogos só avançava em `Stead.update`, que não roda atrás de portas: lá o quadro é `Living.within`. Existia desde que as fornalhas passaram a trabalhar sozinhas.
- **A correção:** `Stead.burn` avança os fogos e as explosões de Calorisites, e os dois caminhos o chamam. Quem lotar uma fornalha dentro de casa agora vê (e sente) a explosão ali.
- **Som:** o que nunca para (ondas, chuva, fogo, vento, vozes da vila, cômodos, cavernas) ficava acima da música e uns 18 dB acima dos passos. Agora fica abaixo da música, cerca de 10 dB a menos em ondas, chuva e fogo. Pássaros, gotas e bichos também baixaram. Os níveis estão em `EVEN` e `MOST` (`src/audio/loops.js`).
- Testes: um em `audio` compara cada som contínuo com a música; no navegador, `hearth`.

# Picareta para cristais e joias (2.6.3, dezembro de 2026)

- Pedido do dono do jogo: **cristais só com picareta de ferro ou melhor, Gemstones só com aço ou melhor.** Antes eram pedra e ferro. O nível de cada minério é o `tier` em `ORES` (`src/mortal/ore.js`).
- Vale também para os cristais que crescem na superfície dos biomas estranhos (`Miner.chip`). Eles quebravam até com as mãos vazias. A recusa é a mesma dos minérios (`Miner._hard`).
- O semideus continua quebrando tudo com as mãos. Cristais e joias de baús, comércio e criaturas não mudaram.

# Novas raças, montarias e tempo de vida (2.7), em sete etapas

Pedido: duas raças jogáveis com classe própria (Hyrans e Harpins), inventário e movimentos para as montarias, tempo de vida por raça e ajustes nas vilas. Decisões do dono do jogo:

- Hyrans e Harpins só aparecem em caixas novas ou pelo modo divino; mundos salvos ficam como estão;
- um reino Archaen por mundo, com várias vilas;
- Archaen e Azhurans crescem como humanos e só depois envelhecem devagar;
- as duas raças novas são reinos normais, com estradas, comércio, tratados e guerras.

## Etapa 1: Archaen, tempo de vida e ajustes

- **O nome:** a raça que se chamava Astranthropus agora é **Archaen**. No código ela continua sendo `astran`, para os saves abrirem. A crônica de mundos salvos troca o nome ao abrir.
- **Um reino só:** famílias e visitantes fundam vilas do reino que já existe (`Life.kinRealm`). Só a ferramenta de povos cria outro (`k.extra`), e a vila que o jogador lidera continua sendo dele. Em mundos salvos, `unite` (`conquest.js`) junta os reinos no maior, e `follow` (`citizen.js`) leva junto carreira, dívidas, feitos e tarefas do jogador.
- **Tempo de vida (`src/life/ages.js`):** `slow` em `races.js` diz quantos anos cada raça leva para um ano humano depois dos 20: 4,6 para os Archaen (cerca de 300 anos) e 2,13 para os Azhurans (cerca de 150). `humanAge` é a única conta, e tudo que pergunta se alguém é velho passa por ela. Quem mora num mundo salvo continua a mesma pessoa, com a mesma aparência e mais anos (`slotLife`, `older`).
- **Vilas com pouca gente:** quem é mandado a uma vila da legião sempre encontra com quem falar. Se há menos de dois adultos à vista, chegam dois (`peopled`, em `people.js`). Uma vila só de crianças, que não esteja dominada nem seja do jogador, se desfaz.
- **Gemas e geodos (`ore.js`):** cada gema fica sozinha no seu veio e um quarto dos veios sumiu; um quinto dos veios de geodos também, com a mesma quantidade em cada um. Os outros minérios ficaram exatamente onde estavam, o que um teste confere.
- **Cabelo afro:** ganhou um forro por dentro. Nos penteados com risca, as mechas flutuavam um pouco acima da cabeça e foram deitadas nela.
- Testes: `ages`; novos casos em `ore`, `races` e `foes`.

## Etapa 2: montarias

- **Botão de montar:** `Riding.near` procura o animal do jogador mais próximo que carregue alguém (3 m, de qualquer lado; entre dois, o que está à vista). O botão redondo (`bRide`, tecla U) só existe enquanto há um, e montado serve para descer. O rótulo no meio da tela abre a sela e as bolsas. Cavalgando, nenhum rótulo fica na tela; parado, os dois voltam.
- **Carga (`src/mortal/pack.js`, tela `src/ui/packs.js`):** guardada no próprio animal: `p.saddle`, `p.bags`, `p.load` (`[id, n, lugar]`, quatro lugares por bolsa) e `p.worn`. `bagsOf` dá de 2 a 6 bolsas pelo tamanho da espécie. A tela é a do baú em lugares (`SlotBox`), com mais uma zona para a sela e as bolsas em si. Tirar uma bolsa passa o conteúdo para as outras; sem espaço, ela fica.
- **Nada se perde:** animal morto ou solto deixa um baú no chão seco mais próximo (`Hands._cargo`), e o túmulo do jogador recebe o que os animais dele levavam. Um livro escrito que esteja numa bolsa continua com o texto (`booksIn`). Com a bolsa do jogador cheia, a sela não sai do animal (antes sumia).
- **No corpo (`buildSacks`, em `tack.js`):** pares pendurados atrás da sela e, se falta garupa, à frente dos joelhos; a bolsa ímpar é um rolo atravessado. `hooksFor` mede no relevo onde há tronco embaixo.
- **Salto e golpe (`src/creatures/moves.js`):** dez golpes (empinar, chifrar, bote, patada, tromba, pescoço, cauda, mordida, bicada, investida) e quatro saltos (casco, pata, pesado, duas pernas). `wayOf` escolhe pela espécie ou, em criaturas de outros mundos, pelas partes do corpo. Os animais selvagens usam os mesmos golpes. A altura do salto depende do peso (`springOf`).
- **Dano do animal (`Riding.strike`, `force`, `land`):** o maior entre a mordida da espécie e o peso dela, com até 50% a mais pela corrida, para onde o jogador olha. Amigos e outros animais do jogador são poupados. Sem sela, golpear custa equilíbrio. Arco e armas de fogo não fazem o animal golpear.
- Testes: `pack`; cena: `mounts`.

## Etapa 3: Hyrans

- **Corpo (`src/creatures/hyran.js`):** os ossos do corpo humano mais quatro de cauda e dois de orelha. A roupa, o cabelo e as poses são os de sempre; por cima vai uma malha pequena com orelhas e cauda (`buildParts`). `folk.js` é o único lugar que sabe de quem é o corpo (`folkOf`, `rigOf`, `partsOf`, `bodied`), e tudo que desenha gente pergunta a ele: figuras, avatar, retratos, bonecos caídos, restos e espaço. Penteado novo 16, *Straight*.
- **Raça (`races.js`):** `roams` (até que era vagam), `herb` (não comem carne), `kicks`, `tall`, `swift` (velocidade dos que aparecem na vila), `run` 40 km/h e `runMost` 70 km/h. Não usam o regulador de velocidade. O treino é o de Breath.
- **Chute:** `weapon()` devolve *Kick* com as mãos vazias; os outros Hyrans também chutam até a era do vapor. Desde a etapa 4 é um tipo de golpe próprio, `kick`.
- **Comida:** `flesh` marca carne, peixe, ensopado do caçador e caldo de osso; `refuses(cul, item)` é a única regra e vale para o jogador, presentes, lojas, encomendas e tarefas. Seis pratos novos (`porridge`, `rolls`, `biscuits`, `salad`, `wanderpot`, `flowertea`). A salada é feita à mão. A loja do caçador guarda `h: 1` e vira a do coletor (`shopOf`), sem mudar de lugar nem de dono.
- **Vida nômade (`src/life/nomads.js`):** `t.camp = { s, i, y, down }` guarda os lugares, qual é o atual, desde quando e se as tendas estão descendo. Uma vez por mês `wander` vê quem já ficou sete anos: ninguém parte com hóspedes a caminho (espera no máximo meio ano), com o jogador dentro de uma tenda, sitiado ou dominado. As tendas somem uma a uma (`strike`), a vila vira uma unidade `clan` (`t.trek`) e anda a 110 m por hora do jogo; `t.x, t.z` seguem a unidade, então tarefas, bússola e mapa apontam para onde o clã está. Na chegada, as lojas são armadas de novo com os mesmos donos (`replant`).
- **Quem está à vista (`camping.js`, `crowd.js`):** as mesmas pessoas da vila marcham em coluna dos dois lados de três carroças puxadas por cavalos (`file`, `walkOn`), e cada uma ganha outra porta no acampamento novo (`renest`).
- **Limites:** um clã tem no máximo 66 pessoas, não tem campos, salões, muros, estradas nem entregadores, e não vende terreno (desde a etapa 4 tem uma mestra: a da pista). Caravanas só vão até ele se ele ainda estiver lá quando chegarem. Os lugares do ciclo ficam reservados (`kept`).
- **Guerra:** quatro em cinco cercos encontram cinzas frias (`flee`). Um clã conquistado paga ao novo reino e continua andando.
- **Fim da vida nômade:** quando o reino chega à Age of Castles, ou quando alguém que não vaga passa a liderar a vila (`settle`).
- **Construções (`src/build/plains.js`):** `YURT`, `YURT2`, `WORKYURT` (loja), `RIDGE` (casa comprida da Age of Castles) e `MANE` (sobrado com torre). O estilo chama-se `plains`; o resto da vila usa as formas de madeira. Tendas crescem e encolhem sem andaime.
- **Onde aparecem:** opção *Hyrans* ao criar a caixa, ferramenta de povos e, em caixas infinitas novas, o primeiro mundo e um em cada três habitados. O sorteio das caixas antigas não muda.
- Magia de poços e escolas continua só para humanos, como já era.
- Testes: `hyrans`; cena: `hyrans`.

## Etapa 4: competições e Thoroughbred

- **Quando (`src/life/derby.js`):** uma estação é um dia de jogo, e a que vale às 15 h conta para o dia todo (`dayOf`). Há corrida no verão e no outono: das 13h30 às 15 h a vila se junta na pista, às 15 h eles correm, até 17h30 vêm os presentes. Vale para toda vila Hyran de pé, com 12 pessoas ou mais, acampada ou já de casas, e sem cerco.
- **Regras antes da imagem:** `hold` decide tudo com `hash2`, sem tocar no sorteio do mundo: quem corre (`fieldOf`, até 6 homens, 38 a 48 km/h), a ordem, quem ganha o quê e que casais se formam. Uma mulher escolhe por gosto próprio, pelo dia e só um pouco pela colocação; o vencedor ganha algo em pouco mais da metade das corridas. Até 3 casais por vila (`t.pairs`), que à noite se sentam juntos perto do fogo. A última corrida fica em `t.run`. O que ninguém viu acontece do mesmo jeito (`unseen`, uma vez por mês).
- **Pista (`trackOf`):** 90 m de chão seco, plano e aberto ao lado da vila, longe de casas, campos, buracos e entradas de cavernas, e com o menor número de árvores. Onde as árvores estão só se sabe perto da câmera, então a pista é escolhida quando alguém chega, e fica onde está enquanto o chão continuar livre. Numa vila de morro as exigências são menores. Portão com corda de bandeirolas, estacas dos dois lados e o sino na outra ponta (`things`).
- **O que se vê (`Derby`):** entra na multidão em dois pontos, `plan` (para onde vão) e `act` (como se movem durante a corrida). Os corredores seguem a regra ao metro. Quem assiste comemora. As mulheres andam até o escolhido e estendem o presente (pose `offer`); quem ganha uma guirlanda passa a usá-la.
- **O jogador (`src/mortal/runner.js`):** homem Hyran, no portão, pelo rótulo; os outros o esperam. Largada queimada manda de volta ao portão; montaria, voo ou galope não valem. A amizade com cada mulher pesa na escolha dela, e aceitar um presente vale 12 de amizade. Mulher Hyran dá um presente a um corredor na conversa, uma vez por corrida, valendo uma vez e meia. Qualquer morador diz quando é a próxima e marca o portão na bússola.
- **Classe `bred`:** só Hyrans. Novo tipo de golpe `kick` (`kindOf`, `kicks`): vale para as mãos vazias de quem chuta, e as outras classes o tratam como tratavam o punho. Um deus com a classe também chuta. A corrida da classe entra em `Star.legs`, porque a velocidade dos Hyrans não passa pelo mesmo lugar que a dos humanos.
- **Armadura (`laden`):** qualquer peça no lugar da armadura que não seja o traje da classe apaga vantagens, golpes melhores e técnicas. Roupas, amuletos, faixas e acessórios não contam.
- **Itens:** as ferraduras ficam nos **pés** e mudam o próprio chute (`hoof`), as pesadas com mais dano e empurrão, as leves com mais ritmo e corrida. Traje de corrida no lugar da armadura, ferradura da sorte ao lado. Uma peça de classe agora pode estar em qualquer lugar do corpo (`on`).
- **Técnicas (`skills.js`):** *Double kick* (coice em volta), *Vault* (8 m, um pé à frente), *Stampede* (cerca de 30 m em linha, com a câmera como leme) e *Full gallop* (8 s, `GALLOP` 140 km/h, metade do tempo entre golpes). No galope os chutes saem sozinhos em quem é hostil, quem fica na frente é atropelado, e quem está em paz só é empurrado para o lado.
- **Mestre:** a pessoa que cuida da pista (*Keeper of the track*) fica ao lado do portão, mesmo num acampamento, e viaja com o clã.
- **Item novo para todos:** *Flower garland*, de linho e ervas, feita na bancada.
- Testes: `derby`; cenas: `derby` e `bred`.

### Estações de 3 dias (pedido depois da etapa 4)

- **Opção da caixa (`season`, 1 ou 3):** escolhida ao criar, vale para a caixa inteira (num universo infinito, para todos os mundos). Caixas antigas têm estações de 1 dia.
- **`src/life/calendar.js`:** `LONG`, `DAYS`, `HOURS`, `SECS`, `DAY` e `HOUR` são exportações vivas, trocadas por `keepTime` quando a caixa abre. Só há uma caixa aberta por vez. Ninguém mais deve escrever 4 ou 96: `dayIn(ano)` dá o número do dia, e uma duração em dias é `n * DAY`.
- **O que é em anos** (idade, gravidez, reinos, os sete anos dos clãs, árvores, impostos) dura três vezes mais dias. **O que é em dias** (colheita, lã, cartas, fornalha, estoque das lojas, chamada da legião, o medo dos animais, arbustos colhidos) dura os mesmos dias.
- As velocidades *Seasons* e *Years* ficam três vezes mais rápidas nessas caixas, e as catástrofes por ano continuam as mesmas. As corridas dos Hyrans caem no dia do meio do verão e do outono. A data mostra o dia da estação.
- Testes: `calendar`; cena: `seasons`.

## Etapa 5: Harpins

- **Corpo (`src/creatures/harpin.js`):** os ossos do corpo humano mais quatro de cauda, quatro de cada asa e um de cada orelha. O corpo comum perde as panturrilhas, as botas e os pés (`unshod`) e ganha pernas de ave, asas, gola, cauda e tufos. `folk.js` diz quem tem um corpo próprio por baixo (`baseOf`, `baseName`). As penas têm uma quinta cor, tirada da cor do cabelo (`plumeOf`). As asas dobram de dois jeitos: altas, ao lado da cabeça, e baixas (`snug`) dentro de casa e na escada, para não tapar a câmera.
- **Roupa:** nada vai nas costas nem nos pés. O desenho tira capa, manto, botas, sandálias e barra da calça (`attireOf` com `wings` 2), e o jogador ouve um não ao tentar vestir (`refusal`).
- **Raça (`races.js`):** `woods` (moram na mata), `glides`, `band`, `eyes` 3, vida e golpes a 85%, corrida de 19 a 22 km/h (um humano corre a 23), voo de 90 a 170 km/h, `dives` 380 km/h, queda só machuca acima de 62 m/s e nunca mais de 9 pontos.
- **Voo (`src/hero/wings.js`):** quatro estados em `h.how`. Sem correr, para a frente: `glide`, desce 1 m a cada 9 e tende a 64 km/h. Correndo: `flap`, até o que o treino permite. Olhando para baixo: `dive`, com as asas mais recolhidas quanto mais íngreme o olhar. Parado: bate as asas no lugar. A velocidade é guardada à parte da direção, então o mergulho vira altura de novo ao puxar para cima. Fôlego por segundo: 3 batendo, 1,05 em cruzeiro, 0,45 parado e 0,1 planando ou mergulhando. Sem fôlego as asas não batem, mas ainda seguram.
- **Perto do chão (`sinks`, `open`):** a descida permitida é a de uma curva de 105 m/s² até 1,5 m do chão; o que passa disso vira velocidade para a frente, e o Harpin sai rasante sobre a grama.
- **Rasante (`Star._stoop`, `preyOf`, `stoopOf`):** a presa é quem está no caminho da descida, até 160 m. Gente em paz só conta se a mira estiver nela, crianças e amigos nunca. Nos últimos 45 m o corpo se ajeita sozinho até o alvo. Dano `0,0165 × v²` (v em m/s) mais metade do dano da arma: 60 a 220 km/h, 184 a 380 km/h. Depois do golpe ele sobe de novo. Um voo comum não derruba ninguém. A trava de mira de verdade fica para a classe, na etapa 6.
- **Visão:** o nome de quem está na mira aparece a 78 m em vez de 26, a mira alcança 120 m, e a bússola mostra as quatro vilas mais próximas em vez de uma.
- **Casas (`src/build/aerie.js`, `LIFT` em `foot.js`):** `NEST` (vime), `PERCH` (tábuas, da idade do ferro em diante) e `AERIE` (dois andares e mirante, da Age of Powder em diante), a 4,3, 5 e 5,6 m; as duas primeiras também em volta de um tronco (`NESTREE`, `PERCHTREE`), quatro em cada dez. O que é de todos (fogueira, mercado, forja, templo) fica no chão, no estilo de madeira. A casa do jogador nunca nasce num tronco.
- **Plataformas e pontes (`src/life/lofts.js`):** tudo é calculado de onde as casas estão, nada é salvo. Cada plataforma tem três pontos de ponte (esquerda, direita, frente). As pontes têm até 13 m, inclinação de até um terço, não cruzam outras, não passam por casas e deixam 2,4 m livres embaixo. `boardsAt(l, x, z, under)` devolve a tábua mais alta que não esteja acima de `under`; por isso quem anda embaixo continua embaixo. As pontes ficam fora de `Decks` de propósito: caravanas e trânsito não podem subir nelas.
- **Escada de corda:** pendurada na frente. Rótulo *Climb the rope ladder* / *Climb down…* para quem não tem asas (`Visit.rope`, `Rider._climb`, pose `climb`). Quem leva um golpe solta. Moradores sem asas também sobem por ela (`rungs`).
- **Vida em bando (`src/life/flock.js`):** grupos de cinco (`bandOf`) dividem o mesmo recado por meio minuto: catar, caçar um animal, ajudar numa obra, voltar ao armazém. Voam com `soar` (`starfolk.js`), que agora sabe chegar a uma altura (`a.lift`). À noite entram pela porta no alto; no fim da tarde sentam na beira da plataforma. Golpear um deles enfurece todos os adultos a até 60 m, e eles sobem atrás de quem voa.
- **Companheiros:** um amigo Harpin voa ao lado do jogador e desce com ele (`wingman`); os outros aparecem na plataforma quando o jogador sobe. A casa própria numa vila Harpin também fica em postes, em todos os níveis, com o estábulo no chão.
- **Reino normal:** estradas, tratados, comércio e guerra como os outros. Entregadores vão pelo ar; exércitos e colonos também (`u.air`, em linha reta, 1,7 vez mais rápidos e sem barco). `raceOf(c).fly` deixou de querer dizer Archaen; quem se isola agora é `apart`.
- **Onde aparecem:** opção *Harpins* ao criar a caixa, ferramenta de povos e, em caixas infinitas novas, o primeiro mundo e um em cada três habitados. Uma caixa sem Harpins é byte a byte a mesma de antes.
- Testes: `harpins`; cena: `harpins`.

## Etapa 6: Skyreaver

- **Classe `reaver` (`src/mortal/classes.js`):** só Harpins (e deuses). Novo tipo de arma `spear` (`kindOf`); para as outras classes a lança continua como era. Lanças 12% a 40% mais fortes e um pouco mais rápidas, rasantes 10% a 40% mais fortes, asas que gastam de 10% a 30% menos fôlego.
- **Dano pela velocidade (`windOf`):** no chão todo golpe vale 0,75, com qualquer arma. No ar vale 1 parado e cresce em linha reta com a velocidade: a 170 km/h, 1,5 vez no nível 1 e 2,1 vezes no nível 20. Arcos e armas de fogo não ganham nada no ar. As técnicas já contam a velocidade por conta própria (`sky`), para não valer duas vezes.
- **Trava de mira (`Skills._prey`, `_ring`):** voando com uma lança e com o *Stoop* pronto, três arcos azuis giram em volta de quem o rasante acharia, até 120 m e perto de onde se olha. Inimigos vêm antes; gente em paz só conta se a mira estiver nela, e crianças, amigos e companheiros nunca.
- **Um corpo guiado (`Hero.led`):** enquanto uma técnica voa, ela dá a velocidade do corpo e o voo comum espera. Bater no chão ou numa parede no caminho não machuca; preso por um quarto de segundo, ou depois de 6 s, a técnica desiste.
- **Técnicas (`skills.js`):** *Stoop* (cai no alvo até 380 km/h, seguindo-o; do chão, sobe primeiro uns 13 m), *Impale* (até 17 m; quem tem até 2,3 m fica preso na lança por 5 s, ou mais com o arpão, perde sangue e vai junto; o botão de ataque solta, e a queda decide o resto; os maiores só sangram), *Updraft* (25 m para cima em menos de um segundo, e quem está embaixo é jogado para longe) e *Chain stoop* (até 6 rasantes, cada um num inimigo diferente; até o último, os golpes machucam metade).
- **Itens:** lança longa (muito dano, 3,7 m de alcance, lenta), arpão leve (rápido, puxa o alvo, segura por mais tempo), arreio de penas (no lugar da armadura, deixa as asas livres, voo mais rápido e mais barato) e anéis de garra (acessório; rasante mais forte e golpes críticos). Só aparecem em lojas Harpins. Na mesa, o arreio e os anéis têm modelo próprio (`strapsOf`, `ringsOf`), porque sem corpo eles não param em pé.
- **Pose `lance` (`human.js`):** as duas mãos na haste e a ponta para onde se vai.
- **Mestre:** *First of the spear wing*, em toda vila Harpin com 12 pessoas ou mais, no chão livre embaixo das casas, com um boneco de treino e um suporte de armas.
- Testes: `reaver`; cena: `reaver`.

## Etapa 7: acabamento (versão 2.7.0)

- **14 histórias**, uma em cada categoria de livro, e quatro vidas em `lives.js`: *keeper of the track* e *fire-carrier* (Hyrans), *ladder-maker* e *wind-reader* (Harpins). Cada livro *Lives* de uma vila deles traz uma dessas entre cinco. Os dois povos ganharam também os próprios ditados (`SAYINGS`, em `lore.js`).
- **Livros sobre os vizinhos (`studies.js`):** Hyrans e Harpins agora têm descrição de casas e costumes. Sem ela, a frase sobre as casas saía com "undefined". A dos Archaen conta com as várias vilas do reino.
- **Corrigido:** anos escritos em algarismos saíam como "132th"; agora "132nd" (`ordinal`, em `words.js`).
- Manual e `README.md` dizem quanto vivem Archaen e Azhurans e falam do reino único dos Archaen.
- **Saves da 2.6.3:** três caixas feitas com o código antigo abriram com todas as vilas. Quatro reinos Archaen viraram um, nenhum povo novo apareceu, e classes, itens, sela e animais do jogador ficaram iguais.
- **Vilas Harpins com poucas casas:** em terreno acidentado o plano da vila parava com 10 lugares, 7 deles guardados para prédios comuns, e sobravam 3 casas para 160 moradores. Como as casas ficam em postes, o plano deles agora procura até 30 lugares e aceita até 2,9 m de desnível (`planTown`, em `layout.js`). Os outros povos têm o mesmo limite em cerca de 4% das vilas desde antes do 2.7; ficou como está, para não mudar mundos salvos.
- **Fogueira no celular:** com nove ingredientes ou mais, o botão *More from the bag* cobria um monte de itens. Agora fica no alto, à direita.
- Rodada completa: 1.494 testes de regras e as 137 cenas do navegador.
- Testes novos do 2.7: `ages`, `pack`, `hyrans`, `derby`, `calendar`, `harpins`, `reaver`; no navegador `hyrans`, `derby`, `bred`, `seasons`, `mounts`, `harpins`, `reaver`.

# Correções e ajustes (2.7.1, dezembro de 2026)

Pedidos do dono do jogo depois de jogar a 2.7.0.

- **Rasante:** ao acertar, a corrida se desliga (`Pad.calm`), no rasante comum e nas técnicas da lança, e o Harpin plana. No teclado, só volta quando Shift é solto e apertado de novo.
- **Aves (`src/mortal/birds.js`, `src/ui/birds.js`):** vale para os voadores domados em que não se monta (`carries`). Sentam no ombro, um de cada lado, com o jogador andando, correndo ou parado; o terceiro fica no chão ou no ar, como antes. Saem quando ele voa, nada, monta ou entra numa porta. No ombro são desenhados menores. Na primeira pessoa não aparecem.
- **Cartas:** *Send a letter*, na página People, ou direto no pedido da oficina. Uma coisa leve (até três iguais num pedido) para um amigo, um cliente de outra cidade ou um governante. 620 m por hora, sem taxa nem bandidos, e a ave volta para onde o jogador estiver. Presente de diplomata pode ir assim. Amizade, paz e tudo que um governante pediu (`inPerson`) exigem a presença.
- **Corridas dos Hyrans:** só no primeiro dia do verão e no primeiro do outono, também com estações de 3 dias (`runDay`).
- **Caravanas:** escolhiam um destino a até duas cidades de distância, e a estrada passava pelo meio da primeira. Agora param um dia em toda cidade do caminho (`through`, `leg`), e o prazo das encomendas conta essas paradas. Também descansam numa cidade que foi dominada durante a viagem. Com o tempo acelerado, ficam à vista por pelo menos 5 segundos.
- **Mapa:** abrir o mapa não para o mundo (`modal.live`, `Ui.stopped`). As marcas de entregadores, caravanas, legiões e das aves com carta (`onWing`) andam enquanto se olha, e o cartão da marca escolhida se atualiza (`Atlas._pass`, `same`). O personagem fica parado. Um golpe fecha o mapa. Nas outras telas nada muda.
- **Conversas e menus:** as pessoas já paravam, mas o relógio do mundo continuava, então a carroça ia embora. Agora o mundo inteiro espera (`Living.tick`). Nas bancadas o tempo segue, como antes.
- **Gathering:** habilidade nova, para o que se colhe com as mãos. A chance de achar um a mais vai de 4% a 90%, e de achar dois cresce depois (`moreOf`).
- **Troncos:** pontas fechadas nos troncos caídos, nas toras das fogueiras, nos bancos de tora em volta da fogueira da vila, na jangada, nos galhos e no pé das árvores derrubadas (`Geo.tube` com `cap` 2, `lidded`). O tronco morto se desfaz quando se pega a madeira (`Woods.crumble`).
- **Tocha:** na terceira pessoa é a mão esquerda que a levanta, com a chama para cima.
- **Lojas:** o jogador pode fechar a sua (`q.shut`): ninguém compra nem encomenda, mas o que está separado ainda é buscado. A do minerador perdeu a bigorna, e a do diplomata ganhou uma bancada de trabalho.
- Testes: `tweaks`, e um novo em `caravans`; cenas: `birds` e `follow`.

# Correções, minérios e distância (2.7.2, dezembro de 2026)

- **Árvores que sumiam depois de uma caverna:** as formas das plantas ficam em duas texturas (`src/render/plants.js`). Embaixo da terra nada é desenhado, então o que era guardado várias vezes seguidas perdia as linhas anteriores, e uma textura que crescia chegava quase vazia à placa de vídeo. Agora o que não foi enviado espera, e uma textura nova vai inteira.
- **De dentro para fora:** com o teto fechado sobre a cabeça, o jogo deixava de desenhar o lado de fora, mesmo para quem olhava pela saída. `Rider._light` procura a luz do dia em volta (5 olhares por quadro, até 44 m). Se ela está à vista, a terra, a água e as plantas são desenhadas, e o escuro vai sumindo de 26 m até 3 m da saída.
- **Memória:** oito segundos depois de sair de uma caverna, os pedaços de rocha que ninguém vê são soltos e os workers esquecem o que calcularam (`Terrain._air`, mensagem `rest`). Em dez cavernas a memória do jogo vai de 68 para 73 MB e para aí.
- **Entradas de cavernas e buracos:** `mayOpen` pergunta em 0,08 ms se um pedaço pode ter abertura (nunca diz não por engano), e só então a rocha é calculada. Pedaços grossos sabem que há uma caverna neles (`gapes`, `tile.mouth`). O alcance (`q.mouth`) cresce com a altura e a velocidade (`terrain.high`), e o que está à frente do voo é pedido antes (`terrain.lead`). Acima de uns 130 m as cavernas eram desligadas; não são mais. No Low, a pé, só as próximas são refinadas, para caber nos 220 mil triângulos. Medido: a 170 km/h a entrada aparece a 303 m (antes 106), a 380 km/h a 248 m (antes 51).
- **Minérios (`src/mortal/ore.js`):** 1 a 5 rochas por veio, 2 ou 3 em 68% deles (`heap`). As pedras com `few` mantêm o número antigo. Do ferro para cima há `core`: a profundidade a partir da qual o minério é tão comum quanto antes; no começo da faixa são 30% (`wealth`). Dois veios do mesmo minério não ficam colados (`crowded`). Em mundos salvos só somem rochas, nenhuma muda. Há cerca de 45% do minério comum de antes e 90% das pedras raras.
- **64 por espaço (`STACK`):** bolsa, bolsas da montaria, baús e estantes da loja. Pilhas antigas de até 99 são divididas enquanto há lugar (`divide`); o que não acha lugar fica como está.
- **Estantes da loja:** quando a pilha enche, começa outra do mesmo item, com o mesmo preço (`Shops.price`). O freguês escolhe por tipo, não por pilha.
- **Contratado:** entrar na loja esvaziava o caixa, e no segundo dia sem salário ele ia embora. Agora o salário fica no caixa (`Shops.mine`), o que falta sai da bolsa do dono (`purse`), e quem está na rua é chamado para dentro (`Visit._helper`).
- **Fechar a loja:** botão na aba Business.
- **Bigorna:** o livro mostra os tipos ao lado (`src/craft/wares.js`), tudo em figuras pequenas e, embaixo, o que a escolhida pede. No celular cabem 16 onde cabia uma.
- **Primeira pessoa:** o aviso de ação só aparece quando o olhar passa pela coisa (`src/mortal/gaze.js`).
- **Render distance:** cinco passos (`REACH`, `stretch`); Normal é igual ao que era. A pista dos Hyrans não depende mais dela (`FAR` em `src/life/derby.js`): sumia para quem estava no sino num aparelho que mostra pouca gente.
- **Portais:** quem atravessava com um bicho na mira levava a mira junto, e o nome dele não existe no outro mundo (erro raro na tela). Uma vida que começa num mundo esquece quem estava à vista (`Hands.begin`).
- **Casas de dois andares:** o andar de cima avança sobre a rua e não tinha a face de baixo, então se via o céu pela borda. `ledge` em `src/build/parts.js` fecha a casa medieval (embaixo do segundo andar e no topo da base de pedra) e a vila; na casa-loja a parede de baixo agora encosta na de cima.
- Testes: `stacks`, `wares`, `gaze`, novos em `ore`, `tile`, `plants` e `settings`; cenas: `gaze` e `mouths`.
- **Só o que está à vista (`src/render/sight.js`, commit separado):** já ficava de fora o que estava atrás da câmera. Agora também o que morros e casas escondem, sem neblina.
  - Em volta do olho há círculos cortados em 256 fatias. Cada pedaço de chão diz até que altura é sólido (`tile.low`, 8 por 8 blocos), e as casas fechadas contam com paredes menores do que são e sem o telhado (`hides` em `src/build/foot.js`). Para cada fatia fica anotado quanto é preciso olhar para cima. O que está mais baixo não é desenhado. Na dúvida, desenha.
  - Vale para quem está a pé ou voa baixo e devagar (até 45 m, até 32 m/s). Morros e casas têm contas separadas (`View`). A dos morros é refeita em partes, a cada 40 cm andados, e a anterior vale até 1,5 m. A das casas é refeita a cada 17 cm, porque o que se vê ao lado de uma parede muda a cada passo. Cavar ou derrubar uma casa mostra na hora o que havia atrás.
  - Objetos, salas e minérios fora da tela não são desenhados (`Deeps.cull`), mas fazem sombra. As casas da superfície não são desenhadas para quem está fechado numa caverna.
  - Virar a câmera refazia a lista de plantas 13 vezes em 40 quadros; agora são 3, porque a lista já inclui o lado para onde se vira.
  - Medido: 12% a 14% menos triângulos numa vila, 20% num vale, 1% a 4% em campo aberto e na mata, até 17% menos chamadas. As imagens com e sem são iguais (cena `sight`, teste `hidden` com raios contra o relevo e contra cada casa), menos na fresta de um pixel que já havia entre os andares de algumas casas.
  - `app.terrain.spare = false` desliga tudo.

# Animais, distância e dragões (2.7.3, dezembro de 2026)

Pedidos do dono do jogo depois da 2.7.2.

- **O defeito dos animais:** desde "cada bando no seu território", dois bandos ficavam a uns 100 m um do outro, e um aparelho que mostra pouca gente só procurava animais a 72 m. Medido num celular no Low: 2 a 4 animais num raio de 150 m, nenhum em metade dos lugares, e quase toda espécie com um bando só no mundo.
- **Agora:** 13 a 17 animais em 2 ou 3 bandos no mesmo teste, e nenhum em 0 a 4 de 60 lugares. Não voltou a confusão de antes: há 2 a 5 bandos em 120 m, e o caçador continua longe da presa.
  - `gapOf` (`src/life/range.js`): quem pasta junto exige só metade do espaço; caçadores exigem tudo.
  - `Wilds`: cada região pertence a poucas espécies (`_native`), a terra boa é quase toda ocupada e há vazios entre os lugares (`_taken`). Um pedaço guarda o mesmo bando por um ano, não por um dia.
  - Mais bandos na caixa inteira (`LIMITS`), com um segundo e um terceiro perto do primeiro. Custa 9 ms por ano simulado num mundo médio (antes 6). Caixas salvas enchem aos poucos, conforme os bandos se dividem.
  - `beastFar`: animais têm distância própria, que um aparelho lento quase não reduz.
- **Ciclo de vida (`src/life/litter.js`):** cada animal tem ano de nascimento, sexo e um fim (`a.life`). Vive de 3 anos (coelho) a 60. Um ano são 4 dias.
  - **Filhotes:** nascem na primavera ao lado de uma fêmea adulta, com 36% do tamanho, e crescem até um décimo da vida. Seguem a mãe, mamam, brincam.
  - **Outono:** machos se medem, sem ferir, e cortejam.
  - **Velhice:** deita e morre. O corpo alimenta os outros, e o bando ganha um filhote na primavera (`h.due`). Ninguém morre só porque o jogador voltou depois de muito tempo.
  - **Caça:** o bando escolhe a mesma presa, de preferência filhote, velha ou ferida, chega perto sem ser visto e corre (`a.hush`, `a.dash`). Perto de um em cada cinco ataques dá certo, e todos comem. O medo passa de um para outro (`rouse`).
  - Um bando se recupera na primavera de um ano ruim (`Wilds._spring`), e terra livre recebe outro bando no ano seguinte.
  - Um filhote domado cresce com o jogador (`raise`) e só carrega alguém com 75% do tamanho.
  - Animais fora da vista param a 85 m, não a 45, então a vida segue em volta do jogador.
- **Árvores e casas longe:** eram desenhadas até o fim do mundo. Agora quem está num corpo vê árvores até 190, 320 ou 520 m (Low, Medium, High) e casas até 270, 430 ou 700, vezes a opção Render distance. Perto do limite elas somem no chão aos poucos (`uWood`, `Builds._there`). A altura conta pela metade, então a vila embaixo de quem voa continua lá. Torres são vistas de mais longe. O deus que olha de cima vê tudo. Num vale e numa costa são 18% e 28% menos triângulos.
- **Dragões no mapa:** todos os selvagens, na cor do elemento, onde estão naquele momento, com o que fazem (na toca, voando, a caminho de uma cidade). Botão próprio na linha de filtros.
- Testes: `litter`, `farther`, novos em `wilds`, `atlas` e `settings`; cena: `meadow`.

# Armaduras completas e várias vidas (2.8.0, janeiro de 2027)

Pedido do dono do jogo: mais peças de armadura para todos e para cada classe, com a defesa do peitoral dividida entre elas e um bônus para o set completo; NPCs possuídos que não somem e guardam o que o jogador deixou; várias vidas ao mesmo tempo, com troca direta como no GTA V. Feito em sete etapas, com teste dele entre uma e outra.

**Decisões dele**

- Capacete, calças e botas usam o lugar das roupas; o armário muda só a aparência.
- O efeito especial é dividido entre as peças, e as quatro juntas dão um bônus.
- Quem espera como NPC morre de tudo que mata um NPC. O jogador é avisado, e o túmulo aparece no mapa com itens e dinheiro.
- Enquanto é NPC, vive perto de onde ficou.

## Etapa 1: peças para todos

- **54 peças:** capacete, calças e botas dos 16 materiais, de pele e de couro. A defesa de antes vira 40% no peitoral, 25% nas calças, 20% no capacete e 15% nas botas; o efeito do material, 40%, 20%, 20% e 20%. O set inteiro para o mesmo que o peitoral parava.
- **Set completo (`src/mortal/suits.js`):** metade a mais do efeito do material. O que já está no máximo vira 5 pontos de defesa. Efeitos de sim ou não (`YES`) ficam no peitoral, e pontos fracos não são multiplicados.
- **Corpos:** com chifres o capacete é aberto em cima, e sobre garras a bota é uma proteção da canela (`HORNED`, `CLAWED` em `src/creatures/plate.js`). Toda raça completa um set.
- **Inimigos** contam como vestidos por inteiro, com a força de antes, e deixam uma ou duas peças.
- **Saves:** quem vestia uma armadura recebe as três peças que faltam, uma vez só (`parted`).
- **Hyrans:** baús e estantes deles não têm mais carne nem peixe.

## Etapas 2 e 3: peças das classes

- **87 peças** em três qualidades, com desenho próprio (`src/creatures/garb.js`); as ferraduras são as botas do Thoroughbred. Com as quatro, de qualquer qualidade, tudo da classe rende 25% a mais, arma e acessório incluídos. Mestres vendem e vestem o set.
- **Dragões:** sumiam por ficarem fora da contagem de gente por perto, por saírem da vista voando e por desastres. Agora cada um guarda o corpo até ninguém poder distingui-lo, e `scars` lembra os ferimentos. Quando um morre, nasce outro da mesma espécie em algum lugar do mundo (`heir`, em `brood.js`).
- **Montaria:** os botões de esperar e das bolsas só aparecem para quem está ao lado dela, não em cima.
- **Clãs dos Hyrans:** contornam água e buracos no caminho e entram na água até o peito, em vez de andar por cima (`src/life/trail.js`).

## Etapa 4: armário

- `src/mortal/guise.js` e `src/ui/guise.js`. A aparência fica guardada por lugar do corpo, e por isso continua quando a peça de baixo muda. Nada além do desenho depende dela. Um sinal no canto do lugar, na bolsa, mostra o que se vê ali e deixa desfazer.

## Etapa 5: várias vidas

- **Até oito (`MOST`, em `src/mortal/lives.js`).** No save, `me` virou `lives`, e a vida que esperava entra como a primeira. `uid` diz quem é quem.
- **Troca (`Rider.change`):** a câmera sobe, cruza e desce, em cerca de 3 segundos. `Hands.bound` diz por que não se pode sair de um corpo: luta a menos de 30 m, queda, prova, viagem.
- Casas, oficinas e o que foi montado são de todas as vidas; bolsa, moedas, habilidades, amigos e família são de uma.
- Um portal leva só quem atravessa.

## Etapa 6: as vidas como NPCs (`src/mortal/selves.js`, `src/life/camper.js`)

- **Na cidade,** quem espera ocupa um número entre os moradores. Se era morador dali, é o número dele, então o trabalho, a loja e o trono continuam. Se está em outro lugar, o número dele na cidade fica vazio. Os outros usam números a partir de 8900 (`SELF`).
- **Longe de cidades,** um acampamento seco e plano perto de onde ficou (`campAt`), com barraca e fogueira. De dia senta, anda a até 15 m, junta lenha; à noite dorme. Embaixo da terra só fica sentado.
- **Aparência:** a mesma conta que desenha o jogador (`Rider.likeness`). Os animais ficam por perto, ou onde foram deixados.
- **Briga (`bout`):** contra um bicho ou um exército, com a arma e a defesa que tem. É separada do ódio (`hate`), para que os animais do jogador e a câmera não a tomem por inimiga. Quem bate numa vida sua com outra vida vira alvo dela, como de qualquer pessoa.
- **Morte longe da vista:** cada perda de gente numa cidade passa por `Life.toll`, com a causa, e cada desastre por `onBlow`. A chance de alguém estar entre os mortos é a parte da cidade que morreu. Contra guerra e feras a defesa e a arma a diminuem (`spared`); contra febre e desastre, não. Num acampamento contam os predadores a menos de 240 m (`prowled`), uma vez por mês. Enquanto há um corpo à vista, só vale o que acontece com ele.
- **Aviso e túmulo:** um de cada vez. Tocar leva ao mapa ou, no plano divino, à câmera. São 24 túmulos em vez de 12, e um que ainda guarda algo nunca é apagado (`bury`).
- **Conversa:** itens e moedas vão para a bolsa dela. *Live this life* começa onde a pessoa está; pela lista, onde foi deixada.

## Livro de receitas para todas as bancadas (pedido depois da etapa 5)

- O livro da bigorna virou uma peça só, `src/ui/shelf.js`, para mãos, bancada, tear, fogo, fornalha e bigorna. `src/craft/wares.js` diz os tipos de cada estação e a ordem: o que é, e depois de que é feito, na mesma ordem dos materiais no alto. Nas coisas de classe, por classe e da cabeça aos pés.
- Duas receitas do mesmo item mostram no canto o material que as distingue.
- No fogo e na fornalha, uma linha mostra o que está no fogo e *Take all*; *At work* e *Heat* são páginas do livro.
- Antes, o que dava para fazer vinha primeiro. Agora é a opção *Only what I can make now*.

## Etapa 7: acabamento (versão 2.8.0)

- **Nove histórias:** *The Days I Was Somebody Else* (o diário de alguém que foi possuído), *Somebody by the Fire*, *The Case of the Four Strangers* (só entre humanos), *The Straw Hat*, *The … and the Four Bites* (o bicho muda de mundo para mundo), *Why They Are Never Fewer* (só entre Azhurans), *Songs from the Campfire*, *Riddles from the Armoury* e *On Putting Things Where They Can Be Found*. Em *Lives*, mais dois ofícios: *armourer* e *stand-in*.
- Manual e `README.md` falam das peças, do armário, das vidas e do livro novo.
- Testes novos do 2.8: `suits`, `trail`, `guise`, `lives`, `selves`; no navegador `suits`, `dresses`, `closet`, `lives` e `waiting`.
- Rodada completa: 1.590 testes de regras e as 148 cenas do navegador. Quatro cenas falharam na rodada e passaram repetidas: `indoors` ainda lia a vida no formato antigo do save e foi corrigida; `bred`, `hands` e `powers` dependem da velocidade da máquina.

# Oceanos mais vivos, navegações e comércio (2.9.0, janeiro de 2027)

Pedido do dono do jogo: um mar com recifes, algas, muito mais bichos e espécies por profundidade, em que se nada e se explora; pesca por espécie; reinos que comerciam e guerreiam com navios; o navio do próprio jogador, pirataria e serviço a um reino; a serpente marinha; equipamento de mergulho; contos de marinheiros. Oito etapas, e em cada uma se para, com um link privado para testar.

**Decisões dele:** o fundo mais profundo só existe em caixas novas; anda-se pelo convés com o navio navegando; a sea serpent é selvagem e também sangue de Azhuran. O apk e o exe ficam com outra sessão.

## Etapa 1: o mundo debaixo d'água

- **Mergulho (`src/hero/dive.js`).** C (ou a seta para baixo) leva para baixo, Espaço traz de volta, e embaixo nada-se para onde se olha. Olhar bem para baixo e seguir em frente também mergulha. Só em água de mais de 2,1 m, nunca de um barco ou de um cavalo. Um mortal faz 2 m/s, com pressa 3,3; um semideus, 5 e 26. Parado, o corpo fica onde está.
- **Ar (`src/mortal/lungs.js`).** É uma reserva separada do fôlego: 45 s para um humano, mais com a habilidade Breath e com a *Shell of the drowned king*, menos com pressa, mais em repouso. Avisa a 30%, e sem ar perde 7 de vida por segundo. Volta em menos de 3 s na superfície. Gills, semideuses e quem é da água não gastam nada. Nadar com calma custa menos fôlego do que antes e boiar não custa nenhum: afogar-se por cansaço é coisa de quem corre.
- **Achado no caminho:** a magia *Walk on water* marcava um número que ninguém lia, desde que foi feita. Agora segura de pé quem a usa, a não ser que mergulhe.
- **Fundo (`src/world/seabed.js`, `GEN_VERSION` 2).** Plataforma, talude, planície escura, fossas e montes que quase chegam à superfície, cortados depois que a terra está pronta. Máximo de 40 m na caixa pequena a 150 m na maior. Uma caixa guarda a geração em que nasceu, e os planetas dela seguem a mesma. Comparado com a 2.8.0 numa pequena, numa média e numa grande: mapas, chão e as 13 mil plantas de terra da amostra iguais, sem uma diferença.
- **Luz (`murky`, `Depths` e `uSunk`/`uMurk` nos shaders).** A água tira primeiro o vermelho; mar azul, lagos e rios verdes e turvos. Rede de luz no raso, raios de sol até 30 m, partículas à deriva, e a superfície vista por baixo com a janela redonda de céu. Tudo isso custa duas chamadas de desenho. A câmera fica do mesmo lado da superfície que o corpo. Nuvens não se veem, e a chuva para na superfície.
- **Plantas e corais (`src/plants/marine.js`, `src/terrain/reef.js`).** Quinze tipos novos no fim da lista: chifre-de-veado, cérebro, mesa, leque, tubos, anêmona, estrela, feather star, kelp, capim marinho, alga, pluma que brilha, cabeço de coral, e em água doce pondweed e lírio.
  - **Onde:** corais onde é quente (T > −0,1), até perto de 27 m e sobretudo até 12; kelp onde é fresco, de 4 a 25 m; capim na areia entre eles, até 13 m; de 12 a 30 m pouca coisa; abaixo de 30 m, plumas com luz própria. Cada mundo tem as suas formas, cores e nomes, como as árvores.
  - **Dados próprios** (sais 720 e 760): nada em terra mudou de lugar. Caixas salvas ganham tudo isso no mar raso que têm.
  - **Cabeços são sólidos:** batem no corpo e dá para ficar de pé em cima. O resto se atravessa.
  - **Custo no Low:** de 74 a 182 mil triângulos e até 56 chamadas de desenho. Coisas pequenas só até 48 m, o resto até 110.
  - **Visto de fora** (`_sea` e `_into` em `manager.js`): quem está na praia vê um espelho, então a distância depende da altura do olho, 6 m mais 3,2 por metro acima da água, até 70. Nada abaixo de 11 m (kelp, 20), e sem sombras. Sem isso, uma praia ao lado de um recife custava 76 mil triângulos a mais por quadro; agora, 14 mil.
- **Interface:** barra de ar só quando falta ar, botão *Dive* no toque, uma dica no primeiro nado, e a página *Under water* no manual. Nomes de cidades não aparecem com a câmera dentro da água.
- **Caixa antiga de verdade:** criada e salva na 2.8.0 e aberta nesta versão no mesmo navegador: geração 1, mesmo relevo, mesmas cidades e mesma população.
- **Povoamento:** 26 caixas médias, 60 anos, geração 1 contra 2: as mesmas primeiras cidades, e no fim 249 cidades contra 250 e 33,3 mil pessoas contra 32,9 mil. As histórias divergem porque os bichos do mar andam de outro jeito, mas o fundo novo não pesa em ninguém.
- **Defeito antigo achado nessa conta (`chosenYear` em `court.js`):** quando a cidade de um escolhido deixava de existir, a simulação da caixa parava com um erro. Agora a pessoa se muda e o ano segue.
- **Outro, pequeno (`stir` em `crowd.js`):** quem estava caído ou de joelhos se levantava no desenho quando alguém se assustava por perto. Agora fica como está.
- **Testes:** `seabed`, `dive`, `reef` e um caso novo em `azrealm`; no navegador `diving`, `divethumb` e `reefs`. Com o fundo novo, a mesma semente conta outra história, e as cenas `waiting` e `office` dependiam de uma cidade certa: agora não dependem.

## Etapa 2: vida no mar, nos lagos e nos rios

- **Espécies (`src/creatures/sealife.js`).** 37 novas: 9 de recife (clownfish, anthias, chromis, butterflyfish, angelfish, surgeonfish, parrotfish, lionfish, grouper), 14 de mar aberto e de fundo de areia, 6 da água escura com luz própria e 8 de água doce. Uma linha por espécie: uma silhueta (`SHAPES`), cores e faixas. `body.js` ganhou as peças que faltavam: barras de cor pelo corpo, nadadeira que segue o contorno, braços de polvo, espinhos de lionfish, lâmpadas, isca luminosa, pinças e sino de água-viva. Tudo isso também serve na oficina.
- **Nativas (`orders.js`, `waters.js`).** Oito ordens novas no fim da lista e 16 espécies por mundo, tiradas da semente da caixa. Não ocupam lugar no save e existem também nas caixas antigas.
- **Ninguém as conta.** Têm um campo `teem` com profundidade, calor, companhia, hora e tamanho do cardume, e `wild()` as deixa fora da simulação. Por isso a história de uma caixa não muda por causa delas. `Waters.table` diz quem pode estar num ponto, e com que chance. Cardumes, bichos grandes e a pesca perguntam ao mesmo lugar.
- **Cardumes (`src/life/shoals.js`).** O mar é dividido em quadrados de 20 m, e cada um tem seus peixes enquanto alguém está perto. Quais são depende do lugar e do mês, então quem volta logo encontra os mesmos. Peixe de cardume segue o centro em formação; peixe de recife passeia sozinho; clownfish mora numa anêmona que está mesmo lá (`plantsIn` usa a mesma malha do chão). Todos fogem de quem nada perto.
- **Tamanho:** os miúdos são desenhados até 2,15 vezes maiores que a vida, como os corais. No tamanho real não se via nenhum.
- **Desenho (`src/render/shoals.js`).** Uma chamada por espécie e por distância, e o shader faz o corpo nadar (`shoalMaterial`). No máximo 190, 400 ou 700 peixes, conforme a qualidade. No Low um recife inteiro fica abaixo de 200 chamadas.
- **Bichos grandes (`wilds.js`, `crowd.js`).** Atum, raias, tartarugas, polvos e outros aparecem como os demais animais. Agora só entram no tipo de água que lhes serve: antes havia tubarão em lago. Com a câmera embaixo d'água cada um usa a sua altura na coluna; vistos de cima continuam perto da superfície.
- **Páginas:** a lista de bichos tem recife, mar aberto, escuro e água doce, sem contagem, e a página de cada espécie diz onde procurar.
- **Testes:** `waters` e a cena `seafish`.

## Etapa 3: a pesca e o pescador

- **Cada espécie é um item (`src/mortal/fish.js`).** O id diz tudo: `fish:trout`, `fish:reefkin.1x8k3fz.0.25` para uma nativa (a ordem, a semente e a estranheza de que ela é criada de novo), `+` para uma grande e `++` para um troféu. Por isso bolsas, baús, lojas e portais para outras caixas não precisam de lista nenhuma: `ITEMS` cria o item na hora (`strangers` em `items.js`) e as listas que percorrem `ITEMS` não o veem. Peso e valor saem do corpo; quem pede `fish` aceita qualquer um, o mais barato primeiro.
- **O desenho sai do próprio corpo (`src/ui/fishart.js`).** O ícone é a malha do peixe vista de lado numa grade de 16 por 16, com as cores e faixas dele, então uma nativa tem pixel art própria sem ninguém desenhar. Na mesa e na banca é a mesma malha deitada.
- **A linha (`src/mortal/angling.js`).** Isca, profundidade do anzol, hora e estação decidem o que morde (`bites`), perguntando à água de verdade (`Waters.table`), e um cardume ao lado do anzol conta a mais. Peixe pequeno sai na hora; os outros brigam (`Fight`): segurar recolhe e estica, soltar cede. Vermelho por 0,75 s arrebenta, frouxo por 2,6 s solta. Quem cede linha ganha sempre, quem só puxa perde tudo acima de uns 20 kg na vara simples. Vara: 14 m de fundo e uns 40 kg com paciência. Molinete (Industrial Age): 92 m.
- **Rede, covo e arpão.** A rede fecha sobre o cardume que está mesmo ali. O covo fica na água e enche com as horas (`potted`), sem nada a simular: o que há dentro é uma conta do lugar e do tempo. Embaixo d'água dá para golpear; o arpão não perde força. Tudo funciona de um barco pequeno.
- **Colher no fundo:** algas, esponja, coral, estrela, concha e às vezes uma pérola. Novas receitas: *fish chowder*, *seaweed rolls*, *string of pearls*, *shell box*.
- **Álbum** na página *Skills*: quantos, o mais pesado, onde, e quantas das espécies deste mundo já se viu.
- **O pescador.** Vende pelo nome qualquer peixe e o que o mar dá; a banca de uma cidade tem o que nada perto dela (`haulOf`); metade dos pedidos é por uma espécie daquelas águas e paga 25% a mais; bolsa e caixa de um pescador subiram de 45 e 90 para 95 e 150. O peixe morde em 55% do tempo, os grandes são mais comuns e às vezes vêm dois. Cozinheiros compram qualquer peixe pelo preço de matéria-prima.
- **Habilidade nova:** *Fishing*, no lugar de *Hunting* para quem pesca.
- **Testes:** `fish` (10) e a cena `angling`.

## Etapa 4: a sea serpent, as grutas e o equipamento de mergulho

- **O corpo (`dragons.js`, `serpent`).** 19 metros, sem asas e sem patas: cabeça erguida sobre um S, barbatanas e leques vermelhos, bigodes, três pelagens (*reef*, *storm*, *kelp*). É a sétima espécie de dragão e a única do mar (`water`): 26 m/s na água, 2,4 em terra.
- **A vida (`src/life/leviathan.js`).** Nada não tem chão: a serpente plana entre o fundo e a superfície (`band`), faz rondas, toma sol com a cabeça de fora, caça o que nada e dorme na gruta à noite. Avisa antes de brigar, como as outras. Solta respingos onde corta a água. Dados de sorteio próprios: numa caixa, os seis dragões de antes estão onde sempre estiveram.
- **Caixas salvas** ganham as delas no primeiro mês (`spawn`), no mar fundo ou no que houver, sem gruta. Quem já vive guarda o sangue que tem: só quem nasce depois de `opt.sea` pode trazer a serpente.
- **Grutas (`deep.js`, `grotto`).** Poço no fundo do mar, passagem alagada, uma lagoa e uma praia seca com ar, baú e tesouro. Cada parte pode ter a própria água (`pool`), e `World.pool` responde a quem nada, respira ou cai lá dentro. Só em caixas novas, com dados próprios (semente 709): 2, 3 ou 5 por tamanho.
- **Domar e montar.** Carne jogada na água enquanto ela está calma ou fraca. Na garupa o ar dura quatro vezes mais, e ela sopra para onde se olha.
- **Sangue Azhuran.** A serpente é um corpo como os outros no nascimento e na tela de nova vida. O povo com esse sangue não se transforma em terra firme: lutaria rastejando. Mesmo como pessoa, quem tem esse sangue segura o ar três vezes mais.
- **Basilisk de água.** O selvagem procura um lago ou baía a até 75 m, anda pelo fundo e deita lá embaixo. O jogador com esse sangue também afunda e anda no fundo (`bed`, `plod`), sem precisar de ar.
- **Traje de latão (`divedress`, Industrial).** Dez vezes mais ar, afunda e anda no fundo; segurar para cima enche de ar e sobe. Em terra, 30% mais lento. **Roupa e nadadeiras (`scuba`, Moderna):** oito vezes mais ar, 1,8 vez mais rápida, e nadar cansa a metade. São peças inteiras em `divegear.js`, cortadas no tear e vendidas pelo pescador.
- **Consertado no caminho:** no celular o botão de golpe sumia dentro do barco, e não dava para pescar dali.
- **Testes:** `seadragon` (7), ampliados `azhuran`, `dragons`, `wyrms`, `plan`, `tamer`; cenas `serpent`, `seaform`, `divers`, `linethumb`.

## Etapa 5: portos, navios, comércio e guerra naval

- **Portos (`src/life/seaways.js`, `decks.js`).** A cidade procura mar a até ~250 m (`havenOf`), faz a estrada até lá e constrói um píer de 24 m com cabeça de 10 m; sobre ele, a partir da Age of Sails, um cais com guindaste e, ao lado, o estaleiro (`slip`, sempre a 17 m ou mais da linha do píer). Vagas: duas no cais e seis ao largo (`berths`), com o canal de entrada livre. Nada do que o jogador construiu sai do lugar. Medido: de 4 a 8 portos numa caixa média ou grande, onde antes só 0 ou 1 par de cidades se ligava por mar.
- **Nove classes (`src/life/ships.js`, desenho em `src/build/ships.js`).** Sloop, brig, galleon; steamer, ironclad; trawler, freighter, patrol, destroyer. Uma tabela só descreve conveses, escadas, casas, mastros, canhões, leme e escotilha, e é dela que saem o modelo, as regras e o chão onde se anda. Barcos de pesca: canoa, barco a remo, smack, trawler.
- **Frotas (`src/life/fleets.js`).** Navios são registros do mundo (`life.ships`), salvos com ele: mercantes vão de porto em porto pela água (`findPath`), ficam de 4 a 11 horas no cais e enriquecem os dois lados; navios de guerra patrulham, bloqueiam o porto inimigo, caçam mercantes e pegam exércitos na travessia; duelos se decidem pela força do casco e dos canhões, e quem perde afunda e deixa um naufrágio (`life.wrecks`, no máximo 14). Até 18 navios por mundo. Todo sorteio é próprio (`hash2`).
- **Equilíbrio (6 sementes, 50 a 60 anos, contra a 2.8.0):** população e número de cidades iguais. O comércio marítimo começou rendendo demais (riqueza 651 contra 427) e foi reduzido a um terço.
- **O desenho em movimento (`src/life/shipping.js`).** Suaviza a rota, guarda a direita, desvia, balança com o vento, arria as velas no porto, aponta torres, troca bordadas com fumaça e estrondo, e afunda em 16 segundos. Barcos dos pescadores saem ao amanhecer e voltam à tarde.
- **Mercadorias (`src/life/cargo.js`).** Dezesseis cargas por caixote. Cada porto produz três e procura quatro, conforme a terra, a estação, a era e o que se vendeu por último.
- **Escritório do porto (`src/ui/harbour.js`).** *Ships* (quem está no cais e quem é esperado, com cotas na carga: o ganho é pago quando o navio vende, e o que afunda se perde), *Prices* e *Passage*. O mapa tem a camada *At sea*.
- **Testes:** `fleets` (10), ampliados `routes`, `build`, `decks`; cenas `harbours` e `ports`.

## Etapa 6: o navio do jogador

- **Regras (`src/life/captain.js`).** É um registro em `life.ships` como os outros, com `r: 'own'` e `mine`, que nenhuma regra dos reinos toca. Comprar, tripular (salário por dia; sem pagamento metade vai embora), melhorias (cobre, costelas, porão, canhões), pintura, bandeira, conserto, rede de arrasto. `steer` move o casco: velas, leme, vento, encalhe e choque entre cascos. Está dentro do save.
- **O convés que anda (`src/mortal/aboard.js`).** Em cada quadro: `before` move os navios próprios e leva o herói junto, guardando onde ele está em metros do navio (`u`, `w`, altura); o passo normal do herói anda sobre isso; `after` refaz a posição. O mesmo vale para qualquer navio, então dá para viajar no convés de um mercante. Inclinação do casco entra na conta (`out`, `within`).
- **A bordo:** tripulantes em seus postos, escotilha (porão), leme, rede, descer em terra, remar do cais até o ancoradouro e de volta. Pular faz passar por cima da amurada. Quem salvou no convés acorda no convés.
- **Ao leme** a câmera sobe e se afasta; embaixo da bússola aparecem velas, nós e casco. W e S mudam as velas aos poucos, em vez de acelerar.
- **Comércio:** portos do mesmo mar se especializam (`trades`): nenhum produz só o que todos produzem, e metade do que um procura é o que outro tem de sobra. Medido: quase todo porto ligado tem uma rota que paga de 30% a 70% por viagem.
- **Testes:** `captain` (8); cena `captain`.

## Etapa 7: pirataria, recompensas, serviço no mar e naufrágios

- **Duelos com o jogador dentro (`src/life/duel.js`).** Enquanto luta, um navio do mundo fica "vivo" (`l.live`, nunca salvo): rumo, velas e canhões próprios, e as regras dos reinos não tocam nele. Bordadas de lado, torres para qualquer lado, recarga de 6,5 s, bala com gravidade. Acerto abaixo da amurada abre o casco, acima rasga as velas. Mercante foge, pirata e marinha procuram mostrar um lado; quem não tem chance arria a bandeira. Ao fim o navio volta à sua vida (`calm`).
- **A batalha vista do convés (`src/mortal/battle.js`).** Pertence a quem está a bordo (`aboard.battle`): mira pelo lado para onde se olha, com ajuda; balas desenhadas como coisas; um canhão sozinho para quem está a pé ao lado dele. Piratas vêm a menos de 190 m; a marinha, com preço acima de 40 ou inimiga do reino a que se serve; com preço acima de 120, um navio é mandado atrás do jogador. Três saques bastam para que os piratas o deixem em paz.
- **Abordagem (`src/mortal/boarding.js`).** Com os dois navios devagar e perto, ganchos puxam um ao outro em 2,6 s. A luta acontece em metros do convés, sobre uma grade de meio metro tirada da mesma tabela do navio (`Boards`, caminho por largura, escadas incluídas). Golpes, armas e feridas são os do resto do jogo; quem é empurrado para fora some no mar. Cada figura vale por uma parte da tripulação. Com um terço de pé, os outros se rendem.
- **O vencido:** levar o baú e os caixotes, ficar com o navio (custa a tripulação mínima, e alguém precisa aceitar o navio no porto), deixar ir ou afundar. Carga roubada fica marcada (`s.hot`): porto paga metade, o receptador 85%.
- **Piratas do mundo (`src/life/pirates.js`).** De um a três por caixa, conforme os mercantes que há; saem de enseadas escondidas (`covesOf`, a mais de 130 m de cidade ou porto), rondam as rotas, roubam, voltam para vender. Medido: 2 a 3 roubos por ano, e a marinha afunda de 3 a 19 deles em 20 a 30 anos, sem que os mercantes acabem.
- **Enseadas (`src/mortal/coves.js`).** Fogueira, barracas, caixotes e três pessoas: o receptador compra sem perguntar, arranja tripulantes, remenda o casco e faz sumir o preço por uma cabeça (por 25% a mais). Ficam no mapa depois de achadas.
- **Carta de corso (`src/mortal/marque.js`).** Aba *Service* do porto. Quatro postos (*Privateer*, *Captain of the realm*, *Commodore*, *Admiral*), pagos por dia e com desconto nos estaleiros. Ordens do dia: levar carga do reino, caçar um pirata com nome, tomar navios do inimigo, mostrar a bandeira. Carga do reino que some vira preço pela cabeça.
- **Naufrágios:** o que afunda fica no fundo, inclinado conforme o chão (`lie`), com seis décimos da carga e o baú. Procura-se mergulhando; caixotes só sobem se houver um navio próprio por cima.
- **Testes:** `seafight` (10); cenas `seafight` e `coves`.

## Etapa 8: contos de marinheiros, som e fechamento

- **Categoria nova, *Sailor’s tale* (`tales.js`).** Seis contos, da Age of Sails em diante (*The Bell Under the Bay* só com capacetes de mergulho): a serpente que cresce a cada vez que é contada, um tripulante a mais, a corda com três nós de vento, o pirata que dava recibo, o sino na baía e o navio que não queria afundar. Cidade com porto tem mais deles nas estantes (`caseOf`), e pescadores, tripulações e quem está no píer contam de cor (*Tell me of the sea*, `reader.told`).
- **Regra da casa:** uma história nova em cada uma das 14 categorias e seis vidas novas em `lives.js` (prático do porto, mergulhador, contrabandista, um de sangue comprido, quem nadava na frente das carroças, vigia de mastro).
- **Som (`src/audio`).** Debaixo d'água há um murmúrio com bolhas e estalos do recife (`below`), e tudo o que vem de cima fica abafado por um único filtro; a respiração solta bolhas, e no mar fundo uma baleia se ouve de longe. No convés a madeira range conforme a velocidade.
- **Música.** Dois climas novos: *reef* (até 26 m) e *sail* (navegando). Abaixo disso toca *deep*, e luta no mar usa *war*.

## Ajustes depois do teste

- **O dragão domado que sumia.** O campo `a.game` tinha dois donos: a caça de um dragão selvagem guardava ali a presa, e `_heel` (`fight.js`) lia o mesmo campo como brincadeira de criança. Um dragão domado depois de ter caçado "brincava" para sempre: ficava parado onde estava, não podia ser montado, e como o corpo dele ainda existia nenhum novo era criado. Só reabrir a caixa resolvia. A presa agora é `a.quarry`.
- **Sumiço com o jogador mergulhando ou bem acima do chão:** quem segue em terra era trazido para perto a cada quadro, e cada vez começava transparente. Agora isso não acontece com o jogador debaixo d'água ou no alto, e espera 9 s entre uma vez e outra.
- **Rede de segurança (`Keep._astray`):** quem devia seguir e está a mais de 75 m por mais de 10 s sem motivo, ou está em lugar nenhum, recomeça ao lado do jogador.
- **Chão sobre fundo abaixo do nível zero (`Crowd._tread`):** sem tábuas por perto a resposta era `null`, e `null > -9` é verdadeiro. Todo corpo que nadava ou voava ali tinha um chão inválido.
- **Guardar uma vida (`away`).** Ao sair de uma vida (para o deus, para o avatar ou para outra vida) o jogador escolhe: ela *fica no mundo*, como antes, ou *é guardada*. Guardada, não está no mundo nem ela nem os animais, o lugar dela na vila fica vazio, os anos não contam e nada a alcança; volta como estava. A escolha fica lembrada em `settings.safe` e vale também ao fechar a caixa durante uma vida. Regras em `lived` (`book.js`) e `Selves.refresh`.
- **O que é da cidade (`among`, `district.js`).** `inTown` mede até a construção mais distante, e com portos a até 250 m isso virava um círculo enorme em que a terra não abria, nada crescia e uma vida deixada contava como moradora. Regras usam agora `among`: as ruas, e o porto por si. `inTown` continua para procurar construções.
