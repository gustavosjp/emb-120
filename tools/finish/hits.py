from gl import *;import re,collections
X='../base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/model/EMB120ER_INTERIOR.xml'
x=open(X,encoding='utf-8').read()
click=[(m[1],m[2]) for m in re.findall(r'<Component ID="([^"]+)" Node="([^"]+)">((?:(?!</Component>).)*)</Component>',x,re.S) for m in [(0,m[0],m[1],m[2])] if 'Interaction' in m[3]]
g=Gltf('pkg/EMB120ER_INTERIOR');d=g.d
par={c:i for i,n in enumerate(d['nodes']) for c in n.get('children',[])};ix={n['name']:i for i,n in enumerate(d['nodes'])}
def R(q):
    a,b,c,w=q;return np.array([[1-2*(b*b+c*c),2*(a*b-c*w),2*(a*c+b*w)],[2*(a*b+c*w),1-2*(a*a+c*c),2*(b*c-a*w)],[2*(a*c-b*w),2*(b*c+a*w),1-2*(a*a+b*b)]])
def world(i,p):
    while i is not None:
        n=d['nodes'][i];p=p*np.array(n.get('scale',[1,1,1]));p=p@R(n['rotation']).T if 'rotation' in n else p;p=p+np.array(n.get('translation',[0,0,0]));i=par.get(i)
    return p
def tri(i):
    T=[]
    for p in d['meshes'][d['nodes'][i]['mesh']]['primitives']:
        v=world(i,g.acc(p['attributes']['POSITION']).astype(float));I=g.acc(p['indices']).reshape(-1,3).astype(int);T.append(v[I])
    return np.concatenate(T)
H={}
for cid,nd in click:
    if nd in ix and 'mesh' in d['nodes'][ix[nd]]:H[nd]=tri(ix[nd])
    elif nd in ix:print('no mesh',cid,nd)
    else:print('missing',nd)
