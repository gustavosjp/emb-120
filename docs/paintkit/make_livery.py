"""Turns a painted sheet into a livery package for the EMB-120ER Brasilia of Microsoft Flight Simulator 2024.

  python make_livery.py my-paint.png --name "My Airline" --reg PT-ABC              makes the package in out/
  python make_livery.py my-paint.png --preview                                     only pictures of the airplane with the paint

More: --callsign "MY AIRLINE"  --icao MYA  --size 4096  --install  --community <folder>  --out <folder>
Needs Python 3.10 or newer with numpy and Pillow (pip install numpy pillow). No SDK. Licence: CC BY-NC-SA 4.0, see README.md."""
import argparse, json, os, re, shutil, sys, time, unicodedata
import numpy as np
from PIL import Image, ImageDraw, ImageFont
Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
LIN = np.arange(256) / 255.0; LIN = np.where(LIN <= .04045, LIN / 12.92, ((LIN + .055) / 1.055) ** 2.4).astype(np.float32)
GAM = np.arange(4096) / 4095.0; GAM = np.round(np.where(GAM <= .0031308, GAM * 12.92, 1.055 * GAM ** (1 / 2.4) - .055) * 255).astype(np.uint8)
REF = LIN[[215, 217, 219]]   # clean white of the base
SOFT = np.array([1 - .115 * np.clip((v - 150) / 70, 0, 1) for v in range(256)], np.float32) ** 2.2   # pure white would burn out in the sun
KEEP = [(3058, 2415, 3092, 2465)]   # never repainted (units of 4096): the yellow of the wing fences
BOLD = next((f for f in ('C:/Windows/Fonts/arialbd.ttf', '/Library/Fonts/Arial Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf') if os.path.exists(f)), 'DejaVuSans-Bold.ttf')


def compose(paint, base, whole=True):
    """The airplane wearing a paint: joints, dirt, rubber and window holes of base.png over the flat drawing. uint8 RGB(A) and RGBA of the same size -> RGBA."""
    H, W = base.shape[:2]; out = np.empty((H, W, 4), np.uint8); k = W / 4096
    for y in range(0, H, 256):
        p, b = paint[y:y + 256, :, :3], base[y:y + 256]; bl = LIN[b[..., :3]]; r = np.minimum(bl / REF, 1.02); lum = r @ np.float32([.3, .5, .2])
        c = LIN[p] * (SOFT[p.min(2)][..., None] * r)
        own = np.clip((.16 - lum) / .06, 0, 1); sat = b[..., :3].max(2).astype(np.int16) - b[..., :3].min(2); own = np.maximum(own, np.clip((sat - 70) / 30., 0, 1)).astype(np.float32)[..., None]   # rubber, glass, lamps
        c += (bl - c) * own; o = out[y:y + 256]; o[..., :3] = GAM[(np.clip(c, 0, 1) * 4095 + .5).astype(np.int16)]; o[..., 3] = b[..., 3]
    for x0, y0, x1, y1 in KEEP if whole else (): s = np.s_[int(y0 * k):int(y1 * k), int(x0 * k):int(x1 * k)]; out[s] = base[s]
    return out


def load(path, n, mode):
    im = Image.open(path)
    if im.width != im.height: sys.exit(f'{path} is {im.width} x {im.height}: the sheet is square, export it whole (8192 x 8192)')
    if mode == 'RGB' and im.mode in ('RGBA', 'LA', 'P'): im = im.convert('RGBA'); w = Image.new('RGBA', im.size, (243, 245, 247, 255)); w.alpha_composite(im); im = w   # nothing painted: white
    im = im.convert(mode); return np.asarray(im if im.width == n else im.resize((n, n), Image.BOX if im.width > n else Image.LANCZOS))
def load_base(n=8192): return load(HERE + '/base.png', n, 'RGBA')


def plate(reg):
    """The registration on the instrument panel: its colour and its light."""
    W, H, k = 512, 192, 4; w, h = W * k, H * k; out = []
    s = Image.new('L', (4000, 900), 0); ImageDraw.Draw(s).text((60, 60), reg or ' ', 255, ImageFont.truetype(BOLD, 500)); s = s.crop(s.getbbox() or (0, 0, 9, 9)); th = int(.535 * h); tw = max(1, min(int(s.width * th / s.height), int(.80 * w))); s = s.resize((tw, th), Image.LANCZOS)
    for bg, fg in (((33, 33, 34), (214, 215, 209)), ((0, 0, 0), (225, 226, 214))):
        im = Image.new('RGB', (w, h), bg)
        if not out: ImageDraw.Draw(im).rounded_rectangle((.026 * w, .07 * h, .974 * w, .93 * h), .033 * w, outline=(142, 144, 145), width=int(.0088 * w))
        im.paste(fg, ((w - tw) // 2, (h - th) // 2), s); out.append(im.resize((512, 256), Image.LANCZOS))   # the panel shows it 2.7 to 1
    return out


def views(sheet):
    """Pictures of the airplane with a composed sheet, from the views kept in views.npz."""
    Z = np.load(HERE + '/views.npz'); t = Image.fromarray(sheet).resize((4096, 4096), Image.BOX) if sheet.shape[1] > 4096 else Image.fromarray(sheet); t = np.asarray(t); n = t.shape[0]; out = {}
    for v in ('left', 'right', 'front'):
        W, H = Z[v + '_size']; px, uv, sh, col = (Z[f'{v}_{k}'] for k in ('px', 'uv', 'shade', 'col')); c = col.astype(np.float32) / 255; L = np.where(uv[:, 0] < 65535)[0]; q = uv[L].astype(np.int64) * n // 65535
        s = t[np.minimum(q[:, 1], n - 1), np.minimum(q[:, 0], n - 1)]; a = s[:, 3:] / 255.; c[L] = np.clip((LIN[s[:, :3]] * a + .012 * (1 - a)) * (sh[L].astype(np.float32) / 127)[:, None], 0, 1) ** (1 / 2.2)
        im = np.zeros((H * W, 4), np.uint8); im[px, :3] = (c * 255).astype(np.uint8); im[px, 3] = 255; out[v] = Image.fromarray(im.reshape(H, W, 4))
    return out
def sky(W, H): y = np.linspace(0, 1, H)[:, None, None]; return Image.fromarray(np.broadcast_to((np.float32([150, 172, 200]) * (1 - y) + np.float32([205, 212, 216]) * y), (H, W, 3)).astype(np.uint8)).convert('RGBA')
def fit(im, W, H, m, back=False):
    im = im.crop(im.getbbox()); r = min((W - 2 * m) / im.width, (H - 2 * m) / im.height); im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS); o = sky(W, H) if back else Image.new('RGBA', (W, H)); o.alpha_composite(im, ((W - im.width) // 2, (H - im.height) // 2)); return o


def community():
    for p in (os.path.expandvars(r'%LOCALAPPDATA%\Packages\Microsoft.Limitless_8wekyb3d8bbwe\LocalCache\Packages\Community'), os.path.expandvars(r'%APPDATA%\Microsoft Flight Simulator 2024\Packages\Community')):
        if os.path.isdir(p): return p
    sys.exit('Community folder not found: pass it with --community')


def main():
    A = argparse.ArgumentParser(description='Makes a livery package for the EMB-120ER Brasilia (MSFS 2024) from a painted sheet.'); A.add_argument('paint', help='the painted sheet, PNG, 8192 x 8192'); A.add_argument('--name', help='name shown in the aircraft selection'); A.add_argument('--reg', help='registration, for ATC and for the plate on the panel')
    A.add_argument('--callsign', default='', help='airline name used by ATC'); A.add_argument('--icao', default='', help='three letter code of the airline'); A.add_argument('--size', type=int, choices=(8192, 4096, 2048), default=8192, help='8192: 90 MB, 4096: 22 MB, 2048: 6 MB')
    A.add_argument('--out', default='out'); A.add_argument('--preview', action='store_true', help='only the pictures'); A.add_argument('--install', action='store_true', help='also copy the package to the Community folder'); A.add_argument('--community', help='where the Community folder is'); a = A.parse_args()
    if not a.preview and not (a.name and a.reg): A.error('--name and --reg are needed (or --preview)')
    n = 4096 if a.preview else a.size; t0 = time.time(); print('putting the paint on the airplane...', flush=True); sheet = compose(load(a.paint, n, 'RGB'), load_base(n)); V = views(sheet); os.makedirs(a.out, exist_ok=True)
    if a.preview:
        for v, im in V.items(): b = sky(*im.size); b.alpha_composite(im); p = f'{a.out}/{os.path.splitext(os.path.basename(a.paint))[0]}-{v}.jpg'; b.convert('RGB').save(p, quality=92); print(p)
        return
    from bc7 import ktx2
    reg = re.sub(r'["\r\n]', '', a.reg).strip().upper(); ID = re.sub(r'[^A-Z0-9-]', '-', reg); pk = 'emb120-livery-' + ID.lower(); R = f'{a.out}/{pk}'; name = unicodedata.normalize('NFD', re.sub(r'["\r\n]', '', a.name)).encode('ascii', 'ignore').decode()
    if os.path.isdir(R): shutil.rmtree(R)
    S = f'{R}/SimObjects/Airplanes/EMB120ER_{ID}'; T = f'{S}/texture.{ID}'; os.makedirs(T)
    print('compressing (one or two minutes at 8192)...', flush=True); ktx2(f'{T}/EMB120_LIVERY.PNG.KTX2', sheet, True)
    for k, im in zip(('ALBD', 'EMIS'), plate(reg)): ktx2(f'{T}/EMB120_PLATE_{k}.PNG.KTX2', np.asarray(im.convert('RGBA')))
    fit(V['front'], 720, 344, 14, True).convert('RGB').save(T + '/thumbnail.png'); fit(V['front'], 830, 260, 4).save(T + '/thumbnail_button.png'); fit(V['right'], 930, 340, 20).save(T + '/thumbnail_side.png')
    def text(p, s): open(p, 'w', encoding='ascii', errors='ignore', newline='\r\n').write(s)
    q = lambda s: re.sub(r'["\r\n]', '', s)
    text(T + '/texture.cfg', '[fltsim]\nfallback.1=..\\..\\EMB120ER\\texture\n')
    text(S + '/aircraft.cfg', f'''[VERSION]
major = 1
minor = 0

[VARIATION]
base_container = "..\\EMB120ER"

[FLTSIM.0]
title = "Embraer EMB-120ER Brasilia {reg}"
model = ""
panel = ""
sound = "\\..\\..\\EMB120ER\\sound"
texture = "{ID}"
kb_checklists = ""
kb_reference = ""
description = "EMB-120ER Brasilia, {name}"
wip_indicator = -1
ui_manufacturer = "Embraer"
ui_type = "EMB-120ER Brasilia"
ui_variation = "{name} ({reg})"
ui_typerole = "Twin Engine Prop"
ui_createdby = "Gustavo De Conti"
ui_thumbnailfile = ""
ui_certified_ceiling = 32000
ui_max_range = 940
ui_autonomy = 4
ui_fuel_burn_rate = 1150
atc_id = "{reg}"
atc_id_enable = 0
atc_airline = "{q(a.callsign)}"
icao_airline = "{q(a.icao)}"
atc_flight_number = ""
atc_heavy = 0
atc_parking_types = "RAMP"
isAirTraffic = 0
isUserSelectable = 1
''')
    files = sorted(os.path.relpath(os.path.join(r, f), R).replace('\\', '/') for r, _, F in os.walk(R) for f in F); size = lambda f: os.path.getsize(f'{R}/{f}')
    json.dump({'content': [{'path': f, 'size': size(f), 'date': int((os.path.getmtime(f'{R}/{f}') + 11644473600) * 1e7)} for f in files]}, open(R + '/layout.json', 'w', newline='\n'), indent=2)
    json.dump({'dependencies': [], 'content_type': 'LIVERY', 'title': f'EMB-120ER Brasilia {name} {reg}', 'manufacturer': 'Embraer', 'creator': '', 'package_version': '1.0.0', 'minimum_game_version': '1.0.0', 'total_package_size': str(sum(map(size, files))).zfill(20), 'release_notes': {'neutral': {'LastUpdate': '', 'OlderHistory': ''}}}, open(R + '/manifest.json', 'w', newline='\n'), indent=2)
    print(f'{R}: {sum(map(size, files)) / 1e6:.0f} MB, {time.time() - t0:.0f} s')
    if a.install:
        C = os.path.join(a.community or community(), pk)
        if os.path.isdir(C): shutil.rmtree(C)
        shutil.copytree(R, C); print('installed in', C, '- restart the simulator')


if __name__ == '__main__': main()
