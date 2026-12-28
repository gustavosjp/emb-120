/**
 * Letters as the EFIS tubes write them: strokes of one width on a grid 4 wide and 6 high with cut corners.
 * Each letter: strokes apart by a space, points as two digits (x from the left, y from the bottom). Letters without strokes here fall back to the font.
 */
const G: Record<string, string> = {
  A: '00 04 26 44 40|02 42', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00', E: '46 06 00 40|03 33', F: '46 06 00|03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06|40 46|03 43',
  I: '10 30|20 26|16 36', J: '46 41 30 10 01', K: '00 06|46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10', P: '00 06 36 45 44 33 03', Q: '10 01 05 16 36 45 41 30 10|22 40', R: '00 06 36 45 44 33 03|23 40',
  S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46|26 20', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46|06 40', Y: '06 23 46|23 20', Z: '06 46 00 40',
  0: '10 01 05 16 36 45 41 30 10', 1: '15 26 20|10 30', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 13|33 42 41 30 10 01', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43',
  '-': '03 43', '+': '03 43|21 25', '.': '20 21', '/': '00 46', ':': '21 22|24 25', '°': '14 15 25 24 14', ' ': '',
};
const P: Record<string, number[][][]> = {};
for (const k of Object.keys(G)) P[k] = G[k].split('|').filter(Boolean).map((s) => s.split(' ').map((q) => [Number(q[0]), Number(q[1])]));
export const ADVANCE = 0.62, HIGH = 0.7, WIDE = 0.4;   // of the size: next letter, height, width
export const canStroke = (s: string): boolean => { for (let i = 0; i < s.length; i++) if (!P[s[i]]) return false; return true; };
/** Draws s with the current stroke style, its middle at y; x is its left end, middle or right end. */
export function strokes(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, align: CanvasTextAlign): void {
  const adv = size * ADVANCE, w = size * WIDE, h = size * HIGH, len = adv * (s.length - 1) + w; let px = align === 'center' ? x - len / 2 : align === 'right' ? x - len - (adv - w) / 2 : x + (adv - w) / 2;
  c.lineWidth = Math.max(1.7, size * 0.105); const join = c.lineJoin, cap = c.lineCap; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < s.length; i++, px += adv) for (const l of P[s[i]]) l.forEach(([a, b], j) => { const X = px + (a / 4) * w, Y = y + h / 2 - (b / 6) * h; if (j) c.lineTo(X, Y); else c.moveTo(X, Y); });
  c.stroke(); c.lineJoin = join; c.lineCap = cap;
}
