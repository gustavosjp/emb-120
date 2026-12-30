import { preselected } from '../autoflight';
import { cb } from '../breakers';
import { C, Ctx, Unit, band, circle, clamp, dialAngle, line, needle, rad, text } from '../draw';
import { LAMPS, Lamp, paintDialFace, withLamp } from '../lamp';
import { Sim, vmoAt } from '../sim';

/** Common face of a 3-inch round instrument (256 x 256). */
function face(ctx: Ctx, w: number, h: number, dial: string, glowAmt = 0): [number, number, number] {
  ctx.fillStyle = '#050506'; ctx.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 6;
  paintDialFace(ctx, cx, cy, r, dial, glowAmt);
  circle(ctx, cx, cy, r, '#2c2e32', false, 3.5);
  return [cx, cy, r];
}

const lit = (s: Sim, side: number, lamp: Lamp, f: (dial: string, glowAmt: number) => void): void =>
  withLamp(s, lamp, (dialFn, _lit, glowAmt) => f(dialFn([6, 6, 7]), glowAmt), side === 2 ? 2 : 1);

/** Servo instrument without its breaker: red OFF flag. */
const offFlag = (ctx: Ctx, cx: number, cy: number): void => { ctx.fillStyle = C.red; ctx.fillRect(cx + 18, cy - 34, 44, 20); text(ctx, 'OFF', cx + 40, cy - 24, C.white, 15, 'center'); };

/** Small triangular bug pointing inward on the dial rim at angle `deg`. */
function rimBug(ctx: Ctx, cx: number, cy: number, r: number, deg: number, col: string): void {
  const a = rad(deg);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(0, -(r - 18));
  ctx.lineTo(-7, -(r - 2));
  ctx.lineTo(7, -(r - 2));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Airspeed indicator: 40-300 kt over 330 deg, dynamic VMO/MMO barber pole (250 kt below 8,000 ft, 272 kt / M 0.52 above), flap white arc 87-135 kt, interactive IAS bug. */
export class Asi implements Unit {
  constructor(private readonly sim: Sim, private readonly side = 1) {}

  draw(ctx: Ctx, w: number, h: number): void { lit(this.sim, this.side, this.side === 2 ? LAMPS.asi2 : LAMPS.asi1, (dial, g) => this.paint(ctx, w, h, dial, g)); }

  private paint(ctx: Ctx, w: number, h: number, dial: string, glowAmt: number): void {
    const [cx, cy, r] = face(ctx, w, h, dial, glowAmt);
    // non-linear: 40-160 kt over the first 200 deg, 160-300 over the rest (the usual turboprop ASI layout)
    const ang = (v: number): number => (v <= 160 ? dialAngle(v, 40, 160, 15, 215) : dialAngle(v, 160, 300, 215, 345));
    const rawVmo = this.sim.get('AIRSPEED BARBER POLE', 'knots');
    const vmo = Math.min(vmoAt(this.sim), rawVmo > 140 ? clamp(rawVmo, 160, 272) : 272);
    const off = cb(this.sim, `F${20 + this.side}`), ias = off ? 0 : this.sim.get('AIRSPEED INDICATED', 'knots');
    const mach = this.sim.get('AIRSPEED MACH', 'mach');
    const spdBug = this.sim.get('AUTOPILOT AIRSPEED HOLD VAR', 'knots');

    band(ctx, cx, cy, r - 14, ang(87), ang(135), C.white, 6);
    band(ctx, cx, cy, r - 6, ang(112), ang(vmo), C.green, 6);
    for (let v = 40; v <= 300; v += 10) {
      const a = rad(ang(v)), l = v % 20 === 0 ? 16 : 9;
      line(ctx, cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2), cx + Math.sin(a) * (r - 2 - l), cy - Math.cos(a) * (r - 2 - l), C.white, 2);
      if (v % 40 === 0 && v <= 240) text(ctx, String(v), cx + Math.sin(a) * (r - 38), cy - Math.cos(a) * (r - 38), C.white, 17, 'center');
    }
    text(ctx, 'KNOTS', cx, cy + 36, C.white, 14, 'center');
    if (mach >= 0.25) {
      ctx.fillStyle = '#000'; ctx.fillRect(cx - 34, cy + 50, 68, 22);
      text(ctx, `M.${Math.round(mach * 100).toString().padStart(2, '0')}`, cx, cy + 61, C.cyan, 14, 'center');
    }
    if (spdBug >= 40 && spdBug <= 300) rimBug(ctx, cx, cy, r, ang(spdBug), C.cyan);

    // Dynamic VMO / MMO barber pole (red/white striped)
    const va = ang(vmo);
    for (let k = 0; k < 6; k++) needle(ctx, cx, cy, va, r - 8 - k * 14, k % 2 ? C.white : C.red, 5, -(r - 8 - (k + 1) * 14));
    needle(ctx, cx, cy, ang(clamp(ias, 40, 300)), r - 12, ias > vmo ? C.red : C.white, 5, 18);
    if (off) offFlag(ctx, cx, cy);
    circle(ctx, cx, cy, 9, '#333', true);
  }

  wheel(_x: number, _y: number, dir: 1 | -1): void {
    this.sim.key(dir > 0 ? 'AP_SPD_VAR_INC' : 'AP_SPD_VAR_DEC');
  }
}

/** Altimeter: one needle per 1,000 ft, digital counter, selected altitude bug, interactive baro setting (wheel = QNH, click = STD 1013 hPa). */
export class Alt implements Unit {
  private held = 0;
  constructor(private readonly sim: Sim, private readonly side: number) {}

  draw(ctx: Ctx, w: number, h: number): void { lit(this.sim, this.side, this.side === 2 ? LAMPS.alt2 : LAMPS.alt1, (dial, g) => this.paint(ctx, w, h, dial, g)); }

  private paint(ctx: Ctx, w: number, h: number, dial: string, glowAmt: number): void {
    const [cx, cy, r] = face(ctx, w, h, dial, glowAmt);
    const altSide = this.sim.get(`INDICATED ALTITUDE:${this.side}`, 'feet');
    const off = cb(this.sim, `H${28 + this.side}`), alt = off ? this.held : (altSide !== 0 ? altSide : this.sim.get('INDICATED ALTITUDE', 'feet')); this.held = alt;   // without power it stays where it was
    const altSel = preselected(this.sim);

    for (let k = 0; k < 50; k++) {
      const a = rad(k * 7.2), l = k % 5 === 0 ? 16 : 8;
      line(ctx, cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2), cx + Math.sin(a) * (r - 2 - l), cy - Math.cos(a) * (r - 2 - l), C.white, 2);
      if (k % 5 === 0) text(ctx, String(k / 5), cx + Math.sin(a) * (r - 32), cy - Math.cos(a) * (r - 32), C.white, 20, 'center');
    }
    if (altSel > 0) rimBug(ctx, cx, cy, r, ((altSel % 1000) / 1000) * 360, C.cyan);

    ctx.fillStyle = '#000'; ctx.fillRect(cx - 62, cy - 52, 124, 34);
    ctx.strokeStyle = '#666'; ctx.lineWidth = 2; ctx.strokeRect(cx - 62, cy - 52, 124, 34);
    const a100 = Math.round(Math.abs(alt) / 20) * 20;
    text(ctx, `${alt < 0 ? '-' : ''}${Math.floor(a100 / 1000)}`, cx - 8, cy - 35, C.white, 26, 'right');
    text(ctx, String(a100 % 1000).padStart(3, '0'), cx - 4, cy - 35, C.white, 20, 'left');

    const hpaRaw = this.sim.get(`KOHLSMAN SETTING MB:${this.side}`, 'millibars') || this.sim.get('KOHLSMAN SETTING MB', 'millibars') || 1013.25;
    const inhgRaw = this.sim.get(`KOHLSMAN SETTING HG:${this.side}`, 'inHg') || this.sim.get('KOHLSMAN SETTING HG', 'inHg') || (hpaRaw / 33.8639);
    const isStd = Math.abs(hpaRaw - 1013.25) < 0.6;
    ctx.fillStyle = '#000'; ctx.fillRect(cx - 50, cy + 30, 100, 44);
    text(ctx, isStd ? 'STD 1013' : hpaRaw.toFixed(0), cx, cy + 42, isStd ? C.green : C.white, 15, 'center');
    text(ctx, inhgRaw.toFixed(2), cx, cy + 62, C.white, 16, 'center');

    needle(ctx, cx, cy, ((((alt % 1000) + 1000) % 1000) / 1000) * 360, r - 14, C.white, 6, 20);
    if (off) offFlag(ctx, cx, cy);
    circle(ctx, cx, cy, 9, '#333', true);
  }

  wheel(_x: number, _y: number, dir: 1 | -1): void {
    this.sim.key(dir > 0 ? 'KOHLSMAN_INC' : 'KOHLSMAN_DEC', this.side);
  }

  click(): void {
    const hpa = this.sim.get(`KOHLSMAN SETTING MB:${this.side}`, 'millibars') || this.sim.get('KOHLSMAN SETTING MB', 'millibars') || 1013.25;
    if (Math.abs(hpa - 1013.25) < 0.6) this.sim.key('BAROMETRIC');
    else this.sim.key('KOHLSMAN_SET', 16212);   // 1013.25 hPa * 16 = 16212 (MSFS standard pressure)
  }
}

/** Vertical speed: +-6,000 ft/min, expanded below 1,000. */
export class Vsi implements Unit {
  constructor(private readonly sim: Sim, private readonly side = 1) {}
  draw(ctx: Ctx, w: number, h: number): void { lit(this.sim, this.side, this.side === 2 ? LAMPS.vsi2 : LAMPS.vsi1, (dial, g) => this.paint(ctx, w, h, dial, g)); }

  private paint(ctx: Ctx, w: number, h: number, dial: string, glowAmt: number): void {
    const [cx, cy, r] = face(ctx, w, h, dial, glowAmt);
    const off = cb(this.sim, this.side === 2 ? 'H28' : 'H22'), vs = off ? 0 : this.sim.get('VERTICAL SPEED', 'feet per minute');
    const ang = (v: number): number => { const a = Math.abs(v), s = Math.sign(v); const d = a <= 1000 ? (a / 1000) * 70 : a <= 2000 ? 70 + ((a - 1000) / 1000) * 40 : 110 + ((Math.min(a, 6000) - 2000) / 4000) * 60; return -90 + s * d; };
    for (const v of [-6000, -4000, -3000, -2000, -1500, -1000, -500, 0, 500, 1000, 1500, 2000, 3000, 4000, 6000]) {
      const a = rad(ang(v));
      line(ctx, cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2), cx + Math.sin(a) * (r - 18), cy - Math.cos(a) * (r - 18), C.white, 2);
      if (Math.abs(v) % 1000 === 0 && Math.abs(v) !== 3000) text(ctx, String(Math.abs(v) / 1000), cx + Math.sin(a) * (r - 36), cy - Math.cos(a) * (r - 36), C.white, 18, 'center');
    }
    text(ctx, 'UP', cx - 40, cy - 40, C.white, 14, 'center'); text(ctx, 'DN', cx - 40, cy + 40, C.white, 14, 'center');
    text(ctx, 'FT/MIN', cx + 30, cy + 34, C.white, 11, 'center'); text(ctx, 'x1000', cx + 30, cy + 48, C.white, 11, 'center');
    needle(ctx, cx, cy, ang(vs), r - 12, C.white, 5, 18);
    if (off) offFlag(ctx, cx, cy);
    circle(ctx, cx, cy, 9, '#333', true);
  }
}
