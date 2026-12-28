"""The airplane without any airline's paint, as the finishing steps leave it: joints, boots, doors, dirt, openings of the windows.
Every livery of tools/liveries and the paintkit are laid over it. Needs one finished run of gerar.ps1 (build/finish).
Usage: python tools/liveries/make-base.py [folder of a finished run, default build/finish]     writes docs/paintkit/base.png (8192, RGBA)"""
import os, shutil, subprocess, sys
ROOT = os.path.abspath(os.path.dirname(os.path.abspath(__file__)) + '/../..'); W = ROOT + '/build/blank'
FIN = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else ROOT + '/build/finish')
if os.path.exists(W): shutil.rmtree(W)
B = W + '/base/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER'
for d in (B + '/texture', W + '/finish/src/pre33', W + '/finish/pkg', W + '/finish/texture'): os.makedirs(d)
subprocess.run(['node', ROOT + '/tools/generate-livery.mjs', W + '/sim', W + '/prev', '--blank'], check=True)
os.replace(W + '/prev/livery.png', B + '/texture/EMB120_LIVERY.PNG')
F = W + '/finish'; T = ROOT + '/tools/finish/'
for f in ('LIVERY_DUST.png', 'LIVERY_MUL.png'): shutil.copy(T + 'data/' + f, F + '/src')
shutil.copy(T + 'gl.py', F)
for e in ('gltf', 'bin'): shutil.copy(f'{FIN}/src/e1.{e}', F + '/src'); shutil.copy(f'{FIN}/pkg/EMB120ER.{e}', F + '/pkg')
shutil.copy(FIN + '/src/pre33/EMB120_LIVERY_COMP.PNG', F + '/src/pre33')
def step(name, a, b):   # the same step as for the airplane, on the colour sheet only: relief and gloss are the same for every livery
    s = open(T + name + '.py', encoding='utf-8').read(); assert s.count(a) == 1, name
    s = s[:s.index(a)] if b is None else s.replace(a, b)
    open(f'{F}/{name}.py', 'w', encoding='utf-8').write(s)
    r = subprocess.run([sys.executable, name + '.py'], cwd=F, env={**os.environ, 'PYTHONUTF8': '1'}); assert not r.returncode, name
step('alpha', "for k in('COMP','NORM'):", None)
step('windows', "for nme in('','_COMP','_NORM'):", "for nme in('',):")
shutil.copy(F + '/texture/EMB120_LIVERY.PNG', F + '/src/pre33')
step('clean', "for t in('','_COMP','_NORM'):", "for t in('',):")
os.makedirs(ROOT + '/docs/paintkit', exist_ok=True); shutil.move(F + '/texture/EMB120_LIVERY.PNG', ROOT + '/docs/paintkit/base.png')
shutil.rmtree(W); print('docs/paintkit/base.png', os.path.getsize(ROOT + '/docs/paintkit/base.png') >> 20, 'MB')
