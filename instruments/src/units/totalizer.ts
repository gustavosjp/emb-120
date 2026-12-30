import { cb } from '../breakers';
import { powered } from '../nav';
import { Sim } from '../sim';
import { fuelQtyLb } from './eng';

const PULL = 3;   // seconds the knob is held out before it sets

/**
 * FUEL TOTALIZER of the pedestal, pounds: FU = used, FR = remaining; FCTN changes between them. PULL TO SET held out 3 s: FU goes back to zero, FR takes the
 * total of the quantity indicators; turned, it moves FR up or down. Positions live in L:EMB120_TOT_*; the clicks are in tools/make-cfgs.mjs.
 * [EST] A flight starts with FR shown, equal to the indicators. The unit does not count without power.
 */
export class Totalizer {
  private seen = [NaN, NaN]; private set = false;

  init(s: Sim): void {
    this.seen = [NaN, NaN]; this.set = false;
    s.setL('EMB120_TOT_FR_ON', 1); s.setL('EMB120_TOT_USED', 0); s.setL('EMB120_TOT_FR', total(s)); s.setL('EMB120_TOT_PULL_T', 0);
  }

  step(s: Sim): void {
    const on = totalizerOn(s), now = s.get('E:SIMULATION TIME', 'second');
    let burnt = 0;
    [1, 2].forEach((i, j) => {   // the sim's counter starts again with each engine start
      const q = s.get(`GENERAL ENG FUEL USED SINCE START:${i}`, 'pounds'), d = q - this.seen[j]; this.seen[j] = q; if (d > 0 && d < 500) burnt += d;
    });
    if (!on) return;
    if (burnt > 0) { s.setL('EMB120_TOT_USED', s.get('L:EMB120_TOT_USED', 'number') + burnt); s.setL('EMB120_TOT_FR', Math.max(0, s.get('L:EMB120_TOT_FR', 'number') - burnt)); }
    const t = s.get('L:EMB120_TOT_PULL_T', 'number');
    if (!(t > 0)) this.set = false;
    else if (!this.set && now - t >= PULL) { this.set = true; if (s.get('L:EMB120_TOT_FR_ON', 'number') > 0) s.setL('EMB120_TOT_FR', total(s)); else s.setL('EMB120_TOT_USED', 0); }
  }
}

const total = (s: Sim): number => fuelQtyLb(s, 1) + fuelQtyLb(s, 2);
/** Power on the aircraft and its breaker (F33) in. */
export const totalizerOn = (s: Sim): boolean => powered(s) && !cb(s, 'F33');
/** What the two windows show: letters, and four digits of which the last is always zero. */
export const totalizer = (s: Sim): [string, string] => {
  const fr = s.get('L:EMB120_TOT_FR_ON', 'number') > 0;
  return [fr ? 'Fr' : 'FU', String(Math.min(9990, Math.max(0, Math.floor(s.get(`L:EMB120_TOT_${fr ? 'FR' : 'USED'}`, 'number') / 10) * 10)))];
};
