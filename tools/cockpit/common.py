# Shared helpers for the v0.6 cockpit (Blender 5.2, headless)
import bpy, bmesh, math, os, sys, numpy as np
from mathutils import Vector, Matrix
DL = os.path.expanduser("~/Downloads/").replace(os.sep, "/")
SRC = dict(ck1=DL+"airplane cockpit 3d model (1).glb", ck0=DL+"airplane cockpit 3d model.glb", dash=DL+"airplane dashboard 3d model.glb")
W = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../..")).replace(os.sep,"/")+"/"   # project folder
CK = W+"_cockpit/"          # working files of the bake (not in git)
DATA = W+"tools/cockpit/data/"
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def parts(path, tag):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); out={}
    new=[o for o in bpy.data.objects if o not in before]
    for o in new:
        if o.type!='MESH': continue
        i=int(o.name.split('tripo_part_')[1].split('.')[0]); mw=o.matrix_world.copy(); o.parent=None
        o.data.transform(mw); o.matrix_world=Matrix.Identity(4); o.name=f"{tag}_{i}"; o.data.name=o.name; out[i]=o
    for o in new:
        if o.type!='MESH': bpy.data.objects.remove(o,do_unlink=True)
    return out
def active(o):
    for x in list(bpy.context.view_layer.objects):
        if x: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active=o
def modify(o,kind,**kw):
    active(o); m=o.modifiers.new('m',kind)
    for k,v in kw.items(): setattr(m,k,v)
    bpy.ops.object.modifier_apply(modifier=m.name)
def weld(o,d=1e-6):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=d); bm.to_mesh(o.data); bm.free()
def keep(o,pred):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if not pred(f)],context='FACES'); bm.to_mesh(o.data); bm.free()
def link(o): bpy.context.scene.collection.objects.link(o)
def rest():   # an imported interior: controls neutral, world transforms in the meshes, empties gone
    for o in bpy.data.objects:
        if o.animation_data or o.type=='EMPTY': o.animation_data_clear(); o.rotation_mode='QUATERNION'; o.rotation_quaternion=(1,0,0,0)
    bpy.context.view_layer.update()
    for o in list(bpy.data.objects):
        if o.type=='MESH':
            mw=o.matrix_world.copy(); o.parent=None; o.animation_data_clear(); o.data.transform(mw); o.matrix_world=Matrix.Identity(4)
    for o in list(bpy.data.objects):
        if o.type!='MESH': bpy.data.objects.remove(o,do_unlink=True)
    bpy.context.view_layer.update()
