# Last pass before the SDK compiler: every node with its unique id, animation data without a vertex target, tangents wherever a relief sheet is used. Usage: python final.py <in> <out> (no extension)
import sys,collections
from gl import *
f32=lambda a:np.ascontiguousarray(a,np.float32)
def run(a,b):
    g=Gltf(a);d=g.d;ids=set();c=collections.Counter()
    for n in d['nodes']:
        q=n.setdefault('extensions',{}).setdefault('ASOBO_unique_id',{})
        if q.get('id') is None:q['id']=n['name'];c['ids']+=1
        assert q['id'] not in ids,q;ids.add(q['id'])
    from crew51 import crew;c['pilot seats']+=crew(d)
    names=collections.Counter(n['name'] for n in d['nodes']);assert max(names.values())==1,names.most_common(3)
    # 26/12: in the simulator the skin came out see-through with varnish + dirt + detail + rain. Back to the plain material that 0.8.29 flew with; rain only on windshield panes
    for m in d['materials']:
        e=m.get('extensions',{});k=['ASOBO_material_clear_coat_v2','ASOBO_material_dirt','ASOBO_material_detail_map','ASOBO_material_rain_options'] if m['name'].startswith('EMB120_Livery') else [] if 'ASOBO_material_windshield_v3' in e else ['ASOBO_material_rain_options']
        for x in k:
            if e.pop(x,None) is not None:c['effects dropped']+=1
        if not e:m.pop('extensions',None)
    for x in d.get('animations',[]):
        if x['name']=='SDK_WEAR':x.pop('extensions',None);x['samplers']=x['samplers'][:1]
    for i in d['images']:i.pop('name',None)
    import copy;flat={};no=set(json.load(open('norelief.json')))   # rivets and the like: the compiler splits their vertices for a relief nobody can see
    for n in d['nodes']:
        if n['name'] in no and 'mesh' in n:
            for p in d['meshes'][n['mesh']]['primitives']:
                m=d['materials'][p['material']]
                if 'normalTexture' in m or 'ASOBO_material_detail_map' in m.get('extensions',{}):
                    if p['material'] not in flat:q=copy.deepcopy(m);q.pop('normalTexture',None);q.get('extensions',{}).pop('ASOBO_material_detail_map',None);q['name']+='_flat';d['materials'].append(q);flat[p['material']]=len(d['materials'])-1
                    p['material']=flat[p['material']]
                p['attributes']={k:v for k,v in p['attributes'].items() if k!='TANGENT'};c['flat']+=1
                if 'TEXCOORD_0' in p['attributes'] and not __import__('re').match('EXHAUST_._(BAND|INNER)$|EXHAUST_.$|OIL_TANK|NACELLE_FAIRING',n['name']):p['attributes']['TEXCOORD_0']=g.add(f32(np.full((d['accessors'][p['attributes']['POSITION']]['count'],2),.37)),'VEC2')
    for m in d['meshes']:
        full=[p for p in m['primitives'] if len(g.acc(p['indices']))]
        if full and len(full)<len(m['primitives']):m['primitives']=full;c['empty dropped']+=1
        for p in m['primitives']:
            p.setdefault('mode',4);t=d['materials'][p['material']];rel='normalTexture' in t or 'ASOBO_material_detail_map' in t.get('extensions',{})
            for k in('POSITION',):
                A=g.acc(p['attributes'][k]);assert np.isfinite(A).all() and len(A);c['prims']+=1
            N=g.acc(p['attributes']['NORMAL']);assert np.isfinite(N).all()
            if 'TANGENT' in p['attributes']:assert np.isfinite(g.acc(p['attributes']['TANGENT'])).all()
            J=g.acc(p['indices']);assert J.max()<len(A) and len(J)%3==0,(m['name'],J.max(),len(A))
            assert len({d['accessors'][v]['count'] for v in p['attributes'].values()})==1,m['name']
            if rel and 'TANGENT' not in p['attributes'] and 'TEXCOORD_0' in p['attributes']:
                P,U=A.astype(float),g.acc(p['attributes']['TEXCOORD_0']).astype(float);T=J.reshape(-1,3).astype(int);e1,e2=P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]];a1,a2=U[T[:,1]]-U[T[:,0]],U[T[:,2]]-U[T[:,0]];s=np.sign(a1[:,0]*a2[:,1]-a2[:,0]*a1[:,1])[:,None];tt,bb=np.zeros_like(P),np.zeros_like(P)
                for i in range(3):np.add.at(tt,T[:,i],(e1*a2[:,1:]-e2*a1[:,1:])*s);np.add.at(bb,T[:,i],(e2*a1[:,:1]-e1*a2[:,:1])*s)
                n_=N.astype(float);tt-=n_*(tt*n_).sum(1,keepdims=True);z=np.linalg.norm(tt,axis=1)<1e-12;tt[z]=np.cross(n_[z],[.31,.9,.29]);tt/=np.maximum(np.linalg.norm(tt,axis=1,keepdims=True),1e-12);w=np.where((np.cross(n_,tt)*bb).sum(1)<0,-1.,1.);p['attributes']=dict(p['attributes'],TANGENT=g.add(f32(np.c_[tt,w]),'VEC4'));c['tangents']+=1
    for x in d.get('animations',[]):
        for q in x['samplers']:
            for k in('input','output'):
                i=q[k];o=d['accessors'][i];v=np.array(g.acc(i))
                if 'arr' in o and o.get('tgt') or 'bufferView' in o and 'target' in d['bufferViews'][o['bufferView']]:
                    q[k]=i=g.add(v,o['type'],None);c['anim']+=1
                o=d['accessors'][i]
                if k=='input':o['min']=[float(v.min())];o['max']=[float(v.max())]
    for m in d['materials']:   # 0.8.33: glass as clear as other MSFS 2024 aircraft (alpha .004-.012); the sim adds the reflections itself
        pb,n=m.get('pbrMetallicRoughness',{}),m['name']
        if n.startswith('EMB120_Wshield'):pb['baseColorFactor']=[.55,.60,.58,.03 if n.endswith('OUT') else .012];c['clear glass']+=1;e=m['extensions'];e.pop('ASOBO_material_detail_map',None);e['ASOBO_material_windshield_v3'].update(detail1Opacity=0.0,detail2Opacity=0.0,detail1Rough=0.0,detail2Rough=0.0)   # smudge and frost sheet made a brown haze seen from the seat
        elif n.startswith('EMB120_WinPane') and 'baseColorFactor' in pb:pb['baseColorFactor']=[.10,.12,.12,.05] if n.endswith('In') else [.03,.04,.045,.28];c['clear glass']+=1
    from glass46 import nomirror;c['panes without a mirror']+=nomirror(d)
    sk=[p for n in d['nodes'] if n['name'] in('TRIPO_FUSELAGE','WINDOW_FRAMES') and 'mesh' in n for p in d['meshes'][n['mesh']]['primitives'] if d['materials'][p['material']]['name'].startswith('EMB120_Livery')]
    if sk:   # 0.8.33: no stepped shading where the cockpit window skin joins the hull
        from smooth import smooth
        A=[g.acc(p['attributes']['POSITION']).astype(float) for p in sk];M=smooth(np.concatenate(A),np.concatenate([g.acc(p['attributes']['NORMAL']) for p in sk]));s0=0
        for p,a in zip(sk,A):m=M[s0:s0+len(a)];s0+=len(a);p['attributes']=dict(p['attributes'],NORMAL=g.add(f32(m),'VEC3'));c['smoothed skin']+=1
    use=set()   # textures no material asks for are left out
    def walk(o,f):
        if isinstance(o,dict):
            for k,v in o.items():
                if isinstance(v,dict) and 'index' in v:v['index']=f(v['index'])
                walk(v,f)
    d['materials']=json.loads(json.dumps(d['materials']));walk(d['materials'] and {str(i):m for i,m in enumerate(d['materials'])},lambda i:(use.add(i),i)[1]);T=sorted(use);I=sorted({d['textures'][i]['source'] for i in T});walk({str(i):m for i,m in enumerate(d['materials'])},T.index);c['textures dropped']=len(d['textures'])-len(T)
    d['textures']=[{**d['textures'][i],'source':I.index(d['textures'][i]['source'])} for i in T];d['images']=[d['images'][i] for i in I]
    g.save(b);print(b,dict(c))
if __name__=='__main__':run(*sys.argv[1:3])
