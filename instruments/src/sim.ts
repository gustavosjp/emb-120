/** An aircraft near ours as the sim lists it: degrees and metres. */
export interface Traffic { uId: number; lat: number; lon: number; alt: number }
/** Everything the units read from or send to the sim goes through this, so the browser preview can stand in a fake. */
export interface Sim {
  /** An A: or L: variable (name without the "A:" prefix for A vars, "L:..." for local vars). */
  get(name: string, unit: string): number;
  getString(name: string): string;
  setL(name: string, value: number): void;
  /** A settable A: variable (name without the "A:"). */
  setA?(name: string, unit: string, value: number): void;
  /** A settable text variable. */
  setS?(name: string, value: string): void;
  /** A key event (K:...), with an optional value. */
  key(name: string, value?: number): void;
  /** Calls f when one of these key events comes (from a switch or the pilot's own controls); the event still reaches the sim. */
  onKey?(names: string[], f: (name: string) => void): void;
  /** The other aircraft around (GET_AIR_TRAFFIC); null = no answer. */
  traffic?(): Promise<Traffic[] | null>;
  /** Milliseconds, for blinking and timers. */
  now(): number;
  /** The sim itself, behind the failures (failures.ts). */
  raw?: Sim;
}

const heard: { names: string[]; f: (name: string) => void }[] = [];
let air: { call(n: string): Promise<Traffic[]> } | null = null, airReady = false, heardReady = false;
export const realSim: Sim = {
  get: (name, unit) => Number(SimVar.GetSimVarValue(name, unit)) || 0,
  getString: (name) => String(SimVar.GetSimVarValue(name, 'string') ?? ''),
  setL: (name, value) => { void SimVar.SetSimVarValue(`L:${name}`, 'number', value); },
  setA: (name, unit, value) => { void SimVar.SetSimVarValue(name, unit, value); },
  setS: (name, value) => { void SimVar.SetSimVarValue(name, 'string', value); },
  key: (name, value = 0) => { void SimVar.SetSimVarValue(`K:${name}`, 'number', value); },
  onKey: (names, f) => {   // the way of KeyEventManager in @microsoft/msfs-sdk; 0 = the event is passed on
    const g = (typeof globalThis !== 'undefined' ? globalThis : window) as unknown as { RegisterViewListener?: (n: string, ready: () => void) => void; Coherent?: { on(n: string, h: (k: string) => void): void; call(n: string, ...a: unknown[]): unknown } };
    if (!g.RegisterViewListener || !g.Coherent) return;
    heard.push({ names, f }); if (heard.length > 1) { if (heardReady) for (const n of names) g.Coherent.call('INTERCEPT_KEY_EVENT', n, 0); return; }   // one listener for all who ask
    g.RegisterViewListener('JS_LISTENER_KEYEVENT', () => { heardReady = true; g.Coherent?.on('keyIntercepted', (k) => { for (const q of heard) if (q.names.includes(k)) q.f(k); }); for (const q of heard) for (const n of q.names) g.Coherent?.call('INTERCEPT_KEY_EVENT', n, 0); });
  },
  traffic: () => {   // the way of TrafficInstrument in @microsoft/msfs-sdk
    const g = (typeof globalThis !== 'undefined' ? globalThis : window) as unknown as { RegisterViewListener?: (n: string, ready?: () => void) => { call(n: string): Promise<Traffic[]> } };
    if (!air && g.RegisterViewListener) air = g.RegisterViewListener('JS_LISTENER_AIR_TRAFFIC', () => { airReady = true; });
    return air && airReady ? Promise.race([air.call('GET_AIR_TRAFFIC'), new Promise<null>((r) => { setTimeout(() => r(null), 1000); })]) : Promise.resolve(null);
  },
  now: () => Date.now(),
};

/** VMO, kt: lower down it is less, for bird strikes. */
export const vmoAt = (s: Sim): number => (s.get('PRESSURE ALTITUDE', 'feet') < 8000 ? 250 : 272);

/** Local variables of this aircraft (all start at 0 = the default choice). side: 1 pilot, 2 copilot. */
export const LV = {
  ehsiFormat: (side: number) => `EMB120_EHSI_FMT_${side}`,     // 0 HSI, 1 ARC, 2 MAP
  ehsiRange: (side: number) => `EMB120_EHSI_RNG_${side}`,      // index into RANGES
  ehsiRdr: (side: number) => `EMB120_EHSI_RDR_${side}`,        // 1 = weather on the EHSI (RDR of the DCP)
  navSource: (side: number) => `EMB120_NAVSRC_${side}`,        // 0 = on-side VOR/LOC, 1 = cross-side, 2 = LRN (GPS)
  crsPre: (side: number) => `EMB120_CRSPRE_${side}`,           // preselected course: 0 none, else the source above + 1
  brg: (side: number) => `EMB120_BRG_${side}`,                 // bearing pointer: 0 none, else 1 + index into BRG_SRC (nav.ts)
  menu: (side: number) => `EMB120_DCPMENU_${side}`,            // menu of the DCP on the EHSI: 0 none, 1 CRS ACT, 2 CRS PRE, 3 BRG
  menuSel: (side: number) => `EMB120_DCPSEL_${side}`,          // the source in its box
  crsCtl: (side: number) => `EMB120_CRSCTL_${side}`,           // the CRS knob of the CHP turns: 0 the active arrow, 1 the preselected one
  dh: (side: number) => `EMB120_DH_${side}`,                   // decision height, feet (0 = not set)
  dhPull: (side: number) => `EMB120_DHPULL_${side}`,           // 1 = DH SET knob pulled: the setting shows at any height
  dimA: (side: number) => `EMB120_DIMA_${side}`,               // EADI and EHSI dimmed: 0 full brightness .. 1 dark (DIM of the DCP)
  dimH: (side: number) => `EMB120_DIMH_${side}`,
  navData: (side: number) => `EMB120_NAVDTA_${side}`,          // 0 TTG, 1 GSP, 2 ET, 3 wind (NAV DATA of the CHP)
  etState: (side: number) => `EMB120_ETST_${side}`,            // elapsed time: 0 at zero, 1 running, 2 stopped
  etTime: (side: number) => `EMB120_ETT_${side}`,              // running: E:SIMULATION TIME at the start; stopped: seconds counted
  raTest: (side: number) => `EMB120_RATST_${side}`,            // time of the last push on RA TST (E:SIMULATION TIME)
  // EFIS CONTROL PANEL, one per pilot
  composite: (side: number) => `EMB120_SW_COMP_${side}`,       // 0 OFF, 1 EADI, 2 EHSI
  dspXfr: (side: number) => `EMB120_SW_DSPX_${side}`,          // 1 = the displays of this side are driven by the MPU
  attXfr: (side: number) => `EMB120_SW_ATTX_${side}`,          // 1 = attitude from the opposite AHRS
  hdgXfr: (side: number) => `EMB120_SW_HDGX_${side}`,
  devLin: (side: number) => `EMB120_SW_DEVLIN_${side}`,        // 1 = VOR deviation in miles
  monitor: 'EMB120_ATTMON_T',                                  // time of the last push on ATT/HDG MONITOR or ALARM CANCEL
  cat2: (side: number) => `EMB120_CAT2_${side}`,               // CAT II REQUEST pushed in
  mfdFormat: 'EMB120_MFD_FMT',                                 // 0 RDR, 1 NAV, 2 both, 3 checklist pages, 4 SELECT menu of the NAV sources
  mfdRange: 'EMB120_MFD_RNG',
  // weather radar panel WXP-85
  wxMode: 'EMB120_WXR_MODE', wxGain: 'EMB120_WXR_GAIN', wxTilt: 'EMB120_WXR_TILT', wxRange: 'EMB120_WXR_RNG', wxHold: 'EMB120_WXR_HLD', wxStab: 'EMB120_WXR_STB', wxTgt: 'EMB120_WXR_TGT',   // gain: steps below MAX; stab: 1 = OFF
  wxOn: 'EMB120_WXR_ON_T',                                     // when its 60 s warm-up began (E:SIMULATION TIME), 0 = off
  softRide: 'EMB120_AP_SR',
  apXfr: 'EMB120_AP_XFR',                                      // autopilot computer in use: 0 the pilot's, 1 the copilot's
  altPre: 'EMB120_ALT_PRE',                                    // altitude preselector, feet (autoflight.ts)
};
export const RANGES = [5, 10, 25, 50, 100, 200, 300, 600];   // EFIS ranges; the MFD stops at 300
export const WX_RANGES = [10, 25, 50, 100, 200, 300];
