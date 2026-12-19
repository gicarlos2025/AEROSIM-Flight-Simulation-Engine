# Dinâmica de voo — modelo educacional

Modelo fictício de bimotor turboélice, sem certificação nem dados de aeronave real. Referenciais SI, NED (norte, leste, baixo) e FRD (frente, direita, baixo). Quaternion [w,x,y,z] transforma corpo em NED. Pitch positivo levanta o nariz; roll positivo abaixa a asa direita. Comando pitch positivo é cabrar.

Estado interno único em FlightEngine, snapshots profundamente congelados e derivados do mesmo tick. Integração Euler semi-implícita a 120 Hz; quaternion integrado por q̇ = ½ q ⊗ [0,p,q,r] e normalizado a cada passo. Passos diferentes de 1/120 s são rejeitados. Sessões recebem identificador novo no reset. O relógio é tick/120; quem chama step controla pausa, sem relógio ou renderização dentro do motor.

## Forças

- Massa m = 4600 kg + combustível nos dois tanques (400 kg cada inicialmente).
- Gravidade 9,80665 m/s², direção NED down positiva.
- Densidade ρ = 1,225 exp(−h/8500) kg/m³, aproximação exponencial de atmosfera; sem compressibilidade.
- Vento NED constante [2,1,0] m/s. Velocidade aerodinâmica é velocidade do solo menos vento, transformada para FRD. TAS = norma dessa velocidade; IAS ≈ TAS √(ρ/1,225), GS = norma horizontal da velocidade NED.
- Área S = 32 m²; envergadura b = 17 m; corda c = 2 m.
- Pressão dinâmica Q = ½ρV²; α = atan2(w,u), β = asin(v/V), com proteções para baixa velocidade.
- Fração de escoamento aderido f = 1/(1+exp(32(|α|−αstall))); αstall = 0,27 + 0,04 flaps rad.
- CL = (0,25 + 4,8α + 0,55 flaps)f + 0,65 sin(2α)(1−f).
- CD = 0,028 + 0,052CL² + 0,075 flaps + 0,035 gear + 0,55(1−f) + 0,15sin²β.
- L = QSCL; D = QSCD. Corpo Fx = T−Dcosα+Lsinα; Fy = −QS·0,7β; Fz = −Dsinα−Lcosα. Vetor força transformado a NED, somado à gravidade. A aproximação de eixos de vento despreza acoplamento de β na decomposição sustentação/arrasto.
- Potência de cada motor segue throttle com atraso de primeira ordem de 1,2 s. Tração total Σ 5700 power² max(0,35,1−V/340) × 1,275 N. Curva fictícia quadrática proporciona equilíbrio aproximado em throttle 0,62 e mais tração na decolagem. Consumo por motor = 0,035 power kg/s. Motor sem combustível perde potência. RPM = 650 + 1350 power durante funcionamento.

## Momentos

Inércias diagonais [22000,33000,48000] kg·m²; produtos de inércia desprezados. Equação rígida ω̇ = I⁻¹(M − ω × Iω).

- Cl = 0,11 aileron − 0,055β − 0,75 p b/(2V).
- Cm = −0,9(α−0,065) + 0,65 elevator + 0,22 trim − 9 q c/(2V).
- Cn = 0,13β + 0,075 rudder − 0,55 r b/(2V).
- Momentos = QS[bCl,cCm,bCn]. V usado no amortecimento tem mínimo 12 m/s.

Superfícies são intenções contínuas; gear/flaps/seletores AP são comandos absolutos idempotentes por sequence. Trem leva 4 s, flaps 3 s de batente a batente. Dados não finitos e comandos fora das faixas são rejeitados antes da integração.

## Solo, alertas e piloto automático

O relevo é terrainHeight compartilhado com a renderização. Contato ocorre na altura do centro de massa de 0,5 + 1,2 gear m. Impulso cancela velocidade descendente; posição é projetada sobre a superfície apenas na colisão. Atrito de rolamento 0,025g e freios até 4,5 m/s². Sem suspensão, pneu, inclinação detalhada do terreno ou colisão asa/obstáculo. Impactos acima de 4,5 m/s, trem recolhido, bank acima de 0,45 rad ou pitch acima de 0,4 rad geram HARD LANDING e cortam motores. Reinicializar após impacto grave.

STALL depende do ângulo de ataque, OVERSPEED de IAS >135 m/s, TERRAIN de AGL <120 m com descida >2 m/s, LOW FUEL de combustível total <100 kg. Alertas não são instrumentação certificada.

AP usa controladores proporcionais com amortecimento de rates. Heading limita bank a 0,4 rad, altitude limita correção de pitch a ±0,18 rad. Sem autothrottle, captura sofisticada, envelope protection ou garantia de estabilidade em toda condição.

## Verificação e tolerâncias

Tests em tests/physics.test.ts verificam voo trimado 60 s (875–930 m e 65–80 m/s), quaternion unitário 1e−12, determinismo exato no mesmo ambiente, comandos, gravidade, perda, arrasto, vento, contato/freio, AP ±10 m em 90 s, snapshots e entradas inválidas. Decolagem: throttle 1, flaps 0,35, trem baixado e pitch 0,09 após TAS >48 m/s, AGL >25 m em 45 s. Os testes não validam desempenho contra aeronave real.

Restore aceita somente schema v1, números finitos, quaternion unitário, dois motores, limites de combustível e envelope de velocidade/posição; rejeita vento incompatível com este modelo. Salva estado físico e configuração AP. Transições de trem/flaps são retomadas pelo comando ativo após carregar. Determinismo de continuação pressupõe reaplicação dos mesmos comandos e targets.
