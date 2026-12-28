# Printed things of the engine and the hull outside the nose, 2048 x 2048 with alpha (the boxes stay in units of 1024): python tools/make-ext-sheet.py -> tools/ext.png
# Read from the owner's photos.
# Lines a photo does not resolve are drawn as unreadable small print, not made up. Drawn at 4x and reduced. The boxes are BOX in tools/lib/ext-prints.mjs.
import os, math, random
from PIL import Image, ImageDraw, ImageFont
W = os.path.join(os.environ['WINDIR'], 'Fonts'); K = 4
F = lambda s, n='arialbd.ttf': ImageFont.truetype(os.path.join(W, n), int(s * K))
im = Image.new('RGBA', (1024 * K, 1024 * K), (255, 255, 255, 0)); d = ImageDraw.Draw(im); random.seed(7)
S = lambda *v: [x * K for x in v]
B, RD, WH = (22, 22, 24, 255), (196, 34, 30, 255), (240, 240, 236, 255)
def txt(x, y, t, f, c=B, a='mm'): d.text((x * K, y * K), t, font=f, fill=c, anchor=a)
def line(p, c, w): d.line([v * K for q in p for v in q], fill=c, width=max(1, int(w * K)), joint='curve')
def small(x0, x1, y, h, c):
    x = x0
    while x < x1: w = random.randint(6, 22); d.rectangle(S(x, y, min(x + w, x1), y + h), fill=c); x += w + 4

# 1. oil sight-gauge plate [0, 0, 256, 256]: cream plate with clipped corners, engraved marks, a vertical glass with the oil in it
CR, EN = (222, 208, 172, 255), (92, 80, 58, 255)
oct = [(40, 4), (216, 4), (252, 40), (252, 216), (216, 252), (40, 252), (4, 216), (4, 40)]
d.polygon([(x * K, y * K) for x, y in oct], fill=CR, outline=(150, 136, 104, 255), width=3 * K)
for x, y in ((30, 30), (226, 30), (30, 226), (226, 226)): d.ellipse(S(x - 7, y - 7, x + 7, y + 7), fill=(176, 172, 164, 255), outline=(90, 88, 84, 255), width=2 * K)
d.rounded_rectangle(S(112, 40, 144, 214), 6 * K, fill=(40, 34, 26, 255), outline=(120, 110, 90, 255), width=3 * K)   # the glass
d.rounded_rectangle(S(117, 118, 139, 209), 4 * K, fill=(150, 104, 30, 255))                                         # oil up to ADD-MAX
line([(117, 118), (139, 118)], (232, 190, 90, 255), 2)
for k, (y, t) in enumerate(((52, 'MAX'), (118, 'ADD'))):
    line([(150, y), (178, y)], EN, 3); txt(184, y, t, F(17), EN, 'lm')
    line([(78, y), (106, y)], EN, 3); txt(72, y, t, F(17), EN, 'rm')
for y in range(62, 200, 14): line([(150, y), (162, y)], EN, 2)
txt(128, 228, 'LITRES OF U.S. QUARTS', F(11), EN)

# 2. warning placard on the oil tank [264, 0, 520, 128]: white, red border, small print (unreadable in the photo)
d.rectangle(S(264, 0, 520, 128), fill=WH); d.rectangle(S(268, 4, 516, 124), outline=RD, width=4 * K)
for k in range(8): small(282, 502 - (60 if k == 7 else 0), 18 + k * 13, 6, (40, 40, 42, 255))

# 3. face of the yellow filler cap [528, 0, 656, 128]: a disc, its lift handle across, small print round it
d.ellipse(S(530, 2, 654, 126), fill=(226, 178, 34, 255), outline=(120, 92, 20, 255), width=3 * K)
for k in range(14):
    a = math.radians(200 + k * 10); r = 50
    d.rectangle(S(592 + r * math.cos(a) - 2, 64 + r * math.sin(a) - 2, 592 + r * math.cos(a) + 2, 64 + r * math.sin(a) + 2), fill=(70, 54, 14, 255))
txt(592, 96, 'OIL', F(15), (70, 54, 14, 255))

# 4. baggage door, OPEN / CLOSE label with the turn arrow [0, 280, 200, 400]: white, red print
d.rectangle(S(0, 280, 200, 400), fill=WH)
d.arc(S(14, 300, 74, 380), 100, 260, fill=RD, width=5 * K); d.polygon([(S(44, 296)[0], S(44, 296)[1]), (S(60, 304)[0], S(60, 304)[1]), (S(44, 312)[0], S(44, 312)[1])], fill=RD)
d.polygon([(S(44, 368)[0], S(44, 368)[1]), (S(60, 376)[0], S(60, 376)[1]), (S(44, 384)[0], S(44, 384)[1])], fill=RD)
for y in (305, 375): line([(66, y - 8), (74, y + 8)], RD, 3); line([(74, y - 8), (82, y + 8)], RD, 3)
txt(132, 306, 'OPEN', F(30), RD); txt(136, 376, 'CLOSE', F(30), RD)

# 5. curved OPEN arrow printed on the skin [210, 280, 330, 520]: black outline, letters down it
pts = []
for k in range(21): a = math.radians(-60 + k * 6.5); pts.append((204 + 90 * math.cos(a), 395 + 105 * math.sin(a)))
inner = [(x - 0, y) for x, y in pts]; outer = [(x + 26, y) for x, y in pts]
poly = inner + [(outer[-1][0] + 10, outer[-1][1]), (inner[-1][0] + 13, inner[-1][1] + 26), (inner[-1][0] - 10, inner[-1][1])] + outer[::-1][1:]
d.polygon([(x * K, y * K) for x, y in poly], fill=WH, outline=B, width=3 * K)
for k, c in enumerate('OPEN'): x, y = pts[3 + k * 4]; txt(x + 13, y, c, F(20))

# 6. PULL AND TURN [340, 280, 560, 312]
txt(450, 296, 'PULL AND TURN', F(16))

# 7. DEFUELING VALVE [0, 540, 320, 580] and the OPEN mark of the valve [330, 540, 420, 580]
txt(160, 560, 'DEFUELING VALVE', F(28)); txt(375, 560, 'OPEN', F(20))

# 8. pressurization static port [0, 600, 440, 900]: red ring round a grey disc with a cluster of holes, red stencil under it
d.ellipse(S(140, 604, 300, 764), fill=RD); d.ellipse(S(178, 642, 262, 726), fill=(96, 98, 100, 255), outline=(150, 150, 150, 255), width=2 * K)
for k in range(6): a = math.radians(k * 60); d.ellipse(S(220 + 9 * math.cos(a) - 2, 684 + 9 * math.sin(a) - 2, 220 + 9 * math.cos(a) + 2, 684 + 9 * math.sin(a) + 2), fill=B)
d.ellipse(S(218, 682, 222, 686), fill=B)
for k in range(5): a = math.radians(90 + k * 72); x, y = 220 + 66 * math.cos(a), 684 + 66 * math.sin(a); line([(x - 4, y - 4), (x + 4, y + 4)], B, 2); line([(x - 4, y + 4), (x + 4, y - 4)], B, 2)
SR = (186, 40, 36, 255)
txt(220, 812, 'PRESURIZATION  STATIC  OPENING', F(25, 'arialbd.ttf'), SR); txt(220, 862, 'DO  NOT  COVER', F(25), SR)

# 9. PROPELLER RESTRAINT with its red arrow [460, 600, 760, 680]
txt(560, 624, 'PROPELLER', F(20)); txt(560, 654, 'RESTRAINT', F(20))
d.polygon([(x * K, y * K) for x, y in ((650, 632), (700, 632), (700, 620), (728, 640), (700, 660), (700, 648), (650, 648))], fill=RD)

# 10. tie-down / jack point plate under the tail cone [780, 600, 900, 720]: yellow
d.rounded_rectangle(S(782, 602, 898, 718), 10 * K, fill=(222, 182, 40, 255), outline=(120, 96, 20, 255), width=3 * K)
d.ellipse(S(812, 632, 868, 688), fill=(150, 150, 150, 255), outline=(60, 60, 60, 255), width=3 * K); d.ellipse(S(830, 650, 850, 670), fill=B)

# 11. face of the fueling panel under the right wing [440, 730, 1020, 954], as in the video: read upside down, title at the forward edge (Systems Summary, Fuel System page 8)
CP, IK = (206, 198, 172, 255), (44, 40, 34, 255)
fp = Image.new('RGBA', (580 * K, 224 * K), CP); D0, d = d, ImageDraw.Draw(fp)
fx = lambda a: (0.95 - a) / 0.86 * 580; fy = lambda b: (0.60 - b) / 0.58 * 224   # hatch fractions to the turned plate
for a, tk in ((0.265, 'R TANK'), (0.785, 'L TANK')):
    x, y = fx(a), fy(0.155); d.rectangle(S(x - 42, y - 41, x + 42, y + 41), fill=(26, 26, 28, 255)); d.ellipse(S(x - 42, y - 42, x + 42, y + 42), fill=(16, 16, 18, 255), outline=(70, 70, 72, 255), width=2 * K)
    for k in range(30): t = math.radians(-90 + (k - 15) * 11);   # hundreds of pounds, 15 at the top, 11 degrees each
    for k in range(30): t = math.radians(-90 + (k - 15) * 11); r0 = 31 if k % 5 else 27; line([(x + r0 * math.cos(t), y + r0 * math.sin(t)), (x + 38 * math.cos(t), y + 38 * math.sin(t))], WH, 1.4 if k % 5 else 2.2)
    for k in (1, 2, 4, 5): t = math.radians(-90 + (k * 5 - 15) * 11); txt(x + 20 * math.cos(t), y + 20 * math.sin(t), str(k * 5), F(8), WH)
    txt(x, y - 19, 'FUEL', F(6), WH); txt(x, y - 12, 'QTY', F(6), WH); txt(x, y + 16, 'LB X 100', F(5), WH)
    txt(x, y - 53, tk, F(11), IK); line([(x - 50, y - 46), (x + 50, y - 46)], IK, 1)
txt(fx(0.525), fy(0.085), 'FUELING  PANEL', F(15), IK); txt(fx(0.575), fy(0.24), 'REFUELING', F(9), IK); txt(fx(0.575), fy(0.21), 'MASTER SWITCH', F(9), IK)
txt(fx(0.44), fy(0.33), 'OFF', F(10), IK); txt(fx(0.44), fy(0.41), 'MAN', F(10), IK); txt(fx(0.44), fy(0.49), 'AUTO', F(10), IK)
for a in (0.235, 0.765):
    txt(fx(a), fy(0.33), 'CLOSED', F(9), IK); txt(fx(a), fy(0.42), 'SHUTOFF', F(8), IK); txt(fx(a), fy(0.39), 'VALVES', F(8), IK); txt(fx(a), fy(0.49), 'OPEN', F(9), IK)
for a in (0.120, 0.888): txt(fx(a), fy(0.262), 'DEFUEL', F(8), IK)
for a in (0.335, 0.665): txt(fx(a), fy(0.285), 'REFUEL', F(9), IK)
for b in (0.577,): txt(fx(0.5), fy(b), 'VENT  VALVE', F(8.5), IK); line([(fx(0.595), fy(b)), (fx(0.63), fy(b))], IK, 1); line([(fx(0.405), fy(b)), (fx(0.37), fy(b))], IK, 1)
line([(fx(0.63), fy(0.534)), (fx(0.37), fy(0.534))], IK, 1); line([(fx(0.5), fy(0.534)), (fx(0.5), fy(0.51))], IK, 1)
for a in (0.265, 0.785): txt(fx(a - 0.058), fy(0.036), 'SET', F(6.5), IK)
im.paste(fp.rotate(180), (440 * K, 730 * K)); d = D0
# 12. black placards inside its hatch [680, 0, 1020, 184] and [540, 140, 680, 200]
d.rounded_rectangle(S(682, 2, 1018, 182), 8 * K, fill=(24, 25, 27, 255), outline=(120, 120, 118, 255), width=2 * K); txt(850, 18, 'REFUELING INSTRUCTIONS', F(15), WH)
for k in range(12): small(698, 1000 - (110 if k % 4 == 3 else 0), 36 + k * 11.5, 4, (206, 206, 202, 255))
d.rounded_rectangle(S(542, 142, 678, 198), 5 * K, fill=(24, 25, 27, 255)); txt(610, 158, 'DEFUELING', F(12), WH); txt(610, 172, 'INSTRUCTIONS', F(12), WH); txt(610, 187, 'SEE  O.M.', F(10), WH)
# 13. GROUND HERE with its symbol [700, 196, 820, 308]; cover of the pressure adapter [830, 196, 1022, 340]
line([(760, 216), (760, 236)], B, 4)
for k in range(3): line([(736 + k * 8, 238 + k * 10), (784 - k * 8, 238 + k * 10)], B, 5)
txt(760, 288, 'GROUND HERE', F(14))
star = [(926 + (28 if k % 2 == 0 else 9) * math.sin(math.radians(45 * k)), 232 - (28 if k % 2 == 0 else 9) * math.cos(math.radians(45 * k))) for k in range(8)]; d.polygon([(x * K, y * K) for x, y in star], fill=B)
for y, t in ((276, 'JET FUEL (SEE A F M)'), (296, 'REFUELING PRESS'), (316, '35-50 psig')): txt(926, y, t, F(14))

# 13b. outside of the fueling panel's hatch [560, 548, 760, 600]
txt(660, 562, 'FUELING PANEL', F(19)); txt(660, 586, 'ACCESS DOOR', F(19))

# 14. inside the cabin: EXIT sign [0, 930, 150, 1005] and the plate of the exit's handle [160, 930, 300, 991]
d.rounded_rectangle(S(1, 931, 149, 1004), 10 * K, fill=(232, 233, 240, 255), outline=(170, 172, 180, 255), width=2 * K); txt(75, 968, 'SAÍDA', F(38), RD)
d.rectangle(S(160, 930, 300, 991), fill=WH)
for y, t in ((943, 'SAÍDA DE EMERGÊNCIA'), (961, 'LEVANTE A TAMPA'), (979, 'PUXE A ALAVANCA')): txt(230, y, t, F(11), RD)

# placard on the back of the seats [810, 960, 1020, 1018], words of the real one [fab2015/t133.5]
d.rectangle(S(810, 960, 1020, 1018), fill=(204, 200, 188, 255), outline=(150, 146, 134, 255), width=K)
for y, w in ((969, 'APERTE O CINTO ENQUANTO ESTIVER SENTADO'), (980, 'FASTEN SEAT BELT WHILE SEATED'), (996, 'USE O ASSENTO PARA FLUTUAÇÃO'), (1007, 'USE SEAT BOTTOM CUSHION FOR FLOTATION')): txt(915, y, w, F(8.6), B)
# 15. stencils of the tail cone and the toilet door [540, 204, 700, 224] TOILET DISCHARGE, [540, 228, 640, 248] TOILET VENT, [440, 960, 560, 984] S/G OUTLET, [440, 990, 560, 1014] APU DRAIN
txt(620, 214, 'TOILET  DISCHARGE', F(15)); txt(590, 238, 'TOILET  VENT', F(13)); txt(500, 972, 'S/G  OUTLET', F(17)); txt(500, 1002, 'APU DRAIN', F(18))
# 16. NO STEP print of the plate at the wing root [400, 200, 520, 246]: a black shoe sole crossed out in red
d.rounded_rectangle(S(408, 214, 452, 236), 11 * K, fill=B); d.polygon([(x * K, y * K) for x, y in ((448, 215), (478, 211), (496, 214), (506, 225), (496, 236), (478, 239), (448, 235))], fill=B); d.rectangle(S(450, 208, 454, 242), fill=(0, 0, 0, 0))
line([(420, 206), (488, 243)], RD, 7); line([(420, 243), (488, 206)], RD, 7)
# 17. oxygen: OXYGEN / DISCHARGE INDICATOR [580, 958, 800, 1018]; bars and USE AVIATION OXYGEN ONLY [340, 336, 555, 414]; the red warning [340, 436, 555, 520]
txt(690, 972, 'OXYGEN', F(17)); txt(690, 1004, 'DISCHARGE  INDICATOR', F(17))
for y in (344, 366): d.rectangle(S(405, y, 465, y + 11), fill=B)
txt(447, 400, 'USE AVIATION OXYGEN ONLY', F(14.8))
txt(343, 446, 'WARNING', F(18), RD, 'lm')
for k, t in enumerate(('KEEP OXYGEN SERVICE PANEL AND ITS', 'SURROUNDINGS CLEAN DRY AND FREE FROM', 'OIL, GREASE OR OTHER HARMFUL', 'CONTAMINANTS')): txt(343, 464 + k * 14, t, F(9.6), RD, 'lm')
# 18. dial of the oxygen gauge [820, 340, 948, 468], 0 to 2,000 psi over 180 degrees from the left, clockwise, and the graph card inside its door [820, 476, 948, 604]
d.ellipse(S(820, 340, 948, 468), fill=(20, 20, 22, 255)); GW = (214, 210, 200, 255)
for k in range(41):
    t = math.radians(180 + k * 4.5); r0 = 46 if k % 10 == 0 else 51 if k % 5 == 0 else 54; line([(884 + r0 * math.cos(t), 404 + r0 * math.sin(t)), (884 + 60 * math.cos(t), 404 + 60 * math.sin(t))], (214, 190, 60, 255) if k < 8 else GW, 2 if k % 10 == 0 else 1)
for k, t in enumerate(('0', '500', '1000', '1500', '2000')): a = math.radians(180 + k * 45); txt(884 + 36 * math.cos(a), 404 + 36 * math.sin(a), t, F(10), GW)
txt(884, 392, 'psi', F(9), GW); txt(884, 424, 'OXYGEN', F(9), GW); txt(884, 435, 'SUPPLY PRESSURE', F(8), GW)
d.rectangle(S(820, 476, 948, 604), fill=(206, 208, 208, 255))
for k in range(25): line([(834 + k * 4.4, 484), (834 + k * 4.4, 590)], (120, 122, 124, 255), 0.6); line([(834, 484 + k * 4.4), (940, 484 + k * 4.4)], (120, 122, 124, 255), 0.6)
line([(834, 572), (940, 500)], (60, 60, 62, 255), 1.4); small(850, 930, 595, 4, (70, 70, 72, 255))
# 19. PERIGO / DANGER plate of the gear doors [560, 340, 810, 530]: words as on the real one
PR, PW = (150, 34, 36, 255), (232, 214, 210, 255); d.rounded_rectangle(S(560, 340, 810, 530), 6 * K, fill=PR, outline=(196, 188, 184, 255), width=2 * K); line([(566, 434), (804, 434)], PW, 0.8)
for x, y in ((570, 350), (800, 350), (570, 520), (800, 520)): d.ellipse(S(x - 5, y - 5, x + 5, y + 5), fill=(206, 204, 200, 255), outline=(70, 70, 70, 255), width=K)
txt(685, 351, 'PERIGO', F(13), PW); txt(685, 366, 'PORTAS ATUADAS HIDRAULICAMENTE', F(11.5), PW); txt(685, 445, 'DANGER', F(13), PW); txt(685, 460, 'POWER OPERATED DOORS', F(12.5), PW)
for y0, L in ((380, ('1- COLOCAR O PINO DE SEGURANÇA DA TRAVA DO TREM', '     ANTES DE ABRIR AS PORTAS', '2- TRAVAR A VÁLVULA DE SEGURANÇA DA CENTRAL', '     HIDRÁULICA NA POSIÇÃO MANUTENÇÃO PARA', '     DESCONECTAR O MECANISMO DAS PORTAS')), (474, ('1- PLACE THE SECURITY PIN OF THE GEAR LOCK', '     PRIOR TO OPENING THE DOORS', '2- LOCK SECURITY VALVE AT THE NOSE HYDRAULIC', '     COMPARTMENT IN THE MAINTENANCE POSITION', '     TO DISCONNECT THE DOORS MECHANISM'))):
    for k, t in enumerate(L): txt(572, y0 + k * 10.5, t, F(8.2), PW, 'lm')

im = im.resize((2048, 2048), Image.LANCZOS)
im.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'ext.png'))
