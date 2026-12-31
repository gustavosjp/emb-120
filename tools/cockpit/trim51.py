"""Retainer strip over the joint between the lining and the frame of the windshields: finds the joint as seen from between the seats and lays the strip along it.
Writes tools/finish/data/trim51.npz, which gray51.py puts into the cockpit. Needs Blender's python (bpy). python tools/cockpit/trim51.py <interior model, without extension>"""
import bpy, os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE + '/../finish')
from gl import Gltf
from mathutils.bvhtree import BVHTree
from mathutils import Vector as V
g=Gltf(sys.argv[1]);d=g.d;MT=[m['name'] for m in d['materials']]
def tris(nm,ok=lambda k:True):
    vs=[];ts=[];n=0
    for k,p in enumerate(d['meshes'][g.nodes[nm]['mesh']]['primitives']):
        if MT[p['material']]!='EMB120_CkParts' or not ok(k):continue
        P=g.acc(p['attributes']['POSITION']).astype(float);I=g.acc(p['indices']).reshape(-1,3).astype(int);vs+=P.tolist();ts+=(I+n).tolist();n+=len(P)
    return BVHTree.FromPolygons(vs,ts)
L=tris('CK_LINING');Q=tris('CK_POST')
# rail line: component 8 of the left post
p=d['meshes'][g.nodes['CK_POST']['mesh']]['primitives'][1];P=g.acc(p['attributes']['POSITION']).astype(float)
I=g.acc(p['indices']).reshape(-1,3).astype(int);_,w=np.unique(P.round(4),axis=0,return_inverse=True);w=w.ravel();T=w[I];q=np.arange(w.max()+1)
while 1:
    r=q.copy();m=q[T].min(1);[np.minimum.at(r,q[T[:,z]],m) for z in range(3)];r=r[r];r=r[r]
    if (r==q).all():break
    q=r
R=P[q[w]==8];o=np.argsort(R[:,0]);R=R[o]
# stations: mean of clusters by x
xs=np.linspace(.03,.80,90);C=np.array([R[np.abs(R[:,0]-x)<.022].mean(0) for x in xs]);k=np.hanning(9);k/=k.sum();C=np.stack([np.convolve(np.pad(C[:,i],4,'edge'),k,'valid') for i in range(3)],1)
E=np.array([.0,.45,4.55]) # the eyes, between the seats

N_ = 90; S = [.010, .0115, .034, .0355]; H = [-.001, .0022, .0022, -.001]; out = {}
sm = lambda x, r: np.convolve(np.pad(x, r, 'edge'), np.hanning(2 * r + 3)[1:-1] / np.hanning(2 * r + 3)[1:-1].sum(), 'valid')
for side, sg in (('l', 1), ('r', -1)):
    M = np.array([sg, 1, 1.]); D = np.zeros((N_, 4)); B = np.zeros((N_, 4, 3))
    for i in range(N_):
        t = C[min(i + 2, 89)] - C[max(i - 2, 0)]; t /= np.linalg.norm(t); v = C[i] - E; v /= np.linalg.norm(v); n = np.cross(t, v); n /= np.linalg.norm(n); n = -n if n[2] > 0 else n
        for j, s in enumerate(S):
            dr = C[i] + n * s - E; dr /= np.linalg.norm(dr); m = V(dr * M); a, b = L.ray_cast(V(E), m), Q.ray_cast(V(E), m); D[i, j] = min(a[3] or 9, b[3] or 9); B[i, j] = dr
    D = np.stack([sm(D[:, j], 4) - H[j] for j in range(4)], 1); out[side] = (E + B * D[..., None]) * M; print(side, 'steps along the strip, mm', (np.linalg.norm(np.diff(out[side], axis=0), axis=2) * 1e3).max(0).round(1), 'width', (np.linalg.norm(out[side][:, 3] - out[side][:, 0], axis=1) * 1e3).round(1)[[0, 30, 60, 89]])
np.savez_compressed(HERE + '/../finish/data/trim51.npz', **{k: v.astype(np.float32) for k, v in out.items()})
