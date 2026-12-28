"""0.8.34: rotating beacons as strong as on a real aircraft: a flash that turns with the lamp and swells when it faces the viewer, and light that reaches the belly, the gear and the apron. Run after beacon.py, before pack.sh."""
from gl import *
import re
from PIL import Image
A='build/PackageSources/emb120-brasilia/';AC=A+'SimObjects/Airplanes/EMB120ER/'
n=256;y,x=np.mgrid[0:n,0:n];u=(x-127.5)/127.5;v=(y-127.5)/127.5;r=np.hypot(u,v)
a=.95*np.exp(-(r/.10)**2)+.55*np.exp(-r/.17)+.28*np.exp(-(np.abs(v)/.03)-np.abs(u)/.33);a=np.clip(a,0,1)*np.clip((1-r)/.35,0,1)   # hot core, halo, faint streak; zero before the edge
core=np.exp(-(r/.12)**2)[...,None];rgb=np.array([255,14,5])*(1-core)+np.array([255,150,95])*core
Image.fromarray(np.dstack([rgb,a*255]).round().astype(np.uint8),'RGBA').save('texture/EMB120_BCNFLASH.PNG')
Image.fromarray((rgb*a[...,None]).round().astype(np.uint8)).save('texture/EMB120_BCNFLASH_EMIS.PNG')
for nm,s in(('BCNFLASH','DECAL0'),('BCNFLASH_EMIS','EMISSIVE')):
    open(f'texture/EMB120_{nm}.PNG.xml','w').write(f'<BitmapConfiguration>\n\t<BitmapSlot>MTL_BITMAP_{s}</BitmapSlot>\n\t<UserFlags Type="_DEFAULT">QUALITYHIGH</UserFlags>\n</BitmapConfiguration>\n')
    for e in('','.xml'):open(AC+f'texture/EMB120_{nm}.PNG{e}','wb').write(open(f'texture/EMB120_{nm}.PNG{e}','rb').read())
def add(path):
    g=Gltf(path);d=g.d
    if 'BEACON_FLASH_T' in g.nodes:print('already',path);return
    def tex(nm):
        d['images'].append({'uri':f'../texture/{nm}.PNG','name':nm});d['textures'].append({'sampler':0,'source':len(d['images'])-1});return len(d['textures'])-1
    d.setdefault('samplers',[{}]);m={'name':'EMB120_BeaconFlash','pbrMetallicRoughness':{'baseColorTexture':{'index':tex('EMB120_BCNFLASH')},'metallicFactor':0,'roughnessFactor':1},'emissiveTexture':{'index':tex('EMB120_BCNFLASH_EMIS')},'emissiveFactor':[1,1,1],'alphaMode':'BLEND','doubleSided':False,'extensions':{'ASOBO_material_shadow_options':{'noCastShadow':True},'ASOBO_material_draw_order':{'drawOrderOffset':20}}}
    d['materials'].append(m)
    d['extensionsUsed']=sorted(set(d['extensionsUsed'])|{'ASOBO_material_shadow_options','ASOBO_material_draw_order'})
    for s,R in(('T',1.15),('B',1.35)):
        P=np.array([[-R,-R,.10],[R,-R,.10],[R,R,.10],[-R,R,.10]],np.float32);N=np.tile(np.float32([0,0,1]),(4,1))   # faces +Z, the way the beam points; not double sided, so it is only there while the lamp looks at you
        p={'attributes':{'POSITION':g.add(P,'VEC3'),'NORMAL':g.add(N,'VEC3'),'TANGENT':g.add(np.tile(np.float32([1,0,0,1]),(4,1)),'VEC4'),'TEXCOORD_0':g.add(np.float32([[0,1],[1,1],[1,0],[0,0]]),'VEC2')},'indices':g.add(np.array([[0],[1],[2],[0],[2],[3]],np.uint16),'SCALAR',34963),'material':len(d['materials'])-1}
        d['meshes'].append({'name':'BEACON_FLASH_'+s,'primitives':[p]});d['nodes'].append({'name':'BEACON_FLASH_'+s,'mesh':len(d['meshes'])-1});g.nodes['BEACON_ROT_'+s].setdefault('children',[]).append(len(d['nodes'])-1)
    g.save(path);print(path,'ok')
add('pkg/EMB120ER')
for i in(1,2,3):add(f'build/lodout/EMB120ER_LOD{i}')
x=''
for s in 'TB':
    x+=f'\t\t<Component ID="BEACON_FLASH_{s}" Node="BEACON_FLASH_{s}">\n'
    for t,k,c in(('ASOBO_GT_Visibility_Code','VISIBILITY_CODE','(A:LIGHT BEACON ON, bool)'),('ASOBO_GT_Material_Emissive_Code','EMISSIVE_CODE','(A:LIGHT BEACON ON, bool)')):x+=f'\t\t\t<UseTemplate Name="{t}">\n\t\t\t\t<{k}>{c}</{k}>\n\t\t\t</UseTemplate>\n'
    x+='\t\t</Component>\n'
for f in('pkg/EMB120ER.xml',AC+'model/EMB120ER.xml'):
    s=open(f,encoding='utf-8',newline='').read()
    if 'BEACON_FLASH_T' not in s:assert s.count('</Behaviors>')==1;open(f,'w',encoding='utf-8',newline='').write(s.replace('\t</Behaviors>',(x.replace('\n','\r\n') if '\r\n' in s else x)+'\t</Behaviors>'))
def fx(nm,**k):
    f=A+f'effects/{nm}.fx';s=open(f,newline='').read()
    for a_,b in k.items():s,c=re.subn(rf'(?m)^{a_}=[^\r\n]*',f'{a_}={b}',s);assert c==1,(nm,a_)
    open(f,'w',newline='').write(s)
fx('EMB120_LIGHT_BCN_BEAM',Range=120,Intensity=8000,SpotInner=10,SpotOuter=56,Volumetric=.25)   # was 34: the taxi light has 24,000 and the landing light 130,000
fx('EMB120_LIGHT_BCN_GLOW',Range=3,Intensity=30)
fx('EMB120_LIGHT_BCN_GROUND',Range=12,Intensity=60)
