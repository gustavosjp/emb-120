"""0.8.40, outside model: rain drops of the right size on the cockpit and cabin glass (rainDropScale is a tiling: 0.45 made them four times too big, and blocky), tangents that match the
texture direction on both sides, logo lights bright enough and aimed at the fin. Reads src/pre40."""
from gl import *;import re
g=Gltf('src/pre40/EMB120ER');d=g.d;c=0
for m in d['materials']:
    r=m.get('extensions',{}).get('ASOBO_material_rain_options')
    if r and re.match(r'EMB120_(Wshield|WinPane|LdgCover|NavCover)',m['name']):r['rainDropScale']=2.0;c+=1
print(c,'panes')
for n in('TRIPO_GLASS_FRONT_L','TRIPO_GLASS_FRONT_R','TRIPO_GLASS_SIDE_L','TRIPO_GLASS_SIDE_R'):
    for p in d['meshes'][g.nodes[n]['mesh']]['primitives']:
        A=p['attributes'];v=g.acc(A['POSITION']).astype(float);N=g.acc(A['NORMAL']).astype(float)[:,:3];uv=g.acc(A['TEXCOORD_0']).astype(float);i=g.acc(p['indices']).astype(int).reshape(-1,3);du=np.zeros_like(v);dv=np.zeros_like(v)
        e1=v[i[:,1]]-v[i[:,0]];e2=v[i[:,2]]-v[i[:,0]];a=uv[i[:,1]]-uv[i[:,0]];b=uv[i[:,2]]-uv[i[:,0]];r=a[:,0]*b[:,1]-a[:,1]*b[:,0];s=np.sign(r)[:,None]
        for k in range(3):np.add.at(du,i[:,k],(e1*b[:,1:]-e2*a[:,1:])*s);np.add.at(dv,i[:,k],(e2*a[:,:1]-e1*b[:,:1])*s)
        T=du-N*(du*N).sum(1,keepdims=True);T/=np.linalg.norm(T,axis=1,keepdims=True)+1e-12;w=np.where((np.cross(N,T)*dv).sum(1)<0,-1,1.)
        w[:]=np.sign(w.sum());p['attributes']=dict(A,TANGENT=g.add(np.ascontiguousarray(np.c_[T,w],np.float32),'VEC4'));print(n,d['materials'][p['material']]['name'],'w',w[0])
g.save('pkg/EMB120ER')
A='build/PackageSources/emb120-brasilia/';s=open('src/pre40/EMB120_LIGHT_LOGO.fx',newline='').read()
for k,v in(('Range',14),('Intensity',1800),('SpotInner',40),('SpotOuter',110),('Volumetric',0)):s,q=re.subn(rf'(?m)^{k}=[^\r\n]*',f'{k}={v}',s);assert q==1
open(A+'effects/EMB120_LIGHT_LOGO.fx','w',newline='').write(s)
f='SimObjects/Airplanes/EMB120ER/systems.cfg';s=open('src/pre40/systems.cfg',encoding='utf-8',newline='').read()
for a,b in(('56,0,-90#EffectFile:EMB120_LIGHT_LOGO','50,0,-60#EffectFile:EMB120_LIGHT_LOGO'),('56,0,90#EffectFile:EMB120_LIGHT_LOGO','50,0,60#EffectFile:EMB120_LIGHT_LOGO')):assert s.count(a)==1;s=s.replace(a,b)
open(A+f,'w',encoding='utf-8',newline='').write(s);print('ok')
