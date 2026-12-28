import { App } from '../app';
import { cgOk, lbOf } from '../calc';
import { BALANCE, LIMIT } from '../data';
import { h, VNode } from '../vdom';
import { btn, card, cardC, p, seg, small, step, svg, tag, title, tx } from '../ui';

const X = (c: number): number => 50 + c * 6.6, Y = (lb: number): number => 262 - ((lb - 14000) / 14000) * 234, at = (q: readonly [number, number]): string => `${X(q[0]).toFixed(1)} ${Y(q[1]).toFixed(1)}`;

export function load(a: App): VNode {
  const { t, n, w } = a, b = a.balance(), seat = (i: number) => (): void => { if (!a.loading.pax) a.seats[i] = !a.seats[i]; }, u = a.set.unit === 'kg' ? 2.204623 : 1;
  const lim = { z: lbOf(LIMIT.mzfw), t: lbOf(LIMIT.mtow), l: lbOf(LIMIT.mlw) }, heavy = b.zfw > lim.z + 1 || b.tow > lim.t + 1 || b.ldw > lim.l + 1, ok = cgOk(b.tow, b.cgTow) && cgOk(b.zfw, b.cgZfw);
  const by = (v: number, d: number, max: number): number => Math.max(0, Math.min(max, Math.round((v + d) / u / 10) * 10 * u)), put = (text: string, max: number, f: (lb: number) => void) => (): void => { a.keys = { title: `${text} (${a.set.unit})`, value: '', num: true, done: (s) => { const v = Number(s) * u; if (s !== '' && v >= 0 && v <= max + 1) f(v); else a.tell(t(`Máximo de ${w(max)}`, `${w(max)} at most`), true); } }; };
  const line = (name: string, v: number, max: number): VNode => h('div.row', null, h('span.dim', null, name), h('span.mono', { class: v > max + 1 ? 'warnt' : undefined }, `${w(v, false)} / ${w(max)}`));
  const cell = (r: number, c: number): VNode => h('div.seat', { class: a.occupied(r * 3 + c) ? 'on' : undefined, tap: seat(r * 3 + c) }, String(r + 1)), rows = (c: number): VNode => h('div.seats', null, [...Array(10).keys()].map((r) => cell(r, c)));
  const busy = a.loading.pax, max = lbOf(LIMIT.fuel);
  return h('div.page', null, title(t('Pesos e balanceamento', 'Weight and balance'), btn(t('Ler do avião', 'Read the aircraft'), () => a.syncLoad()), btn(t('Esvaziar', 'Empty'), () => { a.seats.fill(false); a.bagRear = 0; a.bagFwd = 0; }), btn(t('Lotar', 'Fill'), () => { a.seats.fill(true); })),
    h('div.cols.whole', null, h('div.grow.stack', null,
      card(t(`Cabine, ${busy ? a.paxAboard : a.pax} de 30`, `Cabin, ${busy ? a.paxAboard : a.pax} of 30`), h('span.dim', null, t('Toque num assento', 'Tap a seat')), h('div.cabin', null, rows(2), rows(1), h('div.aisle', null), rows(0))),
      card(null, null, h('div.fields', null, step(t('Bagagem atrás', 'Rear baggage'), w(a.bagRear), (d) => { a.bagRear = by(a.bagRear, d * 50 * u, lbOf(LIMIT.bagRear)); }, put(t('Bagagem atrás', 'Rear baggage'), lbOf(LIMIT.bagRear), (v) => { a.bagRear = v; })), step(t('Bagagem na frente', 'Front baggage'), w(a.bagFwd), (d) => { a.bagFwd = by(a.bagFwd, d * 10 * u, 100); }, put(t('Bagagem na frente', 'Front baggage'), 100, (v) => { a.bagFwd = v; })),
        step(t('Combustível', 'Fuel'), w(a.fuelWant), (d) => { a.fuelWant = by(a.fuelWant, d * 50 * u, max); }, put(t('Combustível', 'Fuel'), max, (v) => { a.fuelWant = v; })))),
      cardC('grow', a.pax >= a.paxAboard ? t('Embarque', 'Boarding') : t('Desembarque', 'Leaving'), seg([['1', t('Aos poucos', 'Real pace')], ['0', t('De uma vez', 'At once')]], a.set.realTime ? '1' : '0', (v) => a.change('realTime', v === '1')),
        small(busy ? t(`A bordo: ${a.paxAboard} de ${a.pax}. Bagagem atrás: ${w(a.live.st[6])}.`, `On board: ${a.paxAboard} of ${a.pax}. Rear baggage: ${w(a.live.st[6])}.`) : a.set.realTime ? t('Abre a porta e o bagageiro, e as fileiras enchem uma pessoa por vez.', 'Opens the door and the hold; people come in one at a time.') : t('Põe tudo no avião na hora.', 'Puts everything on board now.')), h('span.grow', null),
        h('div.seg.wide', null, busy || a.loading.fuel ? btn(t('Parar', 'Stop'), () => a.stopLoad()) : null, btn(a.loading.fuel ? t(`Tanques: ${w(a.live.fuel)}`, `Tanks: ${w(a.live.fuel)}`) : t('Abastecer', 'Fuel'), () => a.refuel(a.set.realTime), { off: a.loading.fuel }), btn(busy ? t('Em andamento...', 'Under way...') : a.pax >= a.paxAboard ? t('Embarcar', 'Board') : t('Desembarcar', 'Everyone off'), () => a.board(a.set.realTime), { main: true, off: busy })))),
      cardC('w430', t('Centro de gravidade', 'Centre of gravity'), heavy ? tag(t('Pesado demais', 'Too heavy'), 'bad') : ok ? tag(t('Dentro', 'Inside'), 'ok') : tag(t('Fora do limite', 'Out of limits'), 'bad'),
        svg('-16 0 406 296', { class: 'cg' }, [262, 203.5, 145, 86.5, 28].map((y) => p(`M50 ${y}H380`, 's-line')), [14000, 21000, 28000].map((v) => tx(44, Y(v) + 5, w(v, false), 'dimt', 'end', 15)), tx(50, 288, '0', 'dimt', 'start', 15), tx(182, 288, '20', 'dimt', 'middle', 15), tx(314, 288, '40', 'dimt', 'middle', 15), tx(382, 288, '% MAC', 'dimt', 'end', 15),
          p('M' + BALANCE.ground.map(at).join('L') + 'Z', 'env'), BALANCE.flight.map((s) => p('M' + s.map(at).join('L'), 's-muted dash2')), p(`M${at([b.cgZfw, b.zfw])}L${at([b.cgTow, b.tow])}`, 's-mag'), h('circle', { cx: X(b.cgZfw).toFixed(1), cy: Y(b.zfw).toFixed(1), r: 6, class: 'dot0' }), h('circle', { cx: X(b.cgTow).toFixed(1), cy: Y(b.tow).toFixed(1), r: 8, class: 'dot1' })),
        line(t('Zero combustível', 'Zero fuel'), b.zfw, lim.z), line(t('Decolagem', 'Takeoff'), b.tow, lim.t), line(t('Pouso', 'Landing'), b.ldw, lim.l), h('div.row', null, h('span.dim', null, t('CG na decolagem', 'CG at takeoff')), h('span.mono', null, `${n(b.cgTow, 1)} %`)), h('div.row', null, h('span.dim', null, t('No avião agora', 'Aircraft now')), h('span.mono', null, `${w(a.live.weight)}, ${n(a.live.mac * (Math.abs(a.live.mac) <= 1 ? 100 : 1), 1)} %`)))));
}
