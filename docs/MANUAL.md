# Manual do usuário

## Cenário costeiro ao anoitecer

O voo começa com sol baixo dourado sobre a água e cidade junto à costa. Durante 240 segundos de tempo simulado, o céu passa pelo crepúsculo e escurece; janelas, avenidas e luzes da pista acendem progressivamente. Estrelas e lua aparecem à noite. A noite permanece após a transição. Pausar congela a evolução; reiniciar volta ao pôr do sol, enquanto carregar/reproduzir segue o horário da sessão.

Em **Ajustes → Iluminação do cenário**, selecione **Pôr do sol → noite (4 min)**, **Pôr do sol**, **Crepúsculo** ou **Noite iluminada**. As fases fixas servem para apreciar o cenário e não alteram posição, clima ou física. A escolha persiste no dispositivo. O horário 18:00–20:00 é uma representação visual acelerada, sem localização/calendário astronômico. A cidade é fictícia; edifícios e água não têm colisão/hidrodinâmica detalhadas.

## Primeiro voo

AeroSim inicia em voo, aproximadamente 900 m MSL, com potência 62%. O painel superior mostra a aeronave seguindo a física. O painel inferior mostra PFD, navegação, motores e controles. A divisão começa em 65/35 e pode ser ajustada na barra entre as áreas. O selo LOCAL/OFFLINE indica recursos locais; o rodapé identifica 3D ou fallback 2D e FPS medidos.

Cabre suavemente com S, pique com W. A/D inclinam a aeronave; uma curva sustentada precisa de inclinação e correção de profundor. Q/E comandam o leme. Shift aumenta e Ctrl reduz potência. Comandos fortes podem provocar estol ou perda de altitude. T acrescenta trim positivo; Shift+T reduz. Teclas não pilotam enquanto você edita campos. O botão Pausar ou P congela o relógio físico; trocar de janela também pausa. Retome explicitamente ao voltar.

## Instrumentos

PFD: céu/solo e linha de horizonte acompanham pitch e roll; IAS à esquerda em nós, altitude MSL à direita em pés, velocidade vertical em pés/min e HSI/heading em graus. GS difere de TAS e IAS pelo vento/densidade. Motores mostram potência, RPM e combustível em kg de cada tanque. Os dados vêm do mesmo snapshot físico; dados inválidos/obsoletos recebem aviso.

Mapa: norte para cima, coordenadas locais em km, pista e posição da aeronave. M ou MAP/WX alterna a visualização meteorológica sintética. O radar é uma ilustração determinística educacional; não representa precipitação real e não influencia o modelo de vento constante.

## Decolar e pousar

Clique Na pista. Baixe o trem, selecione flaps 15° e aplique potência total. Mantenha asas niveladas; ao atingir aproximadamente 95–105 nós, cabre suavemente. Após subida positiva, recolha gradualmente trem e flaps. Os valores são orientações para este modelo fictício.

Para pousar, alinhe com o corredor norte/sul (eixo leste=0), reduza potência, baixe trem e flaps e faça descida suave. Ao tocar, reduza potência e freie com B ou mantendo BRAKE pressionado. A modelagem de solo é simplificada; impacto vertical acima de 4,5 m/s, bank excessivo ou trem recolhido pode gerar HARD LANDING e cortar motores. Reinicie após impacto grave.

## Câmeras e controles

C alterna traseira, orbital, lateral e superior. Na orbital, arraste o mouse sobre o mundo. O painel oferece potência, flaps, trem e eixos virtuais; pitch/roll/yaw virtuais retornam ao centro ao soltar. O trim permanece. Joystick usa eixos 0/1/2 para roll/pitch/yaw; potência fica no teclado/painel. Em Ajustes, ajuste zona morta/sensibilidade e calibre com o manche centralizado. Dispositivos não padronizados podem exigir adaptação futura; não há remapeamento individual de eixos. Remapeamento de teclas está disponível nos campos de Ajustes.

## Piloto automático

Selecione HDG, ALT ou HDG+ALT e ajuste rumo em graus/altitude em pés. Os controladores limitados atuam em comandos de voo; não movem a aeronave diretamente. Não há autothrottle: mantenha potência adequada. Entrada manual nos eixos desliga o AP. Modos fora de envelope, aproximação automática e captura sofisticada não são suportados.

## Sessões e replay

Salvar/Carregar preservam estado e comando no dispositivo; carregar volta em pausa. Configurações também persistem localmente. Limpar dados do navegador remove as gravações. Gravar registra até 60 s de comandos em memória; clique novamente para parar. Replay restaura o estado inicial e reproduz os comandos físicos a 120 Hz, pausando ao terminar. O replay é temporário e se perde ao fechar o aplicativo.

## Gráficos e offline

Baixo reduz resolução interna, geometria/vegetação e oculta nuvens; médio e alto aumentam detalhe. Use baixo se houver quedas de FPS. 30 FPS a 720p é meta dependente do hardware. WebGL2 indisponível ou contexto perdido ativa fallback 2D explicitamente identificado. O modelo físico continua igual.

Em Ajustes → Visualização, selecione **2D alternativo (leve)** caso o 3D esteja lento. Essa escolha é salva neste dispositivo. **3D automático** volta a tentar WebGL2. O modo alternativo mantém a mesma física e instrumentação e informa claramente que a visualização é 2D.

O desktop funciona sem conexão após instalação e usa WebView2 do Windows. A web em produção armazena seus arquivos por service worker após a primeira visita em localhost/HTTPS; desenvolvimento Vite não instala cache offline. Não há meteorologia, mapas, fontes nem modelos baixados em execução.
