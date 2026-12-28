"""Engine start heard outside, rebuilt from measurements (band levels and tones; nothing copied). Whine follows N1: 970 Hz at light-off, 3,360 Hz at idle; steady hiss about 2 kHz."""
import re,wave,numpy as np
S='build/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/sound/';R=44100;rng=np.random.default_rng(120013);T=8;n=T*R;t=np.arange(n)/R
IDLE=[-67,-61,-57,-49,-60,-48,-58,-50,-50,-50,-45,-42,-42,-43,-41,-46,-49,-51,-41,-36,-34,-36,-38,-43,-41,-39,-41,-43,-46,-48]
SPOOL=[-57,-52,-52,-41,-52,-51,-51,-50,-47,-50,-49,-48,-51,-53,-54,-55,-59,-60,-56,-52,-44,-45,-51,-54,-54,-57,-63,-66,-70,-73]
ed=30*2**(np.arange(31)*.3);cen=np.sqrt(ed[1:]*ed[:-1]);q=np.fft.rfftfreq(n,1/R)
def bed(lv):   # periodic noise with those band levels: no seam
    d=np.array(lv)-10*np.log10(np.diff(ed));a=10**(np.interp(np.log(np.maximum(q,1)),np.log(cen),d)/20);a[q<35]=0;a*=np.clip((16500-q)/2500,0,1);return np.fft.irfft(a*np.exp(2j*np.pi*rng.random(len(q))),n)
wob=lambda:sum(rng.random()*np.sin(2*np.pi*k*t/T+rng.random()*6.3) for k in range(1,9))/4
def tone(f,dev):ph=2*np.pi*round(f*T)/T*t+dev*f*np.array(np.cumsum((w:=wob())-w.mean()))*2*np.pi/R;return np.sin(ph)*(1+.18*wob())
def save(f,x,rms):
    x=x*rms/np.sqrt((x**2).mean());x=np.tanh(x*1.1)/1.1;print(f,'peak %.2f rms %.3f seam %.4f'%(abs(x).max(),np.sqrt((x**2).mean()),abs(x[0]-x[-1])))
    o=wave.open(S+f+'.wav','wb');o.setparams((1,2,R,0,'NONE',''));o.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes());o.close()
save('pw118_turb_ext',bed(IDLE)*(1+.05*wob()),.19)
save('pw118_whine_ext',tone(3360,.004)+.42*tone(6720,.004)+.22*tone(10080,.004)+.30*tone(1680,.004),.20)
save('pw118_start_ext',bed(SPOOL)*(1+.06*wob()),.16)
f=S+'sound.xml';x=open(f,encoding='utf-8',newline='').read();nl='\r\n' if '\r\n' in x else '\n'
def block(file,i):
    m=[m for m in re.finditer(r'\t\t<Sound [^>]*>.*?</Sound>\r?\n',x,re.S) if f'FileName="{file}"' in m[0][:260] and f'Index="{i}"' in m[0][:330]];assert len(m)==1,(file,i,len(m));return m[0][0]
pts=lambda v:''.join(f'\t\t\t\t<Point SimValue="{a}" Output="{b}"/>{nl}' for a,b in v)
def curves(i,vol,pit):
    h=lambda k,v:f'\t\t\t<{k} SimVar="TURB ENG N1:{i}" Units="Percent">{nl}{pts(v)}\t\t\t</{k}>{nl}'
    return h('VolumeCurve',vol)+h('PitchCurve',pit)
if 'pw118_whine_ext' not in x:
    share={1:'STALL_WARNING',2:re.search(r'WwiseEvent="([^"]+)" FileName="ck_voice_18"',x)[1]}   # no slot is left: each whine, heard outside only, shares one with a voice heard inside only
    for i in(1,2):
        b=block('pw118_turb_ext',i);head=b[:b.index('>')+1]
        new=head+nl+f'\t\t\t<Range LowerBound="10"/>{nl}'+curves(i,[(0,0),(10,0),(22,38),(40,66),(62,82),(100,96)],[(10,.8),(62,1.0),(100,1.18)])+'\t\t</Sound>'+nl
        wh=re.sub(r'WwiseEvent="[^"]*"',f'WwiseEvent="{share[i]}"',head).replace('pw118_turb_ext','pw118_whine_ext')+nl+f'\t\t\t<Range LowerBound="4"/>{nl}'+curves(i,[(0,0),(4,0),(12,20),(20,36),(40,46),(62,36),(100,30)],[(0,.25),(15.5,.25),(62,1.0),(100,1.61)])+'\t\t</Sound>'+nl
        x=x.replace(b,new+wh)
        b=block('pw118_start_ext',i);x=x.replace(b,b.replace('Output="88"','Output="62"'))
        b=block('pw118_start_int',i);x=x.replace(b,b.replace('\t\t</Sound>',f'\t\t\t<PitchCurve SimVar="TURB ENG N1:{i}" Units="Percent">{nl}'+pts([(0,.6),(20,.85),(50,1.15)])+f'\t\t\t</PitchCurve>{nl}\t\t</Sound>'))
    open(f,'w',encoding='utf-8',newline='').write(x)
import xml.dom.minidom as m;D=m.parse(f).getElementsByTagName('Sound');import os
print(len(D),'sounds; missing files:',[s.getAttribute('FileName') for s in D if not os.path.exists(S+s.getAttribute('FileName')+'.wav')])
