# continues side39c.py: the ceiling pieces go where three real photos put them (cabine-19 + ref-5 triangulated on the overhead switches, cabine-15 for the aft ones; ceilpos.py, ceil15.py, ceiltri.py)
def at(x,z):   # point of the captain's ceiling with this x and z
    t=np.linspace(.35,1.35,400);Q=np.c_[np.cos(t),YC+np.sin(t),np.full(400,z)];X=onsurf(TN,Q);return X[np.argmin(abs(X[:,0]-x))]
def rs(s,z):   # point at arc length s above the rail
    a=np.interp(z,RP[::-1,0] if RP[0,0]>RP[-1,0] else RP[:,0],RP[::-1,1] if RP[0,0]>RP[-1,0] else RP[:,1])/R0+np.asarray(s)/.93;return onsurf(TN,np.c_[np.cos(np.atleast_1d(a)),YC+np.sin(np.atleast_1d(a)),np.broadcast_to(z,np.shape(np.atleast_1d(a)))])
R0=1.1
def fr(X):
    c=onsurf(TN,X)[0];u=nrm(onsurf(TN,c+A(0,0,.02))[0]-onsurf(TN,c-A(0,0,.02))[0]);t=np.arctan2(c[1]-YC,c[0])+np.array([.02,-.02]);w=onsurf(TN,np.c_[np.cos(t),YC+np.sin(t),[c[2]]*2]);w=nrm(w[0]-w[1]);n_=nrm(np.cross(u,w));n_*=np.sign(n_@(A(0,.4,c[2])-c));return c,np.array([u,np.cross(n_,u)*np.sign(np.cross(n_,u)@w),n_])
out[1]=O0[1][1].astype(float).copy()
def arr(k):return PN if k==2 else out[k]
def pick(cen,rad,ks,size):   # whole pieces by place, both sides
    o=[]
    for k in ks:
        c=O0[k][2];Q=arr(k)
        for r in np.unique(c):
            j=c==r;sg=1 if Q[j][:,0].mean()>0 else -1;X=side(Q[j],sg);b=(X.min(0)+X.max(0))/2
            if np.linalg.norm(b-cen)<rad and np.ptp(X,axis=0).max()<size:o.append((k,r,sg,int(j.sum())))
    return o
def go(nm,cen,rad,ks,size,to,mode='solid',turn=0.,sc=1.,axis=None,flat=None,hh=0):
    L_=pick(A(*cen),rad,ks,size);n1,n2=sorted(m for *_,sg,m in L_ if sg>0),sorted(m for *_,sg,m in L_ if sg<0);print('  ',nm,'pieces',n1,n2);assert len(n1)==len(n2)>0,nm
    c0,F0=fr(A(*cen));c1,F1=fr(to);
    if flat:   # the plate itself, not the old ceiling, says which way the piece faces
        k,r,sg,_=[q for q in L_ if q[3]==flat and q[2]>0][0];X=side(arr(k)[O0[k][2]==r],sg);n0=np.linalg.svd(X-X.mean(0),full_matrices=False)[2][2];n0=n0*np.sign(n0@F0[2]);u0=nrm(F0[0]-n0*(F0[0]@n0));w0=np.cross(n0,u0);F0=np.array([u0,w0*np.sign(w0@F0[1]),n0]);c0=(X.min(0)+X.max(0))/2;c1=c1+F1[2]*hh;print('      thickness',np.ptp((X-c0)@n0).round(4),'sizes',np.ptp((X-c0)@F0[:2].T,axis=0).round(3))
    if axis:   # long side of the named piece along the arc of the ceiling
        k,r,sg,_=[q for q in L_ if q[3]==axis and q[2]>0][0];X=side(arr(k)[O0[k][2]==r],sg);q=(X-X.mean(0))@F0[:2].T;v=np.linalg.svd(q,full_matrices=False)[2][0];turn=-(np.arctan2(v[1],v[0])-np.pi/2);turn=(turn+np.pi/2)%np.pi-np.pi/2
    ct,st=np.cos(turn),np.sin(turn);F1=np.array([[ct,-st,0],[st,ct,0],[0,0,1]]).T@F1;R=F1.T@F0*sc
    for k,r,sg,_ in L_:
        j=O0[k][2]==r;Q=arr(k);X=side(Q[j],sg);Y=(X-c0)@R.T+c1
        if mode!='solid':
            h=surf(TN0,za(X));h=np.where(np.isfinite(h),h-radial(X),0);Z=onsurf(TN,Y,h)
            if mode=='pod':w=1-sm((np.linalg.norm(X-A(*cen),axis=1)-.088)/.055);Z=Y*w[:,None]+Z*(1-w[:,None])
            Y=Z
        Q[j]=side(Y,sg)
    return c1-c0
TN0=TN;MV={};TURN=0.
def dome():
    cen=A(.443,1.024,4.498);L_=pick(cen,.095,(2,3,4),.40);big_=[q for q in L_ if q[0]==2 and q[3]>800];print('   dome pieces',sorted(m for *_,sg,m in L_ if sg>0),sorted(m for *_,sg,m in L_ if sg<0))
    c0,F0=fr(cen);c1,F1=fr(at(.492,4.415));R=F1.T@F0*.84
    for k,r,sg,m in L_:
        j=O0[k][2]==r;Q=arr(k);X=side(Q[j],sg);Y=(X-c0)@R.T+c1
        if (k,r,sg,m) in big_:h=surf(TN0,za(X));h=np.where(np.isfinite(h),h-radial(X),0);Z=onsurf(TN,Y,h);h=h*.84;Z=onsurf(TN,Y,h);w=(1-sm((np.linalg.norm(X-cen,axis=1)-.088)/.055))[:,None];Y=Y*w+Z*(1-w)
        Q[j]=side(Y,sg)
    return c1-c0
MV['dome']=dome()
MV['reading light']=go('reading light',(.392,1.030,4.346),.055,(0,1,3,4),.12,at(.545,4.335))
MV['air outlet']=go('air outlet',(.415,.980,4.831),.045,(3,4),.08,at(.476,4.778),sc=.90)
MV['front speaker']=go('front speaker',(.397,.940,5.013),.02,(0,),.12,at(.476,4.913),'lay')
MV['aft speaker']=go('aft speaker',(.592,.914,4.898),.02,(0,),.12,rs(.112,4.722)[0],'lay',sc=1.24)
MV['white key']=go('white key',(.362,.937,5.058),.032,(3,),.05,at(.394,4.955),sc=.60,flat=96,hh=.0015)
MV['spot']=go('black spot',(.347,.900,5.125),.045,(3,4),.08,at(.399,5.006),turn=TURN,sc=.76,flat=150,hh=.004)
def lamp():   # the tube lies along the ceiling, pointing forward and down (its axis solved from both photos)
    L_=pick(at(.399,5.006),.07,(3,4),.09);a1=nrm(A(.20,-.56,.81))
    for sg in(1,-1):
        S_=sorted([q for q in L_ if q[2]==sg],key=lambda q:q[3]);S_=[q for q in S_ if q[3]>130];X={q:side(arr(q[0])[O0[q[0]][2]==q[1]],sg) for q in S_};base=min(X,key=lambda q:np.linalg.svd(X[q]-X[q].mean(0),compute_uv=False)[2]);cb=X[base].mean(0);c_,F_=fr(cb);n_=F_[2];tube_=max((q for q in S_ if q is not base and q[0]==3),key=lambda q:q[3]);Xt=X[tube_];ax=np.linalg.svd(Xt-Xt.mean(0),full_matrices=False)[2][0];ax=ax*np.sign(ax@n_);v=np.cross(ax,a1);co=ax@a1;K=np.array([[0,-v[2],v[1]],[v[2],0,-v[0]],[-v[1],v[0],0]]);R=np.eye(3)+K+K@K/(1+co);ct=Xt.mean(0);new=c_+n_*.0175+a1*.011
        for q in S_:
            if q is base:continue
            arr(q[0])[O0[q[0]][2]==q[1]]=side((X[q]-ct)@R.T+new,sg)
        print('   lamp',sg,[q[3] for q in S_],'base',base[3],'axis was',ax.round(2))
lamp()
MV['red tab']=go('red tab',(.655,.900,4.862),.050,(3,4),.08,rs(.106,4.590)[0],axis=46)
gone[3]|={r for r in np.unique(O0[3][2]) if abs((O0[3][2]==r).sum()-539)<30 and O0[3][1][O0[3][2]==r][:,1].min()>.7}
# rope hatch: a fine dark seam, 13 x 20 cm, its outer edge on the rail
z0,z1,s0_,s1_=4.436,4.572,.014,.207;rc=.018;C_=[]
for (zc,sc),t0 in(((z1-rc,s1_-rc),0),((z0+rc,s1_-rc),90),((z0+rc,s0_+rc),180),((z1-rc,s0_+rc),270)):
    for t in np.radians(np.linspace(t0,t0+90,7)):C_.append((zc+rc*np.cos(t),sc+rc*np.sin(t)))
C_=np.array(C_);per=np.vstack([C_,C_[:1]]);l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(per,axis=0),axis=1))];tt_=np.linspace(0,l[-1],110,endpoint=False);per=np.c_[np.interp(tt_,l,per[:,0]),np.interp(tt_,l,per[:,1])]
tn=np.roll(per,-1,0)-np.roll(per,1,0);tn/=np.linalg.norm(tn,axis=1,keepdims=True);nn_=np.c_[tn[:,1],-tn[:,0]]
def lay(q,h):
    a=np.interp(q[:,0],np.sort(RP[:,0]),RP[np.argsort(RP[:,0]),1])/R0+q[:,1]/.93;return onsurf(TN,np.c_[np.cos(a),YC+np.sin(a),q[:,0]],h)
G=np.stack([lay(per+nn_*o,.0008) for o in(-.0013,.0013)],1);M['gask'].sheet(G,True,sheetC-G)
txt=lay(np.array([[4.547,.262]]),0)[0];txu=nrm(lay(np.array([[4.58,.278]]),0)[0]-lay(np.array([[4.46,.278]]),0)[0])
json.dump({k:np.round(v,4).tolist() for k,v in MV.items()},open('out/ceilmove.json','w'));print('moves',{k:np.round(v,3).tolist() for k,v in MV.items()})

