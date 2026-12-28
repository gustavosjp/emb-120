import sys
from kit39 import *
def prs(f):
    g=Gltf(f);out=[]
    for qi,q in enumerate(g.prim('CK_LINING')):
        P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);c=comps(P,I);out.append((g.d['materials'][q['material']]['name'],P,c))
    return g,out
if __name__=='__main__':
    for f in sys.argv[1:]:
        g,o=prs(f);print('##',f)
        for qi,(m,P,c) in enumerate(o):
            u,n=np.unique(c,return_counts=True);print('  prim',qi,m,len(P),len(u))
            for r,k in zip(u,n):
                X=P[c==r];a,b=X.min(0),X.max(0)
                if a[0]>.25 and a[1]>.8 and k>35 and np.ptp(X,axis=0).max()<.6:print('    ',k,a.round(3),(b-a).round(3))
