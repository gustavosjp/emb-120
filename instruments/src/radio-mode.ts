import { cb } from './breakers';
import { Sim } from './sim';

export const FIRST = [1, 1, 1, 1, 2];   // place of the mode switch in a fresh aircraft: ON, ON, ON, ON, ADF
/** Place of the mode switch: COM OFF ON SQ OFF, NAV OFF ON HLD, ADF OFF ANT ADF TONE. */
export const radioMode = (s: Sim, i: number): number => s.get(`L:EMB120_RAD${i}_MD`, 'number') + FIRST[i];
/** The ADF gives a bearing only in ADF; in ANT it is a plain receiver. */
export const adfBearing = (s: Sim): boolean => radioMode(s, 4) >= 2 && !cb(s, 'H21');
