"""0.8.36: cockpit windows shaped after two real photos solved on our hull (sidecam.py, frontcam.py) and the APM corners; smooth grey trims instead of the puffy studded ones.
Reads pristine copies in src/pre36 (taken from pkg/ and the LODs after ohcol.py and beacon35.py). Run before pack.sh."""
from gl import *
import os,shutil,copy,sys
from PIL import Image
from winmove import grid,samp,YC,sm,f32,split
R0=1.1;rad=np.radians
def zv(P):P=np.asarray(P,float);return np.c_[P[:,2],rad(np.degrees(np.arctan2(P[:,1]-YC,abs(P[:,0]))))*R0]
def hull(S,q,e=0,sd=1):
    q=np.atleast_2d(q);a=q[:,1]/R0;r=samp(S,q[:,0],np.degrees(a))+e;return np.c_[sd*r*np.cos(a),YC+r*np.sin(a),q[:,0]]
def loop(g,n):   # ordered border of the biggest glass sheet
    q=g.prim(n)[0];P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);_,w=np.unique(P.round(4),axis=0,return_inverse=True);w=w.ravel();J=w[I];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])]
    E=np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1);u,c=np.unique(E,axis=0,return_counts=True);X=np.zeros((w.max()+1,3));X[w]=P;ad={}
    for a,b in u[c==1]:ad.setdefault(a,[]).append(b);ad.setdefault(b,[]).append(a)
    q_=zv(X);ctr=(q_.min(0)+q_.max(0))/2;best=[]
    for s in ad:   # walk from every start is wasteful: walk unvisited ones
        if any(s in b for b in best):continue
        path=[s];prev=None
        while True:
            nx=[t for t in ad[path[-1]] if t!=prev and t not in path[1:]]
            if not nx or nx[0]==s and len(path)>2:break
            nx=sorted(nx,key=lambda t:-np.linalg.norm(q_[t]-ctr));prev=path[-1];path.append(nx[0])
            if len(path)>3000 or path[-1]==s:break
        best.append(path)
    L=max(best,key=lambda b:np.ptp(q_[b],axis=0).sum());return q_[L]
def resample(L,n):
    C=np.vstack([L,L[:1]]) if np.linalg.norm(L[0]-L[-1])>1e-9 else L;s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];t=np.linspace(0,s[-1],n,endpoint=False);return np.c_[np.interp(t,s,C[:,0]),np.interp(t,s,C[:,1])]
def ccw(L):
    x,y=L.T;return L if (x*np.roll(y,-1)-y*np.roll(x,-1)).sum()>0 else L[::-1]
def fillet(V,r):   # closed polygon, radius list (0 = keep)
    o=[];n=len(V)
    for i in range(n):
        if r[i]==0:o.append(V[i]);continue
        a,b,c=V[i-1],V[i],V[(i+1)%n];u=(a-b)/np.linalg.norm(a-b);w=(c-b)/np.linalg.norm(c-b);t=min(r[i],.45*np.linalg.norm(a-b),.45*np.linalg.norm(c-b));A,B=b+u*t,b+w*t
        for k in np.linspace(0,1,9):o.append((1-k)**2*A+2*k*(1-k)*b+k*k*B)
    return np.array(o)
def corners(L,D):n=(L-L.mean(0))/np.ptp(L,axis=0);return [int(np.argmax(n@np.array(d))) for d in D]
def match(A,ca,B,cb,n=36):   # corresponding points on two loops, corner to corner
    def arcs(L,c):
        o=[]
        for i in range(4):
            a,b=c[i],c[(i+1)%4];k=np.arange(a,b+1 if b>a else b+len(L)+1)%len(L);T=L[k];s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(T,axis=0),axis=1))];t=np.linspace(0,s[-1],n,endpoint=False);o.append(np.c_[np.interp(t,s,T[:,0]),np.interp(t,s,T[:,1])])
        return np.concatenate(o)
    return arcs(A,ca),arcs(B,cb)
#            front-lower ... order counter-clockwise in (z, v): rear-lower, front-lower, front-upper, rear-upper
DS=[(-1,-1),(1,-1),(.25,1),(-1,1)];DF=[(-.3,-1.),(1,-.1),(.05,1),(-1,.6)]
SIDE3=[(1.166,.262,4.655),(1.115,.300,5.011),(1.075,.325,5.250),(.985,.342,5.445),(.951,.463,5.340),(.894,.605,5.219),(.805,.808,5.047),(.919,.812,4.814),(.951,.808,4.650),(1.036,.642,4.655),(1.154,.317,4.655)]
SR=[.045,0,0,.055,0,0,.06,0,.055,0,0]
OT,OB=(.604,.850,5.155),(.862,.386,5.608)
TOP=[(.085,.891,5.364),(.22,.888,5.318),(.37,.878,5.262),(.524,.860,5.192),(.604,.850,5.155)]
def targets(g,S):
    s0=resample(ccw(loop(g,'TRIPO_GLASS_SIDE_L')),600);f0=resample(ccw(loop(g,'TRIPO_GLASS_FRONT_L')),800)
    s1=resample(ccw(fillet(zv(SIDE3),SR)),600)
    c=corners(f0,[(0,0)]*0) if 0 else None
    t,b=zv([OT])[0],zv([OB])[0];X=hull(S,f0);oT=np.argmax((-f0[:,0]*.75+f0[:,1]*.0)-(X[:,0]<.45)*9);oB=np.argmin(np.linalg.norm(X-np.array([.81,.45,5.53]),axis=1)-(X[:,0]>.7)*0)
    iT=np.argmin(np.linalg.norm(X-np.array([X[:,0].min(),.95,5.2]),axis=1));iB=np.argmin(np.linalg.norm(X-np.array([X[:,0].min(),.43,6.0]),axis=1));n=len(f0)
    def arc(a,b_):return np.arange(a,b_+1 if b_>a else b_+n+1)%n
    # ccw order in (z,v): going round, find which way iT->oT avoids the bottom
    k1=arc(iT,oT);k2=arc(oB,iB);inner=arc(iB,iT);dT,dB=t-f0[oT],b-f0[oB]
    if len(k1)>n*.6 or len(k2)>n*.6:raise SystemExit('loop direction')
    w=np.linspace(0,1,len(k1))**2;tp=zv(TOP);sp=np.r_[0,np.cumsum(np.linalg.norm(np.diff(tp,axis=0),axis=1))];tt=np.linspace(0,sp[-1],len(k1));top=np.c_[np.interp(tt,sp,tp[:,0]),np.interp(tt,sp,tp[:,1])];w=np.linspace(1,0,len(k2))**2;bot=f0[k2]+w[:,None]*dB
    top=top[np.linalg.norm(top-t,axis=1)>.09];bot=bot[np.linalg.norm(bot-b,axis=1)>.17]
    mid=np.array([np.array(OT)*(1-k)+np.array(OB)*k for k in np.linspace(.12,.88,7)]);V=np.concatenate([top[::4],[t],zv(mid),[b],bot[::4],(f0[inner]+np.linspace(0,1,len(inner))[:,None]*(top[0]-f0[iT]))[1:-1:4]]);r=np.zeros(len(V));nt=len(top[::4]);r[nt]=.055;r[nt+8]=.085
    f1=resample(fillet(V,r),800)
    def cs(L,T):return [int(np.argmin(np.linalg.norm(L-p,axis=1))) for p in T]
    cf=[iT,oT,oB,iB];cf1=cs(f1,[tp[0],t,b,f0[iB]]);A,B=match(f0,cf,f1,cf1);A2,B2=match(s0,corners(s0,DS),s1,corners(s1,DS));return s0,s1,f0,f1,np.concatenate([A,A2]),np.concatenate([B,B2])
def field(A,B):
    vv=np.linspace(-.05,1.73,28);zz=np.linspace(4.42,6.2,36);an=np.concatenate([np.c_[np.full(28,4.42),vv],np.c_[zz,np.full(36,.02)],np.c_[np.full(20,6.15),np.linspace(.02,.45,20)]]);P=np.concatenate([A,an]);D=np.concatenate([B-A,0*an]);n=len(P)
    U=lambda r2:np.where(r2>0,.5*r2*np.log(r2+1e-20),0)
    K=U(((P[:,None]-P[None])**2).sum(2))+np.eye(n)*2e-5;Q=np.c_[np.ones(n),P];M=np.block([[K,Q],[Q.T,np.zeros((3,3))]]);c=np.linalg.solve(M,np.r_[D,np.zeros((3,2))])
    def f(q):
        o=np.zeros_like(q)
        for i in range(0,len(q),4000):
            x=q[i:i+4000];o[i:i+4000]=U(((x[:,None]-P[None])**2).sum(2))@c[:n]+np.c_[np.ones(len(x)),x]@c[n:]
        z,v=q.T;m=sm((z-4.42)/.06)*(1-sm((z-6.08)/.07))*sm((v-.02)/.08)*1.;return o*m[:,None]
    return f
def warp(P,S,F):
    q=zv(P);e=np.hypot(P[:,0],P[:,1]-YC)-samp(S,q[:,0],np.degrees(q[:,1]/R0));d=F(q)*(1-sm((-e-.12)/.10))[:,None]*np.c_[np.ones(len(P)),sm((abs(P[:,0])-.01)/.06)];return np.where(np.abs(d).max(1,keepdims=True)>1e-7,hull(S,q+d,e,np.where(P[:,0]<0,-1,1)),P)
def stitch(g,prims,old,name):
    """Vertices that sat on a longer neighbour edge stay on it after the move, otherwise the skin opens thin cracks."""
    P=np.concatenate([old[id(q['attributes'])] for q in prims]);A=[g.acc(q['attributes']['POSITION']) for q in prims];Q=np.concatenate([a[:,:3] for a in A]).astype(float);o=0;I=[]
    for q,a in zip(prims,A):I.append(g.acc(q['indices']).reshape(-1,3).astype(int)+o);o+=len(a)
    I=np.concatenate(I);_,f,w=np.unique(P.round(4),axis=0,return_index=True,return_inverse=True);w=w.ravel();p,q_=P[f],Q[f].copy();J=w[I];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])]
    E=np.sort(np.concatenate([J[:,[0,1]],J[:,[1,2]],J[:,[2,0]]]),1);u,c=np.unique(E,axis=0,return_counts=True);bd=u[c==1];mv=np.abs(q_-p).max(1)>1e-6;bv=np.unique(bd);bd=bd[mv[bd].any(1)];L=np.linalg.norm(p[bd[:,1]]-p[bd[:,0]],axis=1);bd=bd[np.argsort(-L)];n=0;fixed=set()
    from collections import defaultdict
    for a,b in bd:
        v=p[b]-p[a];l=v@v
        t=(p[bv]-p[a])@v/l;k=(t>.002)&(t<.998);k[k]&=np.linalg.norm(p[bv[k]]-p[a]-t[k][:,None]*v,axis=1)<1.5e-3
        for i,tt in zip(bv[k],t[k]):
            if i in fixed:continue
            q_[i]=q_[a]*(1-tt)+q_[b]*tt+(p[i]-p[a]-tt*v);fixed.add(i);n+=1
    if n:
        print('   stitched',name,n);new=q_[w]
        k=np.abs(new-Q).max(1)<5e-7;same={}   # vertices welded in the old mesh keep one position
        o=0
        for q,a in zip(prims,A):
            i=q['attributes']['POSITION'];R=f32(new[o:o+len(a)]);o+=len(a)
            if i not in same:same[i]=g.add(R,'VEC3')
            q['attributes']['POSITION']=same[i]
def fill(g,name):
    """Closes the small cracks the skin already had (loops of up to 5 corners and 12 cm2)."""
    from loops36 import loops
    prims,P,f,w,p,L=loops(g,name);st=np.r_[0,np.cumsum([g.d['accessors'][q['attributes']['POSITION']]['count'] for q in prims])];add={};N=0
    extra=[];flat_=0
    for l in L:   # long borders: a sharp notch in the skin is a crack that reaches the window; a sharp tooth of skin is pulled back
        l=list(l);k=0
        if len(l)<=12:continue
        while k<len(l) and len(l)>12:
            a,t,b=l[k-1],l[k],l[(k+1)%len(l)];e1,e2=p[t]-p[a],p[b]-p[t];n1,n2=np.linalg.norm(e1),np.linalg.norm(e2)
            if 4.4<p[t][2]<6.2 and p[t][1]>.2 and min(n1,n2)>.008 and -(e1@e2)/(n1*n2)>.9:
                if np.cross(e1,e2)@np.array([p[t][0],p[t][1]-YC,.4])<0:extra.append([a,t,b]);l.pop(k);k=max(k-2,0);continue
                for i in np.where(w==t)[0]:
                    j=int(np.searchsorted(st,i,'right')-1);at=prims[j]['attributes'];g.d['accessors'][at['POSITION']]['arr'][i-st[j]]=f32((p[a]+p[b])/2)
                p[t]=(p[a]+p[b])/2;flat_+=1
            k+=1
    print('   notches',len(extra),'teeth',flat_)
    for l in L+extra:
        if not 3<=len(l)<=(11 if p[l][:,1].min()>.6 and p[l][:,2].min()>4.2 else 5):continue
        q=p[l];n=sum(np.cross(q[i]-q[0],q[(i+1)%len(q)]-q[0]) for i in range(len(q)))/2
        if np.linalg.norm(n)>(40e-4 if l in extra else 12e-4):continue
        l=l[::-1];own=[int(np.searchsorted(st,f[v],'right')-1) for v in l];k=max(set(own),key=own.count);ref=f[l[own.index(k)]]-st[k];A=add.setdefault(k,[[],[]]);b=len(A[0]);A[0]+=[(p[v],(f[v]-st[k]) if o==k else ref) for v,o in zip(l,own)];A[1]+=[(b,b+i,b+i+1) for i in range(1,len(l)-1)];N+=1
    for k,(V,T) in add.items():
        q=prims[k];c=st[k+1]-st[k];src=np.array([i for _,i in V]);at=q['attributes']
        for a in list(at):
            v=g.acc(at[a]);A=g.d['accessors'][at[a]];e=v[src].copy()
            if a=='POSITION':e=f32(np.array([x for x,_ in V]))
            r=np.concatenate([v,e]);at[a]=g.add(f32(r) if A.get('normalized') or r.dtype.kind=='f' else r,A['type'])
        I=np.concatenate([g.acc(q['indices']).ravel().astype(int),np.array(T).ravel()+c]);q['indices']=g.add(I.reshape(-1,1).astype(np.uint16 if c+len(V)<65536 else np.uint32),'SCALAR',34963)
    print('   filled',name,N,'cracks')
def patch(g,S,s1,f1,name='TRIPO_FUSELAGE',h=.003):
    """Looks from outside at every 3 mm of skin around the windows; where nothing covers it, lays a small piece of skin just below."""
    prims=g.prim(name);nz,nv=int(1.75/h),int(1.727/h);Vs=[];Js=[];Us=[];tot=0
    for sd in(1,-1):
        hit=np.zeros((nz,nv),bool);RR=np.full((nz,nv),9.);PP=[];UU=[]
        for q in prims+[q for m in('WINDOW_FRAMES','WINDOW_SEALS') if 'mesh' in g.nodes.get(m,{}) for q in g.prim(m)]:
            P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);U=g.acc(q['attributes']['TEXCOORD_0']);I=g.acc(q['indices']).reshape(-1,3).astype(int);x=P[:,0]*sd;v=np.arctan2(P[:,1]-YC,x)*R0;Z=np.c_[(P[:,2]-4.42)/h,v/h]
            k=(P[:,2]>4.4)&(P[:,2]<6.2)&(v>0)&(v<1.75);
            if q in prims:PP.append(P[k]);UU.append(U[k])
            rr=np.hypot(P[:,0],P[:,1]-YC);t=Z[I];ok=(t[:,:,0].max(1)>0)&(t[:,:,0].min(1)<nz)&(t[:,:,1].max(1)>0)&(t[:,:,1].min(1)<nv)&(np.ptp(v[I],axis=1)<1.5)
            for (a,b,c),(ra,rb,rc) in zip(t[ok],rr[I[ok]]):
                i0,j0=np.maximum(np.floor(np.minimum(np.minimum(a,b),c)-.5),0).astype(int);i1,j1=np.ceil(np.maximum(np.maximum(a,b),c)+.5).astype(int);i1,j1=min(i1,nz),min(j1,nv)
                D=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
                if i1<=i0 or j1<=j0 or abs(D)<1e-9:continue
                X,Y=np.meshgrid(np.arange(i0,i1)+.5-a[0],np.arange(j0,j1)+.5-a[1],indexing='ij');s_=(X*(c[1]-a[1])-Y*(c[0]-a[0]))/D;u=(Y*(b[0]-a[0])-X*(b[1]-a[1]))/D;m_=(s_>=-.02)&(u>=-.02)&(s_+u<=1.02);hit[i0:i1,j0:j1]|=m_;R_=ra+s_*(rb-ra)+u*(rc-ra);W_=RR[i0:i1,j0:j1];W_[m_]=np.minimum(W_[m_],np.where(R_[m_]>.3,R_[m_],9))
        for q in (g.prim('COCKPIT_SHADOW') if 'mesh' in g.nodes.get('COCKPIT_SHADOW',{}) else []):   # the dark backing must stay under the skin: drop its triangles that break through
            P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);B=np.array([(i/8,j/8,1-(i+j)/8) for i in range(9) for j in range(9-i)]);X_=np.einsum('bk,nkd->nbd',B,P[I]);v=np.arctan2(X_[...,1]-YC,X_[...,0]*sd)*R0;i=np.floor((X_[...,2]-4.42)/h).astype(int);j=np.floor(v/h).astype(int);ok=(i>=0)&(i<nz)&(j>=0)&(j<nv)&(X_[...,0]*sd>0);rs=RR[np.clip(i,0,nz-1),np.clip(j,0,nv-1)];w_=np.c_[X_[...,2].ravel(),v.ravel()];gl_=(inside(offset(resample(s1,300),.012),w_)|inside(offset(resample(f1,300),.012),w_)).reshape(v.shape);out=(ok&((rs<9)|~gl_)&(np.hypot(X_[...,0],X_[...,1]-YC)> np.where(rs<9,rs,samp(S,np.clip(X_[...,2].ravel(),4.42,6.17),np.degrees(v.ravel()/R0).clip(1,90)).reshape(v.shape)-.006)-.0008)).any(1);print('   backing triangles removed',out.sum(),'of',len(I))
            q['indices']=g.add(I[~out].reshape(-1,1).astype(np.uint16 if len(P)<65536 else np.uint32),'SCALAR',34963)
        X,Y=np.meshgrid(4.42+(np.arange(nz)+.5)*h,(np.arange(nv)+.5)*h,indexing='ij');q=np.c_[X.ravel(),Y.ravel()];ins=inside(offset(resample(s1,300),.012),q)|inside(offset(resample(f1,300),.012),q);miss=~hit&~ins.reshape(nz,nv);tot+=miss.sum()
        m=miss.copy()
        for _ in range(3):
            e=m.copy();e[1:]|=m[:-1];e[:-1]|=m[1:];e[:,1:]|=m[:,:-1];e[:,:-1]|=m[:,1:];m=e&~ins.reshape(nz,nv)
        b=2;mm=m[:nz//b*b,:nv//b*b].reshape(nz//b,b,nv//b,b).any((1,3));i,j=np.nonzero(mm);H=4*h/2
        if not len(i):continue
        PP=np.concatenate(PP);UU=np.concatenate(UU);z0,v0=4.42+i*b*h,j*b*h;C=hull(S,np.c_[z0+h,v0+h],0,sd);uv=np.array([UU[((PP-c)**2).sum(1).argmin()] for c in C])
        Q=np.stack([hull(S,np.c_[z0+dz*b*h,v0+dv*b*h],-.006,sd) for dz,dv in((0,0),(1,0),(1,1),(0,1))],1).reshape(-1,3);n0=sum(len(v) for v in Vs);T=(np.arange(len(i))[:,None]*4+np.array([[0,1,2,0,2,3]])).reshape(-1,3);nn=np.cross(Q[T[:,1]]-Q[T[:,0]],Q[T[:,2]]-Q[T[:,0]]);bad=(nn*(Q[T[:,0]]-[0,YC,0])*[1,1,0]).sum(1)<0;T[bad]=T[bad][:,::-1];Vs.append(Q);Us.append(np.repeat(uv,4,0));Js.append(T+n0)
    print('   uncovered skin cm2',round(tot*h*h*1e4,1),'patch vertices',sum(map(len,Vs)))
    if not Vs:return
    V=np.concatenate(Vs);J=np.concatenate(Js);N=V-[0,YC,0];N[:,2]=0;N/=np.linalg.norm(N,axis=1,keepdims=True);b=max(prims,key=lambda q:g.d['accessors'][q['attributes']['POSITION']]['count']);T=np.c_[np.tile([0,0,1.],(len(V),1)),np.ones(len(V))]
    at={'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TANGENT':g.add(f32(T),'VEC4')}
    for a in b['attributes']:
        if a.startswith('TEXCOORD'):at[a]=g.add(f32(np.concatenate(Us)),'VEC2')
        elif a not in at:print('   attribute left out',a)
    prims.append({**{k:v for k,v in b.items() if k not in('attributes','indices')},'attributes':at,'indices':g.add(J.reshape(-1,1).astype(np.uint16 if len(V)<65536 else np.uint32),'SCALAR',34963)})
def go(g,S,F,names):
    d=g.d;done={}
    for n in d['nodes']:
        if n.get('name') not in names or 'mesh' not in n:continue
        old={}
        for q in d['meshes'][n['mesh']]['primitives']:
            at=q['attributes'];key=(at['POSITION'],at.get('NORMAL'),at.get('TANGENT'))
            if key not in done:
                P=g.acc(at['POSITION'])[:,:3].astype(float);Q=P.copy();k=np.where((P[:,2]>4.4)&(P[:,2]<6.2)&(P[:,1]>.05))[0];new={}
                if len(k):
                    Q[k]=warp(P[k],S,F);ch=k[np.abs(Q[k]-P[k]).max(1)>1e-6];new['POSITION']=g.add(f32(Q),'VEC3')
                    if len(ch):
                        h=2e-3;J=np.stack([(warp(P[ch]+e*h,S,F)-warp(P[ch]-e*h,S,F))/(2*h) for e in np.eye(3)],2);dt=np.linalg.det(J);print('  ',n['name'],'moved',len(ch),'max',np.abs(Q-P).max(0).round(3),'det %.2f..%.2f'%(dt.min(),dt.max()));J=np.where((dt<.05)[:,None,None],np.eye(3),J)
                        if 'NORMAL' in at:
                            N=g.acc(at['NORMAL'])[:,:3].astype(float);M=N.copy();M[ch]=np.einsum('nij,nj->ni',np.transpose(np.linalg.inv(J),(0,2,1)),N[ch]);M/=np.maximum(np.linalg.norm(M,axis=1,keepdims=True),1e-9);new['NORMAL']=g.add(f32(M),'VEC3')
                            if 'TANGENT' in at:
                                T=g.acc(at['TANGENT']).astype(float).copy();T[ch,:3]=np.einsum('nij,nj->ni',J,T[ch,:3]);T[:,:3]-=(T[:,:3]*M).sum(1,keepdims=True)*M;T[:,:3]/=np.maximum(np.linalg.norm(T[:,:3],axis=1,keepdims=True),1e-9);new['TANGENT']=g.add(f32(T),'VEC4')
                done[key]=new
            old[id(at)]=g.acc(at['POSITION'])[:,:3].astype(float);at.update(done[key])
        stitch(g,d['meshes'][n['mesh']]['primitives'],old,n['name'])
def flat(rgb,tol=9):   # a patch of the parts atlas that is one even colour, away from any drawing
    a=np.asarray(Image.open('texture/EMB120_PARTS_ALBD.PNG').convert('RGB'),float);n=np.asarray(Image.open('texture/EMB120_PARTS_NORM.PNG').convert('RGB').resize(a.shape[1::-1]),float);b=32;h,w=a.shape[0]//b,a.shape[1]//b
    A=a[:h*b,:w*b].reshape(h,b,w,b,3);m,s=A.mean((1,3)),A.std((1,3)).sum(-1);N=n[:h*b,:w*b].reshape(h,b,w,b,3);ns=N.std((1,3))[...,:2].sum(-1);sc=np.abs(m-rgb).sum(-1)+s*3+ns*2;i,j=np.unravel_index(sc.argmin(),sc.shape);print('patch colour',m[i,j].round(),'noise',s[i,j].round(2),ns[i,j].round(2));return np.array([(j+.5)/w*(w*b/a.shape[1]),(i+.5)/h*(h*b/a.shape[0])])
def inside(L,q):
    c=np.zeros(len(q),bool);x,y=q.T
    for (a,b),(e,d) in zip(L,np.roll(L,-1,0)):
        k=(b>y)!=(d>y);c^=k&(x<(e-a)*(y-b)/np.where(d==b,1e-12,d-b)+a)
    return c
class Mesh:
    def __init__(s):s.V=[];s.N=[];s.J=[];s.n=0
    def sheet(s,G,closed,out):   # G rows x cols x 3; out = direction the face looks at
        r,c=G.shape[:2];H=np.concatenate([G[-1:],G,G[:1]]) if closed else G;du=np.gradient(H,axis=0)[1:-1] if closed else np.gradient(H,axis=0);N=np.cross(du,np.gradient(G,axis=1));N/=np.maximum(np.linalg.norm(N,axis=2,keepdims=True),1e-9)
        if (N*out).sum()<0:N=-N
        i=np.arange(r if closed else r-1);j=np.arange(c-1);I,K=np.meshgrid(i,j,indexing='ij');a=I*c+K;b=((I+1)%r)*c+K;J=np.stack([np.stack([a,a+1,b],-1),np.stack([b,a+1,b+1],-1)],2).reshape(-1,3);V=G.reshape(-1,3);n=N.reshape(-1,3)
        f=(np.cross(V[J[:,1]]-V[J[:,0]],V[J[:,2]]-V[J[:,0]])*n[J[:,0]]).sum(1)<0;J[f]=J[f][:,::-1];s.V.append(V);s.N.append(n);s.J.append(J+s.n);s.n+=len(V)
    def prim(s,g,uv,mat):
        V,N,J=map(np.concatenate,(s.V,s.N,s.J));t=np.cross(N,[0,1,0.01]);t/=np.maximum(np.linalg.norm(t,axis=1,keepdims=True),1e-9);return {'attributes':{'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TANGENT':g.add(f32(np.c_[t,np.ones(len(t))]),'VEC4'),'TEXCOORD_0':g.add(f32(np.tile(uv,(len(V),1))),'VEC2')},'indices':g.add(J.reshape(-1,1).astype(np.uint16 if len(V)<65536 else np.uint32),'SCALAR',34963),'material':mat}
def offset(L,o):   # loop moved outwards by o (metres)
    t=np.roll(L,-1,0)-np.roll(L,1,0);t/=np.linalg.norm(t,axis=1,keepdims=True);return L+np.c_[t[:,1],-t[:,0]]*o
def ring(m,S,L,prof,sd,n=132):
    L=resample(L,n);G=np.stack([hull(S,offset(L,o),e,sd) for o,e in prof],1)
    c=np.array([0,.35,5.0]);m.sheet(G,True,c-G)
def screws(m,S,L,pts,o,e,sd,r=.0042):
    L=resample(L,400);O=offset(L,o)
    for t in pts:
        q=O[int(t*400)%400];c=hull(S,q,e,sd)[0];h=1e-3;u=hull(S,q+[h,0],e,sd)[0]-c;v=hull(S,q+[0,h],e,sd)[0]-c;u/=np.linalg.norm(u);v-=u*(u@v);v/=np.linalg.norm(v);n=np.cross(u,v);n*=np.sign(n@(np.array([0,.35,5.])-c));a=np.linspace(0,2*np.pi,9)[:-1]
        G=np.stack([c+rr*(np.cos(a)[:,None]*u+np.sin(a)[:,None]*v)+hh*n for rr,hh in((r,0),(r*.8,.0009),(1e-5,.0012))],1);m.sheet(G,True,n)
def comps(P,I):
    _,w=np.unique(P.round(4),axis=0,return_inverse=True);w=w.ravel();p=np.arange(w.max()+1);J=w[I]
    while 1:
        o=p.copy();x=p[J].min(1)
        for k in range(3):np.minimum.at(p,J[:,k],x)
        p=p[p]
        if (o==p).all():return p[w]
def drop(g,q,test):   # remove whole pieces of a primitive
    P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);c=comps(P,I);bad=set()
    for r in np.unique(c):
        X=P[c==r]
        if test(X.min(0),X.max(0)):bad.add(r)
    k=~np.isin(c[I[:,0]],list(bad));u=np.unique(I[k])
    if not len(u):print('   dropped all of',g.d['materials'][q['material']]['name']);return False
    mp=np.full(len(P),-1);mp[u]=np.arange(len(u));print('   dropped',len(P)-len(u),'of',len(P),g.d['materials'][q['material']]['name'])
    for a in q['attributes']:
        A=g.d['accessors'][q['attributes'][a]];v=g.acc(q['attributes'][a])
        q['attributes'][a]=g.add(np.ascontiguousarray(v[u]),A['type'],norm=False) if not A.get('normalized') else g.add(f32(v[u]),A['type'])
    q['indices']=g.add(mp[I[k]].reshape(-1,1).astype(np.uint16 if len(u)<65536 else np.uint32),'SCALAR',34963);return k.any()
SASH=[(-.003,-.010),(-.003,-.034),(.000,-.0385),(.004,-.040),(.040,-.040),(.044,-.0385),(.046,-.034),(.046,-.016)]
SURR=[(.050,-.014),(.050,-.028),(.053,-.031),(.078,-.031),(.082,-.029),(.084,-.0125)]
WSH=[(-.003,-.010),(-.003,-.030),(.000,-.0345),(.004,-.036),(.044,-.036),(.048,-.034),(.050,-.0125)]
def trims(g,S,s1,f1):
    d=g.d;M={m['name']:i for i,m in enumerate(d['materials'])};uv=flat((104,107,111));ud=flat((26,27,29))
    big=lambda a,b:np.ptp([a,b],axis=0).max()
    cw=g.prim('CK_WINDOWS');ks=[]
    for q in cw:
        n=d['materials'][q['material']]['name']
        if n=='EMB120_CkParts':ks.append(drop(g,q,lambda a,b:True))
        elif n=='EMB120_CkSteel':ks.append(drop(g,q,lambda a,b:np.ptp([a,b],axis=0).max()<.03))
        else:ks.append(True)
    d['meshes'][g.nodes['CK_WINDOWS']['mesh']]['primitives']=[q for q,k in zip(cw,ks) if k]
    fix=Mesh();scr=Mesh();dk=Mesh()
    for sd,s in((1,'L'),(-1,'R')):
        for q in g.prim(f'SIDE_WIN_{s}_MESH'):
            if d['materials'][q['material']]['name']=='EMB120_CkParts':drop(g,q,lambda a,b:big(a,b)>.4)
        sa=Mesh();ring(sa,S,s1,SASH,sd);g.prim(f'SIDE_WIN_{s}_MESH').append(sa.prim(g,uv,M['EMB120_CkParts']))
        ring(fix,S,s1,SURR,sd);ring(fix,S,f1,WSH,sd,180);ring(dk,S,s1,[(.044,-.0155),(.053,-.0155)],sd)
        ss=Mesh();screws(ss,S,s1,np.arange(8)/8+.03,.022,-.040,sd);g.prim(f'SIDE_WIN_{s}_MESH').append(ss.prim(g,ud,M['EMB120_CkParts']));screws(scr,S,f1,np.arange(26)/26,.024,-.036,sd,.0036)
        # flat grey post between the two windows
        Lf=f1[:,None];rows=[]
        for v in np.linspace(.12,.86,34):
            def edge(L,front):
                A,B=L,np.roll(L,-1,0);k=(A[:,1]-v)*(B[:,1]-v)<=0;z=A[k,0]+(v-A[k,1])/np.where(abs(B[k,1]-A[k,1])<1e-9,1e-9,B[k,1]-A[k,1])*(B[k,0]-A[k,0]);return None if not len(z) else (z.max() if front else z.min())
            a,b=edge(s1,True),edge(f1,False);rows.append((v,a,b))
        v=np.array([r[0] for r in rows]);a=np.array([np.nan if r[1] is None else r[1] for r in rows]);b=np.array([np.nan if r[2] is None else r[2] for r in rows]);print('post z behind/front',a[::6].round(2),b[::6].round(2))
        for y in(a,b):
            k=np.isfinite(y);fit=np.polyfit(v[k],y[k],1);y[~k]=np.polyval(fit,v[~k])
        a,b=a+.060,b-.030;b=np.maximum(b,a+.02);G=np.stack([hull(S,np.c_[a*(1-t)+b*t,v],-.0165,sd) for t in np.linspace(0,1,10)],1);fix.sheet(G,False,np.array([0,.35,5.])-G)
        zz=np.linspace(4.47,5.95,75);vv=np.linspace(.04,1.70,61);Z,Vv=np.meshgrid(zz,vv,indexing='ij');q=np.c_[Z.ravel(),Vv.ravel()]
        ins=np.zeros(len(q),bool)
        for L in(s1,f1):ins|=inside(offset(resample(L,300),.022),q)
        X=hull(S,q,-.0135,sd);ins|=(abs(X[:,0])<.05)|((Vv.ravel()<.34)&(zz.repeat(61)>5.62));i=np.arange(74);j=np.arange(60);I_,K_=np.meshgrid(i,j,indexing='ij');a_=(I_*61+K_).ravel();quad=np.c_[a_,a_+1,a_+61,a_+62];quad=quad[~ins[quad].any(1)];J_=np.concatenate([quad[:,[0,1,2]],quad[:,[2,1,3]]]);u_=np.unique(J_);mp=np.full(len(q),-1);mp[u_]=np.arange(len(u_));Vx=X[u_];Nn=np.array([0,.35,5.])-Vx;Nn/=np.linalg.norm(Nn,axis=1,keepdims=True);J_=mp[J_];ff=(np.cross(Vx[J_[:,1]]-Vx[J_[:,0]],Vx[J_[:,2]]-Vx[J_[:,0]])*Nn[J_[:,0]]).sum(1)<0;J_[ff]=J_[ff][:,::-1];fix.V.append(Vx);fix.N.append(Nn);fix.J.append(J_+fix.n);fix.n+=len(Vx)
    # centre post
    f=resample(f1,800);X=hull(S,f);inn=X[:,0]<X[:,0].min()+.05;lo,hi=f[inn].min(0),f[inn].max(0);zs=np.linspace(X[inn,2].min()-.03,X[inn,2].max()+.03,30);rows=[]
    for z in zs:
        k=np.argsort(abs(X[inn,2]-z))[:6];w=np.clip(X[inn][k,0].mean()-.02,.02,.12);a=np.linspace(0,1,7);col=[]
        for t in np.linspace(-1,1,13):
            x=t*w;th=np.linspace(50,90,300);r=samp(S,np.full(300,z),th)-.0165;j=np.argmin(abs(r*np.cos(rad(th))-abs(x)));col.append([x,YC+r[j]*np.sin(rad(th[j])),z])
        rows.append(col)
    G=np.array(rows);fix.sheet(G,False,np.array([0,.35,5.])-G)
    old=g.nodes['CK_POST'];d['meshes'][old['mesh']]['primitives']=[fix.prim(g,uv,M['EMB120_CkParts']),scr.prim(g,ud,M['EMB120_CkParts']),dk.prim(g,ud,M['EMB120_CkParts'])];print('new trims: fixed',fix.n,'screws',scr.n)
EXT={'TRIPO_FUSELAGE','COCKPIT_SHADOW','WINDOW_FRAMES','WINDOW_SEALS','TRIPO_GLASS_FRONT_L','TRIPO_GLASS_SIDE_L','TRIPO_GLASS_FRONT_R','TRIPO_GLASS_SIDE_R','COLLISION_HULL'}
INT={'CK_LINING','SIDE_WIN_L_MESH','SIDE_WIN_R_MESH','SIDE_WIN_L_HIT','SIDE_WIN_R_HIT','WIN_SIGN_L_MESH','WIN_SIGN_R_MESH'}
if __name__=='__main__':
    B='src/pre36/';os.makedirs(B,exist_ok=True);T=None
    for f in sys.argv[1:] or ('pkg/EMB120ER','build/lodout/EMB120ER_LOD1','build/lodout/EMB120ER_LOD2','build/lodout/EMB120ER_LOD3','pkg/EMB120ER_INTERIOR'):
        b=B+f.split('/')[-1]
        for e in('.gltf','.bin'):
            if not os.path.exists(b+e):shutil.copy(f+e,b+e)
        g=Gltf(b)
        if T is None:
            g0=Gltf(B+'EMB120ER');S=np.load('out/grid36.npy') if os.path.exists('out/grid36.npy') else grid(g0)[0];np.save('out/grid36.npy',S);T=targets(g0,S);F=field(T[4],T[5]);print('window side',hull(S,T[1][::60]).round(2).tolist());print('largest shift',np.abs(T[5]-T[4]).max(0).round(3))
            from PIL import ImageDraw
            im=Image.new('RGB',(1500,900),'white');dr=ImageDraw.Draw(im);t=lambda q:(1500-(q[0]-4.4)*800,900-q[1]*700)
            for L,c in((T[0],'red'),(T[2],'red'),(T[1],'blue'),(T[3],'blue')):dr.line([t(q) for q in np.vstack([L,L[:1]])],fill=c,width=2)
            for a,b_ in zip(T[4][::6],T[5][::6]):dr.line([t(a),t(b_)],fill='green')
            im.save('out/tmp6.png')
        print(f);go(g,S,F,INT if 'INTERIOR' in f else EXT)
        if 'INTERIOR' not in f:[fill(g,n) for n in('TRIPO_FUSELAGE','TRIPO_GLASS_FRONT_L','TRIPO_GLASS_FRONT_R')]
        if 'INTERIOR' not in f and 'LOD3' not in f:patch(g,S,T[1],T[3])
        if 'INTERIOR' in f:trims(g,S,T[1],T[3])
        g.save(f);print('vertices',sum(g.d['accessors'][p['attributes']['POSITION']]['count'] for m in g.d['meshes'] for p in m['primitives']))
