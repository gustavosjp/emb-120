import { C, Ctx, Unit, angDiff, circle, clamp, line, poly, rad, text, wrap360 } from '../draw';
import { Caution, Flags, Tube, boxed, cat, column, courseArrow, hdgMismatch, hdgNote, turned } from '../efis';
import { Geo, bug, dot, drawSource, fmc, marks, plane, planeHsi, ring, sector, symbol } from '../map';
import { BRG_SRC, Nav, ahrsOk, aligning, bearing, dcpOk, hdgSource, heading, nav } from '../nav';
import { WxWindow, drawTarget, openSector, radarLabel, radarMode, targetBox, wxRange } from '../radar';
import { LV, RANGES, Sim } from '../sim';
import { Eadi } from './eadi';

/** Sources offered by the menus of the DCP: active and preselected course, bearing pointer. */
export const CRS_MENU = (s: Sim, side: number): string[] => [0, 1, 2].map((k) => nav(s, side, k).label);

/**
 * Collins EHSI of the EFIS-86, 512 x 400: HSI (full rose), ARC (sector of 40 deg to each side with the range arc, and the weather with RDR) and MAP (the same with the
 * sources drawn as pictures). Sources stand at the left, active above preselected; the CRS ACT, CRS PRE and BRG menus open beside them. With COMPOSITE at EHSI it shows the attitude picture.
 */
export class Ehsi implements Unit {
  wx: WxWindow | null = null;
  private readonly tube: Tube; private readonly flags: Flags; private readonly comp: Eadi; private readonly hdgCmp = new Caution(); private readonly locCmp = new Caution(); private readonly gsCmp = new Caution();
  private lin = ''; private linAt = 0;
  constructor(private readonly sim: Sim, private readonly side: number) { this.tube = new Tube(sim, side, 'EHSI'); this.flags = new Flags(sim); this.comp = new Eadi(sim, side); }

  draw(ctx: Ctx, w: number, h: number): void {
    this.wx = null; const s = this.sim, side = this.side; if (!this.tube.begin(ctx, w, h)) return;
    if (s.get(`L:${LV.composite(side)}`, 'number') === 2) { this.comp.paint(ctx, w, h, true); return; }
    const L = (n: string): number => s.get(`L:${n}`, 'number'), F = this.flags, slow = s.now() % 800 < 500;
    const src = hdgSource(s, side), align = aligning(s, src), hdgBad = !ahrsOk(s, src), hdg = align > 0 ? 360 * (1 - align) : heading(s), n = nav(s, side), dcp = dcpOk(s, side);
    const fmt = clamp(L(LV.ehsiFormat(side)), 0, 2), arc = fmt >= 1, map = fmt === 2, cx = w / 2, cy = arc ? 336 : 215, R = arc ? 286 : 146;
    const act = L(LV.navSource(side)), preSel = L(LV.crsPre(side)) - 1, pre = preSel >= 0 && preSel !== act ? nav(s, side, preSel) : null, brg = bearing(s, side);
    const dv = arc ? 32 : 36, DEV = 76, rel = angDiff(n.course, hdg), seen = (a: number): boolean => !arc || Math.abs(a) <= 40;

    // ---- weather and range arc ----
    const g: Geo = { cx, cy, r: R, nm: RANGES[clamp(L(LV.ehsiRange(side)), 0, RANGES.length - 1)], half: 40 };
    if (arc) {
      const rdr = L(LV.ehsiRdr(side)) > 0, on = radarMode(s) !== 'OFF';
      if (rdr) { g.nm = on ? wxRange(s) : 300; this.wx = openSector(ctx, s, cx, cy, R, 60, g.nm, this.tube.level()); }   // the range is the radar's then, and 300 with the radar off
      if (!rdr || on) { const col = rdr && radarMode(s) === 'MAP' ? C.green : C.cyan; ring(ctx, cx, cy, R / 2, col, !rdr); text(ctx, String(g.nm / 2), cx + R * 0.433 + 8, cy - R / 4 + 8, col, 17); if (rdr) text(ctx, radarLabel(s), cx - R * 0.433 - 8, cy - R / 4 + 8, C.cyan, 17, 'right'); }
      sector(ctx, cx, cy, R, hdg, 40);
    } else { sector(ctx, cx, cy, R, hdg, 180, 20, true); marks(ctx, cx, cy, R); }

    // ---- selected heading ----
    { const b = angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg); if (seen(b)) bug(ctx, cx, cy, R, b); else { const q = Math.sign(b) || 1, x = cx + q * 205; poly(ctx, [[x, 116], [x + q * 12, 124], [x, 132]], C.magenta, true); } }

    // ---- preselected, then active course ----
    if (pre && pre.valid) {
      if (map) drawSource(ctx, s, pre, g, hdg, C.cyan, true);
      else if (arc) { // the arrow is replaced by the symbol of the station or waypoint
        if (pre.rel !== null) { const near = pre.dme >= 0 && pre.dme < g.nm * 0.9, r = near ? (pre.dme / g.nm) * R : R - 40; if (Math.abs(pre.rel) <= 40) symbol(ctx, pre.kind, cx + r * Math.sin(rad(pre.rel)), cy - r * Math.cos(rad(pre.rel)), 9, C.cyan); }
      } else turned(ctx, cx, cy, angDiff(pre.course, hdg), () => courseArrow(ctx, 44, R - 20, C.cyan, true));
    }
    if (!n.valid) { /* the red source at the left says so */ } else if (map) drawSource(ctx, s, n, g, hdg, n.color);
    if (!map) {
      const far = cat(s, 'EXLOC', side), col = far ? C.amber : n.color;
      ctx.save(); if (arc) { ctx.beginPath(); ctx.rect(0, 40, w, h - 40); ctx.clip(); }
      turned(ctx, cx, cy, rel, () => {
        if (arc) { if (Math.abs(rel) <= 40) courseArrow(ctx, 100, R - 20, n.color, false, false); }
        else { const f = n.color, q = n.valid ? DEV + 14 : 0; line(ctx, 0, -98, 0, -q, f, 2.5); line(ctx, 0, q, 0, R - 15, f, 2.5); poly(ctx, [[0, -R + 11], [-12, -98], [12, -98]], f, false, 2.5); }   // as on the real tube: thin line, open head; one line from end to end without a source
        for (const d of [-2, -1, 1, 2]) dot(ctx, d * dv, 0);
        if (n.valid && (!far || slow)) { const x = clamp(n.dev, -2.4, 2.4) * dv; if (arc) line(ctx, x, -86, x, 86, col, 4); else line(ctx, x, -DEV - 8, x, DEV + 8, col, 3); }
        if (n.valid && n.toFrom && !arc) poly(ctx, n.toFrom === 1 ? [[0, -62], [-11, -44], [11, -44]] : [[0, 62], [-11, 44], [11, 44]], n.color, true);
      });
      ctx.restore();
      if (arc && n.valid && n.toFrom) text(ctx, n.toFrom === 1 ? 'TO' : 'FR', cx + 86, h - 58, n.color, 17, 'center');
    }
    // ---- bearing pointer: magenta, its head shaped after the sensor, the tail a line with a V ----
    if (brg && brg.rel !== null) turned(ctx, cx, cy, brg.rel, () => {
      if (!arc || Math.abs(angDiff(brg.rel as number, 0)) <= 42) { line(ctx, 0, -R + 2, 0, -R + 16, C.magenta, 3); symbol(ctx, brg.kind, 0, -R + 27, 10, C.magenta); line(ctx, 0, -R + 38, 0, -R + 50, C.magenta, 3); }
      if (!arc) { line(ctx, 0, R - 50, 0, R - 4, C.magenta, 3); line(ctx, -9, R - 22, 0, R - 36, C.magenta, 3); line(ctx, 9, R - 22, 0, R - 36, C.magenta, 3); }
    });

    if (arc) plane(ctx, cx, cy); else planeHsi(ctx, cx, cy);
    if (!F.put(ctx, 'HDG', hdgBad, cx, cy - R - 20)) poly(ctx, arc ? [[cx, cy - R - 2], [cx - 9, cy - R - 19], [cx + 9, cy - R - 19]] : [[cx, cy - R - 2], [cx - 8, cy - R - 15], [cx + 8, cy - R - 15]], C.white, false, 2.5);

    // ---- glideslope ----
    if (n.loc && n.valid) {
      const x = arc ? w - 34 : w - 72, y = arc ? 226 : cy, far = cat(s, 'EXGS', side); for (const d of [-2, -1, 1, 2]) dot(ctx, x, y - d * 30); line(ctx, x - 9, y, x + 9, y, C.white, 2);
      if (n.gs) { const v = y - clamp(n.gsDev, -2.4, 2.4) * 30; if (!far || slow) poly(ctx, [[x - 6, v], [x + 11, v - 9], [x + 11, v + 9]], far ? C.amber : n.color, true); } else F.put(ctx, 'GS', !n.bc, x, y);
      if (this.gsCmp.show(s, cat(s, 'GSCMP', side))) boxed(ctx, 'GS', arc ? x - 36 : x + 38, y, C.amber); if (this.locCmp.show(s, cat(s, 'LOCCMP', side))) boxed(ctx, 'LOC', cx + 62, cy - 26, C.amber);
    } else F.show('GS', false);

    // ---- distance, message, comparator, deviation type, target alert, nav data ----
    // full rose: every word at the place it has on the real tube, close around the rose; ARC and MAP need the room: in the corners
    const X = arc ? { dx: 58, dy: 18, dv: 40, mx: 140, kx: 318, ky: 18, nx: w - 58, sx: 24, sy: 118, ox: 46, ko: 24, bx: 50, by: h - 50, cx: w - 50, cy: h - 50, cs: 20, dc: 22 } : { dx: 100, dy: 58, dv: 81, mx: 178, kx: 305, ky: 36, nx: 412, sx: 76, sy: 172, ox: 102, ko: 5, bx: 96, by: 326, cx: 416, cy: 326, cs: 24, dc: 24 };
    text(ctx, 'DIST', X.dx, X.dy, n.color, 17, 'center'); if (n.valid && n.dme >= 0) text(ctx, n.dme.toFixed(n.dme < 100 ? 1 : 0), X.dx, X.dv, n.color, 20, 'center'); else text(ctx, '----', X.dx, X.dv, n.color, 18, 'center');
    if (fmc.msg) text(ctx, 'MSG', X.mx, arc ? 18 : 36, C.yellow, 16, 'center');
    if (this.hdgCmp.show(s, hdgMismatch(s))) boxed(ctx, 'HDG', 198, 18, C.yellow);
    const kind = n.kind === 'VOR' ? (n.lin ? 'LIN' : 'ANG') : n.kind === 'LRN' ? 'LIN' : ''; if (kind !== this.lin) { this.linAt = this.lin && kind ? s.now() : 0; this.lin = kind; }
    if (kind && !map && (s.now() - this.linAt > 10000 || slow)) text(ctx, kind, X.kx, X.ky, n.color, 17, 'center');
    if (targetBox(s) && radarMode(s) !== 'MAP') drawTarget(ctx, 376, 19);
    this.data(ctx, X.nx, X.dy, n);

    // ---- sources, bearing, course ----
    const y0 = X.sy, knob = L(LV.crsCtl(side)) > 0 && pre ? 1 : 0;
    if (n.valid) column(ctx, n.label, X.sx, y0, n.color); else if (F.show('NAV', true)) column(ctx, n.label, X.sx, y0, C.red, 16, true); if (n.valid) F.show('NAV', false);
    if (pre) { if (pre.valid) column(ctx, pre.label, X.sx, y0 + 84, C.cyan); else if (F.show('PRE', true)) column(ctx, pre.label, X.sx, y0 + 84, C.red, 16, true); } if (!pre || pre.valid) F.show('PRE', false);
    if (pre) { const y = y0 + X.ko + knob * 84, col = knob ? C.cyan : n.color; circle(ctx, X.ox, y, 5.5, col, false, 2.5); }   // which arrow the CRS knob turns
    if (brg) { text(ctx, 'BRG', X.bx, X.by, C.magenta, 16, 'center'); if (brg.rel !== null) { text(ctx, brg.label, X.bx, X.by + 22, brg.color, 17, 'center'); F.show('BRG', false); } else if (F.show('BRG', true)) boxed(ctx, brg.label, X.bx, X.by + 22, C.red); } else F.show('BRG', false);
    text(ctx, n.bc ? 'B/C' : 'CRS', X.cx, X.cy, n.color, 17, 'center'); text(ctx, String(Math.round(wrap360(n.course)) % 360).padStart(3, '0'), X.cx, X.cy + X.dc, n.color, X.cs, 'center');   // 000, not 360, on the real tube
    const note = hdgNote(s, side); if (note) text(ctx, note, w - 122, h - 28, C.yellow, 16, 'center');
    F.put(ctx, 'XDTA', L('EMB120_XDATA_FAIL') > 0, w - 130, h - 10); F.put(ctx, 'DCP', !dcp, w - 50, h - 10);
    if (dcp) this.menu(ctx);
  }

  /** NAV DATA of the CHP: time to go or ground speed of the active source, elapsed time, wind. */
  private data(c: Ctx, x: number, y: number, n: Nav): void {
    const s = this.sim, side = this.side, k = s.get(`L:${LV.navData(side)}`, 'number'), v = n.kind === 'LRN' ? s.get('GROUND VELOCITY', 'knots') : Math.abs(s.get(`NAV DMESPEED:${n.rx}`, 'knots')), ok = n.valid && n.dme >= 0;
    if (k === 3) {
      if (n.kind !== 'LRN' && s.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') <= 0) { text(c, 'WIND', x, y, C.white, 16, 'center'); return; }   // the wind comes from the long range navigation
      const d = s.get('AMBIENT WIND DIRECTION', 'degrees') + 180 - s.get('PLANE HEADING DEGREES TRUE', 'degrees'); turned(c, x - 26, y + 10, d, () => { line(c, 0, 14, 0, -8, C.white, 2); poly(c, [[0, -15], [-6, -5], [6, -5]], C.white, true); }); text(c, String(Math.round(s.get('AMBIENT WIND VELOCITY', 'knots'))), x - 6, y + 11, C.white, 20); return;
    }
    if (k === 2) { const st = s.get(`L:${LV.etState(side)}`, 'number'), q = s.get(`L:${LV.etTime(side)}`, 'number'), t = st === 1 ? Math.max(0, s.get('E:SIMULATION TIME', 'second') - q) : st === 2 ? q : 0; text(c, 'ET', x, y, C.white, 16, 'center'); text(c, `${String(Math.floor(t / 60) % 100).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`, x, y + 22, C.white, 19, 'center'); return; }
    if (!n.valid) { text(c, '---', x, y, C.white, 18, 'center'); return; }
    text(c, k === 1 ? 'GSP' : 'TTG', x, y, n.color, 16, 'center');
    if (ok && (k === 1 || v > 20)) text(c, k === 1 ? String(Math.round(v)) : Math.min(999, (n.dme / v) * 60).toFixed(1), x, y + 22, n.color, 20, 'center');
  }

  /** Menu of the DCP: the list of sources, the chosen one in a box. */
  private menu(c: Ctx): void {
    const s = this.sim, m = s.get(`L:${LV.menu(this.side)}`, 'number'); if (m < 1) return;
    const list = m === 3 ? [...BRG_SRC] : CRS_MENU(s, this.side), sel = s.get(`L:${LV.menuSel(this.side)}`, 'number'), hsi = s.get(`L:${LV.ehsiFormat(this.side)}`, 'number') < 1, x = hsi ? 98 : 66, y = hsi ? 100 : 70, col = m === 1 ? C.green : m === 2 ? C.cyan : C.magenta;
    c.fillStyle = C.black; c.fillRect(x, y, 78, 34 + list.length * 24); c.strokeStyle = C.white; c.lineWidth = 2; c.strokeRect(x, y, 78, 34 + list.length * 24); text(c, ['', 'ACT', 'PRE', 'BRG'][m], x + 39, y + 15, col, 16, 'center');
    list.forEach((t, i) => { text(c, t, x + 39, y + 41 + i * 24, C.white, 17, 'center'); if (i === sel) { c.strokeStyle = col; c.strokeRect(x + 7, y + 30 + i * 24, 64, 21); } });
  }
}
