/**
 * What the FMC and the EFB tell each other over the event bus (synced between the two pages). The FMC owns the route; the EFB sends one and shows it.
 * Altitudes in feet, speeds in knots, positions in degrees. Empty text = not there.
 */
export interface RoutePoint { ident: string; lat: number; lon: number; via: string }
/** A route to load: legs are the enroute points only; the procedures go by name, the approach as the FMC shows it ("ILS 09R"). */
export interface RouteLoad {
  id: number; orig: string; dest: string; altn: string; cruiseFt: number; flight: string;
  depRwy: string; sid: string; sidTrans: string; star: string; starTrans: string; arrRwy: string; appr: string; apprTrans: string;
  legs: RoutePoint[];
}
/** What the data base did not have; the rest is loaded all the same. */
export interface RouteLoadResult { id: number; ok: boolean; missing: string[] }
export interface RouteLeg extends RoutePoint {
  phase: 'dep' | 'enr' | 'arr' | 'app' | 'miss';
  disc: boolean;   // a gap: nothing joins the points around it
  fix: boolean;    // false = the leg ends at an altitude, an intercept or on vectors, and lat / lon are only where that is expected
  altDesc: '' | 'AT' | 'A' | 'B' | 'AB'; alt1: number; alt2: number; spd: number;
}
/** The route in use; act = index of the leg being flown. */
export interface RouteState extends Omit<RouteLoad, 'id' | 'legs'> { legs: RouteLeg[]; act: number }
export interface VSpeeds { v1: number; vr: number; v2: number; vfs: number; vref: number }

export interface RouteBusEvents {
  emb120_route_load: RouteLoad;
  emb120_route_load_result: RouteLoadResult;
  emb120_route_get: boolean;
  emb120_route: RouteState;
  emb120_vspeeds: VSpeeds;
}
