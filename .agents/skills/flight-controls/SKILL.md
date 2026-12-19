---
name: flight-controls
description: "Comandos e piloto automático do AeroSim; use ao implementar, revisar ou testar controls, autopilot."
---
# Comandos e piloto automático
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Normalize entradas [-1,1] e potência [0,1]; deadzone, calibração e remapeamento. Neutralize comandos ao perder foco ou desconectar gamepad. Implemente modos HDG/ALT/VS em fase posterior com controle PID limitado, anti-windup e desligamento manual. Não altere estado físico diretamente.
3. Implemente alterações pequenas no escopo atribuído (controls, autopilot); negocie alterações de contrato com o coordenador.
4. Teste saturação, perda de foco, desconexão, prioridade manual, transições de modo e estabilidade.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
