import { FsBaseInstrument, FsInstrument } from '@microsoft/msfs-sdk';
import { Unit, setCrt } from './draw';
import { SimNavDb } from './navdb';
import { RadarImage } from './radar-image';
import { withFailures } from './failures';
import { realSim } from './sim';
import { createUnit } from './units/index';
import { PAGEMAP } from './units/pagemap';

/** Milliseconds between redraws of each kind of screen. The attitude needs to be smooth; the rest saves time for it. */
const PERIOD: Record<string, number> = { EADI: 33, EHSI: 50, MFD: 66, ASI: 50, ALT: 50, VSI: 50, AUX: 66, ENG: 100, FUEL: 200, RAD: 150, AP: 150, WXP: 5000, DCP: 5000, FMC: 100, OVH: 200 };

const aircraft = withFailures(realSim);

/** One screen of the cockpit: a canvas at its place on the page, its unit, and its own errors. */
class Screen {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly unit: Unit;
  private readonly keyPrefix: string;
  private readonly period: number;
  private readonly crt: boolean;   // EADI and EHSI: letters written with strokes
  private readonly w: number;
  private readonly h: number;
  private last = 0;
  private err = '';
  private errors = 0;
  private flip = false;
  private readonly radar: RadarImage | null;   // the weather lies under the canvas of these three

  constructor(root: HTMLElement, private readonly id: string, rect: number[]) {
    const [x, y, w, h] = rect; this.w = w; this.h = h;
    const name = id.replace(/\d$/, ''), canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h; this.radar = name === 'EHSI' || name === 'MFD' ? new RadarImage(root, `EMB120_WXR_${id}`, x, y, w, h) : null;
    canvas.style.position = 'absolute'; canvas.style.left = `${x}px`; canvas.style.top = `${y}px`; canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    root.appendChild(canvas);
    this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    this.unit = createUnit(name, Number(/\d$/.exec(id)?.[0] ?? 0), aircraft, new SimNavDb());
    this.crt = name === 'EADI' || name === 'EHSI'; this.period = PERIOD[name] ?? this.unit.period ?? 66;
    this.keyPrefix = `EMB120_${name}_`;
    const toPage = (e: MouseEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * this.w, ((e.clientY - r.top) / r.height) * this.h];
    };
    canvas.addEventListener('mousedown', (e) => { try { const [a, b] = toPage(e); this.unit.click?.(a, b); this.last = 0; } catch (err) { this.fail(err); } });
    canvas.addEventListener('wheel', (e) => { try { const [a, b] = toPage(e); this.unit.wheel?.(a, b, e.deltaY < 0 ? 1 : -1); this.last = 0; } catch (err) { this.fail(err); } });
  }

  /** How late the redraw is, in periods (>= 1 = due). */
  public due(now: number): number { return (now - this.last) / this.period; }

  public draw(now: number): void {
    this.last = now;
    // An error never leaves this method; the message is drawn small on the screen itself, to find it in the sim.
    const c = this.ctx;
    c.save();
    setCrt(this.crt); try { this.unit.draw(c, this.w, this.h); } catch (e) { this.fail(e); } finally { setCrt(false); c.restore(); }
    try { this.radar?.update(aircraft, this.unit.wx ?? null); } catch (e) { this.fail(e); }
    if (this.err) { c.fillStyle = '#ff3030'; c.font = '12px monospace'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(this.err, 4, 4); }
    // The sim does not repaint the cockpit texture for what is drawn on a canvas, only for a change of the page: without this the picture stays as it was
    // at loading while the script runs on (seen live on 21/12/2026). The two values look the same.
    this.flip = !this.flip; c.canvas.style.opacity = this.flip ? '0.999' : '1';
  }

  public key(event: string): void { try { if (event.startsWith(this.keyPrefix)) { this.unit.key?.(event.slice(this.keyPrefix.length)); this.last = 0; } } catch (e) { this.fail(e); } }

  private fail(e: unknown): void {
    this.err = String((e as Error)?.message ?? e).slice(0, 60);
    try { this.ctx.setTransform(1, 0, 0, 1, 0, 0); } catch (_e) { /* nothing */ }
    if (this.errors++ < 3) console.error(`EMB120 ${this.id}`, e);
  }
}

/**
 * Every EFIS-85 tube, analog dial and touch panel of the EMB-120 on ONE page (units/pagemap.ts): the models map each screen to its rectangle of it. Until
 * 0.8.6 each screen was a [VCockpit] of its own, 21 of them, and in the sim only the first one went on refreshing.
 */
class CockpitPage implements FsInstrument {
  public readonly screens: Screen[];

  constructor(public readonly instrument: BaseInstrument) {
    const root = instrument.querySelector('#EMB120Root') as HTMLElement;
    root.style.position = 'relative';
    this.screens = Object.entries(PAGEMAP).map(([id, rect]) => new Screen(root, id, rect));
    // A floor of 10 Hz, should the sim slow Update down: the overhead screen also runs the aircraft's systems.
    window.setInterval(() => this.tick(), 100);
  }

  public Update(): void { this.tick(); }

  /** Redraws what is due, the latest first, within a share of the frame; at least four, so none starves at a low refresh rate. */
  private tick(): void {
    const now = Date.now(), due = this.screens.filter((s) => s.due(now) >= 1).sort((a, b) => b.due(now) - a.due(now));
    for (let i = 0; i < due.length && (i < 4 || Date.now() - now < 12); i++) due[i].draw(now);
  }

  /** H events of the cockpit's hardware keys. */
  public onInteractionEvent(args: string[]): void { if (args[0]?.startsWith('EMB120_')) this.screens.forEach((s) => s.key(args[0])); }
  public onFlightStart(): void { /* nothing to reset */ }
  public onGameStateChanged(): void { /* nothing */ }
  public onSoundEnd(): void { /* no sounds */ }
}

class EMB120Efis85 extends FsBaseInstrument<CockpitPage> {
  public get templateID(): string { return 'EMB120_EFIS85'; }
  public get isInteractive(): boolean { return true; }
  public constructInstrument(): CockpitPage { return new CockpitPage(this); }
}

registerInstrument('emb120-efis85', EMB120Efis85);
