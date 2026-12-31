# Cabin and cockpit windows after the video (47:47 and 0:50): soft oval shape, hairline seal, cream reveal, dark glass that faces outwards. src/e1 -> src/e2
import shutil,os,json
from gl import *;from PIL import Image,ImageDraw,ImageFilter
Image.MAX_IMAGE_PIXELS=None
for q in('gltf','bin'):shutil.copy(f'src/e1.{q}',f'src/e2.{q}')
g=Gltf('src/e2');d=g.d;f32=lambda a:np.ascontiguousarray(a,np.float32);idx=lambda I,n:I.reshape(-1,1).astype(np.uint16 if n<65536 else np.uint32)
WZ=[2.92,2.25,1.58,.91,.24,-.43,-1.10,-1.77,-2.44,-3.11];WY=.36;A,B,NX=.150,.1725,3.4
p=g.prim('TRIPO_FUSELAGE')[0];P=g.acc(p['attributes']['POSITION']).astype(float);U=g.acc(p['attributes']['TEXCOORD_0']).astype(float);I=g.acc(p['indices']).reshape(-1,3).astype(int)
def skin(s,y,z):   # hull x and uv at (y,z), side s
    T=P[I];k=(T[...,0].mean(1)*s>.6)&(T[...,1].min(1)<=y+1e-9)&(T[...,1].max(1)>=y-1e-9)&(T[...,2].min(1)<=z+1e-9)&(T[...,2].max(1)>=z-1e-9);J=I[k];T=T[k];a,b,c=T[:,0],T[:,1],T[:,2];D=(b[:,2]-a[:,2])*(c[:,1]-a[:,1])-(c[:,2]-a[:,2])*(b[:,1]-a[:,1]);D=np.where(abs(D)<1e-12,1e-12,D);u=((z-a[:,2])*(c[:,1]-a[:,1])-(c[:,2]-a[:,2])*(y-a[:,1]))/D;v=((b[:,2]-a[:,2])*(y-a[:,1])-(z-a[:,2])*(b[:,1]-a[:,1]))/D;m=np.where((u>-1e-5)&(v>-1e-5)&(u+v<1+1e-5))[0]
    if not len(m):return None
    x=a[m,0]+u[m]*(b[m,0]-a[m,0])+v[m]*(c[m,0]-a[m,0]);i=m[np.argmax(x*s)];w=np.array([1-u[i]-v[i],u[i],v[i]]);return (w@T[i])[0],w@U[J[i]]
SG=24;t=np.linspace(0,2*np.pi,SG,endpoint=False);ce,se=np.cos(t),np.sin(t);RZ=np.sign(ce)*np.abs(ce)**(2/NX);RY=np.sign(se)*np.abs(se)**(2/NX)
parts={k:([],[],[]) for k in('SEAL','REVEAL','PANE','PANE_IN')};fit={};miss=0
def surf(s,z0,off,depth,flat=None):
    global miss;o=[]
    for a,b in zip(RZ,RY):
        y,z=WY+b*(B+off),z0+a*(A+off);r=skin(s,y,z)
        if r is None:miss+=1;r=o[-1][3:] if o else (1.15*s,)
        o.append((r[0]-s*depth,y,z,r[0]))
    return np.array([q[:3] for q in o])
def put(k,rings,s,flip=False,cap=False):
    PP,NN,II=parts[k];o=sum(len(q) for q in PP);n=len(rings);V=np.concatenate(rings);J=[]
    for r in range(n-1):
        for i in range(SG):j=(i+1)%SG;a,b,c,e=o+r*SG+i,o+r*SG+j,o+(r+1)*SG+i,o+(r+1)*SG+j;J+=[[a,b,e],[a,e,c]]
    if cap:V=np.concatenate([V,[rings[-1].mean(0)]]);J+=[[o+(n-1)*SG+i,o+(n-1)*SG+(i+1)%SG,o+n*SG] for i in range(SG)]
    J=np.array(J);T=V[J-o];fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])
    if (fn[:,0].sum()*s<0)!=flip:J=J[:,::-1];fn=-fn
    N=np.zeros_like(V)
    for q in range(3):np.add.at(N,J[:,q]-o,fn)
    PP.append(V);NN.append(N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12));II.append(J)
for s in(1,-1):
    for z0 in WZ:
        put('SEAL',[surf(s,z0,.0035,-.0010),surf(s,z0,-.0012,-.0008),surf(s,z0,-.0016,.002)],s)
        put('REVEAL',[surf(s,z0,-.0016,.0015),surf(s,z0,-.005,.004),surf(s,z0,-.010,.0075)],s)
        edge=surf(s,z0,-.0095,.0075)
        inner=[]
        for f in(.62,):
            q=[]
            for a,b in zip(RZ,RY):y,z=WY+b*(B-.0095)*f,z0+a*(A-.0095)*f;r=skin(s,y,z);q.append(((r[0] if r else 1.15*s)-s*.0075,y,z))
            inner.append(np.array(q))
        put('PANE',[edge]+inner,s,cap=True);put('PANE_IN',[edge+[-s*.0006,0,0]],s,flip=True,cap=True)
        S=[(y,z,skin(s,y,z)) for y in np.linspace(WY-.24,WY+.24,9) for z in np.linspace(z0-.22,z0+.22,7)];S=[(y,z,r[1]) for y,z,r in S if r];Y=np.array([[1,y,z,y*y,y*z] for y,z,_ in S]);uv=np.array([q[2] for q in S]);fwd=np.linalg.lstsq(Y,uv,rcond=None)[0];err=np.abs(Y@fwd-uv).max()*8192
        Q=np.array([[1,a,b,a*a,a*b,b*b] for a,b in uv-uv.mean(0)]);inv=np.linalg.lstsq(Q,np.array([[q[0],q[1]] for q in S]),rcond=None)[0];fit[(s,z0)]=(uv.mean(0),inv,uv.min(0),uv.max(0),err)
print('missed rays',miss,'uv fit px',max(round(f[4],1) for f in fit.values()))
def mat(m):d['materials'].append(m);return len(d['materials'])-1
def tx(n):return next(i for i,t_ in enumerate(d['textures']) if n in d['images'][t_['source']]['uri'])
flat=lambda n,c,r:{'name':n,'pbrMetallicRoughness':{'baseColorFactor':c,'metallicFactor':0,'roughnessFactor':r}}
M={'SEAL':mat({**flat('EMB120_WinSeal',[.022,.023,.025,1],.75),'doubleSided':True}),'REVEAL':mat({**flat('EMB120_WinReveal',[.20,.19,.155,1],.6),'doubleSided':True}),'PANE':mat({**flat('EMB120_WinPane',[.012,.017,.021,.62],.03),'alphaMode':'BLEND'}),'PANE_IN':mat({**flat('EMB120_WinPaneIn',[.012,.018,.018,.16],.03),'alphaMode':'BLEND'})}
root=d['scenes'][0]['nodes'];add=0
for k,(PP,NN,II) in parts.items():
    V,N,J=np.concatenate(PP),np.concatenate(NN),np.concatenate(II);add+=len(V);pr={'attributes':{'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TEXCOORD_0':g.add(f32(V[:,1:]),'VEC2')},'indices':g.add(idx(J,len(V)),'SCALAR',34963),'material':M[k]}
    if k=='PANE_IN':q=g.prim('CABIN_GLASS')[0];q.clear();q.update(pr);continue
    d['meshes'].append({'name':'CABIN_WIN_'+k,'primitives':[pr]});d['nodes'].append({'name':'CABIN_WIN_'+k,'mesh':len(d['meshes'])-1});root.append(len(d['nodes'])-1)
# the old black rings stood 13 mm inside the opening: that was the thick black border
q=g.prim('CABIN_BLACK')[0];V=g.acc(q['attributes']['POSITION']).astype(float);J=g.acc(q['indices']).reshape(-1,3).astype(int);near=np.zeros(len(V),bool)
for z0 in WZ:near|=(np.abs(V[:,2]-z0)<.1335)&(np.abs(V[:,1]-WY)<.1835)&(np.abs(V[:,0])>1.04)
rm=near[J].all(1);print('old ring triangles removed',rm.sum(),'of',len(J));J=J[~rm];q['indices']=g.add(idx(J,len(V)),'SCALAR',34963)
# cockpit panes: dark tinted from outside only; from the seat nothing changes, because the back is not drawn and a clear copy takes its place
for n in('TRIPO_GLASS_FRONT_L','TRIPO_GLASS_SIDE_L','TRIPO_GLASS_FRONT_R','TRIPO_GLASS_SIDE_R'):
    me=d['meshes'][next(x for x in d['nodes'] if x['name']==n)['mesh']];q=me['primitives'][0];V=g.acc(q['attributes']['POSITION']).astype(float);J=g.acc(q['indices']).reshape(-1,3).astype(int);N=g.acc(q['attributes']['NORMAL']).astype(float);T=V[J];fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);c=V.mean(0)-np.array([0,.2,4.6]);o=(fn@c)<0;J[o]=J[o][:,::-1]
    N=np.where(((N@c)<0)[:,None],-N,N);at={**q['attributes'],'NORMAL':g.add(f32(N),'VEC3')};front='FRONT' in n
    if 'cp'+str(front) not in M:M['cp'+str(front)]=mat({**flat('EMB120_CockpitPaneOut'+('F' if front else 'S'),[.016,.026,.026,.40] if front else [.012,.016,.017,.50],.02),'alphaMode':'BLEND'})
    old=q['material'];d['materials'][old]['doubleSided']=False;me['primitives']=[{**q,'attributes':at,'indices':g.add(idx(J,len(V)),'SCALAR',34963),'material':M['cp'+str(front)]},{**q,'attributes':{**at,'NORMAL':g.add(f32(-N),'VEC3')},'indices':g.add(idx(J[:,::-1],len(V)),'SCALAR',34963),'material':old}];add+=len(V)
g.save('src/e2');print('vertices added',add)
import sys
if 'geo' in sys.argv:sys.exit()
# ---- paint: new openings, old ones filled with the paint around them, and the blotchy dirt round the cockpit windows taken off
O='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/'
def fillin(a,m,q=4):   # smooth fill of m from its surroundings, solved on a quarter-size copy
    h,w=a.shape[:2];H,W=h//q,w//q;k=(~m[:H*q,:W*q]).astype(np.float32).reshape(H,q,W,q).sum((1,3));b=(a[:H*q,:W*q].astype(np.float32)*(~m[:H*q,:W*q])[...,None]).reshape(H,q,W,q,-1).sum((1,3));hole=k<q*q*.99;b=np.where(k[...,None]>0,b/np.maximum(k,1)[...,None],0);b[hole]=b[~hole].mean(0)
    for h_ in(8,4,2,1):
        for _ in range(120):
            c=np.pad(b,((h_,h_),(h_,h_),(0,0)),mode='edge');c=(c[2*h_:,h_:-h_]+c[:-2*h_,h_:-h_]+c[h_:-h_,2*h_:]+c[h_:-h_,:-2*h_])/4;b[hole]=c[hole]
    up=np.stack([np.asarray(Image.fromarray(b[...,c]).resize((w,h),Image.BICUBIC)) for c in range(b.shape[-1])],-1);o=a.astype(np.float32).copy();o[m]=up[m];return o
for nme in('','_COMP','_NORM'):
    f=f'texture/EMB120_LIVERY{nme}.PNG';b=f'src/LIVERY_BASE{nme}.PNG'
    if not os.path.exists(b):shutil.copy(f,b)
    im=np.array(Image.open(b));S=im.shape[0]
    if nme=='':
        og=np.asarray(Image.open(O+'EMB120_LIVERY.PNG').convert('RGB'));mk=Image.new('L',(1024,1024));dr=ImageDraw.Draw(mk)
        for n in('TRIPO_FUSELAGE','WINDOW_FRAMES'):
            q=g.prim(n)[0];V=g.acc(q['attributes']['POSITION']);UV=g.acc(q['attributes']['TEXCOORD_0']);J=g.acc(q['indices']).reshape(-1,3).astype(int);c=V[J].mean(1)
            for tr in UV[J[(c[:,2]>4.2)&(c[:,2]<6.45)&(c[:,1]>.12)]]:dr.polygon([tuple(x*1024) for x in tr],fill=255,outline=255)
        mk=mk.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(5));bx=mk.getbbox();x0,y0,x1,y1=[v*S//1024 for v in bx];w=np.asarray(mk.crop(bx).resize((x1-x0,y1-y0),Image.BILINEAR),np.float32)[...,None]/255;a=im[y0:y1,x0:x1,:3].astype(np.float32);o=og[y0:y1,x0:x1].astype(np.float32);cl=np.maximum(a,o*.955);im[y0:y1,x0:x1,:3]=np.clip(a*(1-w)+cl*w,0,255);print('cockpit area cleaned',bx)
    for (s,z0),(c,inv,lo,hi,e) in fit.items():
        x0,y0=np.floor(lo*S).astype(int);x1,y1=np.ceil(hi*S).astype(int);gx,gy=np.meshgrid((np.arange(x0,x1)+.5)/S-c[0],(np.arange(y0,y1)+.5)/S-c[1]);W=np.stack([np.ones_like(gx),gx,gy,gx*gx,gx*gy,gy*gy],-1)@inv;dy,dz=np.abs(W[...,0]-WY),np.abs(W[...,1]-z0)
        F=((dz/A)**NX+(dy/B)**NX)**(1/NX);m=((dz<.1325+.021)&(dy<.1825+.021))|(F<1.06);pt=im[y0:y1,x0:x1];pt[...,:3]=np.clip(fillin(pt[...,:3],m),0,255) if nme else pt[...,:3]   # the paint already runs through the openings
        if nme=='':al=np.clip((F-1)*.16*370*1.0+.5,0,1);keep=pt[...,3].astype(np.float32);keep[m]=255;pt[...,3]=np.minimum(keep,al*255)
    Image.fromarray(im).save(f,compress_level=3);print(f)
