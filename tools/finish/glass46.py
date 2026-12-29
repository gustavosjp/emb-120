"""Cockpit panes without a mirror on the side the pilots see: the simulator drew the panel, the wipers and the sky in them. Called by final.py for every model.
The sim has two kinds of reflection. ssrAttenuation 0 turns off the picture of the cockpit itself (Sim Update 6 on; the schemas of SDK 1.8.1 do not list it, the exporter writes it).
The one of the surroundings follows the red channel of the metal-rough-AO sheet: EMB120_PANE_COMP is red 0, rough 1 (times roughnessFactor), metal 0.
Rain, wiper mask and the panes seen from outside stay as they are.
Usage on models already made: python glass46.py <model>.gltf ..."""
import json, re, sys
SHEET = 'EMB120_PANE_COMP.PNG'


def nomirror(d):   # d: the glTF; returns how many panes were changed
    panes = [m for m in d['materials'] if re.fullmatch(r'EMB120_Wshield\w+_IN', m['name'])]
    if not panes: return 0
    im = next((i for i, x in enumerate(d['images']) if x.get('uri', '').endswith('/' + SHEET)), None)
    if im is None:
        base = next(x['uri'] for x in d['images'] if 'uri' in x); d['images'].append({'uri': base[:base.rfind('/') + 1] + SHEET}); im = len(d['images']) - 1
        d['textures'].append({**d['textures'][0], 'source': im})
    t = next(i for i, x in enumerate(d['textures']) if x['source'] == im)
    for m in panes:
        m['extensions']['ASOBO_material_windshield_v3'].update(ssrAttenuation=0.0, cubemapReflectionMasking=True)
        m['pbrMetallicRoughness']['metallicRoughnessTexture'] = {'index': t}; m['occlusionTexture'] = {'index': t}
    return len(panes)


if __name__ == '__main__':
    for f in sys.argv[1:]:
        with open(f, encoding='utf-8') as h: d = json.load(h)
        print(f, nomirror(d), 'panes')
        with open(f, 'w', encoding='utf-8', newline='') as h: json.dump(d, h, separators=(',', ':'))
