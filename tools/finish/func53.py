"""Parts that were only drawn get their function: elevator trim wheels, emergency lights, yoke clocks, ELT switch, trim tabs of the ailerons and elevators.
python func53.py <model folder>      (the four outside models, the two of the cockpit, their .xml, and systems.cfg beside the folder, changed in place; a second run changes nothing)
The clock and the ELT are run by instruments/src/units (aux-page.ts, overhead-sys.ts), the emergency lights by overhead-sys.ts: L:EMB120_EMLT_LIT."""
import copy, os, re, sys, numpy as np
from aft_mesh import *
DIR = sys.argv[1]; A = lambda *x: np.array(x, float); D2 = np.pi / 180
FR = 100 / 24   # the last key of an animation of 100 frames

# ---- helpers
def anim(m, name, val):
    V = f32(val); t = f32(np.linspace(0, FR, len(V))[:, None]); i = m.g.add(t, 'SCALAR', None); m.d['accessors'][i]['min'], m.d['accessors'][i]['max'] = [0.0], [float(t.max())]
    m.d.setdefault('animations', []).append({'name': name, 'channels': [{'sampler': 0, 'target': {'node': m.ix[name], 'path': 'rotation'}}], 'samplers': [{'input': i, 'output': m.g.add(V, 'VEC4', None), 'interpolation': 'LINEAR'}]})
def quat(axis, deg): a = np.asarray(deg, float)[:, None] * D2 / 2; return np.c_[np.sin(a) * unit(A(*axis))[None], np.cos(a)]
def mat(m, name, **k):   # material of that name, made when missing
    for i, q in enumerate(m.d['materials']):
        if q['name'] == name: return i
    m.d['materials'].append({'name': name, **k}); return len(m.d['materials']) - 1
def part(m, p, keep, off=(0, 0, 0), material=None):   # those triangles of a primitive as a new one, moved by -off
    I = m.tri(p)[keep]; u, J = np.unique(I, return_inverse=True); a = {}
    for k, i in p['attributes'].items():
        v = np.ascontiguousarray(np.array(m.g.acc(i))[u]); v = f32(v - np.array(off)) if k == 'POSITION' else v; q = m.d['accessors'][i]; assert v.dtype == np.float32, k; a[k] = m.g.add(v, q['type'])
    return {'attributes': a, 'indices': m.g.add(np.ascontiguousarray(J.reshape(-1, 1), np.uint16 if len(u) < 65536 else np.uint32), 'SCALAR', 34963), 'material': p['material'] if material is None else material, 'mode': 4}
def take(m, node, pick, off, material=None):   # cuts the picked triangles out of a node; returns them as primitives
    out, left = [], []
    for k, p in enumerate(m.prims(node)):
        P = m.get(p, 'POSITION'); s = pick(k, P, m.tri(p), p)
        if not s.any(): left.append(p); continue
        out.append(part(m, p, s, off, material))
        if not s.all(): left.append(part(m, p, ~s))
    m.d['meshes'][m.N[m.ix[node]]['mesh']]['primitives'] = left; return out
def box(c, h, B=np.eye(3)):   # P, N, I of a box, half sizes h along the rows of B
    P, N, I = [], [], []
    for k in range(3):
        for s in (1, -1):
            i, j = (k + 1) % 3, (k + 2) % 3; q = [A(0, 0, 0) for _ in range(4)]
            for v, (a, b) in zip(q, ((-1, -1), (1, -1), (1, 1), (-1, 1))): v[k], v[i], v[j] = s * h[k], a * h[i], b * h[j]
            o = len(P); P += q; n = A(0, 0, 0); n[k] = s; N += [n] * 4; I += [[o, o + 1, o + 2], [o, o + 2, o + 3]] if s > 0 else [[o, o + 2, o + 1], [o, o + 3, o + 2]]
    R = np.array(P) @ B + np.asarray(c, float); I = np.array(I); I = I if np.linalg.det(B) > 0 else I[:, ::-1]; return R, np.array(N) @ B, I
def add(m, name, material, geo, parent=None, at=None, col=None):
    P, N, I = geo; return m.set(name, [m.prim(material, P, N, I, P[:, :2] / .05, None, col)], parent, at)
def disc(c, r, n, B, k=20):   # flat round face, normal B[2]
    t = np.arange(k) * 2 * np.pi / k; P = np.concatenate([[np.zeros(2)], np.c_[np.cos(t), np.sin(t)] * r]); P = np.c_[P, np.zeros(k + 1)] @ B + c; I = np.array([[0, i + 1, (i + 1) % k + 1] for i in range(k)]); I = I if np.linalg.det(B) > 0 else I[:, ::-1]; return P, np.tile(B[2], (k + 1, 1)), I
def join(L):
    o = 0; P, N, I = [], [], []
    for p, n, i in L: P.append(p); N.append(n); I.append(i + o); o += len(p)
    return tuple(map(np.concatenate, (P, N, I)))
_a = [(.5 + .5 * np.sin(t * D2), .5 + .5 * np.cos(t * D2)) for t in range(0, 361, 30)]
FONT = {'R': [[(0, 0), (0, 1), (.6, 1), (.9, .78), (.6, .52), (0, .52)], [(.5, .52), (.95, 0)]], 'S': [[(.95, .85), (.7, 1), (.25, 1), (.05, .77), (.25, .55), (.75, .47), (.95, .24), (.75, 0), (.25, 0), (.03, .15)]], 'T': [[(0, 1), (1, 1)], [(.5, 1), (.5, 0)]], 'P': [[(0, 0), (0, 1), (.65, 1), (.93, .75), (.65, .48), (0, .48)]],
    'M': [[(0, 0), (0, 1), (.5, .3), (1, 1), (1, 0)]], 'O': [_a], 'D': [[(0, 0), (0, 1), (.5, 1), (.9, .75), (.9, .25), (.5, 0), (0, 0)]], 'E': [[(.9, 1), (0, 1), (0, 0), (.9, 0)], [(0, .52), (.75, .52)]], '/': [[(0, -.05), (.8, 1.05)]], 'N': [[(0, 0), (0, 1), (.9, 0), (.9, 1)]], 'A': [[(0, 0), (.5, 1), (1, 0)], [(.2, .38), (.8, .38)]]}
def words(t, c, h, B, w=.16):   # painted letters: centre, height, frame (right, up, out)
    L = []; adv = .95 * h; x0 = -(len(t) * adv - .30 * h) / 2
    for i, ch in enumerate(t):
        for s in FONT[ch]:
            Q = np.array(s, float) * [.65 * h, h] + [x0 + i * adv, -h / 2]
            for a, b in zip(Q[:-1], Q[1:]): d = (b - a) / np.linalg.norm(b - a); e = A(-d[1], d[0]) * w * h / 2; a, b = a - d * w * h / 3, b + d * w * h / 3; q = np.array([a - e, b - e, b + e, a + e]); I = np.array([[0, 1, 2], [0, 2, 3]]); L.append((np.c_[q, np.zeros(4)] @ B + c, np.tile(B[2], (4, 1)), I if np.linalg.det(B) > 0 else I[:, ::-1]))
    return join(L)
def comp(id_, node, body): return f'\t\t<Component ID="{id_}" Node="{node}">\n{body}\n\t\t</Component>\n'
esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
def x_anim(node, code, lag=None): return comp('Fn_' + node, node, f'\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">\n\t\t\t\t<ANIM_NAME>{node}</ANIM_NAME>\n\t\t\t\t<ANIM_CODE>{esc(code)}</ANIM_CODE>\n\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>\n' + (f'\t\t\t\t<ANIM_LAG>{lag}</ANIM_LAG>\n' if lag else '') + '\t\t\t</UseTemplate>')
def x_click(node, tip, code, snd): return comp(node, node, f'\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<TOOLTIPID>{tip}</TOOLTIPID>\n\t\t\t\t<TOOLTIP_TITLE>{tip}</TOOLTIP_TITLE>\n\t\t\t\t<LEFT_SINGLE_CODE>{esc(f"{snd} (>L:EMB120_SND_CLK, number) " + code)}</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>')
def x_glow(node, code): return comp('Fn_' + node, node, f'\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">\n\t\t\t\t<EMISSIVE_CODE>{esc(code)}</EMISSIVE_CODE>\n\t\t\t</UseTemplate>')
def insert(file, before, text):   # components, once
    x = open(file, encoding='utf-8', newline='').read(); nl = '\r\n' if '\r\n' in x else '\n'
    for c in re.findall(r'\t\t<Component .*?\n\t\t</Component>\n', text, re.S):
        i = re.search(r'ID="([^"]+)"', c)[1]; c = c.replace('\n', nl); old = re.search(r'\t\t<Component ID="' + re.escape(i) + r'".*?</Component>\r?\n', x, re.S)
        if old: x = x[:old.start()] + c + x[old.end():]
        else: k = x.index(before); x = x[:k] + c + x[k:]
    return x
def save(file, x): open(file, 'w', encoding='utf-8', newline='').write(x)
LIT = '(L:EMB120_EMLT_LIT, bool)'

# ---- cockpit
def wheels(m):
    """The two big wheels at the sides of the pedestal leave it and turn together: four turns over the whole range of the sim's trim [EST]."""
    cy, cz, R = -.2529, 5.1258, .1678; hb = mat(m, 'EMB120_CkHitbox')
    # the cockpit was made taller once, more in some places than in others: the wheels are ovals. The ring at the edge of the wheel tells where each height belongs; round again, with the top where it is
    q = m.get(m.prims('CK_PEDESTAL')[1], 'POSITION'); q = np.unique(q[abs(q[:, 0] - .217) < .0008].round(5)[:, 1:], axis=0); q = q[abs(q[:, 1] - cz) < .162]; q = q[np.argsort(q[:, 0])]; y0 = q[:, 0]; y1 = np.sqrt(R * R - (q[:, 1] - cz) ** 2) * np.where(y0 < -.265, -1, 1); y0, i = np.unique(y0, return_index=True); y1 = y1[i]
    k = (y1[-1] - y1[-6]) / (y0[-1] - y0[-6]); y0 = np.r_[y0[0] - .1, y0, y0[-1] + .1]; y1 = np.r_[y1[0] - .1 * k, y1, y1[-1] + .1 * k]; Y = lambda y: np.interp(y, y0, y1); dY = lambda y: (Y(y + .004) - Y(y - .004)) / .008
    for t, sg in (('L', 1), ('R', -1)):
        def pick(k, P, I, p):
            X, r = P[:, 0] * sg, np.hypot(Y(P[:, 1]), P[:, 2] - cz); return ((X[I] > .1865) & (r[I] < .1760)).all(1)
        n = f'TRIM_WHEEL_{t}'; ps = take(m, 'CK_PEDESTAL', pick, (0, 0, cz))
        for p in ps: a = p['attributes']; v, n_ = m.get(p, 'POSITION'), m.get(p, 'NORMAL'); a['NORMAL'] = m.g.add(f32(unit(n_ / np.c_[np.ones(len(v)), dY(v[:, 1]), np.ones(len(v))])), 'VEC3'); v[:, 1] = Y(v[:, 1]); a['POSITION'] = m.g.add(f32(v), 'VEC3'); r = np.hypot(*m.get(p, 'POSITION')[:, 1:].T); print('   radius up to', r.max().round(4))
        m.set(n, ps, None, (0, cy, cz)); print('  ', n, [m.d['accessors'][p['indices']]['count'] // 3 for p in ps]); anim(m, n, quat((1, 0, 0), np.linspace(720, -720, 73)))
        # click zone: the rim from the front round the top to the back, outside of the wheel; it stands still
        th = np.linspace(-115, 115, 24) * D2; R = .1785; x0, x1 = sg * .1880, sg * .2215; c, d = np.cos(th), np.sin(th); G = lambda x, r: np.stack([np.full(24, x), r * c, r * d], 1)
        add(m, f'TRIM_WHEEL_{t}_HIT', hb, build([(np.stack([G(x0, R), G(x1, R)]), 'x', 0, (0, 1, 0)), (np.stack([G(x1, R), G(x1, R - .045)]), 'x', 1, (sg, 0, 0))])[:3], None, (0, cy, cz))
WHEEL = lambda t: comp(f'TrimWheel{t}Hit', f'TRIM_WHEEL_{t}_HIT', '\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_WheelLeftDrag_Axis">\n\t\t\t\t<TOOLTIPID>ELEVATOR TRIM</TOOLTIPID>\n\t\t\t\t<TOOLTIP_TITLE>ELEVATOR TRIM</TOOLTIP_TITLE>\n\t\t\t\t<AXIS>Y</AXIS>\n\t\t\t\t<DOWN_CODE></DOWN_CODE>\n\t\t\t\t<DRAG_CODE></DRAG_CODE>\n\t\t\t\t<POSITIVE_AXIS_CODE>(&gt;K:ELEV_TRIM_DN)</POSITIVE_AXIS_CODE>\n\t\t\t\t<NEGATIVE_AXIS_CODE>(&gt;K:ELEV_TRIM_UP)</NEGATIVE_AXIS_CODE>\n\t\t\t</UseTemplate>')

def elt(m):
    """ELT on the main panel: the red guard opens upwards, ON / ARM switch under it, red light that is on while the set transmits."""
    Bp = np.stack([A(-1, 0, 0), A(0, .97814, .20794), A(0, .20794, -.97814)]); hinge = A(-.2, .1512, 5.4985); hb = mat(m, 'EMB120_CkHitbox')
    def pick(k, P, I, p):
        if 'COLOR_0' not in p['attributes']: return np.zeros(len(I), bool)
        X = P[I]; q = X.mean(1); s = (X[..., 0] > -.2058).all(1) & (X[..., 0] < -.1942).all(1) & (X[..., 1] > .1235).all(1) & (X[..., 1] < .1518).all(1) & (X[..., 2] < 5.5016).all(1); c = m.get(p, 'COLOR_0')[I].mean(1); red = c[:, 0] > .3; dot = (X[..., 2] < 5.4840).all(1); return s & (red & (c[:, 1] < .1) | dot)
    ps = take(m, 'CK_MAIN_PANEL', pick, hinge); print('  ELT guard', [m.d['accessors'][p['indices']]['count'] // 3 for p in ps]); m.set('ELT_LID', ps, None, hinge); anim(m, 'ELT_LID', quat((1, 0, 0), [0, 50, 100]))
    lid = m.ix['ELT_LID']; base = A(-.2, .1370, 5.5018); L = lambda u, v, w: base + A(u, v, w) @ Bp
    add(m, 'ELT_LID_HIT', hb, box(A(-.2, .1378, 5.4920) - hinge, (.0075, .0155, .0125), Bp), lid)
    src = [dict(p, attributes=dict(p['attributes'])) for p in m.prims('RM_SW_E_MESH')]
    for p in src: p['attributes']['POSITION'] = m.g.add(f32(m.get(p, 'POSITION') * .62), 'VEC3')
    m.set('ELT_SW', src, None, L(0, 0, .0040)); anim(m, 'ELT_SW', quat((1, 0, 0), [-17, 17])); add(m, 'ELT_SW_HIT', hb, box(L(0, 0, .010), (.0062, .0130, .0075), Bp))
    white = mat(m, 'EMB120_CkDotWhite'); add(m, 'ELT_WORDS', white, join([words('ON', L(0, .0122, .00915), .0024, Bp), words('ARM', L(0, -.0118, .00915), .0024, Bp)]))
    # the light, under the text of the placard: round lens in a dark ring
    c = L(-.0, 0, 0) + A(.035, -.0255, .0005) @ Bp; lamp = mat(m, 'EMB120_CkEltLamp', pbrMetallicRoughness={'baseColorFactor': [.17, .012, .010, 1], 'metallicFactor': 0, 'roughnessFactor': .22}, emissiveFactor=[1, .06, .03]); ring = mat(m, 'EMB120_CkOnLamp', pbrMetallicRoughness={'baseColorFactor': [.016, .016, .017, 1], 'metallicFactor': 0, 'roughnessFactor': .5})
    t = np.arange(25) * 2 * np.pi / 24; K = lambda r, w: np.c_[r * np.cos(t), r * np.sin(t), np.full(25, w)] @ Bp + c; add(m, 'ELT_LAMP', lamp, build([(np.stack([K(.0033, .0010), K(.0027, .0026), K(.0014, .0034), K(.0001, .0036)]), 'x', 0, Bp[2])])[:3]); g = [build([(np.stack([K(.0044, -.002), K(.0044, .0016)]), 'x', 0, (0, 0, 0)), (np.stack([K(.0044, .0016), K(.0032, .0018)]), 'x', 1, Bp[2])])[:3]]; add(m, 'ELT_LAMP_RING', ring, g[0])

def clock(m, lod):
    """Yoke clocks: click zones and legends for RST, ST/SP and MODE, and a window of its own for the right-hand one."""
    p = m.prims('SCREEN_AUX_CHR_R')[0]; uv = m.get(p, 'TEXCOORD_0'); W, H = 2080., 2752.; x0, y0 = uv[:, 0].max() - 160 / W, uv[:, 1].min(); old, new = (864, 320, 160, 64), (916, 518, 107, 43)   # places of both on the page AUX: auxmap.ts
    if abs(uv[:, 0].max() - uv[:, 0].min() - 160 / W) < 1e-4:
        s = (uv - [uv[:, 0].min(), uv[:, 1].min()]) * [W, H] / old[2:]; ax, ay = uv[:, 0].min() * W - old[0], uv[:, 1].min() * H - old[1]; q = np.c_[(ax + new[0] + s[:, 0] * new[2]) / W, (ay + new[1] + s[:, 1] * new[3]) / H]; p['attributes']['TEXCOORD_0'] = m.g.add(f32(q), 'VEC2'); print('  clock window', q.min(0).round(4), q.max(0).round(4))
    if lod: return
    B = np.stack([A(-1, 0, 0), A(0, .853, .5218), A(0, .5218, -.853)]); at = lambda u, v, w: A(0, .121823, .033698) + A(u, v, w) @ B; hb, white = mat(m, 'EMB120_CkHitbox'), mat(m, 'EMB120_CkDotWhite')
    for t in 'LR':
        y = m.ix[f'YOKE_WHEEL_{t}']
        for k, u, v in (('RST', -.0295, .0085), ('STSP', -.0295, -.0130), ('MODE', .0285, -.0130)): add(m, f'YK_{t}_CHR_{k}', hb, box(A(0, 0, 0), (.0062, .0062, .004), B), y, at(u, v, .0330))
        add(m, f'YK_{t}_CHR_WORDS', white, join([words('RST', at(-.0295, .0028, .02925), .0020, B), words('ST/SP', at(-.0288, -.0190, .02925), .0019, B), words('MODE', at(.0285, -.0190, .02925), .0020, B)]), y)
def clock_xml():
    o = ''
    for t in 'LR':
        v = lambda k: f'(L:EMB120_CHR_{k}_{t}, number)'; w = lambda k: f'(>L:EMB120_CHR_{k}_{t}, number)'; now = '(E:SIMULATION TIME, second)'
        o += x_click(f'YK_{t}_CHR_MODE', 'CLOCK MODE (CLOCK / TIMER)', f'{v("M")} 0 == {w("M")}', 2)
        o += x_click(f'YK_{t}_CHR_RST', 'TIMER RESET', f'{v("M")} 0 > if{{ 0 {w("ACC")} 0 {w("RUN")} }}', 2)
        o += x_click(f'YK_{t}_CHR_STSP', 'TIMER START / STOP, DATE', f'{v("M")} 0 == if{{ {now} {w("DT")} }} els{{ {v("RUN")} 0 > if{{ {v("ACC")} {now} {v("T0")} - + {w("ACC")} 0 {w("RUN")} }} els{{ {now} {w("T0")} 1 {w("RUN")} }} }}', 2)
    return o

# ---- outside
def split(T, d):   # triangles (n, 3, k) cut by the plane d(P) = 0: those with d > 0, the others, and the points of the cut
    D = d(T[..., :3]); D = np.where(abs(D) < 2e-5, 0, D); ins, out, cut = [], [], []
    for t, e in zip(T, D):
        cut += [t[i] for i in range(3) if e[i] == 0]
        if (e >= 0).all(): ins.append(t); continue
        if (e <= 0).all(): out.append(t); continue
        a, b = [], []
        for i in range(3):
            j = (i + 1) % 3
            if e[i] >= 0: a.append(t[i])
            if e[i] <= 0: b.append(t[i])
            if e[i] * e[j] < 0: q = t[i] + (t[j] - t[i]) * e[i] / (e[i] - e[j]); a.append(q); b.append(q); cut.append(q)
        for poly, L in ((a, ins), (b, out)): L += [np.array([poly[0], poly[k], poly[k + 1]]) for k in range(1, len(poly) - 1)]
    return np.array(ins).reshape(-1, 3, T.shape[2]), np.array(out).reshape(-1, 3, T.shape[2]), np.array(cut).reshape(-1, T.shape[2])
def section(C, u, a, b, k=14):   # upper and lower edge of a cut, over the coordinate u from a to b
    n = C[:, 4]; g = np.linspace(a, b, k); r = []
    for s in (n > 0, n < 0): q = C[s]; q = q[np.argsort(q[:, u])]; r.append(np.stack([np.interp(g, q[:, u], q[:, i]) for i in range(3)], 1))
    return r
def tabs(m, lod):
    """Trim tabs cut out of the elevators and the ailerons at the joints drawn there; each hangs on its control and turns on the joint."""
    import aft_tail as tail, aft_wing as wing
    for ctl, f, x0, x1, k, lim in (('ELEVATOR', tail, .150, 1.260, .50, 15), ('AILERON', wing, 6.800, 8.480, .70, 12)):   # deflection [EST]
        for s, t in ((1, 'L'), (-1, 'R')):
            node = f'{ctl}_{t}_MESH'; o = m.world(m.ix[node]); p = m.prims(node)[0]; I = m.tri(p); V = np.concatenate([m.get(p, q) for q in ('POSITION', 'NORMAL', 'TANGENT', 'TEXCOORD_0')], 1); V[:, :3] += o; T = V[I]
            z = [float(f.HL(np.float64(x)) + (f.TE(np.float64(x)) - f.HL(np.float64(x))) * k) for x in (x0, x1)]; sl = (z[1] - z[0]) / (x1 - x0); joint = lambda P: z[0] + sl * (P[..., 0] * s - x0) - P[..., 2]
            a, r1, c1 = split(T, joint); a, r2, c2 = split(a, lambda P: P[..., 0] * s - x0); a, r3, c3 = split(a, lambda P: x1 - P[..., 0] * s); rest = np.concatenate([r1, r2, r3])
            up, lo = section(c1, 0, *(sorted((s * x0, s * x1)))); caps = [(up, lo, A(0, 0, 1))]
            for c, x in ((c2, x0), (c3, x1)): te = c[:, 2].min(); u_, l_ = section(c, 2, te, c[:, 2].max()); caps.append((u_, l_, A(s if x == x1 else -s, 0, 0)))
            e = [up[0] * .5 + lo[0] * .5, up[-1] * .5 + lo[-1] * .5]; e = e if s > 0 else e[::-1]; c0 = (e[0] + e[1]) / 2; ax = unit(e[1] - e[0]) * s   # always towards the left wing
            def put(T, off, caps, sg):
                V = T.reshape(-1, T.shape[2]); u, J = np.unique(V.round(6), axis=0, return_inverse=True); J = J.reshape(-1, 3); J = J[(J[:, 0] != J[:, 1]) & (J[:, 1] != J[:, 2]) & (J[:, 0] != J[:, 2])]; a = {'POSITION': m.g.add(f32(u[:, :3] - off), 'VEC3'), 'NORMAL': m.g.add(f32(unit(u[:, 3:6])), 'VEC3'), 'TANGENT': m.g.add(f32(np.c_[unit(u[:, 6:9]), np.sign(u[:, 9])]), 'VEC4'), 'TEXCOORD_0': m.g.add(f32(u[:, 10:12]), 'VEC2')}
                ps = [{'attributes': a, 'indices': m.g.add(np.ascontiguousarray(J.reshape(-1, 1), np.uint16), 'SCALAR', 34963), 'material': p['material'], 'mode': 4}]; g = [build([(np.stack([U - off, L - off]), 'x', 0, n * sg)])[:3] for U, L, n in caps]; P, N, K = join(g); ps.append(m.prim(next(i for i, q in enumerate(m.d['materials']) if q['name'] == 'EMB120_PaintGloss_02'), P, N, K, P[:, [0, 2]] * 2.6, None, (1, 1, 1), 1.)); return ps
            n = f'TAB_{ctl[:2]}_{t}'; par = m.ix[f'{ctl}_{t}']; m.d['meshes'][m.N[m.ix[node]]['mesh']]['primitives'] = put(rest, o, caps, -1); m.set(n, put(a, c0, caps, 1), par, c0 - m.world(par)); anim(m, n, quat(ax, np.linspace(-lim, lim, 5))); print(f'  {n}: {len(a)} triangles, the control keeps {len(rest)}; hinge', c0.round(3), 'axis', ax.round(3))
# turned by a positive angle about an axis towards the left wing the trailing edge goes up: checked in tabs_way()
def tabs_way():
    q = quat((1, 0, 0), [15])[0]; v = A(0, 0, -1); w = v + 2 * np.cross(q[:3], np.cross(q[:3], v) + q[3] * v); return w[1] > 0

def lights(m, lod):
    """Emergency lights: lenses behind the wing fillets, exit signs, ceiling lights and the dotted line along the aisle floor."""
    lens = next(i for i, q in enumerate(m.d['materials']) if q['name'] == 'EMB120_LampLens') if any(q['name'] == 'EMB120_LampLens' for q in m.d['materials']) else mat(m, 'EMB120_LampLens', pbrMetallicRoughness={'baseColorFactor': [.5, .54, .54, 1], 'metallicFactor': .85, 'roughnessFactor': .2}, emissiveFactor=[1, .94, .8], doubleSided=True)
    for n in ('LENS_EMERG_L', 'LENS_EMERG_R', 'LENS_EMERG2_L', 'LENS_EMERG2_R'):
        if n in m.ix and 'mesh' in m.N[m.ix[n]]:
            for p in m.prims(n): p['material'] = lens
    if 'CABIN_PRINTS' in m.ix and 'mesh' in m.N[m.ix['CABIN_PRINTS']]:
        p0 = m.prims('CABIN_PRINTS')[0]; b = copy.deepcopy(m.d['materials'][p0['material']]); b['name'] = 'EMB120_ExitSign'; b['emissiveTexture'] = dict(b['pbrMetallicRoughness']['baseColorTexture']); b['emissiveFactor'] = [1, 1, 1]; sign = mat(m, b.pop('name'), **b)
        def pick(k, P, I, p): return (m.get(p, 'TEXCOORD_0')[I][..., 0] < .150).all(1)
        ps = take(m, 'CABIN_PRINTS', pick, (0, 0, 0), sign); q = ps[0]; P = m.get(q, 'POSITION'); I = m.tri(q); door = part(m, q, ((P[I][..., 0] > .40) & (P[I][..., 0] < .47)).all(1), (0, 0, -2.76)); m.set('EMLT_SIGNS', ps + [door]); print('  exit signs', [m.d['accessors'][p['indices']]['count'] // 3 for p in ps + [door]])   # one more over the aisle by the entry door
    if lod < 2 and 'CABIN_CEIL' in m.ix:
        glow = mat(m, 'EMB120_EmergLens', pbrMetallicRoughness={'baseColorFactor': [.62, .62, .58, 1], 'metallicFactor': 0, 'roughnessFactor': .35}, emissiveFactor=[1, .95, .84], doubleSided=True); L = []; dn = np.stack([A(1, 0, 0), A(0, 0, 1), A(0, -1, 0)]); p = m.prims('CABIN_CEIL')[0]; P = m.get(p, 'POSITION'); y = float(P[abs(P[:, 0]) < .25][:, 1].min()); print('  ceiling at', round(y, 3))
        for z in (2.95, 1.60, .24, -1.10, -2.40): L.append(box(A(.235, y - .006, z), (.035, .005, .085)))
        z, k = 3.10, 0; up = 0
        while z > -3.45: near = min(abs(z - 3.1), abs(z - .24)); L.append(box(A(-.045, -.579, z), (.011, .003, .032))); z -= .14 if near < .75 else .36
        P, N, I = join(L); m.set('EMLT_CABIN', [m.prim(glow, P, N, I, P[:, [0, 2]] * 2, None, None, 1.)])

EXT_XML = ''.join(x_glow(f'LENS_EMERG{k}_{t}', f'{LIT} 7 *') for k in ('', '2') for t in 'LR') + x_glow('EMLT_SIGNS', f'{LIT} 1.6 *') + x_glow('EMLT_CABIN', f'{LIT} 7 *') + \
    ''.join(x_anim(f'TAB_EL_{t}', '(A:ELEVATOR TRIM PCT, percent) -1 * 100 + 2 / 0 max 100 min', 100) for t in 'LR') + x_anim('TAB_AI_L', '(A:AILERON TRIM PCT, percent) 100 + 2 / 0 max 100 min', 100) + x_anim('TAB_AI_R', '(A:AILERON TRIM PCT, percent) -1 * 100 + 2 / 0 max 100 min', 100)
CIRCUIT = 59   # after the last one of make-cfgs.mjs
INT_XML = ''.join(x_anim(f'TRIM_WHEEL_{t}', '(A:ELEVATOR TRIM PCT, percent) 100 + 2 / 0 max 100 min', 300) + WHEEL(t) for t in 'LR') + clock_xml() + \
    x_anim('ELT_LID', '(L:EMB120_ELT_LID, bool) 100 *', 300) + x_click('ELT_LID_HIT', 'ELT GUARD', '(L:EMB120_ELT_LID, bool) if{ 0 (>L:EMB120_SW_ELT, number) } (L:EMB120_ELT_LID, bool) ! (>L:EMB120_ELT_LID, bool)', 4) + \
    x_anim('ELT_SW', '(L:EMB120_SW_ELT, number) 100 *', 600) + x_click('ELT_SW_HIT', 'ELT ON / ARM', '(L:EMB120_ELT_LID, bool) if{ (L:EMB120_SW_ELT, number) 0 == (>L:EMB120_SW_ELT, number) } els{ 1 (>L:EMB120_ELT_LID, bool) }', 1) + x_glow('ELT_LAMP', '(L:EMB120_ELT_TX, bool) 4 *') + \
    comp('EmergLights', 'TRIM_WHEEL_L', '\t\t\t<UseTemplate Name="ASOBO_GT_Update">\n\t\t\t\t<FREQUENCY>4</FREQUENCY>\n\t\t\t\t<UPDATE_CODE>' + esc(f'(L:EMB120_ELEC_READY, bool) (A:CIRCUIT SWITCH ON:{CIRCUIT}, bool) {LIT} != and if{{ {CIRCUIT} (>K:ELECTRICAL_CIRCUIT_TOGGLE) }}') + '</UPDATE_CODE>\n\t\t\t</UseTemplate>')

def cfg(f):
    """Real light of the emergency lights: circuit on the hot battery bus, switched by EmergLights; places as the lenses of the model."""
    x = open(f, encoding='utf-8', newline='').read()
    if 'EMB120_LIGHT_EMERG' in x: return
    nl = '\r\n' if '\r\n' in x else '\n'; n = max(int(k) for k in re.findall(r'^lightdef\.(\d+)', x, re.M)) + 1; assert max(int(k) for k in re.findall(r'^circuit\.(\d+)', x, re.M)) == CIRCUIT - 1
    ft = lambda p: f'{p[0] * 3.28084 - 27.84:.2f}, {p[1] * 3.28084:.2f}, {p[2] * 3.28084:.2f}'; L = []   # forward, right, up
    for s in (-1, 1): L += [((-2.15, s * 1.17, -.71), f'50,0,{s * -115}', 'EMERG'), ((-1.27, s * 1.14, -.38), f'18,0,{s * -60}', 'EMERG')]
    for z in (2.95, .24, -2.40): L.append(((z, -.235, 1.05), '90,0,0', 'EMERG_CABIN'))
    i = [q for q in re.finditer(r'^lightdef\.\d+.*$', x, re.M)][-1].end(); i = i - 1 if x[i - 1] == '\r' else i; x = x[:i] + ''.join(f'{nl}lightdef.{n + k} = Type:4#Index:9#LocalPosition:{ft(p)}#LocalRotation:{r}#EffectFile:EMB120_LIGHT_{e}#PotentiometerIndex:1' for k, (p, r, e) in enumerate(L)) + x[i:]
    c = re.search(r'^circuit\.58 .*?$', x, re.M); i = c.end(); i = i - 1 if x[i - 1] == '\r' else i; w = re.search(r'^circuit\.52 .*Power:([^#]+)#', x, re.M)[1]; a, b, v = map(float, w.split(',')); x = x[:i] + f'{nl}circuit.{CIRCUIT} = Type:CIRCUIT_LIGHT_PANEL:9#Connections:bus.8#Power:{a * 3:.2f},{b * 3:.1f},17#Name:LIGHT_PANEL_9' + x[i:]; save(f, x); print('  systems.cfg:', len(L), 'lights, circuit', CIRCUIT)

if __name__ == '__main__':
    assert tabs_way()
    for lod, x in enumerate(('', '_LOD1', '_LOD2', '_LOD3')):
        f = f'{DIR}/EMB120ER{x}'; m = Model(f); print(f)
        if any(n in m.ix for n in ('EMLT_SIGNS', 'TAB_EL_L')) or lod == 2 and any(m.d['materials'][p['material']]['name'] == 'EMB120_LampLens' for n in ('LENS_EMERG_L',) if n in m.ix and 'mesh' in m.N[m.ix[n]] for p in m.prims(n)): print('  done before'); continue
        if lod < 2: tabs(m, lod)
        lights(m, lod); m.save(f)
    for lod, x in enumerate(('', '_LOD1')):
        f = f'{DIR}/EMB120ER_INTERIOR{x}'; m = Model(f); print(f)
        if lod == 0:
            if 'ELT_LID' in m.ix: print('  done before'); continue
            wheels(m); elt(m)
        clock(m, lod); m.save(f)
    f = f'{DIR}/EMB120ER.xml'; x = insert(f, '\t\t<Component ID="CabinGlowCEIL"', EXT_XML)
    x = re.sub(r'(<Component ID="CabinGlow\w+".*?<EMISSIVE_CODE>)(.*?)(</EMISSIVE_CODE>)', lambda q: q[0] if 'EMLT_LIT' in q[2] else f'{q[1]}{q[2]} {LIT} 0.12 * max{q[3]}', x, flags=re.S); save(f, x)
    f = f'{DIR}/EMB120ER_INTERIOR.xml'; save(f, insert(f, '\t\t<Component ID="ParkBrake"', INT_XML)); cfg(f'{DIR}/../systems.cfg')
