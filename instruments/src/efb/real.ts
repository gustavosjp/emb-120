import {
  AirportFacilityDataFlags, ChartsClient, ChartUtils, ChartView, EventBus, FacilityLoader, FacilityRepository, FacilitySearchType, FacilityType, FlightPlanRouteManager,
  GeoReferencedChartArea, ICAO, IcaoValue, LambertConformalConicProjection, MetarWindSpeedUnits, RunwaySurfaceCategory, RunwayUtils,
} from '@microsoft/msfs-sdk';
import { RouteBusEvents } from '../route-bus';
import { gc } from './calc';
import { fetchOfp } from './ofp';
import { simMap } from './map';
import { AirportInfo, Chart, ChartGroup, ChartPage, ChartProvider, Metar, PlannedRoute, Services } from './services';

declare function GetStoredData(key: string): string;
declare function SetStoredData(key: string, value: string): void;

const apt = (id: string): IcaoValue => ICAO.value('A', '', '', id);

// kinds of chart in each group; the rest goes with the airport's
const GROUP: Record<ChartProvider, Record<string, ChartGroup | undefined>> = {
  LIDO: { SID: 'dep', SIDPT: 'dep', 'SID Initial Climb': 'dep', ObstDep: 'dep', STAR: 'arr', IAC: 'app', VAC: 'app' }, FAA: { DP: 'dep', ODP: 'dep', STAR: 'arr', IAP: 'app' },
};
const ORDER: Record<string, number | undefined> = { AGC: 0, APD: 0, APC: 1, HOT: 1, AFC: 2, AOI: 3, LVC: 4, MIN: 5, LAH: 6, DAU: 7, MRC: 8 };
const NAMES: Record<string, string | undefined> = { AGC: 'Ground chart', APC: 'Parking chart', AFC: 'Facility chart', AOI: 'Operational info', LVC: 'Low visibility chart', MRC: 'Radar minimum chart' };

const lcc = new LambertConformalConicProjection(), p0 = new Float64Array(2), p1 = new Float64Array(2);
const inside = (v: number, a: number, b: number): boolean => v >= Math.min(a, b) && v <= Math.max(a, b);
/** Where a position falls on a page with georeferenced areas. The world rectangle of an area only rules out what is far: when the area is turned, its corners do not bound it. */
function place(areas: readonly GeoReferencedChartArea[], lat: number, lon: number, hdg: number): { x: number; y: number; deg: number } | null {
  for (const a of areas) {
    const w = a.worldRectangle, c = a.chartRectangle, mx = Math.abs(w.upperLeft[0] - w.lowerRight[0]) + 0.5, my = Math.abs(w.upperLeft[1] - w.lowerRight[1]) + 0.5;
    if (!inside(lon, Math.min(w.upperLeft[0], w.lowerRight[0]) - mx, Math.max(w.upperLeft[0], w.lowerRight[0]) + mx) || !inside(lat, Math.min(w.upperLeft[1], w.lowerRight[1]) - my, Math.max(w.upperLeft[1], w.lowerRight[1]) + my)) continue;
    try { ChartUtils.setGeoProjectionFromChartArea(lcc, a); lcc.project({ lat, lon }, p0); } catch { continue; }
    if (!inside(p0[0], c.upperLeft[0], c.lowerRight[0]) || !inside(p0[1], c.upperLeft[1], c.lowerRight[1])) continue;
    const r = (hdg * Math.PI) / 180, d = 0.01;
    lcc.project({ lat: lat + d * Math.cos(r), lon: lon + (d * Math.sin(r)) / Math.cos((lat * Math.PI) / 180) }, p1);
    return { x: p0[0], y: p0[1], deg: (Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1])) * 180) / Math.PI };
  }
  return null;
}

/** The simulator's services. */
export function realServices(): Services {
  const bus = new EventBus(), sub = bus.getSubscriber<RouteBusEvents>(), pub = bus.getPublisher<RouteBusEvents>();
  const loader = new FacilityLoader(FacilityRepository.getRepository(bus));
  type Session = { searchNearest(lat: number, lon: number, r: number, n: number): Promise<{ added: readonly IcaoValue[]; removed: readonly IcaoValue[] }> };
  let session: Promise<Session> | null = null, view: ChartView | null = null, put: (s: string) => void = () => { /* none yet */ };
  const near = new Map<string, IcaoValue>();
  const facility = async (id: string, flags: AirportFacilityDataFlags): ReturnType<FacilityLoader['tryGetFacility']> => { await loader.awaitInitialization(); return loader.tryGetFacility(FacilityType.Airport, apt(id), flags); };
  return {
    load: (k) => GetStoredData(k) || null, save: (k, v) => SetStoredData(k, v), ofp: fetchOfp,
    airport: async (id): Promise<AirportInfo | null> => {
      const f = await facility(id, AirportFacilityDataFlags.Runways) as Awaited<ReturnType<typeof loader.getFacility<FacilityType.Airport>>> | null;
      if (!f) return null;
      const rw = RunwayUtils.getOneWayRunwaysFromAirport(f), ft = 3.28084;
      return {
        id, name: typeof Utils === 'undefined' ? f.name : Utils.Translate(f.name), lat: f.lat, lon: f.lon, elev: (rw.length ? Math.max(...rw.map((r) => r.elevation)) : f.altitude) * ft,
        runways: rw.map((r) => ({ id: r.designation, m: r.length, thr: r.startThresholdLength, crs: r.course, elev: r.elevation * ft, paved: RunwayUtils.getSurfaceCategory(r.surface) === RunwaySurfaceCategory.Hard })),
      };
    },
    nearest: async (lat, lon) => {
      await loader.awaitInitialization();
      session ??= loader.startNearestSearchSessionWithIcaoStructs(FacilitySearchType.Airport) as unknown as Promise<Session>;
      const r = await (await session).searchNearest(lat, lon, 37040, 20);
      r.removed.forEach((i) => near.delete(i.ident)); r.added.forEach((i) => near.set(i.ident, i));
      let best: string | null = null, d = Infinity;
      for (const [id, icao] of near) { const f = await loader.tryGetFacility(FacilityType.Airport, icao, AirportFacilityDataFlags.Minimal); if (f) { const n = gc({ lat, lon }, f).nm; if (n < d) { d = n; best = id; } } }
      return best;
    },
    metar: async (id): Promise<Metar | null> => {
      await loader.awaitInitialization();
      const m = await loader.getMetar(id); if (!m) return null;
      const k = m.windSpeedUnits === MetarWindSpeedUnits.MeterPerSecond ? 1.94384 : m.windSpeedUnits === MetarWindSpeedUnits.KilometerPerHour ? 0.539957 : 1, kt = Math.round((m.windSpeed ?? 0) * k);
      return { raw: m.metarString, dir: m.vrb || m.windDir === undefined ? null : m.windDir, kt, gust: m.gust === undefined ? 0 : Math.max(0, Math.round(m.gust * k) - kt), temp: m.temp ?? null, qnh: m.altimeterQ ?? (m.altimeterA === undefined ? null : Math.round(m.altimeterA * 33.8639)) };
    },
    charts: async (id, from): Promise<Chart[]> => {
      const out: { c: Chart; o: number }[] = [];
      for (const cat of (await ChartsClient.getIndexForAirport(apt(id), from)).charts) {
        const group = GROUP[from][cat.name] ?? 'apt';
        for (const c of cat.charts) { const code = c.name.split(' ')[0]; out.push({ c: { guid: c.guid, group, name: from === 'LIDO' && NAMES[code] ? c.name.replace(code, NAMES[code] as string) : c.name }, o: group === 'apt' ? ORDER[cat.name] ?? 9 : 0 }); }
      }
      return out.sort((a, b) => a.o - b.o || a.c.name.localeCompare(b.c.name)).map((x) => x.c);
    },
    pages: async (guid): Promise<ChartPage[]> => (await ChartsClient.getChartPages(guid)).pages.map((p) => {
      const url = (n: string): string => p.urls.find((u) => u.name === n)?.url ?? '';
      const areas = (p.areas ?? []).filter((a): a is GeoReferencedChartArea => !!a.geoReferenced).sort((a, b) => Number(b.layer === 'Low') - Number(a.layer === 'Low'));   // the main one before the insets
      return { day: url('light_png'), night: url('dark_png'), w: p.width, h: p.height, hasPlace: areas.length > 0, place: (lat, lon, hdg) => place(areas, lat, lon, hdg) };
    }),
    picture: (url, f) => {
      put = f;
      if (!view) { view = new ChartView(); ChartsClient.initializeChartView(view).catch(() => { /* the page says there is no picture */ }); view.image.sub((i) => put(i.errorCode ? '' : i.imageUrl)); }
      view.showChartImage(url);
    },
    planned: async (): Promise<PlannedRoute | null> => {
      const r = await (await FlightPlanRouteManager.getManager()).getEfbRoute(), id = (i: IcaoValue): string => i.ident.trim();
      if (!id(r.departureAirport) && !id(r.destinationAirport)) return null;
      const legs: PlannedRoute['legs'] = [];
      for (const l of r.enroute) {
        if (l.isPpos) continue;
        if (l.hasLatLon) legs.push({ ident: (l.name || id(l.fixIcao)).trim().slice(0, 7) || 'LATLON', lat: l.lat, lon: l.lon, via: '' });
        else if (ICAO.isValueFacility(l.fixIcao)) { const f = await loader.tryGetFacility(ICAO.getFacilityTypeFromValue(l.fixIcao), l.fixIcao); if (f) legs.push({ ident: id(l.fixIcao), lat: f.lat, lon: f.lon, via: l.via }); }
      }
      const c = r.cruiseAltitude;
      return { orig: id(r.departureAirport), dest: id(r.destinationAirport), cruiseFt: c ? (c.isFlightLevel ? c.altitude * 100 : c.altitude) : 0, legs, sid: r.departure, star: r.arrival, appr: '' };
    },
    sendRoute: (r) => pub.pub('emb120_route_load', r, true, false), askRoute: () => pub.pub('emb120_route_get', true, true, false), sendSpeeds: (v) => pub.pub('emb120_vspeeds', v, true, false),
    onRoute: (f) => { sub.on('emb120_route').handle(f); }, onRouteResult: (f) => { sub.on('emb120_route_load_result').handle(f); },
    map: simMap(bus),
  };
}
