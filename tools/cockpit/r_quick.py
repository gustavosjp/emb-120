# Fast look at the generated glTF, without the baked textures: blender -b -P tools/cockpit/r_quick.py -- <prefix> <views> <samples>
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
a=sys.argv[sys.argv.index('--')+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='cycles')
bpy.ops.import_scene.gltf(filepath=W+"_preview/EMB120ER_INTERIOR.gltf")
for o in bpy.data.objects:   # neutral controls
    if o.animation_data or o.type=='EMPTY': o.animation_data_clear(); o.rotation_mode='QUATERNION'; o.rotation_quaternion=(1,0,0,0)
for m in bpy.data.materials:
    if not m.name.startswith('EMB120_Ck'): continue
    m.use_nodes=True; n=m.node_tree; b=n.nodes.get('Principled BSDF'); t=n.nodes.new('ShaderNodeTexImage'); at='Atlas' in m.name; t.image=bpy.data.images.load(W+"_preview/"+("cockpit.png" if at else "palette.png"),check_existing=True)
    if not at: t.interpolation='Closest'
    n.links.new(t.outputs[0],b.inputs['Base Color']); b.inputs['Metallic'].default_value=.85 if 'Steel' in m.name else 0; b.inputs['Roughness'].default_value=dict(Atlas=.6,Paint=.65,Plastic=.38,Steel=.34).get(m.name.split('_Ck')[1].split('.')[0],.9)
bpy.ops.import_scene.gltf(filepath=W+"_preview/EMB120ER.gltf")
setup(int(a[2])); shoot(a[1].split(','),a[0],(1280,720))
