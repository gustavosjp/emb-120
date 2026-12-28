import {
  AhrsPublisher, BingComponent, EventBus, FSComponent, GNSSPublisher, MapProjection, MapSyncedCanvasLayer, MapLayerProps, MapSystemBuilder, MapSystemKeys, Subject, UnitType, Vec2Math,
} from '@microsoft/msfs-sdk';
import { MapBox } from './services';

type Pts = { ident: string; lat: number; lon: number }[];
const PLANE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 40 40"><path d="M0 -17 L2.6 -7 L15 1 L15 4.5 L2.6 1 L1.8 11 L6.5 14.5 L6.5 17 L0 15.2 L-6.5 17 L-6.5 14.5 L-1.8 11 L-2.6 1 L-15 4.5 L-15 1 L-2.6 -7 Z" fill="#f08bd0" stroke="#101418" stroke-width="1.6"/></svg>';

/** The route: a line through its points with their names. */
class RouteLayer extends MapSyncedCanvasLayer<MapLayerProps<any> & { pts: Subject<Pts> }> {
  private dirty = true;
  private readonly at = new Float64Array(2);
  public onAttached(): void { super.onAttached(); this.props.pts.sub(() => { this.dirty = true; }); }
  public onMapProjectionChanged(p: MapProjection, f: number): void { super.onMapProjectionChanged(p, f); this.dirty = true; }
  public onUpdated(t: number, e: number): void {
    super.onUpdated(t, e);
    if (!this.dirty) return;
    this.dirty = false;
    const d = this.display, c = d.context, pts = this.props.pts.get(), pr = this.props.mapProjection; d.clear();
    if (pts.length < 2) return;
    c.beginPath(); for (const p of pts) { pr.project(p, this.at); c.lineTo(this.at[0], this.at[1]); }
    c.lineWidth = 4; c.strokeStyle = '#f08bd0'; c.stroke(); c.font = 'bold 16px Arial'; c.lineWidth = 3; c.strokeStyle = '#0b1015'; c.fillStyle = '#ffffff';
    for (const p of pts) { pr.project(p, this.at); c.strokeText(p.ident, this.at[0] + 8, this.at[1] - 8); c.fillText(p.ident, this.at[0] + 8, this.at[1] - 8); }
  }
}

function build(bus: EventBus, pts: Subject<Pts>, size: Subject<Float64Array>) {
  const sys = MapSystemBuilder.create(bus).withBing('emb120-efb-map')
    .withLayer('emb120route', (c: any) => FSComponent.buildComponent(RouteLayer as any, { model: c.model, mapProjection: c.projection, pts } as any) as any)
    .withOwnAirplaneIcon(44, `data:image/svg+xml;base64,${btoa(PLANE)}`, Vec2Math.create(0.5, 0.5))
    .withOwnAirplanePropBindings(['position', { key: 'hdgTrue', topic: 'actual_hdg_deg_true' }], 10)   // true heading, not the gyro's
    .withFollowAirplane().withProjectedSize(size).build('emb120-efb-map');
  const t = sys.context.model.getModule(MapSystemKeys.TerrainColors);
  t.reference.set(EBingReference.SEA);
  t.colors.set(BingComponent.createEarthColorsArray('#2f6f9a', [{ elev: 0, color: '#4f7f4b' }, { elev: 1500, color: '#7d9a55' }, { elev: 4000, color: '#a99a62' }, { elev: 8000, color: '#8a6a48' }, { elev: 14000, color: '#e8e8e8' }], 0, 14000, 60));
  t.colorsElevationRange.set(0, 14000);
  return sys;
}

/** The sim's terrain map around the aircraft, north up. Made when first shown, so if it cannot be, the rest of the tablet goes on. */
export function simMap(bus: EventBus): MapBox {
  const size = Subject.create(Vec2Math.create(760, 600)), pts = Subject.create<Pts>([]);
  let nm = 20, made: { sys: ReturnType<typeof build>; gnss: GNSSPublisher; ahrs: AhrsPublisher } | null = null, awake = false;
  const zoom = (): void => { made?.sys.context.projection.set({ range: UnitType.NMILE.convertTo(nm, UnitType.GA_RADIAN) }); };
  return {
    attach: (el) => {
      try {
        const sys = build(bus, pts, size); FSComponent.render(sys.map, el);
        made = { sys, gnss: new GNSSPublisher(bus), ahrs: new AhrsPublisher(bus) }; made.gnss.startPublish(); made.ahrs.startPublish(); awake = true; zoom();
      } catch (e) { made = null; el.textContent = String(e); }
    },
    size: (w, h) => { const s = size.get(); if (s[0] !== w || s[1] !== h) size.set(Vec2Math.create(w, h)); },
    range: (v) => { if (v !== nm) { nm = v; zoom(); } },
    route: (p) => pts.set(p),
    awake: (on) => { if (made && on !== awake) { awake = on; if (on) made.sys.ref.instance.wake(); else made.sys.ref.instance.sleep(); } },
    update: (now) => { if (made && awake) { made.gnss.onUpdate(); made.ahrs.onUpdate(); made.sys.ref.instance.update(now); } },
  };
}
