"""0.8.34: cockpit side windows and the post in front of them 15 cm further forward, sliding on the hull. Run on pkg/ and the LODs once, before pack.sh."""
from gl import *
import shutil,os,sys
from PIL import Image
D=.155;YC=.117;f32=lambda a:np.ascontiguousarray(a,np.float32)
sm=lambda x:(lambda t:t*t*t*(t*(6*t-15)+10))(np.clip(x,0,1))
Z0,Z1,DZ=4.2,6.3,.005;A0,A1,DA=-60,240,.5   # polar grid round x=0,y=YC ; angle 0 = +x side, 90 = up
def grid(g):
    nz,na=int(round((Z1-Z0)/DZ))+1,int(round((A1-A0)/DA))+1;S=np.zeros((nz,na))
    for n in('TRIPO_FUSELAGE','WINDOW_FRAMES','TRIPO_GLASS_FRONT_L','TRIPO_GLASS_FRONT_R','TRIPO_GLASS_SIDE_L','TRIPO_GLASS_SIDE_R'):
        if n not in g.nodes:continue
        for q in g.prim(n)[:1]:
            V=g.acc(q['attributes']['POSITION']).astype(float);T=V[g.acc(q['indices']).reshape(-1,3).astype(int)];T=T[(T[...,2].max(1)>Z0)&(T[...,2].min(1)<Z1)]
            r=np.hypot(T[...,0],T[...,1]-YC);a=np.degrees(np.arctan2(T[...,1]-YC,T[...,0]));a=np.where(a<-90,a+360,a);ok=(np.ptp(a,axis=1)<90)&(r.min(1)>.3);T,r,a=T[ok],r[ok],a[ok]
            for (z,rr,aa) in zip(T[...,2],r,a):
                i=(z-Z0)/DZ;j=(aa-A0)/DA;i0,i1=max(0,int(np.ceil(i.min()))),min(nz-1,int(i.max()));j0,j1=max(0,int(np.ceil(j.min()))),min(na-1,int(j.max()))
                if i1<i0 or j1<j0:continue
                I,J=np.mgrid[i0:i1+1,j0:j1+1];d=(i[1]-i[0])*(j[2]-j[0])-(i[2]-i[0])*(j[1]-j[0])
                if abs(d)<1e-9:continue
                u=((I-i[0])*(j[2]-j[0])-(i[2]-i[0])*(J-j[0]))/d;v=((i[1]-i[0])*(J-j[0])-(I-i[0])*(j[1]-j[0]))/d;m=(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6);R=np.where(m,rr[0]+u*(rr[1]-rr[0])+v*(rr[2]-rr[0]),0);S[i0:i1+1,j0:j1+1]=np.maximum(S[i0:i1+1,j0:j1+1],R)
    hole=S==0;S[hole]=S[~hole].mean()
    for h in(16,8,4,2,1):
        for _ in range(80):
            c=np.pad(S,h,mode='edge');c=(c[2*h:,h:-h]+c[:-2*h,h:-h]+c[h:-h,2*h:]+c[h:-h,:-2*h])/4;S[hole]=c[hole]
    k=np.exp(-.5*(np.arange(-24,25)/9)**2);k/=k.sum();W=np.apply_along_axis(lambda v:np.convolve(np.pad(v,24,mode='edge'),k,'valid'),0,S)   # soft bend, 45 mm
    kk=np.exp(-.5*(np.arange(-12,13)/3.5)**2);kk/=kk.sum()
    for ax in(0,1):S=np.apply_along_axis(lambda v:np.convolve(np.pad(v,12,mode='edge'),kk,'valid'),ax,S)
    return S,W,hole.mean()
def samp(S,z,a):
    i=np.clip((z-Z0)/DZ,0,S.shape[0]-1.001);j=np.clip((a-A0)/DA,0,S.shape[1]-1.001);i0,j0=i.astype(int),j.astype(int);u,v=i-i0,j-j0
    return S[i0,j0]*(1-u)*(1-v)+S[i0+1,j0]*u*(1-v)+S[i0,j0+1]*(1-u)*v+S[i0+1,j0+1]*u*v
def fields(P,aft,over):
    x,y,z=P.T;post=5.42+(y-.43)*(5.05-5.42)/.41;w=z-post;d=D*(1-.36*sm((y-.45)/.40)*sm((w+.45)/.35))*sm((z-aft[0])/(aft[1]-aft[0]))*(1-sm(w/.50))*sm((y-.17)/.09)*(1-sm((y-1.0)/.20))*np.clip(abs(x)/.74,0,1)**1.35
    return (d*sm((abs(x)-.39)/.16) if over else d),post
def warp(P,S,W,aft,deep,over=False,lim=None):   # moves along z at the same height, keeps the depth under the skin
    x,y,z=P.T;r=np.hypot(x,y-YC);a=np.degrees(np.arctan2(y-YC,abs(x)));s=samp(S,z,a);d,post=fields(P,aft,over)
    if deep:d=d*(1-sm((s-r-.16)/.14))
    z2=z+d;m=np.clip(d/D,0,1)*(1-sm((z2-post-.17)/.10));F=lambda b:samp(S,z2,b)*(1-m)+samp(W,z2,b)*m
    h=s*np.sin(np.radians(a));lo,hi=np.full(len(P),-60.),np.full(len(P),90.)
    for _ in range(26):
        c=(lo+hi)/2;up=F(c)*np.sin(np.radians(c))<h;lo=np.where(up,c,lo);hi=np.where(up,hi,c)
    q=1-sm((a-22)/50)*.65;c=np.where(d>0,a+((lo+hi)/2-a)*q,a);e=r-s;reg=0
    if lim:reg=sm((y-.24)/.05)*(1-sm((y-.99)/.06))*sm((z-4.45)/.05)*(1-sm((z-5.75)/.1))*sm((abs(x)-.45)/.1);e=e*(1-reg)+(np.maximum(e,lim[1]) if lim[0]=='out' else np.where(e>-.10,np.minimum(e,lim[1]),e))*reg
    r2=(F(c) if (d>0).any() else s)+e;r2=np.where(d>0,r2,s+e);t=np.radians(c);on=(d>0)|(np.asarray(reg)>0);return np.where(on[:,None],np.c_[np.where(x<0,-1,1)*r2*np.cos(t),YC+r2*np.sin(t),z2],P)
def split(g,q,planes,size=None):   # cut triangles on planes (axis,value,box), then halve long edges in the window area
    at=q['attributes'];K=list(at);A={k:g.acc(at[k]).astype(float) for k in K};I=g.acc(q['indices']).reshape(-1,3).astype(int);n0=len(I)
    v=A['POSITION'][I];rev='WshieldF' in g.d['materials'][q['material']]['name'] and np.cross(v[:,1]-v[:,0],v[:,2]-v[:,0])[:,2].mean()<0   # inner and outer glass must be cut the same way
    if rev:I=I[:,[0,2,1]]
    def cut(I,cross):   # cross: dict edge->t
        new={};base=len(A['POSITION']);ad={k:[] for k in K}
        def vid(i,j,t):
            e=(min(i,j),max(i,j))
            if e not in new:
                new[e]=base+len(new);tt=t if i<j else 1-t
                for k in K:ad[k].append(A[k][e[0]]*(1-tt)+A[k][e[1]]*tt)
            return new[e]
        out=[]
        for tri in I:
            es=[(tri[u],tri[(u+1)%3]) for u in range(3)];c=[cross(*e) for e in es];nn=sum(v is not None for v in c)
            if nn==0:out.append(tri)
            elif nn==1:
                u=next(u for u in range(3) if c[u] is not None);m=vid(*es[u],c[u]);p=tri[(u+2)%3];out+=[[tri[u],m,p],[m,tri[(u+1)%3],p]]
            elif nn==2:
                u=next(u for u in range(3) if c[u] is None);i,j,p=tri[u],tri[(u+1)%3],tri[(u+2)%3];m1=vid(*es[(u+1)%3],c[(u+1)%3]);m2=vid(*es[(u+2)%3],c[(u+2)%3]);out+=[[i,j,m1],[i,m1,m2],[m2,m1,p]]
            else:m=[vid(*es[u],c[u]) for u in range(3)];out+=[[tri[0],m[0],m[2]],[m[0],tri[1],m[1]],[m[2],m[1],tri[2]],m]
        if new:
            for k in K:A[k]=np.concatenate([A[k],np.array(ad[k])])
        return np.array(out,int)
    def near(I,b):T=A['POSITION'][I];return (T[...,1].max(1)>b[0])&(T[...,1].min(1)<b[1])&(T[...,2].max(1)>b[2])&(T[...,2].min(1)<b[3])
    for ax,val,b in planes:
        P=A['POSITION'];k=near(I,b)
        def cr(i,j):
            P=A['POSITION'];u,v=P[i,ax]-val,P[j,ax]-val
            return None if u*v>=0 or min(abs(u),abs(v))<1e-5 else u/(u-v)
        I=np.concatenate([I[~k],cut(I[k],cr).reshape(-1,3)])
    if size:
        for _ in range(4):
            k=near(I,(.2,1.1,4.4,5.7));I=np.concatenate([I[~k],cut(I[k],lambda i,j:.5 if np.linalg.norm(A['POSITION'][i]-A['POSITION'][j])>size else None).reshape(-1,3)])
    for k in K:
        if k in('NORMAL','TANGENT'):A[k][:,:3]/=np.maximum(np.linalg.norm(A[k][:,:3],axis=1,keepdims=True),1e-9)
        at[k]=g.add(f32(A[k]),{2:'VEC2',3:'VEC3',4:'VEC4'}[A[k].shape[1]])
    I=I[:,[0,2,1]] if rev else I;q['indices']=g.add(I.reshape(-1,1).astype(np.uint16 if len(A['POSITION'])<65536 else np.uint32),'SCALAR',34963);print('   split',n0,'->',len(I),'triangles',K)
def go(g,S,W,names,aft,deep,f=''):
    d=g.d;done={};mv=0
    for n in d['nodes']:
        if n.get('name') not in names or 'mesh' not in n:continue
        ex=(True,('in',-.0135)) if n['name']=='CK_LINING' else (False,('out',-.0065)) if n['name']=='COCKPIT_SHADOW' else ()
        for q in d['meshes'][n['mesh']]['primitives']:
            if n['name']=='TRIPO_FUSELAGE':split(g,q,[(2,4.388,(.1,1.3,4.2,4.6))]+[(1,v,(.1,.35,4.3,5.9)) for v in(.17,.20,.23,.26)])
            if n['name']=='COCKPIT_SHADOW':split(g,q,[],.11)
            if 'GLASS_FRONT' in n['name'] and 'LOD' not in f:split(g,q,[],.11)
            at=q['attributes'];key=(at['POSITION'],at.get('NORMAL'),at.get('TANGENT'))
            if key not in done:
                P=g.acc(at['POSITION'])[:,:3].astype(float);Q=warp(P,S,W,aft,deep,*ex);ch=np.abs(Q-P).max(1)>1e-6;new={'POSITION':g.add(f32(np.where(ch[:,None],Q,P)),'VEC3')};mv+=ch.sum();h=2e-3
                J=np.stack([(warp(P[ch]+e*h,S,W,aft,deep,*ex)-warp(P[ch]-e*h,S,W,aft,deep,*ex))/(2*h) for e in np.eye(3)],2)
                if ch.any():print('  ',n['name'],'moved',ch.sum(),'of',len(P),'max',np.abs(Q-P).max(0).round(3),'det',np.linalg.det(J).min().round(2),np.linalg.det(J).max().round(2))
                if 'NORMAL' in at:
                    N=g.acc(at['NORMAL'])[:,:3].astype(float);M=N.copy();M[ch]=np.einsum('nij,nj->ni',np.transpose(np.linalg.inv(J),(0,2,1)),N[ch]);M/=np.maximum(np.linalg.norm(M,axis=1,keepdims=True),1e-9);new['NORMAL']=g.add(f32(M),'VEC3')
                    if 'TANGENT' in at:
                        T=g.acc(at['TANGENT']).astype(float).copy();T[ch,:3]=np.einsum('nij,nj->ni',J,T[ch,:3]);T[:,:3]-=(T[:,:3]*M).sum(1,keepdims=True)*M;T[:,:3]/=np.maximum(np.linalg.norm(T[:,:3],axis=1,keepdims=True),1e-9);new['TANGENT']=g.add(f32(T),'VEC4')
                done[key]=new
            at.update(done[key])
    return mv
def lining(g,S,W):   # one continuous sheet behind both trims; the traced lining left ragged holes on the post
    q=next(q for q in g.prim('CK_LINING') if g.d['materials'][q['material']]['name']=='EMB120_CkParts');P=g.acc(q['attributes']['POSITION']).astype(float);U=g.acc(q['attributes']['TEXCOORD_0']).astype(float)
    PP=[];NN=[];UU=[];II=[];n=0
    for sd in(1,-1):
        Y=np.linspace(.315,.93,40);K=14;V=[]
        for y in Y:
            z0=np.interp(y,[.36,.419,.509,.6,.717,.812,.93],[5.24,5.236,5.174,5.099,5.001,4.922,4.86])-.004-.04*sm((y-.85)/.04);z1=np.interp(y,[.36,.427,.438,.455,.495,.601,.747,.823,.93],[5.46,5.444,5.406,5.366,5.312,5.232,5.111,5.047,5.03])-.008
            for z in np.linspace(z0,z1,K):
                a=np.linspace(0,75,400);r=samp(S,np.full(400,z),a);j=np.argmin(abs(r*np.sin(np.radians(a))-(y-YC)));V.append([sd*(r[j]-.0115)*np.cos(np.radians(a[j])),y-.0115*np.sin(np.radians(a[j])),z])
        V=np.array(V);G=V.reshape(40,K,3);N=np.cross(np.gradient(G,axis=0),np.gradient(G,axis=1)).reshape(-1,3);N/=np.linalg.norm(N,axis=1,keepdims=True);N*=-np.sign(N[:,:1]*sd)
        tx=np.asarray(Image.open('texture/EMB120_PARTS_ALBD.PNG').convert('L'),float);T3=g.acc(q['indices']).reshape(-1,3).astype(int);c=P[T3].mean(1);nr=(c[:,0]*sd>.6)&(c[:,1]>.4)&(c[:,1]<.9)&(c[:,2]>4.8)&(c[:,2]<5.5);uc=U[T3[nr]].mean(1);hh=tx.shape[0];L=tx[(uc[:,1]%1*hh).astype(int),(uc[:,0]%1*tx.shape[1]).astype(int)];k=np.argsort(L)[len(L)//2];print('post sheet colour',L[k],'range',np.percentile(L,[5,50,95]));uv=uc[k]+(V[:,1:]-V[:,1:].mean(0))*.004
        J=np.array([[i*K+j,i*K+j+1,(i+1)*K+j,(i+1)*K+j,i*K+j+1,(i+1)*K+j+1] for i in range(39) for j in range(K-1)]).reshape(-1,3);T=V[J];fl=(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])*N[J[:,0]]).sum(1)<0;J[fl]=J[fl][:,::-1]
        PP.append(V);NN.append(N);UU.append(uv);II.append(J+n);n+=len(V)
    V=np.concatenate(PP);N=np.concatenate(NN);t=np.cross(N,[0,1,0]);t/=np.linalg.norm(t,axis=1,keepdims=True);at={'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TANGENT':g.add(f32(np.c_[t,np.ones(len(t))]),'VEC4'),'TEXCOORD_0':g.add(f32(np.concatenate(UU)),'VEC2')}
    for q2 in g.prim('CK_LINING'):   # the traced lining under the new sheet goes: its black slivers were the ragged marks
        P2=g.acc(q2['attributes']['POSITION']).astype(float);I2=g.acc(q2['indices']).reshape(-1,3).astype(int);c=P2[I2].mean(1);r=np.hypot(c[:,0],c[:,1]-YC);e=r-samp(S,c[:,2],np.degrees(np.arctan2(c[:,1]-YC,abs(c[:,0]))));y=c[:,1]
        z0=np.interp(y,[.36,.419,.509,.6,.717,.812,.93],[5.24,5.236,5.174,5.099,5.001,4.922,4.86])-.02;z1=np.interp(y,[.36,.427,.438,.455,.495,.601,.747,.823,.93],[5.46,5.444,5.406,5.366,5.312,5.232,5.111,5.047,5.03])+.02
        k=(y>.335)&(y<.918)&(c[:,2]>z0)&(c[:,2]<z1)&(e>-.06)&(abs(c[:,0])>.5);print('   old lining removed',g.d['materials'][q2['material']]['name'],k.sum(),'of',len(k))
        if k.any() and not k.all():J2=I2[~k];q2['indices']=g.add(J2.reshape(-1,1).astype(np.uint16 if len(P2)<65536 else np.uint32),'SCALAR',34963)
    print('lining attributes',list(q['attributes']));d=g.d;d['meshes'].append({'name':'CK_POST','primitives':[{'attributes':at,'indices':g.add(np.concatenate(II).reshape(-1,1).astype(np.uint16),'SCALAR',34963),'material':q['material']}]});d['nodes'].append({'name':'CK_POST','mesh':len(d['meshes'])-1});d['scenes'][0]['nodes'].append(len(d['nodes'])-1)
EXT={'TRIPO_FUSELAGE','COCKPIT_SHADOW','WINDOW_FRAMES','WINDOW_SEALS','TRIPO_GLASS_FRONT_L','TRIPO_GLASS_SIDE_L','TRIPO_GLASS_FRONT_R','TRIPO_GLASS_SIDE_R','COLLISION_HULL'}
INT={'CK_POST','CK_LINING','CK_WINDOWS','SIDE_WIN_L_MESH','SIDE_WIN_R_MESH','SIDE_WIN_L_HIT','SIDE_WIN_R_HIT','WIN_SIGN_L_MESH','WIN_SIGN_R_MESH'}
if __name__=='__main__':
    B='src/pre34/janela/';os.makedirs(B,exist_ok=True);full=None
    for f in('pkg/EMB120ER','build/lodout/EMB120ER_LOD1','build/lodout/EMB120ER_LOD2','build/lodout/EMB120ER_LOD3','pkg/EMB120ER_INTERIOR'):
        b=B+f.split('/')[-1]
        for e in('.gltf','.bin'):
            if not os.path.exists(b+e):shutil.copy(f+e,b+e)
        g=Gltf(b);i='INTERIOR' in f
        if full is None:full=grid(g);print('grid holes %.1f%%'%(100*full[2]))
        S,W,_=full
        if i:lining(g,S,W)
        print(f,go(g,S,W,INT if i else EXT,(4.37,4.42) if i else (4.388,4.42),i,f));g.save(f)
