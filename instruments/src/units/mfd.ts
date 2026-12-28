import { cb } from '../breakers';
import { Chapter, EMERGENCY, NORMAL } from './checklists';
import { C, Ctx, Unit, angDiff, circle, clamp, dash, line, pad3, poly, rad, text } from '../draw';
import { Flags, boxed } from '../efis';
import { Geo, bug, drawSource, plane, ring, sector } from '../map';
import { ahrsOk, heading, nav, powered } from '../nav';
import { WxWindow, drawTarget, openSector, radarLabel, radarMode, targetBox, wxRange } from '../radar';
import { LV, RANGES, Sim } from '../sim';

/** Height of the four line keys on the screen: tools/lib/mfd-keys.mjs puts them at v = 0.0755, 0.0580, 0.0405, 0.0230. */
const LS_Y = [63, 137, 210, 284];
/** Lines of a page: the title and eleven more, twelve in all. */
const PAGE = 11;
type Set = 'PGE' | 'EMG';

/**
 * The page data of the MFD, apart from the drawing: chapter titles by fours, then one chapter with its current line. ack = the lines acknowledged. Where the manual says nothing:
 * PGE and EMG open on the titles; a page turned with the joystick starts at its first line still to do; at the end of the chapter the first line left over comes back [EST].
 */
export class Pages {
  set: Set = 'PGE'; menu = true; first = 0; ch = 0; cur = 0; private recall = false;
  private ack: Record<Set, boolean[][]> = { PGE: NORMAL.map((c) => c.lines.map(() => false)), EMG: EMERGENCY.map((c) => c.lines.map(() => false)) };
  get chapters(): Chapter[] { return this.set === 'PGE' ? NORMAL : EMERGENCY; }
  get lines(): Chapter['lines'] { return this.chapters[this.ch].lines; }
  get page(): number { return Math.floor(this.cur / PAGE); }
  get pages(): number { return Math.ceil(this.lines.length / PAGE); }
  done(i: number): boolean { return this.ack[this.set][this.ch][i]; }
  private item(i: number): boolean { return this.lines[i]?.[1] !== undefined; }
  /** First line at or after `from` that is an item (and still to do); -1 = none. */
  private next(from: number, todo = false): number { return this.lines.findIndex((_, i) => i >= from && this.item(i) && !(todo && this.done(i))); }
  private open(ch: number): void { this.ch = (ch + this.chapters.length) % this.chapters.length; this.menu = false; this.recall = false; this.cur = Math.max(0, this.next(0)); }
  private turn(d: number): void { const from = ((this.page + d + this.pages) % this.pages) * PAGE, k = this.next(from, true); this.recall = false; this.cur = k >= 0 && k < from + PAGE ? k : this.next(from); }
  /** On to the next line; in a recall, or past the last one, to the next line left over, else back to the top. */
  private go(): void {
    const k = this.recall ? this.next(this.cur + 1, true) : this.next(this.cur + 1), left = this.next(0, true);
    if (k >= 0) this.cur = k; else { this.recall = this.recall ? false : left >= 0; this.cur = this.recall ? left : this.next(0); }
  }
  press(id: string): void {
    if (id === 'PGE' || id === 'EMG') { if (this.set !== id) { this.set = id; this.first = 0; this.ch = 0; } this.menu = true; return; }
    const n = this.chapters.length, K = this.ack[this.set][this.ch];
    if (this.menu) {
      const last = Math.floor((n - 1) / 4) * 4;
      if (id === 'JU') this.first = this.first >= last ? 0 : this.first + 4; else if (id === 'JD') this.first = this.first <= 0 ? last : this.first - 4;   // upward = the next four
      const k = /^LS([1-4])$/.exec(id); if (k && this.first + Number(k[1]) - 1 < n) this.open(this.first + Number(k[1]) - 1);
      return;
    }
    switch (id) {
      case 'DN': K[this.cur] = true; this.go(); break;
      case 'SKP': K[this.cur] = false; this.go(); break;
      case 'UP': { K[this.cur] = false; let i = this.cur - 1; while (i >= 0 && !this.item(i)) i--; if (i >= 0) this.cur = i; this.recall = false; break; }
      case 'RCL': { const k = this.next(0, true); this.recall = k >= 0; this.cur = k >= 0 ? k : this.next(0); break; }
      case 'CLR': K.fill(false); this.recall = false; this.cur = this.next(0); break;
      case 'JD': this.turn(1); break;
      case 'JU': this.turn(-1); break;
      case 'JR': this.open(this.ch + 1); break;
      case 'JL': this.open(this.ch - 1); break;
    }
  }
}

/** Navigation sources of the MFD, beside the line keys of its SELECT menu: VOR 1, VOR 2, LRN and the selected heading. */
const SRC = ['VOR 1', 'VOR 2', 'LRN', 'HDG'] as const;
const RDR = 0, NAV = 1, BOTH = 2, DATA = 3, SELECT = 4;

/**
 * Collins MFD-85 (centre multifunction display), 512 x 400. RDR and NAV each add or take away their layer: the weather radar with its range arc, and up to two navigation
 * sources drawn as pictures, chosen with the upper line key. The joystick moves a symbol whose bearing and distance are shown; left alone it goes after 30 s. PGE and EMG are the checklist pages. Everything is
 * chosen on the keys of the bezel, which send H:EMB120_MFD_<key> (tools/lib/mfd-keys.mjs): RDR NAV RMT PGE EMG, LS1 to LS4, UP DN RCL SKP CLR, JU JD JL JR, PWR, INTU INTD INTC.
 */
export class Mfd implements Unit {
  readonly data = new Pages(); wx: WxWindow | null = null;
  private on = true; private int = 1; private dead = false; private src: number[] = [0, 2];
  private joy: [number, number] | null = null; private joyAt = 0; private readonly flags: Flags;
  constructor(private readonly sim: Sim) { this.flags = new Flags(sim); }

  private range(radar: boolean): number { const s = this.sim; return radar ? (radarMode(s) === 'OFF' ? 300 : wxRange(s)) : RANGES[clamp(s.get(`L:${LV.mfdRange}`, 'number'), 0, RANGES.length - 2)]; }

  key(id: string): void {
    const s = this.sim, fmt = s.get(`L:${LV.mfdFormat}`, 'number'), to = (v: number): void => s.setL(LV.mfdFormat, v);
    if (id === 'PWR') { this.on = !this.on; return; }
    if (id === 'INTU' || id === 'INTD') { this.int = clamp(this.int + (id === 'INTU' ? 0.1 : -0.1), 0.2, 1); return; }
    if (id === 'INTC') { this.int = this.int > 0.75 ? 0.7 : this.int > 0.45 ? 0.4 : 1; return; }
    if (!this.on || this.dead) return;
    if (id === 'RDR') to(fmt === NAV ? BOTH : fmt === BOTH ? NAV : RDR);
    else if (id === 'NAV') to(fmt === RDR ? BOTH : fmt === BOTH ? RDR : NAV);
    else if (id === 'PGE' || id === 'EMG') { to(DATA); this.data.press(id); }
    else if (fmt === DATA) this.data.press(id);
    else if (fmt === SELECT) { const k = Number(/^LS([1-4])$/.exec(id)?.[1] ?? 0) - 1; if (k >= 0) this.src = this.src.includes(k) ? this.src.filter((v) => v !== k) : [...this.src, k].slice(-2); }
    else if (id === 'LS1' && fmt !== RDR) to(SELECT);
    else if (/^J[UDLR]$/.test(id)) { const d = this.range(fmt !== NAV) / 20, [x, y] = this.joy ?? [0, this.range(fmt !== NAV) / 4]; this.joy = [x + (id === 'JR' ? d : id === 'JL' ? -d : 0), Math.max(0, y + (id === 'JU' ? d : id === 'JD' ? -d : 0))]; this.joyAt = s.now(); }
    else if (id === 'CLR') this.joy = null;
    else if (fmt === NAV && (id === 'UP' || id === 'DN')) s.setL(LV.mfdRange, clamp(s.get(`L:${LV.mfdRange}`, 'number') + (id === 'UP' ? 1 : -1), 0, RANGES.length - 2));   // with the radar shown its own panel sets the range
  }

  /** Titles beside the line keys, or a page of twelve lines of twenty characters: done green, current cyan, still to do yellow. */
  private drawPages(ctx: Ctx, w: number): void {
    const d = this.data;
    if (radarLabel(this.sim)) text(ctx, radarLabel(this.sim), 44, 32, C.cyan, 17);
    if (d.menu) {
      text(ctx, d.set === 'PGE' ? 'NORMAL' : 'EMERGENCY', 44, 58, d.set === 'PGE' ? C.white : C.red, 22);
      d.chapters.slice(d.first, d.first + 4).forEach((c, i) => text(ctx, c.title, w - 34, LS_Y[i], C.white, 24, 'right'));
      text(ctx, `${d.first / 4 + 1}/${Math.ceil(d.chapters.length / 4)}`, 44, 366, C.white, 17);
      return;
    }
    const X = 78, W = 18, row = (i: number): number => 46 + i * 29, from = d.page * PAGE;
    text(ctx, d.chapters[d.ch].title, X, row(0), d.set === 'PGE' ? C.white : C.red, 26); text(ctx, String(d.page + 1), X + 19.5 * W, row(0), C.white, 26, 'center');
    d.lines.slice(from, from + PAGE).forEach(([item, resp], k) => {
      const i = from + k, col = resp === undefined ? C.white : i === d.cur ? C.cyan : d.done(i) ? C.green : C.yellow;
      text(ctx, item, X, row(k + 1), col, 26); if (resp !== undefined) text(ctx, resp, X + 13 * W, row(k + 1), col, 26);
    });
  }

  draw(ctx: Ctx, w: number, h: number): void {
    ctx.fillStyle = C.black; ctx.fillRect(0, 0, w, h); this.wx = null;
    const s = this.sim; this.dead = !powered(s, 'dc1') || !powered(s, 'ac_ess') || cb(s, 'G32');
    if (this.dead || !this.on) return;
    if (cb(s, 'G30+G31')) { this.dead = true; text(ctx, 'MPU FAIL', w / 2, h / 2, C.red, 30, 'center'); return; }   // the processor of this screen
    ctx.globalAlpha = this.int; const fmt = s.get(`L:${LV.mfdFormat}`, 'number');
    if (fmt === DATA) { this.drawPages(ctx, w); return; }
    const mode = radarMode(s), radar = fmt === RDR || fmt === BOTH, navOn = fmt !== RDR, ann = mode === 'MAP' ? C.cyan : C.white;
    if (radarLabel(s)) text(ctx, radarLabel(s), 44, 32, ann, 18);   // the radar mode stands in every format
    if (fmt === SELECT) { text(ctx, 'SELECT', w / 2 - 40, 22, C.white, 20, 'center'); SRC.forEach((n, i) => { text(ctx, n, w - 40, LS_Y[i], C.white, 24, 'right'); if (this.src.includes(i)) { ctx.strokeStyle = C.cyan; ctx.lineWidth = 2; ctx.strokeRect(w - 40 - n.length * 14.8 - 8, LS_Y[i] - 17, n.length * 14.8 + 14, 33); } }); return; }
    const cx = w / 2, cy = 322, R = 252, k = attSourceOk(s), hdg = heading(s), nm = this.range(radar), g: Geo = { cx, cy, r: R, nm, half: 40 };
    if (radar) this.wx = openSector(ctx, s, cx, cy, R, 60, nm, this.int);
    if (radar) text(ctx, 'RDR', 44, 54, ann, 18); if (navOn) text(ctx, 'NAV', 44, radar ? 76 : 54, ann, 18);
    if (!radar || mode !== 'OFF') { const col = radar ? ann : C.white; ring(ctx, cx, cy, R / 2, col, false); text(ctx, String(nm / 2), cx + R * 0.433 + 8, cy - R / 4 + 10, col, 18); }
    if (targetBox(s)) drawTarget(ctx, w - 116, 24);
    if (!this.flags.put(ctx, 'HDG', !k, cx, cy - R - 18)) { sector(ctx, cx, cy, R, hdg, 40); poly(ctx, [[cx, cy - R - 2], [cx - 9, cy - R - 19], [cx + 9, cy - R - 19]], C.white, true); const b = angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg); if (Math.abs(b) <= 40) bug(ctx, cx, cy, R, b); }
    if (navOn && k) {
      line(ctx, w - 56, LS_Y[0], w - 34, LS_Y[0], C.white, 3); poly(ctx, [[w - 24, LS_Y[0]], [w - 36, LS_Y[0] - 7], [w - 36, LS_Y[0] + 7]], C.white, true);   // the key beside it opens the menu of the sources
      this.src.forEach((v, i) => {
        const x = i ? w - 28 : 28, al = i ? 'right' : 'left';
        if (v === 3) { const b = rad(angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg)); if (Math.abs(b) <= rad(40)) { dash(ctx, [8, 6]); line(ctx, cx, cy, cx + (R - 24) * Math.sin(b), cy - (R - 24) * Math.cos(b), C.magenta, 2); dash(ctx, []); } text(ctx, `HDG ${pad3(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'))}`, x, h - 40, C.magenta, 18, al); return; }
        const n = v === 2 ? nav(s, 1, 2) : nav(s, v + 1, 0), name = v === 2 ? 'LRN' : `VOR${v + 1}`;
        if (!n.valid) { if (this.flags.show(name, true)) boxed(ctx, name, i ? w - 54 : 54, h - 40, C.red, 18); return; } this.flags.show(name, false);
        drawSource(ctx, s, n, g, hdg, i ? C.cyan : C.green); text(ctx, `CRS ${pad3(n.course)} ${n.ident}`.trim(), x, h - 40, i ? C.cyan : C.green, 18, al);
      });
    }
    if (this.joy && s.now() - this.joyAt > 30000) this.joy = null;
    if (this.joy) { const [x, y] = this.joy, px = cx + (x / nm) * R, py = cy - (y / nm) * R, d = Math.hypot(x, y); if (d <= nm * 1.02) { line(ctx, px - 9, py, px + 9, py, C.yellow, 2); line(ctx, px, py - 9, px, py + 9, C.yellow, 2); circle(ctx, px, py, 6, C.yellow); } text(ctx, `${pad3(hdg + (Math.atan2(x, y) * 180) / Math.PI)}/${d < 100 ? d.toFixed(1) : Math.round(d)}`, cx, h - 14, C.yellow, 18, 'center'); }
    plane(ctx, cx, cy);
  }
}
/** The compass of the MFD comes from either AHRS: the pilot's, or the copilot's while that one gives nothing [EST]. */
const attSourceOk = (s: Sim): boolean => ahrsOk(s, 1) || ahrsOk(s, 2);
