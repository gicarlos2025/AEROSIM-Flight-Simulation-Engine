# Validação do cenário costeiro — 0.2.0

As fotografias do usuário orientaram cores e composição; não foram embutidas na aplicação. Sem novas dependências, serviços ou recursos remotos.

O especialista de céu/água produziu SkyWater; o especialista de recursos produziu CityScenery/layout. QA independente acrescentou seis testes puros e dois cenários de navegador. O agente de QA ficou indisponível na conclusão; o coordenador assumiu a execução e o relatório das verificações restantes, sem simular delegação.

## Resultados executados

- `npm.cmd test`: saída 0, 32/32 testes aprovados, incluindo seis novos de cenário, em 2,08 s na verificação do coordenador.
- `npm.cmd run typecheck`: saída 0.
- `npm.cmd run build`: saída 0; build de produção final com shaders, cidade, ícone local e cache offline. Módulo atual index-CTlDaKKL.js, 616,25 kB (160,86 kB gzip).
- Matriz completa `npm.cmd run test:browser`: saída 0, 10/10 aprovados em 1,4 min. Inclui as duas novas verificações reais Canvas 2D do cenário e oito cenários de regressão.
- Regressão após acabamento dos shaders/ícone: `npm.cmd run test:browser -- --grep 'coastal scenery|automatic night|installed web'`: saída 0, 3/3 aprovados em 30,7 s; fases, sessão noturna e recarga offline validadas na build final.
- `AEROSIM_URL=http://127.0.0.1:4174 node scripts/scenery-smoke.mjs` (variável definida via PowerShell): saída 0. WebGL2 real em SwiftShader; pôr do sol/crepúsculo/noite desenhados sem erro de página, HTTP ou compilação GLSL. 75/77/77 draw calls; tick 360 mantido congelado nas três capturas. Janela lógica 1280×720, deviceScaleFactor 0,65, canvas 831×269: não é benchmark 720p em resolução interna integral. Overlay de pausa ocultado somente durante a captura para permitir inspeção do cenário.
- `dotnet run --project desktop/AeroSim.Desktop.Tests -c Release --no-restore`: saída 0, 12 verificações reais da bridge passaram novamente.
- `dotnet publish desktop/AeroSim.Desktop/AeroSim.Desktop.csproj -c Release -r win-x64 --self-contained true --no-restore -o artifacts/windows-x64`: saída 0. Pacote self-contained atualizado; ProductVersion 0.2.0/FileVersion 0.2.0.0 confirmados. Warning NU1900: metadados de vulnerabilidade NuGet indisponíveis; não houve auditoria de vulnerabilidades aprovada.
- EXE publicado com `--server-smoke`, cwd com espaços e janela oculta: saída 0, PASS localhost assets and HTML loaded. O teste valida servidor/assets, não abertura interativa da janela Photino.

Evidências finais: artifacts/scenery-3d-smoke.json (errors vazio/physicsFrozen true), screenshots/scenery-3d-{sunset,twilight,night}.png e capturas 2D/1080p. Inspeção visual confirmou reflexo solar, costa, edifícios, janelas iluminadas e avenidas noturnas. Corrigida saturação branca de postes distantes com fade por profundidade. A primeira tentativa 3D terminou com falha por requisição implícita de favicon inexistente, apesar de shaders sem erro; ícone SVG local e precache foram adicionados e o teste repetido com sucesso. Nenhum erro foi ignorado para aprovar a repetição.

Testes puros verificam continuidade/monotonicidade de céu e luzes durante 240 s, noite mantida após o ciclo, finitude/faixas, modos fixos e tempo inválido; pausa, reset e iluminação idêntica no replay; layout determinístico com níveis 1500/3000/5000, bases nos quatro cantos do relevo compartilhado, reserva da pista/costa e preferências compatíveis com configurações antigas.

Os cenários de navegador exercitam fases e preferências reais em Canvas 2D, pausa congelando tick e iluminação, restauração de sessão física aos 240 s sem esperar quatro minutos, 1280×720/1920×1080 e recarga offline. Capturas `artifacts/screenshots/scenery-2d-*.png` mostram céu dourado e cidade acesa à noite; inspeção do coordenador confirma conteúdo visível. Capturas de etapas anteriores podem preceder a correção da posição do diagnóstico 2D.

## Limitações

Cenário procedural fictício, sem equivalência fotográfica nem cidade real georreferenciada. Relógio visual acelerado 18:00–20:00, sem astronomia; clima e física de voo existentes. Água e reflexos são analíticos/estilizados; edifícios não possuem colisão física e a água usa a superfície simplificada de contato existente. Não há bloom, sombras dinâmicas nem render pass de reflexão.

O ensaio 0.1 usou SwiftShader por software e não atingiu 30 FPS; seus números não medem o cenário novo. Nesta fase a validação 3D foi smoke visual/GLSL em resolução interna reduzida, explicitamente separada dos testes 2D e de qualquer garantia de desempenho. O cenário continua pesado em renderização por software; o modo 2D leve é selecionável. Janela Photino, joystick e áudio físicos permanecem sem ensaio interativo.
