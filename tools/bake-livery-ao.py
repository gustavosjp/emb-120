# Bakes ambient occlusion of the whole exterior onto the paint atlas (UV of EMB120_LiveryGloss / EMB120_LiveryNacelle) -> tools/data/livery_ao.png.
# Slow (Cycles), so it runs by hand when the shape changes, not in every build; generate-livery.mjs folds it into EMB120_LIVERY_COMP (red = AO).
# blender -b -P tools/bake-livery-ao.py -- <_preview/EMB120ER.gltf> <baked.png> [size] [samples]   then   python tools/fix-ao-tail.py <baked.png> tools/data/livery_ao.png
import bpy, sys, os
a = sys.argv[sys.argv.index('--') + 1:]; src, out = a[0], os.path.abspath(a[1]); size = int(a[2]) if len(a) > 2 else 2048; samples = int(a[3]) if len(a) > 3 else 64
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for ob in bpy.data.objects: ob.animation_data_clear()   # the authored pose: gear down, doors shut, cowls closed
# the hot-air grille and panel (FAIRING_*) lie on the skin and use its own piece of the sheet: left in, the dark under them was printed on their faces
for ob in list(bpy.data.objects):   # props and their blur disc would shade the nose and wings for nothing
    if any(k in ob.name for k in ('PROP_DISC', 'PROP_SLOW', 'SERVICE_PANELS_', 'OXY_', 'TAIL_CONE_', 'CLICK', 'HITBOX', 'FAIRING_', 'DEFUEL_JET', 'COLLISION_')): bpy.data.objects.remove(ob, do_unlink=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.device = 'CPU'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI'):
        try:
            prefs.compute_device_type = kind; prefs.get_devices()
            if any(d.type == kind for d in prefs.devices): [setattr(d, 'use', True) for d in prefs.devices]; sc.cycles.device = 'GPU'; print('bake on', kind); break
        except Exception: pass
except Exception: pass
img = bpy.data.images.new('LIVERY_AO', size, size, alpha=False, float_buffer=False); img.generated_color = (1, 1, 1, 1)
mats = [m for m in bpy.data.materials if m.name.startswith('EMB120_LiveryGloss') or m.name.startswith('EMB120_LiveryNacelle')]
for m in mats:
    n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; m.node_tree.nodes.active = n
bpy.ops.object.select_all(action='DESELECT'); obs = []
for ob in bpy.data.objects:
    if ob.type == 'MESH' and any(s.material in mats for s in ob.material_slots if s.material): ob.select_set(True); obs.append(ob)
bpy.context.view_layer.objects.active = obs[0]
print('baking', len(obs), 'objects at', size, 'px,', samples, 'samples')
sc.render.bake.margin = 6; sc.world = sc.world or bpy.data.worlds.new('W')
bpy.ops.object.bake(type='AO', use_clear=False, margin=6)   # the image starts white: what is not baked stays unshaded, and chart edges blend into white, not black
img.filepath_raw = out; img.file_format = 'PNG'; img.save(); print('wrote', out)
