/** The sim's globals that @microsoft/msfs-sdk expects, for the browser preview and the tests. Import it before anything else. Not shipped. */
const g = globalThis as any;
const list = (p: string, n: string[]): object => { const o: Record<string, unknown> = {}; n.forEach((k, i) => { o[`${p}${k}`] = i; o[i] = `${p}${k}`; }); return o; };
g.BaseInstrument ??= g.HTMLElement ?? class {};
g.ApproachType ??= list('APPROACH_TYPE_', ['UNKNOWN', 'GPS', 'VOR', 'NDB', 'ILS', 'LOCALIZER', 'SDF', 'LDA', 'VORDME', 'NDBDME', 'RNAV', 'LOCALIZER_BACK_COURSE']);
g.RunwayDesignator ??= list('RUNWAY_DESIGNATOR_', ['NONE', 'LEFT', 'RIGHT', 'CENTER', 'WATER', 'A', 'B']);
g.SimVar ??= { GetSimVarValue: () => 0, SetSimVarValue: () => Promise.resolve(), GetRegisteredId: () => 0, GetSimVarValueFastReg: () => 0 };
g.Facilities ??= { getMagVar: () => -21.5 };
g.RegisterGenericDataListener ??= () => ({ send: () => undefined, onDataReceived: () => undefined });
g.Utils ??= { Clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)) };
g.Avionics ??= { Utils: { DEG2RAD: Math.PI / 180, RAD2DEG: 180 / Math.PI } };
g.requestAnimationFrame ??= () => 0;
export {};
