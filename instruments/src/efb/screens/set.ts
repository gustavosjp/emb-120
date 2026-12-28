import { App, LANGS } from '../app';
import { h, VNode } from '../vdom';
import { btn, cardC, seg, small, title } from '../ui';

/** Where the tablet is: 0 on its arm by the window, 1 folded against the side wall. Moved by clicking its frame too. */
export const STOWED = 'EMB120_EFB_STOW';
export function setup(a: App): VNode {
  const { t } = a, s = a.set, yes = (v: boolean, put: (v: boolean) => void): VNode => seg([['1', t('Sim', 'Yes')], ['0', t('Não', 'No')]], v ? '1' : '0', (x) => put(x === '1')), line = (n: string, c: VNode): VNode => h('div.opt', null, h('span', null, n), c);
  return h('div.page', null, title(t('Ajustes', 'Settings')), h('div.cols.whole', null, cardC('half', 'Tablet', null,
    line(t('Tela', 'Screen'), seg([['day', t('Dia', 'Day')], ['night', t('Noite', 'Night')]], s.theme, (v) => { a.change('theme', v); a.showPage(a.ch.page); })), line(t('Noite automática', 'Automatic night'), yes(s.autoNight, (v) => a.change('autoNight', v))),
    line(t('Brilho', 'Brightness'), h('div.seg', null, btn('-', () => a.change('dim', Math.min(6, s.dim + 1)), { cls: 'sq', off: s.dim >= 6 }), h('span.mono.pct', null, `${100 - s.dim * 13} %`), btn('+', () => a.change('dim', Math.max(0, s.dim - 1)), { cls: 'sq', off: s.dim <= 0 }))),
    line(t('Peso', 'Weight'), seg([['kg', 'kg'], ['lb', 'lb']], s.unit, (v) => a.change('unit', v))), h('div.opt.langs', null, h('span', null, t('Idioma', 'Language')), h('div.stack', null, [LANGS.slice(0, 3), LANGS.slice(3)].map((q) => seg(q, s.lang, (v) => a.change('lang', v))))),
    line(t('Lugar na cabine', 'Place in the cockpit'), seg([['0', t('Janela', 'Window')], ['1', t('Guardado', 'Folded')]], a.sim.get('L:' + STOWED, 'number') > 0 ? '1' : '0', (v) => a.sim.setL(STOWED, Number(v))))),
  cardC('half l16', t('Voo', 'Flight'), null, line(t('SimBrief', 'SimBrief'), btn(s.user || t('Digite seu usuário', 'Type your name'), () => { a.keys = { title: t('Usuário ou número do SimBrief', 'SimBrief name or number'), value: s.user, num: false, done: (v) => a.change('user', v.trim()) }; })),
    line(t('Mudar de fase sozinho', 'Follow the phase by itself'), yes(s.autoPhase, (v) => a.change('autoPhase', v))), line(t('Avisar antes da descida', 'Warn before the descent'), yes(s.todWarn, (v) => a.change('todWarn', v))), line(t('Marcar itens medidos', 'Tick measured items'), yes(s.autoTick, (v) => a.change('autoTick', v))), line(t('Usar o GSX se aberto', 'Use GSX when running'), yes(s.gsx, (v) => a.change('gsx', v))),
    small(t('Só para o simulador. Não use em voo real.', 'For the simulator only. Not for real flight.')))));
}
