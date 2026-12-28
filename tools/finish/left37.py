"""Captain's left side:
steering handle as a loop that turns, mask box facing aft on the forward block with the air outlet above it, wall pocket, coiled lead, round holder.
Run after win36.py. Reads src/pre37, writes pkg/EMB120ER_INTERIOR."""
from win36 import *
g=Gltf('src/pre37/EMB120ER_INTERIOR');d=g.d;MI={m['name']:i for i,m in enumerate(d['materials'])}
UV={'panel':None,'ledge':None,'black':(.844,.281),'steel':(.156,.344)}
d['images'].append({'uri':'../texture/EMB120_TILLER.PNG'});d['textures'].append({'sampler':0,'source':len(d['images'])-1})
d['materials'].append({'name':'EMB120_TillerPlate','doubleSided':True,'pbrMetallicRoughness':{'baseColorTexture':{'index':len(d['textures'])-1},'metallicFactor':0,'roughnessFactor':.6}});MI['TP']=len(d['materials'])-1
def pieces(q):
    P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);return P,I,comps(P,I)
for q in g.prim('CK_CONSOLE_L'):   # colours of the old wall panel and of the ledge
    if d['materials'][q['material']]['name']=='EMB120_CkParts':
        P,I,c=pieces(q);U=g.acc(q['attributes']['TEXCOORD_0'])
for k,f in(('panel',(74,83,93)),('ledge',(74,83,93))):UV[k]=flat(f)
dark=flat((26,27,29))
# --- mask box: turned to face aft
Co=np.array([.9595,.008,5.597]);No=np.array([-.985,0,-.17]);Cn=np.array([.878,.000,5.600]);Nn=np.array([-.34,0,-.94]);No/=np.linalg.norm(No);Nn/=np.linalg.norm(Nn)
c_=No@Nn;s_=np.cross(No,Nn)[1];RY=np.array([[c_,0,s_],[0,1,0],[-s_,0,c_]]);assert np.allclose(RY@No,Nn)
def mask(a,b):
    m=(a+b)/2;return 5.505<a[2] and b[2]<5.69 and m[0]>.82 and m[1]>-.135 and not screw(a,b)
def screw(a,b):
    m=(a+b)/2;return np.ptp([a,b],axis=0).max()<.0125 and m[0]>.9 and 5.18<m[2]<5.76 and (abs(m[1]+.102)<.004 or abs(m[1]-.120)<.004)
def gone(a,b):
    m=(a+b)/2
    if screw(a,b):return True
    if abs(m[0]-.905)<.08 and abs(m[2]-5.245)<.08 and m[1]>-.135:return True                      # old wheel
    if a[2]>5.205 and b[2]<5.47 and m[0]>.955 and -.1<m[1]<.12:return True                        # invented audio plate
    return a[2]<5.215 and b[2]>5.74 and a[0]>.93                                                   # old wall panel
def turn(q):
    P,I,c=pieces(q);k=np.zeros(len(P),bool)
    for r in np.unique(c):
        X=P[c==r]
        if mask(X.min(0),X.max(0)):k|=c==r
    if not k.any():return 0
    at=q['attributes'];P[k]=(P[k]-Co)@RY.T+Cn;at['POSITION']=g.add(f32(P),'VEC3')
    for a,t in(('NORMAL','VEC3'),('TANGENT','VEC4')):
        N=g.acc(at[a]).astype(float).copy();N[k,:3]=N[k,:3]@RY.T;at[a]=g.add(f32(N),t)
    return k.sum()
for n in('CK_CONSOLE_L','CK_CONSOLE_L_EMIS'):
    M_=d['meshes'][g.nodes[n]['mesh']];M_['primitives']=[q for q in M_['primitives'] if drop(g,q,gone)]
    print(n,'turned',[int(turn(q)) for q in M_['primitives']])
for q in g.prim('MASK_TEST_L_HIT'):
    at=q['attributes'];at['POSITION']=g.add(f32((g.acc(at['POSITION'])[:,:3].astype(float)-Co)@RY.T+Cn),'VEC3')
    for a,t in(('NORMAL','VEC3'),('TANGENT','VEC4')):N=g.acc(at[a]).astype(float).copy();N[:,:3]=N[:,:3]@RY.T;at[a]=g.add(f32(N),t)
# --- builders
A=lambda *v:np.array(v,float)
def nrm(v):v=np.asarray(v,float);return v/np.linalg.norm(v)
def quad(m,a,b,c,e,out):m.sheet(np.array([[a,b],[e,c]],float),False,np.asarray(out,float))   # corners in order around
def frame(o,n,up):n=nrm(n);u=nrm(np.asarray(up,float)-n*(n@np.asarray(up,float)));return np.asarray(o,float),np.cross(u,n),u,n
def lathe(m,F,prof,seg=24):
    o,x,y,n=F;a=np.linspace(0,2*np.pi,seg,endpoint=False);D_=np.cos(a)[:,None]*x+np.sin(a)[:,None]*y;G=np.stack([o+r*D_+h*n for r,h in prof],1);t=np.gradient(np.array(prof,float),axis=0);m.sheet(G,True,D_[:,None,:]*t[None,:,1:2]-n*t[None,:,:1])
def tube(m,Q,r,seg=8,loop=False):
    Q=np.asarray(Q,float);T=(np.roll(Q,-1,0)-np.roll(Q,1,0)) if loop else np.gradient(Q,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);u=nrm(np.cross(T[0],[.3,.9,.2]));U=[]
    for t in T:u=nrm(u-t*(u@t));U.append(u)
    U=np.array(U);W=np.cross(T,U);a=np.linspace(0,2*np.pi,seg,endpoint=False)
    if loop:Q,U,W=(np.r_[v,v[:1]] for v in(Q,U,W))
    D_=np.cos(a)[:,None,None]*U+np.sin(a)[:,None,None]*W;m.sheet(Q+r*D_,True,D_)
def box(m,F,x0,x1,y0,y1,h0,h1,b=.0015,sides='lrbt'):   # plate with a small bevel, standing on frame F
    o,x,y,n=F;p=lambda u,v,h:o+u*x+v*y+h*n
    quad(m,p(x0+b,y0+b,h1),p(x1-b,y0+b,h1),p(x1-b,y1-b,h1),p(x0+b,y1-b,h1),n)
    for (ax,ay),(bx,by),v in(((x0,y0),(x1,y0),-y),((x1,y0),(x1,y1),x),((x1,y1),(x0,y1),y),((x0,y1),(x0,y0),-x)):
        ia=lambda q:(q[0]+(b if q[0]==x0 else -b),q[1]+(b if q[1]==y0 else -b));quad(m,p(ax,ay,h0),p(bx,by,h0),p(bx,by,h1-b),p(ax,ay,h1-b),v);quad(m,p(ax,ay,h1-b),p(bx,by,h1-b),p(*ia((bx,by)),h1),p(*ia((ax,ay)),h1),v+n)
def scr(m,F,u,v,h=0,r=.004):o,x,y,n=F;lathe(m,(o+u*x+v*y,x,y,n),[(r,h),(r*.9,h+.0011),(r*.55,h+.0016),(.0001,h+.0016)],10)
pan,led,blk,stl,drk,amb=(Mesh() for _ in range(6))
LY=-.1285
# --- forward block: face looks aft, mask box and air outlet on it
F=frame(Cn,Nn,(0,1,0));o,x,y,n=F;s=np.sign(x[0]);TOP=.205;L,Rr=-.108,.128
P_=lambda u,v,h=0:o+u*s*x+v*y+h*n
quad(pan,P_(L,LY),P_(Rr,LY),P_(Rr,TOP),P_(L,TOP),n)
a,b=P_(L,LY),P_(L,TOP);quad(pan,a,b,A(.772,TOP,5.79),A(.772,LY,5.79),(-1,0,0))
a,b=P_(L,TOP),P_(Rr,TOP);quad(pan,a,b,A(1.03,TOP+.03,5.79),A(.772,TOP+.03,5.79),(0,1,-.2))
for u in(L+.012,Rr-.03):
    for v in(LY+.012,TOP-.015):scr(stl,F,u*s,v)
V=(o+y*.150-x*s*.045,x,y,n);lathe(blk,V,[(.034,0),(.034,.004),(.031,.007),(.026,.007),(.025,.002)],28);lathe(blk,V,[(.0245,.001),(.0235,.012),(.019,.019),(.0125,.022),(.0115,.012),(.0001,.010)],28)
# --- side wall with the pocket
wn=nrm((-.985,0,-.17));W=frame(A(1.0185,0,5.25),wn,(0,1,0));o,x,y,n=W;s2=np.sign(x[2]);p=lambda u,v,h=0:o+u*s2*x+v*y+h*n   # u forward
U0,U1,V0,V1=-.075,.33,LY,.135;a0,a1,b0,b1=.0,.215,-.085,.085;dp=-.030
for q in(((U0,V0),(U1,V0),(U1,b0),(U0,b0)),((U0,b1),(U1,b1),(U1,V1),(U0,V1)),((U0,b0),(a0,b0),(a0,b1),(U0,b1)),((a1,b0),(U1,b0),(U1,b1),(a1,b1))):quad(pan,*[p(*v) for v in q],n)
I_=[(a0+.012,b0+.014),(a1-.012,b0+.014),(a1-.012,b1-.012),(a0+.012,b1-.012)];O_=[(a0,b0),(a1,b0),(a1,b1),(a0,b1)];cc=p((a0+a1)/2,(b0+b1)/2)
for i in range(4):j=(i+1)%4;quad(pan,p(*O_[i]),p(*O_[j]),p(*I_[j],dp),p(*I_[i],dp),cc-p(*O_[i])+n*.05)
quad(drk,*[p(*v,dp) for v in I_],n)
for k in range(7):
    v=b0+.030+k*.0165;box(pan,(p(.107,v,dp),x,y,n),-.085,.085,-.0035,.0035,0,.006,.001)
for u in(U0+.012,.09,.24):
    for v in(V0+.012,V1-.012):scr(stl,W,u*s2,v)
quad(pan,p(U0,V0),p(U0,V1),p(U0,V1,-.05),p(U0,V0,-.05),(0,0,-1))
# --- steering handle: wedge on the ledge, loop that turns
H=A(.872,LY,5.270);wd=.046;pr=[(-.080,.0),(-.079,.009),(-.074,.014),(-.062,.018),(-.050,.024),(-.010,.058),(-.002,.063),(.008,.063),(.018,.058),(.054,.028),(.061,.018),(.063,.0)]
Pz=lambda i,sx,e=0:H+A(sx*(wd-e-.16*pr[i][1]),pr[i][1],pr[i][0]);mid=H+A(0,.02,-.01)
for i in range(len(pr)-1):
    c=(Pz(i,1)+Pz(i+1,-1))/2;t=A(0,pr[i+1][1]-pr[i][1],pr[i+1][0]-pr[i][0]);quad(led,Pz(i,-1),Pz(i,1),Pz(i+1,1),Pz(i+1,-1),np.cross(t,[1,0,0])*np.sign(np.cross(t,[1,0,0])@(c-mid)))
for sx in(-1,1):
    for i in range(len(pr)-1):
        q0,q1=Pz(i,sx),Pz(i+1,sx)
        if q1[2]-q0[2]>1e-6:quad(led,A(H[0]+sx*wd,LY,q0[2]),A(H[0]+sx*wd,LY,q1[2]),q1,q0+A(0,1e-5,0),(sx,0,0))
box(led,frame(H+A(0,0,-.010),(0,1,0),(0,0,1)),-.062,.062,-.088,.088,0,.0035);Bf=frame(H+A(0,0,-.010),(0,1,0),(0,0,1))
for u in(-.054,.054):
    for v in(-.078,0,.078):scr(stl,Bf,u,v,.0035,.0035)
ax=nrm((-.10,.672,-.74));hub=H+A(0,.0375,-.031);r=nrm(np.cross(ax,[0,.74,.67]));r=r if r[0]<0 else -r;up=np.cross(ax,r);up=up if up[1]>0 else -up
til,tib=Mesh(),Mesh();LF=(A(0,0,0),A(1,0,0),A(0,0,-1),A(0,1,0))   # local: y = axis
c0=[(-.030,-.004),(.030,-.004),(.092,.134),(-.092,.134)];rad=[.026,.026,.036,.036];pts=[]
for i in range(4):
    a_,b_,c1=(np.array(c0[k%4],float) for k in(i-1,i,i+1));e1,e2=nrm(a_-b_),nrm(c1-b_);h=np.arccos(e1@e2)/2;t=rad[i]/np.tan(h);ce=b_+nrm(e1+e2)*rad[i]/np.sin(h);p0,p1=b_+e1*t-ce,b_+e2*t-ce;w=np.arccos(np.clip(p0@p1/rad[i]**2,-1,1))
    for k in np.linspace(0,1,9):pts.append(ce+(np.sin((1-k)*w)*p0+np.sin(k*w)*p1)/np.sin(w))
loop=np.array([[q[0],.030,-q[1]] for q in pts]);full=[]
for i in range(len(loop)):
    a_,b_=loop[i],loop[(i+1)%len(loop)];nn_=max(1,int(np.linalg.norm(b_-a_)/.012));full+= [a_+(b_-a_)*k/nn_ for k in range(nn_)]
full=np.array(full);full[:,2]-=.010*(1-(full[:,0]/.092)**2)*(full[:,2]<-.10);full[:,0]*=1+.10*np.sin(np.clip((-full[:,2]-.0)/.13,0,1)*np.pi)
tube(tib,full,.0105,12,True);lathe(tib,LF,[(.021,-.004),(.021,.010),(.017,.016),(.015,.034),(.011,.038),(.0001,.038)],24)
# grey half plate that fills the lower part of the loop, with the placard on it
lo=np.array([q for q in full if -q[2]<.062]);lo=lo[np.argsort(np.arctan2(lo[:,2]+.03,lo[:,0]))]
def half(z):   # half width of the loop at height z along the plate
    k=(np.abs(-full[:,2]-z)<.008)&(full[:,0]>0);return full[k,0].max()
zs=np.linspace(.004,.074,10);til.sheet(np.array([[[-half(z),.026,-z],[0,.0265,-z],[half(z),.026,-z]] for z in zs]),False,A(0,1,0));til.sheet(np.array([[[-half(z),.022,-z],[0,.0215,-z],[half(z),.022,-z]] for z in zs]),False,A(0,-1,0));quad(til,A(-half(.074),.026,-.074),A(half(.074),.026,-.074),A(half(.074),.022,-.074),A(-half(.074),.022,-.074),(0,0,-1))
tia=Mesh();quad(tia,A(-.037,.0276,-.045),A(.037,.0276,-.045),A(.037,.0276,-.066),A(-.037,.0276,-.066),(0,1,0))
# --- coiled lead and round holder on the inner side
def bez(P0,n_):
    P0=np.array(P0,float);t=np.linspace(0,len(P0)-1,n_);o_=[]
    for v in t:
        i=min(int(v),len(P0)-2);f=v-i;a_,b_,c1,e=P0[max(i-1,0)],P0[i],P0[i+1],P0[min(i+2,len(P0)-1)];o_.append(.5*((2*b_)+(-a_+c1)*f+(2*a_-5*b_+4*c1-e)*f*f+(-a_+3*b_-3*c1+e)*f**3))
    return np.array(o_)
tube(blk,bez([(.960,-.118,5.475),(.93,-.122,5.468),(.885,-.121,5.455),(.855,-.114,5.446)],14),.0035,8)
C_=bez([(.855,-.112,5.446),(.80,-.111,5.424),(.748,-.114,5.400),(.722,-.160,5.382),(.722,-.26,5.352),(.722,-.40,5.325),(.727,-.52,5.312)],52*9);T=np.gradient(C_,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);u_=np.cross(T,[0,0,1.]);u_/=np.linalg.norm(u_,axis=1,keepdims=True);v_=np.cross(T,u_);an=np.arange(len(C_))*2*np.pi/9
tube(blk,C_+.0130*(np.cos(an)[:,None]*u_+np.sin(an)[:,None]*v_),.0044,6)
B=frame(A(.7395,-.345,5.150),(-1,0,0),(0,1,0));lathe(blk,B,[(.052,0),(.052,.010),(.050,.024),(.044,.040),(.034,.050),(.024,.054),(.022,.050),(.0001,.050)],32);box(blk,(B[0]+A(0,.058,0),B[1],B[2],B[3]),-.020,.020,-.012,.014,0,.018)
# --- into the model
def mat(m):return MI[m]
pr_=d['meshes'][g.nodes['CK_CONSOLE_L']['mesh']]['primitives']
for m,u,mt in((pan,UV['panel'],'EMB120_CkParts'),(led,UV['ledge'],'EMB120_CkParts'),(drk,dark,'EMB120_CkParts'),(blk,np.array(UV['black']),'EMB120_CkPlastic'),(stl,np.array(UV['steel']),'EMB120_CkSteel')):pr_.append(m.prim(g,u,MI[mt]))
R=np.stack([r,ax,np.cross(r,ax)],1);assert np.allclose(np.cross(r,ax),-up,atol=1e-6),(np.cross(r,ax),up)
def quat(R):
    w=np.sqrt(max(0,1+np.trace(R)))/2
    if w>1e-3:return np.array([R[2,1]-R[1,2],R[0,2]-R[2,0],R[1,0]-R[0,1],4*w*w])/(4*w)
    i=np.argmax(np.diag(R));j,k=(i+1)%3,(i+2)%3;v=np.zeros(4);v[i]=np.sqrt(1+R[i,i]-R[j,j]-R[k,k])/2;v[j]=(R[j,i]+R[i,j])/4/v[i];v[k]=(R[k,i]+R[i,k])/4/v[i];v[3]=(R[k,j]-R[j,k])/4/v[i];return v
def qm(a,b):
    x,y_,z,w=a;X,Y,Z,W_=b;return np.array([w*X+x*W_+y_*Z-z*Y,w*Y-x*Z+y_*W_+z*X,w*Z+x*Y-y_*X+z*W_,w*W_-x*X-y_*Y-z*Z])
Q0=quat(R);rt=lambda deg:qm(Q0,[0,np.sin(np.radians(deg)/2),0,np.cos(np.radians(deg)/2)])
TIA=tia.prim(g,np.array([.5,.5]),MI['TP']);TIA['attributes']['TEXCOORD_0']=g.add(f32([[0,1],[1,1],[0,0],[1,0]]),'VEC2')
d['meshes'].append({'name':'TILLER_L','primitives':[tib.prim(g,np.array(UV['black']),MI['EMB120_CkPlastic']),til.prim(g,UV['ledge'],MI['EMB120_CkParts']),TIA]})
d['nodes'].append({'name':'TILLER_L','mesh':len(d['meshes'])-1,'translation':hub.tolist(),'rotation':Q0.tolist(),'extensions':{'ASOBO_unique_id':{'id':'TILLER_L'}}});ix=len(d['nodes'])-1
par=next((n_ for n_ in d['nodes'] if d['nodes'].index(g.nodes['CK_CONSOLE_L']) in n_.get('children',[])),None)
(par['children'] if par else d['scenes'][0]['nodes']).append(ix)
tm=g.acc(next(a for a in d['animations'] if a['name']=='YOKE_WHEEL_L')['samplers'][0]['input']).ravel()
d['animations'].append({'name':'TILLER_L','samplers':[{'input':g.add(f32(np.linspace(0,tm.max(),5)).reshape(-1,1),'SCALAR',None),'output':g.add(f32([rt(v) for v in np.linspace(50,-50,5)]),'VEC4',None),'interpolation':'LINEAR'}],'channels':[{'sampler':0,'target':{'node':ix,'path':'rotation'}}]})
ac=d['accessors'][d['animations'][-1]['samplers'][0]['input']];ac['min']=[0.];ac['max']=[float(tm.max())]
g.save('pkg/EMB120ER_INTERIOR')
X=open('src/pre37/EMB120ER_INTERIOR.xml',encoding='utf-8',newline='').read();k='		<Component ID="YokeWheelL" Node="YOKE_WHEEL_L">';assert X.count(k)==1;nl='\r\n' if '\r\n' in X else '\n'
X=X.replace(k,nl.join(['		<Component ID="TillerL" Node="TILLER_L">','			<UseTemplate Name="ASOBO_GT_Anim_Code">','				<ANIM_NAME>TILLER_L</ANIM_NAME>','				<ANIM_CODE>(A:STEER INPUT CONTROL, percent) 2 / 50 +</ANIM_CODE>','				<ANIM_LENGTH>100</ANIM_LENGTH>','				<ANIM_LAG>300</ANIM_LAG>','			</UseTemplate>','		</Component>',''])+k)
open('pkg/EMB120ER_INTERIOR.xml','w',encoding='utf-8',newline='').write(X)
print('new vertices',sum(m.n for m in(pan,led,blk,stl,drk,til,tib,tia)),'total',sum(d['accessors'][p_['attributes']['POSITION']]['count'] for m in d['meshes'] for p_ in m['primitives']))
# clearance of the loop over its whole travel
for v in(-50,-25,0,25,50):
    k=np.radians(v);Ry=np.array([[np.cos(k),0,np.sin(k)],[0,1,0],[-np.sin(k),0,np.cos(k)]]);W3=np.array(full)@(R@Ry).T+hub
    print('handle %+d: above ledge %.3f, from side wall %.3f, from inner edge x %.3f, reaches z %.3f..%.3f'%(v,(W3[:,1]-LY).min()-.0085,((W3-A(1.0185,0,5.25))@wn).min()-.0085,W3[:,0].min(),W3[:,2].min(),W3[:,2].max()))
hh=np.concatenate([g.acc(q['attributes']['POSITION'])[:,:3] for q in g.prim('MASK_TEST_L_HIT')]);cp=np.concatenate([g.acc(q['attributes']['POSITION'])[:,:3] for q in g.prim('CK_CONSOLE_L')]);print('mask test click zone at',hh.mean(0).round(3),'in front of the plate by',round(float((hh.mean(0)-Cn)@Nn),3))
