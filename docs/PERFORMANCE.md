# Desempenho e distribuição

Revisão independente do especialista performance-release. Ambiente: Windows x64, Node 26.15.0, .NET SDK 10.0.405, Microsoft Edge local em headless. Resultados de navegador headless não substituem medição no hardware final. A meta 30 FPS a 1280×720 não é uma garantia.

## Comandos e evidências

- `node scripts/performance.mjs --physics-only`: saída 0. Motor real TypeScript, 120.000 passos de 1/120 s e geração de snapshot após cada passo: 4.152,50 ms no total, 0,03460 ms/passo. Evidência: `artifacts/physics-performance.json`. Mede CPU no ambiente desta execução, não duração gráfica nem latência de entradas.
- Tentativa de segundo preview `npm.cmd run preview -- --host 127.0.0.1 --port 4174`: saída 1, Vite command-lock detectou preview já ativo em 4173. Script utiliza o preview 4173 existente.
- Primeiro `node scripts/performance.mjs`: saída 1, conexão 4174 recusada pelo bloqueio acima; tentativa seguinte foi interrompida para não disputar recursos com QA. Nenhuma dessas tentativas é evidência de FPS aprovado.

## Resultados gráficos — build index-dogTDbUM.js

Ensaio independente após encerramento das renderizações QA. Edge headless, viewport com deviceScaleFactor 1; canvas3D em720p mede1280×414 e em1080p1920×640, pois o restante é ocupado por instrumentos e barras. Cada perfil foi observado por aproximadamente8s. O seletor foi acionado por evento input no próprio controle DOM para não depender da espera de navegação do modal em ambiente lento.

| Janela | Perfil | FPS observado | Frame p50 ms | Frame p95 ms | Draw calls finais |
|---|---|---:|---:|---:|---:|
|1280×720|low|7,46|133,3|166,6|69|
|1280×720|medium|4,01|249,9|333,3|61|
|1280×720|high|2,04|483,4|966,6|61|
|1920×1080|low|3,40|300,0|316,7|59|
|1920×1080|medium|2,59|400,0|433,3|60|
|1920×1080|high|1,86|566,7|633,3|58|

A meta30FPS não foi atingida neste ambiente. Todos os perfis permaneceram em3D com snapshots finitos e avanço de tick. A captura `artifacts/performance-1280x720-low.png` foi inspecionada: aeronave, pista, rio, terreno, árvores e instrumentos visíveis. O benchmark CPU desta rodada mediu120.000passos e snapshots em1.514,12ms,0,01262ms/passo; a diferença do primeiro ensaio mostra sensibilidade à contenda e aquecimento do runtime. Evidência detalhada: `artifacts/performance.json`.

O ensaio final `AEROSIM_URL=http://127.0.0.1:4174 node scripts/performance.mjs` (variável definida com sintaxe PowerShell na execução) concluiu com saída0. Preview próprio: `npm.cmd run preview -- --host 127.0.0.1 --port 4174 --bypass-lock`. A primeira rodada completa com modal interrompeu por timeout30s de espera de navegação no fechamento do diálogo, após medir dois perfis; a rodada final aciona o seletor por evento DOM e concluiu todos os cenários. A versão medida antecede a opção manual2D acrescida posteriormente; não é uma medição do build final redistribuído.

Renderer consultado no contexto existente via WEBGL_debug_renderer_info: vendor `Google Inc. (Google)`; renderer `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. Portanto esta execução utilizou renderização por software. O resultado não caracteriza uma GPU física nem deve ser extrapolado como desempenho em GPU acelerada.

Execução contínua adicional low720p:90.065,8ms,573frames,6,36FPS, p50 150,1ms e p95 183,4ms. Tick5755→16535; snapshots finitos. Heap JS observado24,1→19,7MB; coleta de lixo não foi controlada e memóriaGPU não foi medida, portanto isto não prova ausência de vazamentos nem estabilidade por horas.

Perda de contexto WebGL provocada por WEBGL_lose_context: modo alternou para2D com0drawcalls; restauração retornou3D com54drawcalls. Continuidade offline após o carregamento:3.163,2ms a6,64FPS e tick17643→18043, mantendo3D e snapshots finitos. O teste não recarrega a página offline; cache e recarga são cobertos pela revisãoQA. Nenhum pageerror ocorreu nesta rodada.

## Recursos gráficos

Perfis possuem DPR limitado em 1 / 1,25 / 1,75 para low / medium / high. Terreno utiliza 25 tiles, tesselação menor nas bordas, descarte de geometrias nas trocas de tile e frustum culling padrão do Three.js. Árvores usam InstancedMesh: 500 / 1.400 / 2.600 instâncias. Marcações da pista e nuvens também são instanciadas; nuvens são ocultadas em low. Recursos são procedurais sem texturas externas. Renderização e física possuem relógios separados; catch-up é limitado a 24 passos por frame.

Bug encontrado por inspeção independente: WorldView sobrescrevia `position:absolute` do world-host com `position:relative`; como os filhos eram absolutos, o host ficava com altura zero e o renderer com altura interna mínima de 1 pixel. Reportado ao coordenador para correção antes da medição gráfica. Capturas anteriores à correção não demonstram mundo 3D funcional.

O coordenador corrigiu a preservação da posição do host antes do build medido; a captura final e dimensões de canvas confirmam a correção. A consultaCIM de hardware do sistema não respondeu e foi interrompida; nenhuma especificação física foi inferida.

O cenário recria tiles em blocos a cada 2.600 m, podendo gerar picos; não há streaming em worker. O projeto não usa texturas, portanto não necessita pipeline de compressão de texturas nesta versão. Memória JS não equivale a memória GPU.

## Reprodução

Com um único preview ativo em 4173 e outras execuções de navegador encerradas: `node scripts/performance.mjs`. O script mede seis combinações de resolução e perfil, execução contínua de 90 s, perda/recuperação do contexto WebGL e continuidade offline. Salva medidas por perfil em `artifacts/performance.json` e uma captura em `artifacts/performance-1280x720-low.png`. `AEROSIM_URL` permite apontar para outro servidor local.

O inventário de licenças está em LICENSES.md. Publicação e teste nativo do pacote Windows são responsabilidade do especialista desktop, com evidências em DESKTOP.md. Nenhum binário foi fabricado por esta revisão.
