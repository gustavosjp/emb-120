"""The liveries as options of the aircraft selection: python tools/liveries/build.py <aircraft folder> [--sheets | --no-sheets]
For each livery of assets/livery/liveries.json: a [FLTSIM.n] in aircraft.cfg and a folder texture.<id> with what changes: the paint, the registration on the panel, the pictures.
Everything else comes from the folder texture (texture.cfg). --sheets: only the paints that are missing or older than their drawing (they are not kept in git)."""
import json, os, re, shutil, sys, unicodedata
import numpy as np
from PIL import Image
from compose import compose, gloss, load, load_base, plate
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..'); L = ROOT + '/assets/livery'; AC = os.path.abspath(sys.argv[1]); OPT = sys.argv[2:]
LIST = [v for v in json.load(open(L + '/liveries.json', encoding='utf-8')) if not v.get('kit')]
plain = lambda t: unicodedata.normalize('NFD', t).encode('ascii', 'ignore').decode()   # as the rest of aircraft.cfg
def text(p, s): open(p, 'w', encoding='utf-8', newline='\n').write(s)
def config(p, slot): text(p + '.xml', f'<BitmapConfiguration>\n    <BitmapSlot>MTL_BITMAP_{slot}</BitmapSlot>\n    <UserFlags Type="_DEFAULT">QUALITYHIGH</UserFlags>\n</BitmapConfiguration>\n')
def plates(T, reg):
    for n, im in zip(('ALBD', 'EMIS'), plate(reg)): p = f'{T}/EMB120_PLATE_{n}.PNG'; im.save(p); config(p, 'DECAL0' if n == 'ALBD' else 'EMISSIVE')
if __name__ == '__main__' and '--sheets' not in OPT:
    p = AC + '/aircraft.cfg'; crlf = b'\r\n' in open(p, 'rb').read(); s = open(p, encoding='utf-8').read(); s = re.split(r'\n\[FLTSIM\.1\]', s)[0].rstrip('\n') + '\n'; first = '[FLTSIM.0]' + s.split('[FLTSIM.0]')[1]
    def put(sec, **k):
        for a, b in k.items(): sec, n = re.subn(rf'(?m)^{a} = .*$', lambda _: f'{a} = "{b}"', sec); assert n == 1, a
        return sec
    base = re.search(r'(?m)^title = "(.*)"$', first).group(1)
    for n, v in enumerate(LIST, 1):
        s += '\n' + put(first, title=f'{base} {v.get("title", v["reg"])}', texture=v['id'], ui_variation=plain(f'{v["name"]} ({v["reg"]})'), atc_id=v['reg'], atc_airline=v['airline']).replace('[FLTSIM.0]', f'[FLTSIM.{n}]').rstrip('\n') + f'\nicao_airline = "{v["icao"]}"\n'
        T = f'{AC}/texture.{v["id"]}'; os.makedirs(T, exist_ok=True); text(T + '/texture.cfg', '[fltsim]\nfallback.1=..\\texture\n'); plates(T, v['reg'])
        for f in os.listdir(f'{L}/thumbs/{v["id"]}') if os.path.isdir(f'{L}/thumbs/{v["id"]}') else (): shutil.copy(f'{L}/thumbs/{v["id"]}/{f}', T)
    text(p, s.replace('\n', '\r\n') if crlf else s); plates(AC + '/texture', re.search(r'(?m)^atc_id = "(.*)"$', first).group(1)); print(len(LIST), 'liveries in aircraft.cfg')
def sheet(id):
    m = gloss(id); T = f'{AC}/texture.{id}/EMB120_LIVERY_COMP.PNG'
    if m is not None: Image.fromarray(m).save(T, 'PNG', compress_level=3); config(T, 'METAL_ROUGH_AO')
    Image.fromarray(compose(load(f'{L}/paint/{id}.png', 8192, 'RGB'), load_base())).save(p := f'{AC}/texture.{id}/EMB120_LIVERY.PNG.tmp', 'PNG', compress_level=3); os.replace(p, p[:-4]); return id
if __name__ == '__main__' and '--no-sheets' not in OPT:
    todo = []
    for v in LIST:
        a, b = f'{L}/paint/{v["id"]}.png', f'{AC}/texture.{v["id"]}/EMB120_LIVERY.PNG'; os.makedirs(os.path.dirname(b), exist_ok=True); config(b, 'DECAL0')
        if not (os.path.exists(b) and os.path.getmtime(b) > max(map(os.path.getmtime, (a, ROOT + '/docs/paintkit/base.png')))): todo.append(v['id'])
    if todo:   # three at a time: each needs about 1 GB of memory
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(3) as X:
            for id in X.map(sheet, todo): print('sheet', id, flush=True)
