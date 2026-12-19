---
name: world-rendering
description: "Ambiente tridimensional e câmeras do AeroSim; use ao implementar, revisar ou testar world, cameras."
---
# Ambiente tridimensional e câmeras
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Implemente Three.js com terreno procedural seedado, LOD, neblina, pista e aeronave GLB ou fallback procedural. Converta NED para coordenadas do renderizador uma única vez. Interpole snapshots; câmera chase suavizada sem alterar física. Recicle geometria e libere recursos.
3. Implemente alterações pequenas no escopo atribuído (world, cameras); negocie alterações de contrato com o coordenador.
4. Teste orientação, movimento, clipping, resize, câmera orbital e recuperação de contexto WebGL.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
