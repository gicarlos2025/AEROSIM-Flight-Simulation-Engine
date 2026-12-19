---
name: performance-release
description: "Desempenho e distribuição do AeroSim; use ao implementar, revisar ou testar build, release."
---
# Desempenho e distribuição
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Meça frame time, memória, draw calls e tempo de física; perfis baixo/médio/alto, DPR limitado e degradação explícita. Detecte WebGL2 e ofereça fallback 2D diagnóstico se indisponível. Verifique SDKs e runtime; publique artefatos e checksums apenas quando gerados.
3. Implemente alterações pequenas no escopo atribuído (build, release); negocie alterações de contrato com o coordenador.
4. Teste sessão prolongada, resize, consumo, build limpo, offline e pacote Windows em ambiente apropriado.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
