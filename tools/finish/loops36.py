import sys
from gl import *
def loops(g,name):
    prims=g.prim(name);o=0;P=[];I=[];W=[]
    for k,q in enumerate(prims):
        a=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);P.append(a);I.append(g.acc(q['indices']).reshape(-1,3).astype(int)+o);W+=[(k,i) for i in range(len(a))];o+=len(a)
    P=np.concatenate(P);I=np.concatenate(I);_,f,w=np.unique(P.round(4),axis=0,return_index=True,return_inverse=True);w=w.ravel();p=P[f];J=w[I];J=J[(J[:,0]!=J[:,1])&(J[:,1]!=J[:,2])&(J[:,0]!=J[:,2])]
    D={}
    for t in J:
        for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):D[(a,b)]=D.get((a,b),0)+1
    nx={}
    for (a,b),c in D.items():
        if (b,a) not in D:nx.setdefault(a,[]).append(b)
    L=[]
    while nx:
        a=next(iter(nx));path=[a];pos={a:0}
        while True:
            c=path[-1]
            if c not in nx:break
            b=nx[c].pop()
            if not nx[c]:del nx[c]
            if b in pos:
                i=pos[b];L.append(path[i:]);
                for v in path[i+1:]:pos.pop(v,None)
                path=path[:i+1]
                if len(path)==1 and b not in nx:break
            else:pos[b]=len(path);path.append(b)
    return prims,P,f,w,p,L
if __name__=='__main__':
    g=Gltf(sys.argv[1])
    prims,P,f,w,p,L=loops(g,'TRIPO_FUSELAGE');print(len(L),'loops')
    for l in L:
        q=p[l]
        if q[:,2].max()>4.0 and np.ptp(q,axis=0).max()>.03:
            n=np.zeros(3)
            for i in range(len(q)):n+=np.cross(q[i]-q[0],q[(i+1)%len(q)]-q[0])/2
            print(len(l),'min',q.min(0).round(2),'max',q.max(0).round(2),'area cm2',round(np.linalg.norm(n)*1e4,1))
