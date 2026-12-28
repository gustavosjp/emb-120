PA,PL,ST,PT='EMB120_CkParts','EMB120_CkPlastic','EMB120_CkSteel','EMB120_CkPaint'
# continues side39.py (same names): mask panel contents, visor, then everything goes into the model
def comp(q):
    P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);return P,I,comps(P,I)
def cut(node,test,only=None):
    m=d['meshes'][g.nodes[node]['mesh']];keep=[]
    for q in m['primitives']:
        if only and d['materials'][q['material']]['name'] not in only:keep.append(q);continue
        if drop(g,q,test):keep.append(q)
    m['primitives']=keep
# ---------------------------------------------------------------- 11. mask box under the block; the same part on both sides, so it is moved across, not mirrored
MO=A(.884,.122,5.4095);MF=(MO,A(-1,0,0),A(0,1,0),A(0,0,-1))   # u to the viewer's right, v up, h towards the viewer
for k in('olive','olived','mblack','mscr','mred','msleeve','mhose','hose','cable','pax','paxs'):M[k]=Mesh()
us=lambda s:-.076+.152*s;vt=lambda t:.058-.116*t;bx=lambda k,s0,s1,t0,t1,h0,h1,b=.0010:box(M[k],MF,us(s0),us(s1),vt(t1),vt(t0),h0,h1,b)
quad(M['slot'],MO+A(.080,-.061,-.0006),MO+A(-.080,-.061,-.0006),MO+A(-.080,.061,-.0006),MO+A(.080,.061,-.0006),(0,0,-1))
bx('olive',0,1,0,1,-.002,.003)
def lip(s0,s1,t0,t1,w=.018,h=.0090):
    bx('olive',s0,s1,t0,t0+w*1.3,.002,h);bx('olive',s0,s1,t1-w*1.3,t1,.002,h);bx('olive',s0,s0+w,t0+w*1.3,t1-w*1.3,.002,h);bx('olive',s1-w,s1,t0+w*1.3,t1-w*1.3,.002,h);bx('olived',s0+w,s1-w,t0+w*1.3,t1-w*1.3,.002,.0036,.0004)
lip(.20,.585,.045,.335);lip(.605,.905,.075,.325);bx('olive',.055,.205,.345,.80,.002,.0064);bx('olive',.225,.395,.345,.625,.002,.0070)
for t in(.45,.57,.69):lathe(M['mblack'],(MO+A(-us(.125),vt(t),-.0065),*MF[1:]),[(.0012,0),(.0001,.0002)],8)
bx('mblack',.235,.400,.625,.955,.002,.0045);bx('mblack',.250,.375,.505,.600,.006,.0125,.002);bx('mblack',.235,.405,.600,.655,.006,.0190,.0025)
for s,t in((.045,.13),(.045,.89),(.965,.16),(.965,.87)):
    F=(MO+A(-us(s),vt(t),0),*MF[1:]);lathe(M['mscr'],F,[(.0058,.0028),(.0058,.0044),(.0050,.0050),(.0001,.0050)],16);box(M['mblack'],(F[0],nrm(F[1]*.35+F[2]),nrm(F[2]*.35-F[1]),F[3]),-.0044,.0044,-.0007,.0007,.0048,.0052,.0001)
F=(MO+A(-us(.885),vt(.235),0),*MF[1:]);lathe(M['olive'],F,[(.0115,.002),(.0115,.0110),(.0095,.0110),(.0088,.004)],24);lathe(M['mblack'],F,[(.0090,.0044),(.0001,.0040)],20)
bx('olive',.595,.830,.690,.945,.002,.0056)
F=(MO+A(-us(.505),vt(.80),0),*MF[1:]);lathe(M['mblack'],F,[(.0100,.0034),(.0001,.0036)],20);lathe(M['mred'],(F[0]+A(0,.003,0),*F[1:]),[(.0074,.003),(.0070,.0060),(.0045,.0078),(.0001,.0082)],16)
# regulator plug: black body, two red squeeze grips that open outwards, grey sleeve and braided hose
c=MO+A(-us(.600),vt(.400),0);tl=nrm(A(0,-.42,-1));sx=A(-1,0,0);sy=nrm(np.cross(tl,sx));sy*=np.sign(sy[1]);PF=(c,sx,sy,tl)
box(M['mblack'],PF,-.0130,.0130,-.0150,.0170,-.004,.0300,.0030);box(M['mblack'],PF,-.0085,.0085,-.0110,.0125,.0290,.0340,.0020);box(M['mblack'],PF,-.0040,.0040,.0120,.0205,.004,.0290,.0015)
for s in(-1,1):
    a=.30*s;xx=nrm(sx*np.cos(a)+tl*np.sin(a));nn_=nrm(tl*np.cos(a)-sx*np.sin(a));F=(c+sx*s*.0215-sy*.004,xx,sy,nn_)
    plate(M['mred'],(F[0]-xx*.0045,nn_,sy,xx),[(-.004,.019),(.012,.024),(.030,.020),(.036,.010),(.036,-.010),(.028,-.022),(.006,-.025),(-.004,-.018)],0,.0090);box(M['mred'],(F[0]-sx*s*.004,sx,sy,tl),-.0060,.0060,-.0120,-.0020,.014,.031,.0015)
e0=c+tl*.0320-sy*.001;d0=nrm(tl+A(-.10,-.42,0));tube(M['msleeve'],[e0,e0+d0*.012,e0+d0*.024,e0+d0*.038],.0108,14);lathe(M['mblack'],(e0,sx,np.cross(d0,sx),d0),[(.0122,-.001),(.0122,.006),(.0108,.007)],14)
h0=e0+d0*.036;ho=MO+A(-us(.505),vt(.80),0);ly=LY+.0086   # one hose: out of the plug, round on the ledge and back into the recess with the red knob (cabine-04 and the open-window photo)
hq=cr([h0,h0+d0*.018,A(MO[0]-.040,ly+.010,5.285),A(MO[0]-.060,ly,5.245),A(MO[0]-.062,ly,5.208),A(MO[0]-.040,ly,5.180),A(MO[0]-.010,ly,5.186),A(MO[0]+.004,ly,5.220),A(MO[0]+.003,ly+.001,5.290),A(ho[0],ly+.008,5.350),ho+A(0,-.004,-.014),ho+A(0,0,.004)],64)
def braid(m,Q,r,seg=14):   # one open sheet with its own texture coordinates
    T=np.gradient(Q,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);u=nrm(np.cross(T[0],[.3,.9,.2]));U=[]
    for t in T:u=nrm(u-t*(u@t));U.append(u)
    U=np.array(U);W=np.cross(T,U);a=np.linspace(0,2*np.pi,seg+1)+np.pi*.5;D_=np.cos(a)[:,None,None]*U+np.sin(a)[:,None,None]*W;m.sheet(Q+r*D_,False,D_);s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Q,axis=0),axis=1))]/(2*np.pi*r/4);return np.stack(np.broadcast_arrays((np.arange(seg+1)/seg*4)[:,None],s[None]),-1).reshape(-1,2)
HOSE_UV=braid(M['hose'],hq,.0076)
cb=[c+tl*.026-sy*.013,c+tl*.040-sy*.030,A(MO[0]-.026,LY+.022,5.325),A(MO[0]-.034,LY+.0045,5.285),A(MO[0]-.036,LY+.0042,5.250),A(MO[0]-.026,LY+.0042,5.222)];tube(M['cable'],cr(cb,28),.0033,7)
dc=nrm(cb[-1]-cb[-2]);box(M['cable'],(cb[-1]+A(0,.002,0),nrm(np.cross(A(0,1,0),dc)),A(0,1,0),dc),-.0055,.0055,-.0050,.0050,-.002,.0200,.0012)
# passenger oxygen panel on the first officer's wall, right behind the mask box (built for the left, mirrored)
PX=wallF(.137,5.268,-.0785);plate(M['pax'],PX,[(-.052,.046),(.060,.046),(.060,-.046),(-.034,-.046),(-.052,-.030)],0,.0075)
for u,v in((-.062,.036),(-.062,-.004),(-.062,-.036)):scr(M['paxs'],PX,u,v,0,.0040,10)
# ---------------------------------------------------------------- 12. smoked visor stowed under the rail, in its black edge
vi=[i for i in range(len(RP)) if 4.655<RP[i][0]<4.945]
def vis(o,e):return np.array([hull(S,RP[i]-nr[i]*o,e)[0] for i in vi])
G=np.stack([vis(.014,-.0615),vis(.040,-.0635),vis(.066,-.0655)],1);H_=np.stack([vis(.014,-.0590),vis(.040,-.0610),vis(.066,-.0630)],1);M['visor']=Mesh();M['visor'].sheet(G,False,sheetC-G);M['visor'].sheet(H_,False,H_-sheetC)
ed_=(G+H_)/2;tube(M['black'],np.vstack([ed_[0,::-1],ed_[1:-1,0],ed_[-1],ed_[-2:0:-1,-1],ed_[0,-1:]]),.0030,6)
for i,k in((vi[2],'black'),(vi[-3],'black')):
    F=onhull(RP[i]-nr[i]*.004,-.0580);F=(F[0],F[1],np.cross(F[3],F[1]),F[3]);box(M[k],F,-.024,.024,-.022,.014,-.004,.0100,.0025);scr(M['steel'],F,-.014,-.010,.010,.0032);scr(M['steel'],F,.014,-.010,.010,.0032)
i=int(np.argmin(abs(X_r[:,0]-.27)));F=onhull(RP[i]+nr[i]*.004,-.0600);F=(F[0],F[1],np.cross(F[3],F[1]),F[3]);box(M['plate'],F,-.017,.017,-.004,.010,0,.006,.0012);box(M['lite'],F,-.013,.013,-.020,-.004,0,.0025,.0006)
exec(open('side39c.py').read())
# ---------------------------------------------------------------- the old pieces go
big=lambda a,b:np.ptp([a,b],axis=0).max()
def old_post(a,b):
    if abs(a[0]+b[0])<.02:return False
    x0,x1=min(abs(a[0]),abs(b[0])),max(abs(a[0]),abs(b[0]));sz=(round(float(b[1]),3),round(float(b[2]),2))
    return sz in((.913,6.02),(.749,5.73),(.868,5.51)) or (big(a,b)<.02)
print('post');cut('CK_POST',old_post,('EMB120_CkParts',))
q=[q for q in g.prim('CK_POST')];drop_seal=lambda a,b:abs(b[1]-.847)<.002
cut('CK_POST',drop_seal)
print('glareshield');cut('CK_GLARESHIELD',lambda a,b:a[2]<4.5 and max(abs(a[0]),abs(b[0]))>1.0,('EMB120_CkParts',))
X_=lambda a,b:min(abs(a[0]),abs(b[0]))
print('console')
def old_con(a,b):
    if b[2]>5.2 and b[1]>-.02 and a[1]>-.07 and X_(a,b)>.76:return True         # mask box, hose, outlet, forward block
    if a[0]<0 and .955<abs(a[0]+b[0])/2<1.04 and 4.97<(a[2]+b[2])/2<5.21 and .0<(a[1]+b[1])/2<.215:return True   # old oxygen panel
    return X_(a,b)>.955 and b[2]>5.0 and b[1]>.02 and a[1]>-.07                 # wall panel, pocket and louvres
for s in 'LR':cut(f'CK_CONSOLE_{s}',lambda a,b:old_con(a,b))
for q in g.prim('CK_CONSOLE_R'):
    P,I,c=comp(q)
    for r in np.unique(c):
        a,b=P[c==r].min(0),P[c==r].max(0)
        if a[1]>-.07 and b[1]>.0 and big(a,b)>.03:print('   left on R',d['materials'][q['material']]['name'],(c==r).sum(),a.round(3),b.round(3))
print('lining');vx=lambda a,b:(a[0]+b[0])/2
def old_lin(a,b):
    x0,x1=sorted((abs(a[0]),abs(b[0])))
    if x1>1.18 or x0<.3 and big(a,b)>.4:return False
    return (abs(x0-.768)<.004 and x1<.90 and a[2]>4.68) or (abs(a[1]-.848)<.002 and a[2]>5.17) or (abs(x0-.393)<.003 and abs(a[1]-.866)<.003) or (abs(x0-.831)<.003 and a[2]>4.88 and b[2]<4.9) or (abs(x0-.888)<.003 and a[2]>4.68 and b[2]<4.71)
cut('CK_LINING',old_lin,('EMB120_CkSteel','EMB120_CkPlastic'))
# ---------------------------------------------------------------- the side console comes up to its real height
lift=lambda y:UP*sm((np.asarray(y,float)+.36)/.25)
def raise_mesh(name,k=None):
    for q in d['meshes'][g.nodes[name]['mesh']]['primitives']:
        P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);m_=np.ones(len(P),bool) if k is None else k(P)
        if name.startswith('CK_CONSOLE') and 'EMIS' not in name:   # small parts keep their shape
            I=g.acc(q['indices']).reshape(-1,3).astype(int);c=comps(P,I);dy=lift(P[:,1])
            for r in np.unique(c):
                j=c==r
                if np.ptp(P[j],axis=0).max()<.14:dy[j]=lift(P[j,1].mean())
        else:dy=lift(P[:,1])
        P[:,1]+=dy*m_;q['attributes']['POSITION']=g.add(f32(P),'VEC3')
for s in 'LR':raise_mesh(f'CK_CONSOLE_{s}');raise_mesh(f'CK_CONSOLE_{s}_EMIS')
raise_mesh('SCREEN_AUX',lambda P:(P[:,0]>.7)&(P[:,1]<.02)&(P[:,2]>4.75)&(P[:,2]<5.))
for n_ in d['nodes']:
    if any(n_['name']==k or n_['name']==k+'_HIT' for k in('O2_FLOW','MIC_VOL','SW_O2_TEST','SW_O2_MASK','SW_HOT_MIC','SW_SPKR','O2_PRESS','TILLER_L')):n_['translation']=[n_['translation'][0],n_['translation'][1]+UP,n_['translation'][2]]
# passenger oxygen selector: same part, now on the real wall
pn=g.nodes['PAX_OXY'];pw=wallF(.128,5.262,-.0785);mv=A(-(pw[0][0]-.0140),pw[0][1],pw[0][2])-A(*pn['translation']);print('pax oxygen moves',mv.round(3))
for k in('PAX_OXY','PAX_OXY_HIT'):n_=g.nodes[k];n_['translation']=(A(*n_['translation'])+mv).tolist()
for q in []:   # its own plate
    P,I,c=comp(q);ch=False
    for r in np.unique(c):
        a,b=P[c==r].min(0),P[c==r].max(0)
        if abs(a[0])>.95 and a[1]>.10 and b[1]<.32 and 5.0<a[2] and b[2]<5.16:P[c==r]+=mv-A(0,UP,0);ch=True;print('   with it',(c==r).sum(),a.round(3),b.round(3))
    if ch:q['attributes']['POSITION']=g.add(f32(P),'VEC3')
# labels: the mask box ones move to the new panel, the oxygen one with its selector
for s in 'LR':
    sg=1 if s=='L' else -1
    for q in g.prim(f'CK_CONSOLE_{s}_EMIS'):
        P,I,c=comp(q);uv=g.acc(q['attributes']['TEXCOORD_0']).astype(float);P=P.copy();N=g.acc(q['attributes']['NORMAL'])[:,:3].astype(float).copy();C_=np.array([P[c==r].mean(0) for r in c])
        k=(abs(C_[:,0])>.80)&(C_[:,1]>.05)&(C_[:,2]>5.24)
        if k.any():
            J=np.where(k[I[:,0]])[0];e1=P[I[J,1]]-P[I[J,0]];e2=P[I[J,2]]-P[I[J,0]];t1=uv[I[J,1]]-uv[I[J,0]];t2=uv[I[J,2]]-uv[I[J,0]];de=t1[:,0]*t2[:,1]-t2[:,0]*t1[:,1];ok=abs(de)>1e-12;u_=nrm(((e1*t2[:,1:]-e2*t1[:,1:])[ok]/de[ok][:,None]).mean(0));w_=nrm(-((e2*t1[:,:1]-e1*t2[:,:1])[ok]/de[ok][:,None]).mean(0));o_=P[k].mean(0);r_=P[k]-o_;a_,b_=r_@u_,r_@w_;print('   labels',s,int(k.sum()),'size',np.ptp(a_).round(3),np.ptp(b_).round(3))
            L_=a_+0;gc=np.array([(L_[c[k]==r].mean()) for r in c[k]]);left=gc<0;print('   label groups',int(left.sum()),int((~left).sum()));Q=P[k]
            for m_,s_,t_,wd,h_ in((left,.308,.487,.022,.0074),(~left,.712,.818,.031,.0060)):
                a1,b1=a_[m_]-(a_[m_].min()+a_[m_].max())/2,b_[m_]-(b_[m_].min()+b_[m_].max())/2;f=min(wd/np.ptp(a1),.030/np.ptp(b1));Q[m_]=MO*[sg,1,1]+A(-us(s_),vt(t_),-h_)+np.outer(a1*f,A(-1,0,0))+np.outer(b1*f,A(0,1,0))
            P[k]=Q;N[k]=A(0,0,-1)
        if s=='R':k=(abs(C_[:,0])>.95)&(C_[:,1]>.10)&(C_[:,2]<5.2)&(C_[:,2]>5.0);P[k]+=mv-A(0,UP,0);print('   oxygen label',int(k.sum()))
        q['attributes']['POSITION']=g.add(f32(P),'VEC3');q['attributes']['NORMAL']=g.add(f32(N),'VEC3')
# ---------------------------------------------------------------- lighting plate and the end of the glareshield board
def glare(P):
    P=P.copy();x=abs(P[:,0]);yc=.45615-(x-.65395)*.4893;w=sm((x-.585)/.07)*(P[:,2]<5.52);dd=np.maximum(yc-P[:,1]-.012,0);P[:,1]+=dd*.60*w;return P
for nm in('CK_GLARESHIELD','CK_GLARESHIELD_EMIS'):
    for q in g.prim(nm):
        P,I,c=comp(q);Q=glare(P);sz={r:(c==r).sum() for r in np.unique(c)}
        for r,k in sz.items():
            j=c==r
            if k<200 and np.ptp(P[j],axis=0).max()<.03:Q[j]=P[j]+(glare(P[j].mean(0)[None])-P[j].mean(0))
        if nm=='CK_GLARESHIELD':
            for r,k in sz.items():
                if k in(131,123) and abs(P[c==r][:,0]).min()>.78:j=c==r;x=abs(Q[j][:,0]);Q[j,0]=np.sign(Q[j][:,0])*(.785+(x-.785)*.42)
                if k in(1667,1666,1668) and np.ptp(P[c==r][:,0])>1.5:
                    j=c==r;X=P[j].copy();x=abs(X[:,0]);xs=np.linspace(.60,.84,25);top=np.array([X[(abs(x-v)<.012)&(X[:,2]<5.45),1].max() for v in xs]);w=sm((x-.66)/.13)*(X[:,2]<5.47);yt=np.interp(x,xs,top)-.003;X[:,1]+=(yt-X[:,1])*np.where(X[:,1]<yt,.22*w,0);X[:,0]+=np.sign(X[:,0])*.010*sm((x-.755)/.075);X[:,2]+=.022*sm((x-.775)/.055)*(X[:,2]<5.40);Q[j]=X;print('   board',k,'tip x',abs(X[:,0]).max().round(3))
        q['attributes']['POSITION']=g.add(f32(Q),'VEC3')
        if nm=='CK_GLARESHIELD':
            U=g.acc(q['attributes']['TEXCOORD_0']).copy();h=False
            for r,k in sz.items():
                if k in(131,123) and abs(P[c==r][:,0]).min()>.78:U[c==r]=flat((74,83,93));h=True
            if h:q['attributes']['TEXCOORD_0']=g.add(f32(U),'VEC2')
            bad=[r for r,k in sz.items() if k in(131,123) and abs(P[c==r][:,0]).min()>.78]   # round end caps: the real plate ends flat
            for r in bad:print('   end cap out',P[c==r].min(0).round(3),P[c==r].max(0).round(3))
            q['indices']=g.add(I.reshape(-1,3)[~np.isin(c[I.reshape(-1,3)[:,0].astype(int)],bad)].reshape(-1,1).astype(np.uint32),'SCALAR',34963)
# ---------------------------------------------------------------- click zones follow the parts
def fit(name,lo,hi):
    n_=g.nodes[name];t=A(*n_.get('translation',(0,0,0)));V=np.concatenate([g.acc(q['attributes']['POSITION'])[:,:3] for q in g.prim(name)]).astype(float)+t;a,b=V.min(0),V.max(0)
    for q in g.prim(name):P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float)+t;P=(P-a)/np.maximum(b-a,1e-6)*(A(*hi)-A(*lo))+A(*lo);q['attributes']['POSITION']=g.add(f32(P-t),'VEC3')
for s,sg in(('L',1),('R',-1)):
    lo,hi=A(.880,.215,5.16),A(.985,.378,5.345);a=np.sort([lo[0]*sg,hi[0]*sg]);fit(f'SIDE_WIN_{s}_HIT',(a[0],lo[1],lo[2]),(a[1],hi[1],hi[2]))
    n_=f'MASK_TEST_{s}_HIT';t=A(*g.nodes[n_].get('translation',(0,0,0)))
    for q in g.prim(n_):q['attributes']['POSITION']=g.add(f32(np.array([[MO[0]*sg+x,MO[1]+y,MO[2]-.041] for x,y in((-.045,-.045),(.045,-.045),(-.045,.045),(.045,.045))])-t),'VEC3');q['attributes']['NORMAL']=g.add(f32(np.tile([0,0,-1],(4,1))),'VEC3');q['indices']=g.add(np.array([0,2,1,1,2,3],np.uint16).reshape(-1,1),'SCALAR',34963)
# ---------------------------------------------------------------- materials and assembly
col=lambda *c:flat(c)
bk,sv=np.array((.844,.281)),np.array((.156,.344))
u1,u2,u3,u4,_=col(74,83,93),col(104,107,111),col(26,27,29),col(140,144,148),0
u6=np.array([.5,.5])
def newmat(n,rgb,metal,rough):
    lin=[float(((c/255+.055)/1.055)**2.4) if c>10 else c/255/12.92 for c in rgb];d['materials'].append({'name':n,'pbrMetallicRoughness':{'baseColorFactor':lin+[1],'metallicFactor':metal,'roughnessFactor':rough}});MI[n]=len(d['materials'])-1;return n
d['materials'].append({'name':'EMB120_CkVisor','alphaMode':'BLEND','pbrMetallicRoughness':{'baseColorFactor':[.012,.016,.015,.78],'metallicFactor':0,'roughnessFactor':.12}});MI['EMB120_CkVisor']=len(d['materials'])-1;d['images'].append({'uri':'../texture/EMB120_BRAID.PNG'});d['textures'].append({'sampler':0,'source':len(d['images'])-1});d['materials'].append({'name':'EMB120_CkBraid','pbrMetallicRoughness':{'baseColorTexture':{'index':len(d['textures'])-1},'metallicFactor':0,'roughnessFactor':.75}});MI['EMB120_CkBraid']=len(d['materials'])-1;OD,SL=newmat('EMB120_CkOliveD',(66,56,37),0,.6),newmat('EMB120_CkSleeve',(62,66,72),0,.5);SD=newmat('EMB120_CkStud',(168,166,160),.55,.40);OL,BR,RD,HO=newmat('EMB120_CkOlive',(84,72,48),0,.55),newmat('EMB120_CkBrass',(176,140,72),.9,.38),newmat('EMB120_CkRed',(168,22,18),0,.42),newmat('EMB120_CkHose',(120,108,84),0,.6)
MAT=dict(fold=(PA,np.array([.1590,.9229])),collar=(PA,u1),strip=(PA,u4),gask=(PA,u3),slot=(PA,u3),lip=(PA,u1),wall=(PA,u1),studs=(SD,u6),rail=(SD,u6),raild=(PA,u3),black=(PL,bk),steel=(ST,sv),chrome=(SD,u6),plate=(PA,u2),block=(PA,u1),lite=(PA,u4),red=(RD,u6),grill=(PA,u3),tan=(OL,u6),brass=(BR,u6),olive=(OL,u6),hose=('EMB120_CkBraid',u6),cable=(PL,bk),olived=(OD,u6),mblack=(PL,bk),mscr=(PL,bk),mred=(RD,u6),msleeve=(SL,u6),hoseR=(HO,u6),cableR=(PL,bk),pax=(PA,u2),paxs=(BR,u6),lab=(RD,u6),labw=(PA,u4),visor=('EMB120_CkVisor',u6),
 sash=(PA,u2),seal=(PA,u3),sscr=(SD,u6),arm=(PA,u4),grip=(PA,u2),sblack=(PL,bk),ssteel=(SD,u6),sbrass=(BR,u6))
HDK=('hdl','hdls','hdlR','hdlRs');MAT.update({k:(PL,bk) if not k.endswith('s') else (SD,u6) for k in HDK});SASHK=('sash','seal','sscr','arm','grip','sblack','ssteel','sbrass');tot=0
warp39.model(g,skip=warp39.SKIP+('OH_','OV_','CK_OVERHEAD','SCREEN_','CK_LINING','SIDE_WIN','MASK_'))   # what is left of the old frame follows the windshield
MASKK=('olive','olived','mblack','mscr','mred','msleeve','hose','cable')
def across(m):
    q=Mesh();q.V=[v-[2*MO[0],0,0] for v in m.V];q.N=m.N;q.J=m.J;q.n=m.n;return q
def add(node,keys,sg):
    by={}
    for k in keys:
        if M[k].n:by.setdefault(MAT[k][0],[]).append(k)
    for mt,ks in by.items():
        J=Mesh();U_=[]
        for k in ks:
            m_=M[k] if sg>0 else mirror(M[k]) if sg<0 else across(M[k]);V,N_,F_=map(np.concatenate,(m_.V,m_.N,m_.J));J.V.append(V);J.N.append(N_);J.J.append(F_+J.n);J.n+=len(V);U_.append(HOSE_UV if k=='hose' else np.tile(MAT[k][1],(len(V),1)))
        p=J.prim(g,np.array([0,0]),MI[mt]);p['attributes']['TEXCOORD_0']=g.add(f32(np.concatenate(U_)),'VEC2');d['meshes'][g.nodes[node]['mesh']]['primitives'].append(p)
for s,sg in(('L',1),('R',-1)):
    d['meshes'][g.nodes[f'SIDE_WIN_{s}_MESH']['mesh']]['primitives']=[];add(f'SIDE_WIN_{s}_MESH',SASHK,sg)
    add('CK_POST',[k for k in M if k not in SASHK+MASKK+HDK+('pax','paxs','lab','labw')],sg);add('CK_POST',HDK[:2] if sg>0 else HDK[2:],sg);add('CK_POST',MASKK,1 if sg>0 else 0);add('CK_POST',('lab','labw') if sg>0 else (),1)
    if sg<0:add('CK_POST',('pax','paxs'),-1)
if not CHECK:g.save('pkg/EMB120ER_INTERIOR')
print({k:m.n for k,m in M.items()});print('new per side',sum(m.n for m in M.values()),'total',sum(d['accessors'][p_['attributes']['POSITION']]['count'] for m in d['meshes'] for p_ in m['primitives']))
