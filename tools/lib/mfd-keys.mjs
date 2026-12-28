// Keys on the bezel of the MFD, shared by the model (make-cockpit), its click areas (one-page) and the behaviours (make-cfgs).
// [id, legend, u, v] in metres on the main panel, u from the centre of the tube. A click sends H:EMB120_MFD_<id> (instruments/src/units/mfd.ts).
const SIDE = 0.0708;
export const MFD_KEYS = [
  ...['RDR', 'NAV', 'RMT', 'PGE', 'EMG'].map((id, i) => [id, id, -SIDE, 0.0770 - i * 0.0150]),
  ...[0, 1, 2, 3].map((i) => [`LS${i + 1}`, '\u25C4', SIDE, 0.0755 - i * 0.0175]),
  ...[['UP', '\u25B2'], ['DN', '\u25BC'], ['RCL', 'RCL'], ['SKP', 'SKP'], ['CLR', 'CLR']].map(([id, t], i) => [id, t, -0.032 + i * 0.016, -0.0155]),
];
export const MFD_STICK = { u: 0.0690, v: -0.0125 }, MFD_PWR = { u: -0.0715, v: 0.0925 }, MFD_INT = { u: 0.0715, v: 0.0925 };
