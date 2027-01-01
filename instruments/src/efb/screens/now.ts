import { App, Phase, Screen } from '../app';
import { climbLimit, landingRunway, lbOf, kgOf, takeoffRunway, windOn } from '../calc';
import { h, VNode } from '../vdom';
import { btn, card, cardC, row, title, wxLine } from '../ui';
import { NORMAL } from '../../units/checklists';
import { measured } from '../measured';

/** Runway needed for the plan, metres: takeoff or landing; undefined outside the tables. */
export const needed = (a: App, which: 'dep' | 'arr'): number | undefined => {
  const f = a.field(which), b = a.balance();
  return which === 'dep' ? takeoffRunway(kgOf(b.tow), f.pa, f.oat).v : landingRunway(kgOf(b.ldw), f.pa).v;
};
type Task = [string, string, () => void, boolean?];   // last: a checklist with every item done

/** What to do in this phase of the flight, each a tap away. */
export function now(a: App): VNode {
  const { t, n, w } = a, b = a.balance(), l = a.live, o = a.ofp, dep = a.orig?.id ?? '----', arr = a.dest?.id ?? '----', go = (s: Screen) => () => a.go(s);
  const list = (name: string): Task => { const i = NORMAL.findIndex((c) => c.title === name), c = NORMAL[i], q = c.lines.map((x, k) => [x, k] as const).filter(([x]) => x[1]), d = q.filter(([, k]) => a.ticks[`n${i}:${k}`] || (a.set.autoTick && measured(a.sim, name, c.lines[k][0], c.lines[k][1] ?? '') === true)).length; return [`Checklist ${name}`, t('{0} de {1} itens', '{0} of {1} items', d, q.length), () => a.openList(name), d === q.length]; };
  const perf = (tab: 'to' | 'des' | 'ld') => () => { a.perfTab = tab; a.go('perf'); }, rw = a.runway('dep'), rl = a.runway('arr'), m = (v: number | undefined): string => (v ? n(Math.round(v / 10) * 10) + ' m' : '---');
  const cl = climbLimit(a.field('dep').pa, a.field('dep').oat), over = cl.v !== undefined && b.tow > lbOf(cl.v);
  const d = a.toDest(), tod = a.tod(), gsx = a.gsxOn();
  const F: Record<Phase, [string, string, Task[], [string, string][]]> = {
    prep: [t('Preparar o voo', 'Prepare the flight'), o ? `${o.orig} - ${o.dest}` : t('Sem plano ainda', 'No plan yet'), [
      [o ? t('Ver o plano e mandar ao FMC', 'See the plan and send it to the FMC') : t('Importar o voo do SimBrief', 'Import the flight from SimBrief'), t('Rota, combustível e passageiros de uma vez', 'Route, fuel and passengers at once'), go('flight')],
      [t('Conferir pesos e centro de gravidade', 'Check weights and balance'), t('{0} passageiros, CG em {1} %', '{0} passengers, CG at {1} %', a.pax, n(b.cgTow, 1)), go('load')],
      [t('Calcular a pista de decolagem', 'Work out the takeoff runway'), rw ? `${dep} ${rw.id}, ${n(rw.m)} m` : t('Escolha o aeroporto', 'Choose the airport'), perf('to')],
      [t('Separar as cartas', 'Get the charts ready'), t('Fixe as que vai usar neste voo', 'Pin those you will use'), go('charts')]],
    [[t('Bloco', 'Block fuel'), w(a.fuelWant)], [t('Decolagem', 'Takeoff'), w(b.tow)], [t('Pista', 'Runway'), m(needed(a, 'dep'))], [t('Limite de subida', 'Climb limit'), cl.v ? w(lbOf(cl.v)) + (over ? ' !' : '') : '---']]],
    board: [t('Embarcar e abastecer', 'Board and fuel'), t('Avião parado', 'At the stand'), [
      [t('Abrir porta e bagageiro', 'Open the door and the hold'), t('Veja o que está ligado ao avião', 'See what is connected'), go('ground')],
      [t('Embarcar os passageiros', 'Board the passengers'), t('{0} de 30, aos poucos ou de uma vez', '{0} of 30, at real pace or at once', a.pax), go('load')],
      [t('Abastecer', 'Fuel'), t('Pedido de {0}', '{0} wanted', w(a.fuelWant)), go('ground')], list('BEFORE START')],
    [[t('Passageiros', 'Passengers'), `${a.loading.pax ? a.paxAboard : a.pax} / 30`], [t('A bordo', 'Fuel on board'), w(l.fuel)], [t('Zero combustível', 'Zero fuel'), w(b.zfw)]]],
    out: [t('Sair da posição', 'Leave the stand'), t('Portas fechadas', 'Doors shut'), [
      [t('Tirar a fonte e fechar as portas', 'Power unit off, doors shut'), t('O tablet avisa se algo ficou', 'The tablet tells you if something is left'), go('ground')],
      [t('Chamar o rebocador', 'Call the tug'), gsx ? 'GSX' : t('Para trás, com curva', 'Back, with turns'), go('ground')], list('BEFORE TAXI'),
      [t('Carta de solo de {0}', '{0} ground chart', dep), t('Com o avião sobre a carta', 'With the aircraft on it'), () => { a.screen = 'charts'; a.ch.group = 'apt'; void a.openAirport(a.orig?.id ?? ''); }]],
    [[t('Pista', 'Runway'), rw?.id ?? '---'], ['Flap', '15'], ['QNH', n(a.field('dep').qnh)], [t('Decolagem', 'Takeoff'), m(needed(a, 'dep'))]]],
    fly: [t('Em voo', 'In flight'), d > 0 ? t('{0} NM até {1}', '{0} NM to {1}', n(d), arr) : '', [list('AFTER T/O'),
      [t('Acompanhar o perfil', 'Follow the profile'), t('Posição, tempo e combustível no destino', 'Position, time and fuel at destination'), go('flight')],
      [t('Ver os sistemas', 'See the systems'), t('Motores, elétrico, hidráulico e combustível', 'Engines, electrics, hydraulics and fuel'), go('sys')],
      [t('Preparar a descida', 'Prepare the descent'), tod ? t('Comece {0} NM antes', 'Begin {0} NM before', n(tod)) : t('Diga o cruzeiro', 'Set the cruise level'), perf('des')]],
    [[t('Subida', 'Climb'), t('170 a 155 kt', '170 to 155 kt')], [t('Turbulência', 'Turbulence'), '175 kt'], [t('Com gelo, mínima', 'In ice, minimum'), '160 kt'], [t('Até a descida', 'To descent'), d > 0 && tod ? `${n(Math.max(0, d - tod))} NM` : '---']]],
    down: [t('Descer e aproximar', 'Descend and approach'), d > 0 ? t('{0} NM até {1}', '{0} NM to {1}', n(d), arr) : '', [
      [t('Calcular a descida', 'Work out the descent'), t('Distância, velocidades e cabine', 'Distance, speeds and cabin'), perf('des')],
      [t('Preencher o cartão de pouso', 'Fill in the landing card'), t('VREF, vento e pista de {0}', 'VREF, wind and {0} runway', arr), perf('ld')], list('DESCENT'),
      [t('Carta de aproximação de {0}', '{0} approach chart', arr), t('Com o avião sobre a carta', 'With the aircraft on it'), () => { a.screen = 'charts'; a.ch.group = 'app'; void a.openAirport(a.dest?.id ?? ''); }]],
    [[t('Pista', 'Runway'), rl ? `${rl.id}, ${m(needed(a, 'arr'))}` : '---'], [t('Cabine', 'Cabin'), a.dest ? n(Math.round(a.dest.elev - 300)) + ' ft' : '---'], [t('Pouso', 'Landing'), w(b.ldw)]]],
    in: [t('Chegar e desligar', 'Taxi in and shut down'), t('Depois de livrar a pista', 'Once clear of the runway'), [
      [t('Carta de solo de {0}', '{0} ground chart', arr), t('Com o avião sobre a carta', 'With the aircraft on it'), () => { a.screen = 'charts'; a.ch.group = 'apt'; void a.openAirport(a.dest?.id ?? ''); }],
      list('AFTER LDG'), list('SHUTDOWN'), [t('Desembarcar', 'Everyone off'), t('Porta, bagageiro e passageiros', 'Door, hold and passengers'), go('load')]],
    [[t('Combustível gasto', 'Fuel used'), a.offFuel ? w(Math.max(0, a.offFuel - l.fuel)) : '---'], [t('Tempo de voo', 'Flight time'), a.offAt && a.onAt ? a.hm(a.onAt - a.offAt) : '---'], [t('Razão no toque', 'Touchdown rate'), isFinite(a.touch) ? n(Math.abs(a.touch)) + ' ft/min' : '---']]],
  };
  const f = F[a.phase], end = a.phase === 'prep' || a.phase === 'board' || a.phase === 'out' ? 'dep' : 'arr', r = a.runway(end), ap = end === 'dep' ? a.orig : a.dest, mt = ap ? a.metar[ap.id] : null;
  const x = r && mt && mt.dir !== null ? windOn(r.crs, mt.dir, mt.kt) : null;
  return h('div.page', null, title(f[0], h('span.dim', null, f[1]), a.phase === 'in' && a.still ? btn(t('Começar outro voo', 'Start another flight'), () => { a.ask = { text: t('Apaga o plano, as marcas das checklists e os números deste voo.', 'Clears the plan, the checklist ticks and the figures of this flight.'), yes: t('Começar outro', 'Start another'), go: () => a.newFlight() }; }) : null), h('div.cols', null,
    h('div.grow.stack', null, f[2].map((k, i) => h('div.task', { class: k[3] ? 'ok' : undefined, tap: k[2] }, h('span.num', null, String(i + 1)), h('div.grow', null, h('div.big', null, k[0]), h('div.dim', null, k[1])), h('span.accent', null, t('Abrir', 'Open'))))),
    h('div.stack.w400', null, card(t('Números desta fase', 'Figures for now'), null, f[3].map((k) => row(k[0], k[1]))),
      cardC('grow', t('Tempo', 'Weather'), btn(a.wxBusy ? t('Buscando...', 'Fetching...') : t('Importar METAR', 'Import METAR'), () => a.importMetar(['dep', 'arr'])), [a.orig, a.dest].map((q) => (q ? wxLine(a, q.id) : null)), !a.orig && !a.dest ? h('p.dim', null, t('Importe um voo, ou toque no botão e digite o aeroporto.', 'Import a flight, or tap the button and type the airport.')) : null,
        x && r ? h('p.dim', null, x.head >= 0 ? t('Na {0}: {1} kt de proa e {2} kt de través.', 'On {0}: {1} kt headwind and {2} kt across.', r.id, n(Math.abs(x.head)), n(Math.abs(x.cross))) : t('Na {0}: {1} kt de cauda e {2} kt de través.', 'On {0}: {1} kt tailwind and {2} kt across.', r.id, n(Math.abs(x.head)), n(Math.abs(x.cross)))) : null))));
}
