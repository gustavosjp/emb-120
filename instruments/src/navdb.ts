import { EventBus, FacilityClient, FacilityLoader, FacilityRepository, FlightPlanRouteManager, ICAO, IcaoValue, RunwayIdentifier } from '@microsoft/msfs-sdk';
import { RouteLoad, RoutePoint } from './route-bus';
import { NavDb } from './units/fmc';

/** The sim's navigation database and the route planned on the world map, for the FMC (the browser preview uses a fake). Made on first use, so the other screens never open the facility listener. */
export class SimNavDb implements NavDb {
  private events?: EventBus; private loader?: FacilityLoader;
  /** Synced with the other pages of the aircraft (the EFB). */
  public get bus(): EventBus { return this.events ?? (this.events = new EventBus()); }
  public get client(): FacilityClient { return this.loader ?? (this.loader = new FacilityLoader(FacilityRepository.getRepository(this.bus))); }

  private async byIcao(icao: IcaoValue): Promise<{ ident: string; lat: number; lon: number } | null> {
    if (!icao || !ICAO.isValueFacility(icao)) return null;
    const f = await this.client.tryGetFacility(ICAO.getFacilityTypeFromValue(icao), icao);
    return f ? { ident: icao.ident.trim(), lat: f.lat, lon: f.lon } : null;
  }

  public async planned(): Promise<Omit<RouteLoad, 'id'> | null> {
    const r = await (await FlightPlanRouteManager.getManager()).getEfbRoute(), id = (i: IcaoValue): string => i?.ident?.trim() ?? '';
    if (!id(r.departureAirport) && !id(r.destinationAirport)) return null;
    const legs: RoutePoint[] = [];
    for (const l of r.enroute) {
      if (l.isPpos) continue;
      const w = l.hasLatLon ? { ident: (l.name || l.fixIcao.ident).trim().slice(0, 7) || 'LATLON', lat: l.lat, lon: l.lon } : await this.byIcao(l.fixIcao);
      if (w) legs.push({ ...w, via: l.via });
    }
    const c = r.cruiseAltitude, rwy = (x: RunwayIdentifier): string => { const n = parseInt(x?.number, 10); return n ? `${String(n).padStart(2, '0')}${({ LEFT: 'L', RIGHT: 'R', CENTER: 'C', WATER: 'W' } as Record<string, string>)[x.designator] ?? (/^[LRCWAB]$/.test(x.designator) ? x.designator : '')}` : ''; };
    const a = r.approach;
    return { orig: id(r.departureAirport), dest: id(r.destinationAirport), altn: '', flight: '', cruiseFt: c ? (c.isFlightLevel ? c.altitude * 100 : c.altitude) : 0, depRwy: rwy(r.departureRunway), sid: r.departure.trim(), sidTrans: r.departureTransition.trim(), star: r.arrival.trim(), starTrans: r.arrivalTransition.trim(),
      arrRwy: rwy(r.destinationRunway), appr: a?.type ? [a.type, a.suffix, rwy(a.runway)].filter(Boolean).join(' ') : '', apprTrans: r.approachTransition.trim(), legs };
  }
}
