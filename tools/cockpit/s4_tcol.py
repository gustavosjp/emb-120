import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
import json
bpy.ops.wm.open_mainfile(filepath=CK+"blend/assembled.blend"); sc=gpu(); sc.cycles.use_denoising=False; sc.cycles.samples=32
P=json.load(open(DATA+"pal.json")); P.update(console=P['ckConsole'],panel=P['ckPanel'],plate=P['ckPlate'],black=[30,31,34],rubber=[26,27,29],frame=P['ckFrame'],steel=[138,142,146],red=[168,40,32],yoke=[118,124,127])
lin=lambda c:[((x/255+.055)/1.055)**2.4 for x in c]
T=[o for o in bpy.data.objects if o.name.startswith('LO_')]
im=bpy.data.images.new('tripo_col',4096,4096); io=bpy.data.images.new('tripo_ao',4096,4096); io.colorspace_settings.name='Non-Color'
for k,i in (('c',im),('a',io)):
    for o in T:
        m=bpy.data.materials.new('x'); m.use_nodes=True; n=m.node_tree; n.nodes.clear(); e=n.nodes.new('ShaderNodeEmission'); u=n.nodes.new('ShaderNodeOutputMaterial'); t=n.nodes.new('ShaderNodeTexImage'); t.image=i; n.nodes.active=t; n.links.new(e.outputs[0],u.inputs[0])
        if k=='c': e.inputs[0].default_value=(*lin(P[o['col']]),1)
        else: ao=n.nodes.new('ShaderNodeAmbientOcclusion'); ao.samples=16; ao.inputs['Distance'].default_value=.2; n.links.new(ao.outputs['AO'],e.inputs[0])
        o.data.materials.clear(); o.data.materials.append(m)
    active(T[0]); [o.select_set(True) for o in T]; bpy.ops.object.bake(type='EMIT',margin=8); i.filepath_raw=CK+f"blend/{i.name}.png"; i.file_format='PNG'; i.save()
print('OK')
