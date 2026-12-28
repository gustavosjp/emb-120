"""Moves the panel, pedestal, yokes, consoles and seats back (DZ) and up (DY) under the windows. Reads src/pre38, writes pkg. DZ/DY are the only two numbers to change."""
import sys
from gl import *
import numpy as np
DY=float(sys.argv[1]) if len(sys.argv)>1 else .081;DZ=float(sys.argv[2]) if len(sys.argv)>2 else -.274
LIN=.06;SEAT=max(DZ,-.17)            # the seat backs have only 20 cm to the wardrobes behind them
g=Gltf('src/pre38/EMB120ER_INTERIOR');d=g.d;N=d['nodes'];ch={c:i for i,n in enumerate(N) for c in n.get('children',[])}
STAY=('CB_','PANEL_LT_HIT','CK_LINING','CK_POST','CK_WINDOW','SIDE_WIN','CK_OVERHEAD','OH_','OV_','FLP_','SCREEN_OVH','SCREEN_AUX_FLP','WIN_SIGN','CKPT_DOOR','CK_FLOOR','CK_STOWAGE','CAB_','CK_CEIL','CK_VISOR','CK_BULK')
sm=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
S=lambda z:sm((np.asarray(z)-4.44)/(5.45-4.44))       # sills and consoles: nothing at the aft bulkhead, full at the panel
H=lambda y:sm((np.asarray(y)+.6)/.35)                 # nothing at the floor
BEND=('CK_CONSOLE','CK_GLARESHIELD','SCREEN_AUX','CK_PEDESTAL','CK_STATION','CK_FFBOX','CK_MAIN_PANEL')
def shift(c):
    side=(np.abs(c[...,0])>.62)&(c[...,2]<5.62);s=np.where(side,S(c[...,2]),1.);return np.where((np.abs(c[...,0])<.16)&(c[...,1]>.475),0.,s)   # compass and standby box hang on the centre post
def bbox(i,o=np.zeros(3)):
    n=N[i];o=o+np.array(n.get('translation',[0,0,0]));r=[np.zeros((0,3))]
    if 'mesh' in n:r+=[g.acc(q['attributes']['POSITION'])[:,:3].astype(float)+o for q in d['meshes'][n['mesh']]['primitives']]
    for c in n.get('children',[]):r.append(bbox(c,o))
    return np.concatenate(r)
def comps(V,I):
    u,w=np.unique(V.round(4),axis=0,return_inverse=True);w=w.ravel();T=w[I];par=np.arange(len(u))
    while True:
        m=par[T].min(1);p2=par.copy()
        for k in range(3):np.minimum.at(p2,T[:,k],m)
        p2=p2[p2]
        if (p2==par).all():return par[w],w,T
        par=p2
def deck(V,s,I):
    # top of the glareshield: its front edge stays on the windshield, the rest stretches back
    c,_,_=comps(V,I);out=s.copy()
    for r in np.unique(c):
        k=np.where(c==r)[0];P=V[k]
        if P[:,2].max()<6.05:continue
        xs=np.arange(0,.86,.04);ax=np.abs(P[:,0]);fr=np.array([P[np.abs(ax-x)<.05,2].max() if (np.abs(ax-x)<.05).any() else np.nan for x in xs]);ok=~np.isnan(fr);f=np.interp(ax,xs[ok],fr[ok]);st=np.minimum(5.72,f-.08)
        out[k]*=1-np.clip((P[:,2]-st)/(f-.02-st),0,1);print('deck front edge',np.round(fr,2).tolist())
    return out
bent=set();off={};done={}
for i,n in enumerate(N):
    pa=N[ch[i]]['name'] if i in ch else None
    if pa and pa.startswith(BEND) and 'mesh' in N[ch[i]]:
        assert ch[i] not in ch and 'translation' not in N[ch[i]] or N[ch[i]].get('translation')==[0,0,0],n['name']   # child of a bent part
    elif pa:continue
    if n['name'].startswith(STAY):continue
    if n['name'].startswith('CK_SEAT') or n['name'].startswith('PILOT_'):off[i]=np.array([0,0,SEAT]);continue
    if n['name'].startswith(BEND) and 'mesh' in n:
        assert 'rotation' not in n;bent.add(n['name']);o=np.array(n.get('translation',[0,0,0]))
        for q in d['meshes'][n['mesh']]['primitives']:
            a=q['attributes']['POSITION']
            if a in done:q['attributes']['POSITION']=done[a];continue
            V=g.acc(a)[:,:3].astype(float)+o
            if not len(V):continue
            W=V.copy();s=shift(V)
            if n['name']=='CK_GLARESHIELD' and V[:,2].max()>6.05:s=deck(V,s,g.acc(q['indices']).reshape(-1,3).astype(int))
            W[:,2]+=DZ*s;W[:,1]+=DY*s*H(V[:,1])
            q['attributes']['POSITION']=done[a]=g.add(np.asarray(W-o,np.float32),'VEC3')
            ac=d['accessors'][done[a]];ac['min']=(W-o).min(0).tolist();ac['max']=(W-o).max(0).tolist()
        continue
    B=bbox(i);B=B if len(B) else np.array([n.get('translation',[0,0,0])],float);c=(B.min(0)+B.max(0))/2
    if n['name'].endswith('_HIT') and n['name'][:-4] in g.nodes:
        T=bbox(next(j for j,m in enumerate(N) if m['name']==n['name'][:-4]));c=(T.min(0)+T.max(0))/2 if len(T) else c
    s=float(shift(c));off[i]=np.array([0,DY*s*float(H(c[1])),DZ*s])
for i,o in off.items():
    n=N[i];assert 'matrix' not in n;n['translation']=(np.array(n.get('translation',[0,0,0]))+o).tolist()
k=0
for a in d['animations']:
    for c in a['channels']:
        t=c['target']
        if t['path']=='translation' and t['node'] in off:
            sp=a['samplers'][c['sampler']];assert sp['interpolation'] in('LINEAR','STEP')
            sp=dict(sp);sp['output']=g.add(np.asarray(g.acc(sp['output']).astype(float)+off[t['node']],np.float32),'VEC3',None);a['samplers'].append(sp);c['sampler']=len(a['samplers'])-1;k+=1
# ragged edge of the ceiling lining beside the windows: dive behind the window frame instead of ending in front of it
for q in g.prim('CK_LINING'):
    V=g.acc(q['attributes']['POSITION'])[:,:3].astype(float)
    if len(V)<5000 or V[:,2].max()<6.1:continue
    I=g.acc(q['indices']).reshape(-1,3).astype(int);_,w,T=comps(V,I);T=T[(T[:,0]!=T[:,1])&(T[:,1]!=T[:,2])&(T[:,0]!=T[:,2])];e=np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1);u,c=np.unique(e,axis=0,return_counts=True)
    Q=np.zeros((w.max()+1,3));Q[w]=V;b=Q[np.unique(u[c==1])];b=b[(b[:,1]>.35)&(b[:,2]>4.3)&(b[:,2]<5.75)]
    k=np.where((V[:,1]>.3)&(V[:,2]>4.25)&(V[:,2]<5.9))[0];D=np.concatenate([np.sqrt(((V[p][:,None]-b[None])**2).sum(2)).min(1) for p in np.array_split(k,40)])
    o=V[k]*[1,1,0]-[0,.117,0];o/=np.linalg.norm(o,axis=1)[:,None];W=V.copy();W[k]+=o*(LIN*sm(1-D/.14)*sm((np.abs(V[k,0])-.2)/.14))[:,None]
    q['attributes']['POSITION']=g.add(np.asarray(W,np.float32),'VEC3');print('lining edge points',len(b),'moved',int((D<.14).sum()))
# bare strip between the window frame and the lining, aft of each side window: a plain skin just inside the dark backing
E=Gltf('pkg/EMB120ER');T=np.concatenate([E.acc(q['attributes']['POSITION'])[:,:3].astype(float)[E.acc(q['indices']).reshape(-1,3).astype(int)] for q in E.prim('COCKPIT_SHADOW')])
ys=np.linspace(.12,.98,30);zs=np.linspace(4.36,4.80,16)
def inner(T,y,z):
    a,b,c=T[:,0],T[:,1],T[:,2];p=np.array([y,z]);f=lambda u,v:(v[:,1]-u[:,1])*(p[1]-u[:,2])-(v[:,2]-u[:,2])*(p[0]-u[:,1])
    A,B,C=f(b,c),f(c,a),f(a,b);m=((A>=0)&(B>=0)&(C>=0))|((A<=0)&(B<=0)&(C<=0));m&=np.abs(A+B+C)>1e-12
    return ((A*a[:,0]+B*b[:,0]+C*c[:,0])/(A+B+C+1e-30))[m]
lin=max(g.prim('CK_LINING'),key=lambda q:d['accessors'][q['attributes']['POSITION']]['count']);LV=g.acc(lin['attributes']['POSITION'])[:,:3].astype(float);LU=g.acc(lin['attributes']['TEXCOORD_0']).astype(np.float32)
for sd in(1,-1):
    X=np.full((30,16),np.nan)
    for i,y in enumerate(ys):
        for j,z in enumerate(zs):
            h=inner(T,y,z)*sd;h=h[h>.5]
            if len(h):X[i,j]=h.min()-.006
    ok=~np.isnan(X);print('strip',sd,'covered',int(ok.sum()),'of',ok.size)
    P=np.array([[sd*(X[i,j] if ok[i,j] else 0),ys[i],zs[j]] for i in range(30) for j in range(16)]);F=[]
    for i in range(29):
        for j in range(15):
            if ok[i:i+2,j:j+2].all():
                a=i*16+j;q4=[(a,a+1,a+17),(a,a+17,a+16)];F+=q4 if sd>0 else [t[::-1] for t in q4]
    F=np.array(F);nr=np.zeros_like(P);cr=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    if cr[:,0].mean()*sd>0:F=F[:,::-1];cr=-cr
    for kk in range(3):np.add.at(nr,F[:,kk],cr)
    ln=np.linalg.norm(nr,axis=1);nr[ln>0]/=ln[ln>0][:,None];nr[ln==0]=[-sd,0,0]
    use_=np.unique(F);mp=np.full(len(P),-1);mp[use_]=np.arange(len(use_));P=P[use_];nr=nr[use_];F=mp[F]
    ref=LU[np.linalg.norm(LV-[sd*1.0,.95,4.6],axis=1).argmin()]
    q={k_:v for k_,v in lin.items() if k_!='attributes'};at={}
    for k_,ai in lin['attributes'].items():
        o_=g.acc(ai);t_=d['accessors'][ai]['type']
        if k_=='POSITION':arr=np.asarray(P,np.float32)
        elif k_=='NORMAL':arr=np.asarray(nr,np.float32)
        elif k_=='TANGENT':arr=np.tile(np.array([0,0,1,1],np.float32),(len(P),1))
        elif k_=='TEXCOORD_0':arr=np.tile(ref,(len(P),1)).astype(np.float32)
        else:arr=np.tile(o_[np.linalg.norm(LV-[sd*1.0,.95,4.6],axis=1).argmin()],(len(P),1)).astype(np.float32 if o_.dtype.kind=='f' else o_.dtype)
        at[k_]=g.add(arr,t_)
    q['attributes']=at;q['indices']=g.add(F.astype(np.uint32).reshape(-1,1),'SCALAR',34963);g.prim('CK_LINING').append(q)
g.save('pkg/EMB120ER_INTERIOR');print('moved',len(off),'bent',sorted(bent),'animations',k,'seats',SEAT)
