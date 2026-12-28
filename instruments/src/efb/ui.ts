import type { App } from './app';
import { h, Kid, VNode } from './vdom';

/** Pieces shared by the screens. Colours and sizes are in html/efb/EMB120Efb.css. */
export const card = (title: Kid, side: Kid, ...kids: Kid[]): VNode => h('section.card', null, title || side ? h('div.head', null, title ? h('h2', null, title) : h('span', null), side) : null, kids);
export const cardC = (cls: string, title: Kid, side: Kid, ...kids: Kid[]): VNode => { const c = card(title, side, ...kids); c.attrs.class += ' ' + cls; return c; };
export const row = (a: Kid, b: Kid, cls = ''): VNode => h('div.row', { class: cls || undefined }, h('span.dim', null, a), h('span.mono', null, b));
export const btn = (text: Kid, tap: (() => void) | undefined, o: { main?: boolean; on?: boolean; off?: boolean; cls?: string } = {}): VNode =>
  h('div.btn', { class: [o.main || o.on ? 'main' : '', o.off ? 'off' : '', o.cls ?? ''].filter(Boolean).join(' ') || undefined, tap: o.off ? undefined : tap }, text);
export const tag = (text: string, k: 'ok' | 'warn' | 'bad' | 'none'): VNode => h('span.tag.' + k, null, text);
export const small = (text: Kid, cls = ''): VNode => h('p.small', { class: cls || undefined }, text);
/** Minus, value, plus; a tap on the value types it. */
export const step = (label: string, value: string, by: (d: 1 | -1) => void, type?: () => void): VNode => h('div.field', null, label ? h('span.dim', null, label) : null,
  h('div.step', null, h('div.pm', { tap: () => by(-1) }, '-'), h('div.val', { tap: type }, value), h('div.pm', { tap: () => by(1) }, '+')));
/** A figure to type, dashed while empty. */
export const type = (a: App, label: string, v: number | undefined, title: string, put: (v: number) => void): VNode => h('div.field', null, h('span', null, label),
  h('div.typed', { class: v ? undefined : 'empty', tap: () => { a.keys = { title, value: v ? String(v) : '', num: true, done: (s) => put(Number(s.replace(',', '.')) || 0) }; } }, v ? String(v) : '---'));
export const seg = <T extends string>(opts: [T, string][], cur: T, pick: (v: T) => void, cls = ''): VNode => h('div.seg', { class: cls || undefined }, opts.map(([k, n]) => btn(n, () => pick(k), { on: k === cur })));
export const title = (text: Kid, ...side: Kid[]): VNode => h('div.title', null, h('h1', null, text), h('div.side', null, side));

export const svg = (box: string, a: Record<string, unknown>, ...kids: Kid[]): VNode => h('svg', { viewBox: box, preserveAspectRatio: 'xMidYMid meet', ...a }, kids);
export const p = (d: string, cls: string, a: Record<string, unknown> = {}): VNode => h('path', { d, class: cls, ...a });
export const tx = (x: number, y: number, s: string | number, cls = '', anchor = 'start', size = 16): VNode => h('text', { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, 'text-anchor': anchor, 'font-size': size, class: 'tx ' + cls }, s);
export const box = (x: number, y: number, w: number, ht: number, cls: string, a: Record<string, unknown> = {}): VNode => h('rect', { x, y, width: Math.max(0, w), height: Math.max(0, ht), class: cls, ...a });
export const PLANE = 'M0 -13L4 -4L15 3V7L4 4L3 11L7 14V16L0 14L-7 16V14L-3 11L-4 4L-15 7V3L-4 -4Z';

/** The report of an airport, where it came from and its time when that is far from the sim's clock. */
export function wxLine(a: App, id: string): VNode {
  const m = a.metar[id]; if (!m) return h('p.mono.wx', null, `${id}: ${a.t('sem METAR', 'no METAR')}`);
  const q = a.wxTime(m), more = [m.from ? a.t('do SimBrief', 'from SimBrief') : '', q.far ? a.t(`das ${q.at}, longe da hora do simulador`, `of ${q.at}, far from the sim's time`) : ''].filter(Boolean).join(', ');
  return h('p.mono.wx', null, m.raw, more ? h('span.warnt', null, ` (${more})`) : null);
}

/** Runway seen from above with the part a takeoff or landing takes. */
export function runwayBar(a: App, need: number | undefined, there: number, name: string): VNode {
  const x = need && there ? Math.min(760, (need / there) * 760) : 0;
  return svg('0 0 760 140', { class: 'rwy' }, box(0, 40, 760, 62, 'f-rwy'), p('M60 71H740', 's-white dash'), [46, 58, 78, 90].map((y) => box(10, y, 34, 6, 'f-white')),
    need ? [box(0, 40, x, 62, 'f-accent half'), p(`M${x.toFixed(0)} 28V108`, 's-mag'), tx(Math.max(40, Math.min(720, x)), 20, `${a.n(Math.round(need / 10) * 10)} m`, 'bold', 'middle', 20)] : null, tx(760, 130, there ? `${name}, ${a.n(there)} m` : name, '', 'end', 18));
}
/** Is there room? */
export const room = (a: App, need: number | undefined, there: number): VNode | null => (need && there ? (need <= there ? tag(a.t(`Sobram ${a.n(Math.floor((there - need) / 10) * 10)} m`, `${a.n(Math.floor((there - need) / 10) * 10)} m to spare`), 'ok') : tag(a.t('Não cabe', 'Too short'), 'bad')) : null);
export const offText = (a: App, off: 'alt' | 'temp' | 'weight'): string => (off === 'alt' ? a.t('Altitude acima da tabela', 'Altitude above the table') : off === 'temp' ? a.t('Temperatura acima da tabela', 'Temperature above the table') : a.t('Peso acima da tabela', 'Weight above the table'));
