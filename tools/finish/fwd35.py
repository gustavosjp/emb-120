"""0.8.35 landing and taxi lights reach further: the beams pointed at the ground right in front of the nose. Can be run again."""
import re
A='build/PackageSources/emb120-brasilia/'
def fx(nm,**k):
    f=A+f'effects/{nm}.fx';s=open(f,newline='').read()
    for a,b in k.items():
        s,c=re.subn(rf'(?m)^{a}=[^\r\n]*',f'{a}={b}',s);assert c==1,(nm,a,c)
    open(f,'w',newline='').write(s)
fx('EMB120_LIGHT_LANDING',Range=2500,Intensity=800000,SpotInner=5,SpotOuter=18,Volumetric=0.15)
fx('EMB120_LIGHT_TAXI',Range=1000,Intensity=120000,SpotInner=14,SpotOuter=54,Volumetric=0.1)
f=A+'SimObjects/Airplanes/EMB120ER/systems.cfg';s=open(f,encoding='utf-8',newline='').read()
s,a=re.subn(r'LocalRotation:[\d.]+,0,0#EffectFile:EMB120_LIGHT_LANDING','LocalRotation:1,0,0#EffectFile:EMB120_LIGHT_LANDING',s)
s,b=re.subn(r'LocalRotation:[\d.]+,0,(-?4)#EffectFile:EMB120_LIGHT_TAXI',r'LocalRotation:2,0,\1#EffectFile:EMB120_LIGHT_TAXI',s)
assert a==2 and b==2;open(f,'w',encoding='utf-8',newline='').write(s);print('ok')
