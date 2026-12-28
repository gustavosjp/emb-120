import { fgcOk } from '../autoflight';
import { cb } from '../breakers';
import { C, Ctx, Unit, angDiff, circle, clamp, line, poly, rad, text } from '../draw';
import { Caution, Flags, Tube, attMismatch, attNote, boxed, cat, column, hdgNote, radioAlt, turned } from '../efis';
import { bug, dotRound as dot, sector, symbol } from '../map';
import { ahrsOk, aligning, apModes, attSource, attitude, dcpOk, hdgSource, heading, nav } from '../nav';
import { LV, Sim } from '../sim';

/**
 * Collins EADI of the EFIS-86, 512 x 400: sphere with pitch and roll scales, yellow airplane, magenta command bars, speed command at the left, glide slope at the right, lateral deviation
 * below with the symbol of its sensor (the runway grows from 200 ft down), radio altitude, DH and markers. The modes of the autopilot are on the flight control panels, not here. paint() with composite
 * adds the lower part of an HSI, on whichever tube COMPOSITE MODE chooses. The slip trapezoid under the roll pointer is kept because the ball under the tube does not move in our cockpit.
 */
export class Eadi implements Unit {
  private readonly tube: Tube; private readonly flags: Flags; private readonly attCmp = new Caution(); private readonly locCmp = new Caution(); private readonly gsCmp = new Caution();
  private dhAt = 0;   // when the aircraft came down to the decision height
  constructor(private readonly sim: Sim, private readonly side: number) { this.tube = new Tube(sim, side, 'EADI'); this.flags = new Flags(sim); }

  draw(ctx: Ctx, w: number, h: number): void { if (this.tube.begin(ctx, w, h)) this.paint(ctx, w, h, this.sim.get(`L:${LV.composite(this.side)}`, 'number') === 1); }

  paint(ctx: Ctx, w: number, h: number, composite: boolean): void {
    const s = this.sim, side = this.side, F = this.flags, slow = s.now() % 800 < 500, cx = w / 2, cy = h / 2 + 6, PX = 5.2;   // pixels per degree of pitch
    const bad = !ahrsOk(s, attSource(s, side)), att = attitude(s), n = nav(s, side), dcp = dcpOk(s, side);
    // ---- sphere: fills the raster; gone with the attitude ----
    if (!bad) {
      const hx = w / 2 - 8, hy = h / 2 - 8, ch = 10, cyw = h / 2; ctx.save(); ctx.beginPath();
      [[cx - hx + ch, cyw - hy], [cx + hx - ch, cyw - hy], [cx + hx, cyw - hy + ch], [cx + hx, cyw + hy - ch], [cx + hx - ch, cyw + hy], [cx - hx + ch, cyw + hy], [cx - hx, cyw + hy - ch], [cx - hx, cyw - hy + ch]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath(); ctx.clip(); ctx.translate(cx, cy); ctx.rotate(-rad(att.roll)); ctx.translate(0, att.pitch * PX);
      ctx.fillStyle = C.sky; ctx.fillRect(-600, -1200, 1200, 1200); ctx.fillStyle = C.ground; ctx.fillRect(-600, 0, 1200, 1200); line(ctx, -600, 0, 600, 0, C.white, 2);
      for (let p = -90; p <= 90; p += 2.5) {
        if (p === 0 || Math.abs(p - att.pitch) > 21) continue; const y = -p * PX, lw = p % 10 === 0 ? 50 : p % 5 === 0 ? 28 : 12; line(ctx, -lw, y, lw, y, C.white, 2);
        if (p % 10 === 0) for (const q of [-1, 1]) text(ctx, String(Math.abs(p)), q * (lw + 20), y, C.white, 16, 'center');
      }
      ctx.restore();
      const R = 132;   // roll scale (fixed) and pointer
      for (const a of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) {
        const l = Math.abs(a) % 30 === 0 ? 16 : 9, u = Math.sin(rad(a)), v = Math.cos(rad(a)), x0 = cx + u * R, y0 = cy - v * R, x1 = cx + u * (R + l), y1 = cy - v * (R + l);
        if (Math.abs(a) === 45) poly(ctx, [[x1, y1], [x0 - 4, y0], [x0 + 4, y0]], C.white, true); else line(ctx, x0, y0, x1, y1, C.white, 2);
      }
      poly(ctx, [[cx, cy - R], [cx - 9, cy - R - 14], [cx + 9, cy - R - 14]], C.white);
      turned(ctx, cx, cy, -att.roll, () => { poly(ctx, [[0, -R + 1], [-9, -R + 15], [9, -R + 15]], C.yellow, true); const q = clamp(att.slip, -1, 1) * 18; poly(ctx, [[q - 11, -R + 18], [q + 11, -R + 18], [q + 13, -R + 23], [q - 13, -R + 23]], C.white, true); });
    }
    // ---- command bars: with a lateral mode, within 15 deg of pitch ----
    const m = apModes(s), fdBad = !fgcOk(s, side);
    if (!F.put(ctx, 'FD', m.fd && fdBad, 118, 66) && m.fd && m.lat && !bad) {
      const p = clamp(-s.get('AUTOPILOT FLIGHT DIRECTOR PITCH', 'degrees'), -15, 15), r = -s.get('AUTOPILOT FLIGHT DIRECTOR BANK', 'degrees');
      ctx.save(); ctx.translate(cx, cy - clamp((p - att.pitch) * PX, -120, 120)); ctx.rotate(rad(clamp(r - att.roll, -40, 40))); for (const q of [-1, 1]) poly(ctx, [[0, 0], [q * 95, 30], [q * 95, 40], [q * 18, 14]], C.magenta, true); ctx.restore();
    }
    for (const q of [-1, 1]) { poly(ctx, [[cx, cy], [cx + q * 100, cy + 34], [cx + q * 100, cy + 26], [cx + q * 14, cy + 8]], C.yellow, true); ctx.fillStyle = C.yellow; ctx.fillRect(cx + q * 150 - (q < 0 ? 26 : 0), cy - 3, 26, 6); }
    poly(ctx, [[cx - 6, cy], [cx + 6, cy], [cx, cy - 6]], C.yellow, true);
    F.put(ctx, 'ATT', bad, cx, cy - 40, 20);

    // ---- glide slope: only on an ILS frequency and not on the back course ----
    const gx = w - 40;
    if (n.loc && n.valid && !n.bc) {
      for (const d of [-2, -1, 1, 2]) dot(ctx, gx, cy - d * 34); line(ctx, gx - 12, cy, gx + 12, cy, C.white, 2); const far = cat(s, 'EXGS', side), y = cy - clamp(n.gsDev, -2.4, 2.4) * 34;
      if (!F.put(ctx, 'GS', !n.gs, gx, cy - 92) && (!far || slow)) poly(ctx, [[gx - 8, y], [gx + 12, y - 10], [gx + 12, y + 10]], far ? C.amber : n.color, true);
      if (this.gsCmp.show(s, cat(s, 'GSCMP', side))) boxed(ctx, 'GS', gx - 34, cy + 24, C.amber);
    } else F.show('GS', false);

    // ---- radio altitude and DH ----
    const ra = radioAlt(s, side, cb(s, 'H27')), dh = dcp ? s.get(`L:${LV.dh(side)}`, 'number') : 0, inRange = ra !== null && ra < 2500;
    if (!F.put(ctx, 'RA', ra === null, w - 110, 34, 18) && inRange) { const q = (ra as number) < 1000 ? 10 : 50; text(ctx, String(Math.max(0, Math.round((ra as number) / q) * q)), w - 84, 34, C.green, 24, 'right'); }
    if (dh > 0 && (inRange || s.get(`L:${LV.dhPull(side)}`, 'number') > 0) && !(ra !== null && ra <= dh + 50 && ra > dh && !slow)) { text(ctx, 'DH', w - 50, h - 76, C.cyan, 16, 'center'); text(ctx, String(dh), w - 50, h - 54, C.cyan, 20, 'center'); }
    const low = dh > 0 && ra !== null && ra <= dh && ra > 5 && (s.get('SIM ON GROUND', 'bool') <= 0 || ra === 50);   // flashes for 5 s, then steady, out at 5 ft
    if (!low) this.dhAt = 0; else if (!this.dhAt) this.dhAt = s.now(); if (low && (s.now() - this.dhAt > 5000 || slow)) text(ctx, 'DH', cx - 112, cy - 52, C.yellow, 26, 'center');

    // ---- lateral deviation: its outer dots are the inner ones of the EHSI ----
    const ly = h - 48, far = cat(s, 'EXLOC', side), dx = clamp(n.dev * 2, -2.4, 2.4) * 44;
    if (composite) this.hsi(ctx, w, h);
    else {
      for (const d of [-2, -1, 1, 2]) dot(ctx, cx + d * 44, ly); line(ctx, cx, ly - 12, cx, ly + 12, C.white, 2);
      if (!F.put(ctx, n.kind, !n.valid, cx, h - 20) && (!far || slow)) {
        if (n.loc) { const up = ra === null || ra >= 200 ? 0 : 1 - Math.max(0, ra) / 200, a = 15 + 75 * up, b = 14 + 26 * up, top = ly - 7 - (ly - 7 - (cy + 34)) * up, x = cx + dx, col = far ? C.amber : n.color; poly(ctx, [[x - a, top + b], [x + a, top + b], [x + a * 0.6, top], [x - a * 0.6, top]], col, false, 3); if (up) line(ctx, x, top + b, x, ly + 8, col, 2); }
        else symbol(ctx, n.kind, cx + dx, ly, 10, n.color, true);
      }
    }
    if (this.locCmp.show(s, cat(s, 'LOCCMP', side))) boxed(ctx, 'LOC', cx, cy + 62, C.amber);

    // ---- speed command: from the angle of attack against 1.3 Vs, 7 deg [EST] ----
    const fx = 40; if (!F.put(ctx, 'SPD', cb(s, 'D27+D28') || s.get('L:EMB120_ADC_FAIL', 'bool') > 0, fx + 4, cy)) {
      text(ctx, 'F', fx, cy - 84, C.white, 16, 'center'); text(ctx, 'S', fx, cy + 84, C.white, 16, 'center'); for (const d of [-1, 1]) dot(ctx, fx, cy - d * 40); line(ctx, fx - 9, cy, fx + 9, cy, C.yellow, 3);
      const v = s.get('L:EMB120_STALL_TEST', 'number') >= 2 ? 2 : clamp((s.get('INCIDENCE ALPHA', 'degrees') - 7) / 3, -2, 2); poly(ctx, [[fx, cy + v * 34 - 9], [fx + 9, cy + v * 34], [fx, cy + v * 34 + 9], [fx - 9, cy + v * 34]], C.green, false, 3);   // the stall warning test sends it to SLOW
    }
    // ---- markers: outer cyan, middle yellow, airway or inner a white empty box ----
    const mk = s.get('MARKER BEACON STATE', 'number'); if (mk > 0) { const col = mk === 1 ? C.cyan : mk === 2 ? C.yellow : C.white; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.strokeRect(cx + 90, cy - 66, 46, 28); if (mk < 3) text(ctx, mk === 1 ? 'OM' : 'MM', cx + 113, cy - 51, col, 20, 'center'); }
    // ---- comparators, sources, bus and control panel flags ----
    const d = attMismatch(s); if (this.attCmp.show(s, d > 0)) { if (d !== 2) boxed(ctx, 'PIT', 108, h - 96, C.yellow); if (d >= 2) boxed(ctx, 'ROL', 108, h - 70, C.yellow); }
    const note = attNote(s, side); if (note) text(ctx, note, w - 130, h - 92, C.yellow, 16, 'center');
    F.put(ctx, 'XDTA', s.get('L:EMB120_XDATA_FAIL', 'number') > 0, 108, h - 24); F.put(ctx, 'DCP', !dcp, w - 52, h - 24);
  }

  /** Lower part of the composite format: a piece of the compass card with the selected heading, the source, its deviation and TO/FROM. */
  private hsi(c: Ctx, w: number, h: number): void {
    const s = this.sim, side = this.side, F = this.flags, cx = w / 2, cy = h - 34, R = 104, src = hdgSource(s, side), a = aligning(s, src), hdg = a > 0 ? 360 * (1 - a) : heading(s), n = nav(s, side), rel = angDiff(n.course, hdg);
    c.fillStyle = C.black; c.beginPath(); c.moveTo(cx, cy + 26); c.arc(cx, cy, R + 14, rad(-90 - 52), rad(-90 + 52)); c.closePath(); c.fill();
    sector(c, cx, cy, R, hdg, 44, 16); { const b = angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg); if (Math.abs(b) <= 44) bug(c, cx, cy, R, b, 0.7); }
    if (!F.put(c, 'HDG', !ahrsOk(s, src), cx, cy - R - 8)) poly(c, [[cx, cy - R], [cx - 6, cy - R - 12], [cx + 6, cy - R - 12]], C.white, true);
    turned(c, cx, cy, rel, () => {
      for (const d of [-2, -1, 1, 2]) circle(c, d * 24, 0, 4, C.white); if (Math.abs(rel) <= 44) { line(c, 0, -R + 28, 0, -R + 42, n.color, 3); poly(c, [[0, -R + 18], [-6, -R + 30], [6, -R + 30]], n.color, true); }
      if (n.valid) { const x = clamp(n.dev, -2.4, 2.4) * 24; line(c, x, -56, x, 14, n.color, 3); if (n.toFrom) poly(c, n.toFrom === 1 ? [[0, -34], [-7, -22], [7, -22]] : [[0, 12], [-7, 0], [7, 0]], n.color, true); }
    });
    const x = cx - 122; if (n.valid) { column(c, n.label, x, h - 104, n.color); F.show('NAV', false); } else if (F.show('NAV', true)) column(c, n.label, x, h - 104, C.red, 16, true);
    const note = hdgNote(s, side); if (note) text(c, note, w - 130, h - 112, C.yellow, 16, 'center');
  }
}
