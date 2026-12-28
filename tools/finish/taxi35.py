"""0.8.35 taxi lights only shine with the nose gear down; the switch stays where the pilot left it. The beam stays off the nose skin. Run after fwd35.py. Can be run again."""
import re
A='build/PackageSources/emb120-brasilia/';AC=A+'SimObjects/Airplanes/EMB120ER/'
CODE='(A:GEAR CENTER POSITION, percent) 95 &gt; if{ 100 } els{ 0 } sp0 (A:LIGHT POTENTIOMETER:38, percent) l0 - abs 1 &gt; if{ l0 38 (&gt;K:2:LIGHT_POTENTIOMETER_SET) }'
f='pkg/EMB120ER.xml'
s=open(f,encoding='utf-8',newline='').read()
s,n=re.subn(r'(<Component ID="Lens_TAXI_[LR]".*?<EMISSIVE_CODE>)[^<]*',r'\1(A:LIGHT TAXI ON, bool) (A:GEAR CENTER POSITION, percent) 95 &gt; and',s,flags=re.S);assert n==2,n
if 'ID="TaxiGearGate"' not in s:
    a=s.index('<Component ID="Lens_TAXI_L"');a=s.rindex('\n',0,a)+1;nl='\r\n' if '\r\n' in s else '\n'
    s=s[:a]+nl.join(['\t\t<Component ID="TaxiGearGate">','\t\t\t<UseTemplate Name="ASOBO_GT_Update">','\t\t\t\t<FREQUENCY>4</FREQUENCY>','\t\t\t\t<UPDATE_CODE>'+CODE+'</UPDATE_CODE>','\t\t\t</UseTemplate>','\t\t</Component>',''])+s[a:]
open(f,'w',encoding='utf-8',newline='').write(s)
f='pkg/EMB120ER_INTERIOR.xml';s=open(f,encoding='utf-8',newline='').read()
if 'POTENTIOMETER:38' not in s:
    k='\t\t\t\t\t(A:LIGHT POTENTIOMETER:31, percent)';assert s.count(k)==1;nl='\r\n' if '\r\n' in s else '\n';s=s.replace(k,'\t\t\t\t\t'+CODE+nl+k)
open(f,'w',encoding='utf-8',newline='').write(s)
f=AC+'systems.cfg';s=open(f,encoding='utf-8',newline='').read()
s,a=re.subn(r'LocalRotation:[\d.]+,0,(-?)\d+#EffectFile:EMB120_LIGHT_TAXI#PotentiometerIndex:\d+',r'LocalRotation:6,0,\g<1>9#EffectFile:EMB120_LIGHT_TAXI#PotentiometerIndex:38',s);assert a==2
open(f,'w',encoding='utf-8',newline='').write(s)
f=A+'effects/EMB120_LIGHT_TAXI.fx';s=open(f,newline='').read();s,a=re.subn(r'(?m)^SpotOuter=[^\r\n]*','SpotOuter=32',s);assert a==1;open(f,'w',newline='').write(s);print('ok')
