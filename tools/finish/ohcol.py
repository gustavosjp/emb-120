# Overhead switch colours from overhead-ref-1/4/5: vivid red guards, striped feather guards, red rubber boots, green HEAVY lever. Run after winmove.py.
from gl import *
from PIL import Image,ImageFilter
import copy,shutil
T='build/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
rng=np.random.default_rng(7);N=1024;X,Y=np.meshgrid(np.arange(N),np.arange(N));a=np.zeros((N,N,3))
def noise(s):return np.asarray(Image.fromarray((rng.random((s,s))*255).astype(np.uint8)).resize((N,N),3),float)/255
soft=noise(9);fine=noise(180)
RED=np.array([196,20,24.]);YEL=np.array([226,168,16.]);BLK=np.array([24,24,26.])
left=X<512;a[left]=RED;st=((Y+.8*(X-512))%250)<112;a[~left]=np.where(st[~left][:,None],BLK,YEL)
a*=(.88+.16*soft+.08*(fine-.5))[...,None]
u=(X%512)/512;edge=np.minimum(u-.125,.875-u);chip=(fine>.80)&(edge<.022)&(edge>-.05)&(Y<768);chip|=(fine>.955)&(soft>.62)&(Y<768);a[chip]=[150,146,140]
for i,c in enumerate(([205,22,24],[108,16,18],[30,31,33],[30,31,33])):a[768:,i*256:(i+1)*256]=np.array(c)*(.95+.08*fine[768:,i*256:(i+1)*256])[...,None]
A=np.clip(a,0,255).astype(np.uint8);Image.fromarray(A).filter(ImageFilter.GaussianBlur(.6)).save('texture/EMB120_OHGUARD.PNG')
E_=np.asarray(Image.open('texture/EMB120_COCKPIT_EMIS.PNG').convert('RGB'),float)
g=Gltf('pkg/EMB120ER_INTERIOR');d=g.d;assert not any(m['name']=='EMB120_OhGuard' for m in d['materials']),'run winmove.py first'
lids=[n for n in d['nodes'] if n.get('name','') in('OV_EMERG_LID_MESH_EMIS','OV_APUSOV_LID_MESH_EMIS','OV_FTHR1_LID_MESH_EMIS','OV_FTHR2_LID_MESH_EMIS')];assert len(lids)==4
v=[]
for n in lids:
    for q in d['meshes'][n['mesh']]['primitives']:
        U=g.acc(q['attributes']['TEXCOORD_0'])%1;v.append(E_[(U[:,1]*(E_.shape[0]-1)).astype(int),(U[:,0]*(E_.shape[1]-1)).astype(int)].mean())
k=np.mean(v)/A[:768].mean();print('night glow of the old guards',np.round(v,1),'scale',k.round(3));Image.fromarray(np.clip(A*k,0,255).astype(np.uint8)).save('texture/EMB120_OHGUARD_EMIS.PNG')
for nm,src in(('OHGUARD','PARTS_ALBD'),('OHGUARD_EMIS','COCKPIT_EMIS')):
    shutil.copy(f'texture/EMB120_{nm}.PNG',T);shutil.copy(T+f'EMB120_{src}.PNG.xml',T+f'EMB120_{nm}.PNG.xml')
def tex(nm):d['images'].append({'uri':f'../texture/EMB120_{nm}.PNG'});d['textures'].append({**{k:v for k,v in d['textures'][0].items() if k=='sampler'},'source':len(d['images'])-1});return len(d['textures'])-1
t0,t1=tex('OHGUARD'),tex('OHGUARD_EMIS');pb={'baseColorTexture':{'index':t0},'metallicFactor':0,'roughnessFactor':.36}
d['materials'].append({'name':'EMB120_OhGuard','doubleSided':True,'pbrMetallicRoughness':pb,'emissiveTexture':{'index':t1},'emissiveFactor':[0,0,0]});MG=len(d['materials'])-1
d['materials'].append({'name':'EMB120_OhBoot','doubleSided':True,'pbrMetallicRoughness':{**pb,'roughnessFactor':.48}});MB=len(d['materials'])-1
f32=lambda x:np.asarray(x,np.float32)
for n in lids:
    o=.5 if 'FTHR' in n['name'] else 0
    for q in d['meshes'][n['mesh']]['primitives']:
        P=g.acc(q['attributes']['POSITION']).astype(float);U=np.stack([o+.25+P[:,0]/.0128*.375,.02+(P[:,2]+.0018)/.0312*.71],1);q['attributes']={**q['attributes'],'TEXCOORD_0':g.add(f32(U),'VEC2')};q['material']=MG
        q['attributes'].pop('TANGENT',None)
PR=[(4.9,.8),(4.8,2.2),(4.3,3.2),(3.5,4.0),(2.6,4.6),(1.5,4.9)];S=20
for ids,col in((('TAT','MON','XFEED'),0),(('CKPT','NAV','BCN','STRB','INSP','LOGO'),1)):
    for i in ids:
        n=g.nodes[f'OV_{i}_MESH'];M=d['meshes'][n['mesh']];P=g.acc(M['primitives'][0]['attributes']['POSITION'])[:,:3].astype(float);r=np.linalg.norm(P,axis=1);ax=P[r>r.max()*.9].mean(0);ax/=np.linalg.norm(ax)
        e=np.cross(ax,[1,0,0]);e/=np.linalg.norm(e);h=np.cross(ax,e);V=[];W=[];J=[]
        for j,(rr,z) in enumerate(PR):
            p0,p1=PR[max(j-1,0)],PR[min(j+1,len(PR)-1)];dr,dz=p1[0]-p0[0],p1[1]-p0[1];l=np.hypot(dr,dz)
            for s in range(S+1):
                t=2*np.pi*s/S;R=np.cos(t)*e+np.sin(t)*h;V.append((R*rr+ax*z)*1e-3);W.append(R*dz/l-ax*dr/l)
        for j in range(len(PR)-1):
            for s in range(S):b=j*(S+1)+s;J+=[b,b+1,b+S+1,b+1,b+S+2,b+S+1]
        V,W=np.array(V),np.array(W);J=np.array(J).reshape(-1,3);c=np.cross(V[J[:,1]]-V[J[:,0]],V[J[:,2]]-V[J[:,0]]);fl=(c*W[J].mean(1)).sum(1)<0;J[fl]=J[fl][:,[0,2,1]]
        a_=np.arange(len(V))%(S+1)/S;uv=np.stack([(col+.1+.8*a_)*.25,np.repeat(np.linspace(.78,.97,len(PR)),S+1)],1)
        M['primitives'].append({'attributes':{'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(W),'VEC3'),'TEXCOORD_0':g.add(f32(uv),'VEC2')},'indices':g.add(J.reshape(-1,1).astype(np.uint16),'SCALAR',34963),'material':MB})
# levers whose shaft is green in the photo: HEAVY/LIGHT clearly, both TIMER levers fainter; the ball stays bare metal
for i,c in(('LEHVY',[.42,.56,.20,1]),('LETMR',[.55,.58,.34,1]),('PRTMR',[.55,.58,.34,1])):
    M=d['meshes'][g.nodes[f'OV_{i}_MESH']['mesh']];q=M['primitives'][0];P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);r=np.linalg.norm(P,axis=1)[I].mean(1);s=r<r.max()*.80
    m=copy.deepcopy(d['materials'][q['material']]);m['name']='EMB120_OhLever'+i;m['pbrMetallicRoughness'].update(baseColorFactor=c,metallicFactor=.35);d['materials'].append(m)
    M['primitives'].append({**q,'indices':g.add(I[s].reshape(-1,1).astype(np.uint16),'SCALAR',34963),'material':len(d['materials'])-1});q['indices']=g.add(I[~s].reshape(-1,1).astype(np.uint16),'SCALAR',34963);print(i,'shaft',s.sum(),'ball',(~s).sum())
g.save('pkg/EMB120ER_INTERIOR')
