"""The simplified cockpit seen from outside (CKPROXY_*) gets the same move as the real one, in every detail level."""
import os,shutil,glob
import numpy as np
from gl import *
DY,DZ=.081,-.274
sm=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
for f in sorted(['pkg/EMB120ER.gltf']+glob.glob('build/lodout/EMB120ER_LOD?.gltf')):
    b=os.path.basename(f)[:-5];D=os.path.dirname(f)+'/'
    if 'INTERIOR' in b:continue
    for e in('.gltf','.bin'):
        if not os.path.exists('src/pre38/'+b+e):shutil.copy(D+b+e,'src/pre38/')
    g=Gltf('src/pre38/'+b);N=g.d['nodes'];ch={c:i for i,n in enumerate(N) for c in n.get('children',[])};k=[]
    for i,n in enumerate(N):
        if not n['name'].startswith('CKPROXY_') or any(q in n['name'] for q in('LINING','FLOOR','OVERHEAD','WINDOWS')):continue
        if i in ch and N[ch[i]]['name'].startswith('CKPROXY_'):continue
        if 'YOKE' in n['name'] or 'mesh' not in n:n['translation']=(np.array(n.get('translation',[0,0,0]))+[0,DY,DZ]).tolist();k.append(n['name']);continue
        assert 'rotation' not in n;o=np.array(n.get('translation',[0,0,0]))
        for q in g.d['meshes'][n['mesh']]['primitives']:
            V=g.acc(q['attributes']['POSITION'])[:,:3].astype(float)+o;s=np.where((np.abs(V[:,0])>.62)&(V[:,2]<5.62),sm((V[:,2]-4.44)/1.01),1.)
            if 'GLARESHIELD' in n['name']:s=s*(1-np.clip((V[:,2]-5.72)/.35,0,1))
            V[:,2]+=DZ*s;V[:,1]+=DY*s*sm((V[:,1]+.6)/.35);q['attributes']['POSITION']=g.add(np.asarray(V-o,np.float32),'VEC3')
        k.append(n['name'])
    g.save(D+b);print(b,len(k),k[:3])
