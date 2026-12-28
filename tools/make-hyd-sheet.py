# Labels of the nose hydraulic compartment and markings of the right side of the nose, 1024 x 1024 with alpha: python tools/make-hyd-sheet.py -> tools/hyd.png
# Read from photos; drawn at 2x and reduced. The boxes are those of BOX in tools/lib/hyd-bay.mjs.
import os, math, random
from PIL import Image, ImageDraw, ImageFont
W = os.path.join(os.environ['WINDIR'], 'Fonts'); K = 2; F = lambda s, n='arialbd.ttf': ImageFont.truetype(os.path.join(W, n), int(s * K))
im = Image.new('RGBA', (1024 * K, 1024 * K), (255, 255, 255, 0)); d = ImageDraw.Draw(im); random.seed(4)
S = lambda *v: [x * K for x in v]; B, L, RD = (18, 18, 20, 255), (214, 216, 214, 255), (142, 26, 24, 255); G = (120, 122, 124, 255)
def txt(x, y, t, f, c=B, a='mm'): d.text((x * K, y * K), t, font=f, fill=c, anchor=a)
def rect(*v, **k): d.rectangle(S(*v), **k)
def ell(x, y, r, **k): d.ellipse(S(x - r, y - r, x + r, y + r), **k)
def line(p, c, w): d.line([v * K for q in p for v in q], fill=c, width=int(w * K), joint='curve')
# red placards
rect(0, 0, 340, 230, fill=RD); rect(5, 5, 335, 225, outline=L, width=2 * K); line([(5, 116), (335, 116)], L, 2)
for i, t in enumerate(('VÁLVULA DE SEGURANÇA PARA', 'PORTAS DOS TRENS NO SOLO.', '-ANTES DE OPERAR, VERIFICAR', 'A AUSÊNCIA DE PESSOAS NAS', 'PROXIMIDADES DAS PORTAS.')): txt(16, 21 + i * 20.5, t, F(17), L, 'lm')
for i, t in enumerate(('LANDING GEAR DOORS', 'GROUND SECURITY VALVE', '-BEFORE OPERATING VERIFY', 'THE ABSENCE OF PERSONNEL', 'NEAR THE LANDING GEAR BAY')): txt(16, 131 + i * 19.5, t, F(17), L, 'lm')
rect(0, 240, 240, 420, fill=RD); rect(4, 244, 236, 416, outline=L, width=2 * K); line([(4, 330), (236, 330)], L, 2)
for i, t in enumerate(('TRAVAR A ALAVANCA', 'COM O PINO NA POSI-', 'ÇÃO SELECIONADA', 'LOCK THE HANDLE', 'WITH THE PIN IN THE', 'SELECTED POSITION')): txt(14, 262 + i * 26 + (6 if i > 2 else 0), t, F(18), L, 'lm')
# black placard of the hatch: instructions and accumulator chart (the text itself is not legible in the photos)
rect(350, 0, 690, 300, fill=(24, 24, 26, 255)); txt(520, 18, 'HYDRAULIC ACCUMULATOR SERVICING', F(14), L)
y = 38
while y < 150:
    x = 364
    while x < 660: w = random.randint(8, 34); rect(x, y, min(676, x + w), y + 4, fill=(150, 152, 150, 255)); x += w + 5
    y += 11
for i in range(8): line([(440 + i * 24, 165), (440 + i * 24, 280)], G, 1); line([(440, 165 + i * 16.4), (608, 165 + i * 16.4)], G, 1)
for i in range(3): line([(440, 262 - i * 26), (608, 212 - i * 23)], L, 2)
txt(396, 222, 'PRESSURE', F(11), L); txt(524, 290, 'TEMPERATURE', F(11), L)
# black labels
for i, t in enumerate((('STEERING', 'MANIFOLD'), ('STEERING', 'PORT'), ('STEERING', 'LEFT'), ('SHUT-OFF', 'VALVE'), ('LANDING GEAR', 'SELECTOR VALVE', 'EMERGENCY'), ('PRESSURE', 'SWITCH'))):
    x, y = 250 + (i % 3) * 150, 310 + (i // 3) * 66; rect(x, y, x + 140, y + 60, fill=(20, 20, 22, 255)); n = len(t); [txt(x + 70, y + 30 + (k - (n - 1) / 2) * (18 if n == 3 else 24), v, F(15 if n == 3 else 20), L) for k, v in enumerate(t)]
# accumulator data plate, gauge, manifold data plate
rect(700, 0, 1023, 220, fill=(150, 142, 124, 255))
for i, (t, s) in enumerate((('HYDRAULIC ACCUMULATOR', 21), ('CAUTION: HIGH PRESSURE', 16), ('CHARGE WITH DRY NITROGEN ONLY', 14), ('MAX OPERATING PRESSURE 3000 PSI', 14), ('SERIAL No.            DATE', 14))): txt(861, 34 + i * 38, t, F(s), (52, 46, 38, 255))
ell(800, 330, 99, fill=(228, 228, 222, 255), outline=(40, 40, 42, 255), width=5 * K)
for i in range(17):
    a = math.radians(225 - i * 270 / 16); r = 70 if i % 4 else 60; line([(800 + 84 * math.cos(a), 330 - 84 * math.sin(a)), (800 + r * math.cos(a), 330 - r * math.sin(a))], B, 3 if i % 4 else 5)
    if i % 4 == 0: txt(800 + 44 * math.cos(a), 330 - 44 * math.sin(a), str(i // 4), F(19))
txt(800, 376, 'PSI x 1000', F(13)); a = math.radians(225 - 270 * 1.3 / 4); line([(800, 330), (800 + 74 * math.cos(a), 330 - 74 * math.sin(a))], (170, 24, 24, 255), 5); ell(800, 330, 9, fill=B)
rect(910, 230, 1023, 400, fill=(22, 22, 24, 255)); [line([(920, 268 + i * 18), (1013, 268 + i * 18)], L, 1.5) for i in range(7)]; [line([(920 + i * 31, 268), (920 + i * 31, 376)], L, 1.5) for i in range(4)]; txt(966, 248, 'ABEX', F(18), L)
# engraved plate of the lever
rect(0, 450, 200, 700, fill=(168, 173, 176, 255)); E = (150, 108, 34, 255); txt(100, 478, 'OPERATION', F(25), E); txt(100, 672, 'MAINTENANCE', F(23), E)
# printed on the skin (transparent around)
txt(460, 900, 'NOSE HYDRAULIC COMPARTMENT', F(26)); ell(256, 580, 40, fill=(40, 32, 30, 255), outline=(20, 18, 18, 255), width=3 * K)
ell(480, 620, 122, outline=G, width=4 * K); ell(480, 620, 82, fill=(74, 74, 64, 255), outline=(90, 92, 94, 255), width=4 * K)
for k in range(12): a = math.pi * k / 6; ell(480 + 102 * math.cos(a), 620 + 102 * math.sin(a), 5, fill=(132, 134, 136, 255))
RT = (186, 34, 30, 255); txt(800, 480, 'STATIC PORT', F(30), RT); txt(800, 514, 'KEEP CLEAN AND', F(19), RT); txt(800, 540, 'FREE OF OBSTRUCTION', F(19), RT); ell(800, 640, 34, fill=(150, 154, 156, 255), outline=G, width=3 * K)
[ell(800 + 15 * math.cos(math.pi * k / 3), 640 + 15 * math.sin(math.pi * k / 3), 4, fill=B) for k in range(6)]; ell(800, 640, 4, fill=B)
im = im.resize((1024, 1024), Image.LANCZOS); here = os.path.dirname(os.path.abspath(__file__)); im.save(os.path.join(here, 'hyd.png')); im.save(os.path.join(here, '..', '_preview', 'hyd.png'))
