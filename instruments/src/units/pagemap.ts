/**
 * The one cockpit page: [x, y, w, h] in pixels of every screen on it (w, h = the unit's own page, tools/cockpit-layout.mjs). One [VCockpit] for all of them, since
 * with 21 the sim kept only the first one refreshing (0.8.0 to 0.8.6). Valid JSON after the "=": tools/lib/page.mjs reads this file.
 */
export const PAGEMAP = {
  "OVH": [0, 0, 1024, 1200], "AUX": [1032, 0, 1024, 1024], "WXP": [1032, 1032, 768, 160],
  "EADI1": [0, 1208, 512, 400], "EHSI1": [520, 1208, 512, 400], "EADI2": [1040, 1208, 512, 400], "EHSI2": [1560, 1208, 512, 400],
  "ENG": [0, 1616, 416, 1024], "MFD": [424, 1616, 512, 400], "FMC": [944, 1616, 512, 372], "RAD": [1464, 1616, 512, 336],
  "AP": [424, 2024, 512, 192], "DCP1": [944, 2024, 240, 96], "DCP2": [1192, 2024, 240, 96],
  "ASI1": [424, 2224, 256, 256], "ALT1": [688, 2224, 256, 256], "VSI1": [1648, 2024, 356, 356], "FUEL": [1216, 2224, 424, 424],
  "ASI2": [424, 2488, 256, 256], "ALT2": [688, 2488, 256, 256], "VSI2": [1648, 2388, 356, 356]
};
