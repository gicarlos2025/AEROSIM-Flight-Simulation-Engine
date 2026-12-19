---
name: simulation-validation
description: "Validação independente do AeroSim; use ao implementar, revisar ou testar tests."
---
# Validação independente
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Derive testes dos critérios de aceite; automatize testes unitários, integração e navegador quando disponível. Use seeds e replay para reproduzir defeitos. Registre comando, resultado e evidência; não declare sucesso sem execução. Revise divergências entre instrumentos e física.
3. Implemente alterações pequenas no escopo atribuído (tests); negocie alterações de contrato com o coordenador.
4. Execute matriz de voo, entradas inválidas, pausa, reset, replay, UI e regressão; registre bloqueios.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
