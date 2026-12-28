# The rudder pedals use 5 % of the big SIDES maps: their islands are packed together (no rotation, so the normal map stays valid) and the
# maps resampled to 1024 px PEDALS ones. Runs once after s3 + s4 + textures.py (it replaces the pedals' UV in assembled.blend).
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
bpy.ops.wm.open_mainfile(filepath=CK+'blend/assembled.blend'); sc=gpu(); sc.cycles.use_denoising=False; sc.cycles.samples=16
T=sorted((o for o in bpy.data.objects if o.name.startswith('LO_PEDAL')),key=lambda o:o.name); o=T[0]; me=o.data
old=me.uv_layers.active.name; nw=me.uv_layers.new(name='PACK'); me.uv_layers.active=nw; active(o)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=False,scale=True,margin=.006); bpy.ops.object.mode_set(mode='OBJECT')
for k in ('ALBD','COMP','NORM'):
    cs='sRGB' if k=='ALBD' else 'Non-Color'; im=bpy.data.images.new('P'+k,1024,1024); im.colorspace_settings.name=cs
    m=bpy.data.materials.new('x'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); uv=n.nodes.new('ShaderNodeUVMap'); uv.uv_map=old; s=n.nodes.new('ShaderNodeTexImage'); s.image=bpy.data.images.load(CK+f'textures/EMB120_SIDES_{k}.png'); s.image.colorspace_settings.name=cs
    e=n.nodes.new('ShaderNodeEmission'); u=n.nodes.new('ShaderNodeOutputMaterial'); t=n.nodes.new('ShaderNodeTexImage'); t.image=im; n.links.new(uv.outputs[0],s.inputs[0]); n.links.new(s.outputs[0],e.inputs[0]); n.links.new(e.outputs[0],u.inputs[0]); n.nodes.active=t
    me.materials.clear(); me.materials.append(m); bpy.ops.object.bake(type='EMIT',margin=6); im.filepath_raw=CK+f'textures/EMB120_PEDALS_{k}.png'; im.file_format='PNG'; im.save()
uv=np.empty(len(me.loops)*2,'f'); me.uv_layers['PACK'].data.foreach_get('uv',uv)
for q in T:
    q.data.uv_layers[old].data.foreach_set('uv',uv)
    if 'PACK' in q.data.uv_layers: q.data.uv_layers.remove(q.data.uv_layers['PACK'])
    q.data.materials.clear(); q.data.materials.append(bpy.data.materials.get('EMB120_CkPaint'))
bpy.ops.wm.save_mainfile(); print('PEDALS OK')
