# Validação independente — AeroSim

Ambiente: Windows x64, Node 26.15.0, npm 11.21.3, Microsoft Edge local via Playwright 1.66.1. Nenhum navegador baixado para os testes.

## Verificações executadas

- `npm.cmd test`: rodada final 26 testes aprovados, 4 arquivos, exit 0, 2,76 s. Inclui 13 cenários de dinâmica, relógio fixo/persistência/calibração, replay e 4 cenários independentes.
- `npm.cmd run typecheck`: exit 0 após inclusão de todas as verificações QA.
- `npm.cmd run build`: exit 0 na primeira integração; builds posteriores e service worker sob responsabilidade do coordenador.

Os quatro testes independentes verificam 10 minutos simulados de estabilidade e consistência SI/NED, continuação determinística após restore JSON, passagem de heading 359→0 sem salto físico e neutralização de comandos por perda de foco ou desconexão de gamepad. A duração simulada não é medição de renderização nem ensaio prolongado de memória GPU.

## Navegador

Suite de produção em `e2e/acceptance.spec.ts`, servida por `vite preview` em 127.0.0.1:4173. Valida duas resoluções, conversão dos instrumentos em um mesmo snapshot pausado, ausência de overflow horizontal, pausa/reset/sessão, câmeras, mapa/painel, teclado/AP, configurações e remapeamento, perda de foco, fallback WebGL2, replay e recarga offline após instalação do service worker.

Tentativas iniciais revelaram: botões inferiores recortados em 720p; host 3D de altura zero; seletor de teste em overlay sem pointer-events; reutilização de servidor encerrado entre execuções. Coordenador corrigiu layout e host; automação passou a clicar no host e validar explicitamente altura do host e canvas. As tentativas intermediárias não são aceite final.

Rodadas reais com renderização 3D após correção do host: capturas `artifacts/screenshots/flight-1280.png` e `flight-1920.png` mostram aeronave, terreno, vale, rio, aeroporto e nuvens. Inspeção visual confirmada pelo coordenador e QA. A altura real do host/canvas passou a ser verificada. As rodadas automatizadas 3D em perfis médio e baixo excederam os limites de tempo; não foram aprovadas. O navegador e comandos do ambiente ficaram lentos sob essa carga. O ensaio de desempenho independente registra medições próprias.

`npm.cmd run test:browser`: rodada final exit 0, oito cenários aprovados em 49,9 s. Sete cenários usam explicitamente fallback Canvas 2D por mock de indisponibilidade de WebGL2: 1280×720 e 1920×1080, mesmos valores/tick, continuidade offline; pausa/reset/save/load/câmeras/mapa/painel; teclado e desligamento manual AP/configurações/remapeamento/foco; diagnóstico fallback; replay com tick/posição/quaternion finais exatamente iguais; instalação e recarga offline. O oitavo cenário testa a preferência nativa `renderMode:2d` sem mock de WebGL, confirma seletor de Ajustes, armazenamento e recarga. Capturas funcionais 2D são separadas em `functional-2d-*.png`. Estes resultados não representam aprovação automatizada 3D.

Offline após instalação: causa confirmada por `node e2e/inspect-headers.mjs`, exit 0: respostas Vite preview possuem `Vary: Origin`, enquanto módulos CORS e precache usam cabeçalhos diferentes. Antes da correção o HTML era servido offline mas o módulo não inicializava (`window.__aerosim` ausente). O coordenador corrigiu a consulta do cache para ignorar Vary somente nas URLs exatas e same-origin da allowlist do build. Após correção, `npm.cmd run test:browser -- --grep "installed web"` passou (exit 0, 11,5 s), repetido com sucesso na suite de oito testes. SW ativado/cache `aerosim-1797641622957`, controlador presente, navegação offline, aplicativo inicializado, tick físico avançando e PFD numérico foram observados sem pageerror ou requestfailed. Diagnóstico observou modo 2D, drawCalls 0 e paused false; a recarga offline foi aprovada nesse modo.

Smoke adicional após acrescentar disparo do seletor nativo: `npm.cmd run test:browser -- --grep "native 2D preference"`, exit 0, um teste aprovado em 4,3 s de execução. Browser e servidor preview de QA encerrados após coleta.

## Limitações

- Joystick físico, áudio audível e dispositivos reais não foram ensaiados; a desconexão de gamepad é simulada no teste unitário de entrada.
- O teste de pouso cobre contato suave controlado e frenagem; não equivale a uma aproximação completa pilotada.
- Replay é determinístico no mesmo ambiente; nenhuma garantia entre arquiteturas ou versões de JavaScript.
- Radar é sintético e vento é modelo fixo. Nenhum dado meteorológico externo.
- Métricas de FPS de navegador headless não validam automaticamente a meta de 30 FPS em hardware do usuário.
- Testes desktop e distribuição são registrados pelo especialista desktop e coordenador.
