# Céu e água costeira

SkyWater adiciona exatamente duas meshes ao cenário: cúpula esférica de raio 26 km e plano costeiro a 0,3 m. A borda leste da água é COAST_EAST_M=-140 m; ela nunca cobre a pista x=0 nem a cidade a leste. O plano acompanha somente a coordenada norte/sul da câmera em blocos de 1 km; a costa permanece fixa. A cúpula segue a câmera, sem alterar a posição física.

O shader do céu interpola as cores publicadas por EnvironmentSample, posiciona sol e halo a noroeste, cria nuvens analíticas de uma a três oitavas conforme o perfil e acrescenta estrelas e lua suave quando night aumenta. O shader de água combina Fresnel aproximado, normais de ondas senoidais, reflexo solar analítico fragmentado e reflexos estilizados de iluminação costeira. Não há pós-processamento, shadow map nem passe adicional de reflexão.

Tempo de ondas/nuvens vem exclusivamente de simTimeS. Pausa congela esses efeitos; replay e restore usam o mesmo tempo. Os hashes dos shaders são determinísticos, não usam Math.random ou relógio de parede. A água é somente visual: contato e ausência de hidrodinâmica continuam a ser definidos pelo motor existente. Os reflexos urbanos são composição procedural e não uma cópia exata da geometria da cidade.

Recursos e shaders originais, licença do projeto. Nenhuma fotografia do usuário é copiada, redistribuída ou tratada como instrução. Sem downloads, texturas externas ou nova dependência. dispose remove meshes, geometrias e materiais; a integração deve chamá-lo ao descartar o mundo.

Verificação executada: `npm.cmd run typecheck`, saída 0. Compilação GLSL e inspeção visual das etapas pôr do sol/crepúsculo/noite dependem da revisão de navegador na integração; este documento não afirma que já foram executadas.
