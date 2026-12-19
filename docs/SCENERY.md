# Cenário costeiro: pôr do sol, crepúsculo e noite

Referências visuais: seis fotografias fornecidas pelo usuário, usadas como inspiração de cor/composição. Não são tratadas como instruções nem redistribuídas como texturas. Todos os recursos novos são procedurais e locais.

Contrato de integração congelado: src/world/environment.ts. environmentAt(simTimeS, mode) é função pura; modo auto percorre pôr do sol → noite em 240 segundos de tempo simulado e mantém a noite depois. Pausa, reset, carga de sessão e replay seguem o snapshot. Não há relógio astronômico nem alteração da meteorologia física. Modos fixos sunset/twilight/night são preferências visuais para inspeção.

Propriedade: coordenador — environment.ts, world.ts, core/contracts.ts, fallback 2D, UI/persistência, integração, documentação e distribuição. world-rendering-engineer — sky-water.ts. aircraft-assets-engineer — city.ts e city-layout.ts. QA independente — testes adicionais após integração. Nenhum módulo modifica FlightState.

Geografia: costa a east=-140 m, água a 0,3 m; oeste em nível do mar e relevo a leste. terrainHeight continua sendo a única elevação compartilhada entre física e mundo; o corredor da pista N/S permanece inalterado. Água mantém o contato simplificado de superfície do modelo existente, sem hidrodinâmica/colisão com prédios. Cidade evita pista, pátio e água. Todos os valores internos permanecem SI/NED.

Objetivo visual: horizonte dourado/laranja, nuvens rosadas, reflexo solar sobre a água, transição azul-violeta e cidade noturna com janelas e vias quentes/cianas. Instancing e materiais emissivos substituem milhares de luzes dinâmicas; não há pós-processamento pesado. Resultados e limitações medidos serão registrados após execução.

Implementado e verificado: 32 testes puros, 10 cenários de navegador, capturas 3D com shaders compilados nas três fases, publicação self-contained Windows 0.2.0 e smoke do EXE. Veja SCENERY-QA.md. Em Ajustes → Iluminação do cenário, escolha o ciclo de quatro minutos ou uma fase fixa. É um cenário procedural inspirado nas fotos, sem equivalência fotográfica nem serviços remotos.
