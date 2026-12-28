import type { RouteLoad, RouteLoadResult, RouteState, VSpeeds } from '../route-bus';
import type { Ofp } from './ofp';

/** A runway end. Lengths in metres, course true. */
export interface Runway { id: string; m: number; /** Displaced threshold: not there for the landing. */ thr: number; crs: number; elev: number; paved: boolean }
export interface AirportInfo { id: string; name: string; elev: number; lat: number; lon: number; runways: Runway[] }

export interface Metar {
  raw: string; dir: number | null; kt: number; gust: number; temp: number | null; qnh: number | null;
  /** Where it came from, when not from the sim. */ from?: 'SimBrief';
}

export type ChartGroup = 'apt' | 'dep' | 'arr' | 'app';
export interface Chart { guid: string; name: string; group: ChartGroup }
/** A page of a chart: day and night picture ('' = none), size, and where a position falls on it (null = not on it). */
export interface ChartPage { day: string; night: string; w: number; h: number; hasPlace: boolean; place(lat: number, lon: number, hdg: number): { x: number; y: number; deg: number } | null }
export type ChartProvider = 'LIDO' | 'FAA';

/** The sim's own map, drawn by the sim in a box of the page. */
export interface MapBox { attach(el: HTMLElement): void; size(w: number, h: number): void; range(nm: number): void; route(pts: { ident: string; lat: number; lon: number }[]): void; awake(on: boolean): void; update(now: number): void }

export interface PlannedRoute { orig: string; dest: string; cruiseFt: number; legs: { ident: string; lat: number; lon: number; via: string }[]; sid: string; star: string; appr: string }

/** All that is not a variable of the sim; the browser preview has its own. A failure rejects. */
export interface Services {
  load(key: string): string | null;
  save(key: string, value: string): void;
  ofp(user: string): Promise<Ofp>;
  airport(id: string): Promise<AirportInfo | null>;
  nearest(lat: number, lon: number): Promise<string | null>;
  metar(id: string): Promise<Metar | null>;
  charts(id: string, from: ChartProvider): Promise<Chart[]>;
  pages(guid: string): Promise<ChartPage[]>;
  /** Asks the sim for a chart picture; `put` gets the address to show each time it changes. */
  picture(url: string, put: (src: string) => void): void;
  /** The route in the sim's own flight planner. */
  planned(): Promise<PlannedRoute | null>;
  sendRoute(r: RouteLoad): void;
  askRoute(): void;
  onRoute(f: (r: RouteState) => void): void;
  onRouteResult(f: (r: RouteLoadResult) => void): void;
  sendSpeeds(v: VSpeeds): void;
  map: MapBox;
}

/** Rejects after a while: some of the sim's listeners never answer. */
export const within = <T>(p: Promise<T>, ms = 15000): Promise<T> => new Promise<T>((ok, no) => {
  const t = window.setTimeout(() => no(new Error('timeout')), ms);
  p.then((v) => { window.clearTimeout(t); ok(v); }, (e) => { window.clearTimeout(t); no(e); });
});
