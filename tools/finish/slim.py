# Takes the lightly simplified version (tools/make-lods.mjs, first level) of the parts rebuilt here, which had more points than they need. pkg/EMB120ER -> build/slim
import re
from gl import *
g=Gltf('pkg/EMB120ER');h=Gltf('build/lodout/EMB120ER');mn={m['name']:i for i,m in enumerate(g.d['materials'])};tot=0
for n in g.d['nodes']:
    if 'mesh' not in n or not re.match(r'ICE_EDGES|COVER_NAV|CABIN_BLACK|CABIN_WIN_(SEAL|REVEAL|PANE)|GEAR_(NOSE|MAIN_[LR])_(TYRES|HUBS|STEEL|STRUT)$|GEAR_WELL_MAIN_[LR]_STEEL|LDG_BOWL|WALL_NAV|FRAME_LDG|WALL_LDG',n['name']):continue
    p=g.d['meshes'][n['mesh']]['primitives'];q=h.prim(n['name'])
    if len(p)!=len(q):print('skip',n['name']);continue
    for a,b in zip(p,q):
        assert a['material']==b['material'];x=len(g.acc(a['attributes']['POSITION']));y=len(h.acc(b['attributes']['POSITION']))
        if y>.9*x:continue
        tot+=x-y;print(n['name'],x,y);A={}
        for k,v in b['attributes'].items():A[k]=g.add(np.ascontiguousarray(h.acc(v)),h.d['accessors'][v]['type'])
        a['attributes']=A;a['indices']=g.add(np.ascontiguousarray(h.acc(b['indices'])),'SCALAR',34963)
g.save('build/slim');print('saved',tot)
