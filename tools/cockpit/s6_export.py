# Final interior glTF (LOD0 from the baked scene of s3_bake.py, LOD1 from the generator's own light build), written without Blender's
# exporter: node names, pivots and animations are taken from the glTF of make-cockpit.mjs, because EMB120ER_INTERIOR.xml refers to them.
# Every area becomes one node with one primitive per material. Output: _cockpit/out/*.gltf + .bin, textures referred to in _cockpit/textures.
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import json, re, struct
OUT = CK + 'out/'; os.makedirs(OUT, exist_ok=True)
LOD1_MIN, LOD1_RATIO = .018, .40   # LOD1: loose bits smaller than this (m) go, the rest is decimated by this ratio
SUF = re.compile(r'_(TEX|PAINT|GLOSS|METAL|CLOTH)$')


class Src:
    def __init__(s, name):
        s.d = json.load(open(W + f'_preview/{name}.gltf', encoding='utf8')); s.b = open(W + f'_preview/{name}.bin', 'rb').read()
        n = s.d['nodes']; par = {c: i for i, x in enumerate(n) for c in x.get('children', [])}; s.name = {x['name']: i for i, x in enumerate(n)}; s.par = par
        assert not any('rotation' in x or 'scale' in x for x in n), 'rest pose with a rotation: the export below only undoes translations'
        def w(i): t = np.array(n[i].get('translation', [0, 0, 0]), 'f8'); return t + w(par[i]) if i in par else t
        s.world = [w(i) for i in range(len(n))]
    def acc(s, i):
        a = s.d['accessors'][i]; v = s.d['bufferViews'][a['bufferView']]; k = dict(SCALAR=1, VEC3=3, VEC4=4)[a['type']]; assert a['componentType'] == 5126
        return np.frombuffer(s.b, '<f4', a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)


class Out:
    def __init__(s, name, src):
        s.n = name; s.src = src; s.bin = bytearray(); s.mi = {}; s.tris = {}
        s.d = dict(asset=dict(version='2.0', generator='EMB-120 cockpit (tools/cockpit/s6_export.py)', extensions=src.d['asset']['extensions']), extensionsUsed=['ASOBO_unique_id', 'ASOBO_normal_map_convention', 'ASOBO_tags'],
                   scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], textures=[], images=[], samplers=[{}], accessors=[], bufferViews=[], animations=[])
    def data(s, a, target=None):
        while len(s.bin) % 4: s.bin.append(0)
        v = dict(buffer=0, byteOffset=len(s.bin), byteLength=a.nbytes)
        if target: v['target'] = target
        s.bin += a.tobytes(); s.d['bufferViews'].append(v); return len(s.d['bufferViews']) - 1
    def acc(s, a, target=None, bounds=False):
        a = np.ascontiguousarray(a); t = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[1 if a.ndim == 1 else a.shape[1]]
        r = dict(bufferView=s.data(a, target), componentType={'f': 5126, 'H': 5123, 'I': 5125, 'L': 5125}[a.dtype.char], count=len(a), type=t)
        if bounds: m = a.reshape(len(a), -1); r['min'] = [float(x) for x in m.min(0)]; r['max'] = [float(x) for x in m.max(0)]
        s.d['accessors'].append(r); return len(s.d['accessors']) - 1
    def tex(s, name):
        uri = f'../textures/{name}.png'
        for i, x in enumerate(s.d['images']):
            if x['uri'] == uri: return dict(index=i)
        s.d['images'].append(dict(uri=uri)); s.d['textures'].append(dict(sampler=0, source=len(s.d['images']) - 1)); return dict(index=len(s.d['images']) - 1)
    def mat(s, n):
        if n in s.mi: return s.mi[n]
        pbr = {'EMB120_CkAtlas': 'COCKPIT', 'EMB120_CkKeys': 'COCKPIT', 'EMB120_CkParts': 'PARTS', 'EMB120_CkPartsClick': 'PARTS'}.get(n)
        if pbr: m = dict(name=n, doubleSided=True, pbrMetallicRoughness=dict(baseColorTexture=s.tex(f'EMB120_{pbr}_ALBD'), metallicRoughnessTexture=s.tex(f'EMB120_{pbr}_COMP'), metallicFactor=1, roughnessFactor=1), normalTexture=s.tex(f'EMB120_{pbr}_NORM'), occlusionTexture=s.tex(f'EMB120_{pbr}_COMP'))
        else:
            m = json.loads(json.dumps(next(x for x in s.src.d['materials'] if x['name'] == n)))
            if 'pbrMetallicRoughness' in m: m['pbrMetallicRoughness']['baseColorTexture'] = s.tex('EMB120_PALETTE')
        if n in ('EMB120_CkKeys', 'EMB120_CkPartsClick', 'EMB120_CkHitbox'): m['extensions'] = dict(ASOBO_tags=dict(tags=['Collision']))
        s.d['materials'].append(m); s.mi[n] = len(s.d['materials']) - 1; return s.mi[n]
    def node(s, name, t=(0, 0, 0), parent=None, prims=None):
        x = dict(name=name, translation=[float(v) for v in t], extensions=dict(ASOBO_unique_id=dict(id=name))); s.d['nodes'].append(x); i = len(s.d['nodes']) - 1
        if parent is None: s.d['scenes'][0]['nodes'].append(i)
        else: s.d['nodes'][parent].setdefault('children', []).append(i)
        if prims:
            P = []
            for mn, rows in sorted(prims.items()):
                r = np.concatenate(rows).astype('<f4'); r[:, :3] = np.round(r[:, :3], 6); r[:, 3:] = np.round(r[:, 3:], 4); r += 0.0
                u, inv = np.unique(np.ascontiguousarray(r).view(np.dtype((np.void, r.shape[1] * 4))).ravel(), return_inverse=True); v = u.view('<f4').reshape(-1, 12)
                f = inv.reshape(-1, 3); ok = (f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2]); f = f[ok].ravel().astype('<u2' if len(v) < 65535 else '<u4')
                # vertices in order of first use: what the index cache likes
                first = np.unique(f, return_index=True)[1]; order = f[np.sort(first)]; new = np.zeros(len(v), f.dtype); new[order] = np.arange(len(order)); v = v[order]; f = new[f]
                P.append(dict(attributes=dict(POSITION=s.acc(v[:, :3], 34962, True), NORMAL=s.acc(v[:, 3:6], 34962), TANGENT=s.acc(v[:, 6:10], 34962), TEXCOORD_0=s.acc(v[:, 10:12], 34962)), indices=s.acc(f, 34963), material=s.mat(mn), mode=4)); s.tris[mn] = s.tris.get(mn, 0) + len(f) // 3
            s.d['meshes'].append(dict(name=name, primitives=P)); x['mesh'] = len(s.d['meshes']) - 1
        return i
    def write(s):
        names = {x['name']: i for i, x in enumerate(s.d['nodes'])}
        for a in s.src.d.get('animations', []):
            ch, sm = [], []
            for c in a['channels']:
                q = a['samplers'][c['sampler']]; ch.append(dict(sampler=len(sm), target=dict(node=names[s.src.d['nodes'][c['target']['node']]['name']], path=c['target']['path'])))
                sm.append(dict(input=s.acc(s.src.acc(q['input']).ravel(), None, True), output=s.acc(s.src.acc(q['output'])), interpolation=q.get('interpolation', 'LINEAR')))
            s.d['animations'].append(dict(name=a['name'], channels=ch, samplers=sm))
        if not s.d['animations']: del s.d['animations']
        s.d['buffers'] = [dict(uri=s.n + '.bin', byteLength=len(s.bin))]; open(OUT + s.n + '.bin', 'wb').write(bytes(s.bin)); json.dump(s.d, open(OUT + s.n + '.gltf', 'w', encoding='utf8'), separators=(',', ':'))
        print('EXPORT', s.n, sum(s.tris.values()), 'tris', len(s.d['nodes']), 'nodes', sum(len(m['primitives']) for m in s.d['meshes']), 'primitives', round(len(s.bin) / 1e6, 1), 'MB', s.tris)


def rows(o):
    """Corner rows (position, normal, tangent + sign, uv; glTF axes) of every triangle, 3 a triangle, and the triangle's polygon."""
    me = o.data; me.calc_loop_triangles(); nl = len(me.loops); g = lambda c, k, n, t='f': (lambda a: (c.foreach_get(k, a), a)[1])(np.empty(n, t))
    me.calc_tangents(uvmap=me.uv_layers.active.name)
    v = g(me.vertices, 'co', len(me.vertices) * 3).reshape(-1, 3)[g(me.loops, 'vertex_index', nl, 'i')]; n = g(me.corner_normals, 'vector', nl * 3).reshape(-1, 3); t = g(me.loops, 'tangent', nl * 3).reshape(-1, 3); sg = g(me.loops, 'bitangent_sign', nl)
    uv = g(me.uv_layers.active.data, 'uv', nl * 2).reshape(-1, 2); y = lambda a: np.stack((a[:, 0], a[:, 2], -a[:, 1]), 1)
    tr = g(me.loop_triangles, 'loops', len(me.loop_triangles) * 3, 'i'); pl = g(me.loop_triangles, 'polygon_index', len(me.loop_triangles), 'i')
    R = np.concatenate((y(v), y(n), y(t), sg[:, None], np.stack((uv[:, 0], 1 - uv[:, 1]), 1)), 1)[tr]
    fn = np.cross(R[1::3, :3] - R[0::3, :3], R[2::3, :3] - R[0::3, :3]); fn = np.repeat(fn / np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None], 3, 0); bad = np.linalg.norm(R[:, 3:6], axis=1) < .5; R[bad, 3:6] = fn[bad]
    bad = np.linalg.norm(R[:, 6:9], axis=1) < .5; N = R[bad, 3:6]; a = np.where(np.abs(N[:, :1]) < .8, [[1., 0, 0]], [[0, 1., 0]]); c = np.cross(N, a); R[bad, 6:9] = c / np.maximum(np.linalg.norm(c, axis=1), 1e-9)[:, None]; R[R[:, 9] == 0, 9] = 1
    return R, pl


class Nose:
    """The hull under the windshields: the (smoothed) lining is kept behind it."""
    def __init__(s):
        d = json.load(open(W + '_preview/EMB120ER.gltf', encoding='utf8')); b = open(W + '_preview/EMB120ER.bin', 'rb').read(); p = d['meshes'][next(n for n in d['nodes'] if n['name'] == 'TRIPO_FUSELAGE')['mesh']]['primitives'][0]
        def a(i): q = d['accessors'][i]; v = d['bufferViews'][q['bufferView']]; return np.frombuffer(b, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[q['componentType']], q['count'] * dict(SCALAR=1, VEC3=3)[q['type']], v.get('byteOffset', 0) + q.get('byteOffset', 0))
        T = a(p['attributes']['POSITION']).reshape(-1, 3)[a(p['indices']).reshape(-1, 3)].astype('f8'); c = T.mean(1); s.T = T[(abs(c[:, 0]) < .45) & (c[:, 1] > .28) & (c[:, 1] < .65) & (c[:, 2] > 5.5)]
    def behind(s, r, gap=.008):
        n = 0; a, b, c = s.T[:, 0], s.T[:, 1], s.T[:, 2]; D = (b[:, 1] - c[:, 1]) * (a[:, 0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (a[:, 1] - c[:, 1]); D = np.where(abs(D) < 1e-12, 1e-12, D)
        for k in np.flatnonzero((abs(r[:, 0]) < .34) & (r[:, 1] > .37) & (r[:, 1] < .476) & (r[:, 2] > 5.7)):
            q = r[k]; u = ((b[:, 1] - c[:, 1]) * (q[0] - c[:, 0]) + (c[:, 0] - b[:, 0]) * (q[1] - c[:, 1])) / D; v = ((c[:, 1] - a[:, 1]) * (q[0] - c[:, 0]) + (a[:, 0] - c[:, 0]) * (q[1] - c[:, 1])) / D; m = (u >= 0) & (v >= 0) & (u + v <= 1)
            if m.any():
                z = (u * a[:, 2] + v * b[:, 2] + (1 - u - v) * c[:, 2])[m].min() - gap
                if q[2] > z: r[k, 2] = z; n += 1
        return n


def export(name, src, objs, srcs=None):
    out = Out(name, src); G_ = {}
    def add(node, mn, r): G_.setdefault(node, {}).setdefault(mn, []).append(r)
    for o in objs:
        if not len(o.data.polygons): continue
        r, pl = rows(o)
        if o.name == 'CK_PARTS':
            k = np.empty(len(o.data.polygons), 'i'); o.data.attributes['src'].data.foreach_get('value', k); k = k[pl]
            for i in np.unique(k):
                nm = SUF.sub('', srcs[i])
                matn = 'EMB120_CkPartsClick' if nm.startswith(('POWER_LEVER_', 'CONDITION_LEVER_', 'GEAR_LEVER', 'OH_', 'OV_', 'APU_SW_', 'RM_', 'FF_', 'CKPT_DOOR_MESH')) else 'EMB120_CkParts'
                add(nm, matn, r[np.repeat(k == i, 3)])
        else:
            key = o.name.startswith('FMC_KEY') and src.name.get(o.name) is not None
            add(o.name if key or o.name.startswith('SCREEN_') else SUF.sub('', o.name), o.data.materials[0].name, r)
    new = {}
    def place(i):   # nodes without a mesh: the pivots and the pilots' seats
        if i not in new: p = src.par.get(i); new[i] = out.node(src.d['nodes'][i]['name'], src.d['nodes'][i].get('translation', (0, 0, 0)), None if p is None else place(p))
        return new[i]
    for i, x in enumerate(src.d['nodes']):
        if 'mesh' not in x: place(i)
    nose = Nose(); print('LINING moved behind the new nose skin:', sum(nose.behind(r) for rs in G_['CK_LINING'].values() for r in rs), 'corners')
    for n, prims in G_.items():
        i = src.name.get(n); k = i if i is not None else next((src.name[n + s] for s in ('_PAINT', '_GLOSS', '_METAL', '_TEX', '_CLOTH') if n + s in src.name), None); p = src.par.get(k)
        t = np.zeros(3) if k is None else src.world[k]
        for rs in prims.values():
            for r in rs: r[:, :3] -= t
        out.node(n, (0, 0, 0) if k is None else src.d['nodes'][k].get('translation', (0, 0, 0)), None if p is None else place(p), prims)
    nn = [x['name'] for x in out.d['nodes']]; assert len(nn) == len(set(nn)), 'two nodes with one name (the package tool refuses the model): ' + str(sorted({x for x in nn if nn.count(x) > 1}))
    out.write()


if __name__ == '__main__' and 'lod1' not in sys.argv:
    bpy.ops.wm.open_mainfile(filepath=CK + 'blend/assembled.blend')
    export('EMB120ER_INTERIOR', Src('EMB120ER_INTERIOR'), [o for o in bpy.data.objects if o.type == 'MESH'], json.load(open(CK + 'blend/srcs.json')))
if __name__ == '__main__':
    reset(); bpy.ops.import_scene.gltf(filepath=W + '_preview/EMB120ER_INTERIOR_LOD1.gltf'); rest(); tot = 0
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith('SCREEN_')]:
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5) if not o.name.endswith('_TEX') else None; seen = set(); dead = []
        for v in bm.verts:   # loose bits by connected vertices
            if v in seen: continue
            st = [v]; isl = []; seen.add(v)
            while st:
                a = st.pop(); isl.append(a)
                for e in a.link_edges:
                    b = e.other_vert(a)
                    if b not in seen: seen.add(b); st.append(b)
            c = np.array([a.co for a in isl]); dead += isl if np.linalg.norm(c.max(0) - c.min(0)) < LOD1_MIN and not o.name.endswith('_TEX') else []
        bmesh.ops.delete(bm, geom=dead, context='VERTS'); bm.to_mesh(o.data); bm.free()
        if len(o.data.polygons) > 60 and not o.name.endswith('_TEX'): modify(o, 'DECIMATE', ratio=LOD1_RATIO)
        if not o.name.endswith('_TEX'): o.data.shade_smooth(); o.data.set_sharp_from_angle(angle=math.radians(40))
        modify(o, 'TRIANGULATE'); tot += len(o.data.polygons)
    print('LOD1', tot); export('EMB120ER_INTERIOR_LOD1', Src('EMB120ER_INTERIOR_LOD1'), [o for o in bpy.data.objects if o.type == 'MESH'])
