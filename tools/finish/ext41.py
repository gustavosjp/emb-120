"""0.8.41, outside model: rain at the size the SDK takes for normal and without the grain of the scratch map in it; passenger cabin bright enough to be seen lit through the tinted panes at
night, its trim switched with the rest. Reads src/pre42."""
import json, re
F = 'EMB120ER'; d = json.load(open(f'src/pre42/{F}.gltf', encoding='utf-8')); rain = lit = 0
for m in d['materials']:
    e = m.get('extensions', {}); r = e.get('ASOBO_material_rain_options')
    if r and re.match(r'EMB120_(Wshield|WinPane|LdgCover|NavCover)', m['name']): r['rainDropScale'] = 1.0; rain += 1
    w = e.get('ASOBO_material_windshield_v3')
    if w: w['microScratchesStrength'] = .01
    if re.match(r'EMB120_Cabin(Wall|Ceiling|Bin|Trim)', m['name']) and m.get('emissiveFactor'): m['emissiveFactor'] = [.36, .30, .22]; lit += 1
json.dump(d, open(f'pkg/{F}.gltf', 'w', encoding='utf-8'), separators=(',', ':'))
X = open(f'src/pre42/{F}.xml', encoding='utf-8', newline='').read(); b = re.search(r'\t\t<Component ID="CabinGlowBIN" Node="CABIN_BIN">.*?</Component>\r?\n', X, re.S)[0]
X = X.replace(b, b + b.replace('CabinGlowBIN', 'CabinGlowTRIM').replace('CABIN_BIN', 'CABIN_TRIM')); open(f'pkg/{F}.xml', 'w', encoding='utf-8', newline='').write(X); print(rain, 'panes,', lit, 'cabin materials')
