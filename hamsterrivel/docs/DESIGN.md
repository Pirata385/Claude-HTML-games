# Plano: Hamsterrível, party game de hamsters com gore cartunesco

## Contexto
Você pediu um party game novo para o repositório: hamsters atravessam percursos absurdos e perigosos, com gore detalhado e engraçado, jiggle physics nas partes gordas e canvas 2D em pixel art fina. Ele tem três modos (percurso aleatório, Party Run e Corrida das Amêndoas), customização, interações entre jogadores (morder, empurrar, puxar, carregar) e multiplayer com sala e convite, misturando celular e desktop.

Suas respostas e alterações:
- **Perspectiva lateral** (plataforma 2D vista de lado).
- **Online já funcionando:** P2P por WebRTC com PeerJS e o servidor público dele para o aperto de mão inicial.
- **Sem internet:** contra **bots**.
- **Mesmo Wi-Fi:** é o **mesmo fluxo de sala e convite**. Na mesma rede os aparelhos se conectam direto, com pouco lag; a internet só faz o aperto de mão. Não entra servidor local.
- **Sem multiplayer na mesma tela:** um jogador por aparelho.
- **Lobby:** uma **gaiola de hamster jogável** (roda, tubos, água, comida etc.) que serve de ponto de encontro antes e depois das partidas.

O jogo fica numa pasta nova, `hamsterrivel/`, e é registrado no menu e no README da raiz, que é a única alteração fora da pasta pedida pelo `CLAUDE.md`.

## Decisões que tomei (você pode mudar qualquer uma)
- **Nome:** "Hamsterrível" (hamster + terrível), na pasta `hamsterrivel/`. A interface fica em português do Brasil e a documentação do repositório em inglês, como nos outros jogos.
- **Arquivos:** scripts clássicos (vários `js/*.js` no namespace global `HR`), sem ES modules, para o jogo abrir também via `file://`, como promete o README da raiz. As bibliotecas ficam em `vendor/` (PeerJS e um gerador de QR), sem CDN.
- **Rede desde o início:** toda partida roda como "host autoritativo + entradas por jogador". No solo com bots, o aparelho é o host e os bots são jogadores controlados pelo host. No online, só entram as entradas remotas e o envio de estado. Bots também podem completar uma sala online.
- **Botões:** são 3 de ação, para caber no celular. **Pular**, **Morder** e **Agarrar**: um toque empurra, segurar puxa ou carrega, soltar arremessa. **Cima** perto de um objeto do lobby serve para usá-lo: entrar na roda, no tubo ou na casinha, beber, comer.
- **Pontuação padrão do Party Run** (configurável):
  - Run concluída: +3.
  - Primeiro a chegar: +1.
  - Cada morte de *outro* jogador causada pelo seu obstáculo: +1. Uma morte por queda também conta se o seu obstáculo atingiu o hamster nos 3 s anteriores (por exemplo, o ventilador que o derrubou).
  - Morte pelo próprio obstáculo nunca pontua.
- **Morto vira fantasminha** de auréola, que assiste e guincha. Cadáveres e pedaços ficam até o fim da run. O sangue fica no cenário até o fim da partida, então o mapa do Party Run vai ficando cada vez mais sujo.
- **Sem sangramento até a morte:** os ferimentos sangram só como efeito visual.
- **Gaiola "segura":** dá para empurrar, morder e carregar, mas o dano para em arranhões e cortes. Ninguém morre nem perde partes ali, e a água e a casinha curam.

## Design do jogo

### Render "pixelado, mas fino"
- O mundo é desenhado num buffer de baixa resolução, ampliado por um fator **inteiro** sem suavização. A vista tem ~300–360 px de arte de altura: num monitor 1080p, 1 px de arte vira 3 px de tela; num celular retina, ~1,5 px CSS.
- A arte usa detalhe de 1 px (gotas, arranhões, contorno seletivo, sombreamento em 3 tons). Nada de blocos grandes.
- Tiles de 16 px. O hamster tem ~34×20 px de arte, para que ferimentos, ossos e órgãos fiquem legíveis.
- **Câmera:** segue o jogador do aparelho, com um olhar à frente na direção do movimento. Há setas na borda apontando os outros jogadores. A configuração "Nitidez" muda a altura da vista.
- **Interface:** HUD e menus em HTML/CSS sobre o canvas, com texto nítido no celular. Apelidos e onomatopeias ("SPLAT!", "CRUNCH!", "NHAC!") usam uma fonte bitmap 5×7 desenhada no canvas.
- **Cenários** procedurais com parallax: cozinha, oficina, laboratório, quarto de criança e a gaiola do lobby.

### Corpo do hamster, gore e jiggle (o coração do jogo)
- **Partes:** cabeça (olhos, orelhas, dentes), bochechas, tórax, barriga, quadril/bumbum, rabo e 4 patas. Cada parte tem HP, uma elipse de colisão local e uma lista de marcas de ferimento `{x,y,tipo,tamanho}`, desenhadas sobre o pelo.
- **Tipo de dano → resultado**, conforme o dano do golpe e o acumulado:

  | Tipo | Leve | Médio | Grave |
  |---|---|---|---|
  | CORTE (serra, tesoura, liquidificador, ralador, mordida) | arranhão | corte aberto, com carne rosa e sangue | **decepado**; na barriga, **parte ao meio** |
  | ESMAGAR (prensa, ratoeira, rolo, martelo, queda alta) | hematoma | **quebrado**: osso exposto, pata mole | **estoura** em pedaços |
  | PERFURAR (tachinhas, grampos, dardos) | furo | furo aberto, e o hamster fica preso por um instante | quebra ou estoura partes pequenas |
  | QUEIMAR (torradeira, fogão, laser) | pelo chamuscado e fumaça | carbonizado | a parte se esfarela; o laser corta e cauteriza |
  | CHOQUE | atordoa, com raio-X cômico do esqueleto | chamusca | estoura um olho ou a bochecha |
  | EXPLOSÃO | dano espalhado em todas as partes, com chance alta de estourar | | |

- Encostar numa serra sem parar faz o dano subir (arranhão → aberto → decepado), com um tempo de espera por parte entre os golpes.
- **Morte:** cabeça destruída ou muito ferida; tórax destruído; ou cair para fora do mapa (grito, depois um "splat" distante). Todo o resto dá para sobreviver, com perdas:
  - **Olho:** fica pendurado ou é perdido, deixando um tapa-olho de sangue.
  - **Dentes quebrados:** a mordida fica fraca.
  - **Bochecha estourada:** não carrega mais amêndoas até reaparecer.
  - **Patas e rabo:** podem ser perdidos.
  - **Metade traseira:** também pode ser perdida.
- **Como anda, conforme as partes que restam:**
  - 4 patas: anda normal.
  - Falta 1 pata: manca, a 75% da velocidade.
  - Sem as duas traseiras: se arrasta pelas dianteiras, a 40%.
  - **Cortado ao meio:** rasteja com as patas dianteiras a 45%, arrastando um intestino que balança e deixando rastro de sangue.
  - Sem as dianteiras: pula feito canguru e às vezes cai de cara.
  - Sem nenhuma pata: se contorce como minhoca, a 10%, e fica **incapacitado** (pode ser carregado). Atordoamentos também incapacitam por um tempo.
- **Efeitos de gore** (cosméticos, gerados em cada aparelho a partir de eventos com semente):
  - Gotas de sangue de 1–2 px com física, que deixam manchas no cenário (camada de decalques).
  - Jatos pulsantes saindo dos cotocos.
  - Partes decepadas viram pedaços com física e levam junto a roupa e os ferimentos (o chapéu voa).
  - Órgãos: intestino como corda verlet, coração, olho que rola, dentes, ossos.
  - Amêndoas voando de uma bochecha que estourou.
  - Pausa no impacto, tremor de tela e mensagens de morte ("Fulano foi fatiado pelo ventilador de Ciclano").
  - A configuração "intensidade do gore" limita as partículas, para o celular aguentar.
- **Jiggle:** barriga, bumbum e bochechas têm cada um uma mola amortecida 2D. Ela reage à aceleração, a impactos, a pousos e a ser carregado, deslocando e achatando a elipse da parte. As bochechas crescem com as amêndoas (mais massa, balanço mais lento e exagerado). Comer no lobby engorda a barriga por um tempo.
- **Sprite procedural:** cada hamster é desenhado a cada quadro num canvas pequeno (paleta, padrão, ferimentos, roupas) e espelhado conforme a direção.

### Interações entre jogadores
- **Morder:** alcance curto. Acerta a parte do alvo que está na frente da boca. Dá dano de CORTE leve, que decepa partes já feridas, atordoa um instante e faz cair amêndoas.
- **Empurrar** (toque em Agarrar): um impulso para jogar os outros em armadilhas e buracos.
- **Puxar** (segurar Agarrar): prende e arrasta. Soltar arremessa.
- **Carregar:** um alvo incapacitado vai para cima da cabeça. Quem carrega fica mais lento e pode arremessar. Levar um incapacitado até a chegada conclui a run para os dois.

### Lobby: a Gaiola
É o ponto de encontro depois da tela de título, no solo (você e os bots que adicionar) e no online (a gaiola do host, onde os convidados aparecem). A gaiola tem vários andares: forração de serragem no chão, plataformas e as grades ao fundo. Nela ficam:
- **Roda de exercício:** entra com Cima. A roda gira conforme você corre e mostra um velocímetro com recorde. Rápido demais, ela te arremessa longe.
- **Tubos:** uma rede de tubos transparentes que liga os andares, com entradas em vários pontos. Dentro, o hamster segue o caminho: sobe devagar, desce escorregando rápido e fica visível pelo plástico. Vários hamsters entalam juntos e se empurram.
- **Bebedouro:** segure Cima para beber. Cai gotinha e cura os arranhões.
- **Comedouro:**
  - **Sementes:** engordam a barriga por um tempo, com mais jiggle.
  - **Amêndoas:** vão para as bochechas e podem ser cuspidas em alguém.
- **Casinha:** esconder e dormir ("zzz"); também cura.
- **Outros brinquedos:** banho de areia (o hamster rola e levanta poeira), gangorra, escadinha, ponte de corda balançante (tábuas em verlet) e bloco de roer.
- **Espelho:** abre a customização.
- **Placa de modos:** o host escolhe o modo e os limites; os outros veem a escolha.
- **Toca dos bots:** adicionar ou remover bots e escolher a dificuldade (no solo e para o host).
- **Quadro de convite:** mostra o código e o QR (só o host).
- **Tubo de largada:** entrar nele marca "pronto". Quando todos estão prontos, ou o host força, a partida começa. Bots estão sempre prontos.
- **Placar:** ao fim da partida todos voltam à gaiola, e o resultado aparece num quadro.

### Bots
- **Grafo de navegação** montado a partir do mapa:
  - **Nós:** trechos de chão em que dá para ficar de pé.
  - **Arestas:** andar, pular e descer. Os pulos são calculados simulando o próprio controlador de física.
  - **Quando recalcula:** a cada colocação do Party Run.
- **Perigos:** cada obstáculo informa sua zona de perigo e sua fase no tempo. O bot espera num ponto seguro até a próxima aresta liberar (por exemplo, a prensa subir).
- **Dificuldade** (fácil, normal, difícil): muda o tempo de reação, o quanto o bot prevê adiante e a chance de errar o pulo. Os bots também morrem de jeitos engraçados.
- **Comportamentos:**
  - Correr para a chegada.
  - Morder ou empurrar um rival perto de um perigo, conforme a agressividade.
  - Às vezes carregar um amigo incapacitado, ou jogá-lo numa serra.
  - **Corrida das Amêndoas:** ir à amêndoa mais valiosa e segura e voltar à gaiola quando as bochechas enchem ou quando está em perigo.
  - **Party Run:** escolher um item da caixa e colocar perigos no caminho provável dos outros, conferindo que ainda existe um caminho possível. Se não existir, coloca uma plataforma para fechar o vão.
  - **Lobby:** passear, correr na roda, comer, beber, entrar nos tubos, cochilar.
- Recebem apelido e visual aleatórios e rodam só no host.

### Obstáculos (tema: a casa vista por um hamster)
- **Perigos:** serra circular (fixa ou em trilho), ratoeira, poço de liquidificador (vira vitamina), prensa hidráulica, tachinhas, torradeira (queima e catapulta), boca de fogão, tesoura gigante, grampeador atirador, fio elétrico, bombinha, rolo de macarrão rolando (achata), ralador de queijo, pata de gato saindo da toca, ventilador sem grade e laser.
- **Peças neutras** (Party Run): bloco, tábua, plataforma que cai, esteira, mola, roda de impulso e gelo. A **bombinha de demolição** apaga peças colocadas e destrava mapas impossíveis.
- **Catálogo:** cada item tem tamanho, rotações, tipo de dano, `update()`, formas de colisão (perigosas ou sólidas) e `dangerAt()` para os bots.

### Modos
1. **Percurso aleatório.**
   - **Mapa:** um gerador com semente costura trechos prontos (vão, escada, túnel, poço, pilar…) e sorteia perigos conforme a dificuldade. Ele confere se cada trecho é alcançável.
   - **Rodadas:** N rodadas (3/5/10), com pontos por ordem de chegada (5/3/2/1); quem morre fica com 0.
   - **Sozinho:** tempo e estatística de carnificina. A semente pode ser compartilhada.
2. **Party Run** (2 ou mais jogadores, humanos ou bots).
   - **Mapas base:** quase vazios, só com largada, chegada e um vão grande.
   - **Fases de cada rodada:**
     - **Caixa:** N+2 itens sorteados; cada um pega 1, e quem chega primeiro escolhe.
     - **Colocação:** todos ao mesmo tempo, cada um com seu cursor; grade de 8 px e botão de girar.
     - **Run:** até 60 s.
     - **Placar:** mostra os créditos de morte.
   - **Fim:** por **limite de pontos ou de runs**, configurado pelo host.
3. **Corrida das Amêndoas.**
   - **Mapa:** gaiola no centro; as amêndoas aparecem em pontos perigosos dos dois lados.
   - **Bochechas:** guardam até 4 amêndoas, que incham e balançam. Dano forte ou mordida faz cair amêndoas, e qualquer um pode pegá-las (é aí que se rouba).
   - **Pontos:** cada amêndoa levada até a gaiola conta. Vence quem tiver mais quando o tempo acabar (padrão 3 min).
   - **Obstáculos:** aleatórios, ou colocados pelos jogadores antes da partida, com ondas opcionais a cada 60 s.
   - **Morte:** reaparece na gaiola em 3 s, inteiro.
- **Treino livre:** um mapa para invocar obstáculos e testar o gore. Também serve de bancada de desenvolvimento.

### Customização
- Pelo em 8 cores naturais e 4 malucas, com padrão liso, faixa, manchas, panda, ruão ou agouti, e cor dos olhos.
- **Chapéus:** cartola, boné, gorro, coroa, viking, hélice, chef, cone de festa.
- **Óculos:** escuros, monóculo ou redondo.
- **Corpo:** camiseta, cachecol, capa, colete ou tutu.
- **Botinhas:** a pata decepada voa com a bota.
- **Apelido:** até 12 caracteres.
- Prévia animada; tudo fica salvo em `localStorage`. As roupas ficam presas às partes e saem junto com elas.

### Controles e plataformas
- **Teclado:** A/D ou setas para andar; W, espaço ou ↑ para pular (↑ também usa objetos do lobby); S ou ↓ para descer; J ou Z para morder; K ou X para agarrar.
- **Mouse:** posiciona peças na colocação.
- **Gamepad:** API Gamepad com o mapeamento padrão.
- **Toque:** joystick virtual à esquerda (move também o cursor de colocação) e 3 botões à direita; na colocação, dá para arrastar com o dedo. Melhor em paisagem: há aviso para girar o aparelho e botão de tela cheia.
- **Áudio:** sintetizado em WebAudio: guinchos, splat, crunch, zumbido da serra, liquidificador, chiado da roda, "plim" da amêndoa e um loop chiptune simples, com botão para silenciar.

## Multiplayer (online e mesmo Wi-Fi)
- **Criar sala:** o host abre um `Peer` com o id `hamsterrivel-<CÓDIGO de 6>`.
- **Convite:** link `…/hamsterrivel/index.html#sala=CÓDIGO`, com botão de copiar, Web Share no celular e **QR code** (para entrar pelo celular apontando para a tela do PC).
- **Entrar:** quem abre o link passa pelo apelido e pelo visual e cai na gaiola do host.
- **Limites:** até 8 hamsters entre humanos e bots. Quem entra no meio de uma partida assiste e joga a partir da próxima rodada.
- **Protocolo** (host autoritativo):
  - **Cliente → host:** entradas a 60 Hz, num canal não confiável.
  - **Host → todos, canal não confiável:** snapshots quantizados a 20–30 Hz.
  - **Host → todos, canal confiável:** golpes (com resultado e semente), mortes, pontos, fases, colocações e lobby.
  - **No cliente:** os outros hamsters são interpolados com ~100 ms de atraso. O próprio hamster é previsto localmente e corrigido de forma suave, sem rollback. Dano e gore vêm sempre do host.
- **Transportes** atrás de uma interface:
  - `PeerTransport`: PeerJS no servidor público, com STUN e TURN padrão. O servidor pode ser trocado com `?peerhost=…&peerport=…`.
  - `LocalTransport`: BroadcastChannel entre abas, para testes (`?transport=local`).
- **Limites:**
  - Se o host sair, a sala acaba, porque não há migração de host.
  - Algumas redes restritas podem não conectar.
  - Se o servidor de salas não responder, o jogo mostra uma mensagem clara e o solo com bots continua disponível.

## Estrutura de arquivos
```
hamsterrivel/
  index.html        shell, canvas, menus HTML, scripts em ordem
  style.css
  js/core.js        namespace HR, matemática, RNG com semente (mulberry32), constantes
  js/input.js       teclado, mouse, gamepad, toque → quadro de entrada do jogador local
  js/physics.js     colisão com tiles e plataformas, controlador de plataforma, molas de jiggle, verlet
  js/damage.js      tabela tipo×dano → resultado, regras de morte e locomoção (lógica pura)
  js/hamster.js     partes, estados, movimento, morder, empurrar, puxar, carregar
  js/gore.js        sangue, decalques, pedaços, órgãos, jatos, onomatopeias
  js/sprites.js     pixel art procedural: hamster, roupas, tiles, obstáculos, gaiola, cenários
  js/render.js      buffer, escala inteira, câmera, camadas, fonte bitmap
  js/obstacles.js   catálogo e instâncias de obstáculos (inclui dangerAt)
  js/levels.js      formato de mapa, gerador do percurso, mapas do Party Run, das Amêndoas e da gaiola
  js/lobby.js       objetos da gaiola: roda, tubos, bebedouro, comedouro, casinha, placas, tubo de largada
  js/bots.js        grafo de navegação, busca de caminho, previsão de perigo, comportamentos por modo
  js/modes.js       máquina de estados: Gaiola, Treino, Percurso, Party Run, Amêndoas; pontuação (pura)
  js/net.js         interface de transporte, PeerTransport, LocalTransport, protocolo, interpolação
  js/customize.js   catálogo de cores, padrões e roupas, persistência
  js/ui.js          menus, convite e QR, HUD, placares, configurações
  js/audio.js       efeitos e música sintetizados
  js/main.js        boot, simulação fixa a 60 Hz, render por rAF
  vendor/peerjs.min.js, vendor/qrcode.js   (do npm, com licenças)
  tests/*.test.js   node --test
  README.md         documentação do jogo (inglês)
  DESIGN.md         este design, versionado junto com o jogo
```
Os arquivos de lógica usam o invólucro `(function(root){…})(globalThis)`, para que os testes no Node carreguem tudo via `vm`, sem navegador.

**Fora da pasta:**
- Uma entrada no array `GAMES` de `index.html`, com a cena `hamster`.
- Um ramo novo em `drawArt()`: um hamster numa roda ao lado de uma serra, com gotas de sangue, em 96×40.
- Uma linha na tabela **Games** de `README.md`.

## Fases de implementação (um commit por fase, push para `claude/great-sagan-zglf55`)
1. **Base:** pasta, shell, loop fixo, buffer com escala inteira, entradas (teclado, toque, gamepad), mapa de tiles, câmera e um hamster que anda e pula com jiggle.
2. **Corpo e gore:** partes, `damage.js`, desenho dos ferimentos, pedaços, sangue, decalques, regras de locomoção e morte, e o Treino livre com obstáculos invocáveis.
3. **Obstáculos e percurso:** catálogo completo, gerador com checagem de alcance e modo Percurso solo.
4. **Interações:** morder, empurrar, puxar, carregar, arremessar e fantasminhas.
5. **Bots:** grafo de navegação, previsão de perigo, dificuldades e o Percurso contra bots.
6. **Gaiola (lobby) e customização:** roda, tubos, água, comida, casinha, brinquedos, espelho, placas, toca dos bots e tubo de largada; tela de customização com roupas presas às partes.
7. **Party Run:** caixa de itens, editor de colocação (mouse, toque, gamepad), colocação dos bots, créditos de morte e limites.
8. **Corrida das Amêndoas:** bochechas, gaiola, derrubar e pegar amêndoas, ondas de colocação e comportamento dos bots.
9. **Online e Wi-Fi:** `net.js`, salas, convite com link e QR, snapshots, interpolação e predição, gaiola e todos os modos em rede, bots na sala online, entrada tardia e saída do host.
10. **Acabamento:** áudio, configurações (nitidez, gore, volume), registro no menu e no README da raiz, README do jogo, testes e verificação final.

## Verificação
- **Testes unitários** (`node --test hamsterrivel/tests`):
  - Resultados de dano por tipo e intensidade.
  - Regras de morte (cabeça, tórax, queda).
  - Cortado ao meio sobrevive e rasteja.
  - Locomoção conforme as partes perdidas.
  - Gaiola não decepa nem mata.
  - Pontuação do Party Run: autoeliminação não conta, crédito da queda em até 3 s, limites.
  - Amêndoas: capacidade, derrubada, depósito.
  - Gerador determinístico por semente e sempre alcançável.
  - Grafo de navegação e busca de caminho num mapa simples.
  - Bots sem perigos chegam ao fim em 100% das sementes testadas.
  - Codificação e decodificação de snapshot e entrada.
  - Sala: entrar, sair e entrada tardia, com transporte falso.
- **Playwright** (o Chromium já vem instalado):
  - Menu da raiz → jogo, sem erros no console.
  - Gaiola: usar a roda, um tubo, o bebedouro e o comedouro.
  - Treino: acionar cada tipo de dano e tirar screenshots do gore e do hamster cortado ao meio rastejando.
  - Percurso solo contra 3 bots até o fim.
  - Party Run e Amêndoas contra bots, uma rodada cada.
  - Toque emulado num iPhone em paisagem.
- **Rede de verdade, localmente:**
  - Subir um PeerServer (`npx peer --port 9000`; o npm é permitido aqui).
  - Abrir duas páginas Playwright com PeerJS real (`?peerhost=localhost&peerport=9000`).
  - O host cria a sala, o cliente entra pelo link, os dois se veem na gaiola e jogam uma rodada com gore e placar sincronizados.
  - Testar também o `LocalTransport`.
- **Limitação:** o servidor público `0.peerjs.com` é bloqueado nesta rede, então a conexão pela internet não dá para testar daqui. Vou dizer isso no final.

## Fora do escopo
- Multiplayer na mesma tela.
- Servidor local para jogar sem internet.
- Migração de host.
- Contas ou ranking online.
- Sangramento até a morte.
