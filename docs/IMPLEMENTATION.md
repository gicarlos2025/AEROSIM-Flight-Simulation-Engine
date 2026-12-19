# Coordenação e decisões

O diretório inicial continha somente regras e skills, sem aplicação e sem `.git`.

Contrato congelado: `src/core/contracts.ts`, compatível com STATE.md v1. Acréscimos aditivos: sessionId e autopilot. SI/NED/FRD; snapshots imutáveis, quaternion corpo → NED. A função terrainHeight é compartilhada: renderização e contato com solo usam o mesmo relevo. Física independente de DOM. Passo 1/120 s, máximo 24 passos por frame; tempo excedente é descartado para impedir espiral de atraso. Pausa e retorno de foco não acumulam tempo.

Propriedade inicial:
- Coordenador: contratos, configuração, src/main.ts, src/controls, src/audio, src/persistence, desktop, documentação e integração.
- flight-dynamics-engineer: src/physics e tests/physics.test.ts; FlightEngine.step(command, dt), snapshot(), reset(mode), restore(state).
- world-rendering-engineer: src/world; WorldView(host), render(previous,current,alpha,realDt), setCamera(mode), setQuality(profile), dispose().
- cockpit-ui-engineer: src/ui e src/styles.css; Cockpit(root, callbacks), update(state, telemetry). Interface e funções detalhadas na tarefa delegada.
- simulation-qa-engineer e performance-release-engineer: revisão independente após primeira integração.

Dependências locais de runtime: Three.js; sem CDN, API, telemetria ou recursos remotos. Vite/TypeScript/Vitest/Playwright são ferramentas de desenvolvimento. Versões reais consultadas em registry e travadas no package-lock.json. Desktop usa Photino .NET e WebView2 do sistema; Node não é utilizado em execução. SQLite dispensado: configurações/sessões JSON limitadas em armazenamento local.

Modelo educacional fictício; nenhuma certificação aeronáutica. A meta 30 FPS/720p depende de medição no hardware, não é garantia.

A preferência aditiva renderMode (auto/2d) permite escolher manualmente a visualização leve sem alterar o contrato físico. A detecção automática de WebGL2 continua ativa. Perda/retomada de contexto respeita a escolha explícita 2D.
