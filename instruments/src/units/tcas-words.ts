/** Words of the TCAS in the order of their number in L:EMB120_SND_TCAS (1 = the first): the phrases of version 7.1. Read by tools/finish/vsita43.py. */
export const TCAS_WORDS = ['TRAFFIC TRAFFIC', 'CLIMB CLIMB', 'DESCEND DESCEND', 'INCREASE CLIMB', 'INCREASE DESCENT', 'CLIMB NOW', 'DESCEND NOW', 'LEVEL OFF', 'MONITOR VERTICAL SPEED', 'MAINTAIN VERTICAL SPEED', 'CLEAR OF CONFLICT', 'TCAS SYSTEM TEST OK', 'CROSSING CLIMB', 'CROSSING DESCEND'] as const;
export type TcasWord = (typeof TCAS_WORDS)[number];
