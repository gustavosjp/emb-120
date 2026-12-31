import { App, PHASES, Phase, Screen } from './app';
import { charts } from './screens/charts';
import { emerg } from './screens/emerg';
import { flight } from './screens/flight';
import { ground } from './screens/ground';
import { lists } from './screens/lists';
import { load } from './screens/load';
import { now } from './screens/now';
import { perf } from './screens/perf';
import { setup } from './screens/set';
import { sys } from './screens/sys';
import { tables } from './screens/tables';
import { btn, p, svg } from './ui';
import { h, VNode } from './vdom';

export const NAV: [Screen, string, string, string, (a: App) => VNode][] = [
  ['now', 'Agora', 'Now', 'M12 3v9l6 3M12 21a9 9 0 1 1 0-18a9 9 0 0 1 0 18', now], ['flight', 'Voo', 'Flight', 'M4 19L20 5M4 19h5M20 5v5M4 5h4M16 19h4', flight], ['charts', 'Cartas', 'Charts', 'M4 5l5-2l6 2l5-2v16l-5 2l-6-2l-5 2ZM9 3v16M15 5v16', charts],
  ['perf', 'Desemp.', 'Perform.', 'M8 3L4 21M16 3l4 18M12 4v3M12 10v4M12 17v4', perf], ['load', 'Pesos', 'Weights', 'M12 4v16M5 20h14M4 8h16M4 8l-2 6h5ZM20 8l-2 6h5Z', load], ['lists', 'Listas', 'Lists', 'M4 6l2 2l3-4M4 14l2 2l3-4M12 6h8M12 14h8M12 20h8', lists],
  ['emerg', 'Emerg.', 'Emerg.', 'M12 3L2 20h20ZM12 9v5M12 16v2', emerg],
  ['tables', 'Tabelas', 'Tables', 'M4 4h16v16H4ZM4 9h16M4 14h16M10 4v16', tables], ['ground', 'Solo', 'Ground', 'M3 17h13V7H3ZM16 11h4l2 3v3h-6M7 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4M18 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4', ground], ['sys', 'Sistemas', 'Systems', 'M3 12h4l2-6l4 12l3-9l2 3h3', sys], ['set', 'Ajustes', 'Setup', 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6', setup],
];
export const PH: Record<Phase, [string, string]> = { prep: ['Preparar', 'Prepare'], board: ['Embarcar', 'Board'], out: ['Sair', 'Leave'], fly: ['Voar', 'Fly'], down: ['Descer', 'Descend'], in: ['Chegar', 'Arrive'] };

function keyboard(a: App): VNode | null {
  const k = a.keys; if (!k) return null;
  const add = (c: string) => (): void => { if (k.value.length < 24) k.value += c; }, rows = k.num ? ['123', '456', '789', '-0.'] : ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL_', 'ZXCVBNM-.'];
  return h('div.veil', null, h('div.keys', { class: k.num ? 'num' : undefined }, h('div.head', null, h('h2', null, k.title)), h('div.entry.mono', null, k.value || ' '), rows.map((r) => h('div.krow', null, r.split('').map((c) => btn(c, add(c))))),
    h('div.krow', null, btn(a.t('Cancelar', 'Cancel'), () => { a.keys = null; }), btn(a.t('Apagar', 'Delete'), () => { k.value = k.value.slice(0, -1); }), btn('OK', () => { a.keys = null; k.done(k.value); }, { main: true }))));
}

/** What an import brought, with what does not fit. */
function report(a: App): VNode | null {
  const q = a.report; if (!q) return null;
  return h('div.veil', null, h('div.ask.report', null, h('p.big', null, q.title), h('div.lines', null, q.lines.map((l) => h('div.rep', null, h('div.row', null, h('span.dim', null, l.name), h('span.mono', { class: l.warn ? 'warnt' : undefined }, l.was && l.was !== l.now ? a.t('{0} (era {1})', '{0} (was {1})', l.now, l.was) : l.now)), l.warn ? h('p.small.warnt', null, l.warn) : null))),
    h('p.small', null, q.foot), h('div.seg.wide', null, btn(a.t('Fechar', 'Close'), () => { a.report = null; }), a.screen !== 'load' ? btn(a.t('Abrir Pesos', 'Open Weights'), () => { a.report = null; a.go('load'); }, { main: true }) : null)));
}

/** The whole tablet. */
export function shell(a: App): VNode {
  const { t } = a, at = PHASES.indexOf(a.phase), q = NAV.find((n) => n[0] === a.screen) ?? NAV[0], wide = a.screen === 'charts' && a.ch.full;
  return h('div.efb.' + a.set.theme, null, h('nav', null, NAV.map(([k, pt, en, d]) => h('div.nav', { class: k === a.screen ? 'cur' : undefined, tap: () => a.go(k) }, svg('0 0 24 24', { width: 26, height: 26 }, p(d, 'icon')), h('span', null, t(pt, en))))),
    h('header', null, h('div.phases', null, PHASES.map((k, i) => h('div.phase', { class: i === at ? 'cur' : undefined, tap: () => a.pick(k) }, h('i', { class: i < at ? 'past' : i === at ? 'here' : undefined }), h('span', null, t(...PH[k]))))),
      h('div.side', null, h('span.dim', null, a.live.reg), h('span.mono.clock', null, `${a.hm(a.live.utc)} UTC`), btn(a.set.theme === 'day' ? t('Noite', 'Night') : t('Dia', 'Day'), () => { a.change('theme', a.set.theme === 'day' ? 'night' : 'day'); a.showPage(a.ch.page); }))),
    h('main', { key: a.screen + (wide ? '1' : '') }, q[4](a)),
    a.note ? h('div.note', { class: a.note.warn ? 'warn' : undefined, tap: () => { a.note = null; } }, a.note.text) : null,
    a.ask ? h('div.veil', null, h('div.ask', null, h('p.big', null, a.ask.text), h('div.seg.wide', null, btn(t('Cancelar', 'Cancel'), () => { a.ask = null; }), btn(a.ask.yes, () => { const g = a.ask?.go; a.ask = null; g?.(); }, { main: true })))) : null,
    a.report ? report(a) : null, keyboard(a), a.set.dim ? h('div.dimmer', { style: `opacity:${(a.set.dim * 0.13).toFixed(2)}` }) : null);
}
