# Renders the final models exactly as packaged (interior glTF of s6_export.py, exterior of apply-tripo-model.mjs).
# Usage: blender -b -P s7_final.py -- <out prefix> <view,view...> <samples> [ext] [lod1]   (ext = also the nose from outside)
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rig import *
a=sys.argv[sys.argv.index('--')+1:]; reset()
bpy.ops.import_scene.gltf(filepath=CK+'out/EMB120ER_INTERIOR'+('_LOD1' if 'lod1' in a else '')+'.gltf'); rest()
t=0
for o in bpy.data.objects: t+=len(o.data.polygons)
print('INTERIOR',t)
bpy.ops.import_scene.gltf(filepath=W+'_preview/EMB120ER.gltf'); setup(int(a[2]))
VIEWS.update(ext_frente=((0,.95,9.2),(0,.50,5.6)),ext_lado=((2.1,1.0,7.8),(0,.50,5.4)),fmc2=((-.0765,.10,5.40),(-.0765,-.085,5.650)))
if 'ext' in a:   # outside: the cabin lights off
    for o in bpy.data.objects:
        if o.type=='LIGHT' and o.data.type=='AREA': o.hide_render=True
    bpy.context.scene.camera.data.angle=math.radians(30)
    sc=bpy.context.scene; co=sc.camera
    for n in a[1].split(','):
        p,q=VIEWS[n]; co.location=G(p); co.rotation_euler=(G(q)-G(p)).to_track_quat('-Z','Y').to_euler(); co.data.angle=math.radians(28); sc.render.resolution_x,sc.render.resolution_y=(1600,900); sc.render.filepath=a[0]+n+'.png'; bpy.ops.render.render(write_still=True)
else: shoot(a[1].split(','),a[0])
