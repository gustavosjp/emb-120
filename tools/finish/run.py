"""Finishing of the airplane: takes the base made by the generators (build/base) to the current version and writes PackageSources.
Called by gerar.ps1. Works in build/finish, on copies of the scripts and of data/; every step reads what the step before it left there.
Usage: python tools/finish/run.py [--from <step>]     --from goes on from a step of the last run, for example --from win36"""
import glob, json, os, shutil, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(HERE + '/../..'); W = ROOT + '/build/finish'
PKG = 'PackageSources/emb120-brasilia'; AC = PKG + '/SimObjects/Airplanes/EMB120ER'; BASE = ROOT + '/build/base/' + AC
EXT, INT, LODS = 'pkg/EMB120ER', 'pkg/EMB120ER_INTERIOR', [f'build/lodout/EMB120ER_LOD{i}' for i in (1, 2, 3)]


def retry(f):   # Windows sometimes holds a file for a moment (virus scanner, indexer)
    for k in range(20):
        try: return f()
        except OSError:
            if k == 19: raise
            time.sleep(.5)


def cp(files, dst):
    for f in [files] if isinstance(files, str) else files:
        m = glob.glob(f); assert m, f + ' is missing'
        for x in m: retry(lambda: shutil.copy(x, dst))


def keep(name, *models, xml=False):   # the copy a later step reads
    d = f'src/{name}/'; os.makedirs(d, exist_ok=True)
    for m in models: cp([m + '.gltf', m + '.bin'] + ([m + '.xml'] if xml else []), d)


def tool(name, *args):
    subprocess.run(['node', f'{ROOT}/tools/{name}.mjs', *[os.path.abspath(a) for a in args]], check=True, stdout=subprocess.DEVNULL)


def start():
    if os.path.exists(W): retry(lambda: shutil.rmtree(W))
    for d in ('src', 'pkg', 'build/lod', 'build/lodout'): os.makedirs(f'{W}/{d}')
    os.chdir(W); cp(HERE + '/*.py', '.')
    for f in os.listdir(HERE + '/data'):
        p = f'{HERE}/data/{f}'
        if os.path.isdir(p): shutil.copytree(p, f)
        else: cp(p, '.' if f == 'norelief.json' else 'src')
    shutil.copytree(f'{ROOT}/build/base/PackageSources', 'build/PackageSources')
    for m in ('EMB120ER', 'EMB120ER_INTERIOR'): cp(f'{BASE}/model/{m}.[gb]*', 'src')
    for t in ('PALETTE', 'DECALS', 'DOOR', 'EXT', 'STOW', 'PROPBLUR', 'COCKPIT_EMIS'): cp(f'{BASE}/texture/EMB120_{t}.PNG', 'texture')


def first():   # patched models are the start of the outside (e0) and of the cockpit (i0)
    for e in ('gltf', 'bin'): cp(f'{EXT}.{e}', f'src/e0.{e}'); cp(f'{INT}.{e}', f'src/i0.{e}')


def lods():   # models for the distance, cut from the new outside; the frozen cockpit in them is taken fresh from the base
    cp('pkg/*', f'build/{AC}/model')
    with open(EXT + '.gltf', encoding='utf-8') as f: d = json.load(f)
    for n in d['nodes']:
        if n['name'].startswith('CKPROXY'):
            n['name'] = 'X' + n['name']; n.get('extensions', {}).get('ASOBO_unique_id', {}).update(id=n['name'])
    with open('build/lod/EMB120ER.gltf', 'w', encoding='utf-8') as f: json.dump(d, f, separators=(',', ':'))
    cp([EXT + '.bin', f'{BASE}/model/EMB120ER_INTERIOR_LOD1.*'], 'build/lod')
    tool('add-cockpit-proxy', 'build/lod/EMB120ER.gltf', 'build/lod/EMB120ER_INTERIOR_LOD1.gltf'); tool('make-lods', 'build/lod', 'build/lodout')


def dirty(): os.makedirs('src/pre33'); cp([f'texture/EMB120_{t}.PNG' for t in ('LIVERY*', 'COCKPIT_ALBD', 'COCKPIT_COMP', 'PARTS_ALBD', 'PARTS_COMP')], 'src/pre33')
def cfgs(): cp([f'build/{AC}/cameras.cfg', f'build/{AC}/systems.cfg'], 'src/pre38')
def outside(): keep('pre39', EXT, INT, *LODS); cp('texture/EMB120_PARTS_*.PNG', 'src/pre39')
def before40(): keep('pre40', EXT); cp([f'build/{AC}/systems.cfg', f'build/{PKG}/effects/EMB120_LIGHT_LOGO.fx'], 'src/pre40')
def before41(): keep('pre41', INT); cp([f'texture/EMB120_COCKPIT_{t}.PNG' for t in ('ALBD', 'COMP', 'EMIS')], 'src/pre41')
def fresh(mark):   # false once the step after it has run: its start is already kept, and --from can go through it again
    with open(INT + '.gltf', encoding='utf-8') as f: return mark not in f.read()
def before42():
    if fresh('KIT_CHP'): keep('pre42', INT, xml=True); keep('pre42', EXT, xml=True)
def voices():   # the sound list as it was before the TCAS voices, so this part can be run again
    x = f'build/{AC}/sound/sound.xml'
    if os.path.exists('src/pre43.xml'): cp('src/pre43.xml', x)
    else: cp(x, 'src/pre43.xml')
def before48():
    if fresh('EMB120_CkPlasticFine'): keep('pre48', INT); cp([f'texture/EMB120_{t}.PNG' for t in ('PALETTE', 'PARTS_ALBD', 'PARTS_COMP', 'COCKPIT_ALBD')], 'src/pre48')
def before49():
    if fresh('EMB120_CkLevers'): keep('pre49', INT, xml=True); cp([f'texture/EMB120_{t}.PNG' for t in ('COCKPIT_ALBD', 'COCKPIT_COMP', 'COCKPIT_NORM', 'COCKPIT_EMIS', 'KIT_ALBD', 'KIT_EMIS')], 'src/pre49')
def before50():
    if fresh('CK_FOOTWELL'): keep('pre50', INT, xml=True)
def before51():
    if fresh('EMB120_CkHood'): keep('pre51', INT); cp([f'texture/EMB120_{t}.PNG' for t in ('COCKPIT_ALBD', 'KIT_ALBD', 'PARTS_ALBD', 'LEVERS_ALBD', 'COCKPIT_COMP', 'COCKPIT_NORM', 'PARTS_COMP', 'PARTS_NORM', 'KIT_COMP', 'LEVERS_COMP', 'LEVERS_NORM')], 'src/pre51')
    os.makedirs('src/gray51', exist_ok=True)
def names(): os.makedirs('src/pre39c'); cp('pkg/*.xml', 'src/pre39c')


SLOTS = {'DGRAIN_NORM': 'DETAILNORMAL', 'DPAINT_NORM': 'DETAILNORMAL', 'SCRATCH_NORM': 'SCRATCHESNORMAL', 'WEAR_ALBD': 'DIRTOVERLAY',
         'WEAR_COMP': 'DIRTOVERLAY_METAL_ROUGH_AO', 'WIPER': 'WIPERMASK', 'WSHIELD': 'DETAILDIFFUSE'}   # sheets with a slot of their own in the materials


def pack():
    """models with the ids the compiler asks for, behaviors and textures into the package sources"""
    M = f'build/{AC}/model/'; run('slim'); run('final', 'build/slim', M + 'EMB120ER')
    with open(M + 'EMB120ER.gltf', encoding='utf-8') as f: s = f.read()
    with open(M + 'EMB120ER.gltf', 'w', encoding='utf-8', newline='') as f: f.write(s.replace('"uri":"slim.bin"', '"uri":"EMB120ER.bin"'))
    if os.path.exists(M + 'slim.bin'): os.remove(M + 'slim.bin')
    for m in [INT, *LODS]: run('final', m, M + os.path.basename(m))
    cp('pkg/*.xml', M); T = f'build/{AC}/texture/'; cp('texture/*', T)
    for p in glob.glob(T + 'EMB120_*.PNG'):   # how the compiler has to treat each sheet
        if not os.path.exists(p + '.xml'):
            n = os.path.basename(p)[7:-4]; s = SLOTS.get(n) or 'NORMAL' if n in SLOTS or '_NORM' in p else 'METAL_ROUGH_AO' if '_COMP' in p else 'EMISSIVE' if '_EMIS' in p else 'DECAL0'
            with open(p + '.xml', 'w', newline='\n') as f: f.write(f'<BitmapConfiguration>\n    <BitmapSlot>MTL_BITMAP_{s}</BitmapSlot>\n    <UserFlags Type="_DEFAULT">QUALITYHIGH</UserFlags>\n</BitmapConfiguration>\n')


def struts(): run('strut47', *[f'build/{AC}/model/EMB120ER{x}' for x in ('', '_LOD1', '_LOD2', '_LOD3')])


def aft(): run('aft52', *[f'build/{AC}/model/EMB120ER{x}' for x in ('', '_LOD1', '_LOD2', '_LOD3')])


def func(): run('func53', f'build/{AC}/model')


def liveries():   # [FLTSIM.n], folders texture.<id>; their paints are big and go straight to PackageSources
    subprocess.run([sys.executable, ROOT + '/tools/liveries/build.py', f'build/{AC}', '--no-sheets'], check=True)


def sheets(): subprocess.run([sys.executable, ROOT + '/tools/liveries/build.py', f'{ROOT}/{AC}', '--sheets'], check=True)


def deliver():
    new = f'{W}/build/{PKG}'; dst = f'{ROOT}/{PKG}'; seen = set(); n = 0
    for r, _, fs in os.walk(new):
        for f in fs:
            a = os.path.join(r, f); k = os.path.relpath(a, new); b = os.path.join(dst, k); seen.add(k); x = open(a, 'rb').read()
            if os.path.exists(b) and open(b, 'rb').read() == x: continue
            os.makedirs(os.path.dirname(b), exist_ok=True); retry(lambda: shutil.copy(a, b)); n += 1; print('  changed', k)
    for r, _, fs in os.walk(dst):
        for f in fs:
            k = os.path.relpath(os.path.join(r, f), dst)
            if k not in seen and not ('texture.' in k and f.startswith('EMB120_LIVERY.PNG') and os.path.isdir(os.path.dirname(f'{new}/{k}'))): retry(lambda: os.remove(os.path.join(dst, k))); n += 1; print('  removed', k)
    print(f'PackageSources: {len(seen)} files, {n} changed')


STEPS = [
    start,
    # textures and materials
    'alpha', 'ckmix PARTS COCKPIT', 'patch_ext', 'patch_ck', first, 'bays tex', 'windows', 'lights', 'seats', 'sdk', 'clicks', 'fx', lods,
    dirty, 'clean', 'bright COCKPIT', 'bright PARTS', 'aural33', 'startsnd',
    # beacons, cabin windows, overhead switches, landing and taxi lights
    'beacon', 'beacon34', 'winmove', 'ohcol', 'beacon35', 'fwd35', 'taxi35',
    # cockpit windows, captain's side, position of the panel
    'win36', lambda: keep('pre37', INT, xml=True), 'left37', lambda: keep('pre38', INT, xml=True), 'pos38', cfgs, 'proxy38', 'cfg38',
    # side windows, posts, ceiling, map key, test switch
    'cfg39', outside, 'warp39', 'tex39', 'side39', names, 'mapkey', 'testsw',
    # 0.8.40: rain, logo lights, engine loops
    before40, 'ext40', 'engsnd40',
    # autopilot panel of the pedestal, go-around switches
    before41, 'appanel',
    # 0.8.41 and 0.8.42 (vertical speed with traffic, TCAS panel and voices): every key and knob moves, solid panels, floor of the emergency compartment, rain, cabin windows
    before42, 'press41', 'kit42', 'ext41', voices, 'tcas43',
    # the captain's tablet
    'efb44',
    # 0.9.1: liveries, with the registration of each one on the panel
    'plate45',
    # 0.9.4: LOW SPEED ALARM box in front of the windshield post
    'lowspd46',
    # pilots' seats after the real ones, a surface of its own for each material of the cockpit
    before48, 'real48 src/pre48/EMB120ER_INTERIOR pkg/EMB120ER_INTERIOR src/pre48 texture',
    # control stand after the real one: levers, gust lock, fuel cut-off stop, flap sector, quadrant, POWER PLANT buttons
    before49, 'lever49 src/pre49/EMB120ER_INTERIOR pkg/EMB120ER_INTERIOR src/pre49 texture',
    # foot wells, glareshield
    before50, 'low50 src/pre50/EMB120ER_INTERIOR pkg/EMB120ER_INTERIOR texture',
    # one gray for the whole cockpit, overhead and breakers included; matt coaming, retainer strip over the windshields
    before51, 'gray51 src/pre51/EMB120ER_INTERIOR pkg/EMB120ER_INTERIOR src/pre51 src/gray51', 'hires51 src/gray51 src/pre51 texture', 'knobs51 pkg/EMB120ER_INTERIOR pkg/EMB120ER_INTERIOR texture', pack,
    # shock struts that move, on the packed models
    struts,
    # tail, hull, joints and wing tips from the wing aft, after photos of the real one
    aft,
    # what was only drawn: elevator trim wheels, emergency lights, yoke clocks, ELT, trim tabs
    func, liveries, deliver, sheets,
]


def run(name, *args):
    r = subprocess.run([sys.executable, name + '.py', *args], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env={**os.environ, 'PYTHONUTF8': '1'}, encoding='utf-8', errors='replace')
    with open('log.txt', 'a', encoding='utf-8') as f: f.write(f'== {name} {" ".join(args)}\n{r.stdout}\n')
    if r.returncode: print('\n'.join(r.stdout.splitlines()[-15:])); sys.exit(f'{name}.py failed; everything it printed is in build/finish/log.txt')


if __name__ == '__main__':
    first_ = 0
    if '--from' in sys.argv:
        k = sys.argv[sys.argv.index('--from') + 1]; m = [i for i, s in enumerate(STEPS) if (s.split()[0] if isinstance(s, str) else s.__name__) == k]
        if not m: sys.exit('no step called ' + k)
        first_ = m[0]; os.chdir(W); cp(HERE + '/*.py', '.')
    t0 = time.time()
    for i, s in enumerate(STEPS[first_:], first_ + 1):
        n = s if isinstance(s, str) else s.__name__.replace('<lambda>', 'copy'); print(f'[{i}/{len(STEPS)}] {n}', flush=True)
        run(*s.split()) if isinstance(s, str) else s()
    print(f'done in {(time.time() - t0) / 60:.0f} min')
