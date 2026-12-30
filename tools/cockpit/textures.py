# Usage: textures.py [atlas]   (atlas = only the legend atlas, enough after a change of legends)
# Final PBR sets: colour (sRGB), ORM (occlusion, roughness, metal), normal (OpenGL). numpy + Pillow.
import json, numpy as np, os, sys
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS=None
P=os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..')); os.chdir(P); B='_cockpit/blend/'; D='tools/cockpit/data/'; O='_cockpit/textures/'; os.makedirs(O,exist_ok=True); rng=np.random.default_rng(120)
def L(p,m='L',s=None):
    i=Image.open(p).convert(m); i=i.resize((s,s),Image.LANCZOS) if s and i.size[0]!=s else i; return np.asarray(i,np.float32)/255
def blur(a,r): return np.asarray(Image.fromarray(a.astype(np.float32),'F').filter(ImageFilter.GaussianBlur(r)),np.float32) if False else gb(a,r)
def gb(a,r):
    k=np.exp(-.5*(np.arange(-int(3*r+1),int(3*r+1)+1)/r)**2); k/=k.sum(); n=len(k)//2
    p=np.pad(a,((n,n),(0,0)),'edge'); o=sum(p[i:i+a.shape[0]]*k[i] for i in range(len(k))); p=np.pad(o,((0,0),(n,n)),'edge'); return sum(p[:,i:i+a.shape[1]]*k[i] for i in range(len(k))).astype(np.float32)
def fractal(n,base=8,oct=7,g=.6):
    o=np.zeros((n,n),np.float32); a=1;t=0
    for i in range(oct):
        s=base*2**i
        if s>n: break
        o+=a*np.asarray(Image.fromarray(rng.random((s,s),np.float32)).resize((n,n),Image.BICUBIC)); t+=a; a*=g
    o/=t; return (o-o.mean())/o.std()
def save(n,*c,size=None):
    a=np.stack(c,-1) if len(c)>1 else c[0]; i=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)); i.save(O+n,compress_level=4); print(n,i.size,os.path.getsize(O+n)//1024,'KB')
# ---- legend atlas
N=4096; hg=L('_preview/cockpit-height.png'); ao=np.ones((N,N),np.float32); tint=np.ones((N,N,3),np.float32)
for f in json.load(open('_preview/faces.json')):
    a=np.asarray(Image.open(B+f"ao_{f['n']}.png").convert('L'),np.float32)/255; x,y=round(f['X']),round(f['Y']); h,w=a.shape; h=min(h,N-y); w=min(w,N-x); ao[y:y+h,x:x+w]=a[:h,:w]
    if f['n'] in('over','brk'):   # colour variation of the owner's textured overhead (legends and switches filtered out)
        s=Image.open(D+('col_sw.png' if f['n']=='over' else 'col_br.png')).convert('RGB'); W_,H_=s.size
        s=s.crop((int(W_*.01),int(H_*(.175 if f['n']=='over' else .07)),int(W_*.99),int(H_*(.83 if f['n']=='over' else .90)))).resize((350,max(60,int(350*h/w))),Image.LANCZOS).filter(ImageFilter.MedianFilter(31)).filter(ImageFilter.GaussianBlur(9)).resize((w,h),Image.BICUBIC)
        t=np.asarray(s,np.float32)/255; t=t/t.mean((0,1)); tint[y:y+h,x:x+w]=.45+.55*t
col=L('_preview/cockpit-8k.png','RGB'); ink=np.clip((col.min(-1)-.62)/.12,0,1)[...,None]; ink0=col*.94; n1=fractal(N,6); n2=fractal(N,64,6,.7); hb=gb(hg,1.0)
gx=np.gradient(hb,axis=1); gy=np.gradient(hb,axis=0); rim=np.clip((gb(hg,5)-hg)*-6,0,1)   # raised side of every step
lum=(col[::2,::2].mean(-1)+col[1::2,1::2].mean(-1))/2; paint=((lum>.25)&(lum<.62)).astype(np.float32)
wear=np.clip(rim*1.6*(n2>.35)+.55*((n2>2.35)&(n1>.3)),0,1)*paint; wear=gb(wear,.7)
cav=ao**.75; dirt=1-.16*np.clip(gb(1-ao,10)*2,0,1)
m=(1+.030*n1+.018*n2)*dirt*(.60+.40*cav)
up=lambda a:np.asarray(Image.fromarray(a.astype(np.float32)).resize((2*N,2*N),Image.BILINEAR))
M=up(m); Wr=up(wear)[...,None]
for c in range(3): col[...,c]*=M*up(tint[...,c])
col=col*(1-.55*Wr)+np.array([.70,.71,.71],np.float32)*.55*Wr
col=col*(1-ink)+ink0*ink   # white print stays white: the shadow of the switches made the legends grey
save('EMB120_COCKPIT_ALBD.png',col)
rough=np.where(paint>0,.58,.46)+.05*n1-.16*wear; screws=(np.abs(hg*255-118)<3).astype(np.float32)
save('EMB120_COCKPIT_COMP.png',ao,rough,np.clip(screws*.75+wear*.6,0,1))
hn=hg*255+.55*fractal(N,900,2); hn=gb(hn,.8); k=.055; nx=-np.gradient(hn,axis=1)*k; ny=np.gradient(hn,axis=0)*k; l=1/np.sqrt(nx*nx+ny*ny+1); save('EMB120_COCKPIT_NORM.png',nx*l*.5+.5,ny*l*.5+.5,l*.5+.5)
if sys.argv[1:]==['atlas']: sys.exit()
# ---- large clean parts
save('EMB120_PARTS_ALBD.png',L(B+'parts_col.png','RGB')); save('EMB120_PARTS_COMP.png',L(B+'parts_orm.png','RGB')); save('EMB120_PARTS_NORM.png',L(B+'parts_nrm.png','RGB'))
if not os.path.exists(B+'tripo_col.png'): sys.exit()   # the cockpit that ships no longer has pieces of that model
# ---- pieces from the owner's model: curvature -> worn edges, cavities -> dirt
c=L(B+'tripo_col.png','RGB'); mk=L(D+'tripo_mask.png','RGB'); ao=L(B+'tripo_ao.png'); pt=mk[...,0]; cv=mk[...,1]; ok=(mk.sum(-1)>.05)
v=pt[ok]; print('pointiness',np.percentile(v,[1,10,50,90,99]))
md=np.median(v); ed=np.clip((pt-md-.035)*9,0,1)*ok; n1=fractal(N,10); n2=fractal(N,90,5,.7); lm=c.mean(-1); wear=np.clip(ed*(n2>-.2)+.6*((n2>2.2)&(n1>.2)),0,1); cr=np.clip((md-.03-pt)*9,0,1)*ok
cav=np.where(ok,np.clip(cv,0,1),1); m=(1+.045*n1+.025*n2)*(.55+.45*cav**.8)*(1-.30*cr)
hi=np.where(lm[...,None]<.2,np.array([.34,.35,.36]),np.array([.66,.67,.67])); c=c*m[...,None]; c=c*(1-.6*wear[...,None])+hi*.6*wear[...,None]
save('EMB120_SIDES_ALBD.png',c); save('EMB120_SIDES_COMP.png',ao*(.5+.5*cav),np.clip(.56+.06*n1-.14*wear,.2,.95),np.clip(wear*.65,0,1)); save('EMB120_SIDES_NORM.png',L(D+'tripo_nrm.png','RGB'))
