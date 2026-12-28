# Bakes ambient occlusion per vertex of the landing gear, the wells and the oil tank -> tools/data/gear_ao.json, keyed by node name and the
# vertex's local glTF position (mm). apply-tripo-model.mjs turns it into vertex colours (COLOR_0): shade in the crevices, brake dust low on
# the gear, grime on the tank. Slow (Cycles), run by hand when those parts change: blender -b -P tools/bake-gear-ao.py -- <_preview/EMB120ER.gltf> <out.json>
import bpy, sys, json, re
a = sys.argv[sys.argv.index('--') + 1:]; src, out = a[0], a[1]
PAT = re.compile(r'^(GEAR_(MAIN|NOSE)_.*|GEAR_WELL_.*|OIL_TANK_[LR]_(CASE|YELLOW|BLUE))$')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
for ob in bpy.data.objects: ob.animation_data_clear()
for ob in list(bpy.data.objects):
    # the cowl and oil doors are shut in the authored pose: the tank is only ever seen with them open
    if any(k in ob.name for k in ('PROP_DISC', 'PROP_SLOW', 'CLICK', 'HITBOX')) or ob.name.startswith(('COWL_', 'OIL_DOOR_')): bpy.data.objects.remove(ob, do_unlink=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 128; sc.cycles.device = 'CPU'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind; prefs.get_devices()
            if any(d.type == kind for d in prefs.devices): [setattr(d, 'use', True) for d in prefs.devices]; sc.cycles.device = 'GPU'; break
        except Exception: pass
except Exception: pass
sc.render.bake.target = 'VERTEX_COLORS'
res = {}
targets = [ob for ob in bpy.data.objects if ob.type == 'MESH' and PAT.match(ob.name.split('.')[0])]
for ob in targets:
    me = ob.data
    if me.users > 1: ob.data = me = me.copy()
    ca = me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = ca
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.object.bake(type='AO'); front = [c.color[0] for c in ca.data]
    # some parts are built with their faces inwards (drawn double sided, so it does not show): baked as they are they came out black. Bake the other side too, keep the lighter
    me.flip_normals(); bpy.ops.object.bake(type='AO')
    res[ob.name.split('.')[0]] = [[round(v.co.x * 1000), round(v.co.z * 1000), round(-v.co.y * 1000), round(max(front[i], ca.data[i].color[0]), 3)] for i, v in enumerate(me.vertices)]
    print('baked', ob.name, len(me.vertices))
json.dump(res, open(out, 'w'), separators=(',', ':')); print('wrote', out, len(res), 'parts')
