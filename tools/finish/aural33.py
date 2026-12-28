"""0.8.33: power-up of the aural warning unit as on a real aircraft: relay, 5.2 s later 'Aural unit OK', 7.1 s after the relay the first alarm. Chimes that die away. Run once on build/PackageSources."""
import wave,subprocess,tempfile,os,sys
import numpy as np
P='build/PackageSources/emb120-brasilia/';J=P+'html_ui/Pages/VCockpit/Instruments/EMB120/EFIS85/EMB120Efis85.js';S=P+'SimObjects/Airplanes/EMB120ER/sound/';R=44100
def rep(f,pairs):
    x=open(f,encoding='utf8',newline='').read()
    if 'AURAL_BOOT' in x or 'ck_voice_19' in x: print('already',f);return
    for a,b in pairs:
        a,b=[(k.replace('\n','\r\n') if '\r\n' in x else k) for k in(a,b)]
        assert x.count(a)==1,(x.count(a),a);x=x.replace(a,b)
    open(f,'w',encoding='utf8',newline='').write(x)
rep(J,[("CHIME = 600, BEEP = 300;","CHIME = 600, BEEP = 300, AURAL_BOOT = { voice: 5200, end: 7100, gap: 1000 };   // ms after the battery relay"),
("            this.extAt = 0;\n            this.sent = {};","            this.extAt = 0;\n            this.bootAt = -1e9;   // power came on\n            this.offAt = null;    // since when without power; null until the first step, so a flight loaded with power on says nothing\n            this.sent = {};"),
("        step(s, on, words, newAmber, cancelled) {\n","        step(s, power, words, newAmber, cancelled) {\n"),
("            const now = s.now(), fire = words","            const at = s.now();\n            if (!power) { if (this.offAt === null || this.offAt < 0) this.offAt = at; }\n            else { if (this.offAt !== null && this.offAt >= 0 && at - this.offAt >= AURAL_BOOT.gap) { this.bootAt = at; this.bootAmber = false; } this.offAt = -1; }\n            const since = at - this.bootAt, booting = power && since < AURAL_BOOT.end, on = power && !booting;\n            if (booting) this.bootAmber = this.bootAmber || newAmber;   // an amber alarm met at power-up gets its chime once the unit is ready\n            else if (this.bootAmber) { newAmber = true; this.bootAmber = false; }\n            const now = at, fire = words"),
("this.set(s, 'VOICE', word &&","this.set(s, 'VOICE', booting ? (since >= AURAL_BOOT.voice ? VOICE_WORDS.length + 1 : 0) : word &&")])
rep(S+'sound.xml',[('		<Sound WwiseData="false" WwiseEvent="custom_misc_sound_04" FileName="ck_voice_01"','		<Sound WwiseData="false" WwiseEvent="STALL_WARNING" FileName="ck_voice_19" LocalVar="EMB120_SND_VOICE" Units="number" Index="0" Continuous="false" BreakOnStop="true" ViewPoint="Inside">\n			<Range LowerBound="19" UpperBound="19"/>\n		</Sound>\n		<Sound WwiseData="false" WwiseEvent="custom_misc_sound_04" FileName="ck_voice_01"')])
def save(n,x):
    o=wave.open(S+n+'.wav','wb');o.setparams((1,2,R,0,'NONE',''));o.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes());o.close()
def chime():  # 0.5 s, -8 dB at the end; harmonics of the study
    t=np.arange(int(.5*R))/R;x=np.sin(2*np.pi*998*t)+.14*np.sin(2*np.pi*1996*t)+.14*np.sin(2*np.pi*2994*t)
    e=10**(-8*t/.5/20);e*=np.minimum(1,t/.004)*np.minimum(1,(t[-1]-t)/.012);return x*e/1.2*.62
c=chime();save('ck_chime',c);save('ck_warn',np.concatenate([c,c,c]))
d=tempfile.mkdtemp();f=os.path.join(d,'v.wav')
subprocess.run(['powershell','-NoProfile','-Command',f"Add-Type -AssemblyName System.Speech;$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;$s.SelectVoice('Microsoft Zira Desktop');$f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100,'Sixteen','Mono');$s.SetOutputToWaveFile('{f}',$f);$s.Speak('Aural unit, O K');$s.Dispose()"],check=True)
w=wave.open(f);x=np.frombuffer(w.readframes(10**8),'<i2')/32768;on=np.flatnonzero(abs(x)>.01);x=x[max(0,on[0]-400):on[-1]+1500]
X=np.fft.rfft(x);q=np.fft.rfftfreq(len(x),1/R);X*=1/(1+np.exp(-(q-300)/25))/(1+np.exp((q-3600)/120));x=np.fft.irfft(X,len(x));x/=abs(x).max();x=np.tanh(1.8*x);x*=.7/abs(x).max();x[:200]*=np.linspace(0,1,200);x[-400:]*=np.linspace(1,0,400)
print('voice s',len(x)/R);save('ck_voice_19',x)
