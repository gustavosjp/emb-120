# Replaces the dented Tripo rudder pedal meshes (LO_PEDAL_0..3) in _cockpit/blend/assembled.blend
# with crisp, symmetrical, beveled cast-aluminum EMB-120 rudder/toe-brake pedals.
# Usage: blender -b --python-exit-code 3 -P tools/cockpit/build_pedals.py
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import *
import bmesh
from mathutils import Vector, Matrix

bpy.ops.wm.open_mainfile(filepath=CK + 'blend/assembled.blend')

# Exact X centres matching the 4 rudder pedal stations in make-cockpit.mjs / assembled.blend
# (Captain L/R: +0.505, +0.315; First Officer L/R: -0.315, -0.505 in glTF/Blender X)
PEDAL_XS = [0.5048, 0.3148, -0.3152, -0.5052]
Y_PIVOT = -5.795   # matches steel crossbar in make-cockpit.mjs (A-frame x = 5.795)
Z_PIVOT = -0.510   # matches steel crossbar in make-cockpit.mjs (A-frame z = -0.510)
TILT_RAD = math.radians(-18.0)   # leans forward ~18 deg (ergonomic foot angle)

# Exact palette UV for ckSteel brushed aluminum ([0.28125, 0.34375] in glTF V-down -> 1-v in Blender)
pal_uv = (0.28125, 0.34375)

def add_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.0022):
    """Creates a clean beveled rectangular bar centered at (cx, cy, cz) with full size (sx, sy, sz)."""
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))
    verts = ret['verts']
    edges = list({e for v in verts for e in v.link_edges})
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)

def build_one_pedal(name, px):
    bm = bmesh.new()
    # Local pedal coordinates before tilt & world placement:
    #   x: lateral width (0.114 m total, -0.057..+0.057)
    #   y: thickness (-0.008..+0.008; +Y faces aft toward pilot's shoe)
    #   z: height along pedal face (0.000 at heel pivot .. +0.180 at top)
    W = 0.114
    H = 0.178
    T = 0.012
    bar = 0.013

    # 1. Outer frame: left rail, right rail, bottom heel bar, top toe-brake lip
    add_box(bm, -W / 2 + bar / 2, 0.0, H / 2, bar, T, H, 0.0024)
    add_box(bm, +W / 2 - bar / 2, 0.0, H / 2, bar, T, H, 0.0024)
    add_box(bm, 0.0, 0.0, bar / 2, W, T + 0.004, bar + 0.004, 0.0026)
    add_box(bm, 0.0, 0.002, H - bar / 2, W, T + 0.004, bar + 0.004, 0.0026)

    # 2. Central vertical rib + 3 horizontal rungs (creates crisp 2x4 structural grid)
    add_box(bm, 0.0, -0.001, H / 2, 0.011, T - 0.002, H - bar, 0.0018)
    for frac in (0.24, 0.46, 0.68, 0.85):
        add_box(bm, 0.0, -0.001, H * frac, W - bar, T - 0.002, 0.010, 0.0018)

    # 3. Anti-slip horizontal ridges along top toe-brake plate (facing +Y toward pilot)
    for z_r in (H - 0.005, H - 0.014, H * 0.85):
        add_box(bm, 0.0, T / 2 + 0.0025, z_r, W - 0.012, 0.004, 0.0035, 0.0008)

    # 4. Curved heel rest cup protruding aft (+Y) at the bottom of the pedal
    add_box(bm, 0.0, 0.018, 0.007, W + 0.004, 0.028, 0.012, 0.0032)
    add_box(bm, 0.0, 0.030, 0.015, W + 0.004, 0.008, 0.016, 0.0024)

    # 5. Rear clevis brackets connecting the pedal to the steel rudder crossbar at Y_PIVOT, Z_PIVOT
    for sx in (-0.036, 0.036):
        add_box(bm, sx, -0.024, 0.018, 0.010, 0.044, 0.026, 0.0016)
        add_box(bm, sx, -0.020, H * 0.52, 0.009, 0.034, 0.022, 0.0014)

    # Transform to world position (tilted ergonomically about the heel pivot)
    M = Matrix.Translation((px, Y_PIVOT + 0.022, Z_PIVOT - 0.012)) @ Matrix.Rotation(TILT_RAD, 4, 'X')
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    bmesh.ops.triangulate(bm, faces=bm.faces)

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    # Assign clean UV (single palette cell for brushed cast aluminum) and smooth-with-sharp-edges shading
    uv_layer = me.uv_layers.new(name='UVMap')
    uv_flat = [pal_uv[0], 1.0 - pal_uv[1]] * len(me.loops)
    uv_layer.data.foreach_set('uv', uv_flat)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(38))
    return me

# Remove old Tripo LO_PEDAL_* objects and create the 4 crisp procedural pedals
for o in list(bpy.data.objects):
    if o.name.startswith('LO_PEDAL'):
        bpy.data.objects.remove(o, do_unlink=True)

mat = bpy.data.materials.get('EMB120_CkSteel') or bpy.data.materials.get('EMB120_CkPaint')
for i, px in enumerate(PEDAL_XS):
    nm = f'LO_PEDAL_{i}'
    me = build_one_pedal(nm, px)
    if mat:
        me.materials.append(mat)
    ob = bpy.data.objects.new(nm, me)
    bpy.context.scene.collection.objects.link(ob)
    print(f'PEDAL {nm}: {len(me.polygons)} tris at x={px:+.4f}')

bpy.ops.wm.save_mainfile()
print('BUILD_PEDALS OK')
