# EMB-120ER Brasilia paintkit

**English** | [Português (BR)](README.pt-BR.md)

Everything you need to paint your own livery for the EMB-120ER Brasilia of Microsoft Flight Simulator 2024 and fly it as its own option in the aircraft selection. The simulator's SDK is not needed.

![Areas of the livery sheet](EMB120-guide.png)

| File | What it is |
|---|---|
| `EMB120-template.psd` | The template in layers, 8192 x 8192. Opens in Photoshop, GIMP, Krita and Photopea |
| `EMB120-guide-transparent.png` | The areas, outlines and names alone, for programs that do not open PSD: put it over your drawing |
| `example-white.png` | An all white livery, ready to convert: the quickest way to test the kit |
| `make_livery.py` | Turns your drawing into a package for the simulator |
| `base.png`, `views.npz`, `bc7.py` | Used by `make_livery.py`: joints and dirt, views for the pictures, texture writer |

## 1. Paint

1. Open `EMB120-template.psd` and draw on the layer **YOUR PAINT HERE**. Add as many layers as you want between **White** and **DIRT**.
2. Keep the **GUIDE** layers visible while you work. They show each part, the doors, the windows and which way the nose points.
3. Draw flat colors only. Do not draw panel joints, dirt, black deicing boots or windows: `make_livery.py` puts them over your paint. The **DIRT** layer shows how they will look.
4. Hide the **GUIDE** and **DIRT** layers and export the whole sheet as PNG, 8192 x 8192. Do not crop it.

### Parts that are mirrored, shared or joined

- **Fuselage and tail**: the left and the right side have separate drawings. Neither is mirrored: letters written normally read normally on the airplane. The nose points left on the left side and right on the right side.
- **Top and belly**: the two sides meet along the center line of the roof and of the belly. A stripe that crosses the roof has to end at the same height and position on both sides.
- **Nacelles**: there is one drawing for the left-facing side and one for the right-facing side, and **both engines share them**. Letters read normally, but the two engines always look the same.
- **Wings and horizontal tail**: top and bottom are separate. On the bottom drawing the right wing is on the left. For a registration that reads from the ground with the nose up, write it normally there.
- **Doors, windows and exits**: the paint continues over the doors and opens with them. Windows cut holes in it, so keep letters away from the row of windows. The propeller hides part of the fuselage in front of the wing.
- **Second exit on the right side**: it is only paint on this airplane. Draw its outline if your airline had it.
- **Striped areas** are not used.
- The propellers, the tires, the inside of the gear bays and the cabin are not part of the livery.

## 2. Convert

Install [Python](https://www.python.org/downloads/) 3.10 or newer. Then open a terminal in this folder and run this once:

```powershell
pip install numpy pillow
```

See how the paint looks on the airplane, without making a package:

```powershell
python make_livery.py example-white.png --preview
```

Make the package:

```powershell
python make_livery.py example-white.png --name "White example" --reg PT-ZZZ
```

The pictures and the package go to the folder `out`. The conversion takes about one minute and uses about 2 GB of memory.

| Option | What it does |
|---|---|
| `--name` | Name shown in the aircraft selection |
| `--reg` | Registration, used by ATC, by the tablet and by the plate on the instrument panel. Each livery needs a different one |
| `--callsign`, `--icao` | Airline name and three letter code for ATC |
| `--size` | `8192` (90 MB, the default), `4096` (22 MB) or `2048` (6 MB). Smaller sizes show steps on the edges of stripes and letters |
| `--install` | Also copies the package to the Community folder |
| `--community` | Where the Community folder is, if it is not found |

The registration on the fuselage, on the wings and on the nose gear door is part of your drawing.

## 3. Install

1. Install the EMB-120ER Brasilia first: the livery uses its model, its sounds and its cockpit.
2. Copy the folder `emb120-livery-...` from `out` to the `Community` folder, or use `--install`.
3. Restart the simulator. The livery shows up as its own option of the EMB-120ER Brasilia.

To remove it, delete the folder `emb120-livery-...` from `Community`. The airplane and the other liveries are not touched.

## License

The kit is under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), Copyright (c) 2026 Gustavo De Conti. In practice:

- You may paint, change and share liveries made with it for free.
- Give credit, for example: *Made with the EMB-120ER Brasilia paintkit by Gustavo De Conti*, with a link to this repository, and share under the same license.
- Selling the kit or liveries made with it needs written permission from Gustavo De Conti.

Airline names and logos belong to their owners. The license gives no rights over them.
