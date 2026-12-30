import { App } from '../app';
import { h, VNode } from '../vdom';
import { btn, seg, title } from '../ui';

const PER = 16;
export function lists(a: App): VNode {
  const { t } = a, all = a.lists(), L = a.list, c = all[L.i], pages = Math.ceil(c.lines.length / PER), from = L.page * PER, items = c.lines.map((q, i) => ({ q, i })), real = items.filter((x) => x.q[1] || L.emerg), n = real.filter((x) => a.done(x.i)).length;
  const next = (): void => { if (L.page < pages - 1) L.page++; else { L.page = 0; L.i = (L.i + 1) % all.length; } };
  const cell = ({ q, i }: { q: [string, string?]; i: number }): VNode => {
    if (!q[1] && !L.emerg) return h('div.item.head', null, q[0]);
    const auto = a.seen(i), on = a.done(i), k = a.tickKey(i);
    return h('div.item', { class: on ? 'on' : undefined, tap: () => { a.ticks[k] = !a.ticks[k]; } }, h('div.check', { class: on ? 'on' : undefined }, on ? h('i', null) : null), h('span.grow', null, q[0]), auto !== null ? h('span.auto', null, t('mede', 'auto')) : null, h('span.mono', null, q[1] ?? ''));
  };
  const show = items.slice(from, from + PER);
  return h('div.page', null, h('div.cols.whole', null, h('div.stack', { class: all.length > 16 ? 'w330' : 'w250' }, seg([['n', t('Normais', 'Normal')], ['e', t('Pane', 'Trouble')]], L.emerg ? 'e' : 'n', (v) => { a.list = { emerg: v === 'e', i: 0, page: 0 }; }, 'two'),
    all.length > 16 ? h('div.chapters', null, all.map((x, i) => btn(x.title, () => { L.i = i; L.page = 0; }, { on: i === L.i, cls: 'line' })))
      : all.map((x, i) => btn(x.title, () => { L.i = i; L.page = 0; }, { on: i === L.i, cls: 'line fill' }))),
    h('div.card.grow.col', null, title(c.title, h('span.dim', null, t('{0} de {1}', '{0} of {1}', n, real.length))),
      h('div.cols.items', { key: `${L.emerg}${L.i}${L.page}` }, h('div.half', null, show.slice(0, PER / 2).map(cell)), h('div.half.l', null, show.slice(PER / 2).map(cell))), h('span.grow', null),
      h('div.bar', null, h('span.dim.grow', null, L.emerg ? t('Só os casos que têm procedimento conhecido.', 'Only the cases with a known procedure.') : t('Os itens com "mede" o avião marca sozinho. Tocar marca os outros.', 'Items with "auto" are ticked by the aircraft. Tap the others.')),
        btn(t('Limpar', 'Clear'), () => c.lines.forEach((_, i) => delete a.ticks[a.tickKey(i)])), pages > 1 ? btn(t('Página {0} de {1}', 'Page {0} of {1}', L.page + 1, pages), () => { L.page = (L.page + 1) % pages; }) : null, btn(L.page < pages - 1 ? t('Continuar', 'Go on') : t('Próxima lista', 'Next list'), next, { main: true })))));
}
