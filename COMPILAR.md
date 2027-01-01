# Como compilar e instalar o EMB-120

Guia curto para quem for compilar o avião, pessoa ou assistente de código. Siga na ordem. Se um passo falhar, pare e mostre a mensagem exata ao dono do projeto.

**Compile quando for pedido. Instale só com o pedido do dono do projeto.**

## Antes de começar

- Abra a pasta `C:\Projetos\emb-120`. Todos os comandos abaixo são de PowerShell e partem dela.
- Precisa estar instalado: o SDK do MSFS 2024 em `C:\MSFS 2024 SDK`, Node.js 23.6 ou mais novo e Python 3 com `pip install -r requirements.txt`.
- Deixe pelo menos 15 GB livres no disco.
- Feche o MSFS 2024. O SDK não compila com ele aberto.

## 1. Só se você mudou algo em `instruments\src` ou `instruments\html`

Sem este passo, a mudança não entra no avião.

```powershell
cd instruments
npm run build
cd ..
node tools\stage-instruments.mjs PackageSources\emb120-brasilia
```

Se a pasta `instruments\node_modules` não existir, rode `npm ci` dentro de `instruments` antes.

## 2. Testar

```powershell
node tools\test-behaviors.mjs
```

Leva alguns segundos. Se aparecer `FAIL`, não compile: corrija antes.

## 3. Compilar

```powershell
powershell -ExecutionPolicy Bypass -File .\compilar.ps1 -TimeoutMin 40
```

Na versão 0.9.11 levou 11 minutos. Use `-TimeoutMin 40`, porque o prazo normal, de 9 minutos, é curto. O SDK abre o simulador em modo de compilação: é normal, não feche.

Veja as últimas linhas:

| Mensagem | O que significa |
|---|---|
| `OK:` sem nenhuma `NOTE` antes | Deu certo. O pacote está em `out\Packages\emb120-brasilia` |
| `NOTE: a texture came out in low quality; compile again` | Uma textura saiu em baixa qualidade. Compile de novo antes de instalar, mesmo que apareça `OK:` depois. Se continuar após 3 vezes, pare e avise quais texturas são |
| `FAILED` ou outro erro | Não deu certo. Não instale. Leia `out\build-log.txt` |

Em `out\build-log.txt`, as mensagens `Asset group EMB120ER is outdated` e `have the same output file` apareceram também na compilação que deu certo.

## 4. Guardar a versão instalada

```powershell
$instalado = "$env:LOCALAPPDATA\Packages\Microsoft.Limitless_8wekyb3d8bbwe\LocalCache\Packages\Community\emb120-brasilia"
$versao = (Get-Content "$instalado\manifest.json" -Raw | ConvertFrom-Json).package_version
$copia = "C:\Projetos\_backup\emb120-brasilia-instalado-$versao"
if (Test-Path $copia) { "Já existe: $copia" } else { robocopy $instalado $copia /E /NFL /NDL /NP }
```

O caminho é o do MSFS 2024 da Microsoft Store. Se a cópia já existir, não apague nem escreva por cima.

## 5. Instalar

Só com o pedido do dono do projeto e com o simulador fechado:

```powershell
powershell -ExecutionPolicy Bypass -File .\instalar.ps1
```

No fim aparece `installed`, com o número de arquivos e o tamanho. Na 0.9.11 foram 578 arquivos e 2.968 MB.

## Voltar à versão anterior

Com o simulador fechado, troque `0.9.10` pela versão desejada:

```powershell
$copia = "C:\Projetos\_backup\emb120-brasilia-instalado-0.9.10"
$instalado = "$env:LOCALAPPDATA\Packages\Microsoft.Limitless_8wekyb3d8bbwe\LocalCache\Packages\Community\emb120-brasilia"
if (Test-Path "$copia\layout.json") { robocopy $copia $instalado /MIR /NFL /NDL /NP } else { "Cópia não encontrada: $copia" }
```

O `robocopy` mostra um resumo no fim. Código de saída menor que 8 quer dizer que deu certo.

## O que não fazer

- Não rode `gerar.ps1` sem necessidade: ele refaz os modelos, que já estão prontos em `PackageSources`.
- Não instale sem o pedido do dono do projeto.
- Não edite nada em `out\`: a pasta é apagada a cada compilação.
- Não envie nada ao GitHub sem pedido.
- Não apague as cópias em `C:\Projetos\_backup` nem a pasta `_texcache`, que guarda as texturas boas.
