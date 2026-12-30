// Generates a self-contained MSFS 2024 soundpack (sound/sound.xml + seamless 16-bit 44.1 kHz PCM .wav loops) for the EMB-120ER.
// Prefers real EMB-120 recordings extracted into assets/sound_src/ when present, with procedural fallbacks for missing clips.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VOICE_WORDS } from '../instruments/src/units/voices.ts';
import { GPWS_WORDS } from '../instruments/src/units/gpws-words.ts';

const SR = 44100;
const SOUND_SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'sound_src');

/** Writes a 16-bit mono PCM .wav buffer from float samples in [-1, 1], crossfading boundaries for click-free looping. */
function writeWav(filePath, samples) {
  const n = samples.length;
  const fade = Math.min(Math.floor(n / 8), Math.floor(SR * 0.25));
  const loop = new Float32Array(n);
  for (let i = 0; i < n; i++) loop[i] = samples[i];
  for (let i = 0; i < fade; i++) {
    const k = 0.5 * (1 - Math.cos((Math.PI * i) / fade));
    const tail = n - fade + i;
    const blended = loop[i] * k + loop[tail] * (1 - k);
    loop[i] = blended;
    loop[tail] = blended;
  }
  const buf = Buffer.allocUnsafe(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);        // PCM chunk size
  buf.writeUInt16LE(1, 20);         // PCM format
  buf.writeUInt16LE(1, 22);         // Mono
  buf.writeUInt32LE(SR, 24);        // Sample rate
  buf.writeUInt32LE(SR * 2, 28);    // Byte rate
  buf.writeUInt16LE(2, 32);         // Block align
  buf.writeUInt16LE(16, 34);        // Bits per sample
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, loop[i]));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  writeFileSync(filePath, buf);
}

/** Deterministic PRNG + one-pole low-pass filtered noise generator. */
function makeNoise(seed) {
  let s = seed >>> 0, lp1 = 0, lp2 = 0, lp3 = 0;
  return {
    white() {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return (s / 0xffffffff) * 2 - 1;
    },
    pinkish(a1 = 0.08, a2 = 0.25) {
      const w = this.white();
      lp1 += a1 * (w - lp1);
      lp2 += a2 * (lp1 - lp2);
      lp3 += 0.015 * (w - lp3);
      return lp1 * 0.65 + lp2 * 0.35 + lp3 * 0.4;
    },
  };
}

function synth(secs, fn) {
  const n = Math.round(secs * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / SR, i);
  return out;
}

export function generateSound(aircraftDir) {
  const soundDir = join(aircraftDir, 'sound');
  mkdirSync(soundDir, { recursive: true });
  let wavCount = 0;

  const copyOrSynth = (srcName, dstName, fallbackFn) => {
    const src = join(SOUND_SRC, srcName);
    const dst = join(soundDir, dstName);
    wavCount += 1;
    if (existsSync(src)) {
      copyFileSync(src, dst);
      return true;
    }
    writeWav(dst, fallbackFn());
    return false;
  };

  // 1. PW118 gas-generator / cabin & rear-exhaust turbine layers (real PR-STZ or procedural fallback)
  const synthTurb = () => {
    const nz = makeNoise(12001);
    return synth(4.0, (t) => {
      const w = 2 * Math.PI * t;
      const whine = 0.16 * Math.sin(1420 * w) + 0.07 * Math.sin(2840 * w + 0.4) + 0.10 * Math.sin(680 * w);
      const roar = 0.55 * nz.pinkish(0.05, 0.12);
      return Math.tanh(whine + roar) * 0.72;
    });
  };
  copyOrSynth('pw118_cabin_int_real.wav', 'pw118_turb_int.wav', synthTurb);
  copyOrSynth('pw118_turb_ext_real.wav', 'pw118_turb_ext.wav', synthTurb);

  // 2. Hamilton Standard 14RF-9 4-blade turboprop thrum (cockpit interior + exterior idle)
  const synthProp = () => {
    const nz = makeNoise(12002);
    return synth(4.0, (t) => {
      const f = 86.75, w = 2 * Math.PI * f * t;
      const blade = 0.42 * Math.sin(w) + 0.24 * Math.sin(2 * w + 0.2) + 0.12 * Math.sin(3 * w + 0.5) + 0.05 * Math.sin(4 * w);
      const swishMod = 0.55 + 0.45 * Math.sin(w);
      const air = 0.34 * swishMod * nz.pinkish(0.11, 0.22);
      return Math.tanh(blade + air) * 0.80;
    });
  };
  copyOrSynth('pw118_prop_int_real.wav', 'pw118_prop_int.wav', synthProp);
  copyOrSynth('pw118_prop_ext_real.wav', 'pw118_prop_ext.wav', synthProp);

  // 2b. Full-power exterior takeoff layer (when extracted from PR-STZ takeoff roll)
  const hasTakeoff = true;
  copyOrSynth('pw118_takeoff_ext_real.wav', 'pw118_takeoff_ext.wav', synthProp);

  // 3. Electric starter-generator spool-up whine (cockpit + exterior)
  const synthStart = () => {
    const nz = makeNoise(12003);
    return synth(3.0, (t) => {
      const w = 2 * Math.PI * t;
      const tone = 0.25 * Math.sin(480 * w) + 0.18 * Math.sin(960 * w + 0.3) + 0.08 * Math.sin(1920 * w);
      const brush = 0.20 * nz.pinkish(0.14, 0.35);
      return Math.tanh(tone + brush) * 0.65;
    });
  };
  copyOrSynth('pw118_start_int_real.wav', 'pw118_start_int.wav', synthStart);
  copyOrSynth('pw118_start_ext_real.wav', 'pw118_start_ext.wav', synthStart);

  // 4. Garrett GTCP 36-150 APU (uses real PR-STZ recording when present)
  // Clips and tones of 0.8.15: battery relay, fans, APU, alarm tones, shaker, voices
  const V15 = ['chime', 'warn', 'fire', 'beep', 'battery', 'fans', 'apu_start', 'apu_run', 'shaker', 'ext_latch', 'ext_close', 'ext_twist', 'ext_slide', 'clk_switch', 'clk_push', 'clk_rotary', 'clk_guard', 'clk_lever', 'clk_breaker', 'inverter', 'apdisc', 'altalert', 'lowspeed', 'hilo', ...VOICE_WORDS.map((_, i) => `voice_${String(i + 1).padStart(2, '0')}`), ...GPWS_WORDS.map((_, i) => `gpws_${String(i + 1).padStart(2, '0')}`)];
  for (const k of V15) { const src = join(SOUND_SRC, `v15_${k}.wav`); if (!existsSync(src)) throw new Error(`no ${src}`); copyFileSync(src, join(soundDir, `ck_${k}.wav`)); wavCount += 1; }
  copyOrSynth('v15_apu_ext.wav', 'apu_run.wav', () => {
    const nz = makeNoise(12004);
    return synth(3.0, (t) => {
      const w = 2 * Math.PI * t;
      const tone = 0.20 * Math.sin(2120 * w) + 0.10 * Math.sin(1060 * w) + 0.05 * Math.sin(4240 * w);
      const hiss = 0.35 * nz.pinkish(0.18, 0.42);
      return Math.tanh(tone + hiss) * 0.65;
    });
  });

  // 5. Aerodynamic wind loop (4 s loop)
  {
    const nz = makeNoise(12005);
    writeWav(join(soundDir, 'wind_loop.wav'), synth(4.0, () => Math.tanh(nz.pinkish(0.09, 0.18) * 1.15) * 0.65));
    wavCount += 1;
  }

  // 6. Runway tire/gear rumble (4 s loop with subtle 1 Hz concrete expansion joint thump)
  {
    const nz = makeNoise(12006);
    writeWav(join(soundDir, 'ground_roll.wav'), synth(4.0, (t) => {
      const phase = t % 1.0;
      const seam = phase < 0.06 ? Math.sin((phase / 0.06) * Math.PI) * 0.25 * Math.sin(2 * Math.PI * 48 * t) : 0;
      const rumble = 0.65 * nz.pinkish(0.02, 0.06) + 0.16 * Math.sin(2 * Math.PI * 34 * t);
      return Math.tanh(rumble + seam) * 0.78;
    }));
    wavCount += 1;
  }

  // 7. Collins EFIS-85 CRT & avionics cooling fan hum (3 s loop)
  {
    const nz = makeNoise(12007);
    writeWav(join(soundDir, 'av_fan.wav'), synth(3.0, (t) => {
      const hum = 0.10 * Math.sin(2 * Math.PI * 120 * t) + 0.06 * Math.sin(2 * Math.PI * 240 * t);
      const air = 0.22 * nz.pinkish(0.12, 0.28);
      return (hum + air) * 0.55;
    }));
    wavCount += 1;
  }

  // 8. Aviation warning horn / chime pulse (uses real EMB-120 electromechanical alert when present)
  copyOrSynth('v15_overspeed.wav', 'warn_chime.wav', () => synth(1.0, (t) => {
    const p = (t * 2) % 1.0;
    const env = p < 0.65 ? Math.sin((p / 0.65) * Math.PI) : 0;
    return env * (0.42 * Math.sin(2 * Math.PI * 660 * t) + 0.28 * Math.sin(2 * Math.PI * 880 * t)) * 0.85;
  }));

  // 9. Forward airstair actuator sound (uses real PR-STZ recording when present)
  const realStair = join(SOUND_SRC, 'v15_airstair_open.wav');
  const hasStair = existsSync(realStair);
  if (hasStair) {
    copyFileSync(realStair, join(soundDir, 'airstair_open.wav'));
    wavCount += 1;
  }

  const curvePts = (pts) => pts.map(([x, y]) => `\t\t\t\t<Point SimValue="${x}" Output="${y}"/>`).join('\n');
  // WAV sounds play through the simulator's own WwiseEvent slots (one per sound) and need a trigger (SimVar + Range) and Continuous="true" to loop.
  // Same pattern as working wav sound packs in MSFS 2024; a <Sound> without WwiseEvent/SimVar has nothing to start it.
  const SLOTS = ['custom_sound', 'custom_misc_sound', 'custom_instrument_sound', 'custom_warning_cockpit_sound', 'custom_rattle_sound', 'custom_rain_sound', 'custom_ground_sound'].flatMap((s) => Array.from({ length: 12 }, (_, k) => `${s}_${String(k + 1).padStart(2, '0')}`));
  let slot = 0;
  const soundNode = ({ file, vp, simvar, units, index, vol, pitch, range, loop = true }) => {
    if (slot >= SLOTS.length) throw new Error('make-sound: out of WwiseEvent slots');
    const curveVar = index ? `${simvar}:${index}` : simvar;
    const curve = (tag, pts) => `\n\t\t\t<${tag} SimVar="${curveVar}" Units="${units}">\n${curvePts(pts)}\n\t\t\t</${tag}>`;
    const [lo, hi] = range ?? [vol.filter(([, y]) => y === 0).reduce((m, [x]) => Math.max(m, x), 0)];
    const low = units === 'Bool' ? 0.5 : lo;
    return `\t\t<Sound WwiseData="false" WwiseEvent="${SLOTS[slot++]}" FileName="${file}" SimVar="${simvar}" Units="${units}" Index="${index ?? 0}" Continuous="${loop}" ViewPoint="${vp}"${vp === 'Outside' ? ' FullScaleDistance="40"' : ''} FadeOutType="1" FadeOutTime="0.25">
\t\t\t<Range LowerBound="${low}"${hi === undefined ? '' : ` UpperBound="${hi}"`}/>${curve('VolumeCurve', vol)}${pitch ? curve('PitchCurve', pitch) : ''}
\t\t</Sound>`;
  };

  /** Started by an L: variable of the instruments (no curves): on while it is `at`. once = plays to its end, else it loops until the variable goes back. */
  const cue = (file, lvar, at = 1, once = true, volume = '') => { if (slot >= SLOTS.length) throw new Error('make-sound: out of WwiseEvent slots'); return `\t\t<Sound WwiseData="false" WwiseEvent="${SLOTS[slot++]}" FileName="ck_${file}" LocalVar="${lvar}" Units="number" Index="0" Continuous="${!once}" BreakOnStop="${!once || file === 'warn' || file === 'fire'}" ViewPoint="Inside"${volume}>\n\t\t\t<Range LowerBound="${at}" UpperBound="${at}"/>\n\t\t</Sound>`; };
  /** Outside: hatches, stick and caps clicked on the walkaround. L:EMB120_SND_EXT is a pulse the click sets (1..4) and aural.ts clears; same order as EXT_SOUNDS in make-cfgs.mjs. */
  const xcue = (file, at) => cue(file, 'EMB120_SND_EXT', at).replace('ViewPoint="Inside"', 'ViewPoint="Outside" FullScaleDistance="15"');
  const sounds = [];
  sounds.push(...['ext_latch', 'ext_close', 'ext_twist', 'ext_slide'].map((f, i) => xcue(f, i + 1)));
  // cockpit clicks: L:EMB120_SND_CLK is a pulse the click sets (1..6) and the component ClickSound of the interior XML clears; same order as CLK in make-cfgs.mjs
  sounds.push(...['clk_switch', 'clk_push', 'clk_rotary', 'clk_guard', 'clk_lever', 'clk_breaker'].map((f, i) => cue(f, 'EMB120_SND_CLK', i + 1)));
  sounds.push(cue('chime', 'EMB120_SND_CHIME'), cue('warn', 'EMB120_SND_WARN'), cue('fire', 'EMB120_SND_FIRE'), cue('beep', 'EMB120_SND_BEEP'), cue('shaker', 'EMB120_SND_SHAKER', 1, false), ...VOICE_WORDS.map((_, i) => cue(`voice_${String(i + 1).padStart(2, '0')}`, 'EMB120_SND_VOICE', i + 1)));
  sounds.push(cue('apdisc', 'EMB120_SND_APDISC'), cue('altalert', 'EMB120_SND_ALTALERT'), cue('lowspeed', 'EMB120_SND_LOWSPD', 1, false), cue('hilo', 'EMB120_SND_HILO'), ...GPWS_WORDS.map((_, i) => cue(`gpws_${String(i + 1).padStart(2, '0')}`, 'EMB120_SND_GPWS', i + 1)));   // gpws.ts
  for (const i of [1, 2]) {
    // Turbine core & cabin/exhaust layers (PW118 NH)
    sounds.push(soundNode({
      file: 'pw118_turb_int', vp: 'Inside', simvar: 'TURB ENG N1', units: 'Percent', index: i,
      vol: [[0, 0], [8, 0], [15, 36], [62, 72], [100, 92]],
      pitch: [[10, 0.55], [62, 0.90], [100, 1.25]],
    }));
    sounds.push(soundNode({
      file: 'pw118_turb_ext', vp: 'Outside', simvar: 'TURB ENG N1', units: 'Percent', index: i,
      vol: [[0, 0], [8, 0], [15, 45], [62, 82], [100, 96]],
      pitch: [[10, 0.55], [62, 0.90], [100, 1.25]],
    }));
    if (hasTakeoff) {
      sounds.push(soundNode({
        file: 'pw118_takeoff_ext', vp: 'Outside', simvar: 'TURB ENG N1', units: 'Percent', index: i,
        vol: [[0, 0], [72, 0], [84, 58], [95, 96], [100, 100]],
        pitch: [[72, 0.88], [100, 1.08]],
      }));
    }
    // Propeller 14RF-9 (PROP RPM)
    sounds.push(soundNode({
      file: 'pw118_prop_int', vp: 'Inside', simvar: 'PROP RPM', units: 'RPM', index: i,
      vol: [[0, 0], [120, 0], [260, 52], [850, 86], [1300, 98]],
      pitch: [[200, 0.55], [850, 0.85], [1300, 1.15]],
    }));
    sounds.push(soundNode({
      file: 'pw118_prop_ext', vp: 'Outside', simvar: 'PROP RPM', units: 'RPM', index: i,
      vol: [[0, 0], [120, 0], [260, 60], [850, 92], [1300, 100]],
      pitch: [[200, 0.55], [850, 0.85], [1300, 1.15]],
    }));
    // Starter
    sounds.push(soundNode({
      file: 'pw118_start_int', vp: 'Inside', simvar: 'GENERAL ENG STARTER', units: 'Bool', index: i,
      vol: [[0, 0], [1, 78]],
    }));
    sounds.push(soundNode({
      file: 'pw118_start_ext', vp: 'Outside', simvar: 'GENERAL ENG STARTER', units: 'Bool', index: i,
      vol: [[0, 0], [1, 88]],
    }));
  }
  // APU
  sounds.push(soundNode({
    file: 'ck_apu_run', vp: 'Inside', simvar: 'APU PCT RPM', units: 'Percent',
    vol: [[0, 0], [15, 0], [40, 30], [100, 62]],
    pitch: [[10, 0.45], [100, 1.0]],   // recorded at 100 %
  }));
  sounds.push(soundNode({
    file: 'ck_apu_start', vp: 'Inside', simvar: 'APU PCT RPM', units: 'Percent', range: [1, 55],
    vol: [[0, 0], [1, 40], [10, 62], [40, 50], [55, 0]],
    pitch: [[0, 0.75], [15, 1.0], [55, 1.5]],
  }));
  sounds.push(soundNode({
    file: 'apu_run', vp: 'Outside', simvar: 'APU PCT RPM', units: 'Percent',
    vol: [[0, 0], [10, 0], [25, 45], [100, 84]],
    pitch: [[10, 0.60], [100, 1.12]],
  }));
  // Avionics cooling fan (Inside only, driven by Emerg Bus 1 voltage)
  sounds.push(soundNode({
    file: 'ck_fans', vp: 'Inside', simvar: 'ELECTRICAL MAIN BUS VOLTAGE', units: 'Volts', index: 6,
    vol: [[0, 0], [18, 0], [24, 45], [28, 50]],
    pitch: [[18, 0.85], [24, 0.97], [28, 1.0]],
  }));
  // static inverters: faint 400 Hz hum while the AC essential bus is alive
  sounds.push(soundNode({ file: 'ck_inverter', vp: 'Inside', simvar: 'ELECTRICAL MAIN BUS VOLTAGE', units: 'Volts', index: 10, vol: [[0, 0], [15, 0], [20, 12], [28, 14]] }));
  // the battery relay, once, as the bus comes alive
  sounds.push(soundNode({ file: 'ck_battery', vp: 'Inside', simvar: 'ELECTRICAL MAIN BUS VOLTAGE', units: 'Volts', index: 6, loop: false, range: [18], vol: [[0, 80], [30, 80]] }));
  // Aerodynamic wind
  sounds.push(soundNode({
    file: 'wind_loop', vp: 'Inside', simvar: 'AIRSPEED INDICATED', units: 'Knots',
    vol: [[0, 0], [45, 0], [90, 20], [200, 52], [280, 78]],
    pitch: [[60, 0.75], [280, 1.25]],
  }));
  // Ground roll rumble (Wheel RPM is 0 in the air)
  sounds.push(soundNode({
    file: 'ground_roll', vp: 'Inside', simvar: 'WHEEL RPM', units: 'RPM', index: 1,
    vol: [[0, 0], [20, 0], [60, 42], [450, 82]],
    pitch: [[40, 0.75], [450, 1.25]],
  }));
  // Overspeed warning (Inside); the stall has the stick shaker (EMB120_SND_SHAKER)
  // L:EMB120_SND_VMO: the sim's own warning, or past the lower limit of low altitude, which the sim does not know (overhead-sys.ts)
  sounds.push(cue('chime', 'EMB120_SND_VMO', 1, false).replace('ck_chime', 'warn_chime'));
  // Airstair hydraulic actuator (plays while forward door INTERACTIVE POINT OPEN:0 is in transit 2..98 %)
  if (hasStair) {
    for (const vp of ['Inside', 'Outside']) {
      sounds.push(soundNode({
        file: 'airstair_open', vp, simvar: 'INTERACTIVE POINT OPEN', units: 'Percent', index: 0, loop: false, range: [2, 98],
        vol: [[0, 78], [100, 78]],
      }));
    }
  }

  const xml = `<?xml version="1.0" encoding="utf-8"?>
<SoundInfo Version="1.0">
\t<AcousticParameters>
\t\t<Parameter Name="Insulation_ExitClosed" Value="-8"/>
\t\t<Parameter Name="Insulation_ExitOpen" Value="-2"/>
\t</AcousticParameters>
\t<SimVarSounds>
${sounds.join('\n')}
\t</SimVarSounds>
</SoundInfo>
`;
  writeFileSync(join(soundDir, 'sound.xml'), xml.replace(/\n/g, '\r\n'));
  console.log(`wrote sound/sound.xml + ${wavCount} PW118 wavs`);
}
