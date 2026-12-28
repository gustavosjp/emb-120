# Paintkit do EMB-120ER Brasilia

[English](README.md) | **Português (BR)**

Tudo o que você precisa para pintar a sua própria versão do EMB-120ER Brasilia do Microsoft Flight Simulator 2024 e voar com ela como uma opção separada na escolha de aeronaves. Não precisa do SDK do simulador.

![Áreas da folha de pintura](EMB120-guide.png)

| Arquivo | O que é |
|---|---|
| `EMB120-template.psd` | O modelo em camadas, 8192 x 8192. Abre no Photoshop, GIMP, Krita e Photopea |
| `EMB120-guide-transparent.png` | Só as áreas, os contornos e os nomes, para programas que não abrem PSD: coloque por cima do desenho |
| `example-white.png` | Uma pintura toda branca, pronta para converter: o jeito mais rápido de testar o kit |
| `make_livery.py` | Transforma o desenho em um pacote para o simulador |
| `base.png`, `views.npz`, `bc7.py` | Usados pelo `make_livery.py`: emendas e sujeira, vistas para as imagens, gravador da textura |

## 1. Pintar

1. Abra o `EMB120-template.psd` e desenhe na camada **SUA PINTURA AQUI**. Crie quantas camadas quiser entre **White** e **DIRT**.
2. Deixe as camadas **GUIDE** visíveis enquanto trabalha. Elas mostram cada parte, as portas, as janelas e para que lado fica o nariz.
3. Use só cores lisas. Não desenhe emendas de chapa, sujeira, borrachas pretas de degelo nem janelas: o `make_livery.py` coloca tudo isso por cima da pintura. A camada **DIRT** mostra como vai ficar.
4. Esconda as camadas **GUIDE** e **DIRT** e exporte a folha inteira em PNG, 8192 x 8192. Não recorte.

### Partes espelhadas, repetidas ou com emenda

- **Fuselagem e cauda**: o lado esquerdo e o direito têm desenhos separados. Nenhum é espelhado: texto escrito normalmente aparece normal no avião. O nariz aponta para a esquerda no lado esquerdo e para a direita no lado direito.
- **Teto e barriga**: os dois lados se encontram na linha do meio do teto e da barriga. Uma faixa que cruza o teto precisa terminar na mesma altura e posição nos dois lados.
- **Naceles**: há um desenho para o lado virado para a esquerda e outro para o lado virado para a direita, e **os dois motores usam os mesmos desenhos**. O texto aparece normal, mas os dois motores ficam sempre iguais.
- **Asas e profundor**: em cima e embaixo são separados. No desenho de baixo, a asa direita fica à esquerda. Para uma matrícula que se lê do chão com o nariz para cima, escreva normalmente ali.
- **Portas, janelas e saídas**: a pintura continua por cima das portas e abre junto com elas. As janelas furam a pintura, então deixe o texto longe da fileira de janelas. A hélice esconde parte da fuselagem à frente da asa.
- **Segunda saída do lado direito**: neste avião ela é só pintura. Desenhe o contorno se a sua empresa tinha.
- **Áreas listradas** não aparecem no avião.
- Hélices, pneus, interior dos poços do trem e cabine não fazem parte da pintura.

## 2. Converter

Instale o [Python](https://www.python.org/downloads/) 3.10 ou mais novo. Depois abra um terminal nesta pasta e rode isto uma vez:

```powershell
pip install numpy pillow
```

Para ver a pintura no avião, sem montar o pacote:

```powershell
python make_livery.py example-white.png --preview
```

Para montar o pacote:

```powershell
python make_livery.py example-white.png --name "Exemplo branco" --reg PT-ZZZ
```

As imagens e o pacote ficam na pasta `out`. A conversão leva cerca de um minuto e usa cerca de 2 GB de memória.

| Opção | O que faz |
|---|---|
| `--name` | Nome que aparece na escolha de aeronaves |
| `--reg` | Matrícula usada pelo ATC, pelo tablet e pela plaqueta do painel. Cada pintura precisa de uma diferente |
| `--callsign`, `--icao` | Nome da empresa e código de três letras para o ATC |
| `--size` | `8192` (90 MB, o padrão), `4096` (22 MB) ou `2048` (6 MB). Os tamanhos menores mostram degraus nas bordas das faixas e das letras |
| `--install` | Também copia o pacote para a pasta Community |
| `--community` | Onde fica a pasta Community, se ela não for encontrada |

A matrícula da fuselagem, das asas e da porta do trem do nariz faz parte do seu desenho.

## 3. Instalar

1. Instale antes o EMB-120ER Brasilia: a pintura usa o modelo, os sons e a cabine dele.
2. Copie a pasta `emb120-livery-...` de `out` para a pasta `Community`, ou use `--install`.
3. Reinicie o simulador. A pintura aparece como uma opção separada do EMB-120ER Brasilia.

Para remover, apague a pasta `emb120-livery-...` da `Community`. O avião e as outras pinturas não são afetados.

## Licença

O kit está sob a [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.pt-br), Copyright (c) 2026 Gustavo De Conti. Na prática:

- Você pode pintar, mudar e distribuir de graça as pinturas feitas com ele.
- Dê o crédito, por exemplo: *Feito com o paintkit do EMB-120ER Brasilia de Gustavo De Conti*, com um link para este repositório, e distribua sob a mesma licença.
- Vender o kit ou pinturas feitas com ele depende de permissão por escrito de Gustavo De Conti.

Nomes e logotipos das empresas aéreas pertencem aos seus donos. A licença não dá direito sobre eles.
