# Labels of the left side of the nose and of its electrical compartment, drawn in units of 1024 x 1024, written at 2048 x 2048 with alpha: python tools/make-bay-sheet.py -> tools/bay.png
# Read from photos; drawn at 4x and reduced. The boxes are those of BOX in tools/lib/elec-bay.mjs.
import os, random
from PIL import Image, ImageDraw, ImageFont
W = os.path.join(os.environ['WINDIR'], 'Fonts'); K = 4; F = lambda n, s: ImageFont.truetype(os.path.join(W, n), int(s * K)); BD, RG = 'arialbd.ttf', 'arial.ttf'
im = Image.new('RGBA', (1024 * K, 1024 * K), (255, 255, 255, 0)); d = ImageDraw.Draw(im); random.seed(7)
B, WH = (18, 18, 20, 255), (226, 228, 228, 255)
S = lambda *v: [x * K for x in v]
def txt(x, y, t, f, c=B, a='mm'): d.text((x * K, y * K), t, font=f, fill=c, anchor=a)
def rect(*v, **k): d.rectangle(S(*v), **k)
def rr(x0, y0, x1, y1, r, **k): d.rounded_rectangle(S(x0, y0, x1, y1), r * K, **k)
def ell(x, y, r, **k): d.ellipse(S(x - r, y - r, x + r, y + r), **k)
def line(p, c, w): d.line([v * K for q in p for v in q], fill=c, width=int(w * K), joint='curve')
G = (120, 122, 124, 255)
# printed on the skin (transparent around)
rr(16, 6, 240, 250, 40, outline=G, width=5 * K)                                   # air outlet: five slanted slots
for x0, y0, x1, y1 in ((52, 92, 128, 40), (46, 140, 200, 40), (46, 186, 210, 78), (56, 222, 210, 120), (120, 222, 206, 166)): line([(x0, y0), (x1, y1)], B, 15)
ell(384, 128, 122, outline=G, width=4 * K); ell(384, 128, 82, fill=(38, 39, 42, 255), outline=(90, 92, 94, 255), width=4 * K)   # round screen
for k in range(12):
    import math; a = math.pi * k / 6; ell(384 + 102 * math.cos(a), 128 + 102 * math.sin(a), 5, fill=(132, 134, 136, 255))
for r in ((538, 20, 562, 190), (538, 20, 672, 44), (538, 93, 660, 117), (538, 166, 672, 190)): rect(*r, fill=B)                  # E, 28 VOLTS DC
txt(608, 222, '28 VOLTS DC', F(BD, 27))
ell(896, 128, 122, outline=G, width=5 * K); d.arc(S(780, 60, 1012, 190), 20, 160, fill=G, width=4 * K)                            # round access door, latch and jack
rr(884, 26, 908, 104, 8, fill=(112, 104, 78, 255), outline=B, width=2 * K); ell(896, 172, 10, fill=B); line([(836, 226), (956, 226)], G, 9)
txt(256, 280, 'GROUND INTERPHONE CONNECTION', F(BD, 28))
line([(530 + i * 2.4, 320 - 46 * math.sin(2 * math.pi * i / 60)) for i in range(61)], B, 13)                                        # sine mark
# battery front
rect(0, 384, 511, 895, fill=(176, 179, 184, 255)); rect(0, 384, 511, 480, fill=(104, 24, 26, 255)); rect(0, 480, 511, 486, fill=(70, 16, 18, 255))
rr(178, 402, 318, 460, 24, fill=(30, 10, 12, 255)); [ell(x, 431, 13, fill=(196, 192, 184, 255), outline=(60, 50, 50, 255), width=3 * K) for x in (214, 284)]
rect(372, 424, 412, 432, fill=WH); rect(388, 408, 396, 448, fill=WH)
rr(352, 500, 500, 546, 5, fill=(238, 238, 238, 255)); txt(426, 510, '40797880', F(RG, 14))
x = 366
while x < 488: w = random.choice((2, 3, 5)); rect(x, 520, x + w, 540, fill=B); x += w + random.choice((2, 3))
rr(92, 566, 430, 866, 8, fill=(196, 199, 203, 255), outline=(150, 153, 158, 255), width=2 * K)
txt(420, 586, '...the heart of your aircraft', F('ariali.ttf', 17), (40, 60, 130, 255), 'rm')
f = F('ariblk.ttf', 54); txt(261, 630, 'CONCORDE', f, (40, 60, 130, 255)); txt(259, 625, 'CONCORDE', f, (176, 30, 40, 255))
txt(261, 688, 'Platinum Series', F('timesbi.ttf', 42))
for y, t, s in ((724, 'Valve Regulated Sealed Lead Acid Non-Spillable Aircraft Battery', 11.5), (746, 'Part Number RG-380E/44', 18), (766, 'Former Part Number RG-380E/40', 11), (796, '24 Volts, Nominal', 12), (820, '42 Ampere Hour Capacity (C1), to 20 volts', 12), (848, 'CONCORDE BATTERY CORPORATION, West Covina, California', 10.5)): txt(261, y, t, F(RG, s))
# emergency power supply, J.E.T. PS-835. The lamps, the row of twelve little switches and the TEST lever are solid parts on top (EPS in tools/lib/elec-bay.mjs
# holds the same centres); here only their sockets
rect(512, 384, 767, 895, fill=(30, 38, 48, 255)); L = (206, 212, 216, 255); NB = 'ARIALNB.TTF'
rr(515, 387, 764, 870, 13, outline=L, width=2 * K); rr(520, 392, 759, 812, 9, outline=L, width=2 * K); rr(520, 817, 759, 865, 9, outline=L, width=2 * K); txt(640, 841, 'EMERGENCY POWER SUPPLY', F(NB, 18.5), L)
for x, y in ((540, 415), (738, 415), (640, 881)): ell(x, y, 8.5, fill=(176, 178, 176, 255), outline=(16, 18, 22, 255), width=K); line([(x - 4, y - 3), (x + 4, y + 3)], (60, 60, 62, 255), 1.6); line([(x - 3, y + 4), (x + 3, y - 4)], (60, 60, 62, 255), 1.6)
txt(565, 452, 'CELL', F(NB, 16), L); txt(565, 467, 'TEST', F(NB, 16), L); line([(545, 482), (585, 482)], L, 6)
d.polygon(S(532, 482, 548, 471, 548, 493), fill=L); d.polygon(S(598, 482, 582, 471, 582, 493), fill=L)
for x, w in ((540, 'ON'), (590, 'OFF')): [txt(x, 503 + 13 * k, c, F(NB, 14), L) for k, c in enumerate(w)]
rect(599, 419, 651, 552, fill=(10, 11, 14, 255)); rect(602, 423, 648, 549, fill=(200, 200, 194, 255))
for k in range(12): y = 429.5 + 10.3 * k; rect(612, y - 3.4, 640, y + 3.4, fill=(116, 116, 112, 255)); txt(606.5, y, str(k + 1), F(RG, 5.5), (70, 70, 72, 255))
rr(655, 412, 710, 556, 3, fill=(23, 28, 36, 255)); SK = (8, 9, 12, 255)
for r in range(6): [ell(x, 425 + 24 * r, 12, fill=SK) for x in (668, 697)]
for r, t in ((1, '10'), (2, '8'), (3, '6'), (4, '4')): txt(725, 425 + 24 * r, t, F(NB, 15), L)
for x, a, b in ((668, '11', '1'), (697, '12', '2')): txt(x, 402, a, F(NB, 13), L); txt(x, 565, b, F(NB, 14), L)
for k, t in enumerate(('27 VDC', '25 VDC', '24 VDC', '20 VDC')): y = 590 + 27 * k; ell(644, y, 12.5, fill=SK); txt(664, y, t, F(NB, 17), L, 'lm')
txt(626, 590, '(CHARGING)', F(NB, 17), L, 'rm'); txt(645, 696, 'BATTERY VOLTAGE', F(NB, 18), L); txt(545, 714, 'TEST', F(NB, 17), L)
d.polygon(S(545, 725, 526, 744, 564, 744), fill=L); rect(538, 744, 552, 752, fill=L); ell(545, 781, 15, fill=(12, 13, 16, 255))
txt(592, 760, 'OVER', F(NB, 16), L); txt(592, 775, '55°C', F(NB, 16), L); [ell(x, 772, 12.5, fill=SK) for x in (624, 660)]; txt(678, 772, 'ON', F(NB, 17), L, 'lm'); txt(642, 799, 'HEATER', F(NB, 17), L)
# handle plate, lower panel, breaker panel, unit label
rect(768, 384, 1023, 479, fill=(172, 174, 176, 255)); rr(784, 396, 1008, 468, 8, fill=(196, 197, 194, 255)); d.ellipse(S(822, 410, 970, 454), outline=(60, 60, 62, 255), width=4 * K); txt(896, 432, 'J.E.T.', F('arialbi.ttf', 27))
rect(768, 480, 1023, 559, fill=(44, 34, 34, 255)); rr(822, 492, 970, 546, 4, fill=(200, 194, 170, 255)); txt(896, 509, '501-1228-04', F('courbd.ttf', 20)); txt(896, 531, 'SERNO 6948', F('courbd.ttf', 20))
# breaker panel; the faces of the six buttons, with their amperes, at the bottom left
rect(768, 560, 1023, 815, fill=(18, 18, 20, 255)); line([(775, 566), (1016, 566)], (150, 152, 150, 255), 1.5); line([(775, 566), (775, 809)], (150, 152, 150, 255), 1.5)
for x, y, t in ((818, 582, 'DOOR'), (818, 675, 'EXT PWR'), (896, 590, 'BATT'), (974, 578, 'BATT EMER'), (974, 594, 'CNTOR'), (818, 698, 'EXT PWR'), (818, 714, 'CONTROL'), (896, 698, 'HOT BATT'), (896, 714, 'BUS'), (974, 698, 'DOOR'), (974, 714, 'CNTOR'), (974, 796, 'BATT')): txt(x, y, t, F('ARIALNB.TTF', 17), L)
for k, t in enumerate(('3', '5', '2', '5', '15', '3')): rect(80 * k, 900, 80 * k + 79, 979, fill=(40, 46, 56, 255)); txt(80 * k + 40, 940, t, F('ARIALNB.TTF', 50), (226, 228, 228, 255))
rect(768, 816, 1023, 943, fill=(20, 20, 22, 255)); rr(776, 824, 1015, 935, 4, outline=WH, width=2 * K); txt(792, 908, 'avtech', F(BD, 30), WH, 'lm')
for k in range(5): line([(790, 838 + 11 * k), (790 + random.randint(70, 130), 838 + 11 * k)], (150, 152, 152, 255), 3)
for k in range(3): rr(946, 834 + 30 * k, 1006, 858 + 30 * k, 2, fill=WH)
im = im.resize((2048, 2048), Image.LANCZOS); im.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bay.png'))
