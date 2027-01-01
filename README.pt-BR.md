# Embraer EMB-120ER Brasilia para o MSFS 2024

[English](README.md) | **Português (BR)**

## ⬇️ [Baixar o avião (0.9.10, 350 MB)](https://github.com/gustavosjp/emb-120/releases/download/v0.9.10/emb120-brasilia-0.9.10.zip)

Já compilado, é só instalar: feche o simulador, apague a pasta `emb120-brasilia` antiga, se houver, e extraia o zip na sua pasta `Community`. [Passo a passo](https://github.com/gustavosjp/emb-120/releases/tag/v0.9.10) · [Histórico](CHANGELOG.pt-BR.md) · [Todas as versões](https://github.com/gustavosjp/emb-120/releases)

Código-fonte do mod do **EMB-120ER Brasilia** para o Microsoft Flight Simulator 2024: avião próprio, feito do zero, com aviônica Collins EFIS-85, motores PW118 e 20 pinturas: Passaredo (`PT-SLE`) e mais 19.

Versão atual do código: **0.9.11** (protótipo). O download acima ainda é o da 0.9.10. Ela passou nas verificações feitas fora do simulador, mas **ainda não foi conferida em voo**.

### Novidades desde a 0.9.0

Lista completa, versão por versão: [histórico de versões](CHANGELOG.pt-BR.md).

- Cobertura do painel, vão dos pés e pedais refeitos como os reais: aba fina de plástico duro sobre uma régua inclinada que sobe no meio, painéis do piloto automático em ângulo e sem o vão aberto ao lado do pedestal. Os pedais ficam apoiados no piso, bem ao fundo, e a manivela os traz para perto do piloto.
- Bancos dos pilotos refeitos como os reais: almofada de tecido com recorte na frente para o manche, laterais de vinil escuro e costuras. Painéis com aparência de metal pintado, e brilho próprio para plásticos, metais e cobertura do painel.
- Pedestal das manetes refeito como o real: manetes, GUST LOCK, manopla do flap com o setor e os batentes, e os botões do painel POWER PLANT. As manetes de condição descem até a trava vermelha, em FEATHER. Para cortar o combustível, aperte a manete ali e puxe em até quatro segundos.
- Pouso mais macio: amortecedores mais longos, e pernas do trem que afundam e se estendem junto com eles.
- Texturas limpas na cabine de passageiros e na cabine dos pilotos, sem manchas nem listras, e desgaste leve e nítido na fuselagem de todas as pinturas e do paintkit.
- Porta da cabine e janelas laterais inteiras: a parte vista por fora se mexe junto com a de dentro.
- Colunas dos manches alinhadas com os volantes e com o meio do assento, com coifa de couro mais estreita, e o vão das alavancas do trem de emergência todo livre.
- Painéis mais próximos dos reais: FUEL TOTALIZER com o combustível usado e o restante (FCTN alterna entre os dois; segure PULL TO SET por três segundos para ajustar e gire para corrigir), escalas de T6, NP e FUEL FLOW, e painel do ar condicionado com W/S DEFOG, GASPER, CAB AT, RAM AIR INLET e CROSS BLEED. A chave APU MASTER vai primeiro para ON, e um segundo toque dá a partida. A luz SERVICE acende com uma das tampas de abastecimento aberta.
- Performance mais precisa: torque do motor em altitude, arrasto com um motor parado, velocidades de estol, e o limite de 250 nós abaixo de 8.000 pés no velocímetro e no aviso de excesso de velocidade. O tablet dá V1, VR, V2, VFS e VREF por peso, altitude e temperatura, e o MFD e o tablet trazem 29 checklists de emergência em vez de 6.
- Caixa LOW SPEED ALARM no tamanho e no lugar da real, logo atrás da borda da cobertura do painel, barra de puxar ao longo do peitoril das janelas laterais, e vidros sem reflexo do lado dos pilotos.
- Piloto automático que segura a altitude e o nivelamento, e trem de emergência em que cada perna desce quando se puxa a dela.
- Mais 11 pinturas, cada uma como opção separada na escolha de aeronaves, com a matrícula dela no painel.
- Um [paintkit](docs/paintkit/README.pt-BR.md) para fazer a sua: modelo em camadas, exemplo branco e um conversor que não precisa do SDK.
- Tablet em inglês, português, francês, alemão, italiano e espanhol, com os sistemas em abas, METAR e pesos do SimBrief em botões, e cliques que não chegam mais aos comandos atrás dele.

### Novidades da 0.9.0, desde a 0.8.40

- FMC mais completo: SIDs, STARs, aproximações, aerovias, esperas, limites de altitude e velocidade, e uma rota que o piloto automático segue.
- Tablet (EFB) na janela do comandante: plano do SimBrief, cartas, mapa, desempenho, carregamento, checklists, serviços de solo e tabelas de consulta. Ele troca a rota com o FMC.
- Climbs digitais que também mostram o tráfego do TCAS, com o painel do TCAS e os avisos de voz.
- Rádios e painéis de áudio que funcionam, e teclas e botões que se mexem.
- Rosa do EHSI redesenhada, com as teclas abaixo dela e o painel de modos do piloto automático em peças sólidas.
- Pedestal traseiro em nova disposição, com as chaves do STALL WARNING.
- Nova alavanca das janelas laterais, puxador, tampa da corda de emergência e pedais em grade, com uma manivela que os ajusta.
- Alerta de windshear calculado pelo vento, limites do piloto automático revistos e botões de arremetida.
- Novas miniaturas na tela de escolha do avião.
- O teste dos avisos sonoros ao ligar a bateria ("Aural unit OK") voltou; ele faltava na 0.8.41 e na 0.8.42.

Algumas funções são estimativas, como as das teclas MODE, A/B e RNG do painel do TCAS.

![Cabine da 0.8.39, renderizada fora do simulador](docs/cabine-0839.jpg)

## Pinturas

Cada uma é uma opção separada na escolha de aeronaves, com a matrícula dela no painel. Para fazer a sua, veja o [paintkit](docs/paintkit/README.pt-BR.md). As imagens são renders do modelo, feitos fora do simulador. As oito últimas (da Pantanal em diante) não estão no download da 0.9.10; elas vêm na próxima versão.

| ![Passaredo, PT-SLE](docs/liveries/PT-SLE.jpg)<br>**Passaredo**<br>`PT-SLE` | ![InterBrasil Star, PP-ISE](docs/liveries/PP-ISE.jpg)<br>**InterBrasil Star**<br>`PP-ISE` | ![Rio-Sul, cores da Varig, PT-SLD](docs/liveries/PT-SLD.jpg)<br>**Rio-Sul, cores da Varig**<br>`PT-SLD` |
|:---:|:---:|:---:|
| ![Rio-Sul, 1990, PT-SRC](docs/liveries/PT-SRC.jpg)<br>**Rio-Sul, 1990**<br>`PT-SRC` | ![Nordeste, cores da Varig, PT-MNG](docs/liveries/PT-MNG.jpg)<br>**Nordeste, cores da Varig**<br>`PT-MNG` | ![Força Aérea Brasileira C-97, branco, FAB2008](docs/liveries/FAB-2008.jpg)<br>**Força Aérea Brasileira C-97, branco**<br>`FAB2008` |
| ![Força Aérea Brasileira C-97, cinza, FAB2020](docs/liveries/FAB-2020.jpg)<br>**Força Aérea Brasileira C-97, cinza**<br>`FAB2020` | ![OceanAir, letras azuis, PT-SLC](docs/liveries/PT-SLC.jpg)<br>**OceanAir, letras azuis**<br>`PT-SLC` | ![OceanAir, letras vermelhas, PT-SRF](docs/liveries/PT-SRF.jpg)<br>**OceanAir, letras vermelhas**<br>`PT-SRF` |
| ![SETE Linhas Aéreas, PR-STE](docs/liveries/PR-STE.jpg)<br>**SETE Linhas Aéreas**<br>`PR-STE` | ![Rico Linhas Aéreas, PT-WJG](docs/liveries/PT-WJG.jpg)<br>**Rico Linhas Aéreas**<br>`PT-WJG` | ![Embraer, demonstração, PP-PSC](docs/liveries/PP-PSC.jpg)<br>**Embraer, demonstração**<br>`PP-PSC` |
| ![Pantanal, PT-MFB](docs/liveries/PT-MFB.jpg)<br>**Pantanal**<br>`PT-MFB` | ![META, PT-FLY](docs/liveries/PT-FLY.jpg)<br>**META**<br>`PT-FLY` | ![TRIP, quadrados, PP-PTA](docs/liveries/PP-PTA.jpg)<br>**TRIP, quadrados**<br>`PP-PTA` |
| ![TRIP, pinceladas, PP-PTA](docs/liveries/PP-PTA-2.jpg)<br>**TRIP, pinceladas**<br>`PP-PTA` | ![InterBrasil Star, listras, PP-ISA](docs/liveries/PP-ISA.jpg)<br>**InterBrasil Star, listras**<br>`PP-ISA` | ![Passaredo, PAZ, PP-PSA](docs/liveries/PP-PSA.jpg)<br>**Passaredo, PAZ**<br>`PP-PSA` |
| ![Air Minas, PR-UHT](docs/liveries/PR-UHT.jpg)<br>**Air Minas**<br>`PR-UHT` | ![Bala de prata, metal polido, PR-STZ](docs/liveries/PR-STZ.jpg)<br>**"Bala de prata", metal polido**<br>`PR-STZ` |  |

## Como usar

São três comandos, rodados na pasta do repositório:

| Comando | O que faz | Quando rodar |
|---|---|---|
| `gerar.ps1` | Refaz o avião inteiro a partir dos scripts e grava em `PackageSources` | Depois de mudar qualquer script |
| `compilar.ps1` | Compila `PackageSources` com o SDK e grava em `out` | Sempre, antes de instalar |
| `instalar.ps1` | Copia o pacote de `out` para a pasta `Community` | Com o simulador fechado |

O repositório já traz o `PackageSources` da versão atual. Para só compilar e instalar, pule o `gerar.ps1`:

```powershell
powershell -ExecutionPolicy Bypass -File .\compilar.ps1
```

```powershell
powershell -ExecutionPolicy Bypass -File .\instalar.ps1
```

Para refazer tudo antes:

```powershell
powershell -ExecutionPolicy Bypass -File .\gerar.ps1
```

### O que precisa estar instalado

| Para | Programas |
|---|---|
| Compilar e instalar | Windows com o MSFS 2024, **SDK do MSFS 2024** (testado com a 1.8.1) em `C:\MSFS 2024 SDK`, **Node.js** 23.6 ou mais novo e **Python 3** (`pip install -r requirements.txt`), que monta as pinturas |
| Gerar | O mesmo, mais **Chrome ou Edge**, usado para desenhar a pintura e as legendas |
| Refazer as texturas da cabine | O mesmo, mais **Blender 5.2** |

Reserve cerca de 6 GB livres em disco. Feche o simulador antes de compilar: o SDK abre o simulador em modo de compilação, e isso é normal. Se o SDK estiver em outra pasta, use `compilar.ps1 -Sdk "D:\MSFS 2024 SDK"`. Para remover o avião, use `instalar.ps1 -Remove`.

## Pastas

| Pasta | O que é |
|---|---|
| `tools/` | Geradores do avião: modelo externo, cabine, pintura, sons e arquivos `.cfg` |
| `tools/finish/` | Acabamento, aplicado sobre a base: texturas, luzes, vidros, janelas, bancos, teto e áreas de clique |
| `instruments/` | Telas e lógica dos instrumentos, em TypeScript |
| `assets/` | Sons de origem, cabine já com as texturas prontas e imagem da miniatura |
| `docs/paintkit/` | [Paintkit](docs/paintkit/README.pt-BR.md): modelo, guia e conversor |
| `PackageSources/` | **Resultado do `gerar.ps1`**, e o que o SDK compila |

As pastas `build`, `out`, `_preview`, `_cockpit` e `_texcache` são criadas pelos comandos e não vão para o git.

## Onde mexer

| Quero mudar | Arquivo |
|---|---|
| Medidas do avião | `tools/dims.mjs` |
| Motor, peso, sistemas, câmeras e luzes | `tools/make-cfgs.mjs` |
| Telas e lógica dos instrumentos | `instruments/src/` |
| FMC: rota, páginas e o que o EFB troca com ele | `instruments/src/fms.ts`, `units/fmc.ts` e `route-bus.ts` (`node tools/test-fmc.mjs` voa uma rota fora do simulador) |
| Modelo externo | `tools/apply-tripo-model.mjs` e `tools/lib/` |
| Cabine | `tools/make-cockpit.mjs`, `tools/cockpit-layout.mjs` e `tools/overhead.mjs` |
| Pintura da Passaredo e o que todas têm em comum | `tools/generate-livery.mjs` |
| Outras pinturas | `tools/liveries/liveries.js`; depois `node tools/liveries/draw.mjs` e `python tools/liveries/build.py` com a pasta do avião |
| Sons | `tools/make-sound.mjs` |
| Acabamento | o passo correspondente em `tools/finish/` |

Mude sempre o script, e não o `PackageSources`: o `gerar.ps1` escreve por cima dele. Depois de gerar, `git diff --stat` mostra o que mudou no avião.

### Acabamento

`tools/finish/run.py` roda os passos na ordem em que estão na lista `STEPS`. Um passo novo entra nessa lista. Para continuar a última geração a partir de um passo, sem refazer a base:

```powershell
python tools\finish\run.py --from win36
```

Alguns valores de luzes e câmeras são ajustados no acabamento. Se uma mudança em `make-cfgs.mjs` não aparecer no resultado, procure por ela em `tools/finish/`.

### Cabine

Se mudar a geometria ou as legendas da cabine, refaça as texturas com o Blender e depois gere de novo. O `gerar.ps1` avisa quando isso é preciso; em uma cópia recém-baixada, o aviso aparece por causa da data dos arquivos e pode ser ignorado.

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\cockpit\bake.ps1
```

### Sons

Todos os sons do motor são sintéticos. `tools/finish/engsnd40.py` monta os contínuos a partir de medidas de frequência e volume (`tools/finish/data/engine-spectra.npz`).

### Cuidados

- Mantenha cada modelo abaixo de **500 mil vértices**. Acima disso, o simulador mostra a versão de longe mesmo de perto.
- Se aparecer o aviso de textura em baixa qualidade, compile de novo: o SDK às vezes erra a qualidade de algumas texturas.
- Se a compilação falhar, veja `out\build-log.txt`. Se a geração falhar no acabamento, veja `build\finish\log.txt`.

## Licença e créditos

Você pode usar, copiar e modificar este projeto **de graça**, sob a licença [CC BY-NC-SA 4.0](LICENSE):

- **Qualquer pessoa pode copiar e fazer uma versão nova**, desde que ela seja gratuita, dê crédito a Gustavo De Conti com o link deste repositório, diga o que mudou e mantenha esta mesma licença.
- **Não pode vender.** Um trabalho que use qualquer parte deste projeto não pode ser vendido nem ter outro uso comercial sem a permissão por escrito de Gustavo De Conti. Para pedir permissão, [abra uma issue](https://github.com/gustavosjp/emb-120/issues).

O projeto é gratuito, com código disponível. A licença cobre só o que é deste projeto: o [MSFS Avionics SDK](https://github.com/microsoft/msfs-avionics-mirror) da Microsoft, incluído no pacote, mantém a licença dele. Os avisos estão em [NOTICE.md](NOTICE.md).

**Agradecimentos** ao canal `@flymanbr`, que está colaborando com o projeto.

A base da fuselagem e os lados do motor partem de modelos gerados no Tripo; o tecido, o carpete e a sujeira partem de imagens geradas por IA.

Embraer, Collins, Pratt & Whitney e Passaredo são marcas dos seus donos. Este é um projeto de fã, sem ligação com essas empresas. Não use para voo real.
