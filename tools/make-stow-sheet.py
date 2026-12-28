# Paint of the stowage behind the cockpit door, 2048 x 2048: python tools/make-stow-sheet.py -> tools/stow.png
# Used paint instead of plain colours: shade in the corners, dirt low down, scuffs, screw rings.
# Laid out by position, 1575 px a metre, as stowUV in tools/lib/main-door.mjs maps it: back wall with its cover, bulkhead, aft side (brown laminate); below, cream and white.
import os, numpy as np
from PIL import Image, ImageDraw, ImageFilter
S, N = 1575, 2048; rng = np.random.default_rng(23); H = 1745
def noise(w, h, cell, stretch=(1, 1)):
    g = rng.random((max(2, int(h / cell / stretch[1]) + 2), max(2, int(w / cell / stretch[0]) + 2))).astype(np.float32)
    return np.asarray(Image.fromarray(g).resize((w, h), Image.BICUBIC))
def paint(w, h, rgb, dirt=1.0, grain=None, amp=0.10):
    a = 0.5 * noise(w, h, 260) + 0.3 * noise(w, h, 70) + 0.2 * noise(w, h, 18); f = 1 + amp * (a - 0.5) + 0.018 * (noise(w, h, 2.2) - 0.5)
    if grain: f = f + grain * (noise(w, h, 3, (1, 60)) - 0.5) + 0.6 * grain * (noise(w, h, 9, (1, 40)) - 0.5)
    im = np.asarray(rgb, np.float32)[None, None] * f[..., None]
    m = np.clip((noise(w, h, 90) * 0.6 + noise(w, h, 24) * 0.4 - 0.52) * 2.2, 0, 1) * 0.16 * dirt
    return im * (1 - m[..., None]) + np.array([84, 74, 58], np.float32) * m[..., None]
def scuffs(im, n, dark, light, long=70):   # thin scratches and rubbed streaks
    h, w = im.shape[:2]; L = Image.new('L', (w * 2, h * 2), 0); D = Image.new('L', (w * 2, h * 2), 0)
    for k in range(n):
        x, y, t, l = rng.random() * w, h * rng.random() ** 0.7, rng.normal(0.15, 0.5), long * rng.random() ** 2 + 6; q = [2 * x, 2 * y, 2 * (x + l * np.cos(t)), 2 * (y + l * np.sin(t))]
        ImageDraw.Draw(D if k % 3 else L).line(q, fill=int(60 + 150 * rng.random()), width=1 + (rng.random() < 0.2) * 2)
    for q, c, a in ((D, dark, 0.42), (L, light, 0.6)): m = np.asarray(q.resize((w, h), Image.LANCZOS), np.float32)[..., None] / 255 * a; im = im * (1 - m) + np.array(c, np.float32) * m
    return im
def ao(im, sides, r, k):   # shade towards the given sides of a panel
    h, w = im.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); f = np.ones((h, w), np.float32)
    for s in sides: d = {'l': x, 'r': w - x, 't': y, 'b': h - y}[s]; f *= 1 - k * np.exp(-d / r)
    return im * f[..., None]
out = np.zeros((N, N, 3), np.float32); Y = lambda y: (0.73 - y) * S; Z = lambda z: (z - 3.776) * S
CREAM, TAN, WHITE, BROWN = (190, 186, 168), (150, 143, 122), (204, 206, 206), (74, 46, 32)
# back wall, and on it the stepped cover
b = scuffs(ao(paint(522, H, TAN, 1.4), 'lr', 46, 0.45), 60, (70, 62, 50), (190, 184, 164))
P = [(3.852, 0.051), (3.852, 0.530), (3.995, 0.530), (3.995, 0.450), (4.068, 0.450), (4.068, 0.051)]; poly = [(Z(z), Y(y)) for z, y in P]
m = Image.new('L', (522, H), 0); ImageDraw.Draw(m).polygon(poly, fill=255); sh = np.asarray(m.filter(ImageFilter.GaussianBlur(13)), np.float32)[..., None] / 255; b *= 1 - 0.55 * sh
c = scuffs(paint(522, H, CREAM, 1.5), 260, (92, 84, 70), (222, 220, 208)); M = np.asarray(m, np.float32) / 255
inner = np.asarray(m.filter(ImageFilter.GaussianBlur(16)), np.float32) / 255; c *= (0.80 + 0.20 * np.clip((inner - 0.5) * 2, 0, 1))[..., None]   # rubbed dirt along the edges
low = np.clip((np.arange(H) - Y(0.20)) / (0.15 * S), 0, 1)[:, None, None] * 0.26 * (0.5 + noise(522, H, 40)[..., None]); c = c * (1 - low) + np.array([88, 78, 62]) * low
line = Image.new('L', (522, H), 0); d = ImageDraw.Draw(line); d.line(poly + poly[:1], fill=255, width=4); edge = np.asarray(line.filter(ImageFilter.GaussianBlur(0.8)), np.float32)[..., None] / 255
b = b * (1 - M[..., None]) + c * M[..., None]; b = b * (1 - 0.72 * edge)
for y, z in ((0.085, 3.868), (0.285, 3.868), (0.505, 3.868), (0.505, 3.975), (0.425, 4.050), (0.245, 4.050), (0.085, 4.050)):   # ring of dirt round each screw, a run of it below
    yy, xx = np.mgrid[0:H, 0:522]; r = np.hypot(xx - Z(z), yy - Y(y)); k = 0.55 * np.exp(-((r - 8) / 5.0) ** 2) + 0.16 * np.exp(-((xx - Z(z)) / 4.5) ** 2) * np.exp(-np.clip(yy - Y(y), 0, None) / 60) * (yy > Y(y)); b = b * (1 - k[..., None]) + np.array([58, 48, 36]) * k[..., None]
out[:H, :522] = b
out[:H, 530:1224] = scuffs(ao(paint(694, H, TAN, 1.3), 'r', 70, 0.40), 240, (70, 64, 54), (186, 182, 164))
out[:H, 1230:1924] = scuffs(ao(paint(694, H, BROWN, 0.5, 0.20), 'r', 90, 0.45), 130, (30, 18, 12), (150, 118, 92))
out[1750:, :1020] = scuffs(paint(1020, 298, (206, 200, 180), 0.12, amp=0.04), 26, (92, 84, 70), (222, 220, 208)); out[1750:, 1028:] = scuffs(paint(1020, 298, WHITE, 1.1), 170, (96, 92, 86), (232, 232, 230))
here = os.path.dirname(os.path.abspath(__file__)); im = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)); im.save(os.path.join(here, 'stow.png')); im.save(os.path.join(here, '..', '_preview', 'stow.png')); print('stow.png')
