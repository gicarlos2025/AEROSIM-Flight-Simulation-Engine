---
name: flight-audio
description: "Áudio e alertas do AeroSim; use ao implementar, revisar ou testar audio, alerts."
---
# Áudio e alertas
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Use Web Audio com desbloqueio por gesto, ganho suave, loops licenciados ou sintetizados. Vincule timbre a RPM e potência; alertas por evento com histerese e prioridades, sem repetição excessiva. Pause e descarte recursos corretamente.
3. Implemente alterações pequenas no escopo atribuído (audio, alerts); negocie alterações de contrato com o coordenador.
4. Teste mute, pausa, ausência de áudio, prioridade, repetição e retomada.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
