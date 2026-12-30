/**
 * Figures of the EMB-120ER (PW118) for the tablet's tables and calculators. Weights in kilograms and distances in metres unless said otherwise.
 * No table exists here for takeoff torque, wind, slope or wet runway: the tablet leaves those to the pilot and says so.
 */
export const KG = 2.204623;

/** Structural limits. */
export const LIMIT = { mzfw: 10900, mtow: 11990, mlw: 11700, mtw: 12070, fuel: 2600, bagRear: 550, bagRearAft: 258 };

/** V1, VR and V2, KIAS: flap 15, balanced field, bleed off, EEC on, set power on the brakes. Per pressure altitude, four temperatures, each with a column per weight; null = none. */
export const VSPD: { kg: number[]; alt: number[]; rows: [number, ([number, number, number] | null)[]][][] } = {
  kg: [8000, 9000, 10000, 11000, 12000], alt: [0, 2000, 4000, 6000, 8000, 10000],
  rows: [
    [[-54, [[107, 113, 132], [106, 112, 128], [106, 112, 124], [107, 112, 121], [109, 112, 118]]], [-11, [[102, 109, 125], [101, 108, 120], [102, 108, 117], [104, 108, 114], [113, 115, 118]]], [30, [[97, 105, 118], [98, 105, 114], [100, 105, 111], [107, 110, 113], [116, 118, 118]]], [50, [[92, 96, 102], [97, 99, 102], [108, 109, 108], [115, 115, 116], [122, 122, 118]]]],
    [[-54, [[105, 111, 129], [105, 111, 125], [104, 111, 121], [106, 111, 119], [110, 113, 118]]], [-17, [[100, 107, 122], [100, 107, 119], [102, 107, 115], [104, 108, 113], [114, 116, 118]]], [22, [[95, 104, 116], [97, 103, 112], [100, 103, 109], [108, 111, 113], [117, 119, 118]]], [46, [[91, 94, 99], [99, 101, 102], [108, 108, 108], [117, 117, 113], [124, 124, 118]]]],
    [[-54, [[103, 110, 126], [103, 109, 122], [103, 109, 119], [105, 109, 116], [112, 114, 118]]], [-20, [[99, 106, 120], [98, 106, 116], [101, 106, 113], [106, 109, 113], [115, 117, 118]]], [15, [[94, 102, 113], [97, 102, 110], [100, 103, 108], [109, 112, 113], [118, 119, 118]]], [42, [[90, 93, 96], [101, 102, 102], [110, 110, 108], [119, 119, 113], [125, 125, 118]]]],
    [[-54, [[101, 108, 123], [100, 107, 119], [102, 107, 116], [104, 107, 113], [114, 116, 118]]], [-24, [[96, 105, 118], [98, 105, 114], [100, 105, 111], [107, 110, 113], [116, 118, 118]]], [8, [[93, 101, 111], [96, 101, 108], [101, 104, 108], [110, 112, 113], [119, 119, 118]]], [38, [[92, 95, 96], [104, 104, 102], [112, 112, 108], [121, 121, 113], [127, 127, 128]]]],
    [[-54, [[98, 106, 120], [98, 106, 116], [101, 106, 113], [106, 109, 113], [115, 117, 118]]], [-27, [[97, 103, 115], [97, 103, 112], [99, 103, 109], [108, 111, 113], [117, 119, 118]]], [0, [[93, 99, 108], [95, 99, 105], [102, 105, 108], [111, 113, 113], [120, 120, 118]]], [34, [[94, 96, 96], [105, 105, 102], [114, 114, 108], [122, 122, 113], [129, 129, 128]]]],
    [[-54, [[97, 104, 117], [100, 104, 113], [102, 104, 110], [108, 110, 113], [116, 118, 118]]], [-6, [[94, 98, 105], [96, 98, 102], [105, 106, 108], [112, 114, 113], [121, 121, 118]]], [10, [[91, 94, 98], [100, 101, 102], [109, 109, 108], [118, 118, 113], [125, 125, 118]]], [30, [[97, 98, 96], [106, 106, 102], [115, 115, 103], null, null]]],
  ],
};
/** Final segment climb speed and landing reference speeds by weight, KIAS. */
export const VREF = { kg: [8000, 8500, 9000, 9500, 10000, 10500, 11000, 11500, 12000], vfs: [125, 128, 132, 135, 138, 140, 143, 146, 150], f25: [105, 107, 110, 113, 115, 118, 121, 124, 127], f45: [97, 99, 102, 105, 107, 110, 112, 115, 117] };

/** Takeoff field length, flap 15, dry paved level runway, no wind, bleed off, EEC on. Rows: pressure altitude; columns: 8,250 to 12,000 kg every 250. */
export const TKOF = {
  kg0: 8250, step: 250, alt: [0, 2000, 4000, 6000, 8000],
  isa: [
    [1003, 1016, 1034, 1052, 1075, 1097, 1123, 1148, 1185, 1227, 1269, 1312, 1366, 1442, 1532, 1645],
    [1043, 1057, 1075, 1093, 1116, 1141, 1173, 1210, 1256, 1308, 1364, 1436, 1507, 1600, 1716, 1850],
    [1102, 1112, 1128, 1149, 1174, 1201, 1240, 1287, 1338, 1401, 1482, 1566, 1671, 1792, 1924, 2108],
    [1139, 1153, 1176, 1204, 1235, 1266, 1309, 1363, 1435, 1503, 1596, 1685, 1805, 1902, 2076, 2222],
    [1256, 1276, 1311, 1345, 1379, 1423, 1500, 1558, 1658, 1739, 1850, 1934, 2065, 2164, 2346, 2522],
  ],
  isa15: [
    [1031, 1046, 1064, 1083, 1106, 1131, 1161, 1195, 1240, 1289, 1341, 1402, 1478, 1551, 1672, 1832],
    [1093, 1103, 1119, 1140, 1167, 1192, 1230, 1278, 1331, 1393, 1477, 1560, 1665, 1793, 1935, 2112],
    [1145, 1158, 1179, 1206, 1238, 1269, 1310, 1365, 1439, 1505, 1597, 1682, 1805, 1898, 2064, 2245],
    [1218, 1243, 1277, 1313, 1356, 1406, 1477, 1547, 1645, 1727, 1836, 1914, 2055, 2172, 2339, 2525],
    [1292, 1334, 1383, 1457, 1521, 1609, 1695, 1807, 1890, 1989, 2091, 2206, 2331, 2509, 2703, 2822],
  ],
};

/** Takeoff weight limited by the climb, flap 15, bleed off, EEC on: [outside temperature, kg] for each pressure altitude, up to ISA + 35. */
export const CLIMB: { alt: number; pts: [number, number][] }[] = [
  { alt: 0, pts: [[15.1, 12431], [33.2, 12285], [50, 10203]] },
  { alt: 2000, pts: [[11.25, 12307], [25.05, 12178], [45, 9941]] },
  { alt: 4000, pts: [[7.1, 12169], [17, 12036], [42.3, 9541]] },
  { alt: 6000, pts: [[3, 12006], [9, 11916], [37.1, 9125]] },
  { alt: 8000, pts: [[-1, 11676], [1.05, 11641], [33.1, 8691]] },
];

/** Landing field length, flap 45, dry level runway, no wind, ISA: metres at 8,000 and at 12,000 kg. */
export const LAND = { alt: [0, 2000, 4000, 6000, 8000, 10000], kg: [8000, 12000], m: [[1067, 1403], [1111, 1471], [1160, 1537], [1212, 1609], [1269, 1682], [1382, 1834]] };

/** Payload against range at FL250, ISA, reserves for 100 NM and 45 minutes, for an aircraft of 7,628 kg empty and equipped. */
export const RANGE = {
  bow: 7628, maxPayload: 3272,
  fast: [[308, 3272], [1382, 1780], [1452, 0]] as [number, number][],
  long: [[322, 3272], [1517, 1778], [1745, 0]] as [number, number][],
  /** Takeoff weight lines at maximum cruise speed: kg, then two points (range, payload). */
  tow: [
    [9000, 0, 775, 612, 0], [9250, 0, 1022, 787, 0], [9500, 0, 1272, 962, 0], [9750, 0, 1524, 1130, 0], [10000, 0, 1770, 1305, 0], [10250, 0, 2022, 1452, 30],
    [10500, 0, 2270, 1440, 310], [10750, 0, 2520, 1430, 540], [11000, 0, 2770, 1418, 800], [11250, 0, 3025, 1407, 1055], [11500, 0, 3268, 1400, 1300],
    [11750, 150, 3272, 1388, 1545], [11990, 308, 3272, 1382, 1780],
  ],
};

/** Balance: arms in feet from the datum, as in flight_model.cfg; envelope in % MAC and pounds. */
export const BALANCE = {
  macLe: 314.45, mac: 78.74, emptyLb: 15823, emptyArm: 27.71,
  /** Payload stations of the sim, 1-based: pilot, copilot, attendant, rows 1-3, 4-7, 8-10, rear and front baggage. */
  arm: [12, 12, 13.9, 20.59, 28.34, 36.08, 43.59, 12.26], fuelArm: 28.17, paxLb: 170, crewLb: [190, 190, 150],
  ground: [[6, 14330], [6, 18297], [18.2, 24030], [21.9, 25794], [23.3, 26433], [42, 26433], [42, 15873]] as [number, number][],
/** Wider limits in flight, drawn only as far as they are known: forward and aft. */
  flight: [[[4, 14330], [4, 18297], [13.4, 22707], [19.5, 25353]], [[43.5, 25353], [44, 22707], [44, 15873]]] as [number, number][][],
};

/** Turning radii on the ground, metres, by nose wheel angle: nose, nose wheel, outer gear, inner gear, outer wing tip, inner wing tip, tail. */
export const TURN = {
  deg: [30, 35, 40, 45, 50],
  r: [[15.24, 14.16, 15.66, 8.52, 21.99, 2.28, 18.96], [13.59, 12.37, 13.54, 6.39, 19.87, 0.63, 17.27], [12.42, 11.06, 11.89, 4.75, 18.22, 1.69, 16.02],
    [11.55, 10.08, 10.55, 3.41, 16.88, 2.98, 15.06], [10.9, 9.32, 9.43, 2.29, 15.76, 4.08, 14.3]],
  pavement180: 18.85,
};
export const SIZE = { length: 20, span: 19.78, height: 6.35, wheelbase: 6.98, track: 6.58 };

/** Fuel sticks under each wing, 1 (root) to 4 (tip): litres in that wing at reading 0.1, litres for each unit more, highest reading. */
export const STICK = [[233, 41.7, 9.5], [505, 39.19, 7.5], [724, 49.22, 6.5], [971, 51.67, 5.5]];

/** Dials: name, unit, end of scale, bands [from, to, colour]. */
export type Band = [number, number, 'ok' | 'warn' | 'bad'];
export const DIALS: { id: string; pt: string; en: string; unit: string; min: number; max: number; bands: Band[]; notePt?: string; noteEn?: string }[] = [
  { id: 'trq', pt: 'Torque', en: 'Torque', unit: '%', min: 0, max: 120, bands: [[0, 100, 'ok'], [100, 110, 'warn'], [110, 120, 'bad']] },
  { id: 't6', pt: 'T6', en: 'T6', unit: '°C', min: 0, max: 1000, bands: [[400, 800, 'ok'], [800, 816, 'warn'], [816, 1000, 'bad']] },
  { id: 'nh', pt: 'NH e NL', en: 'NH and NL', unit: '%', min: 0, max: 110, bands: [[62, 100, 'ok'], [100, 110, 'bad']] },
  { id: 'np', pt: 'Np, hélice', en: 'Np, propeller', unit: '%', min: 0, max: 110, bands: [[50, 100, 'ok'], [100, 110, 'bad']], notePt: '100 % = 1.300 rpm', noteEn: '100 % = 1,300 rpm' },
  { id: 'oilp', pt: 'Pressão do óleo', en: 'Oil pressure', unit: 'psi', min: 0, max: 100, bands: [[0, 40, 'bad'], [40, 55, 'warn'], [55, 65, 'ok'], [65, 70, 'warn'], [70, 100, 'bad']] },
  { id: 'oilt', pt: 'Temperatura do óleo', en: 'Oil temperature', unit: '°C', min: -60, max: 140, bands: [[-60, -40, 'bad'], [-40, 45, 'warn'], [45, 100, 'ok'], [100, 115, 'warn'], [115, 140, 'bad']] },
  { id: 'hyd', pt: 'Hidráulico', en: 'Hydraulics', unit: 'psi', min: 0, max: 4000, bands: [[0, 1000, 'bad'], [1000, 2700, 'warn'], [2700, 3100, 'ok'], [3100, 3800, 'warn'], [3800, 4000, 'bad']] },
  { id: 'apur', pt: 'APU, rotação', en: 'APU speed', unit: '%', min: 0, max: 120, bands: [[96, 104, 'ok'], [104, 110, 'warn'], [110, 120, 'bad']] },
  { id: 'apue', pt: 'APU, EGT', en: 'APU EGT', unit: '°C', min: 0, max: 900, bands: [[0, 680, 'ok'], [680, 732, 'warn'], [732, 900, 'bad']] },
];

/** Service points: metres from the nose, from the centre line and above the ground. */
export const SERVICE: { pt: string; en: string; x: number; side: number; left: boolean; h: number; notePt: string; noteEn: string }[] = [
  { pt: 'Fonte externa', en: 'External power', x: 2.3, side: 1.0, left: true, h: 1.6, notePt: '28 V, 300 a 1.500 A', noteEn: '28 V, 300 to 1,500 A' },
  { pt: 'Oxigênio', en: 'Oxygen', x: 4.0, side: 0.8, left: false, h: 1.5, notePt: 'carga 1.850 psi', noteEn: 'charge 1,850 psi' },
  { pt: 'Toalete dianteiro', en: 'Forward toilet', x: 4.6, side: 0.7, left: false, h: 1.3, notePt: '', noteEn: '' },
  { pt: 'Óleo dos motores', en: 'Engine oil', x: 6.9, side: 3.0, left: false, h: 1.8, notePt: 'tanque de 8,9 l', noteEn: '8.9 l tank' },
  { pt: 'Combustível, pressão', en: 'Pressure refuelling', x: 8.4, side: 4.3, left: false, h: 1.5, notePt: '35 a 50 psi', noteEn: '35 to 50 psi' },
  { pt: 'Combustível, por cima', en: 'Overwing refuelling', x: 8.6, side: 8.4, left: true, h: 2.1, notePt: 'um bocal por asa', noteEn: 'one filler each wing' },
  { pt: 'Ar condicionado', en: 'Air conditioning', x: 10.8, side: 0.3, left: false, h: 1.1, notePt: 'até 40 kg/min', noteEn: 'up to 40 kg/min' },
  { pt: 'Toalete traseiro', en: 'Aft toilet', x: 12.7, side: 0.4, left: false, h: 1.2, notePt: '', noteEn: '' },
];

/** Minutes of a turnaround and of a stop on the way: name, start, length in each. */
export const TURNAROUND: { pt: string; en: string; full: [number, number]; stop: [number, number] }[] = [
  { pt: 'Desembarque', en: 'Deplane', full: [0, 2], stop: [0, 1] },
  { pt: 'Descarregar bagagem', en: 'Unload bags', full: [0, 3], stop: [0, 2] },
  { pt: 'Limpeza e galley', en: 'Cabin and galley', full: [2, 5], stop: [1, 3] },
  { pt: 'Carregar bagagem', en: 'Load bags', full: [3, 3], stop: [2, 2] },
  { pt: 'Combustível', en: 'Fuel', full: [2, 4], stop: [1, 2] },
  { pt: 'Toalete', en: 'Toilet', full: [2, 6], stop: [0, 0] },
  { pt: 'Embarque', en: 'Board', full: [7, 2], stop: [4, 1] },
];
