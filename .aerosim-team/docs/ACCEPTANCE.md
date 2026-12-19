# Critérios de aceite
- Iniciar em voo e controlar inclinação, direção e potência; mundo desloca continuamente com física, não animação isolada.
- Painel inferior fixo e legível; instrumentos correspondem ao mesmo tick físico; sem dados aleatórios independentes.
- Verificar voo nivelado aproximado, subida, descida, curva, perda de sustentação, vento e contato com pista conforme fase. Tolerâncias explícitas por modelo; repetir seed e comandos para replay determinístico no mesmo ambiente.
- Testar pausa/reset, entradas inválidas, perda de foco, joystick desconectado, dados obsoletos, passagem 359→0, conversões e ausência de NaN/Infinity.
- Testar resolução 1280×720 e 1920×1080, perfis gráficos e execução offline após build. Sem WebGL2: fallback 2D identificado, sem alegar 3D funcional.
- Executar npm test, typecheck, build e testes de navegador quando configurados; dotnet test e publish quando SDK/runtime disponíveis. Registrar comandos reais, códigos de saída, evidências, testes omitidos e justificativas.
- Entregar código, README, manual, CHANGELOG, inventário de licenças, relatório e binários efetivamente compilados. Não declarar Windows validado se apenas compilado em outro SO.
