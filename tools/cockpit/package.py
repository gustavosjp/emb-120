# Turns the baked cockpit into package sources (assets/cockpit/{model,texture}): image paths of the sim, normal maps with the green
# channel flipped (the models declare the DirectX convention, Blender bakes OpenGL). gerar.ps1 copies the result.
import json, os, shutil
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
P = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../_cockpit')); D = os.path.abspath(P + '/../assets/cockpit'); used = set()
for d in ('model', 'texture'): shutil.rmtree(f'{D}/{d}', ignore_errors=True); os.makedirs(f'{D}/{d}')
for n in ('EMB120ER_INTERIOR', 'EMB120ER_INTERIOR_LOD1'):
    g = json.load(open(f'{P}/out/{n}.gltf', encoding='utf8'))
    for i in g['images']: b = os.path.basename(i['uri'])[:-4]; used.add(b); i['uri'] = f'../texture/{b}.PNG'
    json.dump(g, open(f'{D}/model/{n}.gltf', 'w', encoding='utf8'), separators=(',', ':')); shutil.copyfile(f'{P}/out/{n}.bin', f'{D}/model/{n}.bin')
for b in sorted(used - {'EMB120_PALETTE'}):
    i = Image.open(f'{P}/textures/{b}.png').convert('RGB')
    if b.endswith('_NORM'): a = np.array(i); a[..., 1] = 255 - a[..., 1]; i = Image.fromarray(a)
    i.save(f'{D}/texture/{b}.PNG', compress_level=4); print(b, i.size)
