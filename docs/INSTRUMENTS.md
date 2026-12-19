# Instrumentação e interface

`Cockpit` constrói o shell completo e expõe `worldHost`. `update(state, telemetry)` recebe exclusivamente o snapshot físico atual para todos os instrumentos. A renderização 3D pode interpolar snapshots; instrumentos usam o mesmo tick atual. O painel não cria estado de voo.

SVG: horizonte com pitch positivo deslocando a linha para baixo e roll positivo rotacionando o horizonte em sentido anti-horário; escalas de IAS, altitude MSL, VSI e rosa HSI. Rumo normalizado em [0,360), norte para cima quando heading zero. Conversões SI→kt/ft/ft/min apenas na apresentação. IAS, TAS, GS e AGL explicitamente distintos.

Canvas: mapa local NED, norte para cima, terreno da mesma função compartilhada `terrainHeight`, pista ASIM e aeronave na posição/rumo físicos. Escala fixa 0,032 pixels/metro (mapa lógico 560×320). Radar meteorológico sintético determinístico, sem promessa de dados físicos de precipitação: campo procedural calculado a partir das coordenadas, marcado SYNTHETIC e NÃO OPERACIONAL.

Motores: potência, RPM, combustível de cada motor; posição real de trem e flaps; anunciadores da lista de alertas do snapshot. Valores inválidos tornam o PFD indisponível; ausência de tick novo por >2s sem pausa indica dados obsoletos. BARO 1013 STD é referência fixa do modelo educacional.

Controles acessíveis por teclado, mouse e ranges nativos: potência, eixos, trim, gear, flaps, freios, AP e alvos. Eixos momentâneos voltam a zero ao liberar mouse/tecla/foco; trim persiste. Os alvos são intenções em SI enviadas ao coordenador. Configurações usam diálogo modal nativo, captura de KeyboardEvent.code, qualidade/sensibilidade/zona morta e calibração. Ajuste mundo/painel 45–78%, inicial 65%. Cliques disparam callback.action. O coordenador encaminha painel, mapa/radar e settings ao método handleAction; atalhos usam o mesmo fluxo.

API adicional: `setNotice(message)`, `toggleMap()`, `togglePanel()`, `showSettings()`, `setSplit(percent)`. `handleAction(name)` aplica map/panel/settings sem callback recursivo. `applyPreferences(p)` inicializa qualidade, sensibilidade, zona morta, proporção e teclas salvas. `syncCommand(command)` mantém sliders/seletores e alvos coerentes com teclado, reset e restauração. Botões Gravar e Replay disparam ações record/replay para implementação no coordenador.

Layout principal: quatro módulos no painel para ≥1051px; em 1280×720 todos ficam visíveis na mesma linha. Em largura menor o painel permite rolagem e controles ficam na segunda linha. Fontes locais do sistema; nenhum recurso remoto ou imagem licenciada de terceiros.

Validação de navegador e sincronização ficam registradas no relatório central de testes; nenhuma execução visual foi alegada nesta etapa de implementação.
