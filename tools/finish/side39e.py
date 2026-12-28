# opening in the lining for the overhead panel, cut straight along the panel's black frame, with a thin return wall
def opening_():
    XE,ZE,ZA=.3826,5.106,4.78;at_=qb['attributes'];K_=list(at_);D_=[g.acc(at_[k]).astype(float) for k in K_];ix=K_.index('POSITION');W_=np.cumsum([0]+[x.shape[1] for x in D_]);V_=np.concatenate(D_,1);I_=g.acc(qb['indices']).reshape(-1,3).astype(int);co=W_[ix]
    nold=len(V_)
    def cut(V,I,ax,val):   # split the triangles near the opening along the plane; new points take in-between values
        T=V[I][:,:,co:co+3];lo,hi=T.min(1),T.max(1);near_=(lo[:,1]>.80)&(hi[:,0]>-XE-1e-6)&(lo[:,0]<XE+1e-6)&(hi[:,2]>ZA-1e-6)&(lo[:,2]<ZE+1e-6)&(lo[:,ax]<val-1e-6)&(hi[:,ax]>val+1e-6)
        keep=[I[~near_]];new=[];n=len(V);add_=[]
        for t in I[near_]:
            s=V[t,co+ax]-val;s[abs(s)<1e-7]=0;poly={1:[],-1:[]}
            for a in range(3):
                b=(a+1)%3
                for sg in(1,-1):
                    if s[a]*sg>=0:poly[sg].append(t[a])
                if s[a]*s[b]<0:
                    w=s[a]/(s[a]-s[b]);new.append(V[t[a]]*(1-w)+V[t[b]]*w);j=n+len(new)-1;poly[1].append(j);poly[-1].append(j)
            for p in poly.values():
                for a in range(1,len(p)-1):add_.append((p[0],p[a],p[a+1]))
        return (np.vstack([V]+([np.array(new)] if new else [])),np.vstack(keep+([np.array(add_)] if add_ else [])))
    for ax,val in((0,XE),(0,-XE),(2,ZE),(2,ZA)):V_,I_=cut(V_,I_,ax,val)
    C_=V_[I_][:,:,co:co+3].mean(1);inn=(abs(C_[:,0])<XE)&(C_[:,2]>ZA)&(C_[:,2]<ZE)&(C_[:,1]>.80);I_=I_[~inn];used=np.unique(I_);re_=np.full(len(V_),-1);re_[used]=np.arange(len(used));V_=V_[used];I_=re_[I_]
    print('opening for the overhead panel: triangles removed',int(inn.sum()),'points',nold,'->',len(V_))
    for k,a,b in zip(K_,W_[:-1],W_[1:]):
        X=V_[:,a:b]
        if k in('NORMAL','TANGENT'):X=X.copy();X[:,:3]/=np.maximum(np.linalg.norm(X[:,:3],axis=1,keepdims=True),1e-9)
        if k=='TANGENT':X[:,3]=np.where(X[:,3]<0,-1,1)
        at_[k]=g.add(f32(X),{2:'VEC2',3:'VEC3',4:'VEC4'}[b-a])
    qb['indices']=g.add(I_.reshape(-1,1).astype(np.uint32),'SCALAR',34963)
    P_=V_[:,co:co+3];M['fold']=Mesh()
    def edge(k,ax):
        Q=P_[k];Q=Q[np.argsort(Q[:,ax])];return Q[np.r_[True,np.diff(Q[:,ax])>1e-4]]
    E1=edge((abs(P_[:,0]-XE)<2e-6)&(P_[:,2]>ZA-1e-5)&(P_[:,2]<ZE+1e-5)&(P_[:,1]>.8),2);E2=edge((abs(P_[:,2]-ZE)<2e-6)&(P_[:,0]>-1e-3)&(P_[:,0]<XE+1e-5)&(P_[:,1]>.8),0)
    for Q,n_ in((E1,A(-1,0,0)),(E2,A(0,0,-1))):
        print('   edge',len(Q),'height over the panel face',(Q[:,1]-plane(Q[:,2])).min().round(4),(Q[:,1]-plane(Q[:,2])).max().round(4));U=Q.copy();U[:,1]=np.maximum(plane(Q[:,2])+.012,Q[:,1]+.001);G=np.stack([Q,U],1);M['fold'].sheet(G,False,np.broadcast_to(n_,G.shape))
opening_()
