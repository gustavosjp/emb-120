# SDK materials (MSFS 2024 SDK 1.8.1 extensions): clear coat, wear, detail maps, windshield with rain and wipers, stickers, ice. src/e2 -> src/e3, src/i1 -> src/i2
import sys,copy
from gl import *;from PIL import Image,ImageDraw,ImageFilter
f32=lambda a:np.ascontiguousarray(a,np.float32);rng=np.random.default_rng(120)
T='texture/'
def fbm(n,oct,b0,p=.55):   # tiling noise, zero mean, unit spread
    fx=np.fft.fftfreq(n)*n;r=np.hypot(*np.meshgrid(fx,fx));o=np.zeros((n,n));a=1
    for k in range(oct):
        c=b0*2**k;w=np.exp(-((r-c)/(c*.35+.5))**2);q=np.fft.ifft2(np.fft.fft2(rng.standard_normal((n,n)))*w).real;o+=a*q/q.std();a*=p
    return o/o.std()
def norm(h,s):   # height -> normal map (DirectX or OpenGL as the other sheets of the project: see 'flip')
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s;n=np.stack([-dx,flip*dy,np.ones_like(h)],-1);n/=np.linalg.norm(n,axis=-1,keepdims=True);return n*.5+.5
def save(a,n):Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(T+n+'.PNG')
E3=Gltf('src/e2l');conv=json.dumps([m.get('extensions',{}).get('ASOBO_normal_map_convention') for m in E3.d['materials'] if 'normalTexture' in m][:1]);asset=json.dumps(E3.d['asset']);print('convention',conv,asset[:300])
flip=-1 if 'DirectX' in conv+asset else 1
if 'geo' not in sys.argv:
    save(norm(fbm(512,3,14)*.5+fbm(512,2,90)*.25,.22),'EMB120_DPAINT_NORM')     # orange peel of sprayed enamel
    save(norm(fbm(512,3,40)*.6+fbm(512,2,130)*.5,.30),'EMB120_DGRAIN_NORM')     # fine grain of the cockpit panels and plastics
    s=np.zeros((512,512));im=Image.new('L',(1024,1024));dr=ImageDraw.Draw(im)
    for _ in range(420):x,y,l,a=rng.uniform(0,1024),rng.uniform(0,1024),rng.uniform(30,300),rng.normal(0,.05);dr.line([x,y,x+l*np.cos(a),y+l*np.sin(a)],fill=int(rng.uniform(60,220)))
    save(norm(np.asarray(im.resize((512,512),Image.LANCZOS),float)/255,.8),'EMB120_SCRATCH_NORM')
    n=1024;v,u=np.mgrid[0:n,0:n]/n;st=lambda x,a,b:np.clip((x-a)/(b-a),0,1)**2*(3-2*np.clip((x-a)/(b-a),0,1))
    f=fbm(n,5,4);ed=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v));ice=st(.30-ed*1.5+f*.09+fbm(n,3,50)*.05,.0,.30)
    smu=st(f*.5+fbm(n,3,9)*.4,.7,2.2)*.5;im=Image.new('L',(n,n));dr=ImageDraw.Draw(im)
    for _ in range(150):x,y,r=rng.uniform(0,n),rng.uniform(0,n),abs(rng.normal(0,1.5))+.6;dr.ellipse([x-r,y-r,x+r,y+r],fill=int(rng.uniform(60,190)))
    save(np.stack([smu,ice,np.asarray(im,float)/255,np.ones((n,n))],-1),'EMB120_WSHIELD')
    # wear: brown-grey film in soft patches; alpha says where it appears first
    def streak(b0,lx):   # noise drawn out along u, the airflow
        fx=np.fft.fftfreq(n)*n;X,Y=np.meshgrid(fx,fx);w=np.exp(-((np.hypot(X*lx,Y)-b0)/(b0*.6))**2);q=np.fft.ifft2(np.fft.fft2(rng.standard_normal((n,n)))*w).real;return q/q.std()
    a=streak(5,6)*.6+streak(16,10)*.5+streak(48,12)*.35+fbm(n,3,3)*.4;b=fbm(n,2,150);m=np.clip(.42+.13*a+.03*b,0,.85);c=np.array([.60,.565,.515])*(1+.03*b[...,None])
    save(np.dstack([c,m]),'EMB120_WEAR_ALBD');save(np.dstack([np.ones((n,n)),np.clip(.62+.05*a,0,1),np.zeros((n,n)),m]),'EMB120_WEAR_COMP')
    k=fbm(512,4,10);k2=fbm(512,2,70);h=np.maximum(k,-.4)+.5*k2;vv=np.abs(np.linspace(-1,1,512))[:,None]+.10*k+.04*k2;save(np.dstack([.80+.04*k[...,None]*np.array([1,1,1])+np.array([0,.02,.05]),.92*np.clip((.80-vv)/.45,0,1)]),'EMB120_ICE');save(norm(h,.55),'EMB120_ICE_NORM')
def tex(g,name):
    d=g.d;u=name+'.PNG'
    for i,t in enumerate(d['textures']):
        if d['images'][t['source']].get('uri','').split('/')[-1]==u:return i
    base=next(x['uri'] for x in d['images'] if 'uri' in x);d['images'].append({'uri':base[:base.rfind('/')+1]+u,'name':name});d['textures'].append({**{k:v for k,v in d['textures'][0].items() if k!='source'},'source':len(d['images'])-1});return len(d['textures'])-1
def ext(g,m,n,v):
    m.setdefault('extensions',{})['ASOBO_'+n]=v
    if 'ASOBO_'+n not in g.d['extensionsUsed']:g.d['extensionsUsed'].append('ASOBO_'+n)
g=E3;d=g.d;M=d['materials'];byn=lambda n:[m for m in M if m['name']==n]
detail=lambda g,m,t,uvm,tile,s:ext(g,m,'material_detail_map',{'UVScale':round(1/(uvm*tile),2),'blendThreshold':.1,'detailNormalTexture':{'index':tex(g,t),'scale':s}})
# ---- 1 clear coat, wear, grain and rain on the painted skin
for n,uvm in(('EMB120_LiveryGloss',.036),('EMB120_LiveryNacelle',.071)):
    m,=byn(n);ext(g,m,'material_clear_coat_v2',{'clearcoatInverseRoughness':True,'clearcoatBaseRoughness':.5,'clearcoatRoughnessFactor':.75});detail(g,m,'EMB120_DPAINT_NORM',uvm,.18,.35)
    ext(g,m,'material_dirt',{'dirtUvScale':round(1/(uvm*2.6),2),'dirtBlendSharpness':.0,'dirtBlendAmount':0.0,'dirtTexture':{'index':tex(g,'EMB120_WEAR_ALBD')},'dirtOcclusionRoughnessMetallicTexture':{'index':tex(g,'EMB120_WEAR_COMP')}})
    ext(g,m,'material_rain_options',{'rainDropScale':round(.38/uvm/1.0,2)})
for n in('EMB120_NoseGear','EMB120_MainGear','EMB120_Prop'):
    for m in byn(n):detail(g,m,'EMB120_DGRAIN_NORM',.46,.06,.5)
# ---- 2 stickers take the gloss and relief of the paint under them
for m in M:
    if m['name'] in('EMB120_NosePrint','EMB120_ExtPrint','EMB120_HydSkinPrint','EMB120_DoorSkinPrint','EMB120_FuelPrint'):
        ext(g,m,'material_geometry_decal',{'mode':'default','baseColorBlendFactor':1.0,'metallicBlendFactor':0.0,'roughnessBlendFactor':0.25,'normalBlendFactor':0.0,'occlusionBlendFactor':0.0,'emissiveBlendFactor':0.0,'blendSharpnessFactor':1.0});ext(g,m,'material_shadow_options',{'noCastShadow':True})
# ---- 3 glass: rain on every pane, windshield with wipers and frost
def new(m):M.append(m);return len(M)-1
for n in('EMB120_WinPane','EMB120_LdgCover','EMB120_NavCover'):
    for m in byn(n):ext(g,m,'material_rain_options',{'rainDropScale':.38 if n=='EMB120_WinPane' else .8})
W={'detail1Rough':.12,'detail1Opacity':.18,'detail2Rough':.2,'detail2Opacity':.25,'microScratchesTiling':3.0,'microScratchesStrength':.05,'scratchesNormalTexture':{'index':tex(g,'EMB120_SCRATCH_NORM')}}
X0,XW,Z0,ZW=.04,.93,5.01,1.0;wipe={}
for s,sg in(('L',1),('R',-1)):
    for kind in('FRONT','SIDE'):
        me=d['meshes'][g.nodes[f'TRIPO_GLASS_{kind}_{s}']['mesh']]
        for k,p in enumerate(me['primitives']):
            P=g.acc(p['attributes']['POSITION']).astype(float);uv=np.c_[(sg*P[:,0]-X0)/XW,(P[:,2]-Z0)/ZW] if kind=='FRONT' else np.c_[(P[:,2]-4.4)/.95,1-(P[:,1]-.2)/.95]
            p['attributes']=dict(p['attributes'],TEXCOORD_0=g.add(f32(uv),'VEC2'),TANGENT=g.add(f32(np.tile([sg,0,0,1.] if kind=='FRONT' else [0,0,1.,1.],(len(P),1))),'VEC4'))
            m=copy.deepcopy(M[p['material']]);m['name']=f'EMB120_Wshield{kind[0]}{s}_{"OUT" if k==0 else "IN"}';w=dict(W)
            if kind=='FRONT':w.update(wiperLines=True,wiperLinesTiling=6.0,wiperLinesStrength=.3,wiper1State=0.0,wiperMaskTexture={'index':tex(g,'EMB120_WIPER')})
            ext(g,m,'material_windshield_v3',w);ext(g,m,'material_rain_options',{'rainDropScale':.45,**({'rainDropSide':True} if k else {})});ext(g,m,'material_detail_map',{'UVScale':1.0,'blendThreshold':.1,'detailColorTexture':{'index':tex(g,'EMB120_WSHIELD')}});ext(g,m,'material_draw_order',{'drawOrderOffset':10 if k==0 else 11})
            p['material']=new(m)
            if kind=='FRONT':wipe.setdefault(s,[]).append(p['material'])
# wiper state follows the arm, frame by frame; the mask is swept from the blade's own animation
def rot(q,v):u=q[:3];return v+2*np.cross(u,np.cross(u,v)+q[3]*v)
def pan(n,path):
    a=next(a for a in d['animations'] if a['name']==n);c=next(c for c in a['channels'] if c['target']['path']==path);s=a['samplers'][c['sampler']];return g.acc(s['input']).ravel().astype(float),g.acc(s['output']).astype(float)
for s in'LR':
    a=next(a for a in d['animations'] if a['name']=='WIPER_ARM_'+s);t0=float(g.acc(a['samplers'][0]['input']).max());ti=g.add(f32(np.array([[0.],[t0]])),'SCALAR',None);d['accessors'][ti].update(min=[0.0],max=[t0]);out=g.add(f32(np.array([[0.],[1.]])),'SCALAR',None);a['samplers'].append({'input':ti,'output':out,'interpolation':'LINEAR'})
    a.setdefault('extensions',{})['ASOBO_property_animation']={'channels':[{'sampler':len(a['samplers'])-1,'target':f'materials/{i}/extensions/ASOBO_material_windshield_v3/wiper1State'} for i in wipe[s]]}
if 'geo' not in sys.argv:
    n=1024;t,Q=pan('WIPER_BLADE_L','rotation');_,Tr=pan('WIPER_BLADE_L','translation');bl=g.acc(g.prim('WIPER_BLADE_L')[0]['attributes']['POSITION']).astype(float);A,B=bl[bl[:,2].argmin()],bl[bl[:,2].argmax()];A[0]=B[0]=0
    L=[Image.new('F',(n,n)) for _ in range(4)];D=[ImageDraw.Draw(x) for x in L];K=120;S=48;ln=[]
    for k in range(K+1):
        x=k/K*(len(t)-1);i=min(int(x),len(t)-2);fr=x-i;q=Q[i]*(1-fr)+Q[i+1]*fr*np.sign(Q[i]@Q[i+1]);q/=np.linalg.norm(q);tr=Tr[i]*(1-fr)+Tr[i+1]*fr;w=np.array([rot(q,A+(B-A)*j/S)+tr for j in range(S+1)]);ln.append(np.c_[(w[:,0]-X0)/XW,(w[:,2]-Z0)/ZW]*n)
    for k in range(K):
        for j in range(S):
            pg=[tuple(ln[k][j]),tuple(ln[k][j+1]),tuple(ln[k+1][j+1]),tuple(ln[k+1][j])]
            for dr,v in zip(D,((k+.5)/K,1-(k+.5)/K,1-(j+.5)/S,1.)):dr.polygon(pg,fill=v,outline=v)
    save(np.stack([np.asarray(x) for x in L],-1),'EMB120_WIPER');cover=np.asarray(L[3]).mean();print('wiper mask covers',round(float(cover),2),'of the sheet; blade start',(ln[0][[0,-1]]/n).round(2).tolist(),'end',(ln[-1][[0,-1]]/n).round(2).tolist())
# ---- 4 ice on the leading edges, shown by the simulator's own ice value
VV,NN,UU,JJ=[],[],[],[];o=0;cnt={}
for nm,ax in(('TRIPO_WING_OUT_L',0),('TRIPO_WING_OUT_R',0),('TRIPO_HT_L',0),('TRIPO_HT_R',0),('TRIPO_FIN',1)):
    p=g.prim(nm)[0];P=g.acc(p['attributes']['POSITION']).astype(float);N=g.acc(p['attributes']['NORMAL']).astype(float);J=g.acc(p['indices']).reshape(-1,3).astype(int);T3=P[J];fn=np.cross(T3[:,1]-T3[:,0],T3[:,2]-T3[:,0]);fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-12);c=T3.mean(1)
    if (fn*N[J].mean(1)).sum()<0:fn=-fn
    b=np.round((abs(c[:,ax])-abs(c[:,ax]).min())/.25).astype(int);front=np.array([c[b==q,2].max() if (b==q).any() else -99 for q in range(b.max()+1)]);k=(fn[:,2]>.05)&(front[b]-c[:,2]<.16)
    if ax==1:k&=c[:,1]>1.6
    I,inv=np.unique(J[k],return_inverse=True);V=P[I]+N[I]*.0035;VV.append(V);NN.append(N[I]);bi=np.clip(np.round((abs(V[:,ax])-abs(c[:,ax]).min())/.25).astype(int),0,len(front)-1);sd=np.tanh(4*N[I][:,1 if ax==0 else 0]);UU.append(np.c_[V[:,ax]*2.6,.5+np.clip(sd*(np.maximum(front[bi]-V[:,2],0)+.012),-.17,.17)/.35]);JJ.append(inv.reshape(-1,3)+o);o+=len(I);cnt[nm]=len(I)
V=np.concatenate(VV);J=np.concatenate(JJ);tn=np.tile([1.,0,0,1.],(len(V),1))
mi=new({'name':'EMB120_Ice','alphaMode':'BLEND','pbrMetallicRoughness':{'baseColorTexture':{'index':tex(g,'EMB120_ICE')},'metallicFactor':0,'roughnessFactor':.42},'normalTexture':{'index':tex(g,'EMB120_ICE_NORM')}});ext(g,M[mi],'material_geometry_decal',{'mode':'default','baseColorBlendFactor':1.0,'metallicBlendFactor':1.0,'roughnessBlendFactor':1.0,'normalBlendFactor':.9,'occlusionBlendFactor':0.0,'emissiveBlendFactor':0.0,'blendSharpnessFactor':1.0})
conv0=[m.get('extensions',{}).get('ASOBO_normal_map_convention') for m in M if 'normalTexture' in m][0]
if conv0:M[mi]['extensions']['ASOBO_normal_map_convention']=conv0
d['meshes'].append({'name':'ICE_EDGES','primitives':[{'attributes':{'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(np.concatenate(NN)),'VEC3'),'TANGENT':g.add(f32(tn),'VEC4'),'TEXCOORD_0':g.add(f32(np.concatenate(UU)),'VEC2')},'indices':g.add(J.reshape(-1,1).astype(np.uint16),'SCALAR',34963),'material':mi}]});d['nodes'].append({'name':'ICE_EDGES','mesh':len(d['meshes'])-1});d['scenes'][0]['nodes'].append(len(d['nodes'])-1);print('ice vertices',cnt)
# ---- 5 wear follows the simulator (0 = clean, 100 = worn)
d['nodes'].append({'name':'SDK_STATE'});ni=len(d['nodes'])-1;d['scenes'][0]['nodes'].append(ni)
ti=g.add(f32(np.array([[0.],[100/24]])),'SCALAR',None);d['accessors'][ti].update(min=[0.0],max=[100/24]);o1=g.add(f32(np.array([[0.],[.6]])),'SCALAR',None)   # the worst stays a dusty aircraft, never a camouflaged one
o2=g.add(f32(np.zeros((2,3))),'VEC3',None)
d['animations'].append({'name':'SDK_WEAR','channels':[{'sampler':0,'target':{'node':ni,'path':'translation'}}],'samplers':[{'input':ti,'output':o2,'interpolation':'LINEAR'},{'input':ti,'output':o1,'interpolation':'LINEAR'}],'extensions':{'ASOBO_property_animation':{'channels':[{'sampler':1,'target':f'materials/{i}/extensions/ASOBO_material_dirt/dirtBlendAmount'} for i,m in enumerate(M) if 'ASOBO_material_dirt' in m.get('extensions',{})]}}})
d['extensionsUsed']+=[x for x in('ASOBO_property_animation',) if x not in d['extensionsUsed']]
g.save('src/e3')
# ---- 6 cockpit: grain on panels, plastics and paint
h=Gltf('src/i1')
for m in h.d['materials']:
    q=m['name']
    if q in('EMB120_CkParts','EMB120_CkPartsClick'):detail(h,m,'EMB120_DGRAIN_NORM',.11,.07,.6)
    if q in('EMB120_CkAtlas','EMB120_CkKeys'):detail(h,m,'EMB120_DGRAIN_NORM',.61,.07,.45)
h.save('src/i2')
for x,f in((g,'e3'),(h,'i2')):print(f,'materials',len(x.d['materials']),'textures',len(x.d['textures']),'vertices',sum(x.d['accessors'][p['attributes']['POSITION']]['count'] for n in x.d['nodes'] if 'mesh' in n for p in x.d['meshes'][n['mesh']]['primitives']),x.d['extensionsUsed'])
