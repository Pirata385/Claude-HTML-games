# Modelos científicos — LIFE, Parte 1 (ambiente planetário)

Versão dos modelos: **1.0.0** (`LIFE.MODEL_VERSION`). Arquivos salvos registram a versão com que foram criados.

Cada subsistema abaixo diz o que representa, as variáveis e unidades, as equações, as limitações, o que não
reproduz e a classificação:

- **estabelecido**: física bem conhecida, usada como está;
- **simplificado**: física real, reduzida para caber no tempo de um quadro;
- **hipótese**: escolha plausível sem consenso;
- **ficção de jogo**: escolha nossa, para jogabilidade ou visualização.

Unidades SI. Água, gelo e vapor em kg/m² (1 kg/m² = 1 mm de água). Energia em J. Fluxos em W/m².

---

## 1. Grade do planeta

**Representa:** a superfície da esfera dividida em regiões de área quase igual.

**Variáveis:**

| Nível | Regiões | Arestas |
| --- | --- | --- |
| 4 | 2 562 | 7 680 |
| 5 | 10 242 | 30 720 |
| 6 | 40 962 | 122 880 |

**Como funciona:**

- Icosaedro subdividido; cada vértice é o centro de uma região.
- A região é o polígono formado pelos centroides dos triângulos ao redor do vértice (quase um Voronoi). Doze regiões são pentágonos e as demais, hexágonos.
- Os fluxos entre regiões vizinhas usam o comprimento da face comum (`eface`) e a distância entre os centros (`elen`), o esquema de volumes finitos.

**Limitações:**

- A maior região tem cerca de 1,8 vez a área da menor.
- Não há refinamento local, que está planejado (ver o design).

**Classificação:** estabelecido.

## 2. Geração do mundo

**Representa:** um planeta coerente com os parâmetros escolhidos.

**Grandezas derivadas** (calculadas, nunca escolhidas à parte):

- massa: M = gR²/G;
- densidade;
- ano por Kepler: T = 2π√(a³/GM★);
- fluxo da estrela: S₀ = 1361·L/d² W/m²;
- temperatura da estrela pela lei de Stefan–Boltzmann, com raio ≈ M^0,8;
- pressão: P = Σ mᵢg/A.

**Limites físicos aplicados:**

- O brilho fica entre 0,5× e 2,5× a luminosidade de sequência principal da massa (L ≈ M⁴, ou 0,23·M^2,3 para M < 0,43).
- A gravidade fica limitada para a densidade ficar entre ~900 e 12 000 kg/m³.

**Relevo:**

- Placas de Voronoi com bordas deformadas por ruído.
- A crosta continental (granito, mais leve e mais alta) ocupa a fração pedida da área, e a oceânica (basalto, mais densa e mais funda) o resto.
- Cordilheiras ou fossas nascem da convergência entre placas, calculada pelas velocidades ω×r de cada placa.
- Também há pontos quentes (plumas do manto).

**Oceanos:**

- O nível do mar é encontrado por bisseção para conter a massa pedida (água global equivalente, em metros).
- Depois a massa é ajustada exatamente.
- O nível inicial do mar é o zero das altitudes.

**Calor interno:**

- Fluxo de base proporcional à atividade geológica, com mais calor em crosta oceânica, dorsais e plumas.
- Regiões quentes e profundas no fundo do mar são marcadas como **fontes hidrotermais**.
- Elas não fazem nada nesta parte; serão relevantes para a química pré-biótica.

**Limitações:**

- Não há tectônica em movimento: as placas são uma fotografia.
- Não há erosão nem sedimentação.

**Classificação:** simplificado (as derivadas são estabelecidas; o relevo é ficção de jogo plausível).

## 3. Luz da estrela

**Representa:** a insolação no topo da atmosfera em cada região.

**Equações** (órbita circular; declinação δ = asin(sin ε · sin(2πt/ano))):

- **Modo diurno:** Q = S₀ · max(0, sin φ sin δ + cos φ cos δ cos h), com o ângulo horário h girando uma volta por dia.
- **Modos diário e sazonal:** média de 24 h, Q = (S₀/π)(h₀ sin φ sin δ + cos φ cos δ sin h₀), com cos h₀ = −tan φ tan δ.

**Limitações:**

- A órbita é circular (sem excentricidade).
- O ano e o dia não interagem: não há rotação sincronizada (planeta com uma face sempre voltada para a estrela).

**Classificação:** estabelecido.

## 4. Radiação e efeito estufa

**Representa:** o balanço de energia de cada coluna (superfície + ar).

**Variáveis:**

- T (K);
- capacidade térmica C (J m⁻² K⁻¹);
- albedo a;
- profundidade óptica cinza τ.

**Equações:**

- Albedo:
  - a superfície parte de basalto 0,14 ou granito 0,24;
  - mistura-se com oceano 0,07 conforme a água;
  - depois com gelo 0,58 conforme o gelo (cobertura plena a partir de 80 kg/m²);
  - por cima entram, em série, as nuvens (0,26 × cobertura), os aerossóis (0,4·(1−e^−aer)) e o espalhamento Rayleigh (0,3·(1−e^−P/6 bar)).
- Efeito estufa (atmosfera cinza):

  τ = √P_bar · [0,075·ln(1 + pCO₂/1 ppm) + 0,6·pCO₂ + 0,018·ln(1 + pCH₄/0,2 ppm) + 0,088·V^0,6] · p/P̄ + 0,45 · nuvens

  - V é o vapor na coluna (kg/m²) e p/P̄ a pressão local relativa.
  - O fator √P representa o alargamento das linhas de absorção pela pressão.
- Radiação emitida ao espaço: OLR = σT⁴ / (1 + 0,75τ).
- Atualização semi-implícita (estável para qualquer passo):

  T' = T + Δt (Q(1−a) + G − OLR) / (C + 4σT³/(1+0,75τ) · Δt)

**Calibração:**

- Terra atual (nível 4, 30 anos):
  - média 13,9 °C;
  - gelo em 13% da área;
  - albedo 0,31;
  - nuvens 58%;
  - médias por latitude de 22 °C (equador) a −7 °C;
  - extremos de −17 °C a 31 °C.
- Os coeficientes foram ajustados para isso e para os outros mundos prontos ficarem fisicamente plausíveis (Terra primordial com Sol fraco e muito CO₂; mundo gelado congela; estufa esquenta).

**Limitações:**

- Atmosfera de uma camada só, sem perfil vertical. Não há estratosfera nem inversões.
- Sem bandas espectrais: o efeito estufa de cada gás é um ajuste logarítmico.
- O efeito estufa descontrolado (oceano fervendo) é aproximado: o vapor é limitado pela curva de saturação, que tem um teto numérico em temperaturas muito altas.
- A temperatura fica presa a [20, 4000] K. O que for cortado entra no balanço como "ajustes numéricos".

**Classificação:** simplificado (a forma é estabelecida; os coeficientes são calibrados).

## 5. Transporte de calor

**Representa:** o calor levado pelos ventos e correntes oceânicas de regiões quentes para frias.

**Equação:** difusão implícita da temperatura potencial θ = T + Γ·z (Γ = 6,5 K/km):

C ∂θ/∂t = ∇·(D ∇θ)

- D vem da atmosfera (0,55) e do oceano (0,35, onde há água), escalados por P^0,7 · (dia/24 h)^0,3.
- Rotação lenta e ar denso transportam mais.

**Solução:**

- Gradiente conjugado com pré-condicionador de Jacobi (tolerância 10⁻⁴, até 25 iterações).
- Aplicado como fluxos nas arestas: o que sai de uma região entra na vizinha, e a energia se conserva exatamente.

**Limitações:**

- Não há correntes oceânicas explícitas, ventos de jato nem células de Hadley; tudo vira difusão.
- Nas velocidades de 1 e 10 anos/s, o limite de iterações pode transportar um pouco menos do que deveria.

**Classificação:** simplificado.

## 6. Pressão, vento e nuvens (diagnósticos)

**Pressão na superfície:**

- p = P₀ · exp(−(z − z_ref)/H), com H = RT/(μg) e μ a massa molar média dos gases.
- Inclui o vapor d'água.
- A anomalia térmica de pressão é −κ (θ − θ̄): ar quente sobe e deixa pressão baixa na superfície.
- A anomalia é suavizada uma vez.

**Vento:**

- Equilíbrio entre gradiente de pressão, Coriolis (2Ω sin φ) e atrito:

  f k × u + r u = −∇p/ρ

- O gradiente é calculado por Green–Gauss nas faces das regiões.
- O vento é limitado a 40 m/s.

**Nuvens:**

- A cobertura é o maior entre dois valores:
  - estratiforme pela umidade, (UR − 0,45)/0,5;
  - convectiva pela chuva, 1 − e^(−P/6 mm/dia).
- O resultado é multiplicado por (1 − e^(−V/8)): sem vapor não há nuvem.

**Limitações:**

- O vento é diagnóstico: não tem inércia, não forma tempestades nem ciclones.
- As nuvens não têm altura nem tipo.

**Classificação:** simplificado.

## 7. Ciclo da água

**Variáveis:**

- água líquida W;
- gelo I;
- vapor V (todos em kg/m²).

**Mudanças de fase:**

- Gelo derrete acima de 0 °C e água congela abaixo.
- O calor latente (Lf = 3,34·10⁵ J/kg) sai da temperatura da região.
- O congelamento de águas profundas é limitado pela condução através do gelo (k = 2,2 W m⁻¹ K⁻¹).

**Evaporação e chuva**, um só processo integrado exatamente no tempo. Em termos da umidade relativa da coluna x = V/Vs:

dx/dt = a(1 − x) − q(x),  q(x) = x·(x/0,6)⁴/τ_chuva + max(0, x − 1)/τ_cond

- Vs vem de Clausius–Clapeyron (fórmula de Magnus) e da gravidade.
- a cresce com a água disponível e com o vento (τ_evap = 2,5 dias).
- A sublimação do gelo é 30% disso.
- O resultado não depende do tamanho do passo.
- A massa fecha exatamente: P = V₀ + E − V_final.
- A evaporação resfria a superfície (Lv = 2,501·10⁶ J/kg), limitada a metade da distância até o ponto de orvalho.
- A chuva aquece. Metade do calor de condensação é irradiada direto ao espaço do alto da nuvem (F_TOP = 0,5) e contabilizada como radiação emitida.

**Neve:** a precipitação abaixo de 0 °C vira gelo.

**Transporte de vapor:**

- Advecção pelo vento (esquema upwind, até 4 subpassos, com limitador para nunca esvaziar uma região além do que ela tem).
- Mistura turbulenta implícita (gradiente conjugado).
- Os dois em forma de fluxo: conservam a massa.

**Escoamento:**

- A água corre para a região vizinha mais baixa conforme a diferença de altura da superfície (fundo + água).
- A velocidade é do tipo Manning (lâminas finas lentas, água funda se nivela rápido).
- O gelo flui lentamente acima de 20 t/m² (geleiras).

**Limitações:**

- Não há lençol freático nem rios abaixo do tamanho de uma região.
- Lagos se formam só onde o relevo da região permite.
- A água do mar não tem sal nem densidade variável.
- Na Parte 1 o oceano só tem uma camada de mistura de 50 m para a capacidade térmica.

**Classificação:** simplificado (Clausius–Clapeyron e os calores latentes são estabelecidos).

## 8. Geologia lenta e ciclo do carbono

**Desgaseificação:**

- Vulcões liberam 2,6·10¹¹ kg de CO₂ e 2·10¹¹ kg de H₂O por ano, vezes a atividade geológica.
- Ordem de grandeza da Terra atual.

**Intemperismo de silicatos** (tipo WHAK): retira CO₂ da atmosfera em terras úmidas e sem gelo, na taxa

F = F₀ · (pCO₂/280 ppm)^0,3 · (P/P_ref) · e^((T−288)/13,7)

- Isso fecha o termostato de longo prazo:
  - planeta quente e chuvoso consome CO₂ e esfria;
  - planeta gelado para de consumir e o CO₂ vulcânico se acumula.

**Erupções:**

- Processo de Poisson (0,15 por ano × atividade) com o gerador aleatório do mundo.
- Exatamente um sorteio por passo, para manter o determinismo.
- Cada erupção:
  - ergue o relevo;
  - libera calor, CO₂ e vapor;
  - injeta aerossóis que refletem luz e decaem em ~1 ano.

**Limitações:**

- Não há ciclo do carbono orgânico, oceano carbonatado (o CO₂ dissolvido não é modelado), subducção nem metamorfismo.
- O termostato só age em escalas de 10⁵–10⁶ anos. Na Parte 1 ele é real, mas lento demais para se ver em poucos minutos de jogo.

**Classificação:** simplificado (a lei WHAK é estabelecida; os coeficientes são calibrados para a Terra).

## 9. Ferramentas do jogador

O jogador muda condições; nunca cria seres nem escolhe resultados. Toda ferramenta entra no balanço:

| Ferramenta | O que faz | Termo do balanço |
| --- | --- | --- |
| Aquecer / resfriar | muda T numa área | energia: ferramentas |
| Água + / − | põe ou tira água líquida (nunca mais do que existe) | água: ferramentas |
| Elevar / rebaixar | soergue ou afunda o terreno em domo ou bacia | (não muda massa nem energia) |
| Erupção | erupção natural provocada | vulcões |
| Gases | define a pressão parcial de um gás | CO₂: ferramentas |
| Estrela | muda o brilho dentro do plausível para a massa | (luz entra como luz absorvida) |

**Classificação:** ficção de jogo (os efeitos seguem a física dos modelos acima).

## 10. Conservação e contabilidade

**Quantidades acompanhadas:**

- água total (líquida + gelo + vapor);
- energia (Σ C(T − 273,15 K) + Lv·V − Lf·I);
- CO₂ atmosférico.

**Termos nomeados de entrada e saída:**

| Grandeza | Termos |
| --- | --- |
| Água | vulcões, ferramentas, ajustes numéricos |
| Energia | luz absorvida, emitida, calor interno, vulcões, ferramentas, reservatórios profundos, ajustes |
| CO₂ | vulcões, intemperismo, ferramentas |

- A capacidade térmica muda quando a água ou o gelo da coluna mudam. A energia correspondente é contabilizada como troca com o oceano profundo e a rocha, que não são modelados.
- Os testes automáticos verificam o fechamento a 10⁻¹⁰ (água), 10⁻⁸ (energia) e 10⁻⁶ (CO₂) relativos, nos três modos de tempo.

## 11. Tempo e determinismo

- Cada velocidade tem um modo e um passo fixos:
  - diurno: dia/48;
  - diário: um dia (no máximo ano/48);
  - sazonal: ano/48.
- O resultado não depende da taxa de quadros nem do computador. Se a máquina não acompanha, a velocidade efetiva cai e é mostrada.
- Mesmo estado + mesma sequência de passos e ferramentas ⇒ estado idêntico bit a bit, inclusive depois de salvar e carregar (testado).
- **Estabilização inicial:** antes de começar, alguns anos podem ser simulados em passos sazonais, para o clima sair da estimativa inicial (balanço radiativo por latitude, North 1975).

## 12. Visualização (não afeta a simulação)

- O relevo e a altura das nuvens são exagerados (25× por padrão, ajustável e indicado na tela).
- As nuvens são desenhadas como manchas cuja área coberta corresponde à fração simulada. O formato das manchas é ruído visual; a fração é a simulada.
- Nos modos diário e sazonal a insolação é uma média do dia. Para a imagem, a luz vem do lado da câmera.
- A cor da estrela vem da temperatura dela (aproximação do corpo negro).

**Classificação:** ficção de jogo.

## O que esta parte ainda não simula

- Química pré-biótica, compartimentos, metabolismo, vida e evolução (partes 3 a 6).
- Oceano em camadas, sal e correntes; atmosfera em camadas; ciclones; marés; luas.
- Tectônica em movimento, erosão, sedimentos e solos.
- Órbitas excêntricas, rotação sincronizada, estrelas que evoluem e sistemas com vários planetas (Parte 7 e o roteiro de universos).
