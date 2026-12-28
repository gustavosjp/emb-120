// The circuit breaker panel, copied from the typical Collins configuration
//. Rows from the front of the cockpit (A) to the door (J); columns 1-17 left and 18-34 right of the centre line.
// On top of it, the later units of the photographed aircraft: FMS, FLIGHTMAX, EGPWS (in the place of the
// GPWS), VSI/TA 1 and 2 (ADF 2 and RADIO ALT 2), TCAS, VHF 3 and the baggage bay. Ratings the photo does not show [EST]: DISPLAY, FMS/EGPWS AC, VSI/TA, TCAS, SMOKE DET.
// row: { c: first column, k: [[label, amperes], ...], g: [[from, to, title]], s: [[from, to, text, level, bracket]], e: [[from, to, supply]] }
// label lines split by '|'; amperes '' = position without a breaker; s = names shared by several breakers, level 0 right above the labels, 1 one line higher.
const n = (a, b) => [['1', a], ['2', b ?? a]], X = ['', ''], gb = (a) => [['GREEN', a], ['BLUE', a]], H = '7½', h = '½';
export const BREAKERS = {
  J: { c: 5, k: [['LEFT', '1'], ['RIGHT', '1'], ...gb(h), ...gb('1'), ...gb('1'), ...gb('1'), ...gb('3'), ['IND', '1'],
    ['FMS|DC', '4'], ['Ω', ''], ['TAS', ''], ['AC', '1'], ['DC', '5'], ['DISPLAY', '4'], ['FAN', '2'], ['EGPWS', '5'], ['FMS/EGPWS|AC', '1'], ...n('1'), ...n('3')],
  g: [[5, 6, 'BATT'], [7, 17, 'HYDRAULIC'], [18, 30, 'NAVIGATION']],
  s: [[5, 6, 'SAFETY'], [7, 8, 'ELEC PUMP'], [9, 10, 'HYD PRESS IND'], [11, 12, 'FLUID QTY IND'], [13, 14, 'SYSTEM CONTROL'], [15, 16, 'SHUTOFF VALVE'], [21, 22, 'RADAR'], [23, 24, 'FLIGHTMAX', 0, 1], [27, 30, 'VOR/ILS', 0, 1]],
  e: [[15, 16, 'EMERG'], [19, 21, '115 VAC'], [26, 26, '115 VAC'], [27, 28, '26 VAC']] },
  H: { c: 4, k: [...n('2'), ['ATT HNDST|OBS INTPH', '2'], ['PAX|ADDR', H], ['AURAL|WARNING', '2'], ['HF', ''], ['SELCAL', '1'], ['1', '10'], ['2', '10'], ['3', '10'], ['VOICE|REC', '1'], ['ADS', '2'], ['FDAU', '3'], ['DFDR', '1'],
    ...n('1'), ['EMERG', '1'], ['ADF|1', '2'], ['VSI/TA|1', '2'], ...n('2'), ...n('3'), ['RADIO|ALT', '2'], ['VSI/TA|2', '2'], ...n('1'), ['ALT|ALERT|PRESEL', '1']],
  g: [[4, 14, 'COMMUNICATION'], [15, 17, 'FDRS'], [18, 31, 'NAVIGATION']],
  s: [[4, 5, 'INTERPHONE'], [11, 13, 'VHF', 0, 1], [18, 20, 'RADIO MASTER', 0, 1], [23, 24, 'DME'], [25, 26, 'XPDR'], [29, 30, 'ALTIMETER']],
  e: [[4, 5, 'EMERG'], [11, 11, 'EMERG'], [14, 16, 'EMERG'], [17, 17, '115 VAC'], [20, 21, 'EMERG'], [25, 25, 'EMERG'], [29, 29, 'EMERG']] },
  G: { c: 3, k: [...n('2'), ...n(H), ...n('10'), ['AUTO|TRANSFER', '2'], ['BATT|TEMP', '1'], ['BACK UP|BATT', '20'], ['NAC 1', H], ['INOP IND', '1'], ['NAC 2', H], ['NAC 1', H], ['INOP IND', '1'], ['NAC 2', H],
    ['', '5'], ['', '1'], ['', '1'], ['', '5'], ...n('5'), ...n('5'), ...n('1'), ...n(H), ...n(H), ['MFD', '5']],
  g: [[3, 11, 'ELECTRIC'], [12, 17, 'FIRE EXTINGUISHING'], [18, 32, 'NAVIGATION']],
  s: [[3, 4, 'DC INDICATION'], [5, 6, 'START/GEN GCU'], [7, 8, 'AUX GEN GCU'], [12, 14, 'BOTTLE A', 0, 1], [15, 17, 'BOTTLE B', 0, 1], [18, 19, 'AHRS 1', 0, 1], [20, 21, 'AHRS 2', 0, 1], [22, 23, 'EADI'], [24, 25, 'EHSI'], [26, 27, 'DCP/CHP'], [28, 29, 'DPU'], [30, 31, 'MPU']],
  e: [[3, 4, 'EMERG'], [9, 17, 'EMERG'], [19, 20, '26 VAC']] },
  F: { c: 2, k: [...n('20'), ...n('1'), ['IND', '1'], ...n('2'), ...n('2'), X, ['DET', '1'], ['INOP IND', '1'], ['DET', '1'], ['INOP IND', '1'], ...gb('2'),
    ['STBY|ATT', '3'], ...n('1'), ...n('1'), ['OAT', '1'], ['TCAS', '5'], X, ...n(H), ['EMERG|BUS', '5'], ...n('1'), ...n('1'), ['TOT', '1']],
  g: [[2, 11, 'ELECTRIC'], [12, 15, 'FIRE DETECTION'], [16, 17, 'RUDDER'], [18, 25, 'NAVIGATION'], [26, 28, 'FLAP'], [29, 33, 'FUEL']],
  s: [[2, 3, 'INVERTER'], [4, 5, 'TRANSFER'], [4, 6, 'AC BUSES', 1, 1], [7, 8, 'DC BUSES'], [9, 10, 'EMERG BUSES'], [7, 10, 'BUSES OFF RELAYS', 1, 1], [12, 13, 'NACELLE 1'], [14, 15, 'NACELLE 2'], [16, 17, 'CTL'], [19, 20, 'RMI'], [21, 22, 'AIRSPEED IND'], [26, 27, 'DC BUSES'], [29, 30, 'QTY IND'], [31, 32, 'FLOW IND']],
  e: [[3, 3, 'EMERG'], [5, 6, 'EMERG'], [9, 10, 'EMERG'], [12, 17, 'EMERG'], [18, 19, 'EMERG'], [21, 22, 'EMERG'], [28, 28, 'EMERG']] },
  E: { c: 1, k: [...n('1'), ...n('1'), ...n('1'), ...n('1'), ...n('1'), ...n('2'), ...n('1'), ['DET', '1'], ...gb('1'),
    ['FRONT', '15'], ['REAR', '15'], ['REAR', '15'], ['FRONT', '15'], ['FRONT', '1'], ['REAR', '1'], ['REAR', '1'], ['FRONT', '1'], ...n('3'), ['VALVE', H], ['IND', '1'], ...n('3'), ['IND', '1'], ['LEFT', '15'], ['RIGHT', '15']],
  g: [[1, 14, 'ENGINE'], [15, 15, 'SMOKE'], [16, 17, 'RUDDER'], [18, 32, 'FUEL'], [33, 34, 'ELEC·BAY']],
  s: [[1, 2, 'T6 IND'], [3, 4, 'TORQUE IND'], [5, 6, 'NP IND'], [7, 8, 'NH IND'], [9, 10, 'NL IND'], [11, 12, 'NP OVERSPEED'], [13, 14, 'OIL TEMP/PRESS IND'], [16, 17, 'IND'], [18, 19, 'LEFT'], [20, 21, 'RIGHT'], [18, 21, 'PUMPS', 1], [22, 23, 'LEFT'], [24, 25, 'RIGHT'], [22, 25, 'PUMPS CONTROL', 1], [26, 27, 'COLL TANK SOL'], [28, 29, 'CROSSFEED'], [30, 31, 'SHUTOFF VALVE'], [33, 34, 'COOLING']],
  e: [[1, 4, 'EMERG'], [16, 17, 'EMERG'], [18, 18, 'EMERG'], [21, 22, 'EMERG'], [25, 25, 'EMERG'], [28, 31, 'EMERG']] },
  D: { c: 1, k: [X, X, X, ['FIRE|EXTG', H], ['SMOKE|DET', '1'], ...n('5'), ...n('1'), ...n(H), ...n('5'), ...n('5'), ...n('2'),
    ['XFER', '2'], ['DC', '2'], ['SERVOS', H], ['AC', '1'], ['AC', '1'], ['SERVOS', H], ['DC', '2'], ...n('1'), ...n('1'), ...n('3'), ...n('3'), ['CONTROL', '3'], ['ALARM', '1']],
  g: [[4, 5, 'BAGGAGE'], [6, 13, 'ENGINE'], [14, 17, 'ALARM LIGHTS'], [18, 26, 'AFCS'], [27, 32, 'STICK PUSHER'], [33, 34, 'PRESS']],
  s: [[6, 7, 'EEC'], [8, 9, 'EEC IND'], [10, 11, 'SCU'], [12, 13, 'IGNITION'], [14, 15, 'PANEL'], [16, 17, 'CONTROL'], [19, 21, 'FGS 1', 0, 1], [22, 24, 'FGS 2', 0, 1], [25, 26, 'ADS'], [27, 28, 'COMPUTER'], [29, 30, 'SHAKER'], [31, 32, 'PUSHER']],
  e: [[6, 17, 'EMERG'], [21, 22, '26 VAC'], [27, 27, 'EMERG'], [29, 29, 'EMERG'], [34, 34, 'EMERG']] },
  C: { c: 1, k: [X, ...n('5'), ['PROP|SYNC', '2'], ...n(h), ...n('5'), ['DET', '1'], ['INOP IND', '1'], ['EXTG', H], ['VALVE', '3'], ['IND', '1'], ['CONTROL|UNIT', '10'], ['GCU', H], ['EGT|RPM', '1'], ['DUCT|LEAK', '1'],
    ['VENT|VALVE', '3'], ['LEFT', '1'], ['RIGHT', '1'], ['LEFT', h], ['RIGHT', h], ['LEFT', h], ['RIGHT', h], ['GASPER', h], ['AIR DISTR|VALVES', '3'], ['LEFT', '3'], ['RIGHT', '3'], ['LEFT', '3'], ['RIGHT', '3'], ['CROSS|BLEED', '2'], ['CAB AIR|TEMP|IND', '1'], X, ['MASKS', '5']],
  g: [[1, 8, 'ENGINE/PROPELLER'], [9, 17, 'APU'], [18, 33, 'AIR CONDITIONING'], [34, 34, 'OXY']],
  s: [[2, 3, 'BETA'], [5, 6, 'AUX PUMP'], [7, 8, 'ELEC FEATHER'], [9, 11, 'FIRE', 0, 1], [12, 13, 'FUEL SHUTOFF'], [19, 20, 'INDICATING LIGHTS'], [21, 22, 'RECIRC'], [23, 24, 'GROUND COOLING'], [21, 25, 'FANS', 1, 1], [27, 28, 'BLEED'], [29, 30, 'PACK'], [27, 30, 'SHUTOFF', 1, 1]],
  e: [[2, 3, 'EMERG'], [5, 13, 'EMERG'], [18, 18, 'EMERG'], [34, 34, 'EMERG']] },
  B: { c: 1, k: [['LEFT', h], ['RIGHT', h], ...n(H), X, ['HEATER', h], ['CONTROL', '3'], ['HEATER', h], ['CONTROL', '3'], ['LEFT', '15'], ['RIGHT', '15'], ['HEATER', '20'], ['IND', '1'], ['HEATER', '20'], ['IND', '1'], ['HEATER', '20'], ['IND', '1'],
    X, ['EMERG', '2'], ['LEFT', h], ['RIGHT', h], ['TAXI', h], ['A', '2'], ['B', '2'], ['UP/DOWN|CONTROL', '3'], ['DOWN|CONTROL|OVERRIDE', '2'], ['BRAKE|LIGHTS', '2'], ['INBD', '2'], ['OUTBD', '2'], ['AUTO|BRAKE', ''], ['LEFT', '2'], ['NOSE', '2'], ['RIGHT', '2'], ['STEER', '2']],
  g: [[1, 17, 'ICE AND RAIN PROTECTION'], [18, 22, 'LIGHTS'], [23, 34, 'LANDING GEAR']],
  s: [[1, 2, 'HEATER'], [3, 4, 'TIMER'], [1, 4, 'PROPELLER', 1, 1], [6, 7, 'LEFT'], [8, 9, 'RIGHT'], [10, 11, 'WIPER'], [6, 11, 'WINDSHIELD', 1, 1], [12, 13, '1', 0, 1], [14, 15, '2', 0, 1], [16, 17, 'AUX', 0, 1], [12, 17, 'PITOT/STATIC', 1, 1], [20, 21, 'LANDING'], [23, 24, 'INDICATION'], [28, 29, 'ANTI-SKID'], [31, 33, 'AIR/GROUND POSITION']],
  e: [[12, 13, 'EMERG'], [19, 20, 'EMERG'], [23, 27, 'EMERG'], [31, 34, 'EMERG']] },
  A: { c: 1, k: [...n(H), ['LEFT', H], ['RIGHT', H], ...n('3'), ['HEATER', '15'], ['IND', '1'], ['HEATER', '15'], ['IND', '1'], ['HEATER', '15'], ['IND', '1'], ['HEATER', '15'], ['IND', '1'], ['MUSIC', '1'], ['TOILET', '5'], X,
    ['NAV', H], ['STROBE', H], ['LOGO', '15'], ['ROT|BCN', '10'], ['INSP', '5'], ['', '10'], ['', '10'], ['', '10'], ['COCKPIT', '2'], ['LEFT', '10'], ['RIGHT', '15'], ['COURTESY', '2'], ['COMPT', '5'], ['PAX|CABIN', '15'], ['DOOR|WARN', '1'], ['PAX|SIGNS', '5'], X],
  g: [[1, 14, 'ICE AND RAIN PROTECTION'], [15, 17, 'SERVICE'], [18, 34, 'LIGHTS']],
  s: [[1, 2, 'LE TIMER', 0, 1], [3, 4, 'ENG AIR INLET'], [5, 6, 'MONITOR'], [7, 8, 'TAT PROBE'], [9, 10, 'SIDE SLIP'], [11, 12, 'LEFT'], [13, 14, 'RIGHT'], [11, 14, 'AOA SENSOR', 1, 1], [23, 25, 'PANELS', 0, 1], [27, 28, 'READING']],
  e: [[1, 4, 'EMERG'], [29, 29, 'EMERG'], [33, 33, 'EMERG']] },
};
/** Half width (m) of the board at a distance aft, in rows (A = 0): it narrows from row F to the door. */
export const BOARD = [[0, 0.366], [4.95, 0.366], [5.25, 0.355], [5.8, 0.343], [6.25, 0.331], [6.85, 0.318], [7.3, 0.308], [8.25, 0.288], [9.62, 0.288]];
export function boardHalf(r) { if (r <= 0) return BOARD[0][1]; for (let i = 1; i < BOARD.length; i++) if (r <= BOARD[i][0]) { const [a, u] = BOARD[i - 1], [b, v] = BOARD[i]; return u + ((v - u) * (r - a)) / (b - a); } return BOARD[BOARD.length - 1][1]; }
/** Column numbers printed on the strips between the rows (under the row named). */
export const NUMBERS = { J: [5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30], H: [4, 31], G: [3, 32], F: [1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 28, 29, 30, 31, 32, 33, 34], A: Array.from({ length: 34 }, (_, i) => i + 1) };
export const LAST = { J: 30, H: 31, G: 32, F: 33, E: 34, D: 34, C: 34, B: 34, A: 34 };
for (const [r, q] of Object.entries(BREAKERS)) if (q.c + q.k.length - 1 !== LAST[r]) throw new Error(`breaker row ${r}: ends at column ${q.c + q.k.length - 1}, not ${LAST[r]}`);
