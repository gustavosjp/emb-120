"""0.8.39: side windows, their handles, the post, the sills, the outlet/mask block and the curtain rail after the real photos (bundle3.py has the measurements).
Run after pos38/proxy38/cfg38. Reads src/pre39, writes pkg/EMB120ER_INTERIOR. Everything is built for the captain's side and mirrored."""
import sys
from kit39 import *
g=Gltf('src/pre39/EMB120ER_INTERIOR');d=g.d;MI={m['name']:i for i,m in enumerate(d['materials'])};S=np.load('out/grid36.npy');Z_=np.load('out/loops39.npz');s1,f1=Z_['s1'],Z_['f1']
import warp39;f1=warp39.loop(f1)   # narrower post, as on the outside model
LY=.055;UP=.10
def HY(y,z,e):
    a=0.
    for _ in range(8):r=float(samp(S,np.array([z]),np.array([np.degrees(a)]))[0])+e;a=np.arcsin(np.clip((y-YC)/r,-1,1))
    return A(r*np.cos(a),y,z)
def wallF(y,z,e):   # frame on the wall: x aft, y up, n inboard
    p=HY(y,z,e);t=nrm(HY(y,z-.02,e)-p);u=nrm(HY(y+.02,z,e)-p);n=np.cross(t,u);n*=-np.sign(n[0]);return p,t,u,n
sheetC=A(0,.35,5.)
M={k:Mesh() for k in('collar','strip','gask','slot','lip','wall','studs','rail','raild','black','steel','plate','block','lite','red','grill','tan','brass','sash','seal','sscr','arm','grip','sblack','ssteel','sbrass')}
# ---------------------------------------------------------------- 1. sliding window frame
sl=resample(s1,120)
ring(M['sash'],S,s1,[(-.004,-.012),(-.004,-.030),(-.001,-.0365),(.004,-.039),(.046,-.039),(.051,-.0365),(.053,-.031),(.053,-.014)],1,120)
ring(M['seal'],S,s1,[(-.0105,-.0100),(-.0035,-.0165)],1,120)
def perim(L,o,pitch):
    O=offset(resample(L,400),o);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(O,axis=0),axis=1))];n=int(round(s[-1]/pitch));t=(np.arange(n)+.5)/n*s[-1];return np.c_[np.interp(t,s,O[:,0]),np.interp(t,s,O[:,1])]
def onhull(q,e):
    c=hull(S,q,e)[0];h=2e-3;u=nrm(hull(S,q+[h,0],e)[0]-c);v=hull(S,q+[0,h],e)[0]-c;v=nrm(v-u*(u@v));n=np.cross(u,v);n*=np.sign(n@(sheetC-c));return c,u,v,n
for q in perim(s1,.027,.052):scr(M['sscr'],onhull(q,-.039),r=.0054)
ring(M['gask'],S,s1,[(.047,-.022),(.066,-.022)],1,120)
# ---------------------------------------------------------------- 2. windshield strip with its row of studs, then the step up to the post
fl=resample(f1,180);X=hull(S,fl)
NEW=np.array([(-.004,-.010),(-.004,-.0165),(0,-.020),(.004,-.0215),(.040,-.029),(.0415,-.030),(.043,-.047),(.0465,-.050),(.060,-.050),(.063,-.048),(.063,-.038)]);NEW[4:,0]=[.030,.031,.032,.0345,.0410,.0430,.0430];OLD=np.array([(-.004,-.010),(-.004,-.030),(0,-.0345),(.004,-.036),(.040,-.036),(.0415,-.036),(.043,-.036),(.0465,-.035),(.048,-.034),(.050,-.028),(.050,-.0125)])
kx=sm((X[:,0]-.10)/.30);t=np.roll(fl,-1,0)-np.roll(fl,1,0);t/=np.linalg.norm(t,axis=1,keepdims=True);nf=np.c_[t[:,1],-t[:,0]];G=[]
for j in range(11):
    o=OLD[j,0]*(1-kx)+NEW[j,0]*kx;e=OLD[j,1]*(1-kx)+NEW[j,1]*kx;G.append(np.array([hull(S,fl[i]+nf[i]*o[i],e[i])[0] for i in range(len(fl))]))
G=np.stack(G,1);M['strip'].sheet(G[:,:6],True,sheetC-G[:,:6]);M['collar'].sheet(G[:,5:],True,sheetC-G[:,5:])
for q in perim(f1,.0160,.046):
    c,u,v,n=onhull(q,-.0255)
    if c[0]>.30 and c[1]>.44:lathe(M['studs'],(c,u,v,n),[(.0058,-.001),(.0058,.0030),(.0038,.0034),(.0036,.0072),(.0001,.0076)],8)
# ---------------------------------------------------------------- 3. curtain rail above both windows
fo=offset(resample(f1,400),.0655);Xf=hull(S,fo);k=(Xf[:,1]>.875)&(Xf[:,0]<.60);ft=Xf[k][np.argsort(-Xf[k][:,0])][::max(1,k.sum()//9)]
ctl=np.vstack([[HY(y,z,0) for z,y in((4.455,.873),(4.55,.8735),(4.65,.8745),(4.75,.876),(4.85,.879),(4.95,.8835),(5.03,.889))],ft]);t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(ctl,axis=0),axis=1))];t/=t[-1];tt=np.linspace(0,1,100)
RP=zv(np.stack([np.polyval(np.polyfit(t,ctl[:,i],5),tt) for i in range(3)],1));RP[:,1]=np.polyval(np.polyfit(tt,RP[:,1],7),tt);t=np.gradient(RP,axis=0);t/=np.linalg.norm(t,axis=1,keepdims=True);nr=np.c_[t[:,1],-t[:,0]]
nr*=np.where((nr@A(-.3,1)).mean()>0,1,-1);X_r=hull(S,RP)
for nm,L_ in(('side',s1),('front',f1)):print('rail clearance',nm,min(np.linalg.norm(hull(S,resample(L_,400))-x,axis=1).min() for x in X_r).round(3))
print('rail y',X_r[::14].round(3).tolist())
def band(m,o,e):G=np.stack([np.array([hull(S,RP[i]+nr[i]*o_,e_)[0] for i in range(len(RP))]) for o_,e_ in zip(o,e)],1);m.sheet(G,False,sheetC-G)
E0=-.050
a=-.0030;band(M['rail'],[a,a+.0004,a+.0018,a+.0042,a+.0056,a+.0060],[E0,E0-.0070,E0-.0085,E0-.0085,E0-.0070,E0]);band(M['collar'],[-.030,-.016,-.0135,.0165,.0190,.0215,.045],[-.0395,-.0410,-.0515,-.0520,-.0505,-.0455,-.0400])
band(M['raild'],[-.0050,.0050],[E0-.0026,E0-.0026])
def under(m,z0,z1,v0,v1,e,st=.012):
    zz=np.arange(z0,z1,st);vv=np.arange(v0,v1,st);Z,V_=np.meshgrid(zz,vv,indexing='ij');q=np.c_[Z.ravel(),V_.ravel()];n_=len(vv);X=hull(S,q,e);bad=inside(offset(resample(s1,300),.074),q)|inside(offset(resample(f1,300),.037),q)
    ry=np.interp(q[:,0],RP[:,0],RP[:,1],right=9);bad|=(q[:,0]<RP[-1,0])&(q[:,1]>ry+.004)|(q[:,0]>5.10)&(X[:,0]<.60);bad|=(q[:,0]>5.42)&(q[:,1]<.40)|(X[:,1]<np.where(q[:,0]<4.52,.05,.262))
    a=(np.arange(len(zz)-1)[:,None]*n_+np.arange(n_-1)).ravel();qd=np.c_[a,a+1,a+n_,a+n_+1];qd=qd[~bad[qd].any(1)];J=np.concatenate([qd[:,[0,1,2]],qd[:,[2,1,3]]]);u=np.unique(J);mp=np.full(len(q),-1);mp[u]=np.arange(len(u));G=X.reshape(len(zz),n_,3);N=np.cross(np.gradient(G,axis=0),np.gradient(G,axis=1)).reshape(-1,3);N/=np.linalg.norm(N,axis=1,keepdims=True);N*=np.sign((N*(sheetC-X)).sum(1,keepdims=True))
    V=X[u];Nn=N[u];J=mp[J];f=(np.cross(V[J[:,1]]-V[J[:,0]],V[J[:,2]]-V[J[:,0]])*Nn[J[:,0]]).sum(1)<0;J[f]=J[f][:,::-1];m.V.append(V);m.N.append(Nn);m.J.append(J+m.n);m.n+=len(V)
under(M['collar'],4.36,5.62,-.10,1.10,-.0385)
# ---------------------------------------------------------------- 4. panel around the side window: gasket edge, post, top, aft jamb
L=resample(s1,170);t=np.roll(L,-1,0)-np.roll(L,1,0);t/=np.linalg.norm(t,axis=1,keepdims=True);n=np.c_[t[:,1],-t[:,0]];bar=[np.vstack([offset(resample(f1,500),.0345)]*1),RP];D=np.zeros(len(L))
def hit(p,dv,Q,closed):
    a=Q;b=np.roll(Q,-1,0) if closed else Q[1:];a=a if closed else Q[:-1];e=b-a;den=dv[0]*e[:,1]-dv[1]*e[:,0];w=a-p;tt=(w[:,0]*e[:,1]-w[:,1]*e[:,0])/np.where(abs(den)<1e-12,1e-12,den);u=(w[:,0]*dv[1]-w[:,1]*dv[0])/np.where(abs(den)<1e-12,1e-12,den);k=(tt>0)&(u>=0)&(u<=1);return tt[k].min() if k.any() else 9
for i in range(len(L)):
    p=L[i]+n[i]*.0605;lim=.016+(.150-.016)*sm((n[i][1]+.97)/.25);D[i]=min(hit(p,n[i],bar[0],True),hit(p,n[i],bar[1],False),lim)
    if n[i][0]<-.1:D[i]=min(D[i],max((p[0]-4.485)/-n[i][0],.01))
for _ in range(2):D=np.minimum(D,(np.roll(D,1)+D*2+np.roll(D,-1))/4+.004)
cols=[(0,-.018),(0,-.0370),(.0012,-.0395),(.0035,-.0405)];G=[np.array([hull(S,L[i]+n[i]*(.0605+o),e)[0] for i in range(len(L))]) for o,e in cols]
for f in(.2,.45,.72,1.):G.append(np.array([hull(S,L[i]+n[i]*(.0605+.0035+(D[i]-.0035)*f),-.0405-.0055*f)[0] for i in range(len(L))]))
G.append(np.array([hull(S,L[i]+n[i]*(.0605+D[i]),-.012)[0] for i in range(len(L))]));G=np.stack(G,1);M['collar'].sheet(G,True,sheetC-G)
post=(n[:,0]>.55)&(L[:,1]>.17)&(L[:,1]<.74)
def across(y,f,e=-.0445):   # point on the post: f=0 at the side window gasket, 1 at the windshield strip
    i=np.where(post)[0];Y=hull(S,L[i]+n[i]*.10)[:,1];j=i[np.argmin(abs(Y-y))];return onhull(L[j]+n[j]*(.0605+D[j]*f),e)
# seam of the upper fairing
a_,b_=across(.735,0,-.0466)[0],across(.735,1,-.0466)[0];c=(a_+b_)/2;quad(M['gask'],a_+A(0,.0007,0),b_+A(0,.0007,0),b_-A(0,.0007,0),a_-A(0,.0007,0),sheetC-c)
for y in np.arange(.44,.72,.045):
    for f in(.10,.90):scr(M['plate'],across(y,f,-.0455),r=.0026,seg=6)
for y in(.70,.77):scr(M['studs'],across(y,.55,-.0455),r=.0045)
for f in(.18,.88):   # brass screws of the aft jamb
    for y in np.linspace(.36,.74,6):
        i=np.where(n[:,0]<-.85)[0];Y=hull(S,L[i]+n[i]*.10)[:,1];j=i[np.argmin(abs(Y-y))];scr(M['brass'],onhull(L[j]+n[j]*(.0605+D[j]*f),-.0440),r=.0036,seg=7)
# ---------------------------------------------------------------- 5. grab handle on the post
pa,pb=across(.667,.50),across(.449,.54)   # feet at y .64 and .42: photo of 27/12
ax_=nrm(pb[0]-pa[0]);no=nrm(pa[3]+pb[3]);sd_=nrm(np.cross(ax_,no));no=nrm(np.cross(sd_,ax_));no*=np.sign(no@pa[3]);H=np.linalg.norm(pb[0]-pa[0]);P=lambda s,h:pa[0]+ax_*s+no*h
np.savez('out/handle.npz',p=pa[0],q=pb[0],ax=ax_,no=no,sd=sd_)
# centre line (along, sideways, height) read off the two photos, one per side: it is the same part on both sides, not a mirrored pair (handline.py)
def bent(C,d=.011):   # straight runs with tight bends
    C=[np.array(c,float) for c in C];o=[C[0]]
    for a,b,c in zip(C[:-2],C[1:-1],C[2:]):
        u_,v_=a-b,c-b;l1,l2=np.linalg.norm(u_),np.linalg.norm(v_);o+=[b+u_/l1*min(d,l1*.42),b+(u_/l1+v_/l2)*min(d,l1*.42,l2*.42)*.22,b+v_/l2*min(d,l2*.42)]
    return o+[C[-1]]
HL_=dict(hdl=[(-0.022,.011,0),(0.033,.013,0),(0.090,.0255,.032),(0.238,.0285,.0335),(0.253,.0155,0),(0.284,.014,0)],hdlR=[(-0.022,.006,0),(0.033,.0105,0),(0.090,-.0015,.032),(0.238,.0080,.0335),(0.253,.0235,0),(0.284,.028,0)])
def onpost(s_,t_,h_):
    X=pa[0]+ax_*s_+sd_*t_;Y=hull(S,np.array([[X[2],np.arctan2(X[1]-YC,X[0])*R0]]),-.0445)[0];return Y+no*(h_+.0055)
for k_,L_ in HL_.items():
    M[k_]=Mesh();M[k_+'s']=Mesh();C_=[onpost(*w_) for w_ in bent(L_)];strap(M[k_],cr(C_,64),sd_,.0225,.0080)
    for w_ in((-.008,np.interp(-.008,[L_[0][0],L_[1][0]],[L_[0][1],L_[1][1]]),0),(.274,np.interp(.274,[L_[-2][0],L_[-1][0]],[L_[-2][1],L_[-1][1]]),0)):scr(M[k_+'s'],(onpost(w_[0],w_[1],w_[2]+.0042),ax_,sd_,no),r=.0042)
    print('handle',k_,'top',C_[0].round(3),'foot',C_[-1].round(3),'length',np.linalg.norm(C_[0]-C_[-1]).round(3))
# ---------------------------------------------------------------- 6. sill: slot, rail lip, wall
Zs=np.linspace(5.47,4.405,36);y0=lambda z:float(np.interp(z,[4.45,4.655,5.011,5.25,5.445,5.60],[.246,.262,.300,.325,.342,.42]))
def sweep(m,prof):G=np.array([[HY(y0(z)+dy if dy>-9 else LY-.002,z,e) for e,dy in prof] for z in Zs]);m.sheet(G,False,sheetC-G)
sweep(M['slot'],[(-.020,-.045),(-.020,-.090),(-.060,-.091)]);sweep(M['lip'],[(-.057,-.094),(-.057,-.0785),(-.0600,-.0755),(-.0790,-.0755),(-.0835,-.0775),(-.0855,-.0830),(-.0855,-.1010),(-.0800,-.1060),(-.0780,-.1075)]);sweep(M['wall'],[(-.0780,-.1075),(-.0780,-.14),(-.0780,-.17),(-.078,-10)])
tube(M['steel'],[HY(y0(z)-.0665,z,-.040) for z in np.linspace(5.30,4.60,12)],.0058,8);tube(M['plate'],[HY(y0(z)-.0800,z,-.047) for z in np.linspace(5.26,4.55,12)],.0040,6)
# latch striker on the lip, forward end
F=wallF(y0(5.385)-.083,5.385,-.0865);o,x,y,nn=F
plate(M['lite'],F,[(1.3*a,1.2*b) for a,b in((-.034,-.034),(-.041,-.018),(-.041,.004),(-.033,.024),(-.018,.037),(-.002,.041),(-.004,.026),(.008,.014),(.040,.016),(.052,.004),(.050,-.006),(.022,-.018),(.004,-.034))],0,.0055);scr(M['studs'],F,-.026,-.016,.0055,.0055);scr(M['studs'],F,.030,.004,.0055,.0035)
# ---------------------------------------------------------------- 7. window handle: grip, arm to the frame, strut
g0,g1=A(.936,.232,5.318),A(.908,.352,5.324);F=frame(g0,g1-g0,(0,0,1))
lathe(M['grip'],F,[(.0001,-.006),(.0105,-.006),(.0148,-.001),(.0170,.014),(.0186,.042),(.0184,.070),(.0168,.096),(.0148,.111),(.0118,.119),(.0085,.122),(.0001,.122)],20)
lathe(M['sbrass'],F,[(.0062,.121),(.0062,.1315),(.0080,.1325),(.0080,.1375),(.0062,.1395),(.0001,.1395)],14)
b0=A(.938,.243,5.310);sb=onhull(offset(resample(s1,400),.034)[int(np.argmin(np.linalg.norm(hull(S,offset(resample(s1,400),.034))-[1.06,.285,5.185],axis=1)))],-.040);b1=sb[0]+sb[3]*.012
dv=nrm(b1-b0);strap(M['arm'],[b0,b0+(b1-b0)*.3,b0+(b1-b0)*.7,b1],nrm(A(0,1,0)-dv*dv[1]),.021,.0065)
box(M['sblack'],(sb[0],nrm(sb[1]),nrm(np.cross(sb[3],sb[1])),sb[3]),-.030,.030,-.011,.011,-.001,.007,.0015);scr(M['ssteel'],sb,0,0,.0155,.006)
for s in(-.020,.020):scr(M['ssteel'],sb,s,0,.007,.0038)
pv=b0+(b1-b0)*.36+A(0,-.013,0);en=HY(LY+.055,4.965,-.092);dv=nrm(en-pv);sidev=nrm(np.cross(dv,A(0,1,0)));up=nrm(np.cross(sidev,dv));tube(M['arm'],[pv+dv*.052,pv+dv*.10,en],.0090,12)
Fk=(pv,dv,up,sidev);
for h in(-.0085,.0055):plate(M['ssteel'],(pv+sidev*h,dv,up,sidev),[(-.014,-.006),(-.009,-.012),(.030,-.0095),(.055,-.0075),(.055,.0075),(.030,.0095),(-.009,.012),(-.014,.006)],0,.003)
lathe(M['ssteel'],(pv-sidev*.013,dv,up,sidev),[(.0001,0),(.0065,0),(.0065,.004),(.004,.0045),(.004,.021),(.0065,.0215),(.0065,.026),(.0001,.026)],10)
# ---------------------------------------------------------------- 8. block with the air outlet and the mask panel
xi=.800;E1=(.195,5.405);T1=(.345,5.505);XW=lambda y,z:HY(y,z,-.060)[0]
quad(M['block'],A(xi,*E1),A(XW(*E1),*E1),A(XW(*T1),*T1),A(xi,*T1),(0,.55,-.83))
quad(M['block'],A(xi,*E1),A(XW(*E1),*E1),A(XW(.188,5.42),.188,5.420),A(xi,.188,5.420),(0,-1,0));quad(M['block'],A(xi,.188,5.420),A(XW(.188,5.42),.188,5.42),A(XW(LY,5.412),LY-.002,5.412),A(xi,LY-.002,5.412),(0,0,-1))
quad(M['block'],A(xi,LY-.002,5.412),A(xi,.188,5.420),A(xi,.188,5.57),A(xi,LY-.002,5.57),(-1,0,0));quad(M['block'],A(xi,*E1),A(xi,*T1),A(xi,T1[0],5.57),A(xi,E1[0]-.007,5.57),(-1,0,0));quad(M['block'],A(xi,*T1),A(XW(*T1),*T1),A(XW(*T1),T1[0]+.012,5.57),A(xi,T1[0]+.012,5.57),(0,1,-.2))
fn=nrm(A(0,.10,-.15));pf=lambda x,y:A(x,y,E1[1]+(y-E1[0])*(T1[1]-E1[1])/(T1[0]-E1[0]));F=frame(pf(.884,.262),fn)
lathe(M.setdefault('chrome',Mesh()),F,[(.0255,0),(.0255,.0030),(.0235,.0050),(.0205,.0055),(.0200,.0190),(.0188,.0215),(.0168,.0220),(.0156,.0200),(.0150,.0080)],28);lathe(M['black'],F,[(.0152,.0085),(.0090,.0060),(.0085,.0120),(.0060,.0145),(.0001,.0150)],16)
for x,y in((xi+.012,.212),(xi+.012,.325),(.975,.212)):scr(M['steel'],frame(pf(x,y),fn),r=.0036)
# ---------------------------------------------------------------- 9. on the wall: press-to-talk with its red label, ashtray, louvres
F=wallF(.165,5.315,-.0785);box(M.setdefault('lab',Mesh()),F,-.013,.013,.010,.024,0,.002,.0008);lathe(M.setdefault('labw',Mesh()),(F[0]-F[2]*.006,*F[1:]),[(.0105,0),(.0105,.005),(.0085,.0075),(.0001,.008)],16)
F=wallF(.120,5.090,-.0785);box(M['tan'],F,-.036,.036,-.030,.030,0,.012,.003);box(M['tan'],F,-.031,.031,-.024,.012,.012,.0145,.0012)
for zc in(5.205,4.925):
    F=wallF(.112,zc,-.0784)
    for i in range(6):
        for s in(-1,1):box(M['grill'],F,s*.034-.031,s*.034+.031,-.026+i*.0085-.0018,-.026+i*.0085+.0018,0,.0006,.0003)
# ---------------------------------------------------------------- 10. tube at the back of the window with its red clamp
q0,q1=HY(.852,4.625,-.082),HY(y0(4.70)-.070,4.700,-.100);dv=nrm(q1-q0);tube(M['lite'],[q0,(q0+q1)/2,q1],.0105,12);F=frame(q0+dv*.060,dv,(0,0,1));lathe(M['red'],F,[(.0112,0),(.0165,.001),(.0165,.018),(.0145,.020),(.0145,.026),(.0165,.028),(.0165,.040),(.0230,.042),(.0230,.049),(.0165,.051),(.0112,.054)],12)
lathe(M['brass'],frame(q0+dv*.074+A(0,0,-.0245),(0,0,-1)),[(.0001,-.012),(.006,-.0105),(.0105,-.006),(.012,0),(.0105,.006),(.006,.0105),(.0001,.012)],12);bf=onhull(zv(HY(.866,4.625,-.05)[None])[0],-.046);box(M['plate'],bf,-.014,.014,-.020,.020,0,.034,.003);lathe(M['steel'],frame(q1-dv*.004,dv,(0,0,1)),[(.0112,0),(.0150,.001),(.0150,.014),(.0112,.015)],12)
CHECK='check' in sys.argv
exec(open('side39b.py').read())
