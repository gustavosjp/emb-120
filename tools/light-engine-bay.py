# Second pass on the engine sides. The first one had 180 000 vertices a side, nearly all of them split by tiny pieces of the paint sheet, and the exterior went over the sim's vertex
# allowance (tools/make-lods.mjs). Here each side is photographed square from its open face: colour, relief and AO/roughness/metal become ONE piece of sheet, and the depth becomes the
# mesh, a fine grid that lib/engine-scan.mjs (loadRelief, thin) thins out where it is flat. Goes to tools/data/engine/relief.    blender -b -P tools/light-engine-bay.py -- <left|right> <out folder>
import bpy, sys, os, numpy as np
a = sys.argv[sys.argv.index('--') + 1:]; side, out = a[0], os.path.abspath(a[1]); k = side[0]; here = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'engine'); os.makedirs(out, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.preferences.addon_enable(module='cycles'); bpy.ops.import_scene.gltf(filepath=os.path.join(here, f'bay_{side}.glb'))
S = next(o for o in bpy.data.objects if o.type == 'MESH'); bpy.context.view_layer.objects.active = S; S.select_set(True); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
P = np.empty(len(S.data.vertices) * 3, np.float32); S.data.vertices.foreach_get('co', P); P = P.reshape(-1, 3)   # x along the engine, -y the open side, z up
used = np.unique(np.fromiter((v for p in S.data.polygons for v in p.vertices), np.int64)); lo, hi = P[used].min(0), P[used].max(0); W, H = hi[0] - lo[0], hi[2] - lo[2]
m = bpy.data.materials.new('S'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial')
def tex(name, color): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(here, name)); t.image.colorspace_settings.name = 'sRGB' if color else 'Non-Color'; return t
em = nt.nodes.new('ShaderNodeEmission'); nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(tex(f'engine_{k}_norm.png', False).outputs[0], nm.inputs['Color'])
al, co = tex(f'engine_{k}.png', True), tex(f'engine_{k}_comp.png', False)
ma = nt.nodes.new('ShaderNodeVectorMath'); ma.operation = 'MULTIPLY_ADD'; ma.inputs[1].default_value = (.5, .5, .5); ma.inputs[2].default_value = (.5, .5, .5); nt.links.new(nm.outputs[0], ma.inputs[0])
geo = nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(em.outputs[0], o.inputs[0]); S.data.materials.clear(); S.data.materials.append(m)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences
for t in ('OPTIX', 'CUDA'):
    try: pr.compute_device_type = t; break
    except Exception: pass
pr.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in pr.devices]; sc.cycles.device = 'GPU'; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0
c = bpy.data.objects.new('C', bpy.data.cameras.new('C')); sc.collection.objects.link(c); sc.camera = c; c.data.type = 'ORTHO'; c.data.sensor_fit = 'HORIZONTAL'; c.data.ortho_scale = W; c.location = ((lo[0] + hi[0]) / 2, lo[1] - 1, (lo[2] + hi[2]) / 2); c.rotation_euler = (np.pi / 2, 0, 0); c.data.clip_end = 5
sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.render.film_transparent = True
def shot(src, wide, tall, samples, width=1.5):
    for l in list(em.inputs[0].links): nt.links.remove(l)
    nt.links.new(src, em.inputs[0]); sc.render.resolution_x, sc.render.resolution_y = wide, tall; sc.render.resolution_percentage = 100; sc.render.pixel_aspect_x = 1; sc.render.pixel_aspect_y = (H / tall) / (W / wide)
    if sc.render.pixel_aspect_y < 1: sc.render.pixel_aspect_x = 1 / sc.render.pixel_aspect_y; sc.render.pixel_aspect_y = 1
    sc.cycles.samples = samples; sc.cycles.filter_width = width; sc.render.filepath = os.path.join(out, f'tmp_{side}.exr'); bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(sc.render.filepath); i.colorspace_settings.name = 'Non-Color'; q = np.empty(wide * tall * 4, np.float32); i.pixels.foreach_get(q); bpy.data.images.remove(i); return q.reshape(tall, wide, 4)[::-1]
def grow(q):   # air takes the colour of what is beside it
    v, w = q[..., :3].copy(), q[..., 3:].copy()
    for n in range(24):
        if (w > .5).all(): break
        s = sum(np.roll(v * w, d, ax) for d in (1, -1) for ax in (0, 1)); t = sum(np.roll(w, d, ax) for d in (1, -1) for ax in (0, 1)); f = (w <= .5) & (t > 0); v = np.where(f, s / np.maximum(t, 1e-6), v); w = np.where(f, 1, w)
    return v
def save(name, v, srgb=False):
    v = np.clip(v, 0, 1); v = np.where(v < .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055) if srgb else v; h, l = v.shape[:2]
    i = bpy.data.images.new(name, l, h); i.colorspace_settings.name = 'Non-Color'; i.pixels.foreach_set(np.concatenate([v, np.ones((h, l, 1))], -1)[::-1].astype(np.float32).ravel()); i.filepath_raw = os.path.join(out, name); i.file_format = 'PNG'; i.save()
save(f'engine_{k}.png', grow(shot(al.outputs[0], 4096, 2048, 8)), True); save(f'engine_{k}_comp.png', grow(shot(co.outputs[0], 2048, 1024, 8)))
n = grow(shot(ma.outputs[0], 4096, 2048, 8)) * 2 - 1   # world axes: x right, z up, -y towards the eye
n = np.stack([n[..., 0], n[..., 2], np.maximum(-n[..., 1], .15)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); save(f'engine_{k}_norm.png', n * .5 + .5); n[..., 1] *= -1; save(f'engine_{k}_norm_dx.png', n * .5 + .5)
gw, gh = 1280, 640; d = shot(geo.outputs['Position'], gw, gh, 1, .01); depth = np.where(d[..., 3] > .5, d[..., 1], np.nan).astype(np.float32)   # y of the first surface
depth.tofile(os.path.join(out, f'depth_{side}.f32')); open(os.path.join(out, f'depth_{side}.json'), 'w').write(repr(dict(w=gw, h=gh, x0=float(lo[0]), x1=float(hi[0]), y0=float(lo[2]), y1=float(hi[2]))).replace("'", '"')); os.remove(os.path.join(out, f'tmp_{side}.exr')); print('DONE', side, W, H, float(np.isnan(depth).mean()))
