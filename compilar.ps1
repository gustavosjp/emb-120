# Compiles PackageSources with the MSFS 2024 SDK. Result: out\Packages\emb120-brasilia. Only touches programs whose command line names this folder.
# Usage: powershell -ExecutionPolicy Bypass -File .\compilar.ps1 [-Sdk 'C:\MSFS 2024 SDK'] [-TimeoutMin 9]
param([string]$Sdk = 'C:\MSFS 2024 SDK', [int]$TimeoutMin = 9)
$proj = $PSScriptRoot; $out = "$proj\out"; $pkg = "$out\Packages\emb120-brasilia"; $layout = "$pkg\layout.json"; $me = [regex]::Escape($proj)
$tool = "$Sdk\Tools\bin\fspackagetool.exe"
if (-not (Test-Path $tool)) { throw "MSFS 2024 SDK not found ($tool): pass -Sdk <folder>" }
if (Get-Process FlightSimulator2024 -ErrorAction SilentlyContinue) { throw 'close the simulator first: the package tool cannot run next to it' }
python "$proj\tools\liveries\build.py" "$proj\PackageSources\emb120-brasilia\SimObjects\Airplanes\EMB120ER" --sheets; if ($LASTEXITCODE) { throw 'the paints of the liveries failed (Python with numpy and Pillow is needed: pip install -r requirements.txt)' }   # not kept in git
Remove-Item $out, "$proj\_PackageInt" -Recurse -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory -Force $out | Out-Null
# the tool may not end by itself: stop it some seconds after layout.json is there
$w = Start-Job -ArgumentList $layout, $TimeoutMin, $me -ScriptBlock { param($l, $m, $me) $e = (Get-Date).AddMinutes($m); while (-not (Test-Path $l) -and (Get-Date) -lt $e) { Start-Sleep 2 }; Start-Sleep 20
    Get-CimInstance Win32_Process | Where-Object { $_.Name -in 'gamelaunchhelper.exe', 'fspackagetool.exe' -and $_.CommandLine -match $me } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue } }
$bErr = "$env:LOCALAPPDATA\Packages\Microsoft.Limitless_8wekyb3d8bbwe\LocalCache\BuilderLogError.txt"; $before = if (Test-Path $bErr) { (Get-Content $bErr -Raw).Length } else { 0 }
& $tool "$proj\emb120.xml" -outputdir $out -nopause 2>&1 | ForEach-Object { "$_" }
$e = (Get-Date).AddMinutes($TimeoutMin); while ((Get-Date) -lt $e -and (Get-CimInstance Win32_Process -Filter "Name='FlightSimulator2024.exe'" | Where-Object { $_.CommandLine -match $me })) { Start-Sleep 3 }
$all = if (Test-Path $bErr) { Get-Content $bErr -Raw } else { '' }; if ($all.Length -ge $before) { $all = $all.Substring($before) }
[IO.File]::WriteAllText("$out\build-log.txt", $all)
Stop-Job $w; Remove-Job $w -Force
if (-not (Test-Path $layout)) { Write-Output 'FAILED: no layout.json, see out\build-log.txt'; exit 1 }
$bad = Get-ChildItem "$pkg\SimObjects" -Recurse -Filter *.gltf | Where-Object { -not (Select-String -Path $_.FullName -Pattern 'ASOBO_asset_optimized' -Quiet) }
if ($bad) { Write-Output "FAILED: not compiled, would be invisible in the sim: $($bad.Name -join ', ')"; exit 1 }
node "$proj\tools\keep-quality.mjs" "$proj\PackageSources\emb120-brasilia\SimObjects\Airplanes\EMB120ER\texture" $pkg   # textures that the tool compiled without QUALITYHIGH
if ($LASTEXITCODE -eq 3) { Write-Output 'NOTE: a texture came out in low quality; compile again' } elseif ($LASTEXITCODE) { exit 1 }
"OK: $pkg"
exit 0
