# Selection pictures of MSFS 2024 [SDK: Models and Textures, Aircraft, Thumbnails], from the finished model, at the root of the repository:
# blender -b --factory-startup --addons cycles,io_scene_gltf2 -P tools/thumbs/render.py -- PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/model th fsg ; then python tools/thumbs/cut.py assets/thumbnail
# The liveries (tools/liveries): the same with a fourth argument, the folder with a sheet <id>.png for each one, and <id>.comp.png for those with bare metal -> build/thumbs/out/jan-<id>-*.png
import bpy,sys,math,mathutils,os
from mathutils import Vector as V
a=sys.argv[sys.argv.index('--')+1:];src,tag=a[0],a[1]
for o in list(bpy.data.objects):bpy.data.objects.remove(o,do_unlink=True)
sc=bpy.context.scene;C=lambda x,y,z:V((x,-z,y))
for f in('EMB120ER','EMB120ER_INTERIOR'):bpy.ops.import_scene.gltf(filepath=f'{src}/{f}.gltf')
for ob in list(bpy.data.objects):
    if any(k in ob.name for k in('PROP_DISC','PROP_SLOW','CLICK','HITBOX','_HIT','COLLISION','BLUR','ICE_','WIN_SIGN','BEACON_FLASH')):bpy.data.objects.remove(ob,do_unlink=True)
R=os.getcwd().replace('\\','/')+'/build/thumbs/';os.makedirs(R+'out',exist_ok=True)
w=bpy.data.worlds.new('w');sc.world=w;w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.85,1,1);w.node_tree.nodes['Background'].inputs[1].default_value=1.1
l=bpy.data.lights.new('s','SUN');l.energy=3;s=bpy.data.objects.new('s',l);sc.collection.objects.link(s);s.rotation_euler=(math.radians(50),0,math.radians(120))
for m in bpy.data.materials:
    if m.node_tree:
        for n in m.node_tree.nodes:
            if n.type=='BSDF_PRINCIPLED':n.inputs['Emission Strength'].default_value=0
sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=True
p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
for d in p.devices:d.use=d.type=='OPTIX'
sc.cycles.device='GPU';sc.view_settings.view_transform='AgX'
def shot(n,eye,to,mm,W=1200,H=800):
    c=bpy.data.cameras.new('c');c.lens=mm;c.clip_start=.02;o=bpy.data.objects.new('c',c);sc.collection.objects.link(o);o.location=eye;o.rotation_euler=(to-eye).to_track_quat('-Z','Y').to_euler();sc.camera=o;sc.render.resolution_x=W;sc.render.resolution_y=H;sc.render.filepath=f'{R}out/jan-{tag}-{n}.png';bpy.ops.render.render(write_still=True)
sc.cycles.samples=12
sc.view_settings.exposure=.5
K=a[2] if len(a)>2 else 'ab'
bpy.context.scene.frame_set(1)
for ob in list(bpy.data.objects):
    if any(k in ob.name.upper() for k in('BEACON_BEAM','BEACON_HALO','FUEL_STICK','DEFUEL_JET')):print('HIDE',ob.name);ob.hide_render=True
for m in bpy.data.materials:
    if 'SCREENS' in m.name.upper() and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type=='BSDF_PRINCIPLED':
                for l in list(n.inputs['Base Color'].links):m.node_tree.links.remove(l)
                n.inputs['Base Color'].default_value=(.004,.005,.006,1)
sc.view_settings.exposure=.15;sc.cycles.samples=48;sc.render.film_transparent=True;sc.render.image_settings.color_mode='RGBA';w.node_tree.nodes['Background'].inputs[1].default_value=.8;s.rotation_euler=(V((0,0,0))-C(9,16,15)).to_track_quat('-Z','Y').to_euler();l.angle=.02;l.energy=4
P=[o.matrix_world@V(q) for o in bpy.data.objects if o.type=='MESH' for q in o.bound_box];lo=[min(p[i] for p in P) for i in range(3)];hi=[max(p[i] for p in P) for i in range(3)];print('BOX',[round(x,2) for x in lo+hi])
for o in bpy.data.objects:
    if o.type=='MESH' and not o.hide_render:
        z=[(o.matrix_world@V(q)) for q in o.bound_box]
        if min(p[2] for p in z)<-1.3:print('LOW',o.name,[round(min(p[i] for p in z),2) for i in range(3)],[round(max(p[i] for p in z),2) for i in range(3)])
def shots():
    if 'f' in K:shot('f',C(11.7,1.55,23.4),C(.75,.95,-.6),43,2160,1032)
    if 's' in K:shot('s',C(-60,1.02,-1.75),C(0,1.02,-1.75),98,1860,680)
    if 'g' in K:ground.hide_render=False;shot('g',C(11.7,1.55,23.4),C(.75,.95,-.6),43,2160,1032);ground.hide_render=True   # the same view on a ground that only shows the shadow
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,lo[2]+.01));ground=bpy.context.object;ground.is_shadow_catcher=True;ground.hide_render=True
if len(a)<4:shots()
else:
    # the importer packs the pictures: reload() would bring the packed one back, so every node gets the new picture
    nodes=[n for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.image.name.upper().startswith('EMB120_LIVERY') and not any(k in n.image.name.upper() for k in ('NORM','COMP'))];assert nodes,'no livery picture in the model'
    gloss=[n for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and n.image.name.upper().startswith('EMB120_LIVERY_COMP')];plain=gloss[0].image
    # bare metal shows what is around it: sky, bright horizon and apron, only for these liveries
    N=w.node_tree.nodes;K2=w.node_tree.links;bg=N['Background'];tc=N.new('ShaderNodeTexCoord');sx=N.new('ShaderNodeSeparateXYZ');mr=N.new('ShaderNodeMapRange');mr.inputs[1].default_value=-1;cr=N.new('ShaderNodeValToRGB');E=cr.color_ramp.elements
    E[0].position=0;E[0].color=(.20,.19,.18,1);E[1].position=1;E[1].color=(.25,.42,.80,1)
    for q,c in((.485,(.30,.29,.27,1)),(.515,(1.1,1.1,1.1,1)),(.70,(.50,.68,.98,1))):e=E.new(q);e.color=c
    K2.new(tc.outputs['Generated'],sx.inputs[0]);K2.new(sx.outputs[2],mr.inputs[0]);K2.new(mr.outputs[0],cr.inputs[0])
    apron=bpy.data.materials.new('apron');apron.use_nodes=True;apron.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.10,.10,.10,1);apron.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.9
    def around(on):
        ground.data.materials.clear()
        if on:ground.data.materials.append(apron)
        for l in list(bg.inputs[0].links):K2.remove(l)
        if on:K2.new(cr.outputs[0],bg.inputs[0])
    space,alpha=nodes[0].image.colorspace_settings.name,nodes[0].image.alpha_mode
    for f in sorted(os.listdir(a[3])):
        if not f.endswith('.png') or '.' in f[:-4]:continue
        tag=f[:-4];old=nodes[0].image;new=bpy.data.images.load(os.path.abspath(a[3]+'/'+f));new.colorspace_settings.name=space;new.alpha_mode=alpha
        for n in nodes:n.image=new
        g=os.path.abspath(a[3]+'/'+tag+'.comp.png');metal=os.path.exists(g);around(metal);im=plain
        if metal:im=bpy.data.images.load(g);im.colorspace_settings.name=plain.colorspace_settings.name
        for n in gloss:n.image=im
        bpy.data.images.remove(old);shots();print('LIVERY',tag,len(nodes),flush=True)
