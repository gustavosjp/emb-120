# 0.8.30 exterior + the new gear/propeller meshes + shared wear sheets on every flat-coloured part -> pkg/EMB120ER
import numpy as np,json,copy
from gl import *;from PIL import Image
g=Gltf('src/EMB120ER_INTERIOR');d=g.d;P=np.array(Image.open('texture/EMB120_PALETTE.PNG').convert('RGB'));H=P.shape[0];ao=np.load('src/ao_ck.npz')
lin=lambda c:np.where(c/255<=.04045,c/255/12.92,((c/255+.055)/1.055)**2.4)
def tex(name):
    d['images'].append({'uri':f'../texture/EMB120_{name}.PNG'});d['textures'].append({'sampler':0,'source':len(d['images'])-1});return len(d['textures'])-1
TX={k:tuple(tex(f'{k}_{t}') for t in('ALBD','COMP','NORM')) for k in('TPAINT','TMETAL','TPLAST','TLEATHER','TCARPET')}
def sheet(m,k):
    a,c,n=TX[k];p=m.setdefault('pbrMetallicRoughness',{});p['baseColorTexture']={'index':a};p['metallicRoughnessTexture']={'index':c};p['metallicFactor']=1;p['roughnessFactor']=p.pop('rf',1);m['normalTexture']={'index':n};m['occlusionTexture']={'index':c};m['doubleSided']=True;return m
def newmat(m):d['materials'].append(m);return len(d['materials'])-1
def orth(t,b,N):
    t=t-N*(t*N).sum(1,keepdims=True);l=np.linalg.norm(t,axis=1,keepdims=True);alt=np.cross(N,np.where(np.abs(N[:,:1])<.9,[[1.,0,0]],[[0,1.,0]]));t=np.where(l>1e-6,t/np.maximum(l,1e-9),alt/np.linalg.norm(alt,axis=1,keepdims=True).clip(1e-9));w=np.where((np.cross(N,t)*b).sum(1)<0,-1.,1.)
    return np.concatenate([t,w[:,None]],1).astype(np.float32)
f32=lambda a:np.ascontiguousarray(a,np.float32);cnt=0
def idx(I,n):I=I.reshape(-1,1);return I.astype(np.uint16 if n<65536 else np.uint32)

# --- switches rebuilt from the photos: a solid bat handle that widens to a round tip, satin metal, with a collar at the neck
UP=np.array([0,-.9782,-.2078])   # out of the overhead panel
def frame(a):a=a/np.linalg.norm(a);u=np.cross(a,[1.,0,0]);u/=np.linalg.norm(u);return a,u,np.cross(a,u)
def lathe(prof,o,a,seg,flute=0):
    a,u,v=frame(a);prof=np.array(prof,float);t=np.linspace(0,2*np.pi,seg,endpoint=False);m=len(prof);P_=[];N_=[]
    dr=np.gradient(prof[:,1]);dh=np.gradient(prof[:,0])
    for k,(h,r) in enumerate(prof):
        for x in t:
            rr=r*(1+flute*np.cos(12*x)*(1 if 0<k<m-2 else 0));c=np.cos(x)*u+np.sin(x)*v;P_.append(o+a*h+c*rr);n=c*dh[k]-a*dr[k];l=np.linalg.norm(n);N_.append(n/l if l>1e-9 else a)
    J=[]
    for k in range(m-1):
        for q in range(seg):
            A,B=k*seg+q,k*seg+(q+1)%seg;J+=[[A,B,A+seg],[B,B+seg,A+seg]]
    J=np.array(J);P_=np.array(P_);N_=np.array(N_);w=(np.cross(P_[J[:,1]]-P_[J[:,0]],P_[J[:,2]]-P_[J[:,0]])*N_[J].sum(1)).sum(1);J[w<0]=J[w<0][:,::-1];return P_,N_,J
def put(p,P_,N_,J,sw):
    u=np.tile((np.array(sw)+.5)/H,(len(P_),1));p['attributes']={'POSITION':g.add(f32(P_),'VEC3'),'NORMAL':g.add(f32(N_),'VEC3'),'TEXCOORD_0':g.add(f32(u),'VEC2')};p['indices']=g.add(idx(J,len(P_)),'SCALAR',34963)
yx=np.argwhere((np.abs(P.astype(int)-np.array([200,202,204])).sum(-1))==np.abs(P.astype(int)-np.array([200,202,204])).sum(-1).min())[0];SW=(yx[1],yx[0]);bat=copy.deepcopy(next(m for m in d['materials'] if m['name']=='EMB120_CkSteel'));bat['name']='EMB120_CkToggle';BAT=newmat(bat);ntog=0
for n in d['nodes']:
    if 'mesh' not in n or not n['name'].startswith(('OV_','APU_SW_')):continue
    for p in d['meshes'][n['mesh']]['primitives']:
        nm=d['materials'][p['material']]['name'];v=g.acc(p['attributes']['POSITION']);e=v.max(0)-v.min(0)
        if nm=='EMB120_CkSteel' and .0140<e[1]<.0215 and e[0]<.0085 and e[2]<.0085:
            far=v[np.linalg.norm(v,axis=1)>np.linalg.norm(v,axis=1).max()*.93].mean(0);L=np.linalg.norm(v,axis=1).max()*1.12;pr=[(-.001,.0013),(L*.18,.00135),(L*.20,.0019),(L*.25,.0019),(L*.27,.0014),(L*.55,.0018),(L*.80,.00235),(L*.90,.00245),(L*.955,.0021),(L*.985,.0013),(L,.00001)]
            put(p,*lathe(pr,np.zeros(3),far,18),SW);p['material']=BAT;ntog+=1
        elif 0 and nm=='EMB120_CkPlastic':
            sw=(g.acc(p['attributes']['TEXCOORD_0'])[0]*H).astype(int);put(p,*lathe([(0,.0088),(.003,.0088),(.004,.0076),(.0135,.0070),(.0148,.0062),(.0149,.00001)],np.zeros(3),UP,48,.035),sw)
print('switch handles',ntog)
# --- seats and carpet leave the shared 0.45 px/mm sheet for the fine tiles; their baked colour goes to the vertices
A0=Image.open('../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/EMB120_PARTS_ALBD.PNG').convert('RGB');A1=np.asarray(A0.resize((1024,1024),Image.BOX)).astype(float)
def tiled(ps,no,size,off):
    ax=np.abs(no).argmax(1);r=np.arange(len(ps));ua=np.where(ax==0,2,0);va=np.where(ax==1,2,1);T=np.zeros((len(ps),3));T[r,ua]=1;B=np.zeros((len(ps),3));B[r,va]=1;return np.stack([ps[r,ua]/size+off,-ps[r,va]/size+off*1.7],1),orth(T,B,no)
def island(I,n):
    r=np.arange(n)
    while True:
        m=r[I].min(1);q=r.copy()
        for k in range(3):np.minimum.at(q,I[:,k],m)
        q=q[q]
        if (q==r).all():return r
        r=q
seat=sheet({'name':'EMB120_CkSeat'},'TLEATHER');carp=sheet({'name':'EMB120_CkCarpet'},'TCARPET');SEAT=newmat(seat);CARP=newmat(carp)
for nm in('CK_STATION_L','CK_STATION_R','CK_FLOOR'):
    M_=d['meshes'][g.nodes[nm]['mesh']];out=[]
    for p in M_['primitives']:
        if d['materials'][p['material']]['name']!='EMB120_CkParts':out.append(p);continue
        a_={k:g.acc(x) for k,x in p['attributes'].items()};ps,no,u=a_['POSITION'],a_['NORMAL'],a_['TEXCOORD_0'];I=g.acc(p['indices']).reshape(-1,3).astype(int);px=np.clip((u[I].mean(1)*1024).astype(int),0,1023);c=A1[px[:,1],px[:,0]];ar=np.linalg.norm(np.cross(ps[I[:,1]]-ps[I[:,0]],ps[I[:,2]]-ps[I[:,0]]),axis=1)+1e-12
        # weld only for grouping, so a cushion is taken whole or not at all
        _,wd=np.unique(np.round(ps*4e3).astype(int),axis=0,return_inverse=True);wd=wd.reshape(-1);isl=island(wd[I],wd.max()+1)[wd[I[:,0]]];W=np.bincount(isl,ar);mc=np.stack([np.bincount(isl,ar*c[:,k])/np.maximum(W,1e-12) for k in range(3)],1)[isl];big=W[isl]>.004
        if nm=='CK_FLOOR':fn=np.cross(ps[I[:,1]]-ps[I[:,0]],ps[I[:,2]]-ps[I[:,0]]);sel=(np.abs(fn[:,1])/ar>.9)&(ps[I][:,:,1].max(1)<-.5)&(c.max(1)<85)&(c.max(1)>30);mt,k,size,f=CARP,'TCARPET',.32,1.9
        else:sel=(mc[:,2]-mc[:,0]<9)&(mc.max(1)>62)&(mc.max(1)<175)&big;mt,k,size,f=SEAT,'TLEATHER',.30,1.12
        print(nm,'tiled area',round(float(ar[sel].sum()/2),2),'of',round(float(ar.sum()/2),2))
        for z,m_ in((~sel,None),(sel,mt)):
            J=I[z]
            if not len(J):continue
            vi,inv=np.unique(J,return_inverse=True);q={x:y for x,y in p.items() if x not in('attributes','indices')};q['indices']=g.add(idx(inv,len(vi)),'SCALAR',34963)
            if m_ is None:q['attributes']={x:g.add(f32(y[vi]),'VEC%d'%y.shape[1]) for x,y in a_.items()}
            else:
                pu=np.clip((u[vi]*1024).astype(int),0,1023);cc=A1[pu[:,1],pu[:,0]];med=np.median(cc,0);cc=np.where(cc.max(1,keepdims=True)<med.max()*.45,med*.6,cc);uv,tg=tiled(ps[vi],no[vi],size,.3);q['attributes']={'POSITION':g.add(f32(ps[vi]),'VEC3'),'NORMAL':g.add(f32(no[vi]),'VEC3'),'TANGENT':g.add(tg,'VEC4'),'TEXCOORD_0':g.add(f32(uv),'VEC2'),'COLOR_0':g.add(f32(np.clip(lin(cc)*f,0,1)),'VEC3')};q['material']=m_
            out.append(q)
    M_['primitives']=out

KIND={'EMB120_CkToggle':('TMETAL',.11),'EMB120_CkSteel':('TMETAL',.30),'EMB120_CkPlastic':('TPLAST',.22),'EMB120_CkPaint':('TPAINT',.40),'EMB120_CkCloth':('TLEATHER',.35),'EMB120_CkLeverPlastic':('TPLAST',.22),'EMB120_CkLeverPaint':('TPAINT',.40)}
RF={'TPAINT':1.45,'TPLAST':.9,'TMETAL':1.,'TLEATHER':1.5};cache={};tot=0
for n in d['nodes']:
    if 'mesh' not in n:continue
    M_=d['meshes'][n['mesh']];new=[]
    for p in M_['primitives']:
        m=d['materials'][p['material']]
        if m['name'] not in KIND or (len(M_['primitives'])>1 and m['name']!='EMB120_CkToggle'):new.append(p);continue
        k,size=KIND[m['name']];A=p['attributes'];ps,no=g.acc(A['POSITION']),g.acc(A['NORMAL']);I=g.acc(p['indices']).reshape(-1,3).astype(int);u=g.acc(A['TEXCOORD_0']);px=np.clip((u*H).astype(int),0,H-1);sw=P[px[:,1],px[:,0]].astype(int);code=sw[:,0]*65536+sw[:,1]*256+sw[:,2]
        a=ao[n['name']] if n['name'] in ao.files and len(ao[n['name']])==len(ps) else np.ones(len(ps));a=np.clip(a,0,1)**.6;vc=np.array([.60,.57,.52])+np.array([.40,.43,.48])*a[:,None]
        ax=np.abs(no).argmax(1);r=np.arange(len(ps));ua=np.where(ax==0,2,0);va=np.where(ax==1,2,1);off=(sum(map(ord,n['name']))%97)/97;uv=np.stack([ps[r,ua]/size+off,-ps[r,va]/size+off*1.7],1);T=np.zeros((len(ps),3));T[r,ua]=1;B=np.zeros((len(ps),3));B[r,va]=1;tg=orth(T,B,no)
        for c in np.unique(code[I[:,0]]):
            J=I[code[I[:,0]]==c];vi,inv=np.unique(J,return_inverse=True);base=lin(np.array([c>>16,c>>8&255,c&255],float));key=(m['name'],int(c))
            if key not in cache:
                q=copy.deepcopy(m);q['name']=f"{m['name']}_{sum(x[0]==m['name'] for x in cache)+1:02d}";q['pbrMetallicRoughness']['rf']=min(1.,RF[k]) if k!='TPAINT' else 1.;q=sheet(q,k);q['doubleSided']=m.get('doubleSided',False);q['pbrMetallicRoughness']['baseColorFactor']=[float(x) for x in base]+[1]
                if m['name']=='EMB120_CkSteel':q['pbrMetallicRoughness']['metallicFactor']=.9
                
                if m['name']=='EMB120_CkToggle':q['pbrMetallicRoughness'].update(roughnessFactor=.72,metallicFactor=.95,baseColorFactor=[.72,.72,.70,1])
                cache[key]=newmat(q)
            p2={x:y for x,y in p.items() if x not in('attributes','indices','material')};p2['attributes']={'POSITION':g.add(f32(ps[vi]),'VEC3'),'NORMAL':g.add(f32(no[vi]),'VEC3'),'TANGENT':g.add(tg[vi],'VEC4'),'TEXCOORD_0':g.add(f32(uv[vi]),'VEC2'),'COLOR_0':g.add(f32(vc[vi]),'VEC3')};p2['indices']=g.add(idx(inv,len(vi)),'SCALAR',34963);p2['material']=cache[key];new.append(p2)
    M_['primitives']=new
g.save('pkg/EMB120ER_INTERIOR');t=Gltf('pkg/EMB120ER_INTERIOR');print('materials',len(cache),'vertices',sum(t.d['accessors'][q['attributes']['POSITION']]['count'] for x in t.d['nodes'] if 'mesh' in x for q in t.d['meshes'][x['mesh']]['primitives']))
