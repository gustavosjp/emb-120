import { cb } from '../breakers';
import { Sim } from '../sim';
import { radioMode } from '../radio-mode';

const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
interface Panel { tx: number; emg: boolean; auto: boolean; filter: boolean; spk: boolean; mk: boolean; mkh: boolean; main: number; on(k: string): boolean; vol(k: string): number }

/**
 * Avtech audio panels, one for each pilot: what their keys and pull-on knobs do to the sim's radios. The sim has one pair of ears, so a receiver sounds if either
 * panel has it pulled out, at the louder of the two settings. VHF 3, HF and DME 2 are not fitted: their keys answer and give silence. MIC BOOM / MASK has nothing to change.
 * AUTO SEL (the receiver of the chosen transmitter sounds with its knob pushed in) and EMG (straight to VHF 1 or VHF 2, full volume) follow common practice.
 */
export class AudioPanels {
  private readonly sent = new Map<string, number>();
  private simTx = NaN; private at = 0; private first = true;
  constructor(private readonly sim: Sim) {}

  private panel(side: 'L' | 'R'): Panel {
    const g = (k: string): number => this.sim.get(`L:EMB120_AUD${side}_${k}`, 'number'), main = clamp(70 + g('MV'), 0, 100) / 100;
    return { tx: g('TX'), emg: g('EMG') > 0, auto: g('AUT') > 0, filter: g('FLT') > 0, spk: g('SPK') > 0, mk: g('MK1') > 0 || g('MK2') > 0, mkh: g('MKH') > 0, main,
      on: (k) => (g(`${k}_ON`) > 0) !== (k === 'V1' || k === 'V2'), vol: (k) => clamp(70 + g(`${k}_VD`), 0, 100) * main / 0.7 };
  }
  /** Sends an event only when its value changes, so what the pilot does by other ways (ATC window, keys) stays. */
  private send(k: string, v: number, quiet = false): void { if (this.sent.get(k) === v) return; this.sent.set(k, v); if (!quiet) this.sim.key(k, v); }

  /** pw: power of the six radio heads. */
  step(pw: boolean[]): void {
    const s = this.sim, P = [this.panel('L'), this.panel('R')], first = this.first; this.first = false;
    const live = (i: number): boolean => pw[i] && radioMode(s, i) > 0;
    // transmitter: the sim's own choice (ATC window, a key) moves the panel, and the panel the sim
    const now = Math.round(s.get('PILOT TRANSMITTER TYPE', 'enum')), tx = P[0].emg ? 0 : P[0].tx < 2 ? P[0].tx : 4;
    if (tx !== this.sent.get('PILOT_TRANSMITTER_SET')) { this.send('PILOT_TRANSMITTER_SET', tx, first); this.simTx = NaN; this.at = s.now(); }
    else if (s.now() - this.at > 1000) {   // the sim has had time to answer
      if (now !== this.simTx && !Number.isNaN(this.simTx) && now < 2 && !P[0].emg) { s.setL('EMB120_AUDL_TX', now); this.sent.set('PILOT_TRANSMITTER_SET', now); }
      this.simTx = now;
    }
    this.send('COPILOT_TRANSMITTER_SET', P[1].emg ? 1 : P[1].tx < 2 ? P[1].tx : 4, first);
    const heard = (k: string, com = -1): number => Math.max(0, ...P.map((p, i) => (com >= 0 && p.emg ? (com === i ? 100 : 0) : p.on(k) || (com >= 0 && p.auto && p.tx === com) ? Math.min(100, Math.round(p.vol(k))) : 0)));
    const put = (vol: number, on: boolean, sw: string, level: string): void => { const l = on && vol > 0; this.send(sw, l ? 1 : 0); if (l && level) this.send(level, vol); };
    put(heard('V1', 0), live(0), 'COM1_RECEIVE_SELECT', 'COM1_VOLUME_SET'); put(heard('V2', 1), live(1), 'COM2_RECEIVE_SELECT', 'COM2_VOLUME_SET');
    // identification tones: FILT takes the tone away and leaves the voice
    const ident = P.every((p) => !p.filter);
    put(heard('N1'), live(2) && ident, 'RADIO_VOR1_IDENT_SET', 'NAV1_VOLUME_SET_EX1'); put(heard('N2'), live(3) && ident, 'RADIO_VOR2_IDENT_SET', 'NAV2_VOLUME_SET_EX1');
    put(heard('A1'), live(4), 'RADIO_ADF_IDENT_SET', 'ADF_VOLUME_SET'); put(heard('D1'), live(2) && ident && !cb(this.sim, 'H23'), 'RADIO_DME1_IDENT_SET', '');
    // the sim starts with its own choice for these: the lamps take it, and from then on the keys rule
    if (first) { const v = s.get('MARKER SOUND', 'bool') > 0, h = s.get('MARKER BEACON SENSITIVITY HIGH', 'bool') > 0, k = s.get('SPEAKER ACTIVE', 'bool') > 0; if (v) s.setL('EMB120_AUDL_MK1', 1); if (h) s.setL('EMB120_AUDL_MKH', 1); if (k) s.setL('EMB120_AUDL_SPK', 1); this.sent.set('mk', v ? 1 : 0); this.sent.set('spk', k ? 1 : 0); this.sent.set('MARKER_BEACON_SENSITIVITY_HIGH', h ? 1 : 0); return; }
    this.flip('mk', P.some((p) => p.mk), 'MARKER SOUND', 'MARKER_SOUND_TOGGLE'); this.flip('spk', P.some((p) => p.spk), 'SPEAKER ACTIVE', 'TOGGLE_SPEAKER'); this.send('MARKER_BEACON_SENSITIVITY_HIGH', P.some((p) => p.mkh) ? 1 : 0);
  }
  private flip(k: string, on: boolean, is: string, toggle: string): void { const v = on ? 1 : 0; if (this.sent.get(k) === v) return; this.sent.set(k, v); if ((this.sim.get(is, 'bool') > 0) !== on) this.sim.key(toggle); }
}
