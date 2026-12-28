import { Sim, LV } from './sim';
import { WxWindow, echoColors } from './radar';

/** The sim's map service, called as BingComponent of @microsoft/msfs-sdk 2.3.3 does: one numbered map, its picture handed over as the source of an <img>. */
interface Maps { on(n: string, f: (...a: never[]) => void): void; trigger(n: string, ...a: unknown[]): void }
interface Host { RegisterViewListener?: (n: string, ready: () => void) => Maps; Coherent?: { call(n: string, ...a: unknown[]): unknown }; EWeatherRadar?: { OFF: unknown; HORIZONTAL: unknown } }
declare const LatLong: (new (lat: number, lon: number) => unknown) | undefined;   // a class of the page, not a property of window
const host = (typeof globalThis !== 'undefined' ? globalThis : window) as unknown as Host;
const hex = (h: string): number => { const b = (i: number): number => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16); return b(0) + b(1) * 256 + b(2) * 65536 + (h.length > 7 ? b(3) * 16777216 : 0); };
/** Ground mapping: water black, then cyan, yellow, magenta; by the height of the terrain, as the sim gives no strength of the echo [EST]. */
const GROUND = ['#000000', '#0c8c98', '#14b4c0', '#c8b41c', '#e0c824', '#d838d0'].map(hex);

/** The radar picture of one screen, under its canvas. Asks the sim for a map only when the radar is first shown. */
export class RadarImage {
  private readonly box = document.createElement('div'); private readonly img = document.createElement('img');
  private uid: number | null = null; private asked = false; private sent = ''; private at = 0; private pos: unknown = null;
  private src = ''; private now: [Sim, WxWindow] | null = null; private ask: (() => void) | null = null; private boundAt = 0; private held = 0;
  constructor(root: HTMLElement, private readonly id: string, x: number, y: number, w: number, h: number) {
    this.box.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden;background:#000;display:none`;
    this.img.style.cssText = 'position:absolute'; this.box.appendChild(this.img); root.appendChild(this.box);
  }
  private call(n: string, ...a: unknown[]): void { host.Coherent?.call(n, this.uid, ...a); }
  private bind(): void {
    if (this.asked || !host.RegisterViewListener || !host.Coherent) return; this.asked = true;
    const m = host.RegisterViewListener('JS_LISTENER_MAPS', () => {
      // The sim gives the map a new number whenever it makes it again (new size, end of a pause): always take the last one, and give it size and place at once, or its picture never comes.
      m.on('MapBinded', ((b: { friendlyName: string } | null, uid: number) => {
        if (!b || b.friendlyName !== this.id) return;
        this.uid = uid; this.sent = ''; this.at = 0; this.src = ''; this.boundAt = Date.now(); this.call('SHOW_MAP', true);
        if (this.now) this.push(this.now[0], this.now[1]);
      }) as never);
      m.on('MapUpdated', ((uid: number, src: string) => { if (uid === this.uid && src && this.src !== src) { this.src = src; this.img.src = src; } }) as never);
      this.ask = () => { this.boundAt = Date.now(); m.trigger('JS_BIND_BINGMAP', this.id, 0); };
      this.ask();
    });
  }
  /** After every draw of the screen: where the picture goes (null = no radar on it). */
  update(s: Sim, w: WxWindow | null): void {
    const show = w ? 'block' : 'none'; if (this.box.style.display !== show) this.box.style.display = show;
    this.now = w ? [s, w] : null; if (!w) return; this.bind();
    if (this.ask && !this.src && Date.now() - this.boundAt > 5000) this.ask();   // no picture after 5 s: ask again
    const ground = w.mode === 'MAP', st = this.img.style, hold = s.get(`L:${LV.wxHold}`, 'number') > 0;
    st.left = `${w.cx - w.r}px`; st.top = `${w.cy - w.r}px`; st.width = st.height = `${2 * w.r}px`; st.opacity = String(w.dim);
    const hdg = s.get('PLANE HEADING DEGREES TRUE', 'degrees');
    if (hold) { if (!ground) st.transform = `rotate(${(hdg - this.held).toFixed(1)}deg)`; }   // HLD: the held picture stays still on the screen, also in a turn
    else { this.held = hdg; st.transform = ground ? `rotate(${(-hdg).toFixed(1)}deg)` : ''; }   // the weather comes heading up, the ground map north up
    if (this.uid !== null) this.push(s, w);
  }
  /** Sends what changed to the sim's map. The red of WX does not blink as on the aircraft: the sim repaints its map a slice at a time, and a change of colours twice a second left red wedges on the screen (seen 28/12/2026). */
  private push(s: Sim, w: WxWindow): void {
    const ground = w.mode === 'MAP', hold = s.get(`L:${LV.wxHold}`, 'number') > 0;
    const gain = s.get(`L:${LV.wxGain}`, 'number'), blink = false, key = `${w.mode}|${gain}|${blink}|${w.r}`, R = host.EWeatherRadar;
    if (key !== this.sent) {
      if (this.sent.split('|')[3] !== String(w.r)) this.call('SET_MAP_RESOLUTION', 2 * w.r, 2 * w.r);
      if (this.sent.split('|')[0] !== w.mode) {
        this.call('SET_MAP_HEIGHT_COLORS', ground ? GROUND : [0, 0]); this.call('SET_MAP_ALTITUDE_RANGE', ground ? -1200 : -30000, ground ? 6000 : 60000); this.call('SET_MAP_CLEAR_COLOR', 0);
        this.call('SHOW_MAP_WEATHER', ground ? R?.OFF ?? 'Off' : R?.HORIZONTAL ?? 'Horizontal', (120 * Math.PI) / 180);
      }
      if (!ground) { const q = echoColors(w.mode, gain, blink); this.call('SET_MAP_WEATHER_RADAR_COLORS', q.map(([c]) => hex(c)), q.map(([, v]) => v)); }
      this.sent = key;
    }
    if (s.now() - this.at < 200) return; this.at = s.now();
    const lat = s.get('PLANE LATITUDE', 'degrees'), long = s.get('PLANE LONGITUDE', 'degrees');
    if (!hold || !this.pos) this.pos = typeof LatLong === 'function' ? new LatLong(lat, long) : { __Type: 'LatLong', lat, long };   // HLD keeps the picture where it was
    if (this.pos) this.call('SET_MAP_PARAMS', this.pos, w.nm * 1852);
  }
}
