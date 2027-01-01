# Embraer EMB-120ER Brasilia for MSFS 2024

**English** | [Português (BR)](README.pt-BR.md)

## ⬇️ [Download the aircraft (0.9.10, 350 MB)](https://github.com/gustavosjp/emb-120/releases/download/v0.9.10/emb120-brasilia-0.9.10.zip)

Already compiled, just install it: close the simulator, delete the old `emb120-brasilia` folder if you have one, and extract the zip into your `Community` folder. [Step by step](https://github.com/gustavosjp/emb-120/releases/tag/v0.9.10) · [Changelog](CHANGELOG.md) · [All versions](https://github.com/gustavosjp/emb-120/releases)

Source code of the **EMB-120ER Brasilia** mod for Microsoft Flight Simulator 2024: an aircraft of our own, built from scratch, with Collins EFIS-85 avionics, PW118 engines and 20 liveries: Passaredo (`PT-SLE`) and 19 others.

Current version of the source: **0.9.11** (prototype). The download above is still 0.9.10. It has passed the checks we run outside the simulator, but it has **not been checked in flight yet**.

### New since 0.9.0

Full list, version by version: [changelog](CHANGELOG.md).

- Glareshield, foot wells and rudder pedals rebuilt after the real ones: a thin hard plastic hood over an inclined strip that steps up in the middle, angled autopilot panels, and no more open gap beside the control stand. The pedals stand on the floor, far under the instruments, and the crank slides them towards the pilot.
- Pilots' seats rebuilt after the real ones: tweed cushion cut out at the front for the control column, dark vinyl sides and seams. Panels that look like painted metal, and a gloss of its own for plastics, metals and glareshield.
- Control stand rebuilt after the real one: levers, GUST LOCK, flap lever with its sector and gates, and the buttons of the POWER PLANT panel. The condition levers go down to the red stop at FEATHER. To cut the fuel, press the lever there and pull it within four seconds.
- Softer landing: longer shock struts, and landing gear legs that sink and extend with them.
- Clean textures in the passenger cabin and in the cockpit, with no stains or stripes, and light, crisp wear on the fuselage of every livery and of the paintkit.
- Cockpit door and side windows in one piece: the part seen from outside moves with the inside one.
- Control columns in line with their wheels and with the middle of the seat, with a narrower leather boot, and the well of the emergency gear levers fully open.
- Panels closer to the real ones: FUEL TOTALIZER with fuel used and fuel remaining (FCTN changes between them; hold PULL TO SET for three seconds to set it, turn it to correct), scales of T6, NP and FUEL FLOW, and an air conditioning panel with W/S DEFOG, GASPER, CAB AT, RAM AIR INLET and CROSS BLEED. The APU MASTER goes to ON first, and a second push starts the APU. The SERVICE light comes on with either fueling hatch open.
- More accurate performance: engine torque at altitude, drag with one engine out, stall speeds, and the 250 kt limit below 8,000 ft on the airspeed indicator and in the overspeed chime. The tablet gives V1, VR, V2, VFS and VREF by weight, altitude and temperature, and the MFD and the tablet carry 29 emergency checklists instead of 6.
- LOW SPEED ALARM box at the size and place of the real one, just behind the edge of the glareshield, pull bar along the sill of the side windows, and windows without a mirror on the pilots' side.
- An autopilot that holds altitude and level flight, and an emergency gear extension where each leg drops when its own handle is pulled.
- 11 more liveries, each one its own option in the aircraft selection, with its registration on the instrument panel.
- A [paintkit](docs/paintkit/README.md) to make your own: template in layers, white example and a converter that does not need the SDK.
- Tablet in English, Portuguese, French, German, Italian and Spanish, with the systems in tabs, METAR and SimBrief weights on buttons, and clicks that no longer reach the controls behind it.

### New in 0.9.0, since 0.8.40

- A fuller FMC: SIDs, STARs, approaches, airways, holdings, altitude and speed limits, and a route the autopilot follows.
- A tablet (EFB) at the captain's side window: SimBrief flight plan, charts, map, performance, loading, checklists, ground services and reference tables. It shares the route with the FMC.
- Digital vertical speed indicators that also show TCAS traffic, with the TCAS panel and its voice alerts.
- Radios and audio panels that work, and keys and knobs that move.
- Redrawn EHSI rose, with the keys below it and the autopilot mode panel as solid parts.
- Aft pedestal in a new layout, with the STALL WARNING switches.
- New lever for the side windows, grab strap, escape rope cover and open-grid rudder pedals, with a crank that adjusts them.
- Windshear warning based on the wind, revised autopilot limits and go-around switches.
- New thumbnails for the aircraft selection screen.
- The power-up test of the aural warnings ("Aural unit OK") is back; it was missing from 0.8.41 and 0.8.42.

Some functions are estimates, such as the MODE, A/B and RNG keys of the TCAS panel.

![Cockpit of version 0.8.39, rendered outside the simulator](docs/cabine-0839.jpg)

## Liveries

Each one is its own option in the aircraft selection, with its registration on the instrument panel. To make your own, see the [paintkit](docs/paintkit/README.md). The pictures are renders of the model, made outside the simulator. The last eight (from Pantanal on) are not in the 0.9.10 download; they come with the next version.

| ![Passaredo, PT-SLE](docs/liveries/PT-SLE.jpg)<br>**Passaredo**<br>`PT-SLE` | ![InterBrasil Star, PP-ISE](docs/liveries/PP-ISE.jpg)<br>**InterBrasil Star**<br>`PP-ISE` | ![Rio-Sul, Varig colors, PT-SLD](docs/liveries/PT-SLD.jpg)<br>**Rio-Sul, Varig colors**<br>`PT-SLD` |
|:---:|:---:|:---:|
| ![Rio-Sul, 1990, PT-SRC](docs/liveries/PT-SRC.jpg)<br>**Rio-Sul, 1990**<br>`PT-SRC` | ![Nordeste, Varig colors, PT-MNG](docs/liveries/PT-MNG.jpg)<br>**Nordeste, Varig colors**<br>`PT-MNG` | ![Brazilian Air Force C-97, white, FAB2008](docs/liveries/FAB-2008.jpg)<br>**Brazilian Air Force C-97, white**<br>`FAB2008` |
| ![Brazilian Air Force C-97, gray, FAB2020](docs/liveries/FAB-2020.jpg)<br>**Brazilian Air Force C-97, gray**<br>`FAB2020` | ![OceanAir, blue letters, PT-SLC](docs/liveries/PT-SLC.jpg)<br>**OceanAir, blue letters**<br>`PT-SLC` | ![OceanAir, red letters, PT-SRF](docs/liveries/PT-SRF.jpg)<br>**OceanAir, red letters**<br>`PT-SRF` |
| ![SETE Linhas Aéreas, PR-STE](docs/liveries/PR-STE.jpg)<br>**SETE Linhas Aéreas**<br>`PR-STE` | ![Rico Linhas Aéreas, PT-WJG](docs/liveries/PT-WJG.jpg)<br>**Rico Linhas Aéreas**<br>`PT-WJG` | ![Embraer, demonstrator, PP-PSC](docs/liveries/PP-PSC.jpg)<br>**Embraer, demonstrator**<br>`PP-PSC` |
| ![Pantanal, PT-MFB](docs/liveries/PT-MFB.jpg)<br>**Pantanal**<br>`PT-MFB` | ![META, PT-FLY](docs/liveries/PT-FLY.jpg)<br>**META**<br>`PT-FLY` | ![TRIP, squares, PP-PTA](docs/liveries/PP-PTA.jpg)<br>**TRIP, squares**<br>`PP-PTA` |
| ![TRIP, brush strokes, PP-PTA](docs/liveries/PP-PTA-2.jpg)<br>**TRIP, brush strokes**<br>`PP-PTA` | ![InterBrasil Star, stripes, PP-ISA](docs/liveries/PP-ISA.jpg)<br>**InterBrasil Star, stripes**<br>`PP-ISA` | ![Passaredo, PAZ, PP-PSA](docs/liveries/PP-PSA.jpg)<br>**Passaredo, PAZ**<br>`PP-PSA` |
| ![Air Minas, PR-UHT](docs/liveries/PR-UHT.jpg)<br>**Air Minas**<br>`PR-UHT` | ![Silver bullet, polished metal, PR-STZ](docs/liveries/PR-STZ.jpg)<br>**"Silver bullet", polished metal**<br>`PR-STZ` |  |

## How to use it

There are three commands, run from the repository folder:

| Command | What it does | When to run it |
|---|---|---|
| `gerar.ps1` (generate) | Rebuilds the whole aircraft from the scripts and writes it to `PackageSources` | After changing any script |
| `compilar.ps1` (compile) | Compiles `PackageSources` with the SDK and writes the package to `out` | Always, before installing |
| `instalar.ps1` (install) | Copies the package from `out` to the `Community` folder | With the simulator closed |

The repository already includes the `PackageSources` of the current version. To compile and install only, skip `gerar.ps1`:

```powershell
powershell -ExecutionPolicy Bypass -File .\compilar.ps1
```

```powershell
powershell -ExecutionPolicy Bypass -File .\instalar.ps1
```

To rebuild everything first:

```powershell
powershell -ExecutionPolicy Bypass -File .\gerar.ps1
```

### Requirements

| To | You need |
|---|---|
| Compile and install | Windows with MSFS 2024, the **MSFS 2024 SDK** (tested with 1.8.1) in `C:\MSFS 2024 SDK`, **Node.js** 23.6 or newer and **Python 3** (`pip install -r requirements.txt`), which puts the liveries together |
| Generate | All of the above, plus **Chrome or Edge**, used to draw the livery and the legends |
| Rebuild the cockpit textures | All of the above, plus **Blender 5.2** |

Keep about 6 GB of free disk space. Close the simulator before compiling: the SDK opens the simulator in build mode, which is normal. If the SDK is in another folder, use `compilar.ps1 -Sdk "D:\MSFS 2024 SDK"`. To remove the aircraft, use `instalar.ps1 -Remove`.

## Folders

| Folder | What it is |
|---|---|
| `tools/` | Aircraft generators: exterior model, cockpit, livery, sounds and `.cfg` files |
| `tools/finish/` | Finishing steps, applied on top of the base: textures, lights, glass, windows, seats, ceiling and click areas |
| `instruments/` | Instrument displays and logic, in TypeScript |
| `assets/` | Source sounds, the cockpit with its finished textures and the thumbnail image |
| `docs/paintkit/` | [Paintkit](docs/paintkit/README.md): template, guide and converter |
| `PackageSources/` | **Output of `gerar.ps1`**, and what the SDK compiles |

The `build`, `out`, `_preview`, `_cockpit` and `_texcache` folders are created by the commands and are not tracked by git.

## Where to make changes

| To change | File |
|---|---|
| Aircraft dimensions | `tools/dims.mjs` |
| Engine, weight, systems, cameras and lights | `tools/make-cfgs.mjs` |
| Instrument displays and logic | `instruments/src/` |
| FMC: route, pages and what the EFB shares with it | `instruments/src/fms.ts`, `units/fmc.ts` and `route-bus.ts` (`node tools/test-fmc.mjs` flies a route outside the simulator) |
| Exterior model | `tools/apply-tripo-model.mjs` and `tools/lib/` |
| Cockpit | `tools/make-cockpit.mjs`, `tools/cockpit-layout.mjs` and `tools/overhead.mjs` |
| Passaredo livery, and what all liveries share | `tools/generate-livery.mjs` |
| Other liveries | `tools/liveries/liveries.js`; then `node tools/liveries/draw.mjs` and `python tools/liveries/build.py` with the aircraft folder |
| Sounds | `tools/make-sound.mjs` |
| Finishing | the matching step in `tools/finish/` |

Always change the script, not `PackageSources`: `gerar.ps1` overwrites it. After generating, `git diff --stat` shows what changed in the aircraft.

### Finishing

`tools/finish/run.py` runs the steps in the order of the `STEPS` list. Add new steps to that list. To resume the last generation from a given step, without rebuilding the base:

```powershell
python tools\finish\run.py --from win36
```

Some light and camera values are adjusted in the finishing steps. If a change in `make-cfgs.mjs` does not show up in the result, look for that value in `tools/finish/`.

### Cockpit

If you change the cockpit geometry or legends, rebuild the textures with Blender and then generate again. `gerar.ps1` warns you when this is needed; in a fresh clone the warning appears because of the file dates and can be ignored.

```powershell
powershell -ExecutionPolicy Bypass -File .\tools\cockpit\bake.ps1
```

### Sounds

All engine sounds are synthetic. `tools/finish/engsnd40.py` builds the continuous ones from frequency and loudness measurements (`tools/finish/data/engine-spectra.npz`).

### Things to watch

- Keep each model under **500,000 vertices**. Above that, the simulator shows the distant version even up close.
- If you get the low-quality texture warning, compile again: the SDK sometimes gets the quality of some textures wrong.
- If compiling fails, check `out\build-log.txt`. If generating fails during the finishing steps, check `build\finish\log.txt`.

## License and credits

You may use, copy and change this project **free of charge**, under the [CC BY-NC-SA 4.0](LICENSE) license:

- **Anyone may copy it and make a new version**, as long as it is free, credits Gustavo De Conti and links to this repository, says what was changed and keeps this same license.
- **It may not be sold.** Work that uses any part of this project may not be sold or used commercially without Gustavo De Conti's written permission. To ask for permission, [open an issue](https://github.com/gustavosjp/emb-120/issues).

The project is free, with its source code available. The license covers only what belongs to this project: Microsoft's [MSFS Avionics SDK](https://github.com/microsoft/msfs-avionics-mirror), included in the package, keeps its own license. The notices are in [NOTICE.md](NOTICE.md).

**Special thanks** to the channel `@flymanbr`, which is collaborating with the project.

The fuselage base and the engine sides start from models generated with Tripo; the fabric, carpet and dirt start from AI-generated images.

Embraer, Collins, Pratt & Whitney and Passaredo are trademarks of their respective owners. This is a fan project, not affiliated with those companies. Not for real-world flight.
