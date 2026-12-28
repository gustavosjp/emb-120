"""The layered template of the paintkit: python tools/liveries/kit-psd.py  -> docs/paintkit/EMB120-template.psd and EMB120-guide.png. After kit-parts.py."""
import io, os, struct, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from compose import ROOT, LIN, load_base
K = ROOT + '/docs/paintkit'; N = 8192; Z = np.load(ROOT + '/build/liveries/parts.npz'); idm = Z['id']; names = [str(x) for x in Z['names']]
COL = {'fuselage': (70, 130, 220), 'fin': (60, 180, 110), 'rudder': (150, 210, 70), 'strake': (230, 120, 60), 'forward door': (240, 200, 40), 'baggage door': (240, 160, 40), 'nose gear doors': (170, 90, 200), 'wing': (70, 170, 200), 'aileron': (230, 90, 120), 'flap': (120, 110, 220), 'tail': (60, 180, 110), 'elevator': (150, 210, 70), 'nacelle': (220, 100, 90), 'cowl': (240, 160, 60), 'nacelle flap': (120, 110, 220), 'gear doors': (170, 90, 200)}
big = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)
# areas: a tint for each part, grey stripes where nothing is painted
lut = np.array([(120, 120, 120)] + [COL[n] for n in names[1:]], np.uint8); y, x = np.mgrid[0:4096, 0:4096]; al = np.where(idm > 0, 70, np.where((x + y) // 12 % 4 == 0, 90, 40)).astype(np.uint8); areas = np.dstack([big(lut[idm]), big(al)]); del x, y
# outlines: where one part ends, plus the cabin windows
base = load_base(N); e = np.zeros((4096, 4096), bool); d = idm[:, 1:] != idm[:, :-1]; e[:, 1:] |= d; d = idm[1:] != idm[:-1]; e[1:] |= d; edge = np.asarray(Image.fromarray(e.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3)).resize((N, N), Image.BICUBIC))
hole = Image.fromarray(np.where(base[..., 3] < 128, 255, 0).astype(np.uint8)); hole = np.asarray(hole.filter(ImageFilter.MaxFilter(9))) - np.asarray(hole); a = np.maximum(edge, hole)
im = Image.fromarray(np.dstack([np.full((N, N), 230, np.uint8), np.full((N, N), 20, np.uint8), np.full((N, N), 60, np.uint8), a]), 'RGBA'); dr = ImageDraw.Draw(im); M = 192
L = lambda z, y: ((80 + (8.65 - z) * M) * 2, (36 + (4.32 - y) * M) * 2); R = lambda z, y: ((80 + (z + 11.85) * M) * 2, (1216 + (4.32 - y) * M) * 2)
def box(f, z, y, w, h, r): (x0, y0), k = f(z, y), M * 2; dr.rounded_rectangle((x0 - w * k / 2, y0 - h * k / 2, x0 + w * k / 2, y0 + h * k / 2), r * k, outline=(230, 20, 60, 255), width=5)
for f in (L, R): box(f, .24, .39, .54, .82, .10)
box(R, -1.77, .13, .50, 1.25, .09); lines = np.asarray(im)
# names
im = Image.new('RGBA', (N, N)); dr = ImageDraw.Draw(im); F = lambda s: ImageFont.truetype('C:/Windows/Fonts/bahnschrift.ttf', s)
def label(x, y, t, s=62, sub=None):
    for k, (q, z) in enumerate(((t, s), (sub, int(s * .72)))):
        if q: dr.text((x, y + k * s * 1.05), q, (20, 24, 32, 255), F(z), 'mm', stroke_width=7, stroke_fill=(255, 255, 255, 235))
def arrow(x, y, d, t):
    dr.line((x, y, x + d * 260, y), (230, 20, 60, 255), 12); dr.polygon([(x + d * 330, y), (x + d * 250, y - 42), (x + d * 250, y + 42)], (230, 20, 60, 255)); label(x + d * 130, y - 70, t, 46)
for f, t, s, D in ((L, 'LEFT SIDE', 'LADO ESQUERDO', -1), (R, 'RIGHT SIDE', 'LADO DIREITO', 1)):
    label(*f(1.2, 1.02), t, 96, s); label(*f(-8.6, 2.1), 'FIN', 70, 'DERIVA'); q = f(-10.33, 2.6); label(*q, 'RUDDER', 46, 'LEME'); label(*f(-7.6, -.42), 'STRAKE', 44, 'QUILHA'); label(*f(6.4, -1.3), 'NOSE GEAR DOOR', 40, 'PORTA DO TREM DO NARIZ')
    label(*f(.24, -.17), 'EMERGENCY EXIT', 40, 'SAIDA DE EMERGENCIA'); label(*f(-.9, -.72), 'covered by the wing root', 40, 'coberto pela raiz da asa'); label(*f(-4.4, 1.36), 'the paint wraps over the top at this line', 40, 'a pintura vira por cima nesta linha'); p = f(7.0, 1.6); arrow(p[0], p[1], D, 'NOSE / NARIZ')
label(*L(3.66, .1), 'DOOR', 46, 'PORTA'); label(*L(-4.66, .1), 'BAGGAGE', 46, 'BAGAGEIRO'); label(*R(-1.77, 1.0), 'SECOND EXIT (paint only)', 40, 'SEGUNDA SAIDA (so pintura)')
kw = 2980 / 19.9; W = lambda x, z, u: ((70 + ((9.95 - x) if u else (x + 9.95)) * kw) * 2, ((2410 if u else 3010) + (1.64 - z) * kw) * 2)
for u, t, s in ((1, 'WINGS, TOP', 'ASAS, EM CIMA'), (0, 'WINGS, BOTTOM', 'ASAS, EMBAIXO')):
    label(*W(0, .25, u), t, 58, s)
    for k in (1, -1):
        label(*W(7.0 * k, -.35, u), 'LEFT WING' if k > 0 else 'RIGHT WING', 56, 'ASA ESQUERDA' if k > 0 else 'ASA DIREITA'); label(*W(8.4 * k, -.98, u), 'AILERON', 36); label(*W(5.2 * k, -.98, u), 'FLAP', 36); label(*W(2.0 * k, -.98, u), 'FLAP', 36)
    p = W(0, 1.35, u); dr.line((p[0], p[1] + 60, p[0], p[1] - 10), (230, 20, 60, 255), 12); dr.polygon([(p[0], p[1] - 60), (p[0] - 42, p[1] + 10), (p[0] + 42, p[1] + 10)], (230, 20, 60, 255)); label(p[0], p[1] + 105, 'NOSE / NARIZ', 40)
for y0, t, s in ((2560, 'TAIL, TOP', 'PROFUNDOR, EM CIMA'), (2980, 'TAIL, BOTTOM', 'PROFUNDOR, EMBAIXO')): label(3570 * 2, y0 * 2 - 130, t, 50, s); label(3570 * 2, y0 * 2 + 190, 'elevator / superficie movel', 34)
for x0, D, t, s in ((820, -1, 'NACELLE, LEFT-FACING SIDE', 'NACELE, LADO VIRADO PARA A ESQUERDA'), (3180, 1, 'NACELLE, RIGHT-FACING SIDE', 'NACELE, LADO VIRADO PARA A DIREITA')):
    label(x0 * 2, 3725 * 2, t, 62, s); label(x0 * 2, 3870 * 2, 'ONE DRAWING FOR BOTH ENGINES', 48, 'UM DESENHO PARA OS DOIS MOTORES'); arrow((x0 + D * 480) * 2, 3860 * 2, D, 'NOSE / NARIZ')
label(1960 * 2, 3990 * 2, 'nacelle flap / flap da nacele', 36); label(3570 * 2, 3330 * 2, 'EMB-120ER BRASILIA', 90, 'paintkit  -  8192 x 8192  -  CC BY-NC-SA 4.0'); label(3570 * 2, 3440 * 2, 'hide the GUIDE and DIRT layers before exporting', 44, 'esconda as camadas GUIDE e DIRT antes de exportar'); label(3570 * 2, 3520 * 2, 'striped areas are not used / areas listradas nao aparecem', 34); text = np.asarray(im)
# joints, dirt, rubber: as a black sheet, the way make_livery.py darkens the paint
r = np.minimum((LIN[base[..., :3]] / LIN[[215, 217, 219]]) @ np.float32([.3, .5, .2]), 1); dirt = np.zeros((N, N, 4), np.uint8); dirt[..., 3] = np.round((1 - r ** (1 / 2.2)) * 255); dirt[..., 3][base[..., 3] < 128] = 235; del r, base
white = np.empty((N, N, 4), np.uint8); white[:] = (243, 245, 247, 255)
def over(a, b): f = b[..., 3:].astype(np.uint16); a[..., :3] = ((a[..., :3] * (255 - f) + b[..., :3] * f + 127) // 255).astype(np.uint8)
def rle(ch):   # Photoshop's row compression is the PackBits of TIFF: let the TIFF writer do it, one strip for each row
    f = io.BytesIO(); Image.fromarray(ch).save(f, 'TIFF', compression='packbits', tiffinfo={278: 1}); b = f.getvalue(); t = Image.open(io.BytesIO(b)).tag_v2; o, n = t[273], t[279]; assert len(o) == ch.shape[0]; return n, b''.join(b[i:i + j] for i, j in zip(o, n))
LAYERS = [('White', white, 1), ('YOUR PAINT HERE - SUA PINTURA AQUI', None, 1), ('DIRT - joints, dirt, windows (hide before exporting)', dirt, 1), ('GUIDE - areas (hide before exporting)', areas, 1), ('GUIDE - outlines (hide before exporting)', lines, 1), ('GUIDE - names (hide before exporting)', text, 1)]
rec, dat = b'', []
for n, px, show in LAYERS:
    ch = []
    for c in (-1, 0, 1, 2):
        if px is None: z = struct.pack('>H', 0)
        else: q, b = rle(np.ascontiguousarray(px[..., 3 if c < 0 else c])); z = struct.pack('>H', 1) + np.array(q, '>u2').tobytes() + b
        ch.append((c, len(z))); dat.append(z)
    nm = n.encode('ascii')[:255]; nm = bytes([len(nm)]) + nm; nm += b'\0' * (-len(nm) % 4); u = n.encode('utf-16-be'); u = struct.pack('>I', len(n)) + u; u += b'\0' * (-len(u) % 4); ex = struct.pack('>II', 0, 0) + nm + b'8BIMluni' + struct.pack('>I', len(u)) + u
    rec += struct.pack('>4i', 0, 0, *((0, 0) if px is None else (N, N))) + struct.pack('>H', 4) + b''.join(struct.pack('>hI', *c) for c in ch) + b'8BIMnorm' + bytes([255, 0, 0 if show else 2, 0]) + struct.pack('>I', len(ex)) + ex; print(n, sum(c[1] for c in ch) >> 10, 'KB', flush=True)
info = struct.pack('>h', len(LAYERS)) + rec + b''.join(dat); info += b'\0' * (-len(info) % 2); sec = struct.pack('>I', len(info)) + info + struct.pack('>I', 0)
flat = white   # the flat copy goes without the dirt: it would double the file, and every program shows the layers
for n, px, show in LAYERS[3:]: over(flat, px)
C = [rle(np.ascontiguousarray(flat[..., c])) for c in range(3)]
with open(K + '/EMB120-template.psd', 'wb') as f: f.write(b'8BPS' + struct.pack('>H6xHIIHH', 1, 3, N, N, 8, 3) + struct.pack('>II', 0, 0) + struct.pack('>I', len(sec)) + sec + struct.pack('>H', 1) + b''.join(np.array(c[0], '>u2').tobytes() for c in C) + b''.join(c[1] for c in C))
Image.fromarray(flat[..., :3]).resize((4096, 4096), Image.BOX).quantize(255, dither=0).save(K + '/EMB120-guide.png', optimize=True)
g = Image.new('RGBA', (N, N)); [g.alpha_composite(Image.fromarray(q)) for q in (areas, lines, text)]; g.resize((4096, 4096), Image.BOX).save(K + '/EMB120-guide-transparent.png', optimize=True)
for f in os.listdir(K): print(f, os.path.getsize(f'{K}/{f}') >> 20, 'MB')
