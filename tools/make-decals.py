# Printed labels of the exterior, 1024 x 512: python tools/make-decals.py -> tools/decals.png
# Left: the hot air warning over the outlet of the fairing. Right: the tyre pressure plate of the main gear door. Both read from a photo
#; lines of the plate the photo does not resolve are drawn as unreadable small print.
import os, random
from PIL import Image, ImageDraw, ImageFont
W = os.path.join(os.environ['WINDIR'], 'Fonts'); F = lambda n, s: ImageFont.truetype(os.path.join(W, n), s)
im = Image.new('RGB', (1024, 512), (236, 236, 232)); d = ImageDraw.Draw(im); B = (16, 16, 18)
d.rectangle((2, 2, 509, 99), outline=(150, 150, 148), width=2)
for t, y in (('ATENÇÃO', 27), ('JATO DE AR QUENTE', 72)): d.text((256, y), t, font=F('arialbd.ttf', 42), fill=B, anchor='mm')
X0, X1 = 560, 1006; G = (142, 140, 134); d.rectangle((X0 - 20, 0, 1023, 511), fill=G); random.seed(4)
def small(x0, x1, y, h=8):
    x = x0
    while x < x1: w = random.randint(10, 34); d.rectangle((x, y, min(x + w, x1), y + h), fill=(52, 50, 48)); x += w + 7
def box(y0, y1):
    d.rounded_rectangle((X0 + 4, y0, X1 - 4, y1), 10, outline=(30, 29, 28), width=4)
    for x in (X0 + 18, X1 - 18): d.ellipse((x - 7, y1 - 21, x + 7, y1 - 7), fill=(205, 204, 200), outline=(60, 60, 58), width=2)
box(4, 116); box(122, 322); box(328, 508)
for k, y in enumerate((20, 40, 60, 80)): small(X0 + 26, X1 - (30 if k % 2 == 0 else 150), y)
c = (X0 + X1) // 2; f = F('arialbd.ttf', 23)
for t, y in (('PRESSÃO DO PNEU', 142), ('TIRE INFLATION PRESSURE', 236)): d.text((c, y), t, font=f, fill=B, anchor='mm')
for y, a, b in ((168, 'NÃO CARREGADO', 'CARREGADO'), (262, 'UNLOADED', 'LOADED')):
    for x, t, v in ((X0 + 118, a, '127 PSI'), (X1 - 110, b, '132 PSI')): d.text((x, y), t, font=F('arialbd.ttf', 20), fill=B, anchor='mm'); d.text((x, y + 26), v, font=F('arialbd.ttf', 23), fill=B, anchor='mm')
    d.line((c, y - 10, c, y + 38), fill=(40, 39, 38), width=2)
d.line((X0 + 30, 216, X1 - 30, 216), fill=(40, 39, 38), width=2)
for k in range(8): small(X0 + (30 if k < 2 else 150), X1 - 40, 342 + k * 19)
d.line((X0 + 60, 390, X0 + 60, 470, X0 + 130, 470), fill=(40, 39, 38), width=4); d.line((X0 + 60, 390, X0 + 120, 390), fill=(40, 39, 38), width=4)
im.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'decals.png'))
