"""The dome light and the black map light shine from where the pieces now are (model metres -> feet; z_ft=(z-8.536)*3.28084). Runs after cfg38.py."""
import re
F=3.28084;A='build/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/systems.cfg';s=open(A,encoding='utf-8',newline='').read()
for i,(sg,x,y,z,fx) in {14:(-1,.486,.885,4.415,'DOME'),15:(1,.486,.885,4.415,'DOME'),21:(-1,.409,.892,5.042,'MAP'),24:(1,.409,.892,5.042,'MAP')}.items():
    s,n=re.subn(rf'(lightdef\.{i} = [^\n]*LocalPosition:)[-.\d]+, [-.\d]+, [-.\d]+(#[^\n]*EMB120_LIGHT_{fx})',lambda m:f'{m[1]}{(z-8.536)*F:.2f}, {sg*x*F:.2f}, {y*F:.2f}{m[2]}',s);assert n==1,i
open(A,'w',encoding='utf-8',newline='').write(s);print('lights ok')
