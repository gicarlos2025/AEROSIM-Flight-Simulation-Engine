# Changelog

## 0.2.0 — 2026-12-18

- Cenário costeiro inspirado nas referências do usuário: pôr do sol dourado sobre a água, crepúsculo e noite com cidade iluminada.
- Transição determinística de 240 s por simTimeS; pausa, reset, sessão e replay mantêm o mesmo horário visual.
- Céu e água em shaders locais: sol/halo, nuvens, estrelas/lua, ondas e reflexos estilizados.
- Cidade procedural seedada com bairros, torres, janelas quentes/cianas e avenidas iluminadas progressivamente; recursos instanciados.
- Fases fixas nos ajustes e persistência aditiva compatível com configurações antigas.
- Mesmo cenário projetado no fallback 2D; costa no mapa e luzes noturnas da pista.
- Elevação costeira compartilhada com física; aeroporto preservado. Edifícios e água não têm colisão/hidrodinâmica detalhadas.
- Verificações e evidências desta fase em docs/SCENERY-QA.md; não extrapolar resultados de desempenho da 0.1.
- Executados: 32 testes puros, 10 cenários de navegador, smoke 3D das três fases sem erros, 12 verificações bridge e smoke do executável Windows 0.2.0.

## 0.1.0 — 2026-12-18

### Primeira integração executável
- TypeScript/Vite/Three.js com dependências fixadas e recursos locais.
- Estado centralizado SI/NED/FRD, snapshots imutáveis e física 6-DOF a 120 Hz.
- Bimotor original, terreno procedural compartilhado, aeroporto, água, vegetação, nuvens e quatro câmeras.
- PFD/HSI, mapa/radar sintético, motores, combustível, alertas e controles virtuais.
- Controles de teclado e joystick, trim, flaps/trem, freios e AP HDG/ALT.
- Pausa/reset, persistência versionada, gravação/replay temporário e cache web offline.
- Perfis baixo/médio/alto, render interpolado e fallback 2D explícito.
- Seleção persistente de visualização 2D leve nos ajustes para dispositivos com WebGL2 lento.
- Host Windows .NET 10/Photino publicado para Windows x64, runtime incluído e servidor local validado; resultados em docs/TEST-REPORT.md.

### Verificações iniciais executadas
- 21 testes unitários/integração aprovados, typecheck e primeira build aprovados.
- Regressão final: 26 testes aprovados, typecheck e build de produção aprovados; 12 verificações bridge e smoke do executável passaram.
- Navegador final: 8/8 cenários aprovados em 2D, incluindo recarga offline e preferência persistente. Benchmark 3D completo e capturas reais executados separadamente.
- Compatibilidade offline com Vary: Origin corrigida para os arquivos públicos da build.
- Revisão independente corrigiu dimensões do canvas 3D, conteúdo recortado em 720p e encerramento de replay. Captura 3D real conferida após correções.
- QA independente, navegador e desempenho registrados nos relatórios finais; não inferir aprovação apenas desta lista de funcionalidades.

### Limitações
- Aerodinâmica e contato educacionais fictícios; sem certificação, suspensão ou colisão detalhada de cenário.
- Clima constante e radar ilustrativo; sem meteorologia dinâmica ou dados reais.
- Replay em memória até 60 s; joystick sem remapeamento de eixos; AP sem modo VS/autothrottle.
- Meta 30 FPS não atingida no renderer por software SwiftShader do ensaio; modo 2D leve disponível nos ajustes. Janela Photino/áudio/joystick físico sem validação interativa.
