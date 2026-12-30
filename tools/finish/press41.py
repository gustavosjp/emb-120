"""Keys and knobs that answered the mouse but stood still: the solid under each area to click becomes a node of its own and sinks or turns, with the lit window on it.
Also gives every single window of the page AUX its light (they had none and stayed black) and puts the two CAB areas of the audio panels back on the panel. Reads src/pre42, writes pkg."""
import json, re
import numpy as np
from gl import Gltf
F = 'EMB120ER_INTERIOR'; g = Gltf('src/pre42/' + F); d = g.d; N = d['nodes']; X = open(f'src/pre42/{F}.xml', encoding='utf-8', newline='').read()
NL = '\r\n' if '\r\n' in X else '\n'; X = X.replace('\r\n', '\n'); f32 = lambda a: np.ascontiguousarray(a, np.float32); ix = {n['name']: i for i, n in enumerate(N)}; mat = [m['name'] for m in d['materials']]
par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; unit = lambda v: v / np.linalg.norm(v)
def comps(P, I):   # number of the joined piece of every point
    _, w = np.unique(P.round(5), axis=0, return_inverse=True); w = w.ravel(); T = w[I]; p = np.arange(w.max() + 1)
    while True:
        m = p[T].min(1); q = p.copy()
        for k in range(3): np.minimum.at(q, T[:, k], m)
        q = q[q]
        if (q == p).all(): return p[w]
        p = q
block = lambda node: [m for m in re.finditer(r'\t\t<Component ID="([^"]+)" Node="([^"]+)">\n.*?\n\t\t</Component>\n', X, re.S) if m[2] == node]
clickable = {m[2] for m in re.finditer(r'\t\t<Component ID="([^"]+)" Node="([^"]+)">\n(.*?)\n\t\t</Component>\n', X, re.S) if 'ASOBO_GT_Interaction' in m[3]}; animated = {m[1] for m in re.finditer(r'<ANIM_NAME>([^<]+)', X)}
def fixed(i):
    while True:
        if N[i]['name'] in animated: return False
        if i not in par: return True
        i = par[i]

# LOW SPEED ALARM box at the foot of the windshield post: it stood half behind the edge of the glareshield; 28 mm up, on a foot that goes down to the shelf
UP = .028
for n in N:
    if n['name'] in ('SCREEN_AUX_L2', 'LS_TEST_HIT'): n['translation'] = [float(x) for x in np.array(n.get('translation', [0, 0, 0]), float) + [0, UP, 0]]
    if n['name'] != 'CK_WINDOWS': continue
    for p in d['meshes'][n['mesh']]['primitives']:
        P = g.acc(p['attributes']['POSITION'])[:, :3].astype(np.float32).copy(); I = g.acc(p['indices']).reshape(-1, 3).astype(int)
        if not len(I): continue
        c = comps(P.astype(float), I); ok = (np.abs(P[:, 0]) < .107) & (P[:, 1] > .464) & (P[:, 1] < .53) & (P[:, 2] > 5.82) & (P[:, 2] < 5.884); k = np.isin(c, np.setdiff1d(np.unique(c[ok]), np.unique(c[~ok])))
        if not k.any(): continue
        big = k & np.isin(c, [q for q in np.unique(c[k]) if np.ptp(P[c == q][:, 0]) > .2]); foot = big & (P[:, 1] < .49); P[k, 1] += UP; P[foot, 1] -= UP; print('TEST box:', k.sum(), 'points up,', foot.sum(), 'stay'); p['attributes'] = dict(p['attributes'], POSITION=g.add(np.ascontiguousarray(P), 'VEC3'))
# ---- one table of every fixed piece near the controls: node, primitive, piece, box
src = []
for i, n in enumerate(N):
    if 'mesh' not in n or not fixed(i) or not re.match(r'CK_(MAIN|GLARE|PEDESTAL|OVERHEAD|CONSOLE|POST|WINDOWS)|OV_|SCREEN_AUX|OH_', n['name']) or n.get('rotation'): continue
    t = np.array(n.get('translation', [0, 0, 0]), float)
    for k, p in enumerate(d['meshes'][n['mesh']]['primitives']):
        if mat[p['material']] == 'EMB120_CkHitbox': continue
        P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + t; I = g.acc(p['indices']).reshape(-1, 3).astype(int)
        if len(I): src.append(dict(node=n['name'], p=p, P=P, I=I, c=comps(P, I), gone=set()))
def quad(node):
    n = N[ix[node]]; p = d['meshes'][n['mesh']]['primitives'][0]; P = g.acc(p['attributes']['POSITION'])[:, :3].astype(float) + n.get('translation', [0, 0, 0]); return P, g.acc(p['attributes']['NORMAL'])[:, :3].astype(float)
OHN = unit(quad('FLP_RST_HIT')[1].mean(0))
def frame(node, overhead=False):
    P, Q = quad(node); w = OHN if overhead else unit(Q.mean(0)); u = unit(np.cross([0, 1, 0], w) if abs(w[1]) < .9 else np.cross([0, 0, 1.], w)); v = np.cross(w, u); R = np.stack([u, v, w], 1); L = P @ R; lo, hi = L.min(0), L.max(0); return R, lo, hi
def lift(name, node, m=.0025, deep=.030, over=.004, kind='push', travel=.0016, code=None, wrap=False, lag=900, span=None, only=None, overhead=False, grow=0., wh=None, with_=None, at=(0, 0), axis=2, sink=0., keys=None):
    """Takes the pieces that lie wholly inside the area to click into the node PR_<name>."""
    R, lo, hi = frame(node, overhead)
    if with_: _, a, b = frame(with_, overhead); lo, hi = np.minimum(lo, a), np.maximum(hi, b)
    c = np.array([at[0], at[1], 0]) + (lo + hi) / 2; h = (hi - lo) / 2 + m + grow; top = hi[2]; got = []
    if wh: h = np.array([*wh, 0])
    for s in src:
        if only and not re.search(only, s['node'] + ' ' + mat[s['p']['material']]): continue
        L = s['P'] @ R; ok = (np.abs(L[:, 0] - c[0]) < h[0]) & (np.abs(L[:, 1] - c[1]) < h[1]) & (L[:, 2] < top + over) & (L[:, 2] > top - deep)
        if not ok.any(): continue
        bad = np.unique(s['c'][~ok]); ids = [q for q in np.setdiff1d(np.unique(s['c'][ok]), bad) if q not in s['gone']]
        if ids: k = np.isin(s['c'][s['I'][:, 0]], ids); got.append((s, ids, k, L[np.isin(s['c'], ids)]))
    A = np.concatenate([x[3] for x in got]) if got else np.zeros((0, 3))
    if not len(A): print('!!', name, 'nothing found'); return False
    flat = np.ptp(A[:, 2]) < .0008; ctr = (A.min(0) + A.max(0)) / 2; o = R @ np.array([ctr[0], ctr[1], A[:, 2].min() + sink]) if kind == 'turn' else R @ np.array([c[0], c[1], A[:, 2].min()])
    groups = {'': [], '_EMIS': [], '_LT': []}
    for s, ids, k, _ in got:
        s['gone'] |= set(ids); q = s['p']; J = s['I'][k]; v, inv = np.unique(J, return_inverse=True); at = {}
        for a, i in q['attributes'].items():
            ac = d['accessors'][i]; Y = g.acc(i)[v]; at[a] = g.add(f32(s['P'][v] - o), 'VEC3') if a == 'POSITION' else g.add(f32(Y), ac['type'])
        groups['_LT' if s['node'].startswith('SCREEN') else '_EMIS' if s['node'].endswith('_EMIS') else ''].append(({**q, 'attributes': at, 'indices': g.add(inv.ravel().reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963)}, s['node']))
    root = f'PR_{name}'; kids = []
    def add(nm, prims=None, **e):
        n = {'name': nm, **e, 'extensions': {'ASOBO_unique_id': {'id': nm}}}
        if prims: d['meshes'].append({'name': nm, 'primitives': prims}); n['mesh'] = len(d['meshes']) - 1
        N.append(n); return len(N) - 1
    for e, L in groups.items():
        if L: kids.append((add(root + (e or '_M'), [p for p, _ in L]), e, L[0][1]))
    ni = add(root, translation=[float(x) for x in o], children=[k for k, _, _ in kids]); d['scenes'][0]['nodes'].append(ni)
    a = span or (0, 0)
    if kind == 'push': path, T, V = 'translation', [0, 100 / 24], f32([o, o - R[:, 2] * travel]); ty = 'VEC3'
    elif keys: path = 'rotation'; T = np.linspace(0, 100 / 24, len(keys)); V = f32([[*(np.sin(np.radians(q) / 2) * (R[:, 0] if e == 0 else R[:, 1])), np.cos(np.radians(q) / 2)] for q, e in keys]); ty = 'VEC4'; N[ni]['rotation'] = [0., 0., 0., 1.]
    else: path = 'rotation'; W = np.radians(np.linspace(a[0], a[1], 9)) / -2; T = np.linspace(0, 100 / 24, 9); V = f32([[*(R[:, axis] * np.sin(w)), np.cos(w)] for w in W]); ty = 'VEC4'; N[ni]['rotation'] = [float(x) for x in V[0]]
    i0 = g.add(f32(T).reshape(-1, 1), 'SCALAR', None); d['accessors'][i0]['min'] = [0.]; d['accessors'][i0]['max'] = [float(np.float32(100 / 24))]
    d['animations'].append({'name': root, 'samplers': [{'input': i0, 'output': g.add(V, ty, None), 'interpolation': 'LINEAR'}], 'channels': [{'sampler': 0, 'target': {'node': ni, 'path': path}}]})
    xml.append(anim(root, code or PRESSED(name), lag, wrap))
    for _, e, s in kids:
        if e == '_EMIS': xml.append(emis(root + e, legend(s)))
        if e == '_LT': xml.append(emis(root + e, SCREEN))
    print(f'{name:12s} {sum(int(k.sum()) for _, _, k, _ in got):5d} triangles from', sorted({s['node'] + ':' + mat[s['p']['material']][7:] for s, *_ in got}), 'size', (np.ptp(A, axis=0) * 1000).round(1).tolist(), 'FLAT' if flat else ''); return True
T = '(E:SIMULATION TIME, second)'; PRESSED = lambda k: f'(L:EMB120_PRS_{k}, number) 0 &gt; {T} (L:EMB120_PRS_{k}, number) - 0.22 &lt; and 100 *'; STAMP = lambda k: f'{T} (&gt;L:EMB120_PRS_{k}, number) '
SCREEN = re.search(r'Node="SCREEN_MFD">.*?<EMISSIVE_CODE>(.*?)</EMISSIVE_CODE>', X, re.S)[1]
def legend(n): m = re.search(rf'Node="{n}">.*?<EMISSIVE_CODE>(.*?)</EMISSIVE_CODE>', X, re.S); return m[1]
anim = lambda n, code, lag=900, wrap=False: f'''\t\t<Component ID="{n}" Node="{n}">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>{n}</ANIM_NAME>
\t\t\t\t<ANIM_CODE>{code}</ANIM_CODE>
\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>
''' + ('\t\t\t\t<ANIM_WRAP>True</ANIM_WRAP>\n' if wrap else f'\t\t\t\t<ANIM_LAG>{lag}</ANIM_LAG>\n') + '\t\t\t</UseTemplate>\n\t\t</Component>\n'
emis = lambda n, code: f'''\t\t<Component ID="Light_{n}" Node="{n}">
\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">
\t\t\t\t<EMISSIVE_CODE>{code}</EMISSIVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>
'''
xml = []
def stamp(node, key, code=None):   # the click also says when the key went down
    global X
    B = block(node); assert B, node
    for m in B:
        t = m[0]
        for tag in ('LEFT_SINGLE_CODE', 'DOWN_CODE') if code is None else code: t = t.replace(f'<{tag}>', f'<{tag}>{STAMP(key) if code is None else code[tag]}')
        assert t != m[0], node; X = X.replace(m[0], t)

# CAB call keys: these two areas had stayed where the panel used to be
for s in 'LR':
    n = N[ix[f'CAB_CALL_{s}']]; a, b = quad(f'CAB_CALL_{s}')[0].mean(0), quad(f'ATD_CALL_{s}')[0].mean(0)
    if abs(a[2] - b[2]) > .1: n['translation'] = [float(x) for x in np.array(n.get('translation', [0, 0, 0]), float) + [0, .081, -.274]]

PUSH = ['ALARM_CANCEL', 'MASTER_ACK_WL', 'MASTER_ACK_WR', 'MASTER_ACK_CL', 'MASTER_ACK_CR', 'LAMP_TEST_GEAR_A', 'LAMP_TEST_GEAR_B', 'DOWN_LOCK_REL', 'ATTMON_HIT', 'BAG_TEST_HIT', 'STALL_TEST_1', 'STALL_TEST_2', 'GS_INH_HIT', 'GPWS_TEST_HIT', 'LAMP_TEST_GLARE', 'LS_TEST_HIT',
    *[f'MFD_HIT_{k}' for k in 'RDR NAV RMT PGE EMG LS1 LS2 LS3 LS4 UP DN RCL SKP CLR PWR'.split()], 'FLP_RST_HIT', 'FLP_CFD_HIT', 'FLP_BIT_HIT', 'AP_YAW_HIT', 'AP_ENG_HIT', 'AP_SR_HIT', 'AP_HB_HIT', 'AP_XFRL_HIT', 'AP_XFRR_HIT', 'CAT2_HIT_1', 'CAT2_HIT_2', 'TOT_FCTN_HIT',
    'OH_APU_STOP', 'OH_BATTT', 'OH_ICETEST', 'OH_BRKT_O', 'OH_BRKT_I', 'OH_SLPS1', 'OH_SLPS2', 'OH_NPOS1', 'OH_NPOS2', 'OH_PAUX1', 'OH_PAUX2']
if __name__ == '__main__':
    miss = []
    for k in PUSH:
        if lift(k.replace('_HIT', ''), k, overhead=k.startswith('OH_')): stamp(k, k.replace('_HIT', ''))
        else: miss.append(k)
    assert miss == ['STALL_TEST_1', 'STALL_TEST_2'], miss
    # the two stall test keys are solids of their own: five nodes each
    for k in '12':
        kids = [ix['STALL_TEST_' + k + e] for e in ('', '_0', '_1', '_2', '_3')]; R, _, _ = frame('STALL_TEST_' + k); nm = 'PR_STALL_TEST_' + k; roots = d['scenes'][0]['nodes']; assert all(i in roots for i in kids)
        N.append({'name': nm, 'translation': [0., 0., 0.], 'children': kids, 'extensions': {'ASOBO_unique_id': {'id': nm}}}); d['scenes'][0]['nodes'] = [i for i in roots if i not in kids] + [len(N) - 1]
        t = g.add(f32([[0], [100 / 24]]), 'SCALAR', None); d['accessors'][t]['min'] = [0.]; d['accessors'][t]['max'] = [float(np.float32(100 / 24))]
        d['animations'].append({'name': nm, 'samplers': [{'input': t, 'output': g.add(f32([[0, 0, 0], -R[:, 2] * .0025]), 'VEC3', None), 'interpolation': 'LINEAR'}], 'channels': [{'sampler': 0, 'target': {'node': len(N) - 1, 'path': 'translation'}}]}); xml.append(anim(nm, PRESSED('STALL_TEST_' + k))); stamp('STALL_TEST_' + k, 'STALL_TEST_' + k)
    # steering handle: with the tiller axis in use it follows it; otherwise, on the ground, the nose wheel turned past the 7 degrees the pedals can ask for carries it round
    old = '(A:STEER INPUT CONTROL, percent) 2 / 50 +'; assert X.count(old) == 1; W = '(A:GEAR STEER ANGLE:0, degrees)'
    X = X.replace(old, f'(A:STEER INPUT CONTROL, percent) abs 1 &gt; if{{ (A:STEER INPUT CONTROL, percent) 2 / 50 + }} els{{ (A:SIM ON GROUND, bool) if{{ {W} abs 7 - 0 max {W} 0 &lt; if{{ -1 * }} 50 + 0 max 100 min }} els{{ 50 }} }}')
    # knobs
    Lv = lambda k: f'(L:EMB120_{k}, number)'; add1 = lambda k, n: f'{Lv(k)} {n} + (&gt;L:EMB120_{k}, number) '; turns = lambda k, n: f'{Lv(k)} {n} * 100 % 100 + 100 %'; wheelc = lambda k, down=0: {'POSITIVE_AXIS_CODE': add1(k, 1), 'NEGATIVE_AXIS_CODE': add1(k, -1), 'DOWN_CODE': add1(k, 1) if down else ''}
    ok = [lift('PANEL_LT', 'PANEL_LT_HIT', kind='turn', span=(0, 245), code=f'{Lv("PANEL_BRT")} 100 *', lag=400, overhead=True, over=.006, wh=(.0115, .0115)),
        lift('FLP_BRT', 'FLP_BRT_HIT', kind='turn', span=(-245, 0), code=f'{Lv("FLP_BRT_SET")} if{{ {Lv("FLP_BRT")} 100 * }} els{{ 100 }}', lag=400, overhead=True),
        lift('PRESS_MAN', 'PRESS_DN_HIT', with_='PRESS_UP_HIT', kind='turn', span=(-35, 35), code=f'{Lv("SW_PRMAN")} 50 * 50 +', lag=400, wh=(.0095, .0095)),
        lift('PRESS_ALT', 'PRESS_ALT_HIT', kind='turn', span=(0, 360), code=turns('PRS_ALTN', 5), wrap=True, only='CkPlastic', wh=(.006, .006)),
        lift('TOT_KNOB', 'TOT_KNOB_HIT', kind='turn', span=(0, 360), code=turns('TOT_KN', 10), wrap=True),
        lift('PRESS_RATE', 'PRESS_RATE_HIT', kind='turn', span=(-108, 192), code=f'{Lv("SW_PRATE")} 9 + 4 *', lag=400, only='CkPlastic', wh=(.005, .005)),
        lift('MFD_INT', 'MFD_HIT_INT', kind='turn', span=(0, 360), code=turns('PRS_MINT', 5), wrap=True, only='CkPlastic'),
        lift('AP_PITCH', 'AP_DN_HIT', with_='AP_UP_HIT', kind='turn', axis=0, sink=.0008, span=(0, 6.4), code=turns('PRS_APW', 34), wrap=True, only='CkPlastic', wh=(.0112, .0112)),
        lift('MFD_JOY', 'MFD_HIT_JU', with_='MFD_HIT_JD', kind='turn', keys=[(0, 0), (-14, 0), (0, 0), (14, 0), (0, 0), (-14, 1), (0, 0), (14, 1), (0, 0)], lag=0, only='CkPlastic', code=' '.join(PRESSED('MJ' + q).replace('100 *', f'{w} *') + (' +' if i else '') for i, (q, w) in enumerate((('U', 12.5), ('D', 37.5), ('L', 62.5), ('R', 87.5)))))]
    for s_, x in (('L', 1), ('R', -1)): ok.append(lift('MASK_TEST_' + s_, f'MASK_TEST_{s_}_HIT', at=(.0008 * x, -.0318), wh=(.010, .010), deep=.060, only='CkRed', travel=.003, code=PRESSED('MASK_' + s_))); stamp(f'MASK_TEST_{s_}_HIT', 'MASK_' + s_)
    assert all(ok)
    for n, c in (('PRESS_ALT_HIT', wheelc('PRS_ALTN', 1)), ('MFD_HIT_INT', wheelc('PRS_MINT'))): stamp(n, '', c)
    for n, k in (('AP_UP_HIT', -1), ('AP_DN_HIT', 1)): stamp(n, '', {'DOWN_CODE': add1('PRS_APW', k), 'POSITIVE_AXIS_CODE': add1('PRS_APW', -1), 'NEGATIVE_AXIS_CODE': add1('PRS_APW', 1)})
    for q in 'UDLR': stamp('MFD_HIT_J' + q, 'MJ' + q)
    # what moved leaves the fixed solid
    for s in src:
        if not s['gone']: continue
        I = s['I'][~np.isin(s['c'][s['I'][:, 0]], list(s['gone']))]; s['p']['indices'] = g.add(I.reshape(-1, 1).astype(np.uint32), 'SCALAR', 34963) if len(I) else -1
    for n in N:
        if 'mesh' in n and any(p['indices'] == -1 for p in d['meshes'][n['mesh']]['primitives']):
            m = d['meshes'][n['mesh']]; m['primitives'] = [p for p in m['primitives'] if p['indices'] != -1]
            if not m['primitives']: n.pop('mesh')
    left = [f'SCREEN_AUX_L{i}' for i in range(21) if 'mesh' in N[ix[f'SCREEN_AUX_L{i}']]]; xml += [emis(n, SCREEN) for n in left]; print('windows given light', left)
    used = sorted({n['mesh'] for n in N if 'mesh' in n}); new = {a: b for b, a in enumerate(used)}; d['meshes'] = [d['meshes'][i] for i in used]
    for n in N:
        if 'mesh' in n: n['mesh'] = new[n['mesh']]
    end = '\t\t<Component ID="Dim_LT_MAP_L" Node="LT_MAP_L">'; assert X.count(end) == 1; X = X.replace(end, ''.join(xml) + end)
    g.save('pkg/' + F); open(f'pkg/{F}.xml', 'w', encoding='utf-8', newline='').write(X.replace('\n', NL)); print(len(xml), 'components added')
