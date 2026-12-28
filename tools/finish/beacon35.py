"""0.8.35 rotating beacons: the lamp never goes dark, it keeps a small red halo and swells once every 0.84 s;
the light stays out of the cabin. Run after winmove.py and ohcol.py, before pack.sh. Can be run again."""
from gl import *
import re,copy
A='build/PackageSources/emb120-brasilia/';AC=A+'SimObjects/Airplanes/EMB120ER/';f32=lambda a:np.asarray(a,np.float32)
# Two opposite beams per lamp, one turn in 1.66 s, counter-clockwise from above: measured with bcnaz.py (ground reflection against azimuth, agreement .953; one beam .49, four beams .28).
# The two beams are not equal: pulses alternate strong and weak (15 to 25 s of the video; ground: weak = .45 to .6 of the strong one; roof lamp seen directly: about 1/4). Both lamps turn in 1.66 s, the roof one .53 s ahead.
TILT={'T':-20.,'B':16.}   # degrees down: with the 28 degree cone the roof beam stays 6 degrees above the skin and the belly beam 2 degrees below the nacelles
def add(path):
    g=Gltf(path);d=g.d;root=d['scenes'][0]['nodes']
    def mat(nm,al,e):
        m=next((m for m in d['materials'] if m['name']==nm),None)
        if m is None:m=copy.deepcopy(next(m for m in d['materials'] if m['name']=='EMB120_BeaconFlash'));m['name']=nm;d['materials'].append(m)
        m['pbrMetallicRoughness']['baseColorFactor']=[1,1,1,al];m['emissiveFactor']=[e]*3;return d['materials'].index(m)
    def faces(L,R,M):   # square faces, each (centre, normal, up)
        V=[];N=[];T=[];U=[];J=[]
        for c,n,u in L:
            e=np.cross(u,n);k=len(V)
            for x,y,uv in((-1,-1,(0,1)),(1,-1,(1,1)),(1,1,(1,0)),(-1,1,(0,0))):V.append(c+x*R*e+y*R*u);N.append(n);T.append([*e,1]);U.append(uv)
            J+=[k,k+1,k+2,k,k+2,k+3]
        J=np.array(J).reshape(-1,3);V,N=np.array(V),np.array(N);c=np.cross(V[J[:,1]]-V[J[:,0]],V[J[:,2]]-V[J[:,0]]);assert ((c*N[J[:,0]]).sum(1)>0).all()
        return {'attributes':{'POSITION':g.add(f32(V),'VEC3'),'NORMAL':g.add(f32(N),'VEC3'),'TANGENT':g.add(f32(T),'VEC4'),'TEXCOORD_0':g.add(f32(U),'VEC2')},'indices':g.add(J.reshape(-1,1).astype(np.uint16),'SCALAR',34963),'material':M}
    MH=mat('EMB120_BeaconHalo',.38,.5);MF=mat('EMB120_BeaconSwell',.30,.7);MC=mat('EMB120_BeaconFlash',.55,1);MW=mat('EMB120_BeaconWeak',.14,.6);up=np.array([0,1.,0]);D=lambda t:np.array([np.sin(t),0,np.cos(t)])
    for s,R,F in(('T',.60,.95),('B',.65,1.15)):
        rot=g.nodes['BEACON_ROT_'+s];h=np.radians(TILT[s])/2
        n=up if s=='T' else -up;side=np.array([0,0,1.])
        halo=faces([(D(i*np.pi/6)*.07,D(i*np.pi/6),up) for i in range(12)]+[(n*(.07+.004*i),n,side) for i in range(4)],R,MH)   # from any side about five faces add up to the same glow
        # the flash is a fan of faces: seen from the side it stays round and swells, a single face shrank to a sliver
        fan=[faces([(D(np.radians(a))*.075,D(np.radians(a)),up) for a in(-24,-16,-8,0,8,16,24)],F,MF),faces([(D(0)*.09,D(0),up)],F,MC),faces([(D(np.radians(a))*.075,D(np.radians(a)),up) for a in(156,164,172,180,188,196,204)],F*(.7 if s=='T' else .9),MW)]
        g.d['meshes'][g.nodes['BEACON_FLASH_'+s]['mesh']]['primitives']=fan
        if 'BEACON_BEAM_'+s in g.nodes:g.nodes['BEACON_BEAM_'+s]['rotation']=[float(np.sin(h)),0,0,float(np.cos(h))]
        q2=[0,float(np.cos(h)),-float(np.sin(h)),0];n2='BEACON_BEAM_'+s+'2'   # the second beam: same tilt, half a turn away
        if n2 in g.nodes:g.nodes[n2]['rotation']=q2
        else:d['nodes'].append({'name':n2,'rotation':q2});rot['children'].append(len(d['nodes'])-1)
        if 'BEACON_HALO_'+s in g.nodes:d['meshes'][g.nodes['BEACON_HALO_'+s]['mesh']]['primitives']=[halo];continue
        d['nodes'].append({'name':'BEACON_BEAM_'+s,'rotation':[float(np.sin(h)),0,0,float(np.cos(h))]});rot['children'].append(len(d['nodes'])-1)
        d['meshes'].append({'name':'BEACON_HALO_'+s,'primitives':[halo]});d['nodes'].append({'name':'BEACON_HALO_'+s,'mesh':len(d['meshes'])-1,'translation':list(rot['translation'])});root.append(len(d['nodes'])-1)
    g.save(path);print(path,'ok')
add('pkg/EMB120ER')
for i in(1,2,3):add(f'build/lodout/EMB120ER_LOD{i}')
import os
for n in('','_LOD1','_LOD2','_LOD3'):   # the clean copies win36.py starts from
    if os.path.exists(f'src/pre36/EMB120ER{n}.gltf'):add(f'src/pre36/EMB120ER{n}')
for f in('pkg/EMB120ER.xml',AC+'model/EMB120ER.xml'):
    s=open(f,encoding='utf-8',newline='').read()
    if 'BEACON_HALO_T' not in s:
        a=s.index('<Component ID="BEACON_FLASH_T"');a=s.rindex('\n',0,a)+1;e=s.index('</Component>',s.index('<Component ID="BEACON_FLASH_B"'));e=s.index('\n',e)+1;s=s[:e]+s[a:e].replace('BEACON_FLASH','BEACON_HALO')+s[e:]
    for c,ph in(('T',' .32 +'),('B','')):
        s,k=re.subn(rf'(<ANIM_NAME>BEACON_ROT_{c}</ANIM_NAME>\s*<ANIM_CODE>)[^<]*',rf'\g<1>(E:SIMULATION TIME, second) 1.66 /{ph} sp0 l0 l0 flr - 100 *',s);assert k==1
    open(f,'w',encoding='utf-8',newline='').write(s)
def fx(nm,**k):
    f=A+f'effects/{nm}.fx';s=open(f,newline='').read()
    for a,b in {**k,'ChannelInterior':0,'ChannelExterior':1,'ForceFlare':0}.items():
        s,c=re.subn(rf'(?m)^{a}=[^\r\n]*',f'{a}={b}',s)
        if not c:assert a.startswith(('Channel','Force'));s=s.rstrip()+f'\r\n{a}={b}\r\n'
    open(f,'w',newline='').write(s)
fx('EMB120_LIGHT_BCN_BEAM',Range=120,Intensity=8000,SpotInner=6,SpotOuter=28)
fx('EMB120_LIGHT_BCN_GROUND',Range=12,Intensity=60)
fx('EMB120_LIGHT_BCN_GLOW',Range=.36,Intensity=4)
for nm in('BEAM','GLOW','GROUND'):fx('EMB120_LIGHT_BCN_'+nm,**{'X Scale':'0.04, 0.04','Y Scale':'0.04, 0.04'})   # the sprite drew the white block; the halo faces draw the lamp now
s=open(A+'effects/EMB120_LIGHT_BCN_BEAM.fx',newline='').read();open(A+'effects/EMB120_LIGHT_BCN_BEAMW.fx','w',newline='').write(re.sub(r'(?m)^Intensity=[^\r\n]*','Intensity=3600',s))   # the weak beam, .45 of the strong one
s=open(A+'effects/EMB120_LIGHT_BCN_GLOW.fx',newline='').read();s=re.sub(r'(?m)^Range=[^\r\n]*','Range=0.60',s);s=re.sub(r'(?m)^Intensity=[^\r\n]*','Intensity=8',s);open(A+'effects/EMB120_LIGHT_BCN_GLOWB.fx','w',newline='').write(s)
f=AC+'systems.cfg';s=open(f,encoding='utf-8',newline='').read()
for a,b in(('BCN_BEAM#Node:BEACON_ROT_B','BCN_BEAM#Node:BEACON_BEAM_B'),('BCN_BEAM#Node:BEACON_ROT_T','BCN_BEAM#Node:BEACON_BEAM_T'),('-33.75, 0, 4.76#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_GLOW#','-33.75, 0, 4.92#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_GLOW#'),('-29.81, 0, -3.99#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_GLOW#','-29.81, 0, -4.17#LocalRotation:0,0,0#EffectFile:EMB120_LIGHT_BCN_GLOWB#')):
    if b not in s:assert s.count(a)==1,a;s=s.replace(a,b)
if 'BEACON_BEAM_T2' not in s:
    L=re.findall(r'(?m)^lightdef\.(\d+) = ([^\r\n]*BCN_BEAM[^\r\n]*)',s);assert len(L)==2;m=max(int(x) for x in re.findall(r'(?m)^lightdef\.(\d+)',s));e=re.search(rf'(?m)^lightdef\.{m} =[^\r\n]*(\r?\n)',s)
    s=s[:e.end()]+''.join(f"lightdef.{m+1+i} = {re.sub(r'(BEACON_BEAM_[TB])',r'\g<1>2',t)}{e.group(1)}" for i,(_,t) in enumerate(L))+s[e.end():]
s=re.sub(r'BCN_BEAMW?(#Node:BEACON_BEAM_[TB]2)',r'BCN_BEAMW\1',s)
open(f,'w',encoding='utf-8',newline='').write(s)
