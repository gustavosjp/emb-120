"""Night lights: rotating red beacons on the roof and on the belly, 0.7 s a turn, steady glow in the glass; brighter logo lights. Run after fx.py and the LODs, before pack.sh."""
from gl import *
f32=lambda a:np.ascontiguousarray(a,np.float32)
A='build/PackageSources/emb120-brasilia/';AC=A+'SimObjects/Airplanes/EMB120ER/'
ZT,YT=-1.8,1.292;ZB,YB=-.60,-1.145
def lathe(prof,seg,c):
    a=np.arange(seg+1)*2*np.pi/seg;V=[];N=[];J=[];k=len(a);pr=np.array(prof,float)
    for i,(r,h) in enumerate(pr):
        d=pr[min(i+1,len(pr)-1)]-pr[max(i-1,0)];n=np.array([d[1],-d[0]]);n/=max(np.linalg.norm(n),1e-9);n=n if n[0]>=0 else -n
        for t in a:V.append([c[0]+r*np.cos(t),c[1]+h,c[2]+r*np.sin(t)]);N.append([n[0]*np.cos(t),n[1],n[0]*np.sin(t)])
    for i in range(len(pr)-1):
        for j in range(seg):
            q=i*k+j;J+=[[q,q+k,q+1],[q+1,q+k,q+k+1]]
    V=np.array(V);N=np.array(N);J=np.array(J);T=V[J];g=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);ok=np.linalg.norm(g,axis=1)>1e-9;J=J[ok];g=g[ok];b=(g*N[J].sum(1)).sum(1)<0;J[b]=J[b][:,::-1];return V,N,J
def add(path,seg):
    g=Gltf(path);d=g.d
    if 'BEACON_ROT_T' in g.nodes:print('already',path);return
    mt=lambda n:next(i for i,m in enumerate(d['materials']) if m['name']==n);root=d['scenes'][0]['nodes']
    def node(**k):d['nodes'].append(k);root.append(len(d['nodes'])-1);return len(d['nodes'])-1
    def mesh(nm,prof,m):
        V,N,J=lathe(prof,seg,(0,YT,ZT));t=np.cross([0,0,1.],N);t[np.linalg.norm(t,axis=1)<1e-3]=[1,0,0];t/=np.linalg.norm(t,axis=1,keepdims=True)
        p={'attributes':{'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TANGENT':g.add(f32(np.c_[t,np.ones(len(t))]),'VEC4'),'TEXCOORD_0':g.add(f32(np.c_[V[:,0],V[:,2]]*4),'VEC2')},'indices':g.add(J.reshape(-1,1).astype(np.uint16),'SCALAR',34963),'material':mt(m)}
        d['meshes'].append({'name':nm,'primitives':[p]});node(name=nm,mesh=len(d['meshes'])-1);return V
    mesh('BEACON_T_BASE',[(.098,-.012),(.095,.006),(.074,.014),(.066,.030),(.055,.031)],'EMB120_Metal_09')
    V=mesh('LENS_BEACON_T',[(.055,.028),(.055,.085),(.050,.104),(.036,.118),(.018,.125),(.0005,.127)],'EMB120_LampRed')
    ex=d['animations'][0]['samplers'][0]['input'];tm=float(g.acc(ex).max());t=np.linspace(0,tm,9);an=np.linspace(0,2*np.pi,9)
    for s,y,z in(('T',YT+.075,ZT),('B',YB,ZB)):
        i=node(name='BEACON_ROT_'+s,translation=[0,y,z],rotation=[0,0,0,1]);q=np.c_[np.zeros(9),np.sin(an/2),np.zeros(9),np.cos(an/2)]
        ti=g.add(f32(t[:,None]),'SCALAR',None);d['accessors'][ti].update(min=[0.0],max=[tm])
        d['animations'].append({'name':'BEACON_ROT_'+s,'channels':[{'sampler':0,'target':{'node':i,'path':'rotation'}}],'samplers':[{'input':ti,'output':g.add(f32(q),'VEC4',None),'interpolation':'LINEAR'}]})
    g.save(path);print(path,'roof glass',np.round(V.min(0),3),np.round(V.max(0),3),'anim time',tm)
add('pkg/EMB120ER',28)
for i,s in((1,18),(2,10),(3,6)):add(f'build/lodout/EMB120ER_LOD{i}',s)
C=lambda i,b,n='':f'\t\t<Component ID="{i}"{n}>\n{b}\t\t</Component>\n'
U=lambda t,**k:f'\t\t\t<UseTemplate Name="{t}">\n'+''.join(f'\t\t\t\t<{a}>{b}</{a}>\n' for a,b in k.items())+'\t\t\t</UseTemplate>\n'
x=''
for s,T in(('T',.71),('B',.70)):   # two motors, never quite in step
    x+=C(f'BEACON_ROT_{s}',U('ASOBO_GT_Anim_Code',ANIM_NAME=f'BEACON_ROT_{s}',ANIM_CODE=f'(E:SIMULATION TIME, second) {T} / sp0 l0 l0 flr - 100 *',ANIM_LENGTH=100,ANIM_LAG=0,ANIM_WRAP=1),f' Node="BEACON_ROT_{s}"')
    x+=C(f'Lens_BEACON_{s}',U('ASOBO_GT_Material_Emissive_Code',EMISSIVE_CODE='(A:LIGHT BEACON ON, bool)'),f' Node="LENS_BEACON_{s}"')
for f in('pkg/EMB120ER.xml',AC+'model/EMB120ER.xml'):
    s=open(f,encoding='utf-8',newline='').read()
    if 'BEACON_ROT_T' not in s:assert s.count('</Behaviors>')==1;y=x.replace('\n','\r\n') if '\r\n' in s else x;open(f,'w',encoding='utf-8',newline='').write(s.replace('\t</Behaviors>',y+'\t</Behaviors>'))
base=open(A+'effects/EMB120_LIGHT_TAXI.fx').read();import re
def fx(n,col,typ,rng,inten,inn,out,vol,size):
    s=base
    for k,v in(('Color Start',col+', 255'),('Color End',col+', 255'),('Range',rng),('Intensity',inten),('SpotInner',inn),('SpotOuter',out),('Volumetric',vol),('X Scale',f'{size}, {size}'),('Y Scale',f'{size}, {size}')):s,c=re.subn(rf'(?m)^{k}=.*$',f'{k}={v}',s);assert c==1,k
    if typ=='omni':s,c=re.subn(r'(?m)^Type=spot$\n','',s);assert c==1
    open(A+f'effects/{n}.fx','w',newline='\r\n').write(s)
RED='255, 6, 1'
fx('EMB120_LIGHT_BCN_BEAM',RED,'spot',45,34,14,46,.6,.30)      # the turning beam
fx('EMB120_LIGHT_BCN_GLOW',RED,'omni',1.1,5,0,0,0,.12)          # the lit glass on the skin round it
fx('EMB120_LIGHT_BCN_GROUND',RED,'spot',7,2.2,70,86,0,.05)      # steady red on the apron
fx('EMB120_LIGHT_LOGO','255, 233, 212','spot',12,12,34,84,.1,.25)
ft=lambda z:(z*3.28084-27.84)
f=AC+'systems.cfg';s=open(f,encoding='utf-8',newline='').read()
if 'BCN_BEAM' not in s:
    L=s.split('\n');cr='\r' if L[4].endswith('\r') else '';i=next(k for k,l in enumerate(L) if l.startswith('lightdef.5 '));assert 'BeaconBelly' in L[i]
    d=lambda n,b:f'lightdef.{n} = Type:1#Index:0#{b}#PotentiometerIndex:1{cr}'
    L[i]=d(5,'LocalPosition:0,0,0#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_BEAM#Node:BEACON_ROT_B')
    n=1+max(int(re.match(r'lightdef\.(\d+)',l)[1]) for l in L if l.startswith('lightdef.'));k=max(j for j,l in enumerate(L) if l.startswith('lightdef.'))+1
    pt=f'{ft(ZT):.2f}, 0, {(YT+.16)*3.28084:.2f}';pb=f'{ft(ZB):.2f}, 0, {-1.215*3.28084:.2f}'
    L[k:k]=[d(n,'LocalPosition:0,0,0#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_BEAM#Node:BEACON_ROT_T'),d(n+1,f'LocalPosition:{pt}#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_GLOW'),d(n+2,f'LocalPosition:{pb}#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_GLOW'),d(n+3,f'LocalPosition:{pb}#LocalRotation:90,0,0#EffectFile:EMB120_LIGHT_BCN_GROUND')]
    s='\n'.join(L).replace('LocalRotation:50,0,-90#EffectFile:LIGHT_ASOBO_LogoLight','LocalRotation:56,0,-90#EffectFile:EMB120_LIGHT_LOGO').replace('LocalRotation:50,0,90#EffectFile:LIGHT_ASOBO_LogoLight','LocalRotation:56,0,90#EffectFile:EMB120_LIGHT_LOGO')
    assert s.count('EMB120_LIGHT_LOGO')==2;open(f,'w',encoding='utf-8',newline='').write(s)
