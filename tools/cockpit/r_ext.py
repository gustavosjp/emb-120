# Exterior (and nose from outside) renders of the packaged model, neutral controls.
# Usage: blender -b -P r_ext.py -- <gltf name in _preview> <out prefix> <view,view...> <samples> [noint] [clay] [disc|slow] [gearup]
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
a=sys.argv[sys.argv.index('--')+1:]; reset(); F=set(a[4:])
P='_preview/' if os.path.exists(W+'_preview/'+a[0]+'.gltf') else ''
if 'noint' not in F:
    bpy.ops.import_scene.gltf(filepath=(W+'_preview/' if 'prev' in F else CK+'out/')+'EMB120ER_INTERIOR'+('_LOD1' if 'lod1' in F else '')+'.gltf'); rest()
    for o in list(bpy.data.objects): o['int']=1
bpy.ops.import_scene.gltf(filepath=W+P+a[0]+'.gltf')
bpy.context.scene.frame_set(0)
for o in bpy.data.objects:
    if o.get('int'): continue
    if o.animation_data:
        g=o.name.startswith('GEAR'); fr=0 if ('gearup' in F or not g) else 100
        if g:
            bpy.context.scene.frame_set(fr); m=o.rotation_quaternion.copy(); act=o.animation_data.action
            if act:
                try:
                    cs=act.layers[0].strips[0].channelbags[0].fcurves
                except Exception: cs=act.fcurves
                t0,t1=act.frame_range; t=t0 if fr==0 else t1
                for c in cs:
                    if c.data_path=='rotation_quaternion': m[c.array_index]=c.evaluate(t)
            o.animation_data_clear(); o.rotation_mode='QUATERNION'; o.rotation_quaternion=m
        elif not o.name.startswith('BLADE_'): o.animation_data_clear(); o.rotation_mode='QUATERNION'; o.rotation_quaternion=(1,0,0,0)
        else: o.animation_data_clear(); o.rotation_mode='QUATERNION'; o.rotation_quaternion=(1,0,0,0)
setup(int(a[3]))
if 'cull' in F:   # the sim does not draw the back of a single-sided face
    for m in bpy.data.materials:
        if m.use_backface_culling and m.node_tree:
            n=m.node_tree; o=next((x for x in n.nodes if x.type=='OUTPUT_MATERIAL'),None)
            if not o or not o.inputs[0].links: continue
            src=o.inputs[0].links[0].from_socket; g=n.nodes.new('ShaderNodeNewGeometry'); t=n.nodes.new('ShaderNodeBsdfTransparent'); x=n.nodes.new('ShaderNodeMixShader'); n.links.new(g.outputs['Backfacing'],x.inputs[0]); n.links.new(src,x.inputs[1]); n.links.new(t.outputs[0],x.inputs[2]); n.links.new(x.outputs[0],o.inputs[0])
def hide(pref):
    for o in bpy.data.objects:
        p=o
        while p:
            if p.name.startswith(pref): o.hide_render=True; break
            p=p.parent
if 'disc' in F: hide('PROP_SLOW'); hide('BLADES_') if not any(o.name.startswith('CUFFS_') for o in bpy.data.objects) else hide('BLADES_')
elif 'slow' in F: hide('PROP_DISC'); hide('BLADES_')
else: hide('PROP_DISC'); hide('PROP_SLOW')
for o in bpy.data.objects:
    if o.type=='LIGHT' and o.data.type=='AREA': o.hide_render=True
if 'clay' in F:
    for m in bpy.data.materials:
        if 'Livery' in m.name:
            b=m.node_tree.nodes.get('Principled BSDF')
            for l in list(b.inputs['Base Color'].links): m.node_tree.links.remove(l)
            b.inputs['Base Color'].default_value=(.42,.42,.42,1); b.inputs['Roughness'].default_value=.25; b.inputs['Metallic'].default_value=.3
sc=bpy.context.scene; co=sc.camera
sc.cycles.transparent_max_bounces=24
# glTF coordinates: x left, y up, z forward ; (camera, target, fov)
V=dict(nariz=((0,1.3,9.6),(0,.55,5.6),26),nariz34=((2.6,1.5,8.6),(.1,.55,5.4),26),nlado=((4.2,.9,6.6),(.5,.5,5.2),22),perto=((.9,1.1,7.6),(.15,.62,5.7),24),posto=((-.5,1.0,7.2),(.0,.6,5.8),20),
 lado=((11,1.6,1.5),(0,.4,.2),38),janelas=((5.4,.9,2.4),(.9,.40,.6),40),janelasR=((-5.4,.9,2.4),(-.9,.40,.6),40),rasante=((1.75,.55,6.0),(1.05,.42,0),46),
 barriga=((1.6,-4.6,2.6),(0,-.9,0),50),barriga2=((-2.2,-2.6,-4.2),(0,-.9,-.3),46),barrigaZ=((0,-5.2,.2),(0,-.9,0.2),48),
 helice=((5.4,.4,6.0),(3.29,-.1,2.5),34),helice2=((4.6,.35,4.2),(3.29,-.1,2.5),30),spinner=((3.9,.1,3.9),(3.29,-.1,2.55),26),helfrente=((3.29,-.1,9.5),(3.29,-.1,2.5),28),
 bug1=((9,6.5,16),(0,.3,4.2),16), fora=((1.9,.95,8.2),(.2,.35,5.4),24), foraalto=((1.2,2.2,7.9),(0,.3,5.5),24),
 geral=((11,2.6,12.5),(0,.2,-.8),40),longe=((15,3,24),(0,.2,0),26))
for n in a[2].split(','):
    p,q,f=V[n]; co.location=G(p); co.rotation_euler=(G(q)-G(p)).to_track_quat('-Z','Y').to_euler(); co.data.angle=math.radians(f)
    sc.render.resolution_x,sc.render.resolution_y=(1120,700) if 'fast' in F else (1600,1000); sc.render.filepath=a[1]+n+'.png'; bpy.ops.render.render(write_still=True)
