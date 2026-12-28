# Generates the airplane: the base (models, livery, cockpit, cfgs, sounds, instruments) in build\base, then the finishing steps
# (tools\finish\run.py), which write PackageSources. Compile it afterwards with compilar.ps1. Needs Node, Python (requirements.txt) and Chrome or Edge.
# Usage: powershell -ExecutionPolicy Bypass -File .\gerar.ps1 [-SkipInstruments]
param([switch]$SkipInstruments)
$ErrorActionPreference = 'Stop'
$proj     = $PSScriptRoot
$src      = "$proj\build\base\PackageSources\emb120-brasilia"
$aircraft = "$src\SimObjects\Airplanes\EMB120ER"
$utf8     = New-Object System.Text.UTF8Encoding($false)
python -c "import numpy, PIL"; if ($LASTEXITCODE) { throw 'Python with numpy and Pillow is needed: pip install -r requirements.txt' }
Remove-Item "$proj\build\base" -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force "$aircraft\model", "$aircraft\texture" | Out-Null

if (-not $SkipInstruments) {
    Push-Location "$proj\instruments"
    try {
        if (-not (Test-Path node_modules)) { npm install; if ($LASTEXITCODE) { throw 'npm install failed' } }
        npm run build; if ($LASTEXITCODE) { throw 'instrument build failed' }
    } finally { Pop-Location }
}
if (-not (Test-Path "$proj\tools\preview\node_modules")) { Push-Location "$proj\tools\preview"; try { npm ci; if ($LASTEXITCODE) { throw 'npm ci failed (tools\preview)' } } finally { Pop-Location } }   # meshoptimizer, three
node "$proj\tools\make-model.mjs" $aircraft;  if ($LASTEXITCODE) { throw 'make-model failed' }
New-Item -ItemType Directory -Force "$proj\_preview" | Out-Null
$prevArg = "$proj\_preview"
if (Test-Path "$proj\tools\data\tripo_assembled.glb") {
    if ($prevArg) {
        node "$proj\tools\generate-livery.mjs" $aircraft $prevArg
        if ($LASTEXITCODE) { throw 'generate-livery failed' }
        node "$proj\tools\apply-tripo-model.mjs" "$proj\tools\data\tripo_assembled.glb" $aircraft $prevArg
        if ($LASTEXITCODE) { throw 'apply-tripo-model failed' }
    } else {
        node "$proj\tools\generate-livery.mjs" $aircraft
        if ($LASTEXITCODE) { throw 'generate-livery failed' }
        node "$proj\tools\apply-tripo-model.mjs" "$proj\tools\data\tripo_assembled.glb" $aircraft
        if ($LASTEXITCODE) { throw 'apply-tripo-model failed' }
    }
}
node "$proj\tools\make-cockpit.mjs" $aircraft $prevArg
if ($LASTEXITCODE) { throw 'make-cockpit failed' }
# The interior that ships is the baked one (tools\cockpit\bake.ps1): it replaces the plain models make-cockpit.mjs has just written.
$ck = "$proj\assets\cockpit"
if (-not (Test-Path "$ck\model\EMB120ER_INTERIOR.gltf")) { throw 'no baked cockpit: run tools\cockpit\bake.ps1 first' }
$ckAge = (Get-Item "$ck\model\EMB120ER_INTERIOR.gltf").LastWriteTime
$newer = 'make-cockpit.mjs', 'cockpit-layout.mjs', 'overhead.mjs', 'fmc.mjs', 'lib\hull.mjs', 'lib\solid.mjs', 'lib\palette.mjs' | Where-Object { (Get-Item "$proj\tools\$_").LastWriteTime -gt $ckAge }
if ($newer) { Write-Warning "changed after the last bake, run tools\cockpit\bake.ps1: $($newer -join ', ')" }
Copy-Item "$ck\model\*" "$aircraft\model" -Force
node "$proj\tools\add-collision.mjs" "$aircraft\model\EMB120ER.gltf"; if ($LASTEXITCODE) { throw 'add-collision failed' }   # envelope that stops people and vehicles
# the farther levels carry a frozen copy of the cockpit; all levels are cut from this one model, inside the sim's vertex allowance
node "$proj\tools\add-cockpit-proxy.mjs" "$aircraft\model\EMB120ER.gltf" "$aircraft\model\EMB120ER_INTERIOR_LOD1.gltf"; if ($LASTEXITCODE) { throw 'add-cockpit-proxy failed' }
node "$proj\tools\make-lods.mjs" "$aircraft\model"; if ($LASTEXITCODE) { throw 'make-lods failed' }
node "$proj\tools\one-page.mjs" $aircraft;  if ($LASTEXITCODE) { throw 'one-page failed' }
Copy-Item "$proj\assets\thumbnail\thumbnail*" "$aircraft\texture" -Force   # selection pictures, made by tools\thumbs
node "$proj\tools\make-cfgs.mjs" $aircraft;   if ($LASTEXITCODE) { throw 'make-cfgs failed' }
node "$proj\tools\stage-instruments.mjs" $src;     if ($LASTEXITCODE) { throw 'stage-instruments failed' }

# Texture sources for the SimObject group: PNG + .PNG.xml (fspackagetool compiles them); the old hand-made DDS must not be packaged.
$tex = "$aircraft\texture"
Copy-Item "$proj\_preview\livery.png"  "$tex\EMB120_LIVERY.PNG" -Force
Copy-Item "$proj\_preview\livery_norm_dx.png" "$tex\EMB120_LIVERY_NORM.PNG" -Force   # seams, rivets, boots and window recesses (DirectX green), from generate-livery.mjs
Copy-Item "$proj\_preview\livery_comp.png" "$tex\EMB120_LIVERY_COMP.PNG" -Force   # AO, roughness, metal of the paint
Copy-Item "$proj\_preview\palette.png" "$tex\EMB120_PALETTE.PNG" -Force
Copy-Item "$proj\tools\decals.png" "$tex\EMB120_DECALS.PNG" -Force   # labels, from tools\make-decals.py
Copy-Item "$proj\tools\bay.png" "$tex\EMB120_BAY.PNG" -Force   # electrical compartment and nose markings, from tools\make-bay-sheet.py
Copy-Item "$proj\tools\stow.png" "$tex\EMB120_STOW.PNG" -Force   # paint of the stowage behind the cockpit door, from tools\make-stow-sheet.py
Copy-Item "$proj\tools\door.png" "$tex\EMB120_DOOR.PNG" -Force   # forward door and its control panel, from tools\make-door-sheet.py
Copy-Item "$proj\tools\ext.png" "$tex\EMB120_EXT.PNG" -Force   # oil tank, baggage door, belly and tail markings, from tools\make-ext-sheet.py
Copy-Item "$proj\tools\hyd.png" "$tex\EMB120_HYD.PNG" -Force   # hydraulic compartment, static ports and right side markings, from tools\make-hyd-sheet.py
Remove-Item "$tex\EMB120_COCKPIT.PNG", "$tex\EMB120_COCKPIT.PNG.xml" -Force -ErrorAction SilentlyContinue   # plain atlas, until 0.5.1
Copy-Item "$ck\texture\*.PNG" $tex -Force
Copy-Item "$proj\_preview\propblur.png" "$tex\EMB120_PROPBLUR.PNG" -Force
Copy-Item "$proj\tools\data\engine\relief\engine_l.png" "$tex\EMB120_ENGINE_L.PNG" -Force   # left side of the engine, from tools\prep-engine-bay.py
Copy-Item "$proj\tools\data\engine\relief\engine_r.png" "$tex\EMB120_ENGINE_R.PNG" -Force   # right side
foreach ($k in 'L', 'R') {   # relief (DirectX green) and AO, roughness, metal of the engine, from tools\light-engine-bay.py
    Copy-Item "$proj\tools\data\engine\relief\engine_$($k.ToLower())_norm_dx.png" "$tex\EMB120_ENGINE_${k}_NORM.PNG" -Force
    Copy-Item "$proj\tools\data\engine\relief\engine_$($k.ToLower())_comp.png" "$tex\EMB120_ENGINE_${k}_COMP.PNG" -Force
}
Copy-Item "$proj\_preview\cockpit-legends.png" "$tex\EMB120_COCKPIT_EMIS.PNG" -Force
foreach ($t in @('EMB120_LIVERY', 'EMB120_LIVERY_NORM', 'EMB120_LIVERY_COMP', 'EMB120_DECALS', 'EMB120_BAY', 'EMB120_HYD', 'EMB120_EXT', 'EMB120_DOOR', 'EMB120_STOW', 'EMB120_PALETTE', 'EMB120_PROPBLUR', 'EMB120_ENGINE_L', 'EMB120_ENGINE_R', 'EMB120_ENGINE_L_NORM', 'EMB120_ENGINE_R_NORM', 'EMB120_ENGINE_L_COMP', 'EMB120_ENGINE_R_COMP', 'EMB120_COCKPIT_EMIS') + (Get-ChildItem "$ck\texture" -Filter *.PNG).BaseName) {
    $slot = switch -Wildcard ($t) { '*_NORM' { 'MTL_BITMAP_NORMAL' } '*_COMP' { 'MTL_BITMAP_METAL_ROUGH_AO' } '*_EMIS' { 'MTL_BITMAP_EMISSIVE' } default { 'MTL_BITMAP_DECAL0' } }
    [System.IO.File]::WriteAllText("$tex\$t.PNG.xml", @"
<BitmapConfiguration>
    <BitmapSlot>$slot</BitmapSlot>
    <UserFlags Type="_DEFAULT">QUALITYHIGH</UserFlags>
</BitmapConfiguration>
"@, $utf8)
}
Remove-Item "$tex\*.DDS", "$tex\*.DDS.json" -Force -ErrorAction SilentlyContinue

"base ready, now the finishing steps"
python "$proj\tools\finish\run.py"; if ($LASTEXITCODE) { throw 'finishing failed' }
exit 0
