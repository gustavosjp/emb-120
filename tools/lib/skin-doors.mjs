// Seams and handles of the doors that are only painted on the livery (tools/generate-livery.mjs, section 6): the aft baggage door on the port
// side and the overwing exit hatch on both sides. A thin dark gap strip a hair over the skin round the outline, so it catches the light like a
// real door gap, and a flush handle plate with its lever. glTF metres, x out to the left, y up, z forward.
import { Soup } from './details.mjs';
import { print, joinUv } from './cowl.mjs';
import { BAG } from './baggage-door.mjs';

export const SKIN_DOORS = [
  // [z centre, y bottom, width, height, corner radius, sides (+1 port, -1 starboard), handle at (fraction of width from the forward edge, of height from the top)]
  { name: 'BAGGAGE', z: (BAG.z0 + BAG.z1) / 2, y0: BAG.y0, w: BAG.z1 - BAG.z0, h: BAG.y1 - BAG.y0, r: BAG.r, sides: [1], handle: [0.40, 0.56] },
  { name: 'EXIT', z: 0.24, y0: -0.02, w: 0.54, h: 0.82, r: 0.09, sides: [1, -1], handle: [0.5, 0.20] },
];

/** `skin(sg, y, z)` gives the skin's x on side sg. Returns { seam, plate, lever, red, recess, sill, prints } parts (prints: uv on tools/ext.png). */
export function skinDoors(skin) {
  const seam = new Soup(), plate = new Soup(), lever = new Soup(), red = new Soup(), recess = new Soup(), bag = new Soup(), bagPin = new Soup(), sill = new Soup(), prints = [], slot = new Soup(), rivet = new Soup(), bagPrints = [];   // slot, bagPrints: they move with the baggage door (lib/baggage-door.mjs)
  let bagLever = null;
  for (const D of SKIN_DOORS) for (const sg of D.sides) {
    const at = (y, z, h) => { const x = skin(sg, y, z); if (x === null || x === undefined) return null; const e = 0.01, nx = 1, ny = -(skin(sg, y + e, z) - skin(sg, y - e, z)) / (2 * e) * sg, nz = -(skin(sg, y, z + e) - skin(sg, y, z - e)) / (2 * e) * sg, l = Math.hypot(nx, ny, nz); return [x + sg * (nx / l) * h, y + (ny / l) * h, z + (nz / l) * h]; };
    // rounded rectangle in (y, z), counter-clockwise, offset o outward
    const outline = (o) => {
      const zf = D.z + D.w / 2, za = D.z - D.w / 2, yt = D.y0 + D.h, yb = D.y0, r = D.r, P = [];
      const corner = (cz, cy, a0) => { for (let k = 0; k <= 6; k++) { const a = a0 + (Math.PI / 2) * (k / 6); P.push([cy + (r + o) * Math.sin(a), cz + (r + o) * Math.cos(a)]); } };
      corner(zf - r, yt - r, 0); corner(za + r, yt - r, Math.PI / 2); corner(za + r, yb + r, Math.PI); corner(zf - r, yb + r, (3 * Math.PI) / 2);
      return P;
    };
    // subdivide each edge so the strip follows the curve of the hull
    const fine = (P) => { const Q = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)); for (let j = 0; j < n; j++) Q.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]); } return Q; };
    const A = fine(outline(-0.003)), B = fine(outline(0.003));
    if (D.name !== 'BAGGAGE') for (let k = 0; k < A.length; k++) {   // the baggage door has a real gap
      const a0 = at(...A[k], 0.0009), a1 = at(...A[(k + 1) % A.length], 0.0009), b0 = at(...B[k], 0.0009), b1 = at(...B[(k + 1) % B.length], 0.0009);
      if (a0 && a1 && b0 && b1) (sg > 0 ? seam.quad(a0, a1, b1, b0) : seam.quad(a0, b0, b1, a1));
    }
    const hz0 = D.z + D.w / 2 - D.handle[0] * D.w, hy0 = D.y0 + D.h - D.handle[1] * D.h;
    if (D.name === 'BAGGAGE') {
      //: the red lever lies flush in a dark recess, pivot forward, PULL AND TURN under it, the OPEN / CLOSE
      // label forward of the pivot and the curved OPEN arrow aft of its end; a riveted metal sill runs under the door
      const L = 0.30, rr = 0.026, stadium = (R, h, S) => {
        const P = []; for (let k = 0; k <= 12; k++) { const a = Math.PI / 2 + (Math.PI * k) / 12; P.push([hy0 + R * Math.sin(a), hz0 - R * Math.cos(a)]); }
        for (let k = 0; k <= 12; k++) { const a = -Math.PI / 2 + (Math.PI * k) / 12; P.push([hy0 + R * Math.sin(a), hz0 - L - R * Math.cos(a)]); }
        const c = at(hy0, hz0 - L / 2, h); for (let k = 0; k < P.length; k++) { const a = at(...P[k], h), b = at(...P[(k + 1) % P.length], h); if (a && b && c) (sg > 0 ? S.tri(c, b, a) : S.tri(c, a, b)); }
      };
      stadium(rr + 0.007, 0.0010, slot); stadium(rr, 0.0014, red);   // red slot, and the lever that turns out of it on its forward end
      {
        const ring = (R, h) => { const P = []; for (const [c, k1, dz] of [[Math.PI / 2, 1, 0], [-Math.PI / 2, 0.72, L]]) for (let k = 0; k <= 12; k++) { const a = c + (Math.PI * k) / 12; P.push(at(hy0 + R * k1 * Math.sin(a), hz0 - dz - R * k1 * Math.cos(a), h)); } return P; };
        bag.loft(ring(rr - 0.003, 0.0016), ring(rr - 0.003, 0.0060), false).loft(ring(rr - 0.003, 0.0060), ring(rr - 0.005, 0.0070), true);
        const p0 = at(hy0, hz0, 0), p1 = at(hy0, hz0, 1); bagLever = { pivot: p0, axis: p1.map((v, k) => v - p0[k]) };
      }
      for (const dz of [0, -L * 0.45]) bagPin.rod(at(hy0, hz0 + dz, 0.0069), at(hy0, hz0 + dz, 0.0080), 0.007, 0.007, 14); for (const dz of [-L * 0.4, -L * 0.6]) slot.rod(at(hy0, hz0 + dz, 0.0013), at(hy0, hz0 + dz, 0.0018), 0.008, 0.008, 12);
      const flat = (zc, yc, W, H, box) => bagPrints.push(print((a, b) => at(yc + H * (0.5 - b), zc + W * (0.5 - a), 0.0014), box, 6, 6));
      flat(hz0 + 0.14, hy0 - 0.01, 0.15, 0.09, [0, 280, 200, 400]);          // OPEN / CLOSE
      flat(hz0 - L - 0.10, hy0 + 0.01, 0.09, 0.18, [210, 280, 330, 520]);   // curved OPEN arrow
      flat(hz0 - L * 0.55, hy0 - rr - 0.028, 0.16, 0.022, [340, 280, 560, 312]);   // PULL AND TURN
      // sill: a bare metal strip 30 mm high under the door, standing 2 mm off the skin, with rivets
      const n = 30, z0 = D.z - D.w / 2 - 0.04, z1 = D.z + D.w / 2 + 0.04, ya = D.y0 - 0.010, yb = D.y0 - 0.040;
      for (let k = 0; k < n; k++) {
        const za = z0 + ((z1 - z0) * k) / n, zb = z0 + ((z1 - z0) * (k + 1)) / n, q = [at(ya, za, 0.0022), at(ya, zb, 0.0022), at(yb, zb, 0.0022), at(yb, za, 0.0022)], e = [at(ya, za, 0), at(ya, zb, 0)];
        if (q.every(Boolean)) { (sg > 0 ? sill.quad(q[0], q[3], q[2], q[1]) : sill.quad(q[0], q[1], q[2], q[3])); if (e.every(Boolean)) (sg > 0 ? sill.quad(e[0], q[0], q[1], e[1]) : sill.quad(e[0], e[1], q[1], q[0])); }
      }
      for (let z = z0 + 0.03; z < z1 - 0.02; z += 0.06) { const c = at(yb + 0.008, z, 0.0022), o = at(yb + 0.008, z, 0.0036); if (c && o) rivet.rod(c, o, 0.0032, 0.0026, 6); }
      continue;
    }
    // handle: flush plate 0.16 x 0.06 with a lever bar across it
    const hz = D.z + D.w / 2 - D.handle[0] * D.w, hy = D.y0 + D.h - D.handle[1] * D.h;
    const q = (dy, dz, h) => at(hy + dy, hz + dz, h);
    const c = [q(-0.03, 0.08, 0.0012), q(-0.03, -0.08, 0.0012), q(0.03, -0.08, 0.0012), q(0.03, 0.08, 0.0012)];
    if (c.every(Boolean)) (sg > 0 ? plate.quad(c[0], c[1], c[2], c[3]) : plate.quad(c[0], c[3], c[2], c[1]));
    const l0 = q(0, 0.06, 0.004), l1 = q(0, -0.06, 0.004);
    if (l0 && l1) lever.rod(l0, l1, 0.007, 0.007, 10);
  }
  return { seam: seam.part(), plate: plate.part(), lever: lever.part(), red: red.part(), recess: recess.part(), sill: sill.part(), prints: joinUv(prints), rivet: rivet.part(), bag: { slot: slot.part(), prints: joinUv(bagPrints) }, bagLever: { ...bagLever, red: bag.part(), pin: bagPin.part() } };
}
