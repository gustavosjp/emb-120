import { EventBus, FacilityLoader, FacilityRepository, FacilitySearchType, FlightPlanRouteManager, ICAO, IcaoValue } from '@microsoft/msfs-sdk';
import { NavDb, Route, Wpt } from './units/fmc';

/** The sim's navigation database and the route planned on the EFB / world map, for the FMC (the browser preview uses a fake). */
export class SimNavDb implements NavDb {
  private loader?: FacilityLoader;

  /** Made on first use, so the other screens never open the facility listener. */
  private get facilities(): FacilityLoader {
    return this.loader ?? (this.loader = new FacilityLoader(FacilityRepository.getRepository(new EventBus())));
  }

  public async find(ident: string, lat: number, lon: number): Promise<Wpt | null> {
    const all = await this.facilities.findNearestFacilitiesByIdent(FacilitySearchType.AllExceptVisual, ident, lat, lon, 8);
    const f = all.find((x) => x && x.icaoStruct.ident.trim() === ident);
    return f ? { ident, lat: f.lat, lon: f.lon, via: '' } : null;
  }

  private async byIcao(icao: IcaoValue): Promise<Wpt | null> {
    if (!icao || !ICAO.isValueFacility(icao)) return null;
    const f = await this.facilities.tryGetFacility(ICAO.getFacilityTypeFromValue(icao), icao);
    return f ? { ident: icao.ident.trim(), lat: f.lat, lon: f.lon, via: '' } : null;
  }

  public async planned(): Promise<Route | null> {
    const r = await (await FlightPlanRouteManager.getManager()).getEfbRoute();
    const orig = await this.byIcao(r.departureAirport), dest = await this.byIcao(r.destinationAirport);
    if (!orig && !dest) return null;
    const legs: Wpt[] = [];
    for (const l of r.enroute) {
      if (l.isPpos) continue;
      const w = l.hasLatLon ? { ident: (l.name || l.fixIcao.ident).trim().slice(0, 7) || 'LATLON', lat: l.lat, lon: l.lon, via: '' } : await this.byIcao(l.fixIcao);
      if (w) legs.push({ ...w, via: l.via });
    }
    const c = r.cruiseAltitude;
    return { orig, dest, legs, cruise: c ? (c.isFlightLevel ? c.altitude * 100 : c.altitude) : 0, dep: r.departure, arr: r.arrival };
  }
}
