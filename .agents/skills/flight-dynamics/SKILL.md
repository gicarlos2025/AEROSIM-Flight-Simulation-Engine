---
name: flight-dynamics
description: "Dinâmica de voo 6-DOF do AeroSim; use ao implementar, revisar ou testar physics."
---
# Dinâmica de voo 6-DOF
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Integre posição, velocidade, quaternion e velocidades angulares com passo fixo 1/120 s. Modele forças e momentos no referencial correto, gravidade, densidade, sustentação, arrasto induzido, perda progressiva de sustentação, propulsão, flaps e contato com solo. Use coeficientes fictícios documentados, nunca alegue fidelidade certificada. Normalize quaternion e limite entradas; não fixe altitude artificialmente.
3. Implemente alterações pequenas no escopo atribuído (physics); negocie alterações de contrato com o coordenador.
4. Teste equilíbrio, queda sem sustentação, aumento de arrasto, perda de sustentação, resposta aos comandos, determinismo e ausência de NaN.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
