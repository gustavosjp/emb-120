# seamless surface sheets shared by every part that had only a flat colour. No stains and no broad clouds: the simulator sharpens the picture, and a stain of 2 % comes out as mould: ALBD (tints the part's own colour), COMP (occlusion, roughness, metal), NORM (OpenGL green)
import numpy as np
from PIL import Image
S=1024;rng=np.random.default_rng(120);fx=np.fft.fftfreq(S)[None]*S;fy=np.fft.fftfreq(S)[:,None]*S
def spec(b=1.8,lo=2,hi=500,ax=1,ay=1):   # tileable cloud noise 0..1; ax/ay stretch it
    r=np.hypot(fx*ax,fy*ay);w=np.where((r>=lo)&(r<=hi),np.maximum(r,1)**(-b/1.),0);n=np.fft.ifft2(np.fft.fft2(rng.normal(size=(S,S)))*w).real;n=(n-n.mean())/n.std();return n
def st(x,a,b):t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def scratches(n,lmin,lmax,amp=1):   # thin random strokes that wrap round the tile
    from PIL import ImageDraw
    im=Image.new('L',(S*2,S*2),0);d=ImageDraw.Draw(im)
    for _ in range(n):
        x,y=rng.uniform(0,S,2);a=rng.uniform(0,np.pi);l=rng.uniform(lmin,lmax);v=int(rng.uniform(60,255))
        for ox in(0,S):
            for oy in(0,S):
                for sx in(0,-S*2):d.line((x+ox+sx,y+oy,x+ox+sx+l*np.cos(a),y+oy+l*np.sin(a)),fill=v,width=1)
    a=np.asarray(im,float)/255;return np.maximum(np.maximum(a[:S,:S],a[S:,:S]),np.maximum(a[:S,S:],a[S:,S:]))*amp
def out(n,alb,rough,metal,h,occ=None):
    if alb.ndim==2:alb=np.stack([alb]*3,-1)
    srgb=np.where(alb<=.0031308,alb*12.92,1.055*np.clip(alb,0,1)**(1/2.4)-.055);Image.fromarray((np.clip(srgb,0,1)*255+.5).astype(np.uint8)).save(f'texture/EMB120_T{n}_ALBD.PNG')
    o=np.ones((S,S)) if occ is None else occ;Image.fromarray((np.clip(np.stack([o,rough,np.broadcast_to(metal,(S,S))],-1),0,1)*255+.5).astype(np.uint8)).save(f'texture/EMB120_T{n}_COMP.PNG')
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;dy=(np.roll(h,-1,0)-np.roll(h,1,0))/2;v=np.stack([-dx,dy,np.ones_like(h)],-1);v/=np.linalg.norm(v,axis=-1,keepdims=True);Image.fromarray(((v*.5+.5)*255+.5).astype(np.uint8)).save(f'texture/EMB120_T{n}_NORM.PNG')
tint=lambda m,c:1-m[...,None]*(1-np.array(c))   # for bays.py, which takes everything above the first sheet from here
fine=spec(.35,90,470);micro=spec(.1,200,505)
def grain(lo,hi):   # rounded pebbles of one size, 0..1
    c=np.abs(spec(.5,lo,hi));return np.clip(c/1.6,0,1)
flat=lambda v,a,n:v*(1+a*np.clip(n,-2,2))[...,None]*np.ones(3)
# paint: even, satin, only a breath of orange peel
out('PAINT',flat(.930,.001,fine),.41+.010*fine,0.,.004*spec(.6,60,200))
# metal: fine brushing in one direction
ln=spec(.5,20,500,1,.04);out('METAL',flat(.930,.010,ln),.39+.022*ln,.96,.010*ln)
# rubber and dark composites
out('RUBBER',flat(.930,.002,micro),.75+.012*fine,0.,.012*fine)
# cabin plastic: fine moulded grain
gr=grain(130,260);out('PLAST',flat(.985,.002,fine),.52-.03*(gr-.4),0.,.022*gr)
# seat leather: small soft pebbles, a little darker between them
gr=grain(70,150);out('LEATHER',.930*(1+.022*st(gr,0,.35))[...,None]*np.ones(3)*(1+.002*fine)[...,None],.50-.04*(gr-.4),0.,.055*st(gr,0,.8))
# carpet: loops, each one a little different, no stains
y,x=np.mgrid[0:S,0:S]/S;N=128;row=np.floor(y*N);col=np.floor(x*N+.5*(row%2))%N;lx=(x*N+.5*(row%2))%1-.5;ly=(y*N)%1-.5;loop=np.clip(1-(lx**2+ly**2)*4.2,0,1)**.5;own=rng.normal(size=(N,N))[row.astype(int),col.astype(int)]
al=.50+.27*loop*(1+.05*own);out('CARPET',al,np.full((S,S),.94),0.,1.0*loop,.78+.22*loop)
