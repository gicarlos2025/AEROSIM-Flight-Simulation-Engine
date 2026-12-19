---
name: avionics-instruments
description: "Instrumentação aeronáutica do AeroSim; use ao implementar, revisar ou testar avionics, instruments."
---
# Instrumentação aeronáutica
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Implemente PFD com horizonte móvel, fitas IAS e altitude, VSI, HSI, MFD, indicadores de motores e anunciador. Diferencie IAS/TAS/GS, altitude MSL/AGL, rumo/curso. SVG para escalas e Canvas para mapa/radar. Mostre validade e dados obsoletos. Não invente dados no instrumento.
3. Implemente alterações pequenas no escopo atribuído (avionics, instruments); negocie alterações de contrato com o coordenador.
4. Teste sinais de pitch/roll, passagem 359–0, conversões, limites, dados inválidos e coerência com cenário.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
