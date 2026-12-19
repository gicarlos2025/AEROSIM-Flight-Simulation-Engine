# AeroSim — Flight Simulation Engine

Simulador educacional de voo: bimotor turboélice procedural, mundo 3D, quatro câmeras e glass cockpit alimentados por uma única física 6-DOF a 120 Hz. Não é um modelo certificado nem ferramenta de navegação real.

O cenário costeiro inicia ao pôr do sol e passa gradualmente à noite sobre uma cidade iluminada em **quatro minutos de tempo simulado**. Sol/reflexos, nuvens, estrelas, janelas e avenidas acompanham o mesmo relógio do voo. Em **Ajustes → Iluminação do cenário**, escolha o ciclo automático ou fixe pôr do sol, crepúsculo e noite. O cenário também aparece no modo 2D leve. Veja [cenário e limitações](docs/SCENERY.md).

## Executar a versão web

Requer Node.js 26+ somente para desenvolvimento/build. No PowerShell deste ambiente, use `npm.cmd` pois a política do sistema bloqueia `npm.ps1`.

```powershell
npm.cmd ci
npm.cmd run dev
```

Abra a URL local exibida pelo Vite. Para produção:

```powershell
npm.cmd run build
npm.cmd run preview
```

O resultado está em `dist/` e pode ser servido por qualquer servidor estático. A aplicação usa recursos locais, sem CDN, serviços pagos ou APIs externas. Na primeira visita à build por localhost/HTTPS, um service worker armazena os arquivos para reabrir offline no mesmo endereço. Aguarde a primeira instalação do cache. Não abra `index.html` por `file://`: módulos ES requerem servidor HTTP. O desktop inclui seu próprio servidor local e não exige Node.

## Executar no Windows

Consulte [desktop](docs/DESKTOP.md). Quando publicado neste ambiente, o executável fica em `artifacts/windows-x64/AeroSim.exe`; mantenha toda a pasta da distribuição. Requer WebView2 instalado. Para recompilar com SDK .NET 10:

```powershell
npm.cmd run build
npm.cmd run desktop:publish
```

## Pilotagem

Inicia em voo trimado a aproximadamente 900 m. W/S: baixar/levantar nariz; A/D: ailerons; Q/E: leme; Shift/Ctrl: potência; F: flaps; G: trem; B: freios; T/Shift+T: trim; C: câmera; P: pausa; M: mapa/radar; H: painel; R: reiniciar. Clique **Na pista** para iniciar no solo. Controles virtuais, ajustes de sensibilidade, remapeamento e calibração de joystick estão no painel. Perda de foco pausa o voo e neutraliza os eixos.

Leia o [manual](docs/MANUAL.md), as [equações e limitações](docs/PHYSICS.md), a [arquitetura](docs/IMPLEMENTATION.md), os [instrumentos](docs/INSTRUMENTS.md), o [mundo](docs/WORLD.md), as [licenças](docs/LICENSES.md) e o [relatório de testes](docs/TEST-REPORT.md).

## Verificar

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:browser
```

Os testes de navegador usam o Microsoft Edge instalado; não baixam outro navegador. Evidências visuais ficam em `artifacts/screenshots`. Resultados de QA e desempenho são documentados separadamente. Sem WebGL2, a aplicação informa **Modo alternativo 2D**; a física e os instrumentos continuam funcionando.
