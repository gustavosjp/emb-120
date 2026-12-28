import { Unit } from '../draw';
import { Sim } from '../sim';
import { Aux, Overhead } from './aux-page';
import { Alt, Asi } from './analog';
import { Eadi } from './eadi';
import { Ehsi } from './ehsi';
import { Dials, ENGINE, FUEL } from './eng';
import { Fmc, NavDb } from './fmc';
import { Radios } from './radios';
import { Mfd } from './mfd';
import { ApPanel, Dcp, Wxp } from './panels';
import { VsiTa } from './vsi-ta';

/** The unit named in the gauge URL (?unit=EADI&side=1), see tools/cockpit-layout.mjs. */
export function createUnit(name: string, side: number, sim: Sim, db?: NavDb): Unit {
  switch (name) {
    case 'EADI': return new Eadi(sim, side);
    case 'EHSI': return new Ehsi(sim, side);
    case 'MFD': return new Mfd(sim);
    case 'ENG': return new Dials(sim, ENGINE);
    case 'FUEL': return new Dials(sim, FUEL);
    case 'RAD': return new Radios(sim);
    case 'FMC': return new Fmc(sim, db);
    case 'AUX': return new Aux(sim);
    case 'OVH': return new Overhead(sim);
    case 'ASI': return new Asi(sim, side);
    case 'ALT': return new Alt(sim, side);
    case 'VSI': return new VsiTa(sim, side);
    case 'AP': return new ApPanel(sim);
    case 'DCP': return new Dcp(sim, side);
    case 'WXP': return new Wxp(sim);
    default: return { draw: (ctx, w, h) => { ctx.fillStyle = '#300'; ctx.fillRect(0, 0, w, h); } };
  }
}
