# Bakes the cockpit: textures (_cockpit\textures) and final interior models (_cockpit\out). Needed after a change of make-cockpit.mjs,
# cockpit-layout.mjs, overhead.mjs, fmc.mjs or palette.mjs; gerar.ps1 then packs the result. Needs Blender 5.2 and Python (numpy, Pillow).
# Usage: powershell -ExecutionPolicy Bypass -File tools\cockpit\bake.ps1
$ErrorActionPreference = 'Stop'
$proj = (Resolve-Path "$PSScriptRoot\..\..").Path; $blender = 'C:\Program Files\Blender Foundation\Blender 5.2\blender.exe'
function Invoke-Step([string]$name) {
    Write-Output "== $name"; $ErrorActionPreference = 'Continue'
    $o = & $blender -b --python-exit-code 3 -P "$PSScriptRoot\$name" 2>&1 | ForEach-Object { "$_" }
    if ($LASTEXITCODE) { $o | Select-Object -Last 25; throw "$name failed" }
    $o | Select-String '^(EXPORT|LOD1|LINING|BIG tris|BAKED)' | ForEach-Object { $_.Line }
}
New-Item -ItemType Directory -Force "$proj\_cockpit\blend", "$proj\_cockpit\textures", "$proj\_cockpit\out" | Out-Null
node "$PSScriptRoot\pal.mjs"; if ($LASTEXITCODE) { throw 'pal.mjs failed' }
Invoke-Step 's3_bake.py'
python "$PSScriptRoot\textures.py"; if ($LASTEXITCODE) { throw 'textures.py failed' }
Copy-Item "$proj\_preview\palette.png" "$proj\_cockpit\textures\EMB120_PALETTE.png" -Force
Invoke-Step 's6_export.py'
python "$PSScriptRoot\package.py"; if ($LASTEXITCODE) { throw 'package.py failed' }
