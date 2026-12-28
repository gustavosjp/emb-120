// The few sim globals this code touches (the full typings live in @microsoft/msfs-types).
declare const SimVar: {
  GetSimVarValue(name: string, unit: string, dataSource?: string): any;
  SetSimVarValue(name: string, unit: string, value: any, dataSource?: string): Promise<void>;
};
declare class BaseInstrument extends HTMLElement {}
declare function registerInstrument(name: string, cls: any): void;
/** For map.ts. */
declare const EBingReference: { SEA: any };
declare const Utils: { Translate(s: string): string };
