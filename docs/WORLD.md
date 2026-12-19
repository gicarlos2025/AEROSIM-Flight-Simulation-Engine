# Mundo e recursos visuais

## Atualização 0.2 — cenário costeiro

As descrições abaixo registram a base 0.1. Céu plano/nuvens elipsoidais e rio estreito foram substituídos nesta fase por SkyWater: céu com nuvens analíticas, sol/reflexos sobre água costeira, crepúsculo e estrelas/lua. CityScenery acrescenta 1.500/3.000/5.000 blocos instanciados, torres, janelas emissivas e vias iluminadas; quatro chamadas principais para a cidade e duas para céu/água. O relógio visual usa exclusivamente simTimeS e respeita pausa/reset/replay; a preferência permite fases fixas. O oeste é costa em nível do mar e o corredor da pista permanece plano. O modo 2D projeta o mesmo layout regional. Consulte SCENERY.md, CITY.md e SKY-WATER.md para a implementação atual; números de desempenho da 0.1 não medem este cenário novo.

`src/world/world.ts` consome somente snapshots. A posição NED é convertida uma vez para `(east, -down, -north)`. A atitude usa conjugação pelo quaternion da mesma transformação de base. Posição é interpolada e atitude usa slerp; a câmera tem amortecimento exponencial. Nenhum cálculo gráfico altera o motor físico. Hélices usam simTimeS, portanto congelam na pausa. Trem e flaps correspondem ao estado; deflexão visual do profundor e leme aproxima velocidades angulares, pois o snapshot v1 não publica deflexões dos atuadores.

Quatro câmeras: traseira, orbital arrastável com pointer capture, lateral e superior. Câmera traseira segue heading mantendo horizonte estável. Posição da câmera é protegida contra interseção com o terreno.

Terreno analítico compartilhado `terrainHeight` com tiles 2600 m, grade 5×5, mais segmentos próximos e menos distantes. Tiles são reciclados por posição da aeronave. Geometrias antigas são liberadas. Árvores usam LCG com seed derivada do tile e instancing; markings e nuvens também usam instancing. Frustum culling do Three.js permanece ativo. Perfil baixo: DPR≤1, 500 árvores, nuvens desativadas; médio: DPR≤1.25, 1400 árvores; alto: DPR≤1.75, 2600 árvores e resolução de terreno dobrada. Meta de FPS exige medição pelo coordenador.

Aeroporto local com pista N-S de 3200×52 m, cabeceiras, eixo, pátio, hangares e torre. Rio a east=-250 m, altura 0.3 m. Montes e vales usam o mesmo relevo da física. Vegetação evita pista e rio. Céu, neblina, luz hemisférica e direcional; nuvens são elipsoides procedurais, sem meteorologia dinâmica.

Aeronave bimotora genérica original, aproximadamente 18 m de envergadura e 13.6 m de comprimento. Nariz no eixo -Z do modelo Three.js; quaternion transformado preserva orientação FRD. Fuselagem, janelas, asas, naceles, hélices, leme, profundor, flaps e trem são geometrias próprias. Não há marca, modelo comercial, arquivo GLB, textura, fonte ou recurso externo. Licença dos recursos procedurais: mesma licença do código do projeto; dependência Three.js é MIT (ver inventário geral).

WebGL2 é detectado antes da criação do renderer. Falha ou perda de contexto ativa Canvas 2D com diagnóstico explícito; restauração de contexto retorna ao 3D. O modo alternativo é uma representação 2D do mesmo estado e não é anunciado como 3D. ResizeObserver acompanha alterações do painel. dispose remove observers, listeners, canvas, materiais, geometrias e renderer.

Limitações: cenário regional fictício, sem streaming global, sombra em tempo real, texturas ou certificação. LOD de tiles pode apresentar discretas diferenças nas bordas (mesmo relevo analítico, amostragem diferente). A pista e aeroporto não se repetem fora da origem. Renderização dos componentes exige validação de navegador e hardware.
