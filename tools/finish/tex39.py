"""Texture side of 0.8.39: takes the baked shadows of the old speakers, stencil and hatch off the ceiling, and paints the control columns light grey as in the photos.
Reads src/pre39/EMB120_PARTS_*.PNG, writes texture/ and the build copy."""
from ceil39 import *
from PIL import Image,ImageDraw,ImageFilter
Image.MAX_IMAGE_PIXELS=None;W=4096
g8,O8=prs('src/pre38/EMB120ER_INTERIOR');g0,O0=prs('src/EMB120ER_INTERIOR')
q=[q for q in g8.prim('CK_LINING') if g8.d['accessors'][q['attributes']['POSITION']]['count']==17306][0];P=O8[2][1];U=g8.acc(q['attributes']['TEXCOORD_0']).astype(float);I=g8.acc(q['indices']).reshape(-1,3).astype(int);c0=O0[2][2];u,n=np.unique(c0,return_counts=True);BIG=c0==u[n.argmax()];T=I[BIG[I[:,0]]]
C=P[T].mean(1);T=T[(abs(C[:,0])>.1)&(C[:,1]>.6)&(C[:,2]>4.15)&(C[:,2]<5.6)];V=P[T];UT=U[T]
def uvat(p):   # texture spot of the ceiling right behind a point
    o=np.array([0,YC,p[2]]);d=p-o;d[2]=0;d/=np.linalg.norm(d);t=np.where((V[:,:,2].min(1)<=p[2])&(V[:,:,2].max(1)>=p[2])&(np.sign(V[:,0,0])==np.sign(p[0])))[0]
    e1,e2=V[t,1]-V[t,0],V[t,2]-V[t,0];h=np.cross(d,e2);det=(e1*h).sum(1);ok=abs(det)>1e-12;t,e1,e2,h,det=t[ok],e1[ok],e2[ok],h[ok],det[ok];s=o-V[t,0];a=(s*h).sum(1)/det;r=np.cross(s,e1);b=(r@d)/det;x=(e2*r).sum(1)/det;k=np.where((a>=0)&(b>=0)&(a+b<=1)&(x>.3))[0]
    if not len(k):return None
    k=k[x[k].argmin()];return UT[t[k],0]*(1-a[k]-b[k])+UT[t[k],1]*a[k]+UT[t[k],2]*b[k]
m=Image.new('L',(W,W),0);dr=ImageDraw.Draw(m);cnt=0
for k,ms,rad_px in((0,(291,280,153,289,276),11),(2,(410,414,412,418),9),(3,(539,46,69,65,180),8),(2,(293,),12),(3,(192,189,150,138,96,98,63,64),15),(4,(195,192),12)):   # + the black spot and the white key, moved on 27/12
    Pk,ck=O8[k][1],O0[k][2];uu,nn=np.unique(ck,return_counts=True);Ik=None
    for r,q_ in zip(uu,nn):
        if q_ not in ms:continue
        X=Pk[ck==r]
        if X[:,1].min()<.75 or abs(X[:,0]).min()<.2:continue
        X=X[::max(1,len(X)//140)];X=np.vstack([X]+([(X+X.mean(0))/2,X*.25+X.mean(0)*.75,X.mean(0)[None]] if q_!=539 else []))
        for p in X:
            t=uvat(p.copy())
            if t is not None:x,y=t*W;dr.ellipse([x-rad_px,y-rad_px,x+rad_px,y+rad_px],fill=255);cnt+=1
M_=np.asarray(m)>0
isl=Image.new('L',(W,W),0);di=ImageDraw.Draw(isl)
for t in U[T]*W:di.polygon([tuple(p) for p in t],fill=255)
isl=np.asarray(isl)>0;M_&=isl;ys,xs=np.where(M_);print('ceiling spots',cnt,'px',M_.sum(),xs.min(),xs.max(),ys.min(),ys.max())
b=(max(xs.min()-40,0),max(ys.min()-40,0),min(xs.max()+41,W),min(ys.max()+41,W))
yk=Image.new('L',(W,W),0);dy=ImageDraw.Draw(yk);g9=Gltf('src/pre39/EMB120ER_INTERIOR');YK=[n for n in g9.nodes if n and n.startswith('YOKE_') and n.endswith('_MESH')];oth=Image.new('L',(W,W),0);do=ImageDraw.Draw(oth)
for nd in g9.d['nodes']:
    if 'mesh' not in nd:continue
    for q in g9.d['meshes'][nd['mesh']]['primitives']:
        if g9.d['materials'][q['material']]['name']not in('EMB120_CkParts','EMB120_CkPartsClick') or 'TEXCOORD_0' not in q['attributes']:continue
        t_=g9.acc(q['attributes']['TEXCOORD_0']).astype(float)[g9.acc(q['indices']).reshape(-1,3).astype(int)]*W;D=dy if nd['name'] in YK else do
        for t in t_:D.polygon([tuple(p) for p in t],fill=255)
Y=np.asarray(yk.filter(ImageFilter.MaxFilter(5)))>0;O_=np.asarray(oth)>0;print('column paint px',Y.sum(),'shared with others',(Y&O_).sum());Y&=~O_
def fz(x,r):
    for ax in(0,1):
        x=np.moveaxis(x,ax,0);c_=np.cumsum(np.concatenate([np.zeros((1,)+x.shape[1:]),np.pad(x.astype(float),((r,r),(0,0)),'edge')]),0);x=np.moveaxis((c_[2*r+1:]-c_[:-2*r-1])/(2*r+1),0,ax)
    return x.astype(np.float32)
for f in('ALBD','COMP','NORM'):
    a=np.asarray(Image.open(f'src/pre39/EMB120_PARTS_{f}.PNG').convert('RGB')).copy();s=a[b[1]:b[3],b[0]:b[2]].astype(np.float32);k=M_[b[1]:b[3],b[0]:b[2]];w=isl[b[1]:b[3],b[0]:b[2]]&~k
    lo=s.copy();cur=np.where(w[...,None],s,0);ww=w.astype(np.float32);res=np.zeros_like(s);got=np.zeros(ww.shape,bool)   # fill from the surroundings, widening the reach
    for r in(6,12,24,48,90):
        den=fz(ww,r);num=np.stack([fz(cur[...,i],r) for i in range(3)],-1);hit=(den>.12)&~got&k;res[hit]=(num/np.maximum(den,1e-6)[...,None])[hit];got|=hit
    res=np.stack([fz(np.where(k,res[...,i],s[...,i]).astype(np.float32),7) for i in range(3)],-1);rng=np.random.default_rng(3);yy,xx=np.where(w);pick=rng.integers(0,len(yy),k.sum());bl=np.stack([fz(s[...,i],7) for i in range(3)],-1);grain=(s-bl)[yy[pick],xx[pick]]*.5
    s[k]=res[k]+grain;a[b[1]:b[3],b[0]:b[2]]=s.clip(0,255).astype(np.uint8)
    if f=='ALBD':
        p=a[Y].astype(np.float32);l=p.mean(1);print('column colour before',p.mean(0).round(),'spread',l.std().round(1));t=(l/np.median(l)).clip(.35,1.25)[:,None];a[Y]=(t*np.array([101,108,117])).clip(0,235).astype(np.uint8)
    im=Image.fromarray(a);im.save(f'texture/EMB120_PARTS_{f}.PNG');im.save(f'build/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/texture/EMB120_PARTS_{f}.PNG')
    if f=='ALBD':im.crop((0,3130,900,4096)).save('out/tex39.png')
