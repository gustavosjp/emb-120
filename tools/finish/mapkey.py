"""White key of the map light: its own node, it rocks and switches the light of its side. Run after side39.py (once per rebuild) and before pack.sh."""
import numpy as np
from gl import Gltf
def comps(P,I):
    _,w=np.unique(P.round(5),axis=0,return_inverse=True);w=w.ravel();par=np.arange(w.max()+1)
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for a,b,c in w[I]:
        a,b,c=f(a),f(b),f(c);par[b]=a;par[f(c)]=a
    return np.array([f(a) for a in w])
F='pkg/EMB120ER_INTERIOR';g=Gltf(F);d=g.d;assert 'LT_MAPKEY_L' not in g.nodes,'run side39.py first'
nm=lambda v:v/np.linalg.norm(v)
def face(X,I):   # normal of the largest flat face that looks down into the cabin
    T=X[I];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);a=np.linalg.norm(n,axis=1);ok=a>1e-12;n,a=n[ok]/a[ok][:,None],a[ok]
    n*=np.where(n[:,1:2]>0,-1,1);w=[(a*((n@m)>.999)).sum() for m in n];m=n[int(np.argmax(w))];k=(n@m)>.999;return nm((n[k]*a[k][:,None]).sum(0))
tpl=next(m for m,x in enumerate(d['materials']) if x['name']=='EMB120_CkHitbox')
for q in [q for q in g.prim('CK_LINING') if d['materials'][q['material']]['name']=='EMB120_CkPlastic']:
    P=g.acc(q['attributes']['POSITION'])[:,:3].astype(float);I=g.acc(q['indices']).reshape(-1,3).astype(int);c=comps(P,I);drop=[]
    U=[(r,P[c==r]) for r in np.unique(c)];near=[(r,X) for r,X in U if np.linalg.norm((X.min(0)+X.max(0))/2*[np.sign(X[:,0].mean()),1,1]-[.394,.94,4.955])<.03 and np.ptp(X,axis=0).max()<.035]
    for sg,s in((1,'L'),(-1,'R')):
        pr=sorted([(np.linalg.norm(np.ptp(X,axis=0)),r,X) for r,X in near if X[:,0].mean()*sg>0],key=lambda t:t[0])
        if not pr:continue
        assert len(pr)==2,[len(t[2]) for t in pr];key,fr=pr;print(s,'key points',len(key[2]),'frame',len(fr[2]))
        nf,nk=face(P,I[c[I[:,0]]==fr[1]]),face(P,I[c[I[:,0]]==key[1]]);ax=np.cross(nk,nf);an=np.arcsin(np.linalg.norm(ax));ax=nm(ax);piv=(key[2].min(0)+key[2].max(0))/2;print('   tilt',np.degrees(an).round(1),'pivot',piv.round(3))
        v=np.where(c==key[1])[0];re=np.full(len(P),-1);re[v]=np.arange(len(v));at={}
        for k,i in q['attributes'].items():
            A=g.acc(i)[v];ty=d['accessors'][i]['type']
            if k=='POSITION':A=(A.astype(float)-piv).astype(np.float32)
            at[k]=g.add(A.copy(),ty,norm=False) if not d['accessors'][i].get('normalized') else g.add(A.astype(np.float32),ty)
        idx=re[I[c[I[:,0]]==key[1]]].reshape(-1,1).astype(np.uint32);p={**q,'attributes':at,'indices':g.add(idx,'SCALAR',34963)}
        def node(n,prims,**e):
            d['meshes'].append({'name':n,'primitives':prims});d['nodes'].append({'name':n,'mesh':len(d['meshes'])-1,'translation':[float(x) for x in piv],'extensions':{'ASOBO_unique_id':{'id':n}},**e});d['scenes'][0]['nodes'].append(len(d['nodes'])-1);g.nodes[n]=d['nodes'][-1];return len(d['nodes'])-1
        ni=node(f'LT_MAPKEY_{s}',[p]);R=np.array([[0,0,0,1],[*(ax*np.sin(an)),np.cos(an)]],np.float32)   # off as built, on = the other half pressed
        d['animations'].append({'name':f'LT_MAPKEY_{s}','samplers':[{'input':g.add(np.array([[0],[100/24]],np.float32),'SCALAR',None),'output':g.add(R,'VEC4',None),'interpolation':'LINEAR'}],'channels':[{'sampler':0,'target':{'node':ni,'path':'rotation'}}]})
        a0=d['accessors'][d['animations'][-1]['samplers'][0]['input']];a0['min']=[0.];a0['max']=[100/24]
        X=fr[2];l=nm(X[np.argmax(np.linalg.norm(X-X.mean(0),axis=1))]-X.mean(0));u=nm(np.linalg.svd((X-X.mean(0))-np.outer((X-X.mean(0))@nf,nf),full_matrices=False)[2][0]);w=np.cross(nf,u);Y=X-piv;h=[(Y@e).min()-.002 for e in(u,w,nf)],[(Y@e).max()+.002 for e in(u,w,nf)]
        B=np.array([u*h[i&1][0]+w*h[i>>1&1][1]+nf*h[i>>2&1][2] for i in range(8)],np.float32);J=np.array([[0,2,1],[1,2,3],[4,5,6],[5,7,6],[0,1,4],[1,5,4],[2,6,3],[3,6,7],[0,4,2],[2,4,6],[1,3,5],[3,7,5]])
        if np.dot(np.cross(u,w),nf)<0:J=J[:,::-1]
        node(f'LT_MAPKEY_{s}_HIT',[{'attributes':{'POSITION':g.add(B,'VEC3'),'NORMAL':g.add((B/np.linalg.norm(B,axis=1,keepdims=True)).astype(np.float32),'VEC3'),'TEXCOORD_0':g.add(np.full((8,2),.5,np.float32),'VEC2')},'indices':g.add(J.reshape(-1,1).astype(np.uint32),'SCALAR',34963),'material':tpl}]);drop.append(key[1])
    if drop:q['indices']=g.add(I[~np.isin(c[I[:,0]],drop)].reshape(-1,1).astype(np.uint32),'SCALAR',34963)
assert 'LT_MAPKEY_L' in g.nodes and 'LT_MAPKEY_R' in g.nodes;g.save(F)
X=open('src/pre39c/EMB120ER_INTERIOR.xml',encoding='utf-8',newline='').read();k='\t\t<Component ID="Dim_LT_MAP_L" Node="LT_MAP_L">';assert X.count(k)==1;nl='\r\n' if '\r\n' in X else '\n';o=''
for s in'LR':
    V=f'(L:EMB120_LT_MAP_{s}, number)';W=f'(&gt;L:EMB120_LT_MAP_{s}, number)';M=f'L:EMB120_LT_MAP_{s}_LAST, number'
    o+=f'''\t\t<Component ID="MapKey_{s}" Node="LT_MAPKEY_{s}">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>LT_MAPKEY_{s}</ANIM_NAME>
\t\t\t\t<ANIM_CODE>{V} 0.01 &gt; 100 *</ANIM_CODE>
\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>
\t\t\t\t<ANIM_LAG>600</ANIM_LAG>
\t\t\t</UseTemplate>
\t\t</Component>
\t\t<Component ID="MapKeyHit_{s}" Node="LT_MAPKEY_{s}_HIT">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<TOOLTIPID>MAP LIGHT ON/OFF</TOOLTIPID>
\t\t\t\t<TOOLTIP_TITLE>MAP LIGHT ON/OFF</TOOLTIP_TITLE>
\t\t\t\t<LEFT_SINGLE_CODE>1 (&gt;L:EMB120_SND_CLK, number) {V} 0.01 &gt; if{{ {V} (&gt;{M}) 0 {W} }} els{{ ({M}) 0.05 &gt; if{{ ({M}) {W} }} els{{ 1 {W} }} }}</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>
'''
open('pkg/EMB120ER_INTERIOR.xml','w',encoding='utf-8',newline='').write(X.replace(k,o.replace('\n',nl)+k));print('ok')
