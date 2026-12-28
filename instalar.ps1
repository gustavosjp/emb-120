# Copies the built package (out\Packages\emb120-brasilia) into the MSFS 2024 Community folder as its own folder.
# The simulator must be restarted to pick up changes.
# Usage: powershell -ExecutionPolicy Bypass -File .\instalar.ps1 [-Remove] [-Community <path>]
param([switch]$Remove, [string]$Community = '')
$ErrorActionPreference = 'Stop'
$pkg   = 'emb120-brasilia'
$built = "$PSScriptRoot\out\Packages\$pkg"
if (-not $Community) {
    $store = Join-Path $env:LOCALAPPDATA 'Packages\Microsoft.Limitless_8wekyb3d8bbwe\LocalCache\Packages\Community'   # Microsoft Store
    $steam = Join-Path $env:APPDATA 'Microsoft Flight Simulator 2024\Packages\Community'                             # Steam
    $Community = if (Test-Path $store) { $store } elseif (Test-Path $steam) { $steam } else { throw 'Community folder not found: pass -Community' }
}
$target = Join-Path $Community $pkg
if (Get-Process -Name 'FlightSimulator2024' -ErrorAction SilentlyContinue) { 'NOTE: the simulator is running; restart it to load the aircraft.' }
if ($Remove) {
    if (Test-Path $target) { Remove-Item $target -Recurse -Force; "removed $target" } else { 'nothing to remove' }
    return
}
if (-not (Test-Path "$built\layout.json")) { throw 'build first: compilar.ps1' }
robocopy $built $target /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
if ($LASTEXITCODE -ge 8) { throw "robocopy failed ($LASTEXITCODE)" }
$f = Get-ChildItem $target -Recurse -File
"installed {0} files, {1:N1} MB -> {2}" -f $f.Count, (($f | Measure-Object Length -Sum).Sum / 1MB), $target
