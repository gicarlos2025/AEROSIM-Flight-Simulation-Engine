---
name: navigation-weather
description: "Navegação e atmosfera do AeroSim; use ao implementar, revisar ou testar navigation, weather."
---
# Navegação e atmosfera
Leia `.aerosim-team/docs/BASELINE.md`, `.aerosim-team/contracts/STATE.md` e a tarefa atribuída antes de editar.
## Procedimento
1. Inspecione código e testes existentes; identifique interfaces e dependências.
2. Defina coordenadas locais NED, origem geográfica opcional e projeção documentada. Implemente waypoints, distância, curso, vento e atmosfera padrão simplificada. Radar simulado a partir do mesmo campo meteorológico usado pelo motor; não apresente mapa sintético como carta real.
3. Implemente alterações pequenas no escopo atribuído (navigation, weather); negocie alterações de contrato com o coordenador.
4. Teste vento cruzado, distância/curso, wrap angular, mesma seed e coerência radar/clima.
5. Entregue arquivos alterados, comandos executados, resultados, riscos e pendências. Não faça commit, push ou instalação global sem autorização.
## Aceite
Código executável, testes relevantes, sem mocks apresentados como funcionalidades concluídas. Identifique claramente limitações do simulador educacional.
