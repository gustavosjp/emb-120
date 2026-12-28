import { cb } from './breakers';
import { apModes, ahrsOk, dcpOk, nav, receiver } from './nav';
import { fgcOk } from './autoflight';
import { LV, Sim } from './sim';

/**
 * Category II monitor, started with the CAT II REQUEST switches of the glareshield. Writes, per side: EMB120_CAT2_OK_n (0 dark, 1 amber, 2 green), _LOCCMP_n and _GSCMP_n (the two receivers
 * differ), _EXLOC_n and _EXGS_n (excessive deviation). The manual names the limits "CAT II limits" without a figure: localizer a third of a dot, glide slope one dot, comparators a third and two thirds [EST].
 */
const LOC = 1 / 3, GS = 1, CLOC = 1 / 3, CGS = 2 / 3;
export class Cat2 {
  private locAt = 0; private gsAt = 0; private readonly sent: Record<string, number> = {};
  private put(s: Sim, k: string, v: boolean | number): void { const q = Number(v); if (this.sent[k] !== q) { this.sent[k] = q; s.setL(`EMB120_CAT2_${k}`, q); } }

  step(s: Sim, now: number): void {
    const L = (n: string): number => s.get(`L:${n}`, 'number'), S = [1, 2] as const, req = S.map((k) => L(LV.cat2(k)) > 0);
    if (!req[0] && !req[1]) { this.locAt = this.gsAt = 0; for (const k of S) for (const n of ['OK', 'LOCCMP', 'GSCMP', 'EXLOC', 'EXGS']) this.put(s, `${n}_${k}`, 0); return; }
    const own = S.map((k) => nav(s, k, 0)), act = S.map((k) => nav(s, k)), m = apModes(s), ra = cb(s, 'H27') ? -1 : s.get('RADIO HEIGHT', 'feet');
    if (!own.every((n) => n.loc && n.valid)) this.locAt = 0; else if (!this.locAt) this.locAt = now; if (!this.locAt || !own.every((n) => n.gs)) this.gsAt = 0; else if (!this.gsAt) this.gsAt = now;
    const locOk = this.locAt > 0 && now - this.locAt >= 15000, gsOk = this.gsAt > 0 && now - this.gsAt >= 15000, ga = m.vert === 'GA', low = ra >= 0 && ra < 1000, band = ra >= 100 && ra <= 600;
    const ils = S.map((k, i) => dcpOk(s, k) && receiver(k, L(LV.navSource(k))) !== 0 && act[i].loc && act[i].valid && !act[i].bc);
    const exLoc = S.map((_, i) => req[i] && ils[i] && band && !ga && Math.abs(act[i].dev) > LOC), exGs = S.map((_, i) => req[i] && ils[i] && act[i].gs && band && !ga && Math.abs(act[i].gsDev) > GS);
    const all = locOk && gsOk && !own.some((n) => n.bc) && ra >= 0 && ils[0] && ils[1] && S.every((k) => ahrsOk(s, k) && fgcOk(s, k) && L(LV.ehsiFormat(k)) < 2 && [LV.composite, LV.dspXfr, LV.attXfr, LV.hdgXfr, LV.devLin].every((f) => L(f(k)) <= 0))
      && m.fd && m.ap && (m.lat === 'LOC' || m.latArm === 'LOC') && Math.abs(s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') - 25) < 1.5;
    S.forEach((k, i) => {
      const cmp = req[i] && ils[i] && low && !ga;
      this.put(s, `OK_${k}`, req[i] ? (all ? 2 : 1) : 0);
      this.put(s, `LOCCMP_${k}`, cmp && locOk && Math.abs(own[0].dev - own[1].dev) > CLOC); this.put(s, `GSCMP_${k}`, cmp && gsOk && Math.abs(own[0].gsDev - own[1].gsDev) > CGS);
      this.put(s, `EXLOC_${k}`, exLoc[i] || (exLoc[1 - i] && act[i].loc)); this.put(s, `EXGS_${k}`, exGs[i] || (exGs[1 - i] && act[i].loc));   // what one side finds shows on both
    });
  }
}
