# Crew seats in moving pieces: armrests fold, the seat runs back on its rails and the backrest folds forward. src/i0 -> src/i1 + seat.xml. No drawn face changes.
import shutil,collections
from gl import *
for q in('gltf','bin'):shutil.copy(f'src/i0.{q}',f'src/i1.{q}')
g=Gltf('src/i1');d=g.d;ix={n['name']:i for i,n in enumerate(d['nodes'])};hb=next(i for i,m in enumerate(d['materials']) if 'Hitbox' in m['name'])
idx=lambda I,n:I.reshape(-1,1).astype(np.uint16 if n<65536 else np.uint32);f32=lambda a:np.ascontiguousarray(a,np.float32)
TG={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5126:np.float32}
def comps(P,I):
    _,w=np.unique(np.round(P*2e4).astype(int),axis=0,return_inverse=True);w=w.ravel();par=np.arange(w.max()+1)
    def f(a):
        while par[a]!=a:par[a]=par[par[a]];a=par[a]
        return a
    for t in w[I]:
        a,b,c=f(t[0]),f(t[1]),f(t[2]);par[b]=a;par[f(c)]=a
    return np.array([f(k) for k in w[I[:,0]]])
def node(name,parent,t,mesh=None):
    n={'name':name,'translation':[float(v) for v in t]}
    if mesh is not None:n['mesh']=mesh
    d['nodes'].append(n);k=len(d['nodes'])-1
    (d['nodes'][parent].setdefault('children',[]) if parent is not None else d['scenes'][0]['nodes']).append(k);return k
def box(name,parent,a,b,o):
    a,b=np.array(a)-o,np.array(b)-o;P=[];N=[];I=[]
    for ax in range(3):
        for s in(0,1):
            u,v=(ax+1)%3,(ax+2)%3;k=len(P)
            for i,j in((0,0),(1,0),(1,1),(0,1)):
                p=[0,0,0];p[ax]=(a,b)[s][ax];p[u]=(a,b)[i][u];p[v]=(a,b)[j][v];P.append(p);n=[0,0,0];n[ax]=2*s-1;N.append(n)
            I+=[[k,k+1,k+2],[k,k+2,k+3]] if s else [[k,k+2,k+1],[k,k+3,k+2]]
    p={'material':hb,'attributes':{'POSITION':g.add(f32(P),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TEXCOORD_0':g.add(f32(np.zeros((24,2))),'VEC2')},'indices':g.add(idx(np.array(I),24),'SCALAR',34963)}
    d['meshes'].append({'name':name,'primitives':[p]});node(name,parent,[0,0,0],len(d['meshes'])-1)
def anim(name,k,path,vals):
    d['animations'].append({'name':name,'samplers':[{'input':g.add(f32([[i*25/6] for i in range(len(vals))]) if 0 else f32(np.linspace(0,100/24,len(vals))[:,None]),'SCALAR'),'output':g.add(f32(vals),'VEC4' if path=='rotation' else 'VEC3'),'interpolation':'LINEAR'}],'channels':[{'sampler':0,'target':{'node':k,'path':path}}]})
rot=lambda deg:[float(np.sin(np.radians(deg)/2)),0,0,float(np.cos(np.radians(deg)/2))]
X=[]
def comp(nm,code,lag):X.append(f'\t\t<Component ID="{nm}" Node="{nm}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">\n\t\t\t\t<ANIM_NAME>{nm}</ANIM_NAME>\n\t\t\t\t<ANIM_CODE>{code}</ANIM_CODE>\n\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>\n\t\t\t\t<ANIM_LAG>{lag}</ANIM_LAG>\n\t\t\t</UseTemplate>\n\t\t</Component>')
def hit(nm,v,tt):X.append(f'\t\t<Component ID="{nm}_HIT" Node="{nm}_HIT">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<TOOLTIPID>{tt}</TOOLTIPID>\n\t\t\t\t<TOOLTIP_TITLE>{tt}</TOOLTIP_TITLE>\n\t\t\t\t<LEFT_SINGLE_CODE>5 (&gt;L:EMB120_SND_CLK, number) (L:EMB120_{v}, bool) ! (&gt;L:EMB120_{v}, bool)</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>')
for tag,s,who in(('L',1,'CAPTAIN'),('R',-1,'FIRST OFFICER')):
    st=ix['CK_STATION_'+tag];me=d['meshes'][d['nodes'][st]['mesh']];cx=s*.41;parts=collections.defaultdict(list);cnt=collections.Counter()
    for pr in me['primitives']:
        P=g.acc(pr['attributes']['POSITION']).astype(float);I=g.acc(pr['indices']).reshape(-1,3).astype(int);lab=comps(P,I);which=np.empty(len(I),object)
        for c in np.unique(lab):
            m=lab==c;v=P[np.unique(I[m])];lo,hi=v.min(0),v.max(0);ce=(lo+hi)/2;ax=(ce[0]-cx)*s   # ax>0 = outboard
            if hi[2]>5.31 or lo[1]<-.57 and hi[1]<-.56:k='FIX'
            elif .20<abs(ax)<.32 and hi[0]-lo[0]<.075 and hi[1]>.06 and lo[1]>.0:k='OUT' if ax>0 else 'INN'
            elif ce[1]>-.02 and ce[2]<4.88 and abs(ax)<.232 or (hi[1]>.12 and abs(ax)<.232 and ce[2]<4.9):k='BACK'
            else:k='SEAT'
            which[m]=k
        for k in set(which):
            J=I[which==k];u,inv=np.unique(J,return_inverse=True);parts[k].append((pr,u,inv.reshape(-1,3)));cnt[k]+=len(J)
    print(tag,dict(cnt))
    PV={'SEAT':(cx,-.55,4.95),'BACK':(cx,-.075,4.675),'OUT':(cx+s*.262,.07,4.79),'INN':(cx-s*.262,.055,4.735)};ids={}
    for k in('FIX','SEAT','BACK','OUT','INN'):
        o=np.array(PV.get(k,(0,0,0)));pp=[]
        for pr,u,J in parts[k]:
            at={}
            for a,i in pr['attributes'].items():
                A=d['accessors'][i];v=g.acc(i)[u]
                if a=='POSITION':v=f32(v-o)
                at[a]=g.add(np.ascontiguousarray(v),A['type'])
                if A.get('normalized'):d['accessors'][at[a]]['normalized']=True
            pp.append({**{q:w for q,w in pr.items() if q not in('attributes','indices')},'attributes':at,'indices':g.add(idx(J,len(u)),'SCALAR',34963)})
        if k=='FIX':me['primitives']=pp;continue
        d['meshes'].append({'name':f'CK_SEAT_{k}_{tag}_MESH','primitives':pp});rel=o-(0 if k=='SEAT' else np.array(PV['SEAT']))
        ids[k]=node(f'CK_SEAT_{k}_{tag}',None if k=='SEAT' else ids['SEAT'],rel,None);node(f'CK_SEAT_{k}_{tag}_MESH',ids[k],(0,0,0),len(d['meshes'])-1)
    nm=lambda k:f'CK_SEAT_{k}_{tag}'
    t0=np.array(PV['SEAT']);anim(nm('SEAT'),ids['SEAT'],'translation',[t0,t0-[0,0,.10],t0-[0,0,.20]]);anim(nm('BACK'),ids['BACK'],'rotation',[rot(a) for a in(0,24,48,72)]);anim(nm('OUT'),ids['OUT'],'rotation',[rot(a) for a in(0,-32,-64,-98)]);anim(nm('INN'),ids['INN'],'rotation',[rot(a) for a in(0,30,60,90)])
    V=f'SEAT_{tag}';comp(nm('SEAT'),f'(L:EMB120_{V}_AFT, bool) (L:EMB120_{V}_FOLD, bool) or 100 *',60);comp(nm('BACK'),f'(L:EMB120_{V}_FOLD, bool) 100 *',70);comp(nm('OUT'),f'(L:EMB120_{V}_OUT, bool) 100 *',160);comp(nm('INN'),f'(L:EMB120_{V}_INN, bool) 100 *',160)
    xs=lambda a,b:sorted((cx+s*a,cx+s*b))
    def bx(k,a,b,y0,y1,z0,z1):x0,x1=xs(a,b);box(nm(k)+'_HIT',ids[k],(x0,y0,z0),(x1,y1,z1),np.array(PV[k]))
    bx('OUT',.224,.300,.040,.100,4.775,5.130);bx('INN',-.300,-.224,.028,.372,4.705,4.765);bx('BACK',-.10,.10,.20,.62,4.60,4.735);bx('SEAT',-.20,.20,-.245,-.120,5.10,5.215)
    hit(nm('OUT'),V+'_OUT',who+' OUTBOARD ARMREST');hit(nm('INN'),V+'_INN',who+' INBOARD ARMREST');hit(nm('BACK'),V+'_FOLD',who+' SEAT BACK');hit(nm('SEAT'),V+'_AFT',who+' SEAT, FORE AND AFT')
g.save('src/i1');open('seat.xml','w').write('\n'.join(X)+'\n')
