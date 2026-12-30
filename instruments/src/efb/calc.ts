import { BALANCE, CLIMB, KG, LAND, RANGE, STICK, TKOF, TURN, VREF, VSPD } from './data';

/** Straight line between points; the ends hold beyond the table. */
export function lerp(xs: readonly number[], ys: readonly number[], x: number): number {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
}
const along = (pts: readonly (readonly [number, number])[], x: number): number => lerp(pts.map((p) => p[0]), pts.map((p) => p[1]), x);

export const isaTemp = (ft: number): number => 15 - 1.98 * (ft / 1000);
/** Pressure altitude of a field, 27 ft to the hectopascal. */
export const pressureAlt = (elevFt: number, qnh: number): number => elevFt + (1013.25 - qnh) * 27;

/** Why there is no number: above the table in altitude, temperature or weight. */
export type Off = 'alt' | 'temp' | 'weight';
export type Answer = { v: number; off?: undefined } | { v?: undefined; off: Off };

/** Takeoff field length, metres. Colder than ISA and below sea level count as ISA and sea level, so the answer errs on the long side. */
export function takeoffRunway(kg: number, pa: number, oat: number): Answer {
  const dev = Math.max(0, oat - isaTemp(Math.max(0, pa)));
  if (pa > 8000) return { off: 'alt' };
  if (dev > 15.5) return { off: 'temp' };
  if (kg > 12000) return { off: 'weight' };
  const w = TKOF.isa[0].map((_, i) => TKOF.kg0 + i * TKOF.step), row = (t: number[][]): number => lerp(TKOF.alt, t.map((r) => lerp(w, r, kg)), pa);
  const a = row(TKOF.isa), b = row(TKOF.isa15);
  return { v: a + (b - a) * Math.min(1, dev / 15) };
}

/** V1, VR and V2 for flap 15, whole knots. Beyond the climb limit the table goes on for a while, only to read between its columns: the caller warns about the weight. */
export function vTakeoff(kg: number, pa: number, oat: number): { v1: number; vr: number; v2: number } | { off: Off } {
  const p = Math.max(0, pa), k = VSPD.alt.findIndex((a, i) => i > 0 && p <= a);
  if (k < 0) return { off: 'alt' };
  if (kg > 12000) return { off: 'weight' };
  const hottest = lerp(VSPD.alt, VSPD.rows.map((r) => r[r.length - 1][0]), p); if (oat > hottest) return { off: 'temp' };
  // the temperature lines of two altitudes differ, so each altitude is read at the same place between its own lines
  const temps = VSPD.rows[0].map((_, j) => lerp(VSPD.alt, VSPD.rows.map((r) => r[j][0]), p)), place = lerp(temps, temps.map((_, j) => j), oat);
  const at = (alt: number, n: number): number => { const j = Math.min(Math.floor(place), 2), one = (q: number): number => lerp(VSPD.kg, VSPD.rows[alt][q][1].map((v) => (v ? v[n] : NaN)), kg), f = place - j, a = f < 1 ? one(j) : 0, b = f > 0 ? one(j + 1) : 0; return a * (1 - f) + b * f; };
  const w = (p - VSPD.alt[k - 1]) / 2000, get = (n: number): number => Math.round((w < 1 ? at(k - 1, n) * (1 - w) : 0) + (w > 0 ? at(k, n) * w : 0)), v = { v1: get(0), vr: get(1), v2: get(2) };
  return isFinite(v.v1 + v.vr + v.v2) ? v : { off: 'weight' };
}
/** Flap 0 climb speed and the reference speeds of flap 25 and 45, whole knots. */
export const vByWeight = (kg: number): { vfs: number; vref25: number; vref: number } => { const g = (y: number[]): number => Math.round(lerp(VREF.kg, y, kg)); return { vfs: g(VREF.vfs), vref25: g(VREF.f25), vref: g(VREF.f45) }; };

/** Heaviest takeoff the climb allows, kg. */
export function climbLimit(pa: number, oat: number): Answer {
  if (pa > 8000) return { off: 'alt' };
  const p = Math.max(0, pa), dev = oat - isaTemp(p);
  if (dev > 35.5) return { off: 'temp' };
  // compared at the same distance from ISA, since the lines of two altitudes bend at different temperatures
  return { v: lerp(CLIMB.map((c) => c.alt), CLIMB.map((c) => along(c.pts, isaTemp(c.alt) + dev)), p) };
}

/** Landing field length, metres; the table is for ISA only. */
export function landingRunway(kg: number, pa: number): Answer {
  if (pa > 10000) return { off: 'alt' };
  if (kg > 12000) return { off: 'weight' };
  return { v: lerp(LAND.alt, LAND.m.map((r) => lerp(LAND.kg, r, kg)), pa) };
}

/** Fuel at takeoff for a distance and payload at maximum cruise and FL250, reserves in it, kg; NaN beyond the aircraft's reach. */
export function fuelFor(nm: number, payload: number): number {
  if (payload > RANGE.maxPayload || nm > along(RANGE.fast.map(([r, p]) => [-p, r] as const), -payload) + 0.5) return NaN;
  const at = RANGE.tow.map(([, r0, p0, r1, p1]) => p0 + ((p1 - p0) * (nm - r0)) / (r1 - r0)), w = RANGE.tow.map((t) => t[0]);
  let i = 1; while (i < at.length - 1 && at[i] < payload) i++;
  const tow = w[i - 1] + ((w[i] - w[i - 1]) * (payload - at[i - 1])) / (at[i] - at[i - 1]);
  return tow - RANGE.bow - payload;
}
/** Farthest with this payload, NM. */
export const reach = (payload: number, long: boolean): number => { const t = long ? RANGE.long : RANGE.fast; return payload > RANGE.maxPayload ? 0 : along(t.map(([r, p]) => [-p, r] as const), -payload); };

/** Distance to begin the descent: 3 NM to the thousand feet and 5 to slow down. */
export const descentNm = (fromFt: number, toFt: number): number => Math.max(0, ((fromFt - toFt) / 1000) * 3 + (fromFt > toFt ? 5 : 0));
/** Added to VREF: half the steady headwind and the whole gust. */
export const windAdd = (steady: number, gust: number): number => Math.round(Math.max(0, steady) / 2 + Math.max(0, gust));
/** Head (+) or tail (-) and cross (+ from the right) of a wind on a runway, knots. */
export function windOn(rwyDeg: number, dir: number, kt: number): { head: number; cross: number } {
  const a = ((dir - rwyDeg) * Math.PI) / 180; return { head: kt * Math.cos(a), cross: kt * Math.sin(a) };
}

/** Standard pressure, psi. */
export const isaPsi = (ft: number): number => 14.696 * Math.pow(1 - 6.8756e-6 * ft, 5.2559);
/** Lowest cabin altitude the pressurisation can hold (7.0 psi). */
export function cabinAlt(ft: number, diff = 7): number {
  const p = isaPsi(ft) + diff; return p >= 14.696 ? 0 : (1 - Math.pow(p / 14.696, 1 / 5.2559)) / 6.8756e-6;
}

// ---- weight and balance, pounds and feet ----
export const macOf = (lb: number, moment: number): number => ((moment / lb) * 12 - BALANCE.macLe) / BALANCE.mac * 100;
export interface Load { /** The sim's eight payload stations, lb. */ st: number[]; fuel: number }
export interface Balance { zfw: number; tow: number; ldw: number; cgZfw: number; cgTow: number; cgLdw: number }
export function balance(l: Load, taxi: number, trip: number): Balance {
  let w = BALANCE.emptyLb, m = w * BALANCE.emptyArm;
  l.st.forEach((lb, i) => { w += lb; m += lb * BALANCE.arm[i]; });
  const tof = Math.max(0, l.fuel - taxi), lf = Math.max(0, tof - trip), cg = (f: number): number => macOf(w + f, m + f * BALANCE.fuelArm);
  return { zfw: w, tow: w + tof, ldw: w + lf, cgZfw: cg(0), cgTow: cg(tof), cgLdw: cg(lf) };
}
/** Inside the envelope for takeoff and landing? */
export function cgOk(lb: number, mac: number): boolean {
  const f = BALANCE.ground.slice(1, 5);
  return lb <= BALANCE.ground[4][1] && mac <= 42 && mac >= lerp(f.map((p) => p[1]), f.map((p) => p[0]), lb);
}

/** Radii at a nose wheel angle of 30 to 50 degrees. */
export const turnRadii = (deg: number): number[] => TURN.r[0].map((_, i) => lerp(TURN.deg, TURN.r.map((r) => r[i]), deg));
/** Litres in the wing from the outermost stick (1 to 4) that reads more than zero. */
export function stickLitres(stick: number, reading: number): number { const [l0, k, top] = STICK[stick - 1]; return Math.round(l0 + k * (Math.max(0.1, Math.min(top, reading)) - 0.1)); }

/** Great circle: nautical miles and the first true course. */
export function gc(a: { lat: number; lon: number }, b: { lat: number; lon: number }): { nm: number; crs: number } {
  const r = Math.PI / 180, p = a.lat * r, q = b.lat * r, d = (b.lon - a.lon) * r, s = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(d / 2) ** 2;
  return { nm: 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(s))), crs: ((Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) / r) + 360) % 360 };
}
export const kgOf = (lb: number): number => lb / KG, lbOf = (kg: number): number => kg * KG;
