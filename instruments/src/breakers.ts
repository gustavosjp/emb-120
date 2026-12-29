import type { Sim } from './sim';

/** Circuit breakers of the overhead (tools/breakers.mjs). Name = row + column, 'G22'. L:EMB120_CB_<name> = 1 when pulled. */
export const ROWS: Record<string, [first: number, last: number, empty: number[]]> = {
  J: [5, 30, [19, 20]], H: [4, 31, [9]], G: [3, 32, []], F: [2, 33, [11, 25]], E: [1, 34, []], D: [1, 34, [1, 2, 3]], C: [1, 34, [1, 33]], B: [1, 34, [5, 18, 30]], A: [1, 34, [17, 34]],
};
export const breakerIds = (): string[] => {
  const q: string[] = []; for (const r in ROWS) for (let c = ROWS[r][0]; c <= ROWS[r][1]; c++) if (ROWS[r][2].indexOf(c) < 0) q.push(r + c);
  return q;
};
/** Is one of these pulled? 'F26+F27' counts only with both out: two supplies, either is enough. */
export const cb = (s: Sim, ...ids: string[]): boolean => ids.some((e) => e.split('+').every((k) => s.get(`L:EMB120_CB_${k}`, 'bool') > 0));

/** Landing gear lever DOWN. With B25 (LANDING GEAR UP/DOWN CONTROL) out, or the free fall selector in EMERG, it moves on its own and the sim's handle stays where it was (tools/lib/gear-free-fall.mjs). */
export const gearLoose = (s: Sim): boolean => cb(s, 'B25') || s.get('L:EMB120_FF_SEL', 'bool') > 0;
export const gearLever = (s: Sim): boolean => s.get(gearLoose(s) ? 'L:EMB120_GEAR_LEVER' : 'GEAR HANDLE POSITION', 'bool') > 0;

/** Breakers behind the overhead switches: with one of them out the lever still moves, but the system is as with the switch OFF. What a system does without its
 * power (valve shut, heater cold) is read from the breaker's name; the manual at hand does not list it [EST]. */
export const GATE: Record<string, string[]> = {
  INV1: ['F2'], INV2: ['F3'], AUXG1: ['G7'], AUXG2: ['G8'],
  PMP_LF: ['E18', 'E22'], PMP_LR: ['E19', 'E23'], PMP_RR: ['E20', 'E24'], PMP_RF: ['E21', 'E25'],
  HYD1: ['J7', 'J13'], HYD2: ['J8', 'J14'], RUD1: ['F16'], RUD2: ['F17'], ASK_I: ['B28'], ASK_O: ['B29'],
  FTHR1: ['C7'], FTHR2: ['C8'], PSYNC: ['C4'], EEC1: ['D6'], EEC2: ['D7'], BLD1: ['C27'], BLD2: ['C28'], PACK1: ['C29'], PACK2: ['C30'], XBLD: ['C31'], RECIRC1: ['C21'], RECIRC2: ['C22'],
  LETMR: ['A1+A2'], PRTMR: ['B3+B4', 'B1+B2'], INL1: ['A3'], INL2: ['A4'], TAT: ['A7'], SLIP: ['A9'], AOA1: ['A11'], AOA2: ['A13'], PIT1: ['B12'], PIT2: ['B14'], PITX: ['B16'],
  WSH1: ['B6', 'B7'], WSH2: ['B8', 'B9'], WIP1: ['B10'], WIP2: ['B11'], SMKDET: ['E15'], NOSMK: ['A33'], BELTS: ['A33'], BKB: ['G11'],
};
/** Position that means OFF, where it is not 0. */
export const REST: Record<string, number> = { LETMR: 1, PRTMR: 1 };

/** Breakers of the indications: the annunciator stays dark. */
export const DARK: Record<string, string[]> = {
  EEC1: ['D8'], EEC2: ['D9'], XFEED: ['E29'], RUD_G: ['E16'], RUD_B: ['E17'], TAT: ['A8'], SLIP: ['A10'], AOA1: ['A12'], AOA2: ['A14'], PIT1: ['B13'], PIT2: ['B15'], PITX: ['B17'],
  APU_FIRE: ['C9'], APU_DET: ['C10'], APU_BTL: ['C11'], APU_ABLE: ['C11'], APU_FSOV: ['C13'], APU_DUCT: ['C17'], MON: ['A5+A6'],
  ESS115: ['F6'], EMG115: ['F6'], BUS1: ['F7'], BUS2: ['F8'], EMBUS: ['F9+F10'], BRK_LO: ['B27'], BRK_LI: ['B27'], BRK_RI: ['B27'], BRK_RO: ['B27'], DR_ACT: ['A32'], DR_FWD: ['A32'], DR_CRG: ['A32'], DR_SVC: ['A32'],
};
for (const i of [1, 2]) { for (const k of ['LP', 'LL', 'MP', 'OH', 'FL', 'EP']) DARK[`HY${i}_${k}`] = ['J17']; for (const k of ['DOH', 'PACK', 'BOH', 'DLK', 'BCL']) DARK[`${k}${i}`] = [`C${18 + i}`]; }
