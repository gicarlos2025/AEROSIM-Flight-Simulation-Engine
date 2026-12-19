---
name: dotnet-desktop
description: "Aplicação desktop e persistência do AeroSim; use ao implementar, revisar ou testar desktop, persistence, bridge."
---
# Aplicação desktop e persistência
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Use .NET 10 e Photino após verificar compatibilidade e dependências nativas. Hospede assets locais; bridge JSON versionada com lista permitida de comandos, sem execução arbitrária. SQLite para configurações e sessões, gravação atômica e migrações. Mantenha versão web independente; Node apenas no build.
3. Implemente alterações pequenas no escopo atribuído (desktop, persistence, bridge); negocie alterações de contrato com o coordenador.
4. Teste build, mensagens inválidas, persistência, offline, caminhos com espaços e publicação Windows x64.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
