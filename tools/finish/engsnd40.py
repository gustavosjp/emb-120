"""0.8.40 engine loops. The old ones were cuts of 2 to 6 s of a recording: whatever the engine did in them came back every few seconds. New ones: 20 s, steady, built from
measured spectra alone (data/engine-spectra.npz: tones as steady sines, the rest as noise that closes on itself), nothing copied; engine 2 has files of its own, so the two never run in step."""
import wave,re,numpy as np
S='build/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/sound/';R=44100;T=20;n=T*R;t=np.arange(n)/R;f=np.fft.rfftfreq(n,1/R)
D_=np.load('src/engine-spectra.npz')
tb=np.arange(2000)/2000*T   # slow changes are worked out on a coarse grid
def slow(rng,a):   # slow change that also closes after 20 s, never deeper than a few percent
    k=np.arange(1,41)[:,None];c=rng.normal(size=(40,1))/np.sqrt(k);y=(c*np.sin(2*np.pi*k*tb/T+rng.random((40,1))*6.283)).sum(0);return np.interp(t,np.r_[tb,T],np.r_[y,y[0]])*a/y.std()
def save(name,x,rms):
    e=np.fft.irfft(np.fft.rfft(x*x)*np.exp(-(f*.18)**2*2),n).clip(1e-9);x=x*(e.mean()/e)**.42   # evens out the slow swells noise has by chance, round the loop
    k=rms/x.std()
    for _ in range(6):y=np.tanh(x*k/.96)*.96;k*=rms/y.std()   # same loudness as before, peaks rounded only where they would clip
    w=wave.open(S+name+'.wav','wb');w.setparams((1,2,R,0,'NONE',''));w.writeframes((y*32767).round().astype('<i2').tobytes());w.close()
def bed(P,q,rng):
    a=np.sqrt(np.interp(f,q,P));a[f<25]=0;return np.fft.irfft(a*np.exp(2j*np.pi*rng.random(len(f))),n)*np.sqrt(n)
def make(name,seed,vs=(1,2)):   # B = level of the noise at the frequencies q, tones = (Hz, strength), rms = loudness
    B,q,tones,rms=(D_[f'{name}.{k}'] for k in 'Bqtr')
    for v in vs:
        rng=np.random.default_rng(seed+v);y=bed(B,q,rng)
        for c,a in tones:
            fr=round(c*T)/T;y=y+a*np.sin(2*np.pi*fr*t+rng.random()*6.283+slow(rng,.25))*(1+slow(rng,.03))
        save(name if v==1 else name+'_2',y,rms)
    print(name,len(tones),'tones')
import sys
JOBS=[(nm,1000*k,(1,2)) for k,nm in enumerate(('pw118_prop_int','pw118_prop_ext','pw118_turb_int','pw118_start_int','pw118_takeoff_ext'))]+[(nm,20000+1000*k,(1,)) for k,nm in enumerate(('pw118_start_ext','ck_apu_run','apu_run','ck_apu_start','ck_fans','wind_loop','ground_roll'))]
part=int(sys.argv[1]) if len(sys.argv)>1 else -1   # 0 to 3: a quarter of the work each, to run side by side; 4: the rest
for i,J in enumerate(JOBS):
    if part in(-1,i%4):make(*J)
if part not in(-1,4):sys.exit()
# the two outside ones that were already ours: same measured levels, 20 s and without the 8 s wobble
IDLE=[-67,-61,-57,-49,-60,-48,-58,-50,-50,-50,-45,-42,-42,-43,-41,-46,-49,-51,-41,-36,-34,-36,-38,-43,-41,-39,-41,-43,-46,-48]
ed=30*2**(np.arange(31)*.3);cen=np.sqrt(ed[1:]*ed[:-1]);d=np.array(IDLE)-10*np.log10(np.diff(ed));L=10**(np.interp(np.log(np.maximum(f,1)),np.log(cen),d)/10);L[f<35]=0;L*=np.clip((16500-f)/2500,0,1)**2
for v in(1,2):
    s='' if v==1 else '_2';rng=np.random.default_rng(7000+v);save('pw118_turb_ext'+s,bed(L,f,rng),.19)
    y=sum(a*np.sin(2*np.pi*fr*t+rng.random()*6.283+slow(rng,1.2))*(1+slow(rng,.05)) for fr,a in((3360,1),(6720,.42),(10080,.22),(1680,.30)));save('pw118_whine_ext'+s,y,.20)
x=open(S+'sound.xml',encoding='utf-8',newline='').read();c=0
def two(m):
    global c;s=m[0]
    if 'Index="2"' in s:
        s,k=re.subn(r'FileName="(pw118_(?:prop_int|prop_ext|turb_int|turb_ext|whine_ext|start_int|takeoff_ext))"',r'FileName="\1_2"',s);c+=k
    return s
x=re.sub(r'<Sound [^>]*>',two,x);assert c==7,c;open(S+'sound.xml','w',encoding='utf-8',newline='').write(x);print('sound.xml: engine 2 has its own',c)
