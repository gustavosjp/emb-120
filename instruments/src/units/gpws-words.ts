/** Words of the ground proximity warning unit and the height call-outs, most urgent first; order of L:EMB120_SND_GPWS (1 = the first). Read by tools/make-sound.mjs. */
export const GPWS_WORDS = ['STALL', 'WINDSHEAR', 'PULL UP', 'TERRAIN', 'TOO LOW TERRAIN', 'TOO LOW GEAR', 'TOO LOW FLAPS', 'SINK RATE', 'DONT SINK', 'GLIDESLOPE', 'BANK ANGLE', 'MINIMUMS', 'APPROACHING MINIMUMS',
  'TEN', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'ONE HUNDRED', 'FIVE HUNDRED', 'ONE THOUSAND', 'TWENTY FIVE HUNDRED'] as const;
export type GpwsWord = (typeof GPWS_WORDS)[number];
