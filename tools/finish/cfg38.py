"""Pilot's eye, the other cockpit cameras and the flood lights follow the panel. Reads src/pre38, writes the package sources."""
import re
DY,DZ=.081,-.274;F=3.28084;A='build/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/'
rd=lambda f:open('src/pre38/'+f,encoding='utf-8',newline='').read()
t=rd('cameras.cfg');m=re.search(r'eyepoint = ([-.\d]+), ([-.\d]+), ([-.\d]+)',t);z,x,y=map(float,m.groups())
t=t.replace(m.group(0),f'eyepoint = {z+DZ*F:.2f}, {x:g}, {y+DY*F:.2f}')
i=t.index('Title = "Overhead"');k=t.index('InitialXyz = ',i);e=t.index('\n',k);v=[float(q) for q in t[k+13:e].split(',')]
t=t[:k]+f'InitialXyz = {v[0]:g}, {v[1]-DY:.3f}, {v[2]-DZ:.3f}'+('\r' if t[e-1]=='\r' else '')+t[e:]   # the overhead panel did not move
open(A+'cameras.cfg','w',encoding='utf-8',newline='').write(t)
s=rd('systems.cfg');n=0
def r(m):
    global n;n+=1;return f'{m[1]}{float(m[2])+DZ*F:.2f}, {m[3]}, {float(m[4])+DY*F:.2f}{m[5]}'
s=re.sub(r'(LocalPosition:)([-.\d]+), ([-.\d]+), ([-.\d]+)(#[^\n]*EMB120_LIGHT_FLOOD)',r,s);assert n==2,n
open(A+'systems.cfg','w',encoding='utf-8',newline='').write(s);print('ok')
