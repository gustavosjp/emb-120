# Histórico de versões

[English](CHANGELOG.md) | **Português (BR)**

## 0.9.11 (alfa), 1º de janeiro de 2027

> **Ainda não foi conferida em voo.** Tudo abaixo passou nas verificações feitas fora do simulador. Conte os problemas em [Issues](https://github.com/gustavosjp/emb-120/issues).

### Tablet: nova página Emergências

- 114 listas do que fazer, em 11 capítulos: ar e cabine, APU, elétrica, motores, hélice e combustível, fumaça, comandos de voo, hidráulico e trem, gelo, painéis e piloto automático, pouso e diversos.
- 95 delas provocam a pane no avião: na hora, ou depois de 1 ou 5 minutos. Quando faz sentido, você escolhe o lado.
- Você escolhe se a lista resolve a pane ou se ela persiste.
- Os passos que o avião consegue medir são marcados sozinhos. Os passos de memória têm uma faixa vermelha.
- Cada lista diz o que faz: pane real, só avisos e ponteiros, ou só a lista.
- Um voo novo apaga todas as panes.
- Limites: não há chamas nem fumaça, e os passos estão em inglês. Os títulos aparecem nos seis idiomas do tablet.

### Tablet: página Agora

- O checklist terminado fica verde, e os itens que o avião marca sozinho também contam.

### Início do voo

- Na pista, o avião começa pronto para voar, com os motores ligados e as chaves na posição.
- No portão, começa todo desligado.

### Agora funcionam (antes eram só desenho)

- **Rodas do compensador do profundor**, no pedestal: giram com o compensador e podem ser movidas com o mouse.
- **Luzes de emergência:** cabine, placas de saída e as lâmpadas de fora, perto da asa, com baterias próprias para cerca de 17 minutos.
- **Relógios dos manches:** contam o tempo, um para cada piloto.
- **ELT:** tampa, chave e luz vermelha. Ele não avisa o ATC do simulador.
- **Compensadores** dos profundores e ailerons agora se mexem por fora.

### Freios

- As luzes do BRAKES TEST agora só acendem com o botão apertado e pressão na linha, cada par no seu sistema hidráulico: externo no verde, interno no azul. Um clique curto mantém o botão apertado por 10 segundos, para dar para testar os dois com o mouse.
- O LOW PRESS agora segue a pressão do acumulador do freio de emergência.
- A luz branca ON mostra que o freio de emergência tem pressão.
- O INOP do antiderrapante também acende quando a barra elétrica dele está sem energia.

### Cockpit

- Folhas principais do cockpit em 8K: letras mais nítidas, riscos finos, bordas gastas e relevo nas legendas.
- Cockpit todo no mesmo cinza claro, incluindo o teto e os disjuntores, com o topo do painel em preto fosco e chaves em níquel.
- Botões DC POWER, pack, limpador, EEC, temperatura e luz dos painéis com a forma dos reais.
- Botão do compensador do leme escuro, painéis do APU e do trem mais esverdeados e placa PEDAL legível.
- Obrigado ao **Hudson Frota**, que começou esse visual novo com as texturas enviadas no GitHub!

### Por fora

- Refeito da asa para trás: cauda, fuselagem mais lisa, pontas das asas, flape externo e a carenagem dele. Um furo na raiz do estabilizador foi fechado.
- Leme em duas partes, com a de trás girando mais que a da frente.
- Os 21 descarregadores de estática, além dos geradores de vórtice, das placas entre flape e aileron e das antenas na deriva.
- Os pilotos agora aparecem sentados nos lugares deles, vistos de fora.

### Pinturas: agora são 20, oito novas

- Pantanal (PT-MFB)
- META (PT-FLY)
- TRIP, quadrados (PP-PTA)
- TRIP, pinceladas (PP-PTA)
- InterBrasil Star, listras (PP-ISA)
- Passaredo, PAZ (PP-PSA)
- Air Minas (PR-UHT)
- "Bala de prata", metal polido (PR-STZ)

O paintkit foi atualizado para a cauda nova. Se você fez a sua pintura, confira como ela fica na forma nova.

## 0.9.10 (alfa), 30 de dezembro de 2026

> **Ainda não foi conferida em voo.** Tudo o que está abaixo passou nas verificações feitas fora do simulador. Preste atenção extra à decolagem, à subida com um motor parado, ao estol, ao arredondamento no pouso e ao trem de emergência, e conte os problemas em [Issues](https://github.com/gustavosjp/emb-120/issues).

### Voo e performance

- Mais torque do motor em altitude, acima de 12.000 pés, com o arrasto ajustado para acompanhar, também no voo com um motor parado.
- Novas velocidades de estol. Cada posição do flap agora tem a própria sustentação, além do próprio arrasto, então a atitude na rotação e na final pode mudar um pouco.
- Limite de velocidade de 250 nós abaixo de 8.000 pés, no velocímetro e no aviso sonoro. Acima disso, 272 nós ou Mach 0,52, como antes.
- Limite de carga com flap recolhido passou para +2,8 G.

### Instrumentos e painéis

- FUEL TOTALIZER que funciona: FCTN alterna entre combustível usado (FU) e restante (Fr). Segure PULL TO SET por três segundos para ajustar; em Fr, gire o botão para corrigir de 10 em 10 libras.
- Novas escalas: T6 até 1.200 °C, NP de 30 a 130 % e FUEL FLOW até 1.200 lb/h por motor.
- Painel do ar condicionado refeito: W/S DEFOG, GASPER, posição CAB AT na temperatura da cabine, RAM AIR INLET e CROSS BLEED. Com RAM AIR INLET aberto, o ar condicionado para. W/S DEFOG e GASPER se movem, mas ainda não têm efeito.
- APU MASTER com três posições: o primeiro clique vai para ON, e o segundo vai para START e volta sozinho.
- Luzes SERVICE e DOORS acendem com uma das tampas de abastecimento aberta.
- Legendas dos sistemas hidráulicos verde e azul corrigidas.
- Chaves do PACK menores, e a área de clique delas não cobre mais as chaves de BLEED.

### Tablet e MFD

- O tablet calcula V1, VR, V2, VFS e VREF por peso, altitude e temperatura. Você ainda pode digitar as suas.
- 29 checklists de emergência no MFD e no tablet, em vez de 6.

### Cabine dos pilotos

- Pedais apoiados no piso, bem ao fundo, debaixo dos instrumentos. A manivela os traz para perto do piloto.
- Colunas dos manches alinhadas com os volantes e com o meio do assento, com coifa de couro mais estreita.
- Vão das alavancas do trem de emergência todo livre, e caixa LOW SPEED ALARM maior.

## Da 0.9.2 à 0.9.9, 29 de dezembro de 2026

Estas versões não tiveram download próprio. Para quem vem da 0.9.1, tudo isto também é novidade.

- **0.9.9:** cobertura do painel, vão dos pés e pedais refeitos; painéis do piloto automático em ângulo; barra de puxar ao longo do peitoril das janelas laterais; caixa LOW SPEED ALARM no tamanho e no lugar certos; trem de emergência que funciona em qualquer posição da alavanca do trem.
- **0.9.8:** bancos dos pilotos, pedestal das manetes e superfícies dos painéis refeitos; trava em FEATHER nas manetes de condição (para cortar o combustível, aperte a manete ali e puxe em até quatro segundos); pouso mais macio, com amortecedores mais longos e pernas que se movem com eles. Não houve 0.9.7.
- **0.9.6:** as portas dianteiras do trem ficam abertas depois da extensão de emergência, até haver pressão para fechá-las.
- **0.9.5:** texturas limpas nas duas cabines e na fuselagem de todas as pinturas; porta da cabine e janelas laterais inteiras; para-brisa sem reflexo do lado dos pilotos; no trem de emergência, cada perna desce quando se puxa a dela.
- **0.9.4:** ALT segura a altitude do momento, e não a pré-selecionada.
- **0.9.3:** o piloto automático mantém a atitude de arfagem quando nenhum modo vertical está ligado.
- **0.9.2:** os disjuntores do trem de pouso, direção da roda do nariz, ignição, embandeiramento elétrico, bateria reserva, ADF 1, DME 1 e luzes da cabine, entre outros, agora cortam o que dizem.

## Versões anteriores

Veja as [releases](https://github.com/gustavosjp/emb-120/releases).
