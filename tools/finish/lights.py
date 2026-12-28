# Wing lights: bigger landing light opening (the wing is recut), sealed beam that fills it, wing tip lamps on a tray under a clear dome. src/e2 -> src/e2l
import copy
from gl import *;from PIL import Image,ImageFilter
f32=lambda a:np.ascontiguousarray(a,np.float32)
g=Gltf('src/e2');d=g.d;M=d['materials']
def vcount():return sum(d['accessors'][p['attributes']['POSITION']]['count'] for n in d['nodes'] if 'mesh' in n for p in d['meshes'][n['mesh']]['primitives'])
v0=vcount();new=lambda m:(M.append(m),len(M)-1)[1];mat=lambda n:next(i for i,m in enumerate(M) if m['name']==n)
# --- sealed beam sheet: silvered bowl seen through the lens, faint rings, filament shield in the middle
n=512;y,x=np.mgrid[0:n,0:n]/(n-1)*2-1;r=np.hypot(x,y);rng=np.random.default_rng(7)
b=.62-.26*r**2+.010*np.sin(r*55)*np.exp(-((r-.75)/.25)**2)+.10*np.exp(-((r-.93)/.03)**2);b=b*(1-.25*np.clip(-y,0,1)*0+.16*np.clip(-y,-1,1));b[r>.96]=.16
sh=(abs(x)<.13)&(abs(y+.02)<.10);b=b*(1-.22*np.exp(-(r/.27)**4));b[sh]=.93;b[(abs(x)<.018)&(y>.08)&(r<.62)]=.30
c=np.clip(b[...,None]*np.array([.93,.985,1.0]),0,1);Image.fromarray((c*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)).save('texture/EMB120_BEAM.PNG')
e=np.clip(1.05-.75*r,0.0,1);e[r>.96]=0;Image.fromarray((np.clip(e[...,None]*[1,1,1],0,1)*255).astype(np.uint8)).save('texture/EMB120_BEAM_EMIS.PNG')
for nm,s in(('BEAM','DECAL0'),('BEAM_EMIS','EMISSIVE')):open(f'texture/EMB120_{nm}.PNG.xml','w').write(f'<BitmapConfiguration>\n\t<BitmapSlot>MTL_BITMAP_{s}</BitmapSlot>\n\t<UserFlags Type="_DEFAULT">QUALITYHIGH</UserFlags>\n</BitmapConfiguration>\n')
def tex(name):
    base=next(q['uri'] for q in d['images'] if 'uri' in q);d['images'].append({'uri':base[:base.rfind('/')+1]+name+'.PNG','name':name});d['textures'].append({**{k:v for k,v in d['textures'][0].items() if k!='source'},'source':len(d['images'])-1});return len(d['textures'])-1
BEAM=new({'name':'EMB120_LampBeam','pbrMetallicRoughness':{'baseColorTexture':{'index':tex('EMB120_BEAM')},'metallicFactor':.75,'roughnessFactor':.16},'emissiveTexture':{'index':tex('EMB120_BEAM_EMIS')},'emissiveFactor':[1,.94,.8],'doubleSided':True})
plain=lambda n,c,m,r:new({'name':n,'pbrMetallicRoughness':{'baseColorFactor':[*c,1],'metallicFactor':m,'roughnessFactor':r},'doubleSided':True})
ALU=plain('EMB120_TipFrame',(.52,.53,.53),.9,.42);TRAY=plain('EMB120_TipTray',(.33,.34,.345),.3,.5);DARK=plain('EMB120_LdgBack',(.028,.032,.032),0,.7)
class Mesh:
    def __init__(s):s.V=[];s.N=[];s.J=[];s.U=[];s.n=0
    def add(s,V,J,N=None,U=None):
        V=np.asarray(V,float);J=np.asarray(J,int).reshape(-1,3)
        if N is None:   # flat faces
            T=V[J];fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-12);U=None if U is None else np.asarray(U)[J.ravel()];V=T.reshape(-1,3);N=np.repeat(fn,3,0);J=np.arange(len(V)).reshape(-1,3)
        s.V.append(V);s.N.append(np.asarray(N,float));s.U.append(np.zeros((len(V),2)) if U is None else np.asarray(U,float));s.J.append(J+s.n);s.n+=len(V)
    def put(s,name,m,sg,k=None):
        V=np.concatenate(s.V)*[sg,1,1];N=np.concatenate(s.N);J0=np.concatenate(s.J);T=np.concatenate(s.V)[J0];bk=(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])*N[J0].sum(1)).sum(1)<0;J0[bk]=J0[bk][:,::-1];N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)*[sg,1,1];J=J0[:,::-1] if sg<0 else J0
        t=np.cross([0.,1,0],N);t[np.linalg.norm(t,axis=1)<1e-3]=[1,0,0];t/=np.linalg.norm(t,axis=1,keepdims=True)
        p={'attributes':{'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TANGENT':g.add(f32(np.c_[t,np.ones(len(t))]),'VEC4'),'TEXCOORD_0':g.add(f32(np.concatenate(s.U)),'VEC2')},'indices':g.add(J.reshape(-1,1).astype(np.uint16),'SCALAR',34963),'material':m};q=d['meshes'][g.nodes[name]['mesh']]['primitives']
        if k is None:q[:]=[p]
        else:q.append(p)
def lathe(m,c,ax,prof,seg):   # profile (radius, height) turned about ax, smooth
    ax=np.array(ax,float);ax/=np.linalg.norm(ax);u=np.cross(ax,[.3,.2,.9]);u/=np.linalg.norm(u);w=np.cross(ax,u);pr=np.array(prof,float);a=np.arange(seg)*2*np.pi/seg;di=np.cos(a)[:,None]*u+np.sin(a)[:,None]*w
    for (r0,h0),(r1,h1) in zip(pr[:-1],pr[1:]):
        V=np.concatenate([c+ax*h0+di*r0,c+ax*h1+di*r1]);nn=di*(h1-h0)-ax*(r1-r0);J=[]
        for i in range(seg):
            j=(i+1)%seg
            if r0>1e-6:J.append([i,j,seg+i])
            if r1>1e-6:J.append([j,seg+j,seg+i])
        m.add(V,J,np.concatenate([nn,nn]))
def dome(m,c,ax,R,h,cyl,seg,k=5):   # glass cap: short cylinder and rounded top
    ax=np.array(ax,float);ax/=np.linalg.norm(ax);u=np.cross(ax,[.3,.2,.9]);u/=np.linalg.norm(u);w=np.cross(ax,u);V=[];N=[];J=[]
    rows=[(R,0,1,0),(R,cyl,1,0)]+[(R*np.cos(t),cyl+(h-cyl)*np.sin(t),np.cos(t),np.sin(t)) for t in np.linspace(0,np.pi/2,k+1)[1:]]
    for r_,z_,nr,nz in rows:
        for i in range(seg):
            a=i*2*np.pi/seg;q=np.cos(a)*u+np.sin(a)*w;V.append(c+q*r_+ax*z_);N.append(q*nr+ax*nz)
    for i in range(len(rows)-1):
        for j in range(seg):
            a,b_=i*seg+j,i*seg+(j+1)%seg;J+=[[a,b_,a+seg]]+([[b_,b_+seg,a+seg]] if i<len(rows)-2 else [])
    m.add(V,J,N)
def tris(nm,sg):
    p=g.prim(nm)[0];P=g.acc(p['attributes']['POSITION']).astype(float)*[sg,1,1];return P,g.acc(p['indices']).reshape(-1,3).astype(int),p
# landing light opening on the unrolled leading edge: s along the span, t round the nose (radius R0 about the axis)
R0=.205;AX=lambda x:(-.4425+.12*(x-4.13),.318-.116*(x-4.13)-.215)
def roll(P):yy,zz=AX(P[:,0]);return np.c_[P[:,0],np.arctan2(P[:,1]-yy,P[:,2]-zz)*R0]
SC,TC,HW,HH,RC=4.135,.008,.156,.165,.030;pts=[]
for cx,cy,a0 in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
    for a in np.radians(a0+np.linspace(0,90,6)):pts.append([SC+cx*(HW-RC)+RC*np.cos(a),TC+cy*(HH-RC)+RC*np.sin(a)])
PL=[]
for a,b_ in zip(pts,pts[1:]+pts[:1]):
    k=max(1,int(np.ceil(np.hypot(*(np.subtract(b_,a)))/.034)));PL+=[np.add(a,np.subtract(b_,a)*i/k) for i in range(k)]
PL=np.array(PL);K=len(PL)
for sg,S in((1,'L'),(-1,'R')):
    P,I,p=tris('TRIPO_WING_OUT_'+S,sg);CP,CI,_=tris('COVER_LDG_'+S,sg);surf=np.concatenate([P[I],CP[CI]]);cc=surf.mean(1);surf=surf[(cc[:,0]>3.6)&(cc[:,0]<4.7)&(surf[:,:,2].max(1)>0)]
    E1,E2=surf[:,1]-surf[:,0],surf[:,2]-surf[:,0]
    def onskin(st):   # point of the original skin at (s,t), and its normal
        yy,zz=AX(st[0]);a=st[1]/R0;o=np.array([st[0],yy,zz]);v=np.array([0,np.sin(a),np.cos(a)]);h=np.cross(v,E2);D=(E1*h).sum(1);D=np.where(abs(D)<1e-14,1e-14,D);f=o-surf[:,0];u=(f*h).sum(1)/D;q=np.cross(f,E1);w=(q@v)/D;t=(E2*q).sum(1)/D;k=(u>-1e-4)&(w>-1e-4)&(u+w<1.0002)&(t>.05);assert k.any(),st;i=np.where(k)[0][t[k].argmin()];nn=np.cross(E1[i],E2[i]);nn/=np.linalg.norm(nn);return o+v*t[i],nn*np.sign(nn@v)
    # cut the skin
    at={k:g.acc(v).astype(float) for k,v in p['attributes'].items()};A=np.concatenate([at[k] for k in at],1);st=roll(P);T=st[I];front=(P[I][:,:,2].min(1)>-.02)&(T[:,:,0].max(1)>SC-HW)&(T[:,:,0].min(1)<SC+HW)&(T[:,:,1].max(1)>TC-HH)&(T[:,:,1].min(1)<TC+HH);keep=[I[~front]];X=[];o=len(P);drop=0
    n2=np.array([[PL[(i+1)%K][1]-PL[i][1],-(PL[(i+1)%K][0]-PL[i][0])] for i in range(K)])
    for t in I[front]:
        poly=[np.r_[st[i],A[i]] for i in t];out=[]
        for i in range(K):
            if not poly:break
            s_=[(q[:2]-PL[i])@n2[i] for q in poly];a_,b_=[],[]
            for j in range(len(poly)):
                q,w,u,v=poly[j],poly[(j+1)%len(poly)],s_[j],s_[(j+1)%len(poly)]
                (a_ if u>0 else b_).append(q)
                if u*v<0:m=q+(w-q)*u/(u-v);a_.append(m);b_.append(m)
            if len(a_)>2:out.append(a_)
            poly=b_
        if len(poly)<3:keep.append(t[None]);continue
        drop+=1
        for q in out:X+=[np.array(x_)[2:] for x_ in q];keep.append(np.array([[o,o+j,o+j+1] for j in range(1,len(q)-1)]));o+=len(q)
    A=np.concatenate([A,np.array(X)]);J=np.concatenate(keep);uq,inv=np.unique(np.round(A[J.ravel()],6),axis=0,return_inverse=True);J=inv.reshape(-1,3);J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])];c_=0;na={}
    for k in at:
        w=at[k].shape[1];z=uq[:,c_:c_+w].copy();c_+=w
        if k in('NORMAL','TANGENT'):z[:,:3]/=np.maximum(np.linalg.norm(z[:,:3],axis=1,keepdims=True),1e-9)
        na[k]=g.add(f32(z),{2:'VEC2',3:'VEC3',4:'VEC4'}[w])
    p['attributes']=na;p['indices']=g.add(J.reshape(-1,1).astype(np.uint32 if len(uq)>65535 else np.uint16),'SCALAR',34963);print(S,'wing',len(P),'->',len(uq),'triangles cut',drop)
    # glass: rings of the opening laid on the old skin
    m=Mesh();V=[];N=[];U=[];ce=np.array([SC,TC]);ks=[1,.95,.85,.68,.46,.22]
    for k in ks:
        for q in PL:a,b_=onskin(ce+(q-ce)*k);V.append(a);N.append(b_);U.append([(q[0]-SC)*k/HW*.4+.5+(q[1]-TC)*k/HH*.1,np.clip((1-k)*140/60,.002,.998)])
    a,b_=onskin(ce);V.append(a);N.append(b_);U.append([.5,.998]);V=np.array(V);J=[]
    for i in range(len(ks)-1):
        for j in range(K):a,b_=i*K+j,i*K+(j+1)%K;J+=[[a,b_,a+K],[b_,b_+K,a+K]]
    J+=[[(len(ks)-1)*K+j,(len(ks)-1)*K+(j+1)%K,len(ks)*K] for j in range(K)];N=np.array(N)
    for _ in range(2):   # smooth normals
        T=V[J];fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);Q=np.zeros_like(V);[np.add.at(Q,np.array(J)[:,i],fn) for i in range(3)];N=Q/np.linalg.norm(Q,axis=1,keepdims=True)
    N*=np.sign((N*[0,0,1]).sum(1).mean());m.add(V,J,N,U);m.put('COVER_LDG_'+S,mat('EMB120_LdgCover') if False else g.prim('COVER_LDG_'+S)[0]['material'],sg);ed=V[:K];en=N[:K]
    # thin black seal with a metal lip, sitting on the edge
    seal=Mesh();tg=np.roll(ed,-1,0)-np.roll(ed,1,0);ou=np.cross(tg,en);ou/=np.linalg.norm(ou,axis=1,keepdims=True);ou*=np.sign(((ed-ed.mean(0))*ou).sum(1))[:,None]
    rows=[ed-ou*.0045-en*.001,ed-ou*.0035+en*.0032,ed+ou*.0032+en*.0032,ed+ou*.0042-en*.004]
    for a,b_ in zip(rows[:-1],rows[1:]):seal.add(np.concatenate([a,b_]),[q for j in range(K) for q in([j,(j+1)%K,K+j],[(j+1)%K,K+(j+1)%K,K+j])],np.concatenate([en,en]))
    seal.put('FRAME_LDG_'+S,g.prim('FRAME_LDG_'+S)[0]['material'],sg)
    # box behind the glass
    w=Mesh();bz=.115;bk=ed.copy();cy=ed.mean(0);bk[:,2]=bz;bk[:,:2]=cy[:2]+(ed[:,:2]-cy[:2])*.97;ins=ed-ou*.001-en*.001;nn=-ou;w.add(np.concatenate([ins,bk]),[q for j in range(K) for q in([j,(j+1)%K,K+j],[(j+1)%K,K+(j+1)%K,K+j])],np.concatenate([nn,nn]),np.concatenate([np.c_[np.arange(K)/K*4,np.zeros(K)],np.c_[np.arange(K)/K*4,np.ones(K)*.6]]));w.put('WALL_LDG_'+S,g.prim('WALL_LDG_'+S)[0]['material'],sg)
    w=Mesh();w.add(np.r_[bk,[[cy[0],cy[1],bz]]],[[j,(j+1)%K,K] for j in range(K)],np.tile([0,0,1.],(K+1,1)));w.put('WALL_LDG_'+S,DARK,sg,1)
    # the lamp fills the opening
    lo,hi=ed[:,1].min(),ed[:,1].max();C=np.array([SC-.002,(lo+hi)/2,0]);RO=(hi-lo)/2-.006
    q=g.prim('LDG_RING_'+S)[0];Rg=g.acc(q['attributes']['POSITION']).astype(float);rc=(Rg.min(0)+Rg.max(0))/2;k=RO/(np.ptp(Rg[:,1])/2);le=g.acc(g.prim('LENS_LDG_'+S)[0]['attributes']['POSITION']).astype(float);LR=np.ptp(le[:,1])/2*k
    # deepest place where the rim still clears the glass by 8 mm
    zmax=min(onskin(roll(np.array([[C[0]+RO*np.cos(a),C[1]+RO*np.sin(a),.22]]))[0])[0][2] for a in np.linspace(0,6.28,24));z0=min(.232,zmax-.008);print(S,'opening mm',round(np.ptp(ed[:,0])*1000),round((hi-lo)*1000),'lamp diameter mm',round(RO*2000),'lens',round(LR*2000),'rim z',round(z0,3))
    rm=q['material'];w=Mesh();lathe(w,np.array([C[0],C[1],z0-.012]),[0,0,1],[(RO,-.02),(RO,.009),(RO-.003,.012),(LR+.004,.012),(LR+.001,.009),(LR-.001,.004)],44)
    for a in np.radians([90,210,330]):lathe(w,np.array([C[0]+(RO+LR)/2*np.cos(a),C[1]+(RO+LR)/2*np.sin(a),z0]),[0,0,1],[(.0055,0),(.005,.003),(0,.003)],8)
    w.put('LDG_RING_'+S,rm,sg)
    ln=Mesh();h_=.030;V=[[C[0],C[1],z0-.002+h_]];N=[[0,0,1.]];U=[[.5,.5]];J=[];sgm=36
    for i,rr in enumerate((.3,.55,.78,.93,1)):
        for a in np.arange(sgm)*2*np.pi/sgm:q=np.array([np.cos(a),np.sin(a)]);V.append([*(C[:2]+q*LR*rr),z0-.002+h_*(1-rr*rr)]);N.append([*(q*2*h_/LR*rr),1.]);U.append([.5+q[0]*rr*.48,.5-q[1]*rr*.48])
        for j in range(sgm):
            a,b_=1+i*sgm+j,1+i*sgm+(j+1)%sgm;J+=[[0,a,b_]] if i==0 else [[a-sgm,a,b_],[a-sgm,b_,b_-sgm]]
    ln.add(V,J,N,U);ln.put('LENS_LDG_'+S,BEAM,sg)
    # ---- wing tip: lamps on a tray inside the clear dome
    CP,CI,cpr=tris('COVER_NAV_'+S,sg);YT=.150;pt=[]
    for t in CP[CI]:
        q=t[:,1]-YT
        for a,b_ in((0,1),(1,2),(2,0)):
            if q[a]*q[b_]<0:pt.append(t[a]+(t[b_]-t[a])*q[a]/(q[a]-q[b_]))
    pt=np.array(pt);pt=pt[pt[:,2].argsort()];zs=np.linspace(-.556,pt[:,2].max()-.034,14);xs=np.array([np.interp(z,pt[:,2],pt[:,0]) for z in zs])-.013;xs=np.maximum(xs,9.566)
    print('tray x',xs.round(3));tr=Mesh();up=np.concatenate([np.c_[np.full(14,9.562),np.full(14,YT),zs],np.c_[xs,np.full(14,YT),zs]]);J=[q for i in range(13) for q in([i,i+1,14+i],[i+1,15+i,14+i])];tr.add(up,J,np.tile([0,1.,0],(28,1)));tr.add(up-[0,.004,0],J,np.tile([0,-1.,0],(28,1)));lp=np.concatenate([up[14:]+[.0,.007,0],up[14:]-[0,.006,0]]);tr.add(lp,[q for i in range(13) for q in([i,i+1,14+i],[i+1,15+i,14+i])],np.tile([1.,0,.4],(28,1)))
    tr.put('WALL_NAV_'+S,TRAY,sg,1);gx=lambda z:np.interp(z,zs,xs)
    ch=Mesh();bw=g.prim('LDG_BOWL_'+S)[0]
    for nm,z,R in(('LENS_NAV_',-.292,.0235),('LENS_NAV2_',-.366,.0235)):
        c=np.array([min(gx(z)-R-.012,9.70),YT,z]);lathe(ch,c,[0,1,0],[(R+.0085,0),(R+.0085,.005),(R+.003,.008),(R+.003,.016),(R*.8,.016)],20);l=Mesh();dome(l,c+[0,.016,0],[0,1,0],R,.056,.028,18);l.put(nm+S,g.prim(nm+S)[0]['material'],sg)
    # strobe: tube lying fore and aft in front of a bent polished reflector
    z0_,z1=-.525,-.425;xx=min(gx(z0_),gx(z1))-.030;c=np.array([xx,YT+.036,z0_]);l=Mesh();dome(l,c,[0,0,1],.0125,z1-z0_,z1-z0_-.0125,14,4);l.put('LENS_STROBE_'+S,g.prim('LENS_STROBE_'+S)[0]['material'],sg)
    for z in(z0_-.010,z1-.006):lathe(ch,np.array([xx,YT+.036,z]),[0,0,1],[(0,0),(.0165,0),(.0165,.014),(.012,.014)],14)
    aa=np.radians(np.linspace(-70,75,7)+180);rf=np.array([[xx+.012+.044*np.cos(a),YT+.040+.040*np.sin(a),z] for z in(z0_-.012,z1+.012) for a in aa]);rn=np.array([[-np.cos(a),-np.sin(a),0] for _ in(0,1) for a in aa]);ch.add(rf,[q for i in range(6) for q in([i,i+1,7+i],[i+1,8+i,7+i])],rn)
    # polished strip that holds the dome, with its screws
    e=np.sort(np.stack([CI,CI[:,[1,2,0]]],-1).reshape(-1,2),1);uq,ct=np.unique(e,axis=0,return_counts=True);bd=uq[ct==1];CN=g.acc(cpr['attributes']['NORMAL']).astype(float)*[sg,1,1];ctr=CP.mean(0);fr=Mesh();nx=ne=0;seg=[]
    for a,b_ in bd:
        A_,B_=CP[a],CP[b_]
        if np.linalg.norm(B_-A_)<1e-5:continue
        dv=np.array([-1.,0,0]) if max(A_[0],B_[0])<9.5615 else np.array([0,0,-1.]);na,nb=CN[a],CN[b_];q=lambda n_:(lambda t_:t_/np.linalg.norm(t_))(dv-n_*(dv@n_));da,db=q(na),q(nb)
        rowa=[A_-da*.007+na*.0003,A_-da*.0065+na*.0022,A_+da*.0125+na*.0022,A_+da*.0135-na*.001];rowb=[B_-db*.007+nb*.0003,B_-db*.0065+nb*.0022,B_+db*.0125+nb*.0022,B_+db*.0135-nb*.001]
        for i in range(3):fr.V.append(np.array([rowa[i],rowb[i],rowb[i+1],rowa[i+1]]));fr.N.append(np.array([na,nb,nb,na]));fr.U.append(np.zeros((4,2)));fr.J.append(np.array([[0,1,2],[0,2,3]])+fr.n);fr.n+=4
        seg.append((A_,B_,na,da))
    V=np.concatenate(fr.V);N=np.concatenate(fr.N);J=np.concatenate(fr.J);w_,i0,iv=np.unique(np.round(np.c_[V*1e5,N*50]).astype(int),axis=0,return_index=True,return_inverse=True);fr.V=[V[i0]];fr.N=[N[i0]];fr.U=[np.zeros((len(i0),2))];fr.J=[iv.ravel()[J]];fr.n=len(i0)
    done=[]
    for A_,B_,na,da in seg:
        c=(A_+B_)/2+da*.006+na*.0022
        if all(np.linalg.norm(c-x_)>.052 for x_ in done):done.append(c);lathe(fr,c,na,[(.0034,0),(.0030,.0009),(0,.0009)],8)
    fr.put('WALL_NAV_'+S,ALU,sg,1);print(S,'tip strip',fr.n,'screws',len(done))
    # bowl node: only the landing lamp's own dish is left of the old one, the tip fittings join it
    ch.put('LDG_BOWL_'+S,bw['material'],sg)
for m in M:
    if m['name']=='EMB120_NavWall':m['pbrMetallicRoughness']['baseColorFactor']=[.40,.41,.415,1]
    if m['name']=='EMB120_NavCover':m['pbrMetallicRoughness']['baseColorFactor']=[1,1,1,.55]
    if m['name'] in('EMB120_LampRed','EMB120_LampGreen'):m['pbrMetallicRoughness'].update(roughnessFactor=.05)
g.save('src/e2l');print('vertices',v0,'->',vcount())
