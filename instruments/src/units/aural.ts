import type { Sim } from '../sim';
import { VOICE_WORDS, VoiceWord } from './voices';

/** Order of the tones, measured on a recording of a real aircraft, in ms: three tones of 0.5 s, the voice, a pause; again until cancelled. */
export const WARN = { tones: 1550, voice: 1650, cycle: 5200 } as const, FIRE = { tone: 2100, cycle: 3600 } as const, CHIME = 600, BEEP = 300;
/** Power-up of the unit, ms after the battery relay: when the voice says 'Aural unit OK' and when the first alarm may sound; gap = the shortest power cut that counts as one. */
export const AURAL_BOOT = { voice: 5200, end: 7100, gap: 1000 } as const;
/**
 * Aural warning unit: turns the alarms into L:EMB120_SND_* variables that start the sounds of sound.xml. FIRE: steady tone, then the voice; other red alarms: three
 * tones and their voice, one after the other; amber: one chime when it comes on; ALARM CANCEL: a short high beep. Fire comes before the rest.
 */
export class Aural {
  private start = 0; private turn = 0; private mode: '' | 'fire' | 'warn' = '';
  private chimeAt = -1e9; private beepAt = -1e9; private extV = 0; private extAt = 0;
  private bootAt = -1e9; private bootAmber = false;   // power came on; an amber alarm met meanwhile
  private offAt: number | null = null;    // since when without power (-1: powered); null until the first step, so a flight loaded with power on says nothing
  private readonly sent: Record<string, number> = {};

  step(s: Sim, power: boolean, words: VoiceWord[], newAmber: boolean, cancelled: boolean): void {
    const now = s.now();
    if (!power) { if (this.offAt === null || this.offAt < 0) this.offAt = now; }
    else { if (this.offAt !== null && this.offAt >= 0 && now - this.offAt >= AURAL_BOOT.gap) { this.bootAt = now; this.bootAmber = false; } this.offAt = -1; }
    const since = now - this.bootAt, booting = power && since < AURAL_BOOT.end, on = power && !booting;
    if (booting) this.bootAmber = this.bootAmber || newAmber;   // gets its chime once the unit is ready
    else if (this.bootAmber) { newAmber = true; this.bootAmber = false; }
    const fire = words.indexOf('FIRE') >= 0, list = words.filter((w) => w !== 'FIRE'), mode = !on ? '' : fire ? 'fire' : list.length ? 'warn' : '';
    const ext = s.get('L:EMB120_SND_EXT', 'number');   // walkaround click sounds: a pulse set by the click, cleared here so the next click plays again
    if (ext !== this.extV) { this.extV = ext; this.extAt = now; } else if (ext > 0 && now - this.extAt > 700) { s.setL('EMB120_SND_EXT', 0); this.extV = 0; }
    if (cancelled) this.beepAt = now;
    if (newAmber && on) this.chimeAt = now;
    if (mode !== this.mode) { this.mode = mode; this.start = now; this.turn = 0; }
    const len = mode === 'fire' ? FIRE.cycle : WARN.cycle; if (mode && now - this.start >= len) { this.start = now; this.turn++; }
    const t = now - this.start, beep = on && now - this.beepAt < BEEP, word = mode === 'fire' ? 'FIRE' : mode ? list[this.turn % list.length] : null, from = mode === 'fire' ? FIRE.tone : WARN.voice;
    this.set(s, 'BEEP', beep ? 1 : 0);
    this.set(s, 'FIRE', mode === 'fire' && t < FIRE.tone ? 1 : 0);
    this.set(s, 'WARN', mode === 'warn' && t < WARN.tones ? 1 : 0);
    this.set(s, 'VOICE', booting ? (since >= AURAL_BOOT.voice ? VOICE_WORDS.length + 1 : 0) : word && t >= from && t < len - 300 ? VOICE_WORDS.indexOf(word) + 1 : 0);
    this.set(s, 'CHIME', on && !mode && now - this.chimeAt < CHIME ? 1 : 0);   // a red alarm covers the chime
  }
  private set(s: Sim, k: string, v: number): void { if (this.sent[k] !== v) { this.sent[k] = v; s.setL(`EMB120_SND_${k}`, v); } }
}
