# Second pass on the outside: visible covers over the wing lights, compartments and engine. src/e0 -> src/e1, textures from the original project.
import shutil,sys,copy,re
from gl import *;from PIL import Image,ImageFilter,ImageDraw,ImageFont
O='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
src=open('tiles.py').read();exec(src[:src.index('# paint:')])   # noise helpers only
rng=np.random.default_rng(7);W=np.linspace(0,1,1024)
def blur(a,r):return np.asarray(Image.fromarray(np.float32(a)).filter(ImageFilter.GaussianBlur(r))) if 0 else np.fft.ifft2(np.fft.fft2(a)*np.exp(-2*(np.pi*r/a.shape[0])**2*(np.fft.fftfreq(a.shape[0])[:,None]*a.shape[0])**2)*np.exp(-2*(np.pi*r/a.shape[1])**2*(np.fft.fftfreq(a.shape[1])[None]*a.shape[1])**2)).real
if 'tex' in sys.argv:
    # --- grime sheet for the compartments: runs of fluid, dust, rubbed primer, a few inspection stamps
    big=spec(1.5,2,40);mid=spec(1.3,6,200);fine=spec(.6,60,480);run=spec(1.2,4,300,.55,9);run=st(run+.7*big,.5,2.3)   # long down the sheet
    oil=.55*st(spec(1.9,3,60)+.6*big,1.0,3.4);dust=st(-big+.5*mid,0,2.2);chip=st(spec(1.2,14,300)+.3*big,3.0,3.15);sc=scratches(260,12,130)
    a=tint(run*.50,(.42,.35,.26))*tint(oil*.72,(.20,.16,.11))*tint(dust*.45,(.72,.68,.60));a=a*(1-.10*st(mid,-.5,2))[...,None]
    im=Image.new('L',(S,S),0);q=ImageDraw.Draw(im);f=ImageFont.truetype('C:/Windows/Fonts/ariblk.ttf',15);f2=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',13)
    for x,y,t,e in((150,190,'120-29614-007',f),(640,560,'120-30822-013',f),(690,160,'INSP 41',f2),(215,745,'INSP 17',f2),(840,850,'120-29619-011',f)):q.text((x,y),t,255,font=e)
    q.ellipse((680,146,760,186),outline=200,width=2);q.ellipse((205,731,285,771),outline=200,width=2);ink=np.asarray(im,float)/255*np.clip(.75+.3*fine,.2,1)
    a=a*(1-ink*.72)[...,None];a=a*(1-chip)[...,None]+np.array([1.25,1.15,.85])*chip[...,None]*.8;a=a*(1+.22*sc)[...,None]
    seam=np.zeros((S,S));seam[508:512]=1;seam[:,300:303]=1;sh=blur(seam,5)*3;a=a*(1-.62*seam)[...,None]*(1-.25*np.clip(sh,0,1))[...,None]
    out('GRIME',np.clip(a,0,1),np.clip(.52+.06*mid+.04*fine-.24*oil-.12*run+.15*dust-.1*sc,.12,.95),0.,.05*fine+.06*mid*.3-1.0*chip-.15*sc-1.6*seam)
    # --- printed plates: handled, scratched, dusty
    for n in('HYD','BAY'):
        im=Image.open(O+f'EMB120_{n}.PNG').convert('RGBA');A=np.asarray(im,float)/255;k=A.shape[0]//1024;up=lambda x:np.kron(x,np.ones((k,k))) if k>1 else x
        w=tint(up(run)*.30,(.55,.48,.38))*tint(up(oil)*.38,(.35,.29,.22))*(1-.10*up(st(mid,-.5,2)))[...,None];r=A[...,:3]*w;s_=up(scratches(500,10,90)*.5+chip*.3)[...,None];r=r*(1-s_)+(.55*r+.30)*s_*(A[...,:3].max(-1,keepdims=True)>.03)+r*s_*(A[...,:3].max(-1,keepdims=True)<=.03)
        Image.fromarray((np.clip(np.concatenate([r,A[...,3:]],-1),0,1)*255+.5).astype(np.uint8)).save(f'texture/EMB120_{n}.PNG')
    # --- engine scans: grey cast out of the shadows, local contrast back, bare metal told from hoses and paint, relief from the picture
    for n in'LR':
        A=np.asarray(Image.open(O+f'EMB120_ENGINE_{n}.PNG').convert('RGB'),float)/255;C=np.asarray(Image.open(O+f'EMB120_ENGINE_{n}_COMP.PNG').convert('RGB'),float)/255;N=np.asarray(Image.open(O+f'EMB120_ENGINE_{n}_NORM.PNG').convert('RGB'),float)/255*2-1;zc=C.shape[1::-1],N.shape[1::-1];big_=lambda a:np.asarray(Image.fromarray(np.uint8(np.clip(a,0,1)*255)).resize(A.shape[1::-1],Image.BICUBIC),float)/255;C=big_(C);N=big_(N*.5+.5)*2-1
        L=A@[.3,.59,.11];mx,mn=A.max(-1),A.min(-1);sat=(mx-mn)/np.maximum(mx,.04);hue_v=np.clip((np.minimum(A[...,0],A[...,2])-A[...,1])/np.maximum(mx,.04),0,1)   # magenta cast
        B=A.copy();k=np.clip(hue_v*3.5,0,1)[...,None];B=B*(1-k)+(L[...,None]*np.array([1.03,1.0,.95]))*k
        Lb=blur(L,28);Lf=blur(L,1.6);d1=L-Lf;d2=L-Lb;g_=np.clip(L+.38*d2+.75*d1,0,1);g_=g_**(.84 if n=='L' else .72);B=B*(g_/np.maximum(L,.012))[...,None].clip(0,3.2);S2=(B@[.3,.59,.11])[...,None];cs=np.clip((sat-.35)*4,0,1)[...,None]*(1-k);B=S2+(B-S2)*(1+.28*cs)
        W0=np.kron(np.ones((2,4)),np.clip(oil,0,1));R0=np.kron(np.ones((2,4)),np.clip(run,0,1))
        if W0.shape==L.shape:B=B*(1-.22*W0*(L<.6))[...,None]*(1-R0[...,None]*(1-np.array([.86,.80,.70]))*.5)
        met=np.clip((.30-sat)*5,0,1)*np.clip((L-.24)*4,0,1);C2=C.copy();C2[...,2]=np.clip(.35*C[...,2]+.65*met*.9,0,1);C2[...,1]=np.clip(.62-.34*met+.5*np.abs(d1)*3-(.22*W0 if W0.shape==L.shape else 0)+.06*np.kron(np.ones((2,4)),mid) if W0.shape==L.shape else C[...,1],.12,.95)
        hx=(np.roll(Lf,-1,1)-np.roll(Lf,1,1))*2.6;hy=(np.roll(Lf,-1,0)-np.roll(Lf,1,0))*2.6;N2=N+np.stack([-hx,hy,np.zeros_like(hx)],-1);N2/=np.linalg.norm(N2,axis=-1,keepdims=True)
        for t,v in(('',B),('_COMP',C2),('_NORM',N2*.5+.5)):Image.fromarray((np.clip(v,0,1)*255+.5).astype(np.uint8)).resize({'':A.shape[1::-1],'_COMP':zc[0],'_NORM':zc[1]}[t],Image.LANCZOS).save(f'texture/EMB120_ENGINE_{n}{t}.PNG')
        print('engine',n,L.mean().round(3),B.mean().round(3),'metal',met.mean().round(3))
if 'tex' in sys.argv or 'cover' in sys.argv:
    # --- covers: u = along the cover (soft reflections of sky and horizon), v = distance from the edge (0..60 mm)
    H_=512;v=np.linspace(0,60,H_)[:,None];u=np.linspace(0,1,512)[None];e=st(v,4.6,2.8)*np.ones((1,512));haze=np.exp(-((u-.42)/.30)**2)*np.exp(-((v-34)/30)**2)*np.ones((H_,1))
    al=.13+.16*haze+.07*np.exp(-v/7);al=al*(1-e)+.96*e;cl=np.stack([np.full((H_,512),x) for x in(.42,.50,.49)],-1)*(1-e[...,None])+np.array([.035,.036,.038])*e[...,None]
    Image.fromarray((np.clip(np.concatenate([cl,al[...,None]],-1),0,1)*255+.5).astype(np.uint8)).save('texture/EMB120_COVER.PNG')
for q in('gltf','bin'):shutil.copy(f'src/e0.{q}',f'src/e1.{q}')
g=Gltf('src/e1');d=g.d
psrc=open('patch_ext.py').read();exec(psrc[psrc.index('def tangents('):psrc.index('done=set()')])
def tex(n):d['images'].append({'uri':f'../texture/EMB120_{n}.PNG'});d['textures'].append({'sampler':0,'source':len(d['images'])-1});return len(d['textures'])-1
def newmat(m):d['materials'].append(m);return len(d['materials'])-1
def subdiv(P,Q,I,L):   # Q = other per-vertex values; halves every edge longer than L
    for _ in range(9):
        T=P[I];e=np.linalg.norm(T-T[:,[1,2,0]],axis=2);k=e.max(1)>L
        if not k.any():break
        E=np.sort(np.stack([I,I[:,[1,2,0]]],-1).reshape(-1,2),1);le=np.linalg.norm(P[E[:,0]]-P[E[:,1]],axis=1);U=np.unique(E[le>L],axis=0);mp={tuple(x):len(P)+i for i,x in enumerate(U)};P=np.concatenate([P,P[U].mean(1)]);Q=np.concatenate([Q,Q[U].mean(1)]);J=[]
        for t in I:
            m=[mp.get(tuple(sorted((t[i],t[(i+1)%3])))) for i in range(3)];n=sum(x is not None for x in m);a,b,c=t
            if n==0:J.append([a,b,c]);continue
            if n==3:J+=[[a,m[0],m[2]],[m[0],b,m[1]],[m[2],m[1],c],[m[0],m[1],m[2]]];continue
            r=next(i for i in range(3) if m[i] is not None and m[(i+2)%3] is None);t=[t[(r+i)%3] for i in range(3)];m=[m[(r+i)%3] for i in range(3)];a,b,c=t
            if n==1:J+=[[a,m[0],c],[m[0],b,c]]
            else:J+=[[a,m[0],c],[m[0],b,m[1]],[m[0],m[1],c]]
        I=np.array(J)
    return P,Q,I
add=0
cv=tex('COVER');mk=lambda n:newmat({'name':n,'pbrMetallicRoughness':{'baseColorTexture':{'index':cv},'metallicFactor':0,'roughnessFactor':.04},'alphaMode':'BLEND','doubleSided':True});GL,GN=mk('EMB120_LdgCover'),mk('EMB120_NavCover')
for nm in('COVER_LDG_L','COVER_LDG_R','COVER_NAV_L','COVER_NAV_R'):
    p=g.prim(nm)[0];P=g.acc(p['attributes']['POSITION']).astype(float);N=g.acc(p['attributes']['NORMAL']).astype(float);I=g.acc(p['indices']).reshape(-1,3).astype(int);n0=len(P)
    _,w0,w=np.unique(np.round(P*1e5).astype(int),axis=0,return_index=True,return_inverse=True);w=w.ravel();I=w[I];P=P[w0];N=N[w0];P,N,I=subdiv(P,N,I,.019 if 'LDG' in nm else .026);N/=np.linalg.norm(N,axis=1,keepdims=True)
    e=np.sort(np.stack([I,I[:,[1,2,0]]],-1).reshape(-1,2),1);uq,c=np.unique(e,axis=0,return_counts=True);b=uq[c==1];A_,B_=P[b[:,0]],P[b[:,1]];D=B_-A_;t=np.clip(((P[:,None]-A_)*D).sum(2)/np.maximum((D*D).sum(1),1e-12),0,1);dist=np.linalg.norm(P[:,None]-(A_+t[...,None]*D),axis=2).min(1)
    ax=np.abs(P-P.mean(0)).max(0).argmax() if 'NAV' in nm else 0;c0=P[:,ax];sl=.35*(P[:,1]-P[:,1].mean())/np.ptp(P[:,1]);U=(c0-c0.min())/np.ptp(c0)*.8+.1+sl*.4;uv=np.stack([np.clip(U,0,1),np.clip(dist*1000/60,.002,.998)],1)
    p['attributes']={'POSITION':g.add(f32(P),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TEXCOORD_0':g.add(f32(uv),'VEC2')};p['indices']=g.add(idx(I,len(P)),'SCALAR',34963);p['material']=GL if 'LDG' in nm else GN;add+=len(P)-n0;print(nm,n0,len(P),'edge max mm',round(dist.max()*1000))
# --- big lamp behind the landing light cover: it fills most of it in the video
for s_ in'LR':
    cp=g.acc(g.prim('COVER_LDG_'+s_)[0]['attributes']['POSITION']).astype(float);cc=(cp.min(0)+cp.max(0))/2;lp=g.acc(g.prim('LENS_LDG_'+s_)[0]['attributes']['POSITION']).astype(float);c=(lp.min(0)+lp.max(0))/2;rg=g.acc(g.prim('LDG_RING_'+s_)[0]['attributes']['POSITION']);K=.0705/(np.ptp(rg[:,1])/2)
    q=(lp-c)*[K,K,1]+[cc[0],cc[1],c[2]];gap=min(cp[np.argmin(np.hypot(cp[:,0]-a[0],cp[:,1]-a[1])),2]-a[2] for a in q);sh=min(0,gap-.010);print('lamp',s_,'scale',round(K,2),'moved back mm',round(sh*1000))
    for nm in('LENS_LDG_','LDG_RING_','LDG_BOWL_'):
        p=g.prim(nm+s_)[0];P=g.acc(p['attributes']['POSITION']).astype(float);m=np.abs(P[:,0])<6;P[m]=(P[m]-c)*[K,K,1]+[cc[0],cc[1],c[2]+sh];p['attributes']=dict(p['attributes']);p['attributes']['POSITION']=g.add(f32(P),'VEC3')
    w=copy.deepcopy(d['materials'][g.prim('WALL_NAV_'+s_)[0]['material']]);w['name']='EMB120_LdgWall';w['pbrMetallicRoughness']['baseColorFactor']=[.035,.042,.041,1];p=g.prim('WALL_LDG_'+s_)[0];p['material']=newmat(w)
    rm_=copy.deepcopy(d['materials'][g.prim('LDG_RING_'+s_)[0]['material']]);rm_['name']='EMB120_LdgRing';rm_['pbrMetallicRoughness'].update(baseColorFactor=[.30,.32,.32,1],roughnessFactor=.45);g.prim('LDG_RING_'+s_)[0]['material']=newmat(rm_)
    fr=copy.deepcopy(d['materials'][g.prim('FRAME_LDG_'+s_)[0]['material']]);fr['name']='EMB120_LdgSeal';fr['pbrMetallicRoughness'].update(baseColorFactor=[.018,.018,.02,1],metallicFactor=0,roughnessFactor=.9);g.prim('FRAME_LDG_'+s_)[0]['material']=newmat(fr)
for m in d['materials']:
    if m['name']=='EMB120_NavCover':m['pbrMetallicRoughness']['baseColorFactor']=[1,1,1,.45]
    if m['name']=='EMB120_LampLens':   # smooth sealed beam, as in the video, no ribs
        for k_ in('normalTexture','occlusionTexture'):m.pop(k_,None)
        m['pbrMetallicRoughness']={'baseColorFactor':[.50,.54,.54,1],'metallicFactor':.85,'roughnessFactor':.20}
    if m['name']=='EMB120_NavWall':m['pbrMetallicRoughness']['baseColorFactor']=[.10,.105,.11,1]
# --- compartments and cowl doors on the grime sheet, contact dirt where things sit close to the walls
GT=tuple(tex('GRIME_'.replace('GRIME','TGRIME')+t) for t in('ALBD','COMP','NORM'));MC={}
def gm(m,f=1.):
    k=(m['name'],f)
    if k not in MC:
        q=copy.deepcopy(m);q['name']=m['name'].replace('PaintGloss','BayPaint')+('' if f==1 else 'b');r=q['pbrMetallicRoughness'];r['baseColorTexture']={'index':GT[0]};r['metallicRoughnessTexture']={'index':GT[1]};q['normalTexture']={'index':GT[2]};q['occlusionTexture']={'index':GT[1]};c=r['baseColorFactor'];r['baseColorFactor']=[min(1,x*f) for x in c[:3]]+[c[3]];MC[k]=newmat(q)
    return MC[k]
import copy,re
ix={n['name']:n for n in d['nodes']}
for pre in('HYD','ELEC'):
    mem=[n for n in d['nodes'] if 'mesh' in n and n['name'].startswith(pre+'_BAY') and 'HIT' not in n['name']]
    pts=np.concatenate([g.acc(d['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION'])+np.array(n.get('translation',[0,0,0])) for n in mem if not re.search('WALL|LIME|RIVET|FRAME|TRIM',n['name'])]);lo=pts.min(0)-.15;h_=.012;dim=np.ceil((pts.max(0)+.15-lo)/h_).astype(int);V=np.zeros(dim);np.add.at(V,tuple(((pts-lo)/h_).astype(int).T),1);V=(V>0).astype(float)
    F=np.fft.rfftn(V);fr=[np.fft.fftfreq(dim[0])[:,None,None],np.fft.fftfreq(dim[1])[None,:,None],np.fft.rfftfreq(dim[2])[None,None]];V=np.fft.irfftn(F*np.exp(-2*(np.pi*2.3)**2*(fr[0]**2+fr[1]**2+fr[2]**2)),dim,axes=(0,1,2))
    for n in d['nodes']:
        if 'mesh' not in n or not n['name'].startswith((pre+'_BAY',pre+'_HATCH')) or 'HIT' in n['name']:continue
        p=d['meshes'][n['mesh']]['primitives'][0];m=d['materials'][p['material']]
        if 'PaintGloss' not in m['name'] or re.search('TRIM|ARM|EDGE|WHITE|BLUE|YELLOW|GREEN|RED|FRAME|BROWN|DIPS',n['name']):continue
        P=g.acc(p['attributes']['POSITION']).astype(float);N=g.acc(p['attributes']['NORMAL']).astype(float);ca=d['accessors'][p['attributes']['COLOR_0']];C=g.acc(p['attributes']['COLOR_0']).astype(float);I=g.acc(p['indices']).reshape(-1,3).astype(int);n0=len(P);wall=bool(re.search('WALL$|LIME',n['name']))
        if wall:P,q_,I=subdiv(P,np.concatenate([N,C],1),I,.055);N=q_[:,:3];C=q_[:,3:];N/=np.linalg.norm(N,axis=1,keepdims=True)
        W_=P+np.array(n.get('translation',[0,0,0]))
        if wall:
            k=np.clip(((W_+N*.006-lo)/h_).astype(int),0,dim-1);occ=np.clip(V[tuple(k.T)]*3.2,0,.72);mxc=1. if ca['componentType']==5126 else {5121:255.,5123:65535.}[ca['componentType']];C[:,:3]*=(1-occ)[:,None]
        a_=np.abs(N).argmax(1);sc=.42 if wall else .30;uv=np.stack([np.where(a_==0,W_[:,2],W_[:,0]),np.where(a_==1,W_[:,2],-W_[:,1])],1)/sc
        dt={5126:np.float32,5121:np.uint8,5123:np.uint16}[ca['componentType']];ci=g.add(np.ascontiguousarray(C if dt==np.float32 else np.round(C),dt),ca['type'])
        if ca.get('normalized'):d['accessors'][ci]['normalized']=True
        p['attributes']={'POSITION':g.add(f32(P),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TANGENT':g.add(tangents(f32(P),f32(N),f32(uv),I),'VEC4'),'TEXCOORD_0':g.add(f32(uv),'VEC2'),'COLOR_0':ci};p['indices']=g.add(idx(I,len(P)),'SCALAR',34963);p['material']=gm(m,1.35 if wall or 'RIVET' in n['name'] else 1.15);add+=len(P)-n0
g.save('src/e1');print('vertices added',add)
