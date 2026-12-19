---
name: simulation-architecture
description: "Arquitetura e contratos do AeroSim; use ao implementar, revisar ou testar core, contracts."
---
# Arquitetura e contratos
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Inspecione o repositório e registre ADRs para dependências, unidades, relógio e fronteiras. Defina interfaces puras e estado imutável; mantenha motor independente de DOM e Photino. Congele contratos antes de paralelizar.
3. Implemente alterações pequenas no escopo atribuído (core, contracts); negocie alterações de contrato com o coordenador.
4. Teste serialização, dependências acíclicas, versionamento e compatibilidade do contrato.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
