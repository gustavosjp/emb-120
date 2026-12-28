// Engine air inlet under the spinner, from the walkaround of a real EMB-120: a wide, deep oval mouth with a thick black
// de-icing lip, standing a little forward of the nacelle. Replaces the generated chin, whose mouth was a shallow dent. glTF metres, x left, y up, z forward;
// port nacelle. Sizes read from the frame against the spinner [EST].
import { normals } from './nacelle.mjs';

const X0 = 3.37, SEG = 96;
const oval = (cy, a, b, n, z) => Array.from({ length: SEG }, (_, k) => { const t = (2 * Math.PI * k) / SEG, c = Math.cos(t), s = Math.sin(t); return [X0 + a * Math.sign(s) * Math.abs(s) ** (2 / n), cy + b * Math.sign(c) * Math.abs(c) ** (2 / n), z]; });
/** Skin through rings of the same length; `flip` turns it inside out. */
function skin(rows, flip = false) {
  const P = rows.flat(2), I = [], n = rows[0].length;
  for (let k = 0; k + 1 < rows.length; k++) for (let b = 0; b < n; b++) { const a = k * n + b, c = k * n + ((b + 1) % n), d = a + n, e = c + n; if (flip) I.push(a, c, d, c, e, d); else I.push(a, d, c, c, d, e); }
  return { P: new Float32Array(P), N: normals(P, I), I: new Uint32Array(I), count: P.length / 3, tris: I.length / 3 };
}
const LIP = { z: 2.205,   // behind the blades: feathered they reach back to z 2.31
   cy: -0.505, out: [0.338, 0.214], in: [0.268, 0.146], bulge: 0.050 };

/** @param front  the nacelle's foremost ring (array of [x, y, z], port side), which the front wall joins to the mouth */
export function inlet(front) {
  const outerAt = [[LIP.z, LIP.cy, ...LIP.out], [2.188, -0.507, 0.341, 0.217], [2.08, -0.514, 0.346, 0.222], [1.99, -0.530, 0.350, 0.228], [1.90, -0.548, 0.344, 0.232], [1.75, -0.555, 0.325, 0.230]];
  const outer = skin(outerAt.slice(1).map(([z, cy, a, b]) => oval(cy, a, b, 2.7, z)));
  const lip = [oval(outerAt[1][1], outerAt[1][2] + 0.0015, outerAt[1][3] + 0.0015, 2.7, outerAt[1][0])].reverse();
  for (let k = 0; k <= 12; k++) { const f = (Math.PI * k) / 12, u = (1 - Math.cos(f)) / 2; lip.push(oval(LIP.cy, LIP.out[0] + 0.0015 + (LIP.in[0] - LIP.out[0]) * u, LIP.out[1] + 0.0015 + (LIP.in[1] - LIP.out[1]) * u, 2.7 - 0.1 * u, LIP.z + LIP.bulge * Math.sin(f))); }
  const throat = [[LIP.z, LIP.cy, ...LIP.in], [2.12, -0.502, 0.262, 0.142], [1.98, -0.492, 0.240, 0.130], [1.86, -0.478, 0.205, 0.115]].map(([z, cy, a, b]) => oval(cy, a, b, 2.6, z));
  throat.push(throat[throat.length - 1].map(() => [X0, -0.478, 1.85]));   // closed at the back, in the dark
  // front wall of the nacelle round the mouth and behind the spinner, with a rolled edge
  const hit = (dx, dy) => { let best = 0; for (let k = 0; k < front.length; k++) { const p = front[k], q = front[(k + 1) % front.length], ax = p[0] - X0, ay = p[1] - LIP.cy, bx = q[0] - p[0], by = q[1] - p[1], den = dx * by - dy * bx; if (Math.abs(den) < 1e-9) continue; const t = (ax * by - ay * bx) / den, s = (ax * dy - ay * dx) / den; if (s >= -1e-6 && s <= 1 + 1e-6 && t > best) best = t; } return best; };
  const mouth = oval(-0.507, 0.336, 0.212, 2.7, 2.19), z0 = front[0][2], W = [[], [], [], []];
  for (const m of mouth) {
    const d = [m[0] - X0, m[1] - LIP.cy], r = Math.hypot(...d), u = [d[0] / r, d[1] / r], R = Math.max(r, hit(...u)), at = (q, z) => [X0 + u[0] * q, LIP.cy + u[1] * q, z];
    W[0].push(at(R, z0)); W[1].push(at(Math.max(r, R - 0.012), z0 + 0.025)); W[2].push(at(Math.max(r, R - 0.045), z0 + 0.038)); W[3].push(at(r, z0 + 0.040));
  }
  return { outer, wall: skin(W.reverse()), lip: skin(lip, true), throat: skin(throat) };
}
