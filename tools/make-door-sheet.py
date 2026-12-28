# Markings of the forward door and its outside control panel, 1024 x 1024 with alpha: python tools/make-door-sheet.py -> tools/door.png
# Read from photos; drawn at 2x and reduced. The boxes are those of BOX in tools/lib/main-door.mjs.
import os
from PIL import Image, ImageDraw, ImageFont
W = os.path.join(os.environ['WINDIR'], 'Fonts'); K = 2; F = lambda s, n='bahnschrift.ttf': ImageFont.truetype(os.path.join(W, n), int(s * K))
im = Image.new('RGBA', (1024 * K, 1024 * K), (190, 40, 36, 0)); d = ImageDraw.Draw(im); R = (178, 34, 34, 255); B = (30, 28, 26, 255); L = (226, 226, 220, 255)
def txt(x, y, t, f, c=R, a='mm'): d.text((x * K, y * K), t, font=f, fill=c, anchor=a)
def rect(*v, **k): d.rectangle([x * K for x in v], **k)
def ell(x, y, r, **k): d.ellipse([v * K for v in (x - r, y - r, x + r, y + r)], **k)
# red stencils on the skin
txt(20, 26, 'WARNING', F(44), a='lm')
for i, t in enumerate(('WHENEVER DOOR IS TO BE CLOSED MANUALLY,', 'MAKE SURE THAT THE COMPENSATING ACCUMULATOR', 'LOCATED IN HYDRAULIC BAY IS FULL.', 'SEE M.M. 52-10-00')): txt(252, 68 + i * 27, t, F(21))
txt(12, 200, 'WARNING', F(38), a='lm')
for i, t in enumerate(('BEFORE OPERATING THE DOOR ENSURE THAT', 'ATTENDANT SEAT IS RETRACTED')): txt(12, 234 + i * 27, t, F(24), a='lm')
txt(650, 40, 'TO OPEN PULL', F(34)); txt(650, 86, 'AND LIFT', F(34)); txt(900, 60, 'EXIT', F(84))
# face of the control panel: cream plate, 0.146 m across
ell(256, 640, 250, fill=(186, 176, 146, 255)); rect(100, 860, 412, 1000, fill=(190, 40, 36, 0))
for x, y in ((72, 562), (436, 548), (76, 742), (424, 764)): ell(x, y, 17, fill=(140, 124, 84, 255), outline=(90, 80, 54, 255), width=3 * K); d.line([v * K for v in (x - 9, y - 9, x + 9, y + 9)], fill=B, width=4 * K); d.line([v * K for v in (x - 9, y + 9, x + 9, y - 9)], fill=B, width=4 * K)
txt(256, 505, 'FWD DOOR', F(42), B); [d.line([v * K for v in p], fill=B, width=4 * K, joint='curve') for p in ((140, 522, 140, 505, 152, 505), (360, 505, 372, 505, 372, 522))]
txt(162, 560, 'CONTROL', F(27), B); txt(340, 560, 'IN TRANSIT', F(27), B); rect(108, 588, 208, 690, fill=(20, 20, 22, 255))
# button
rect(560, 420, 760, 620, fill=(28, 112, 176, 255)); [txt(660, 460 + i * 58, t, F(46), (16, 30, 48, 255)) for i, t in enumerate(('PRESS', 'CLOSE', 'DOOR'))]
# inside: placard on the door, EXIT sign
rect(560, 660, 860, 960, fill=(222, 222, 212, 255)); rect(566, 666, 854, 954, outline=B, width=2 * K)
for i, t in enumerate(('TO OPEN DOOR', '1-WAIT PROPELLER', 'COMPLETE STOP', '2-PULL LEVER', '3-PUSH DOOR OUT')): txt(580, 700 + i * 54, t, F(36 if i == 0 else 30), R if i == 0 else B, 'lm')
rect(900, 660, 980, 960, fill=(232, 230, 214, 255)); [txt(940, 706 + i * 70, c, F(58), B) for i, c in enumerate('EXIT')]
# emergency equipment plan on the face of the galley, drawn from scratch; it hangs with the nose up
W0 = (240, 241, 244, 255); INK = (44, 48, 60, 255); BLU = (60, 124, 186, 255); GRY = (150, 154, 162, 255); RED = (190, 36, 40, 255); GRN = (52, 140, 74, 255); ORG = (222, 116, 40, 255); YEL = (228, 186, 40, 255)
rect(528, 128, 882, 382, fill=(214, 216, 220, 255)); rect(534, 134, 876, 376, fill=W0); txt(705, 148, 'EMB-120  EMERGENCY EQUIPMENT', F(15), BLU)
d.line([(x * K, y * K) for x, y in [(690, 262), (610, 262), (580, 270), (556, 290), (580, 310), (610, 318), (820, 318), (858, 296), (858, 284), (820, 262), (690, 262)]], fill=INK, width=2 * K, joint='curve')
rect(588, 276, 594, 304, fill=GRY); [rect(600, y, 610, y + 10, fill=GRY) for y in (274, 296)]; rect(618, 265, 632, 276, fill=GRY); rect(636, 265, 654, 278, fill=GRY); rect(636, 300, 664, 316, fill=GRY)
for i in range(10): rect(668 + i * 15, 265, 679 + i * 15, 279, fill=BLU); rect(668 + i * 15, 303, 679 + i * 15, 315, fill=BLU)
for x, y, c, l in ((572, 226, ORG, (604, 280)), (608, 226, RED, (612, 278)), (644, 226, GRN, (645, 270)), (700, 226, YEL, (690, 266)), (600, 346, RED, (612, 302)), (640, 346, ORG, (622, 304)), (690, 346, GRN, (650, 310)), (790, 346, RED, (800, 306))): d.line([v * K for v in (x, y, *l)], fill=GRN, width=K); rect(x - 13, y - 11, x + 13, y + 11, fill=W0, outline=INK, width=K); rect(x - 6, y - 4, x + 6, y + 4, fill=c)
rect(544, 162, 866, 206, outline=BLU, width=K)
for i, (t, c) in enumerate((('CREW O2 MASK', ORG), ('SMOKE GOGGLES', GRY), ('FIRE EXTINGUISHER', RED), ('O2 BOTTLE', GRN), ('TORCH', INK), ('DEMO KIT', YEL), ('FIRST AID', RED), ('FIRE AXE', INK))): x, y = 550 + (i % 4) * 79, 174 + (i // 4) * 20; rect(x, y - 4, x + 7, y + 4, fill=c); txt(x + 10, y, t, F(7.5), INK, 'lm')
im = im.resize((1024, 1024), Image.LANCZOS); here = os.path.dirname(os.path.abspath(__file__)); im.save(os.path.join(here, 'door.png')); im.save(os.path.join(here, '..', '_preview', 'door.png')); print('door.png')
