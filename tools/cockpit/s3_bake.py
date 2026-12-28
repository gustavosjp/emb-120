# Bakes cavity shadow for the legend atlas and colour/ORM/normal for the large clean parts.
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
import json
reset(); bpy.ops.import_scene.gltf(filepath=W+"_preview/EMB120ER_INTERIOR.gltf")
rest()
sc=gpu(); sc.cycles.use_denoising=False
# ---- big clean parts: split small hardware away
pal=bpy.data.images.load(W+"_preview/palette.png"); pw=pal.size[0]; px=np.empty(pw*pw*4,'f'); pal.pixels.foreach_get(px); px=px.reshape(pw,pw,4)
big=[]
for o in list(bpy.data.objects):
    if not (o.name.endswith(('_PAINT','_CLOTH')) or o.name.startswith(('CK_STATION','CK_GLARESHIELD_GLOSS','CK_OVERHEAD_GLOSS','CK_PEDESTAL_GLOSS'))): continue
    if o.name.endswith(('_METAL',)): continue
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    # group faces by connected position (bands have their own vertices, so weld on a copy of the coordinates)
    key={}; par={}
    def find(x):
        while par[x]!=x: par[x]=par[par[x]]; x=par[x]
        return x
    for v in bm.verts:
        k=tuple(round(c*5000) for c in v.co); par.setdefault(k,k); key[v.index]=k
    for f in bm.faces:
        r=find(key[f.verts[0].index])
        for v in f.verts[1:]: par[find(key[v.index])]=r
    box={}
    for v in bm.verts:
        r=find(key[v.index]); q=box.setdefault(r,[v.co.copy(),v.co.copy()]); q[0]=Vector(map(min,q[0],v.co)); q[1]=Vector(map(max,q[1],v.co))
    uv=bm.loops.layers.uv.active; sel=[]
    for f in bm.faces:
        q=box[find(key[f.verts[0].index])]; f.select=(q[1]-q[0]).length>(.04 if o.name.startswith('YOKE_WHEEL') else .11); 
    n=sum(f.select for f in bm.faces)
    if n:
        b2=bm.copy(); bmesh.ops.delete(b2,geom=[f for f in b2.faces if not f.select],context='FACES'); me=bpy.data.meshes.new('BIG'); b2.to_mesh(me); b2.free(); g=bpy.data.objects.new('BIG_'+o.name,me); link(g); big.append(g)
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.select],context='FACES'); bm.to_mesh(o.data)
    bm.free()
json.dump([g.name[4:] for g in big],open(CK+'blend/srcs.json','w'))
for i,g in enumerate(big): g.data.attributes.new('src','INT','FACE').data.foreach_set('value',np.full(len(g.data.polygons),i,'i'))   # which area a face came from (s6_export.py)
for g in big:
    me=g.data; ul=me.uv_layers.active.data; at=me.color_attributes.new('base','FLOAT_COLOR','CORNER'); k=np.empty(len(me.loops)*2,'f'); ul.foreach_get('uv',k); k=k.reshape(-1,2)
    c=px[np.clip((k[:,1]*pw).astype(int),0,pw-1),np.clip((k[:,0]*pw).astype(int),0,pw-1)].copy(); c[:,3]=1
    r=np.round(c[:,:3]*255); lin=np.where(c[:,:3]<=.04045,c[:,:3]/12.92,((c[:,:3]+.055)/1.055)**2.4); c[:,:3]=lin; at.data.foreach_set('color',c.ravel())
active(big[0]); [g.select_set(True) for g in big]; bpy.ops.object.join(); BIG=big[0]; BIG.name='CK_PARTS'
print('BIG tris',len(BIG.data.polygons))
# weld for proper islands/shading: keep custom normals through a sharp-angle pass instead
me=BIG.data; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bm.to_mesh(me); bm.free(); active(BIG); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(40))
while me.uv_layers: me.uv_layers.remove(me.uv_layers[0])
me.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66),island_margin=.001); bpy.ops.object.mode_set(mode='OBJECT'); modify(BIG,'WEIGHTED_NORMAL',keep_sharp=True,weight=100,mode='FACE_AREA'); me=BIG.data
# ---- procedural finish by base colour
P=json.loads(open(DATA+"pal.json").read())
def lin(c): return [((x/255+.055)/1.055)**2.4 if x/255>.04045 else x/255/12.92 for x in c]
CLS={'leather':('ckGlare','ckBlack'),'cloth':('ckFabric','ckFabric2'),'carpet':('ckFloor',),'yoke':('ckYoke','ckYokeL'),'grip':('ckGrip',)}
names=list(P); Cn=np.array([lin(P[n]) for n in names]); cls=np.full(len(me.polygons),0)
bc=np.empty(len(me.loops)*4,'f'); me.color_attributes['base'].data.foreach_get('color',bc); bc=bc.reshape(-1,4)[:,:3]
ls=np.empty(len(me.polygons),'i'); me.polygons.foreach_get('loop_start',ls); near=((bc[ls][:,None]-Cn[None])**2).sum(2).argmin(1); nm=np.array(names)[near]
for i,k in enumerate(CLS,1): cls[np.isin(nm,CLS[k])]=i
# the yokes sit right in front of the pilot: finer texels for them (grips x4.5, castings x2.4), then everything repacked
ua=me.uv_layers.active.data; uv=np.empty(len(me.loops)*2,'f'); ua.foreach_get('uv',uv); uv=uv.reshape(-1,2); lt=np.empty(len(me.polygons),'i'); me.polygons.foreach_get('loop_total',lt); lk=np.repeat(np.array([1,1,1,1,2.4,4.5],'f')[cls],lt); uv*=lk[:,None]; ua.foreach_set('uv',uv.ravel())
active(BIG); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); print('PACK',bpy.ops.uv.pack_islands(rotate=True,scale=True,margin=.001)); bpy.ops.object.mode_set(mode='OBJECT'); me=BIG.data
ua=me.uv_layers.active.data; uv=np.empty(len(me.loops)*2,'f'); ua.foreach_get('uv',uv); print('UV',uv.min(),uv.max()); cls=np.array(cls)
img={k:bpy.data.images.new(k,4096,4096) for k in ('parts_col','parts_orm','parts_nrm')}
for k in ('parts_orm','parts_nrm'): img[k].colorspace_settings.name='Non-Color'
mats=[]
for kind in ('paint','leather','cloth','carpet','yoke','grip'):
    m=bpy.data.materials.new('P_'+kind); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); N=n.nodes.new; Lk=n.links.new
    tc=N('ShaderNodeTexCoord').outputs['Object']; at=N('ShaderNodeVertexColor'); at.layer_name='base'
    def noise(s,d=4,r=.55): x=N('ShaderNodeTexNoise'); x.inputs['Scale'].default_value=s; x.inputs['Detail'].default_value=d; x.inputs['Roughness'].default_value=r; Lk(tc,x.inputs['Vector']); return x.outputs['Fac']
    def mth(op,a,b=None,c=None,cl=False):
        x=N('ShaderNodeMath'); x.operation=op; x.use_clamp=cl
        for i,v in enumerate((a,b,c)):
            if v is None: continue
            if isinstance(v,(int,float)): x.inputs[i].default_value=v
            else: Lk(v,x.inputs[i])
        return x.outputs[0]
    def mixc(f,a,b):
        x=N('ShaderNodeMix'); x.data_type='RGBA'; 
        for s,v in ((x.inputs[0],f),(x.inputs[6],a),(x.inputs[7],b)):
            if isinstance(v,(int,float)): s.default_value=v
            elif isinstance(v,tuple): s.default_value=v
            else: Lk(v,s)
        return x.outputs[2]
    ao=N('ShaderNodeAmbientOcclusion'); ao.samples=16; ao.inputs['Distance'].default_value=.22; ao2=N('ShaderNodeAmbientOcclusion'); ao2.samples=16; ao2.inputs['Distance'].default_value=.025
    # edge: rounded-normal difference
    bv=N('ShaderNodeBevel'); bv.samples=8; bv.inputs['Radius'].default_value=.004; ge=N('ShaderNodeNewGeometry'); dt=N('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; Lk(bv.outputs[0],dt.inputs[0]); Lk(ge.outputs['Normal'],dt.inputs[1]); edge=mth('MULTIPLY',mth('SUBTRACT',1,dt.outputs['Value']),9,cl=True)
    edge=mth('MULTIPLY',edge,mth('GREATER_THAN',ao2.outputs['AO'],.72))
    big_=noise(7,6,.6); fine=noise(90,5,.65); var=mth('ADD',.80,mth('ADD',mth('MULTIPLY',big_,.26),mth('MULTIPLY',fine,.13)))
    vm=N('ShaderNodeVectorMath'); vm.operation='SCALE'; Lk(at.outputs['Color'],vm.inputs[0]); Lk(var,vm.inputs['Scale']); col=vm.outputs[0]
    bump=N('ShaderNodeBump'); bump.inputs['Distance'].default_value=.001
    if kind=='paint':
        wear=mth('MULTIPLY',edge,mth('GREATER_THAN',noise(38,6,.7),.54)); col=mixc(mth('MULTIPLY',wear,.75),col,(.42,.43,.43,1)); ro=mth('ADD',.50,mth('MULTIPLY',big_,.22)); ro=mth('SUBTRACT',ro,mth('MULTIPLY',wear,.15)); me_=mth('MULTIPLY',wear,.7)
        h=mth('ADD',mth('MULTIPLY',noise(900,2),.10),mth('MULTIPLY',wear,-.15)); bump.inputs['Strength'].default_value=.35
    elif kind in('yoke','grip'):   # hand-worn casting: chips to pale primer and bare metal, greasy darker patches, scratches
        mp=N('ShaderNodeMapping'); Lk(tc,mp.inputs['Vector']); mp.inputs['Scale'].default_value=(30,260,60); mp.inputs['Rotation'].default_value=(.5,.3,.7)
        sn=N('ShaderNodeTexNoise'); Lk(mp.outputs[0],sn.inputs['Vector']); sn.inputs['Scale'].default_value=1; sn.inputs['Detail'].default_value=3
        zone=noise(13,3,.5); chip=mth('MULTIPLY',mth('GREATER_THAN',noise(150,5,.72),.672),mth('GREATER_THAN',zone,.50)); rub=mth('MULTIPLY',edge,mth('GREATER_THAN',noise(45,6,.7),.42)); wear=mth('MAXIMUM',chip,mth('MULTIPLY',rub,.9))
        scr=mth('MULTIPLY',mth('GREATER_THAN',sn.outputs['Fac'],.705),.45); grime=mth('MULTIPLY',mth('SUBTRACT',noise(19,5,.62),.47,cl=True),2.2,cl=True)
        col=mixc(mth('MULTIPLY',grime,.50),col,(.030,.029,.027,1)); col=mixc(mth('MAXIMUM',mth('MULTIPLY',wear,.55),scr),col,(.23,.235,.235,1)); ro=mth('ADD',.40,mth('MULTIPLY',big_,.30)); ro=mth('SUBTRACT',ro,mth('MULTIPLY',grime,.10)); me_=mth('MULTIPLY',wear,.25)
        h=mth('ADD',mth('MULTIPLY',noise(700,2),.16),mth('MULTIPLY',wear,-.22)); bump.inputs['Strength'].default_value=.5
        if kind=='grip':
            vo=N('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=250; vo.inputs['Randomness'].default_value=.12; Lk(tc,vo.inputs['Vector']); dot=mth('MULTIPLY',mth('SUBTRACT',.52,vo.outputs['Distance'],cl=True),3.4,cl=True)
            h=mth('ADD',mth('MULTIPLY',dot,1.0),mth('MULTIPLY',noise(900,2),.10)); bump.inputs['Strength'].default_value=.85; bump.inputs['Distance'].default_value=.0012
            col=mixc(mth('MULTIPLY',mth('SUBTRACT',1,dot),.45),col,(.045,.047,.050,1)); ro=.72; me_=0.0
    elif kind=='leather':
        vo=N('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=420; Lk(tc,vo.inputs['Vector']); h=mth('MINIMUM',mth('MULTIPLY',vo.outputs['Distance'],2.2),.5); bump.inputs['Strength'].default_value=.12; col=mixc(mth('MULTIPLY',edge,.12),col,(.06,.06,.062,1)); ro=mth('ADD',.70,mth('MULTIPLY',big_,.2)); me_=0.0
    elif kind=='cloth':   # seat cloth: a tileable weave made with Nano Banana (tools/data/nanobanana/fabric.png), box-projected, its light and dark threads carried onto the palette colour
        ti=N('ShaderNodeTexImage'); ti.image=bpy.data.images.load(W+'tools/data/nanobanana/fabric.png'); ti.image.colorspace_settings.name='Non-Color'; ti.projection='BOX'; ti.projection_blend=.3
        mp=N('ShaderNodeMapping'); Lk(tc,mp.inputs['Vector']); mp.inputs['Scale'].default_value=(7,7,7); Lk(mp.outputs[0],ti.inputs['Vector'])
        bw=N('ShaderNodeRGBToBW'); Lk(ti.outputs['Color'],bw.inputs[0]); lum=bw.outputs[0]
        vt=N('ShaderNodeVectorMath'); vt.operation='SCALE'; Lk(col,vt.inputs[0]); Lk(mth('ADD',.35,mth('MULTIPLY',lum,2.5)),vt.inputs['Scale']); col=vt.outputs[0]
        h=mth('ADD',mth('MULTIPLY',lum,1.6),mth('MULTIPLY',noise(1500,2),.15)); bump.inputs['Strength'].default_value=.45; bump.inputs['Distance'].default_value=.0014; ro=.93; me_=0.0
    elif kind=='carpet' and os.path.exists(W+'tools/data/nanobanana/carpet.png'):   # loop pile made with Nano Banana, box-projected
        ti=N('ShaderNodeTexImage'); ti.image=bpy.data.images.load(W+'tools/data/nanobanana/carpet.png'); ti.image.colorspace_settings.name='Non-Color'; ti.projection='BOX'; ti.projection_blend=.3
        mp=N('ShaderNodeMapping'); Lk(tc,mp.inputs['Vector']); mp.inputs['Scale'].default_value=(4,4,4); Lk(mp.outputs[0],ti.inputs['Vector'])
        bw=N('ShaderNodeRGBToBW'); Lk(ti.outputs['Color'],bw.inputs[0]); lum=bw.outputs[0]
        h=mth('MULTIPLY',lum,1.5); bump.inputs['Strength'].default_value=1; bump.inputs['Distance'].default_value=.002; ro=.97; me_=0.0
        v2=N('ShaderNodeVectorMath'); v2.operation='SCALE'; Lk(col,v2.inputs[0]); Lk(mth('ADD',.45,mth('MULTIPLY',lum,1.6)),v2.inputs['Scale']); col=v2.outputs[0]
    else:
        h=noise(1600,3,.8); bump.inputs['Strength'].default_value=1; bump.inputs['Distance'].default_value=.002; ro=.97; me_=0.0; v2=N('ShaderNodeVectorMath'); v2.operation='SCALE'; Lk(col,v2.inputs[0]); Lk(mth('ADD',.55,mth('MULTIPLY',h,.9)),v2.inputs['Scale']); col=v2.outputs[0]
    Lk(h,bump.inputs['Height'])
    dirt=mth('ADD',.62,mth('MULTIPLY',ao2.outputs['AO'],.38)); v3=N('ShaderNodeVectorMath'); v3.operation='SCALE'; Lk(col,v3.inputs[0]); Lk(dirt,v3.inputs['Scale']); col=v3.outputs[0]
    cb=N('ShaderNodeCombineColor'); Lk(ao.outputs['AO'],cb.inputs[0]); 
    for i,v in ((1,ro),(2,me_)):
        if isinstance(v,float): cb.inputs[i].default_value=v
        else: Lk(v,cb.inputs[i])
    em=N('ShaderNodeEmission'); ou=N('ShaderNodeOutputMaterial'); bs=N('ShaderNodeBsdfPrincipled'); Lk(bump.outputs[0],bs.inputs['Normal']); tx=N('ShaderNodeTexImage'); n.nodes.active=tx
    mats.append((m,tx,em,ou,bs,col,cb.outputs[0]))
BIG.data.materials.clear(); [BIG.data.materials.append(m[0]) for m in mats]; me.polygons.foreach_set('material_index',cls.astype('i')); me.update()
bpy.ops.wm.save_as_mainfile(filepath=CK+"blend/assembled.blend")
active(BIG)
# The lining is a coarse grid with smooth normals, so its shadow changed at every flat triangle: a saw edge along the window trims [seen live, 22/12/2026]. It is baked on a
# finer, rounded copy with the same UVs. This happens after the save above: the exported model keeps the coarse one.
k=np.empty(len(me.polygons),'i'); me.attributes['src'].data.foreach_get('value',k); names_=json.load(open(CK+'blend/srcs.json')); fine_=np.isin(k,[i for i,q in enumerate(names_) if q.startswith('CK_LINING')])
me.vertices.foreach_set('select',np.zeros(len(me.vertices),'?')); me.edges.foreach_set('select',np.zeros(len(me.edges),'?')); me.polygons.foreach_set('select',fine_)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
LIN=next(o for o in bpy.context.selected_objects if o is not BIG); bm=bmesh.new(); bm.from_mesh(LIN.data); bmesh.ops.join_triangles(bm,faces=bm.faces,cmp_seam=False,cmp_sharp=False,cmp_uvs=True,cmp_vcols=False,cmp_materials=False,angle_face_threshold=math.radians(25),angle_shape_threshold=math.radians(60)); bm.to_mesh(LIN.data); bm.free()
active(LIN); n0=len(LIN.data.polygons); modify(LIN,'SUBSURF',levels=3,render_levels=3,uv_smooth='NONE',boundary_smooth='PRESERVE_CORNERS'); LIN.data.shade_smooth(); print('BAKED on a finer lining:',n0,'to',len(LIN.data.polygons),'faces')
active(BIG); LIN.select_set(True); bpy.ops.object.join(); me=BIG.data; active(BIG)
for k,ty,smp in (('parts_col','EMIT',24),('parts_orm','EMIT',48),('parts_nrm','NORMAL',8)):
    sc.cycles.samples=smp
    for m,tx,em,ou,bs,col,orm in mats:
        tx.image=img[k]; L=m.node_tree.links
        if ty=='NORMAL': L.new(bs.outputs[0],ou.inputs[0])
        else: L.new(col if k=='parts_col' else orm,em.inputs[0]); L.new(em.outputs[0],ou.inputs[0])
    bpy.ops.object.bake(type=ty,margin=8); i=img[k]; i.filepath_raw=CK+f"blend/{k}.png"; i.file_format='PNG'; i.save(); print('BAKED',k)
# ---- cavity shadow on the pieces from the owner's model (whole-scene AO)
# and the legend atlas, seen face-on; levers, knobs and toggles cast shadow but are invisible to the camera
ma=bpy.data.materials.new('AO'); ma.use_nodes=True; n=ma.node_tree; n.nodes.clear(); ao=n.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples=16; ao.inputs['Distance'].default_value=.05; em=n.nodes.new('ShaderNodeEmission'); ou=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(ao.outputs['AO'],em.inputs[0]); n.links.new(em.outputs[0],ou.inputs[0])
for o in bpy.data.objects:
    if o.type!='MESH': continue
    o.visible_camera=o.name.endswith('_TEX'); o.data.materials.clear(); o.data.materials.append(ma)
    for p in o.data.polygons: p.material_index=0
    if o.name.startswith('SCREEN_'): o.hide_render=True
sc.view_settings.view_transform='Raw'; sc.world=bpy.data.worlds.new('w'); sc.cycles.samples=64; sc.render.image_settings.color_mode='BW'; sc.cycles.use_denoising=True
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); link(co); sc.camera=co; cam.type='ORTHO'; cam.clip_start=.001
for f in json.load(open(W+"_preview/faces.json")):
    o,u,v=[G(f[k]) for k in 'ouv']; U=(u-o).normalized(); V=(v-o).normalized(); Nn=U.cross(V); w,h=f['u1']-f['u0'],f['v1']-f['v0']; c=o+(u-o)*(f['u0']+f['u1'])/2+(v-o)*(f['v0']+f['v1'])/2
    co.matrix_world=Matrix.Translation(c+Nn*.06)@Matrix((U,V,Nn)).transposed().to_4x4(); cam.clip_end=.12; cam.sensor_fit='HORIZONTAL'; cam.ortho_scale=w; sc.render.resolution_x=round(w*f['ppm']); sc.render.resolution_y=round(h*f['ppm']); sc.render.filepath=CK+f"blend/ao_{f['n']}.png"; bpy.ops.render.render(write_still=True)
print('DONE')
