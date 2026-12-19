# Relatórios de verificação — AeroSim

A versão 0.2.0 acrescenta o cenário costeiro pôr do sol/noite: 32 testes unitários, 10 cenários de navegador, smoke 3D das três fases e publicação Windows executados. Evidências, comandos e limites atuais em [SCENERY-QA.md](SCENERY-QA.md). O relatório abaixo preserva os resultados históricos da versão 0.1.0.

## Histórico 0.1.0

Ambiente: Windows 10 x64, Node 26.15.0, npm 11.21.3, .NET SDK 10.0.405/runtime 10.0.16 e Microsoft Edge local. Diretório inicial sem aplicação e sem Git. Nenhum commit, push ou deploy foi realizado.

## Comandos executados

| Comando | Resultado observado |
|---|---|
| `npm.cmd install --cache .tools/npm-cache --fetch-retries=0 --no-fund --no-audit` | Saída 0; 49 pacotes instalados localmente; package-lock.json gerado. |
| `npm.cmd test` | Saída 0, 26 testes aprovados em quatro arquivos; regressão antes da build final em 1,74 s, repetida por QA. Inclui rejeição de controles virtuais inválidos. |
| `npm.cmd run typecheck` | Saída 0. |
| `npm.cmd run build` | Saída 0; assets locais e sw.js em dist. |
| `npm.cmd run test:browser` | Saída 0, 8/8 cenários aprovados em 49,9 s na build com cache offline corrigido: sete funcionais em fallback explícito e um com preferência 2D real sem mock WebGL. |
| `dotnet run --project desktop/AeroSim.Desktop.Tests -c Release` | Saída 0; 12 verificações bridge via harness console. |
| `dotnet test desktop/AeroSim.Desktop.Tests -c Release --no-restore` | Saída 0, sem descoberta: é um harness console, não uma suite de unit tests .NET. |
| `dotnet publish desktop/AeroSim.Desktop/AeroSim.Desktop.csproj -c Release -r win-x64 --self-contained true --no-restore -o artifacts/windows-x64` | Saída 0; Windows x64 self-contained gerado. Warning NU1900: metadados de vulnerabilidade NuGet indisponíveis por rede; não houve auditoria de dependências aprovada. |
| `AeroSim.exe --server-smoke`, por Start-Process oculto e cwd com espaços | Saída 0; server-smoke.txt confirma assets e HTML locais. Repetido após publicar correções. |
| `node scripts/performance.mjs --physics-only` | Saída 0; 120.000 passos e snapshots em 4.152,50 ms, 0,03460 ms/passo. |

Física: equilíbrio com tolerâncias explícitas, comandos, gravidade, estol, arrasto, vento, quaternion normalizado, decolagem, contato/freios, AP, validação e ausência de NaN. Integração: relógio, pausa, snapshots imutáveis, reset, persistência e replay exato. QA independente acrescentou dez minutos simulados, continuação após restore, heading 359→0 e neutralização ao perder foco/desconectar gamepad. São ensaios do modelo fictício, sem comparação com aeronave real.

## Navegador e gráficos

Consulte os resultados finais independentes em [QA-REPORT.md](QA-REPORT.md) e [PERFORMANCE.md](PERFORMANCE.md). Capturas em artifacts/screenshots. A captura 3D corrigida foi inspecionada: aeronave, terreno, rio, aeroporto e nuvens visíveis, e controles inferiores completos em 1280×720.

As primeiras capturas não demonstravam 3D funcional: o host tinha altura zero. O defeito foi corrigido e os testes receberam asserts de dimensões. Com renderização real, os cenários headless 3D médio/baixo excederam limites de tempo; não foram aprovados. QA separou cenários funcionais em fallback 2D explícito das capturas e medições 3D. Não há aprovação antecipada da meta 30 FPS.

O benchmark 3D completo terminou com saída 0: seis perfis, 90 s contínuos, perda/recuperação de contexto e continuidade offline, sem pageerrors. Renderer identificado como SwiftShader por software. A 720p, baixo/médio/alto mediram 7,46/4,01/2,04 FPS; a 1080p, 3,40/2,59/1,86 FPS. A meta 30 FPS não foi atingida neste ambiente. As medições são do build anterior ao seletor manual 2D; consulte PERFORMANCE.md. Física nessa rodada: 0,01262 ms/passo incluindo snapshot.

Na build final, o teste de recarga offline passou com tick avançando, PFD numérico e nenhum erro de página/requisição. Corrigido Vary: Origin apenas no cache dos arquivos públicos exatos da build, da mesma origem; não há cache genérico de APIs ou URLs arbitrárias. A preferência de visualização 2D foi exercitada sem mock de contexto, persistida e recarregada.

## Falhas corrigidas e repetições

- npm.ps1 bloqueado: usar npm.cmd sem alterar política do sistema.
- Typecheck inicial anterior a dependências/UI: repetido com saída 0.
- Teste de estol exigia alerta após recuperação parcial: passou a verificar ocorrência durante a trajetória e perda de altitude/descida.
- Botões do painel recortados em 720p: espaçamentos compactados e rolagem de reserva; nova captura conferida.
- WorldView sobrescrevia posicionamento absoluto, deixando canvas com 1px de altura: preservado posicionamento CSS.
- Replay podia integrar comandos vivos após seu último comando no mesmo frame: callback agora respeita pausa acionada durante o frame.
- Valores virtuais inválidos são descartados antes da física; atalhos funcionam após focar botões.
- Cache instalado não atendia módulos após recarga offline por Vary: Origin do preview. Match ignora Vary apenas em URLs públicas exatas da build; teste de regressão offline passou.
- Publicação desktop concorreu com rebuild e falhou por assets removidos: repetida com dist estável, saída 0.
- Previews concorrentes/reutilização de servidor encerrado causaram conexão recusada: essas tentativas não contam como aprovação funcional.

## Limitações

A janela Photino, áudio audível e joystick físico não foram testados interativamente. O smoke desktop prova servidor e assets, não renderização nativa WebView. Sem hardware representativo não se garante 30 FPS. Não houve instalação limpa em outra máquina nem ensaio de falha de energia na persistência.

Aerodinâmica e contato fictícios; radar ilustrativo, vento constante, AP sem VS/autothrottle, replay temporário até 60 s e joystick sem remapeamento de eixos. Instrumentos são componentes locais SVG/Canvas, não pacote publicado. Sem certificação ou conexão com aeronaves reais.
