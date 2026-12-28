"""0.8.39: the rear edge of both windshields goes 5.7 cm (top) to 8.4 cm (bottom) further back, sliding on the hull, so the post is as narrow as in the photos.
Measured on four cockpit photos (postchk.py) and seen on two outside photos (post 18 % of the side window's width, ours was 36 %). Reads src/pre39, writes pkg/ and build/lodout."""
import numpy as np,sys
from winmove import samp,YC
R0=1.1;_S=np.load('out/grid36.npy');_L=np.load('out/loops39.npz');cub=lambda x:(lambda t:t*t*(3-2*t))(np.clip(x,0,1))
_r=lambda z,v:samp(_S,z,np.degrees(v/R0))
def _aft(L):
    y=YC+_r(L[:,0],L[:,1])*np.sin(L[:,1]/R0);x=_r(L[:,0],L[:,1])*np.cos(L[:,1]/R0);k=(y>.455)&(y<.84)&(x>.4);Q=np.c_[y,L[:,0],L[:,1]][k];m=np.polyfit(Q[:,0],Q[:,1],1);far=Q[:,1]>np.polyval(m,Q[:,0])+.12;return Q
_F=_aft(_L['f1'])
# rear edge: for each height the smallest z of the outline
_ys=np.linspace(.47,.83,19);_ze=np.array([_F[abs(_F[:,0]-y)<.012][:,1].min() for y in _ys]);_c=np.polyfit(_ys,_ze,2)
def edge(y):
    y=np.asarray(y,float);a,b=.47,.83;d=np.polyder(_c);yc=np.clip(y,a,b);return np.polyval(_c,yc)+np.polyval(d,yc)*(y-yc)
def amount(y):y=np.asarray(y,float);return np.interp(y,[.45,.80],[.084,.057])*cub((y-.27)/.13)*(1-cub((y-.86)/.15))
def dz(z,y):
    u=z-edge(y);return -amount(y)*np.where(u<0,.5*cub((u+.150)/.150)+.5*np.clip((u+.150)/.150,0,1),1-cub(u/.36))
def loop(L):y=YC+_r(L[:,0],L[:,1])*np.sin(L[:,1]/R0);x=_r(L[:,0],L[:,1])*np.cos(L[:,1]/R0);return np.c_[L[:,0]+dz(L[:,0],y)*cub((x-.12)/.2),L[:,1]]
def hn(z,v,h=.01):
    p=lambda z,v:np.c_[_r(z,v)*np.cos(v/R0),YC+_r(z,v)*np.sin(v/R0),z];n=np.cross(p(z,v+h)-p(z,v-h),p(z+h,v)-p(z-h,v));n/=np.linalg.norm(n,axis=1,keepdims=True);return n*np.sign((n*np.c_[np.cos(v/R0),np.sin(v/R0),0*v]).sum(1))[:,None]
def warp(P,N=None):   # xyz (both sides) -> xyz ; keeps the depth under the skin
    P=np.asarray(P,float);Q=P.copy();k=(P[:,2]>4.9)&(P[:,2]<6.1)&(P[:,1]>.26)&(P[:,1]<1.03)&(abs(P[:,0])>.1)
    if not k.any():return Q,(None if N is None else N.copy()),np.zeros(len(P))
    p=P[k];sg=np.sign(p[:,0]);v=np.arctan2(p[:,1]-YC,abs(p[:,0]))*R0;r=np.hypot(p[:,0],p[:,1]-YC);s=_r(p[:,2],v);e=r-s;ys=YC+s*np.sin(v/R0);d=dz(p[:,2],ys)*cub((e+.095)/.035)*(1-cub((e-.05)/.05))*cub((abs(p[:,0])-.12)/.2);z2=p[:,2]+d;r2=_r(z2,v)+e;Q[k]=np.c_[sg*r2*np.cos(v/R0),YC+r2*np.sin(v/R0),z2];M=None
    if N is not None:
        M=N.astype(float).copy();a,b=hn(p[:,2],v),hn(z2,v);t=(b-a)*np.c_[sg,np.ones((len(sg),2))];m=M[k][:,:3]+np.sign((M[k][:,:3]*a*np.c_[sg,np.ones((len(sg),2))]).sum(1))[:,None]*t;m/=np.maximum(np.linalg.norm(m,axis=1,keepdims=True),1e-9);j=abs(d)>1e-6;I=np.where(k)[0][j];M[I,:3]=m[j]
    D=np.zeros(len(P));D[k]=d;return Q,M,D
SKIP=('WIPER','HIT','SEAT','CK_GLARE','CK_PANEL','GEAR','PROP')
def model(g,skip=SKIP,only=None,quiet=False):
    d=g.d;done={}
    par={c:i for i,n in enumerate(d['nodes']) for c in n.get('children',[])}
    def org(i):
        t=np.zeros(3)
        while i is not None:
            n=d['nodes'][i]
            if 'rotation' in n or 'scale' in n or 'matrix' in n:return None
            t+=np.array(n.get('translation',(0,0,0)),float);i=par.get(i)
        return t
    for i,n in enumerate(d['nodes']):
        if 'mesh' not in n or any(s in n.get('name','') for s in skip) or (only and not only(n['name'])):continue
        t=org(i)
        if t is None:continue
        for q in d['meshes'][n['mesh']]['primitives']:
            at=q['attributes'];key=(at['POSITION'],at.get('NORMAL'))
            if key in done:at['POSITION'],at['NORMAL']=done[key] if done[key] else key;continue
            P=g.acc(at['POSITION'])[:,:3].astype(float)+t;N=g.acc(at['NORMAL']).astype(float) if 'NORMAL' in at else None;Q,M,D=warp(P,N)
            if abs(D).max()<2e-4:done[key]=None;continue
            at['POSITION']=g.add(np.ascontiguousarray(Q-t,np.float32),'VEC3')
            if M is not None:at['NORMAL']=g.add(np.ascontiguousarray(M[:,:3],np.float32),'VEC3')
            done[key]=(at['POSITION'],at.get('NORMAL'))
            if not quiet:print(f"   {n['name']:28} {d['materials'][q['material']]['name']:24} {int((abs(D)>2e-4).sum()):6} pts, up to {abs(D).max()*100:.1f} cm")
def clear(g):   # the simplified cockpit of the far models must not cut into the window openings
    from win36 import inside,offset,resample,zv
    s1,f1=_L['s1'],loop(_L['f1']);d=g.d;A_=[offset(resample(s1,300),.030),offset(resample(f1,300),.024)]
    for n in d['nodes']:
        if 'mesh' not in n or not n.get('name','').startswith('CKPROXY_') or 'rotation' in n or any(k in n['name'] for k in('YOKE','GLARE','PANEL','SEAT')):continue
        t=np.array(n.get('translation',(0,0,0)),float)
        for q in d['meshes'][n['mesh']]['primitives']:
            P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float)+t;I=g.acc(q['indices']).reshape(-1,3).astype(int);v=np.arctan2(P[:,1]-YC,abs(P[:,0]))*R0;e=np.hypot(P[:,0],P[:,1]-YC)-_r(P[:,2],v);b=np.zeros(len(P),bool);k=np.where((e>-.10)&(P[:,2]>4.3)&(P[:,2]<6.05)&(P[:,1]>.2)&(abs(P[:,0])>.07))[0]
            if not len(k):continue
            C=P[I].mean(1);vc=np.arctan2(C[:,1]-YC,abs(C[:,0]))*R0;ec=np.hypot(C[:,0],C[:,1]-YC)-_r(C[:,2],vc);bad=np.zeros(len(I),bool)
            for L in A_:
                b[k]|=inside(L,np.c_[P[k,2],v[k]]);m=np.where((ec>-.10)&(C[:,2]>4.3)&(C[:,2]<6.05)&(abs(C[:,0])>.07))[0]
                if len(m):bad[m]|=inside(L,np.c_[C[m,2],vc[m]])
            bad|=b[I].any(1)
            if bad.any():print('   out of the openings',n['name'],int(bad.sum()),'of',len(I));q['indices']=g.add(I[~bad].reshape(-1,1).astype(np.uint32),'SCALAR',34963)
if __name__=='__main__':
    from gl import *
    print('edge',edge([.45,.6,.8]).round(3),'now',(edge([.45,.6,.8])-amount([.45,.6,.8])).round(3))
    for a,b in(('EMB120ER','pkg/EMB120ER'),*((f'EMB120ER_LOD{i}',f'build/lodout/EMB120ER_LOD{i}') for i in(1,2,3))):
        g=Gltf('src/pre39/'+a);print(a);model(g,quiet=True);clear(g);g.save(b)
