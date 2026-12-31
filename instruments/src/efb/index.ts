import { FsBaseInstrument, FsInstrument } from '@microsoft/msfs-sdk';
import { withFailures } from '../failures';
import { realSim } from '../sim';
import { App } from './app';
import { realServices } from './real';
import { shell } from './shell';
import { h, View } from './vdom';

/** The tablet by the captain's window: a page of its own, so the sim repaints it only when it changes and an error in it stays in it. It has its own battery and needs no power from the aircraft. */
class Tablet implements FsInstrument {
  private readonly view: View;
  private readonly app: App;
  private readonly services = realServices();
  private last = 0;
  private errors = 0;

  constructor(public readonly instrument: BaseInstrument) {
    this.app = new App(withFailures(realSim), this.services);
    this.view = new View(instrument.querySelector('#EMB120EfbRoot') as HTMLElement, () => this.show());
    this.show();
  }
  /** Draws the page; an error shows on it, to be found in the sim, and does not stop the next try. */
  private show(): void {
    try { this.view.show(shell(this.app)); } catch (e) { if (this.errors++ < 3) console.error('EMB120 EFB', e); this.view.show(h('div.efb.day', null, h('p.fail', null, String((e as Error)?.message ?? e)))); }
  }
  public Update(): void {
    const now = Date.now();
    this.services.map.update(now);
    if (now - this.last < 250) return;
    this.last = now;
    try { this.app.poll(); } catch (e) { if (this.errors++ < 3) console.error('EMB120 EFB', e); }
    this.show();
  }
  public onInteractionEvent(): void { /* touched on its screen only */ }
  public onFlightStart(): void { /* nothing to reset */ }
  public onGameStateChanged(): void { /* nothing */ }
  public onSoundEnd(): void { /* no sounds */ }
}

class EMB120Efb extends FsBaseInstrument<Tablet> {
  public get templateID(): string { return 'EMB120_EFB'; }
  public get isInteractive(): boolean { return true; }
  public constructInstrument(): Tablet { return new Tablet(this); }
}
registerInstrument('emb120-efb', EMB120Efb);
