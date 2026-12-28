/** The pilot's latest flight plan from SimBrief, the parts the tablet uses. Weights in pounds. */
export interface OfpFix { ident: string; type: string; via: string; lat: number; lon: number; sidStar: boolean; alt: number; nm: number; sec: number; fuel: number; windDir: number; windKt: number }
export interface OfpPage { text: string; images: string[] }
export interface Ofp {
  orig: string; origName: string; origRwy: string; dest: string; destName: string; destRwy: string; altn: string;
  route: string; cruise: number; nm: number; ete: number; flight: string; made: number;
  block: number; trip: number; taxi: number; reserve: number; altnFuel: number;
  zfw: number; tow: number; ldw: number; pax: number; paxLb: number; bagLb: number;
  sid: string; sidTrans: string; star: string; starTrans: string;
  /** Weather reports SimBrief planned with, by airport. */ metars: Record<string, string>;
  fixes: OfpFix[]; pages: OfpPage[];
}
/** `message` is 'net' or what SimBrief said. */
export class OfpError extends Error {}

const num = (v: unknown): number => { const n = Number(v); return isFinite(n) ? n : 0; };
const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The text of the plan: line breaks kept, tags dropped. It is shown as text, never as HTML. */
export const plainText = (html: string): string => html
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|tr)>/gi, '\n').replace(/<[^>]*>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&')
  .replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');

/** Cut where SimBrief turns the page; only SimBrief's own pictures are kept. */
export const planPages = (html: string): OfpPage[] => html.split(/<h2[^>]*page-break[^>]*>[\s\S]*?<\/h2>/i).map((part) => {
  const images: string[] = [], re = /<img[^>]*\ssrc="(https:\/\/www\.simbrief\.com\/[^"]+)"/gi;
  for (let m = re.exec(part); m; m = re.exec(part)) images.push(m[1]);
  return { text: plainText(part), images };
}).filter((p) => p.text !== '' || p.images.length > 0);

/** The reports in the plan; SimBrief gives the same one in two places, and not always both. */
function weather(j: any): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [end, short] of [['origin', 'orig'], ['destination', 'dest'], ['alternate', 'altn']]) { const id = str(j?.[end]?.icao_code), raw = str(j?.[end]?.metar) || str(j?.weather?.[short + '_metar']); if (id && raw) out[id] = raw; }
  return out;
}

/** SimBrief's answer as an Ofp. */
export function readOfp(j: any): Ofp {
  const lb = str(j?.params?.units).toLowerCase().startsWith('kg') ? 2.204623 : 1, w = (v: unknown): number => num(v) * lb;
  const fx = j?.navlog?.fix, list: any[] = fx ? (Array.isArray(fx) ? fx : [fx]) : [], pax = num(j?.weights?.pax_count);
  return {
    orig: str(j?.origin?.icao_code), origName: str(j?.origin?.name), origRwy: str(j?.origin?.plan_rwy),
    dest: str(j?.destination?.icao_code), destName: str(j?.destination?.name), destRwy: str(j?.destination?.plan_rwy), altn: str(j?.alternate?.icao_code),
    route: str(j?.general?.route), cruise: num(j?.general?.initial_altitude), nm: num(j?.general?.route_distance) || num(j?.general?.air_distance), ete: num(j?.times?.est_time_enroute),
    flight: str(j?.atc?.callsign) || str(j?.general?.icao_airline) + str(j?.general?.flight_number), made: num(j?.params?.time_generated),
    block: w(j?.fuel?.plan_ramp), trip: w(j?.fuel?.enroute_burn) || w(j?.fuel?.est_burn), taxi: w(j?.fuel?.taxi), reserve: w(j?.fuel?.reserve), altnFuel: w(j?.fuel?.alternate_burn),
    zfw: w(j?.weights?.est_zfw), tow: w(j?.weights?.est_tow), ldw: w(j?.weights?.est_ldw), pax, paxLb: w(j?.weights?.pax_weight), bagLb: Math.max(0, w(j?.weights?.payload) - pax * w(j?.weights?.pax_weight)),
    sid: str(j?.general?.sid_ident), sidTrans: str(j?.general?.sid_trans), star: str(j?.general?.star_ident), starTrans: str(j?.general?.star_trans),
    fixes: list.map((f): OfpFix => ({
      ident: str(f?.ident), type: str(f?.type), via: str(f?.via_airway), lat: num(f?.pos_lat), lon: num(f?.pos_long), sidStar: str(f?.is_sid_star) === '1', alt: num(f?.altitude_feet),
      nm: num(f?.distance), sec: num(f?.time_total), fuel: w(f?.fuel_plan_onboard), windDir: num(f?.wind_dir), windKt: num(f?.wind_spd),
    })),
    metars: weather(j), pages: planPages(str(j?.text?.plan_html)),
  };
}

/** `user`: the SimBrief name, or the number of the account. */
export async function fetchOfp(user: string): Promise<Ofp> {
  const id = user.trim(); let j: any;
  try { j = await (await fetch(`https://www.simbrief.com/api/xml.fetcher.php?${/^\d+$/.test(id) ? 'userid' : 'username'}=${encodeURIComponent(id)}&json=1`)).json(); } catch { throw new OfpError('net'); }
  const st = str(j?.fetch?.status);
  if (st && st !== 'Success') throw new OfpError(st);
  return readOfp(j);
}
