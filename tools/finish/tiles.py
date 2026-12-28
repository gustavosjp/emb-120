# seamless wear sheets shared by every part that had only a flat colour: ALBD (tints the part's own colour), COMP (occlusion, roughness, metal), NORM (OpenGL green)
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
tint=lambda m,c:1-m[...,None]*(1-np.array(c))
big=spec(1.5,3,60);mid=spec(1.3,6,200);fine=spec(.6,60,480)
# paint: smudges, thin rubs, a few chips
sm=st(big+.6*mid,-.5,2.9);sc=scratches(150,15,120);chip=st(spec(1.25,12,300)+.35*big,3.0,3.15)
al=tint(sm*.42,(.55,.50,.43))*(1-.06*st(mid,-.5,1.5))[...,None]*(1+.0*fine)[...,None];al=al*(1-chip*.55)[...,None]*(1-sc*.10)[...,None]
out('PAINT',al,.40+.055*mid+.05*sm+.03*fine+.18*chip+.10*sc,0.,.35*spec(1.0,40,200)*.16+.05*fine-1.2*chip-.12*sc)
# metal: rolled sheet with rubs, dull stains and fine lines
ln=spec(.8,8,480,1,.05);sw=scratches(700,20,160);stn=st(big+.6*mid,-.4,3.0)
al=tint(stn*.5,(.50,.46,.40))*(1-.05*st(ln,0,2))[...,None];out('METAL',al,.36+.05*ln+.10*st(mid,0,2)+.17*stn+.08*sw,1-.35*stn,.05*ln-.18*sw+.03*fine)
# rubber and dark composites
al=tint(st(big+.7*mid,-.5,2.9)*.45,(.62,.58,.52));out('RUBBER',al,.74+.06*mid+.06*sm+.04*fine,0.,.16*fine+.10*spec(1.0,30,300))
# cabin plastic: fine leather-like grain and touch marks
cell=np.abs(spec(.9,60,190));al=tint(sm*.13,(.62,.56,.46))*(1-.025*st(mid,0,2))[...,None];out('PLAST',al,.52+.05*mid+.06*sm-.05*st(cell,0,1),0.,.32*np.clip(cell,0,1.6)-.1*scratches(60,10,80))
# seat upholstery: soft creased leather
cr=np.abs(spec(1.15,14,220));al=tint(sm*.13,(.60,.54,.45))*(1-.13*(1-st(cr,0,.35)))[...,None];out('LEATHER',al,.46+.06*mid+.08*sm+.10*(1-st(cr,0,.3)),0.,.30*st(cr,0,.7)+.10*fine,1-.25*(1-st(cr,0,.25)))
# carpet: loops
y,x=np.mgrid[0:S,0:S]/S;N=128;row=np.floor(y*N);lx=(x*N+.5*(row%2))%1-.5;ly=(y*N)%1-.5;loop=np.clip(1-(lx**2+ly**2)*4.2,0,1)**.5;t=spec(.3,40,200)
al=(.55+.65*loop+.13*t+.10*mid)[...,None]*tint(sm*.3,(.9,.85,.75));al=np.clip(al/1.25,0,1);out('CARPET',al,np.full((S,S),.94),0.,3.*loop+.4*t,.55+.45*loop)
