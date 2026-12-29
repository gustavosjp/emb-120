# 0.8.30 exterior + the new gear/propeller meshes + shared wear sheets on every flat-coloured part -> pkg/EMB120ER
import numpy as np,json,copy
from gl import *;from PIL import Image
g=Gltf('src/EMB120ER');d=g.d;P=np.array(Image.open('texture/EMB120_PALETTE.PNG').convert('RGB'));H=P.shape[0];ao=np.load('src/ao_ext.npz')
lin=lambda c:np.where(c/255<=.04045,c/255/12.92,((c/255+.055)/1.055)**2.4)
def tex(name):
    d['images'].append({'uri':f'../texture/EMB120_{name}.PNG'});d['textures'].append({'sampler':0,'source':len(d['images'])-1});return len(d['textures'])-1
TX={k:tuple(tex(f'{k}_{t}') for t in('ALBD','COMP','NORM')) for k in('NLG','MLG','PROP','TPAINT','TMETAL','TRUBBER','TPLAST','TLEATHER','TCARPET')}
def sheet(m,k):
    a,c,n=TX[k];p=m.setdefault('pbrMetallicRoughness',{});p['baseColorTexture']={'index':a};p['metallicRoughnessTexture']={'index':c};p['metallicFactor']=1;p['roughnessFactor']=p.pop('rf',1);m['normalTexture']={'index':n};m['occlusionTexture']={'index':c};m['doubleSided']=True;return m
def newmat(m):d['materials'].append(m);return len(d['materials'])-1
# 1. gear and propeller, by node name
h=Gltf('out/all');M={k:newmat(sheet({'name':'EMB120_'+n},k)) for k,n in(('NLG','NoseGear'),('MLG','MainGear'),('PROP','Prop'))}
lm=copy.deepcopy(d['materials'][next(i for i,m in enumerate(d['materials']) if m['name']=='EMB120_LampWarm')]);lm['name']='EMB120_LampNose';LM=newmat(sheet(lm,'NLG'));lm['pbrMetallicRoughness'].pop('baseColorFactor',None)
def tangents(P_,N,U,I):   # one tangent per vertex from the texture directions
    t=np.zeros_like(P_);b=np.zeros_like(P_);a0,a1,a2=I[:,0],I[:,1],I[:,2];e1,e2=P_[a1]-P_[a0],P_[a2]-P_[a0];u1,u2=U[a1]-U[a0],U[a2]-U[a0];r=u1[:,0]*u2[:,1]-u2[:,0]*u1[:,1];r=np.where(np.abs(r)<1e-14,1e-14,r)[:,None]
    T=(e1*u2[:,1:2]-e2*u1[:,1:2])/r;B=(e2*u1[:,0:1]-e1*u2[:,0:1])/r;w=np.linalg.norm(np.cross(e1,e2),axis=1)[:,None];T=T/np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9)*w;B=B/np.maximum(np.linalg.norm(B,axis=1,keepdims=True),1e-9)*w
    for a in(a0,a1,a2):np.add.at(t,a,T);np.add.at(b,a,-B)
    return orth(t,b,N)
def orth(t,b,N):
    t=t-N*(t*N).sum(1,keepdims=True);l=np.linalg.norm(t,axis=1,keepdims=True);alt=np.cross(N,np.where(np.abs(N[:,:1])<.9,[[1.,0,0]],[[0,1.,0]]));t=np.where(l>1e-6,t/np.maximum(l,1e-9),alt/np.linalg.norm(alt,axis=1,keepdims=True).clip(1e-9));w=np.where((np.cross(N,t)*b).sum(1)<0,-1.,1.)
    return np.concatenate([t,w[:,None]],1).astype(np.float32)
f32=lambda a:np.ascontiguousarray(a,np.float32);cnt=0
def idx(I,n):I=I.reshape(-1,1);return I.astype(np.uint16 if n<65536 else np.uint32)
done=set()
for name,n in h.nodes.items():
    if 'mesh' not in n:continue
    q=h.prim(name)[0];p=g.prim(name)[0];ps,no,uv=(f32(h.acc(q['attributes'][k])) for k in('POSITION','NORMAL','TEXCOORD_0'));I=h.acc(q['indices']).reshape(-1,3).astype(int)
    k='NLG' if 'NOSE' in name or 'TAXI' in name else 'MLG' if 'MAIN' in name else 'PROP'
    p['attributes']={'POSITION':g.add(ps,'VEC3'),'NORMAL':g.add(no,'VEC3'),'TANGENT':g.add(tangents(ps,no,uv,I),'VEC4'),'TEXCOORD_0':g.add(uv,'VEC2')};p['indices']=g.add(idx(I,len(ps)),'SCALAR',34963);p['material']=LM if 'LENS' in name else M[k];done.add(name)
# 1b. wing lights: ribbed lens from the nose lamp, clear covers, real bulbs on bright dishes
th=h.prim('LENS_TAXI_L')[0];TP,TN,TU=(f32(h.acc(th['attributes'][k])) for k in('POSITION','NORMAL','TEXCOORD_0'));TI=h.acc(th['indices']).reshape(-1,3).astype(int);TC=(TP.min(0)+TP.max(0))/2
ll=copy.deepcopy(next(m for m in d['materials'] if m['name']=='EMB120_LampLens'));ll=sheet(ll,'NLG');ll['pbrMetallicRoughness'].pop('baseColorFactor',None);ll['pbrMetallicRoughness']['metallicFactor']=1;LL=newmat(ll)
gl=lambda n_,c_,r_:newmat({'name':n_,'pbrMetallicRoughness':{'baseColorFactor':c_,'metallicFactor':0,'roughnessFactor':r_},'alphaMode':'BLEND','doubleSided':True});GL=gl('EMB120_LdgCover',[.05,.08,.075,.10],.03);GN=gl('EMB120_NavCover',[.05,.06,.06,.07],.03);BR=newmat(dict(sheet({'name':'EMB120_NavWall'},'TPAINT')))
d['materials'][BR]['pbrMetallicRoughness']['baseColorFactor']=[.36,.37,.37,1]
for m in d['materials']:
    c_={'EMB120_LampRed':[.42,.012,.010,1],'EMB120_LampGreen':[.010,.24,.085,1]}.get(m['name'])
    if c_:m['pbrMetallicRoughness'].update(baseColorFactor=c_,roughnessFactor=.08)
def geo(p,ps,no,uv,I):p['attributes']={'POSITION':g.add(f32(ps),'VEC3'),'NORMAL':g.add(f32(no),'VEC3'),'TANGENT':g.add(tangents(f32(ps),f32(no),f32(uv),I),'VEC4'),'TEXCOORD_0':g.add(f32(uv),'VEC2')};p['indices']=g.add(idx(I,len(ps)),'SCALAR',34963)
for s_ in'LR':
    p=g.prim('LENS_LDG_'+s_)[0];v=g.acc(p['attributes']['POSITION']);c=(v.min(0)+v.max(0))/2;k=(v.max(0)-v.min(0))[1]/(TP.max(0)-TP.min(0))[1];geo(p,(TP-TC)*k+c,TN,TU,TI);p['material']=LL
    g.prim('COVER_LDG_'+s_)[0]['material']=GL;g.prim('COVER_NAV_'+s_)[0]['material']=GN
    w=g.prim('WALL_NAV_'+s_)[0];wv=g.acc(w['attributes']['POSITION']);wn=g.acc(w['attributes']['NORMAL']);geo(w,wv,wn,np.stack([wv[:,0]/.3,wv[:,1]/.3+wv[:,2]/.3],1),g.acc(w['indices']).reshape(-1,3).astype(int));w['material']=BR
    b=g.prim('LDG_BOWL_'+s_)[0];bp,bn,bu=(g.acc(b['attributes'][k_]) for k_ in('POSITION','NORMAL','TEXCOORD_0'));bi=g.acc(b['indices']).reshape(-1,3).astype(int);bc=(bp.min(0)+bp.max(0))/2;br=(bp.max(0)-bp.min(0))[1]/2;AP,AN,AU,AI=[bp],[bn],[bu],[bi];o=len(bp)
    for nm in('LENS_NAV_','LENS_NAV2_','LENS_STROBE_'):
        q=g.prim(nm+s_)[0];v=g.acc(q['attributes']['POSITION']);c=(v.min(0)+v.max(0))/2;q['attributes']=dict(q['attributes']);q['attributes']['POSITION']=g.add(f32((v-c)*[.62,.62,.80]+c),'VEC3')
        AP.append((bp-bc)*(.0285/br)+c+[0,0,-.016]);AN.append(bn);AU.append(bu);AI.append(bi+o);o+=len(bp)
    geo(b,np.concatenate(AP),np.concatenate(AN),np.concatenate(AU),np.concatenate(AI))
for x in g.d['nodes']:
    if x.get('name') in('LENS_LDG_L','LDG_BOWL_L','LENS_NAV_L','COVER_NAV_L'):print(x['name'],{k:v for k,v in x.items() if k in('translation','rotation','scale')})
# 1c. thin triangles of the skin wound the wrong way: the simulator does not draw them, and each one was a dark scratch
flip=0
for n in d['nodes']:
    if 'mesh' not in n or not n['name'].startswith('TRIPO_'):continue
    for p in d['meshes'][n['mesh']]['primitives']:
        V=g.acc(p['attributes']['POSITION']).astype(float);I=g.acc(p['indices']).reshape(-1,3).astype(int);T=V[I];b=(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])[:,None]*g.acc(p['attributes']['NORMAL'])[I]).sum(-1).max(1)<0
        if b.any():I[b]=I[b][:,::-1];p['indices']=g.add(idx(I,len(V)),'SCALAR',34963);flip+=int(b.sum())
print('turned triangles',flip)
# 2. everything that only had a flat colour: box-projected wear sheet, colour kept in the material, contact dirt in the vertices
KIND={'EMB120_PaintGloss':('TPAINT',.75),'EMB120_Rubber':('TRUBBER',.7),'EMB120_Metal':('TMETAL',.75),'EMB120_Probe':('TMETAL',.5),'EMB120_CabinWall':('TPLAST',.45),'EMB120_CabinCeiling':('TPLAST',.45),'EMB120_CabinShell':('TPLAST',.45),'EMB120_CabinBin':('TPLAST',.45),'EMB120_CabinTrim':('TPLAST',.45),'EMB120_CabinBlack':('TPLAST',.45),'EMB120_CabinRed':('TPLAST',.45),'EMB120_CabinSeam':('TRUBBER',.45),'EMB120_CabinSeat':('TLEATHER',.5),'EMB120_CabinFloor':('TCARPET',.32),'EMB120_CabinCarpet':('TCARPET',.32),'EMB120_CabinAlu':('TMETAL',.6)}
cache={}
for n in d['nodes']:
    if 'mesh' not in n or n['name'] in done or n['name'].startswith('WALL_NAV') or 'COLLISION' in n['name']:continue
    p=d['meshes'][n['mesh']]['primitives'][0];m=d['materials'][p['material']]
    if m['name'] not in KIND:continue
    k,size=KIND[m['name']];A=p['attributes'];ps,no=g.acc(A['POSITION']),g.acc(A['NORMAL']);I=g.acc(p['indices']).reshape(-1,3).astype(int)
    if 'baseColorTexture' in m['pbrMetallicRoughness']:
        u=g.acc(A['TEXCOORD_0']);px=np.clip((u*H).astype(int),0,H-1);sw=P[px[:,1],px[:,0]];c=lin(sw.astype(float))
        if len(np.unique(sw,axis=0))>1:base=np.ones(3);vc=c
        else:base=c[0];vc=np.ones_like(c)
    else:base=np.array(m['pbrMetallicRoughness']['baseColorFactor'][:3]);vc=np.ones((len(ps),3))
    if k=='TCARPET':base=base*1.7
    if 'COLOR_0' in A:vc=vc*g.acc(A['COLOR_0'])[:,:3]
    a=ao[n['name']][:len(ps)] if n['name'] in ao.files and len(ao[n['name']])==len(ps) else np.ones(len(ps));a=np.clip(a,0,1)**.55;lo=np.array([.86,.85,.84]) if 'Cabin' in m['name'] else np.array([.74,.72,.69]);vc=vc*(lo+(1-lo)*a[:,None])
    if 'RIVET' in n['name']:   # thousands of tiny heads: weld the seams between their faces, the dome shades smooth
        _,f,iv=np.unique(np.round(ps*2e4).astype(int),axis=0,return_index=True,return_inverse=True);iv=iv.reshape(-1);nn=np.zeros((len(f),3));np.add.at(nn,iv,no);l=np.linalg.norm(nn,axis=1,keepdims=True)
        if (l>1e-3).all():cnt-=len(ps)-len(f);ps,no,vc=ps[f],nn/l,vc[f];I=iv[I];I=I[(I[:,0]!=I[:,1])&(I[:,1]!=I[:,2])&(I[:,0]!=I[:,2])]
    # face axis -> split only the vertices shared by faces of different axes
    fn=np.cross(ps[I[:,1]]-ps[I[:,0]],ps[I[:,2]]-ps[I[:,0]]);fa=np.abs(no[I].mean(1)).argmax(1);zero=np.linalg.norm(fn,axis=1)<1e-12
    # smooth curved parts: prefer an axis already used by the face's vertices, to keep the vertex count down
    if len(ps)>40:
        va=np.abs(no).argmax(1)
        for ax in range(3):
            ok=(np.abs(no[I].mean(1))[:,ax]>(.6 if k=='TLEATHER' else .42))&((va[I]==ax).sum(1)>=2);fa=np.where(ok&(np.abs(no[I].mean(1))[:,ax]>=np.abs(no[I].mean(1)).max(1)*.75),ax,fa)
    key=I*3+fa[:,None];uq,inv=np.unique(key,return_inverse=True);inv=inv.reshape(-1,3);vi,ax=uq//3,uq%3
    if len(uq)>len(ps)*1.12 and len(ps)>60 and k!='TLEATHER':   # too many splits: one axis per vertex instead (a slight stretch at the turn, no extra vertices); not on the seats, where the leather came out in stripes round every edge)
        va=np.abs(no).argmax(1);vi=np.arange(len(ps));ax=va;inv=I
    ps2,no2,vc2=ps[vi],no[vi],vc[vi];cnt+=len(vi)-len(ps)
    ua=np.where(ax==0,2,0);va_=np.where(ax==1,2,1);r=np.arange(len(vi));off=(sum(map(ord,n['name']))%97)/97
    uv=np.stack([ps2[r,ua]/size+off,-ps2[r,va_]/size+off*1.7],1);T=np.zeros((len(vi),3));T[r,ua]=1;B=np.zeros((len(vi),3));B[r,va_]=1
    key=(m['name'],k,tuple(np.round(base,5)))
    if key not in cache:
        q=copy.deepcopy(m);q['name']=f"{m['name']}_{sum(x[0]==m['name'] for x in cache)+1:02d}" if 'Cabin' not in m['name'] else m['name']+'Tex';q=sheet(q,k);q['pbrMetallicRoughness']['baseColorFactor']=[float(x) for x in base]+[1];cache[key]=newmat(q)
    p['attributes']={'POSITION':g.add(f32(ps2),'VEC3'),'NORMAL':g.add(f32(no2),'VEC3'),'TANGENT':g.add(orth(T,B,no2),'VEC4'),'TEXCOORD_0':g.add(f32(uv),'VEC2'),'COLOR_0':g.add(f32(np.clip(vc2,0,1)),'VEC3')};p['indices']=g.add(idx(inv,len(vi)),'SCALAR',34963);p['material']=cache[key]
g.save('pkg/EMB120ER')
t=Gltf('pkg/EMB120ER');print('extra vertices from the wear sheets',cnt,'| new materials',len(cache)+4,'| total',sum(t.d['accessors'][q['attributes']['POSITION']]['count'] for x in t.d['nodes'] if 'mesh' in x for q in t.d['meshes'][x['mesh']]['primitives']))
