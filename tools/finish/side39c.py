# continues side39.py: ceiling panel above the side windows, pax oxygen panel
from ceil39 import prs
from PIL import Image,ImageDraw,ImageFont
g0,O0=prs('src/EMB120ER_INTERIOR');g8,O8=prs('src/pre38/EMB120ER_INTERIOR');LQ=[q for q in g.prim('CK_LINING')]
def pq(n):return [q for q in g.prim('CK_LINING') if d['materials'][q['material']]['name']==n and d['accessors'][q['attributes']['POSITION']]['count'] in(17306,4709,2012,58,3012)][0]
_,P0b,c0b=O0[2];_,P8b,_=O8[2];u_,n_c=np.unique(c0b,return_counts=True);BIG=c0b==u_[n_c.argmax()]
qb=pq(PA);Ib=g.acc(qb['indices']).reshape(-1,3).astype(int);T0=Ib[BIG[Ib[:,0]]];_,wb=np.unique(P0b.round(5),axis=0,return_inverse=True);wb=wb.ravel()
def weld(P,w):s=np.zeros((w.max()+1,3));np.add.at(s,w,P);return (s/np.bincount(w)[:,None])[w]
P8w=P8b.copy();P8w[BIG]=weld(P8b,wb)[BIG]
radial=lambda P:np.hypot(P[:,0],P[:,1]-YC);hr=lambda P:samp(S,P[:,2],np.degrees(np.arctan2(P[:,1]-YC,abs(P[:,0]))))
RX=np.vstack([[4.20,RP[0][1]],RP]);RN=np.vstack([nr[0],nr])
def drail(q):   # signed distance to the rail line, + above it
    D2=((q[:,None]-RX[None])**2).sum(2);j=D2.argmin(1);s=((q-RX[j])*RN[j]).sum(1);return np.where(s<0,-1,1)*np.sqrt(D2[np.arange(len(q)),j])
def newe(P):
    q=zv(P);e=radial(P)-hr(P);dr=np.concatenate([drail(k) for k in np.array_split(q,20)]);a,b=-e,.0475;up_=-.5*(a+b+np.sqrt((a-b)**2+.016**2));lo=np.maximum(e,-.021);lb=-.0440-.40*np.maximum(dr-.012,0);up_=np.where((dr<.20)&(P[:,2]>4.45),np.maximum(up_,lb),up_);en=np.where(dr>-.006,up_,lo);w=sm((P[:,2]-4.31)/.11)*(P[:,1]>.55)*sm((P[:,1]-.55)/.05)*(P[:,2]<5.75);return e*(1-w)+en*w,e
def push(P,de):v=P*[1,1,0]-[0,YC,0];v/=np.linalg.norm(v,axis=1,keepdims=True);return P+v*np.reshape(de,(-1,1))
en,e_=newe(P8w[BIG]);PN=P8w.copy();PN[BIG]=push(P8w[BIG],en-e_);print('ceiling moved by at most',np.abs(en-e_).max().round(3))
_,wk=np.unique(PN[BIG].round(5),axis=0,return_inverse=True);wa=np.full(len(PN),-1);wa[BIG]=wk.ravel();TW=wa[T0];TW=TW[(TW[:,0]!=TW[:,1])&(TW[:,1]!=TW[:,2])&(TW[:,0]!=TW[:,2])];ed=np.sort(np.concatenate([TW[:,[0,1]],TW[:,[1,2]],TW[:,[2,0]]]),1);ue,ce=np.unique(ed,axis=0,return_counts=True);bw=np.unique(ue[ce==1]);PW=np.zeros((wa.max()+1,3));PW[wa[BIG]]=PN[BIG];qw=zv(PW);dw=np.concatenate([drail(k_) for k_ in np.array_split(qw,20)])
bv=bw[(dw[bw]>.004)&(dw[bw]<.26)&(PW[bw,2]>4.80)&(PW[bw,2]<5.25)&(PW[bw,1]>.7)&(abs(PW[bw,0])>.46)];print('ceiling border points pulled to the rail',len(bv),'z',PW[bv,2].min().round(2),PW[bv,2].max().round(2),'gap up to',dw[bv].max().round(3))
near=RX[((qw[bv][:,None]-RX[None])**2).sum(2).argmin(1)];dq=near-qw[bv];near2=((qw[:,None]-qw[bv][None])**2).sum(2) if len(bv) else None
wi=np.exp(-near2/(2*.022**2))*(np.sign(PW[:,None,0])==np.sign(PW[bv][None,:,0]));dn=np.sqrt(np.where(np.sign(PW[:,None,0])==np.sign(PW[bv][None,:,0]),near2,9).min(1));sh=(wi@dq)/np.maximum(wi.sum(1),1e-9)[:,None]*(1-sm((dn-.0)/.13))[:,None]*(dw>-.002)[:,None]*(qw[:,1]>.3)[:,None];sh[bv]=dq
qn=qw+sh;Xn=hull(S,qn);kk=np.linalg.norm(sh,axis=1)>1e-5;ew=np.hypot(PW[:,0],PW[:,1]-YC)-hr(PW);ew=ew*(1-(1-sm(dn/.13))*.0);dk_=np.concatenate([drail(k_) for k_ in np.array_split(qn[kk],20)]);G_=hull(S,qn[kk],np.minimum(np.maximum(ew[kk],-.0430-.40*np.maximum(dk_,0)),-.0415));G_[:,0]*=np.sign(PW[kk,0]);PW[kk]=G_;PN[BIG]=PW[wa[BIG]]
def vnorm(P,T,w):
    f=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);s=np.zeros((w.max()+1,3))
    for k in range(3):np.add.at(s,w[T[:,k]],f)
    s/=np.maximum(np.linalg.norm(s,axis=1,keepdims=True),1e-12);return s[w]
plane=lambda z:.947+(5.065-z)*.2126   # face of the overhead panel
dq=np.hypot(abs(PN[:,0])-.362,PN[:,2]-5.125);PN[:,1]-=.0045*(1-sm(dq/.055))*BIG*(PN[:,1]>.85)   # the ledge of the rail showed through here
# --- surface lookup: radial ray on a lining (captain's side ceiling only)
def tris(P):
    T=P[T0];C=T.mean(1);k=(C[:,0]>.12)&(C[:,1]>.55)&(C[:,2]>4.15)&(C[:,2]<5.65);return T[k]
TN,TO=tris(PN),tris(P0b)
def surf(TT,q):   # q = rows of (z, angle): radius from the axis; nearest hit from inside
    o=np.c_[np.zeros(len(q)),np.full(len(q),YC),q[:,0]];dr=np.c_[np.cos(q[:,1]),np.sin(q[:,1]),np.zeros(len(q))];out=np.full(len(q),np.nan);e1=TT[:,1]-TT[:,0];e2=TT[:,2]-TT[:,0]
    for i in range(len(q)):
        zok=(TT[:,:,2].min(1)<=q[i,0]+1e-6)&(TT[:,:,2].max(1)>=q[i,0]-1e-6);t=np.where(zok)[0]
        p=np.cross(dr[i],e2[t]);det=(e1[t]*p).sum(1);ok=abs(det)>1e-12;t=t[ok];p=p[ok];det=det[ok];s=o[i]-TT[t,0];u=(s*p).sum(1)/det;qq=np.cross(s,e1[t]);v=(qq@dr[i])/det;h=(e2[t]*qq).sum(1)/det;k=(u>=-1e-4)&(v>=-1e-4)&(u+v<=1.0002)&(h>.3)
        if k.any():out[i]=h[k].min()
    return out
za=lambda P:np.c_[P[:,2],np.arctan2(P[:,1]-YC,P[:,0])]
def onsurf(TT,P,h=0):
    P=np.atleast_2d(P);q=za(P);r=surf(TT,q);r=np.where(np.isfinite(r),r,radial(P))-h;return np.c_[r*np.cos(q[:,1]),YC+r*np.sin(q[:,1]),q[:,0]]
def rigid(a,b):
    A_,B_=a-a.mean(0),b-b.mean(0);U_,_,Vt=np.linalg.svd(A_.T@B_);R=(U_@np.diag([1,1,np.sign(np.linalg.det(U_@Vt))])@Vt).T;return R,b.mean(0)-R@a.mean(0)
def wrap(P,R,t,b=None):   # pristine piece laid on the new ceiling, keeping each point's height over it
    ho=surf(TO,za(P));ho=np.where(np.isfinite(ho),ho-radial(P),.0);return onsurf(TN,P@R.T+t,ho)
def seat(P,R,t):    # pristine piece as a solid
    c=P.mean(0)[None];ho=surf(TO,za(c));ho=0 if np.isnan(ho[0]) else (ho-radial(c))[0];c1=(R@c[0]+t)[None];c2=onsurf(TN,c1,ho);return P@R.T+t+(c2-c1)
out={k:g.acc(pq(m)['attributes']['POSITION'])[:,:3].astype(float).copy() for k,m in((0,'EMB120_CkAtlas'),(3,PL),(4,ST))};gone={0:set(),2:set(),3:set(),4:set()};RT={}
def twins(k,m):   # the same piece on both sides; the copilot's copy has a few points more or less, so it is found by its mirrored place and size
    P,c=O0[k][1],O0[k][2];u,n=np.unique(c,return_counts=True);out_=[]
    for r in u[n==m]:
        X=P[c==r];a=X.mean(0)
        if a[0]<=0:continue
        out_.append((r,1));near_=[(np.abs(P[c==w].mean(0)*[-1,1,1]-a).max()+np.abs(np.ptp(P[c==w],axis=0)-np.ptp(X,axis=0)).max(),w) for w,q_ in zip(u,n) if abs(q_-m)<=max(4,.12*m) and P[c==w][0,0]<0]
        if near_ and min(near_)[0]<.008:out_.append((min(near_)[1],-1))
        elif X[:,1].min()>.75 and m not in(32,34):print('   no twin for',k,m,min(near_)[0] if near_ else None)
    return out_
def side(P,sg):return P*[sg,1,1]
def every(k,m,fn,ref=None):
    P,c,P8_=O0[k][1],O0[k][2],O8[k][1]
    for r,sg in twins(k,m):
        j=c==r
        if side(P[j],sg)[:,1].min()<.75 or side(P[j],sg)[:,0].min()<.2:continue
        a,b=side(P[j],sg),side(P8_[j],sg);R,t=RT[ref] if ref else rigid(a,b)
        if (k,m) not in RT:RT[(k,m)]=(R,t)
        yield_=fn(a,R,t,b);(PN if k==2 else out[k])[j]=side(yield_,sg)
# speakers: flush round grilles 10 cm wide
def grille(a,R,t,b):
    c=a.mean(0);U_,s_,Vt=np.linalg.svd(a-c,full_matrices=False);n=Vt[2];n=n*np.sign(n@(A(0,.4,4.9)-c));w=(a-c)@n;f=a-np.outer(w,n);G=f@R.T+t;return onsurf(TN,G,np.where(w>w.max()-.002,.0026,-.004))
for m in(291,280):every(0,m,grille)
for m in(410,414):
    for r,sg in twins(2,m):gone[2].add(r)
gone[0]|={r for r,_ in twins(0,153)}
# dome light: round again, the moulded pod runs into the ceiling
every(2,293,seat_:=lambda a,R,t,b:seat(a,R,t));RD_=RT[(2,293)]
def pod(a,R,t,b):
    c=O0[2][1][O0[2][2]==twins(2,293)[0][0]];c=side(c,np.sign(c[:,0].mean())).mean(0);w=1-sm((np.linalg.norm(a-c,axis=1)-.088)/.055);base=onsurf(TN,b,np.zeros(1));hh=surf(TO,za(a));hh=np.where(np.isfinite(hh),hh-radial(a),0);soft=onsurf(TN,b,np.clip(hh,-.004,.03));return seat_c(a,R,t)*w[:,None]+soft*(1-w[:,None])
def seat_c(a,R,t):   # moves exactly like the lens
    l=O0[2][1][O0[2][2]==twins(2,293)[0][0]];l=side(l,np.sign(l[:,0].mean()));s=seat(l,R,t);return a@R.T+t+(s[0]-(R@l[0]+t))
every(2,914,pod,(2,293))
for k,m in((3,423),(3,175),(3,74),(4,34),(4,32)):every(k,m,lambda a,R,t,b:seat_c(a,R,t),(2,293))
P_,c_=O0[4][1],O0[4][2];cd_=O0[2][1][O0[2][2]==twins(2,293)[1][0]].mean(0)
for r in np.unique(c_):      # the copilot's lens screws sit at other hours of the ring
    j=c_==r
    if j.sum()<40 and np.linalg.norm(P_[j].mean(0)-cd_)<.10:out[4][j]=side(seat_c(side(P_[j],-1),*RD_),-1);print('   lens screw, copilot side')
# air outlet, black spot with its bracket, white rocker, red tab and latch
for k,m in((3,180),(3,192),(3,96),(3,46)):every(k,m,seat_ if m!=96 else (lambda a,R,t,b:b if a[:,2].mean()<4.6 else seat(a,R,t)))
def with_(k,m,ref):   # goes along with its big piece
    kr,mr=ref;l=O0[kr][1];cl=O0[kr][2];r=[r for r,sg in twins(kr,mr) if sg>0 and l[cl==r][:,1].min()>.75][0];L0=l[cl==r];R,t=RT[ref];s=seat(L0,R,t);sh=s[0]-(R@L0[0]+t);every(k,m,lambda a,R_,t_,b:a@R.T+t+sh)
with_(3,166,(3,180));with_(4,71,(3,180));with_(3,150,(3,192));with_(4,195,(3,192));every(3,63,seat_);with_(3,69,(3,46));with_(4,72,(3,46));with_(4,61,(3,46))
every(3,539,wrap,(3,46))
import json
exec(open('side39d.py').read())
for k in(0,1,3,4):pq({0:'EMB120_CkAtlas',1:'EMB120_CkPaint',3:PL,4:ST}[k])['attributes']['POSITION']=g.add(f32(out[k]),'VEC3')
purge_=[(pq(PL),O0[3][2],gone[3])]
# shading follows the new shape
N9=g.acc(qb['attributes']['NORMAL'])[:,:3].astype(float);G8=[q for q in g8.prim('CK_LINING') if g8.d['accessors'][q['attributes']['POSITION']]['count']==17306][0];N8=g8.acc(G8['attributes']['NORMAL'])[:,:3].astype(float);n1,n2=vnorm(P8w,T0,wb),vnorm(PN,T0,wb);mv_=np.linalg.norm(PN-P8w,axis=1);w=(sm((mv_-.0005)/.002)*BIG)[:,None];Nn=N8+w*(n2-n1);sg_=np.sign((n2*N8).sum(1,keepdims=True));Nn=np.where(BIG[:,None]&(PN[:,1:2]>.7)&(abs(PN[:,:1])>.28),n2*sg_,Nn);Nn/=np.maximum(np.linalg.norm(Nn,axis=1,keepdims=True),1e-9)
qb['attributes']['POSITION']=g.add(f32(PN),'VEC3');qb['attributes']['NORMAL']=g.add(f32(Nn),'VEC3')
def purge(q,c,bad):   # leave out whole pieces
    I=g.acc(q['indices']).reshape(-1,3).astype(int);q['indices']=g.add(I[~np.isin(c[I[:,0]],list(bad))].reshape(-1,1).astype(np.uint32),'SCALAR',34963)
qa=pq('EMB120_CkAtlas');purge(qb,c0b,gone[2]);purge(qa,O0[0][2],gone[0])
for t_ in purge_:purge(*t_)
I_=g.acc(qb['indices']).reshape(-1,3).astype(int);C_=PN[I_].mean(1);qv_=zv(C_);e_=radial(C_)-hr(C_);old_=(C_[:,2]>4.9)&(C_[:,2]<6.05)&(C_[:,1]>.3)&(e_>-.034)&inside(offset(resample(f1,300),.034),qv_);print('old lining bits over the windshield',int(old_.sum()));qb['indices']=g.add(I_[~old_].reshape(-1,1).astype(np.uint32),'SCALAR',34963)
for q in(qb,qa):drop(g,q,lambda a,b:False)
exec(open('side39e.py').read())
# ESCAPE ROPE painted straight on the panel
F_=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',236);im=Image.new('RGBA',(1024,512),(176,46,38,0));al=Image.new('L',(1024,512),0);dr_=ImageDraw.Draw(al)
for s_,y in(('ESCAPE',128),('ROPE',384)):dr_.text((512,y),s_,font=F_,fill=255,anchor='mm')
im.putalpha(al);im.save('texture/EMB120_STENCIL.PNG')
d['images'].append({'uri':'../texture/EMB120_STENCIL.PNG'});d['textures'].append({'sampler':0,'source':len(d['images'])-1});d['materials'].append({'name':'EMB120_CkStencil','alphaMode':'MASK','alphaCutoff':.45,'pbrMetallicRoughness':{'baseColorTexture':{'index':len(d['textures'])-1},'metallicFactor':0,'roughnessFactor':.6}});MI['ST']=len(d['materials'])-1
hl=out[3][O0[3][2]==[r for r,sg in twins(3,539) if sg>0][0]];txc=side(O8[0][1][O0[0][2]==[r for r,sg in twins(0,153) if sg>0][0]],1).mean(0)
c=onsurf(TN,txt)[0];hp=hl[hl[:,1].argsort()[::-1][:120]];tz=hp[np.argmax(hp[:,2])]-hp[np.argmin(hp[:,2])];tz=txu*np.sign(txu@tz);nn=nrm(np.cross(onsurf(TN,c+A(0,0,.03))[0]-c,onsurf(TN,c+A(-.03,.012,0))[0]-c));nn*=np.sign(nn@(A(0,.4,4.8)-c));tu=nrm(tz-nn*(tz@nn));tv=np.cross(nn,tu);tv*=np.sign(tv@A(-1,.3,0))
print('stencil at',c.round(3),'along',tu.round(2),'up',tv.round(2))
for sg in(1,-1):
    ug,vg=np.linspace(-.5,.5,17),np.linspace(-.5,.5,9);J=Mesh();G=np.array([[c+tu*u*.170+tv*v*.085 for v in vg] for u in ug]);G=onsurf(TN,G.reshape(-1,3),.0009).reshape(17,9,3);J.sheet(G,False,np.broadcast_to(nn,G.shape));Uv=np.array([[(u+.5) if sg>0 else (.5-u),.5-v] for u in ug for v in vg]);J=J if sg>0 else mirror(J);p=J.prim(g,np.array([0,0]),MI['ST']);p['attributes']['TEXCOORD_0']=g.add(f32(Uv),'VEC2');d['meshes'][g.nodes['CK_LINING']['mesh']]['primitives'].append(p)
# strips I had put aft of the windows in 0.8.38 are not needed any more
pr_=d['meshes'][g.nodes['CK_LINING']['mesh']]['primitives'];pr_[:]=[q for q in pr_ if d['accessors'][q['attributes']['POSITION']]['count'] not in(372,361)]
for k in(3,4):gone[k]=set()
np.savez('out/ceil39.npz',PN=PN)
