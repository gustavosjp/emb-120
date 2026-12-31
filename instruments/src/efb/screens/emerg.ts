import { App } from '../app';
import { BOTTLES, CHAPTERS, Kind, MEASURES, NOTES, SIDES, TROUBLES, Trouble } from '../trouble';
import { btn, seg, small, tag, title } from '../ui';
import { h, VNode } from '../vdom';

const PER = 9;
export const KINDS: Record<Kind, [string, string, 'ok' | 'warn' | 'none']> = { real: ['Pane real', 'Real failure', 'ok'], show: ['Só avisos e ponteiros', 'Warnings and gauges only', 'warn'], list: ['Só a lista', 'List only', 'none'] };
/** Lines to a page: a condition never stays alone at the foot, away from its first step. */
export function pagesOf(steps: string[]): number[][] {
  const out: number[][] = [[]];
  steps.forEach((q, i) => { const p = out[out.length - 1]; if (p.length >= PER || (p.length === PER - 1 && q[0] === '#')) out.push([i]); else p.push(i); });
  return out;
}

export function emerg(a: App): VNode {
  const { t } = a, E = a.em, x = TROUBLES.find((q) => q.id === E.id) as Trouble, list = TROUBLES.filter((q) => q.ch === E.ch), n = a.failures().length, sides = x.sides ? SIDES[x.sides] : null, pages = pagesOf(x.steps), page = Math.min(E.page, pages.length - 1);
  const live = a.failed(x, E.side), due = a.due(x, E.side), pick = (q: Trouble): void => { E.id = q.id; E.page = 0; E.side = a.sideOf(q); };
  const line = (i: number): VNode => {
    const q = x.steps[i]; if (q[0] === '#') return h('div.item.slim.head', null, q.slice(1)); if (q[0] === '-') return h('div.item.slim.dim', null, q.slice(1));
    const memory = q[0] === '!', s = memory ? q.slice(1) : q, [item, want] = s.split('|'), auto = !!MEASURES[s], bottle = BOTTLES[s], on = a.stepDone(x, i), k = a.stepKey(x, i);
    return h('div.item.slim', { class: [on ? 'on' : '', memory ? 'memory' : ''].filter(Boolean).join(' ') || undefined, tap: () => { if (bottle) a.discharge(bottle); else a.ticks[k] = !a.ticks[k]; } }, h('div.check', { class: on ? 'on' : undefined }, on ? h('i', null) : null),
      h('span.grow', null, item), bottle && !on ? h('span.auto', null, t('toque para disparar', 'tap to discharge')) : auto ? h('span.auto', null, t('mede', 'auto')) : null, h('span.mono', null, want));
  };
  const waits: [string, string][] = [['0', t('Agora', 'Right now')], ['1', '1 min'], ['5', '5 min']];
  return h('div.page', null, h('div.cols.whole', null,
    h('div.stack.emch', null, CHAPTERS.map(([k, pt, en]) => btn([t(pt, en), a.failures().some((q) => q.ch === k) ? h('i.mark', null) : null], () => { E.ch = k; pick(TROUBLES.find((q) => q.ch === k) as Trouble); }, { on: k === E.ch, cls: 'line fill' })),
      small(t('Ao fazer a lista', 'After the list')), seg([['0', t('Resolve', 'Mended')], ['1', t('Persiste', 'Stays')]], a.stay ? '1' : '0', (v) => a.setStay(v === '1'), 'two'), btn(n ? t('Encerrar todas ({0})', 'End them all ({0})', n) : t('Nenhuma pane', 'No failure'), () => a.endAll(), { off: !n && !a.armed.length, cls: 'full' })),
    h('div.stack.emls', { key: E.ch }, list.map((q) => btn([t(...q.name), a.failed(q, 7) ? h('i.mark', null) : null], () => pick(q), { on: q === x, cls: 'line' }))),
    h('div.card.grow.col.emc', null, title(t(...x.name), live ? tag(t('Ativa', 'Active'), 'bad') : due >= 0 ? tag(t('Em {0} s', 'In {0} s', due), 'warn') : null, tag(t(KINDS[x.kind][0], KINDS[x.kind][1]), KINDS[x.kind][2])),
      h('p.small.emnote', null, t(NOTES[x.note][0], NOTES[x.note][1]), a.tripped(x) ? h('b', null, ` ${a.tripped(x)}`) : null),
      x.fail ? h('div.bar.emgo', { class: sides && sides.length > 2 ? 'many' : undefined }, sides ? seg(sides.map(([bit, pt, en]): [string, string] => [String(bit), t(pt, en)]), String(E.side), (v) => { E.side = Number(v); a.clearSteps(x); }) : null, live || due >= 0 ? null : seg(waits, String(E.wait), (v) => { E.wait = Number(v); }), h('span.grow', null),
        live || due >= 0 ? btn(t('Encerrar a pane', 'End the failure'), () => a.endFailure(x, E.side), { cls: 'stop' }) : btn(t('Simular', 'Simulate'), () => a.startFailure(x, E.side, E.wait * 60), { main: true })) : null,
      h('div.emsteps', { key: `${x.id}${page}` }, pages[page].map(line)), h('span.grow', null),
      h('div.bar', null, h('span.dim.grow', null, x.steps.some((q) => q[0] === '!') ? t('Faixa vermelha: de memória, antes de ler a lista.', 'Red edge: from memory, before reading the list.') : ''), btn(t('Limpar', 'Clear'), () => a.clearSteps(x)),
        pages.length > 1 ? btn(t('Página {0} de {1}', 'Page {0} of {1}', page + 1, pages.length), () => { E.page = (page + 1) % pages.length; }, { main: page < pages.length - 1 }) : null))));
}
