/** Annunciators of the overhead: one 102.4 x 56 px cell each on the lower part of the page OVH, in this order (ten per row). Shared with tools/make-cockpit.mjs. */
export const OVH_PX = [1024, 1200] as const, CELL = { top: 512, w: 102.4, h: 56, cols: 10 } as const;
export const OVH_LIGHTS = [
  'INV1', 'ESS115', 'ESS26', 'EMG115', 'EMG26', 'INV2', 'AUXG1', 'EMBUS', 'AUXG2', 'XFER', 'CBUS', 'BATT', 'BUS1', 'GEN1', 'BUS2', 'GEN2',
  'DR_ACT', 'DR_FWD', 'DR_CRG', 'DR_SVC',
  'APU_START', 'APU_OIL', 'APU_FUEL', 'APU_FSOV', 'APU_GEN', 'APU_BLD', 'APU_DUCT', 'APU_FIRE', 'APU_DET', 'APU_BTL', 'APU_ABLE',
  'FILT1', 'FTMP1', 'FPRS1', 'FILT2', 'FTMP2', 'FPRS2', 'XFEED', 'PMP_LF', 'PMP_LR', 'PMP_RR', 'PMP_RF', 'AFTHR', 'EEC1', 'EEC2', 'IGN1', 'IGN2',
  'RUD_G', 'RUD_OB', 'RUD_B', 'FLP_ASY', 'FLP_CTL', 'FLP_DIS', 'BRK_LO', 'BRK_LI', 'BRK_RO', 'BRK_RI', 'PARK_LP', 'ASK_O', 'ASK_I', 'ICE_INOP',
  'HY1_LP', 'HY1_LL', 'HY1_MP', 'HY1_OH', 'HY1_FL', 'HY1_EP', 'HY2_LP', 'HY2_LL', 'HY2_MP', 'HY2_OH', 'HY2_FL', 'HY2_EP',
  'LE0', 'LE1', 'LE2', 'LE3', 'LE4', 'LE5', 'LE6', 'LE7', 'LE8', 'LE9', 'LE10', 'LE11', 'PRP_L', 'PRP_R', 'PRP_N', 'INL_N1', 'INL_F1', 'INL_N2', 'INL_F2', 'MON', 'TAT', 'PIT1', 'PIT2', 'PITX', 'SLIP', 'AOA1', 'AOA2',
  'WS_ON1', 'WS_F1', 'WS_ON2', 'WS_F2',
  'DOH1', 'PACK1', 'BOH1', 'DLK1', 'BCL1', 'DOH2', 'PACK2', 'BOH2', 'DLK2', 'BCL2', 'XBLD',
] as const;
export type Light = (typeof OVH_LIGHTS)[number];
/** Flap computer bars, in the free cells after the last light: OUTBD L R, NAC L R, INBD L R, COMD; 9 segments each, placed on the model by tools/one-page.mjs. */
export const FLAP_BARS = { x: 512, y: 1128, w: 73, h: 72, n: 7, seg: 9 } as const;
