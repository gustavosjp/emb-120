import { App } from '../app';
import { cabinAlt, climbLimit, kgOf, landingRunway, lbOf, takeoffRunway, vByWeight, vTakeoff, windAdd, windOn } from '../calc';
import { h, VNode } from '../vdom';
import { btn, card, cardC, offText, p, room, row, runwayBar, seg, small, step, svg, title, tx, type, wxLine } from '../ui';

/** Kilograms on the screen: the plan's, or what the pilot set. */
const kgStep = (a: App, key: string, base: number) => ({ v: a.over[key] ?? Math.round(base / 10) * 10, by: (d: 1 | -1): void => { a.over[key] = Math.max(7500, Math.min(12000, (Math.round((a.over[key] ?? base) / 50) + d) * 50)); } });
const typeIn = (a: App, key: string, text: string, lo: number, hi: number, k = 1): (() => void) => () => { a.keys = { title: text, value: '', num: true, done: (s) => { const v = Number(s) * k; if (s !== '' && v >= lo && v <= hi) a.over[key] = v; } }; };

/** Weather and place of a runway: the same four figures for takeoff and landing. */
function conditions(a: App, which: 'dep' | 'arr', kgKey: string, base: number): VNode {
  const { t, n } = a, end = which === 'dep' ? 'orig' : 'dest', ap = a[end], f = a.field(which), k = kgStep(a, kgKey, base), put = (key: string, v: number): void => { a.over[key] = v; }, lb = a.set.unit === 'lb';
  return card(null, null, h('div.fields', null,
    step(which === 'dep' ? t('Peso de decolagem', 'Takeoff weight') : t('Peso de pouso', 'Landing weight'), a.w(lbOf(k.v)), k.by, typeIn(a, kgKey, t('Peso', 'Weight') + ` (${a.set.unit})`, 7500, 12000, lb ? 1 / 2.204623 : 1)),
    step(t('Temperatura', 'Temperature'), `${n(f.oat)} °C`, (d) => put(which + 'T', f.oat + d), typeIn(a, which + 'T', t('Temperatura (°C)', 'Temperature (°C)'), -40, 50)),
    step('QNH', `${n(f.qnh)} hPa`, (d) => put(which + 'Q', f.qnh + d), typeIn(a, which + 'Q', 'QNH (hPa)', 940, 1060))),
    h('div.wxbar', null, btn(ap?.id ?? 'ICAO', () => a.askAirport(end)), h('div.grow', null, ap ? wxLine(a, ap.id) : h('p.dim', null, t('Digite o aeroporto', 'Type the airport'))), which === 'dep' && a.atOrigin() ? btn(t('Tempo daqui', 'Weather here'), () => a.weatherHere()) : null, btn(a.wxBusy ? t('Buscando...', 'Fetching...') : t('Importar METAR', 'Import METAR'), () => a.importMetar([which]), { main: true })));
}
const bugs = (a: App, key: string, all: Record<string, number>, names: [string, string][]): VNode[] => names.map(([k, l]) => type(a, l, all[k], `${l} (kt)`, (v) => a.setSpeed(key, k, v >= 60 && v <= 200 ? Math.round(v) : 0)));
/** Where the speeds come from: the table, or typed over it for this weight. */
const source = (a: App, key: string): VNode => (Object.keys(a.speeds[key] ?? {}).length ? h('div.side', null, h('p.warnt.small.grow', null, a.t('Digitadas para este peso.', 'Typed for this weight.')), btn(a.t('Usar a tabela', 'Use the table'), () => a.clearSpeeds(key))) : small(a.t('Da tabela, por peso, altitude e temperatura. Toque para mudar.', 'From the table, by weight, altitude and temperature. Tap to change.')));
const nextRw = (a: App, which: 'dep' | 'arr'): (() => void) => () => { const r = (which === 'dep' ? a.orig : a.dest)?.runways ?? [], cur = a.runway(which)?.id; if (r.length) { const x = r[(r.findIndex((q) => q.id === cur) + 1) % r.length].id; if (which === 'dep') a.rwyDep = x; else a.rwyArr = x; } };

function wind(a: App, which: 'dep' | 'arr'): string {
  const r = a.runway(which), ap = which === 'dep' ? a.orig : a.dest, m = ap ? a.metar[ap.id] : null; if (!r || !m) return a.t('Sem METAR.', 'No METAR.');
  if (m.dir === null) return a.t('Vento variável, {0} kt.', 'Wind variable, {0} kt.', m.kt);
  const x = windOn(r.crs, m.dir, m.kt); const along = Math.abs(Math.round(x.head)), across = Math.abs(Math.round(x.cross));
  return x.head >= 0 ? a.t('Vento: {0} kt de proa, {1} kt de través.', 'Wind: {0} kt head, {1} kt across.', along, across) : a.t('Vento: {0} kt de cauda, {1} kt de través.', 'Wind: {0} kt tail, {1} kt across.', along, across);
}

function takeoff(a: App): VNode[] {
  const { t, n, w } = a, b = a.balance(), kg = kgStep(a, 'toKg', kgOf(b.tow)).v, f = a.field('dep'), r = a.runway('dep'), q = takeoffRunway(kg, f.pa, f.oat), c = climbLimit(f.pa, f.oat), key = a.speedKey('to', kg), v = a.speedsFor('to', kg), tab = vTakeoff(kg, f.pa, f.oat);
  const lim = c.v === undefined ? 11990 : Math.min(11990, c.v), heavy = kg > lim;
  return [h('div.grow.stack', null, conditions(a, 'dep', 'toKg', kgOf(b.tow)),
    card(t('Pista necessária, flap 15', 'Runway needed, flap 15'), h('div.side', null, room(a, q.v, r?.m ?? 0), btn(t('Outra pista', 'Other runway'), nextRw(a, 'dep'), { off: !a.orig })), q.off ? h('p.warnt.big', null, offText(a, q.off)) : runwayBar(a, q.v, r?.m ?? 0, r ? `${a.orig?.id} ${r.id}` : t('Sem aeroporto', 'No airport')),
      small(t('Seca, plana, sem sangria e sem contar o vento. {0}', 'Dry, level, bleed off, wind not counted. {0}', wind(a, 'dep')))),
    h('div.cols.grow', null, cardC('half', t('Se um motor falhar depois da V1', 'If an engine fails after V1'), null, h('ol', null, [t('Rodar a 7°, trem em cima subindo', 'Rotate to 7°, gear up climbing'), t('Subir na V2, nariz até 12°', 'Climb at V2, nose no higher than 12°'), t('Nivelar; flap 0 a partir de V2 + 20', 'Level off; flap 0 from V2 + 20'), t('Seguir na VFS, máxima contínua', 'Go on at VFS, max continuous')].map((s, i) => h('li', null, h('b', null, `${i + 1}`), h('span', null, s))))),
      cardC('half l', t('Peso máximo', 'Highest weight'), null, row(t('Pela estrutura', 'Structure'), w(lbOf(11990))), row(t('Pela subida', 'Climb'), c.v ? w(lbOf(Math.min(12500, c.v))) : '---'), row(t('Este peso', 'This weight'), h('span', { class: heavy ? 'warnt' : undefined }, w(lbOf(kg)))),
        heavy ? h('p.warnt', null, t('Tire {0}.', 'Take off {0}.', w(lbOf(kg - lim)))) : small(c.off ? offText(a, c.off) : t('Com um motor, flap 15, sem sangria.', 'One engine, flap 15, bleed off.'))))),
    cardC('w380', t('Velocidades', 'Speeds'), h('span.dim', null, w(lbOf(kg))), h('div.bugs', null, bugs(a, key, v, [['v1', 'V1'], ['vr', 'VR'], ['v2', 'V2'], ['vfs', 'VFS']])), 'off' in tab ? h('p.warnt.small', null, offText(a, tab.off)) : null, source(a, key),
      row(t('Flap 0 a partir de', 'Flap 0 from'), v.v2 ? `${v.v2 + 20} kt` : 'V2 + 20'), row(t('Subida, nível do mar', 'Climb, sea level'), '170 kt'), row(t('Subida, FL200 e acima', 'Climb, FL200 and up'), '155 kt'), row(t('Mínima com gelo', 'Lowest in ice'), '160 kt'), h('span.grow', null),
      btn(t('Mandar V1, VR e V2 ao FMC', 'Send V1, VR and V2 to the FMC'), () => a.sendSpeeds(v, a.speedsFor('ld', kgOf(b.ldw))), { main: true, cls: 'full', off: !v.v2 }))];
}

function descent(a: App): VNode[] {
  const { t, n } = a, crz = a.cruise() || 16000, app = a.appAlt(), tod = Math.max(0, ((crz - app) / 1000) * 3 + 5), left = a.toDest(), gs = a.live.gs > 60 ? a.live.gs : 250, cab = a.dest ? Math.round(a.dest.elev - 300) : NaN;
  const FL = `FL${String(Math.round(crz / 100)).padStart(3, '0')}`;
  return [h('div.grow.stack', null, card(null, null, h('div.fields', null, step(t('Altitude de cruzeiro', 'Cruise altitude'), FL, (d) => { a.over.crz = Math.max(4000, Math.min(32000, crz + d * 1000)); }, typeIn(a, 'crz', t('Cruzeiro (FL)', 'Cruise (FL)'), 4000, 32000, 100)),
      step(t('Início da aproximação', 'Start of the approach'), `${n(app)} ft`, (d) => { a.over.app = Math.max(500, Math.min(15000, app + d * 500)); }, typeIn(a, 'app', t('Altitude (ft)', 'Altitude (ft)'), 500, 15000)))),
    cardC('grow', t('Comece a descer a', 'Begin the descent at'), !a.live.ground && left > 0 ? h('span.dim', null, t('Faltam {0} NM para o ponto', '{0} NM to the point', n(Math.max(0, left - tod)))) : null, h('p.huge.mono', null, `${n(tod)} NM`), h('p.dim', null, t('Diferença em milhares de pés, vezes 3, mais 5 para reduzir.', 'Thousands of feet to lose, times 3, plus 5 to slow down.')),
      svg('0 0 700 230', { class: 'desc' }, p('M20 50H190L560 170H680', 's-accent'), p('M190 50V200M560 170V200', 's-mag dash2'), p('M190 197H560', 's-mag'), tx(20, 36, FL, '', 'start', 18), tx(680, 158, `${n(app)} ft`, '', 'end', 18), tx(375, 222, `${n(tod)} NM`, '', 'middle', 18), tx(395, 100, t('{0} ft/min a {1} kt', '{0} ft/min at {1} kt', n(Math.round(gs * 0.53) * 10), n(gs)), 'dimt', 'start', 17)))),
    cardC('w380', t('Para a descida', 'For the descent'), null, row(t('Acima de 10.000 ft', 'Above 10,000 ft'), '262 kt'), row(t('Abaixo de 10.000 ft', 'Below 10,000 ft'), '250 kt'), row(t('Turbulência', 'Turbulence'), '175 kt'), row(t('Com gelo, mínima', 'In ice, lowest'), '160 kt'), row(t('Razão perto do chão', 'Sink near the ground'), t('até 1.000 ft/min', 'to 1,000 ft/min')), row(t('Cabine no cruzeiro', 'Cabin in cruise'), `${n(Math.round(cabinAlt(crz) / 100) * 100)} ft`), row(t('Botão ALT da cabine', 'Cabin ALT knob'), isFinite(cab) ? `${n(cab)} ft` : '---'),
      small(a.dest ? t('300 ft abaixo da elevação de {0}, {1} ft.', '300 ft below {0}, {1} ft.', a.dest.id, n(a.dest.elev)) : t('Escolha o destino para ter este número.', 'Choose a destination for this figure.')), h('span.grow', null), btn(t('Abrir checklist DESCENT', 'Open DESCENT checklist'), () => a.openList('DESCENT'), { main: true, cls: 'full' }))];
}

function landing(a: App): VNode[] {
  const { t, n } = a, b = a.balance(), kg = kgStep(a, 'ldKg', kgOf(b.ldw)).v, f = a.field('arr'), r = a.runway('arr'), there = r ? r.m - r.thr : 0, q = landingRunway(kg, f.pa), key = a.speedKey('ld', kg), m = a.dest ? a.metar[a.dest.id] : null;
  const head = r && m && m.dir !== null ? windOn(r.crs, m.dir, m.kt).head : 0, st = a.over.wind ?? Math.max(0, Math.round(head)), gu = a.over.gust ?? m?.gust ?? 0, add = windAdd(st, gu), v = a.speedsFor('ld', kg), vref = v.vref, v25 = vByWeight(kg).vref25, isa = Math.abs(f.oat - (15 - 1.98 * f.pa / 1000));
  return [h('div.grow.stack', null, conditions(a, 'arr', 'ldKg', kgOf(b.ldw)),
    card(t('Pista necessária, flap 45', 'Runway needed, flap 45'), h('div.side', null, room(a, q.v, there), btn(t('Outra pista', 'Other runway'), nextRw(a, 'arr'), { off: !a.dest })), q.off ? h('p.warnt.big', null, offText(a, q.off)) : runwayBar(a, q.v, there, r ? `${a.dest?.id} ${r.id}` : t('Sem aeroporto', 'No airport')),
      small(isa > 5 ? t('Pista seca e plana, sem vento, temperatura padrão (hoje são {0} °C de diferença). Molhada não tem número confiável.', 'Dry, level runway, no wind, standard temperature (today is {0} °C off). There is no reliable figure for a wet one.', n(isa)) : t('Pista seca e plana, sem vento, temperatura padrão. Molhada não tem número confiável.', 'Dry, level runway, no wind, standard temperature. There is no reliable figure for a wet one.'))),
    h('div.cols.grow', null, cardC('half', t('Vento na final', 'Wind on final'), null, h('div.fields', null, step(t('Constante, proa', 'Steady, head'), `${st} kt`, (d) => { a.over.wind = Math.max(0, st + d); }), step(t('Rajada a mais', 'Gust above it'), `${gu} kt`, (d) => { a.over.gust = Math.max(0, gu + d); })), row(t('Somar à VREF', 'Add to VREF'), `${add} kt`)),
      cardC('half l', t('Se arremeter', 'Going around'), null, h('ol', null, [t('Potência de arremetida', 'Go-around power'), 'Flap 15', t('Trem em cima, subindo', 'Gear up once climbing'), t('Flap 0 a partir de V2 + 20', 'Flap 0 from V2 + 20')].map((s, i) => h('li', null, h('b', null, `${i + 1}`), h('span', null, s))))))),
    cardC('w380', t('Cartão de pouso', 'Landing card'), h('span.dim', null, a.w(lbOf(kg))), h('div.bugs.three', null, bugs(a, key, v, [['vref', 'VREF'], ['v2', 'V2'], ['vfs', 'VFS']])), source(a, key),
      row(t('Na final, flap 45', 'On final, flap 45'), `${vref + add} kt`), row(t('Na final, flap 25', 'On final, flap 25'), `${v25 + add} kt`), row('Flap 0', '160 kt'), row('Flap 15', '140 kt'), row('Flap 25', '130 kt'), row('Flap 45', '120 kt'), small(t('Marcadores: VREF amarelo, V2 branco, VFS verde.', 'Bugs: VREF yellow, V2 white, VFS green.')), h('span.grow', null),
      btn(t('Mandar a VREF ao FMC', 'Send VREF to the FMC'), () => a.sendSpeeds(a.speedsFor('to', kgOf(b.tow)), v), { main: true, cls: 'full' }))];
}

export function perf(a: App): VNode {
  const changed = Object.keys(a.over).length > 0;
  return h('div.page', null, title(a.t('Desempenho', 'Performance'), changed ? btn(a.t('Voltar ao plano', 'Back to the plan'), () => { a.over = {}; }) : null, seg([['to', a.t('Decolagem', 'Takeoff')], ['des', a.t('Descida', 'Descent')], ['ld', a.t('Pouso', 'Landing')]], a.perfTab, (v) => { a.perfTab = v; })),
    h('div.cols.whole', { key: a.perfTab }, a.perfTab === 'to' ? takeoff(a) : a.perfTab === 'des' ? descent(a) : landing(a)));
}
