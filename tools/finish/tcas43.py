"""Voices of the TCAS (words of instruments/src/units/tcas-words.ts) into the sound package. Works on build/PackageSources; every wav slot of the sim is taken, so each voice, heard inside only,
shares one with a sound heard outside only, as in startsnd.py."""
import os, re, subprocess, tempfile, wave
import numpy as np
R = 44100; S = 'build/PackageSources/emb120-brasilia/SimObjects/Airplanes/EMB120ER/sound/'; root = next(p for p in ('.', '..', '../..') if os.path.exists(p + '/instruments/src/units/tcas-words.ts'))
WORDS = re.findall(r"'([^']+)'", open(root + '/instruments/src/units/tcas-words.ts', encoding='utf-8').read().split('TCAS_WORDS = [')[1].split(']')[0])
SAY = {'TRAFFIC TRAFFIC': 'Traffic! Traffic!', 'CLIMB CLIMB': 'Climb! Climb!', 'DESCEND DESCEND': 'Descend! Descend!', 'INCREASE CLIMB': 'Increase climb! Increase climb!', 'INCREASE DESCENT': 'Increase descent! Increase descent!', 'CLIMB NOW': 'Climb! Climb now!', 'DESCEND NOW': 'Descend! Descend now!',
       'LEVEL OFF': 'Level off! Level off!', 'MONITOR VERTICAL SPEED': 'Monitor vertical speed.', 'MAINTAIN VERTICAL SPEED': 'Maintain vertical speed. Maintain.', 'CLEAR OF CONFLICT': 'Clear of conflict.', 'TCAS SYSTEM TEST OK': 'T-cass system test, O K.', 'CROSSING CLIMB': 'Climb! Crossing climb!', 'CROSSING DESCEND': 'Descend! Crossing descend!'}
f = S + 'sound.xml'; x = open(f, encoding='utf-8', newline='').read(); assert 'EMB120_SND_TCAS' not in x, 'already done'
use = {}
for ev, vp in re.findall(r'<Sound [^>]*WwiseEvent="([^"]+)"[^>]*ViewPoint="([^"]+)"', x): use.setdefault(ev, set()).add(vp)
free = sorted(e for e, v in use.items() if v == {'Outside'}); print(len(free), 'slots,', len(WORDS), 'words'); assert len(free) >= len(WORDS)
t = tempfile.mkdtemp(); ps = "Add-Type -AssemblyName System.Speech;$s=New-Object System.Speech.Synthesis.SpeechSynthesizer;$n=@($s.GetInstalledVoices()|%{$_.VoiceInfo.Name});$s.SelectVoice($(if($n -contains 'Microsoft David Desktop'){'Microsoft David Desktop'}else{'Microsoft Zira Desktop'}));$s.Rate=1;$f=New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100,'Sixteen','Mono');"
ps += ''.join(f"$s.SetOutputToWaveFile('{t}\\{i}.wav',$f);$s.Speak('{SAY[w]}');" for i, w in enumerate(WORDS)) + '$s.Dispose();$n'
print(subprocess.run(['powershell', '-NoProfile', '-Command', ps], check=True, capture_output=True, text=True).stdout.split('\n'))
new = ''
for i, w in enumerate(WORDS):
    q = wave.open(f'{t}/{i}.wav'); v = np.frombuffer(q.readframes(10**8), '<i2') / 32768; q.close(); on = np.flatnonzero(abs(v) > .01); v = v[max(0, on[0] - 400):on[-1] + 1500]
    X = np.fft.rfft(v); k = np.fft.rfftfreq(len(v), 1 / R); X *= 1 / (1 + np.exp(-(k - 300) / 25)) / (1 + np.exp((k - 3600) / 120)); v = np.fft.irfft(X, len(v)); v = np.tanh(1.8 * v / abs(v).max()); v *= .7 / abs(v).max(); v[:200] *= np.linspace(0, 1, 200); v[-400:] *= np.linspace(1, 0, 400)
    n = f'ck_tcas_{i + 1:02d}'; o = wave.open(S + n + '.wav', 'wb'); o.setparams((1, 2, R, 0, 'NONE', '')); o.writeframes((v * 32767).astype('<i2').tobytes()); o.close(); print(n, w, round(len(v) / R, 2), 's', free[i])
    new += f'\t\t<Sound WwiseData="false" WwiseEvent="{free[i]}" FileName="{n}" LocalVar="EMB120_SND_TCAS" Units="number" Index="0" Continuous="false" BreakOnStop="false" ViewPoint="Inside">\n\t\t\t<Range LowerBound="{i + 1}" UpperBound="{i + 1}"/>\n\t\t</Sound>\n'
NL = '\r\n' if '\r\n' in x else '\n'; a = '\t\t<Sound WwiseData="false" WwiseEvent="STALL_WARNING" FileName="ck_voice_19"'; assert x.count(a) == 1
open(f, 'w', encoding='utf-8', newline='').write(x.replace(a, new.replace('\n', NL) + a))
