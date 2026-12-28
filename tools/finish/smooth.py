# 0.8.33: the skin round the cockpit windows is patched into the hull; shading normals are averaged across the joint (positions untouched)
import numpy as np
def smooth(P,N,box=((4.40,6.35),(.12,1.3)),R=.045,cos=.90,rounds=2):
    P=np.asarray(P,float);N=np.asarray(N,float);N=N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);M=N.copy()
    w=lambda v,a,b,s=.08:np.clip((v-a)/s,0,1)*np.clip((b-v)/s,0,1)
    near=np.where((P[:,2]>box[0][0]-R)&(P[:,2]<box[0][1]+R)&(P[:,1]>box[1][0]-R))[0];ed=w(P[:,2],*box[0])*w(P[:,1],*box[1]);Q=P[near]
    c=np.floor(Q/R).astype(int);from collections import defaultdict
    cell=defaultdict(list)
    for i,k in enumerate(map(tuple,c)):cell[k].append(i)
    nb=[(a,b,e) for a in(-1,0,1) for b in(-1,0,1) for e in(-1,0,1)]
    for _ in range(rounds):
        src=M[near];out=src.copy()
        for k,ix in cell.items():
            cand=np.array([j for o in nb for j in cell.get((k[0]+o[0],k[1]+o[1],k[2]+o[2]),())]);ix=np.array(ix);d=np.linalg.norm(Q[ix][:,None]-Q[cand][None],axis=2);al=src[ix]@src[cand].T;W=np.clip(1-d/R,0,1)*(al>cos);v=W@src[cand];out[ix]=v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-9)
        M[near]=out
    M=N*(1-ed[:,None])+M*ed[:,None];M/=np.maximum(np.linalg.norm(M,axis=1,keepdims=True),1e-9);return M
