import { RULES } from '../../units/overhead-sys';
import { Light } from '../../units/ovhmap';
import { App } from '../app';
import { lbOf } from '../calc';
import { h, Kid, VNode } from '../vdom';
import { box, btn, card, cardC, p, row, seg, small, svg, title, tx } from '../ui';

type Col = 'ok' | 'warn' | 'bad';
type State = 'green' | 'grey' | 'amber';
export type SysTab = 'eng' | 'elec' | 'apu' | 'fuel' | 'hyd' | 'air' | 'ice' | 'gear' | 'ctl';
type Watch = [Light, string, string];
interface Tab { id: SysTab; pt: string; en: string; /** Lights of the overhead that belong to it. */ watch: Watch[]; table?: string; draw: (r: Reader) => Kid[]; /** Figures beside the picture. */ side?: (r: Reader) => Kid[] }

const sides = (f: (i: 1 | 2, pt: string, en: string) => Watch[]): Watch[] => [...f(1, 'esquerdo', 'left'), ...f(2, 'direito', 'right')];
const grade = (v: number, ok: [number, number], warn: [number, number]): Col => (v >= ok[0] && v <= ok[1] ? 'ok' : v >= warn[0] && v <= warn[1] ? 'warn' : 'bad');

/** What the tabs share: the variables and the pieces drawn from them. */
class Reader {
  public readonly t = this.a.t; public readonly n = this.a.n; public readonly w = this.a.w;
  constructor(public readonly a: App) {}
  public get = (x: string, unit = 'number'): number => this.a.sim.get(x, unit);
  public on = (x: string): boolean => this.get(x, 'bool') > 0;
  public L = (x: string): number => this.get('L:EMB120_' + x);
  public sw = (x: string): number => this.L('SW_' + x);
  public volts = (i: number): number => this.L('ELEC_V_' + i);
  public lit = (id: Light): boolean => Boolean(RULES[id][2]?.(this.a.sim));
  public yes = (v: boolean, pt: [string, string], en: [string, string]): string => this.t(...([pt[v ? 0 : 1], en[v ? 0 : 1]] as [string, string]));
  public open = (v: boolean): string => this.yes(v, ['Aberta', 'Fechada'], ['Open', 'Closed']);
  public running = (v: boolean): string => this.yes(v, ['Ligada', 'Desligada'], ['On', 'Off']);
  public bar = (name: string, v: number, max: number, unit: string, c: Col, d = 0): VNode => h('div.gauge', null, h('span.dim', null, name), h('div.track', null, h('div', { class: 'fill ' + c, style: `width:${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(0)}%` })), h('span.mono', { class: c === 'ok' ? undefined : c === 'warn' ? 'warnt' : 'badt' }, `${this.n(v, d)} ${unit}`));
  /** A box of a diagram: solid green when it works, dashed grey when it does not. */
  public node = (x: number, y: number, wd: number, name: string, state: State | boolean, sub?: string): VNode[] => [box(x, y, wd, 52, 'bus ' + (state === true ? 'green' : state === false ? 'grey' : state), { rx: 6 }), tx(x + wd / 2, y + (sub === undefined ? 32 : 22), name, '', 'middle', 17), ...(sub === undefined ? [] : [tx(x + wd / 2, y + 43, sub, 'dimt', 'middle', 16)])];
  public wire = (d: string, live: boolean): VNode => p(d, live ? 's-ok' : 's-muted dash2');
  public onOff = (v: boolean): string => this.yes(v, ['Ligado', 'Desligado'], ['On', 'Off']);
  public perGal = (): number => this.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7;
  /** Pounds in the left and right wing. */
  public tanks = (): number[] => [1, 2].map((i) => this.get(`FUELSYSTEM TANK QUANTITY:${i}`, 'gallons') * this.perGal());
  public pic = (...kids: Kid[]): VNode => svg('0 0 760 500', { class: 'elec' }, kids);
}

function engines(r: Reader): Kid[] {
  const { t, a } = r;
  const one = (i: 1 | 2): VNode => {
    const run = a.live.run[i - 1], idle = (c: Col): Col => (run ? c : 'ok'), g = (x: string, u: string): number => r.get(`${x}:${i}`, u), q = a.torque(i), t6 = g('TURB ENG ITT', 'celsius'), nh = g('TURB ENG N1', 'percent'), np = g('PROP RPM', 'rpm') / 13, op = g('GENERAL ENG OIL PRESSURE', 'psi'), ot = g('GENERAL ENG OIL TEMPERATURE', 'celsius');
    return cardC('half' + (i === 2 ? ' l' : ''), i === 1 ? t('Motor esquerdo', 'Left engine') : t('Motor direito', 'Right engine'), h('span', { class: run ? 'okt' : 'dim' }, run ? t('funcionando', 'running') : t('parado', 'stopped')),
      r.bar('Torque', q, 120, '%', grade(q, [-9, 100], [100, 110])), r.bar('T6', t6, 1000, '°C', idle(grade(t6, [-99, 800], [800, 816]))), r.bar('NH', nh, 110, '%', grade(nh, [0, 100], [100, 100])), r.bar('Np', np, 110, '%', grade(np, [0, 100.5], [100, 101])),
      r.bar(t('Óleo, pr.', 'Oil pr.'), op, 100, 'psi', idle(grade(op, [55, 65], [40, 70]))), r.bar(t('Óleo, temp.', 'Oil temp.'), ot, 140, '°C', idle(grade(ot, [45, 100], [-40, 115]))), h('div.gap', null),
      row(t('Consumo', 'Fuel flow'), `${a.w(g('TURB ENG FUEL FLOW PPH', 'pounds per hour'))}/h`), row('EEC', r.lit(i === 1 ? 'EEC1' : 'EEC2') ? t('Manual', 'Manual') : t('Automático', 'Automatic')),
      row(t('Ignição', 'Ignition'), r.running(r.lit(i === 1 ? 'IGN1' : 'IGN2'))), row(t('Embandeiramento automático', 'Autofeather'), r.lit('AFTHR') ? t('Armado', 'Armed') : t('Desarmado', 'Not armed')));
  };
  return [h('div.cols.grow', null, one(1), one(2))];
}

function electrics(r: Reader): Kid[] {
  const { t, n, volts: V, sw } = r, emg = r.L('ELEC_EMERG') > 0, ext = r.on('EXTERNAL POWER ON:1'), apu = !r.lit('APU_GEN') && r.L('APU_MASTER') > 0, bat = r.on('ELECTRICAL MASTER BATTERY:1'), gen = [!r.lit('GEN1'), !r.lit('GEN2')], aux = [!r.lit('AUXG1'), !r.lit('AUXG2')];
  const bus = (x: number, y: number, wd: number, name: string, i: number, warn = false): VNode[] => r.node(x, y, wd, name, warn ? 'amber' : V(i) > 18, V(i) > 18 ? `${n(V(i), 1)} V` : '0 V');
  return [cardC('grow', t('Quem alimenta quem', 'What feeds what'), emg ? h('span.tag.warn', null, t('Modo de emergência', 'Emergency mode')) : null, r.pic(
    r.wire('M85 62V150', gen[0]), r.wire('M675 62V150', gen[1]), r.wire('M235 62V150', aux[0]), r.wire('M525 62V106H275V150', aux[1]), r.wire('M85 202V276H300', V(2) > 18 && sw('TIE1') > 0 && !emg), r.wire('M675 202V276H460', V(3) > 18 && sw('TIE2') > 0 && !emg), r.wire('M380 202V250', ext || apu), r.wire('M380 302V370', bat && !emg),
    r.wire('M200 176H184V396H160', V(5) > 18), r.wire('M675 202V370', V(3) > 18 && !emg), r.wire('M450 396H600', emg),
    r.node(10, 10, 150, 'GEN 1', gen[0]), r.node(180, 10, 110, 'AUX 1', aux[0]), r.node(470, 10, 110, 'AUX 2', aux[1]), r.node(600, 10, 150, 'GEN 2', gen[1]), bus(10, 150, 150, 'DC 1', 2), r.node(200, 150, 110, t('Auxiliar', 'Auxiliary'), V(5) > 18), r.node(325, 150, 110, ext ? t('Externa', 'External') : 'APU', ext || apu), bus(600, 150, 150, 'DC 2', 3),
    bus(300, 250, 160, 'Central', 1), bus(10, 370, 150, 'DC 3', 4), r.node(310, 370, 140, t('Bateria', 'Battery'), bat, `${n(r.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts'), 1)} V`), bus(600, 370, 150, t('Emergência 1, 2', 'Emergency 1, 2'), 6, emg), tx(10, 476, t('Verde: com energia. Cinza: fora. Âmbar: em emergência.', 'Green: powered. Grey: off. Amber: in emergency.'), 'dimt', 'start', 16)))];
}

function electricFigures(r: Reader): Kid[] {
  const { t, n, volts: V } = r, amps = (i: 1 | 2): string => (r.lit(i === 1 ? 'GEN1' : 'GEN2') ? t('Fora', 'Off line') : `${n(r.get(`ELECTRICAL GENALT BUS VOLTAGE:${i}`, 'volts'), 1)} V, ${n(r.get(`ELECTRICAL GENALT BUS AMPS:${i}`, 'amperes'))} A`);
  return [row(t('Gerador 1', 'Generator 1'), amps(1)), row(t('Gerador 2', 'Generator 2'), amps(2)), row(t('Corrente da bateria', 'Battery current'), `${n(Math.abs(r.get('ELECTRICAL BATTERY LOAD:1', 'amperes')))} A`), row(t('Temperatura da bateria', 'Battery temperature'), `${n(r.L('BATT_TEMP'))} °C`), row(t('Corrente alternada', 'AC buses'), V(10) > 18 ? t('Todas', 'All') : V(11) > 18 ? t('Só emergência', 'Emergency only') : t('Sem energia', 'No power'))];
}

function apu(r: Reader): Kid[] {
  const { t, n } = r, rpm = r.get('APU PCT RPM', 'percent'), egt = r.L('APU_EGT'), master = r.L('APU_MASTER') > 0, ready = r.L('APU_READY') > 0;
  return [cardC('grow', 'APU', h('span', { class: ready ? 'okt' : 'dim' }, ready ? t('Pronta para carga', 'Ready for load') : master ? t('Partindo ou parando', 'Starting or stopping') : t('Desligada', 'Off')),
    r.bar(t('Rotação', 'Speed'), rpm, 120, '%', rpm < 1 ? 'ok' : grade(rpm, [0, 104], [104, 110])), r.bar('EGT', egt, 900, '°C', grade(egt, [-99, 680], [680, 732])), h('div.gap', null),
    row(t('Chave geral', 'Master switch'), r.running(master)), row(t('Gerador', 'Generator'), master && !r.lit('APU_GEN') ? t('Na barra Central', 'On the Central bus') : t('Fora', 'Off line')), row(t('Sangria', 'Bleed'), r.open(master && !r.lit('APU_BLD'))), row(t('Válvula de combustível', 'Fuel valve'), r.open(master && r.sw('APUSOV') === 0)),
    row(t('Detecção de fogo', 'Fire detection'), r.lit('APU_DET') ? t('Inoperante', 'Inoperative') : t('Funcionando', 'Working')), row(t('Garrafa do extintor', 'Extinguisher bottle'), r.lit('APU_BTL') ? t('Usada', 'Used') : t('Cheia', 'Full')), h('span.grow', null),
    small(t(`Aceita carga ${n(4)} s depois de passar de 95 %. No solo, desliga sozinha com fogo, óleo baixo ou EGT acima de 732 °C.`, `Takes load ${n(4)} s after 95 %. On the ground it shuts itself down for fire, low oil or an EGT over 732 °C.`)))];
}

function fuel(r: Reader): Kid[] {
  const { t, n, w, a } = r, per = r.perGal(), q = r.tanks(), psi = [r.L('FUEL_PSI_1'), r.L('FUEL_PSI_2')], x = r.lit('XFEED');
  const tank = (i: number, x0: number): VNode[] => { const f = Math.min(1, q[i] / (441 * per)); return [box(x0, 330, 250, 100, 'bus ' + (q[i] < 220 ? 'amber' : 'green'), { rx: 8 }), box(x0 + 4, 334 + 92 * (1 - f), 242, 92 * f, 'f-accent half'), tx(x0 + 125, 388, w(q[i]), 'bold', 'middle', 24), tx(x0 + 125, 458, i ? t('Tanque direito', 'Right tank') : t('Tanque esquerdo', 'Left tank'), 'dimt', 'middle', 17)]; };
  const pumps: [Light, number, string][] = [['PMP_LF', 10, t('Bomba diant.', 'Front pump')], ['PMP_LR', 145, t('Bomba tras.', 'Rear pump')], ['PMP_RR', 500, t('Bomba tras.', 'Rear pump')], ['PMP_RF', 635, t('Bomba diant.', 'Front pump')]];
  return [cardC('grow', t('Do tanque ao motor', 'From tank to engine'), null, r.pic(
    [0, 1].map((i) => { const c = i ? 625 : 135; return [r.wire(`M${c} 330V62`, psi[i] >= 9), r.node(c - 85, 10, 170, i ? t('Motor direito', 'Right engine') : t('Motor esquerdo', 'Left engine'), a.live.run[i], `${n(psi[i])} psi`)]; }), r.wire('M135 130H625', x), r.node(310, 104, 140, t('Alim. cruzada', 'Crossfeed'), x, r.open(x)),
    pumps.map(([id, px, name]) => r.node(px, 220, 116, name, r.lit(id), r.running(r.lit(id)))), tank(0, 10), tank(1, 500)))];
}

function fuelFigures(r: Reader): Kid[] {
  const { t, w, a } = r, q = r.tanks(), flow = a.flow(), hrs = flow > 50 ? (q[0] + q[1]) / flow : NaN, diff = Math.abs(q[0] - q[1]);
  return [row(t('Total', 'Total'), w(q[0] + q[1])), row(t('Consumo', 'Fuel flow'), `${w(flow)}/h`), row(t('Autonomia assim', 'Endurance as now'), isFinite(hrs) ? a.hm(hrs * 3600) : '---'), row(t('Entre os tanques', 'Tank difference'), h('span', { class: diff > lbOf(200) ? 'warnt' : undefined }, w(diff)))];
}

function hydraulics(r: Reader): Kid[] {
  const { t, n, a } = r, run = a.live.run.some(Boolean);
  const one = (i: 1 | 2): VNode => {
    const g = i === 1, psi = r.L(g ? 'HYD_GRN_PSI' : 'HYD_BLU_PSI'), main = r.L(g ? 'HYD_GRN_MAIN' : 'HYD_BLU_MAIN') > 0, el = r.L(g ? 'HYD_GRN_ELEC' : 'HYD_BLU_ELEC') > 0, res = r.get(`HYDRAULIC RESERVOIR PERCENT:${i}`, 'percent'), known = res > 0 || r.L('HYD_RES_SIM') > 0, mode = [t('Desligada', 'Off'), t('Automática', 'Automatic'), t('Ligada', 'On')][r.sw(`HYD${i}`)] ?? '---', live = psi > 1500;
    return cardC('half' + (g ? '' : ' l'), g ? t('Sistema verde', 'Green system') : t('Sistema azul', 'Blue system'), h('span', { class: live ? 'okt' : run ? 'warnt' : 'dim' }, live ? t('com pressão', 'pressurised') : t('sem pressão', 'no pressure')),
      r.bar(t('Pressão', 'Pressure'), psi, 4000, 'psi', run ? grade(psi, [2700, 3100], [1000, 3800]) : 'ok'), known ? r.bar(t('Reservatório', 'Reservoir'), res, 100, '%', res < 18.6 ? 'warn' : 'ok') : null,
      svg('0 0 360 210', { class: 'elec' }, r.wire('M90 62V120H180V150', main), r.wire('M270 62V120H180V150', el), r.node(10, 10, 160, t('Bomba do motor', 'Engine pump'), main, r.running(main)), r.node(190, 10, 160, t('Bomba elétrica', 'Electric pump'), el, r.running(el)), r.node(100, 150, 160, t('Linha', 'Line'), live, `${n(psi)} psi`)),
      row(t('Chave da bomba elétrica', 'Electric pump switch'), mode), row(t('Leme', 'Rudder'), r.lit(g ? 'RUD_G' : 'RUD_B') ? t('Sem força', 'No power') : t('Com força', 'Powered')), row('Flap', g ? t('Externo e nacele', 'Outboard and nacelle') : t('Interno e nacele', 'Inboard and nacelle')), row(g ? t('Porta da frente', 'Forward door') : t('Freio de estacionamento', 'Parking brake'), live ? t('Com força', 'Powered') : t('Sem força', 'No power')));
  };
  return [h('div.cols.grow', null, one(1), one(2)), small(t('Em automático, a bomba elétrica entra quando a pressão cai abaixo de 1.500 psi.', 'In automatic, the electric pump starts when the pressure falls below 1,500 psi.'))];
}

function air(r: Reader): Kid[] {
  const { t, n } = r, bl = [!r.lit('BCL1'), !r.lit('BCL2')], feed = [bl[0] && r.a.live.run[0], bl[1] && r.a.live.run[1]], x = r.lit('XBLD'), ab = r.L('APU_READY') > 0 && !r.lit('APU_BLD'), left = feed[0] || ab || (x && feed[1]), right = feed[1] || (x && (feed[0] || ab)), pack = [1, 2].map((i) => r.sw(`PACK${i}`) > 0 && !r.lit(i === 1 ? 'PACK1' : 'PACK2')), alt = r.L('CAB_ALT');
  return [cardC('grow', t('Do motor à cabine', 'From engine to cabin'), null, r.pic(
    [0, 1].map((i) => { const c = i ? 625 : 135; return [r.wire(`M${c} 62V110`, feed[i]), r.wire(`M${c} 162V270`, i ? right : left), r.wire(`M${c} 322V400H${i ? 470 : 290}`, pack[i]), r.node(c - 85, 10, 170, i ? t('Motor direito', 'Right engine') : t('Motor esquerdo', 'Left engine'), r.a.live.run[i]), r.node(c - 85, 110, 170, t('Sangria', 'Bleed'), bl[i], r.open(bl[i])), r.node(c - 85, 270, 170, i ? t('Ar-condicionado 2', 'Pack 2') : t('Ar-condicionado 1', 'Pack 1'), pack[i], r.yes(pack[i], ['Ligado', 'Parado'], ['On', 'Stopped']))]; }),
    r.wire('M135 216H625', x && (left || right)), r.node(300, 190, 160, t('Ligação cruzada', 'Crossbleed'), x, r.open(x)), r.wire('M380 62V86H240V216H135', ab), r.node(310, 10, 140, 'APU', ab, r.open(ab)), r.node(290, 374, 180, t('Cabine', 'Cabin'), pack[0] || pack[1], `${n(Math.round(alt / 10) * 10)} ft`)))];
}

function airFigures(r: Reader): Kid[] {
  const { t, n } = r, diff = r.get('PRESSURIZATION PRESSURE DIFFERENTIAL', 'psi'), alt = r.L('CAB_ALT'), mode = [t('Automático', 'Automatic'), t('Manual', 'Manual'), t('Aliviando', 'Dump')][r.sw('PRSYS')] ?? '---';
  return [row(t('Altitude da cabine', 'Cabin altitude'), h('span', { class: alt > 10000 ? 'badt' : undefined }, `${n(Math.round(alt / 10) * 10)} ft`)), row(t('Subida da cabine', 'Cabin rate'), `${n(Math.round(r.get('PRESSURIZATION CABIN ALTITUDE RATE', 'feet per minute') / 10) * 10)} ft/min`), row(t('Diferença de pressão', 'Pressure difference'), h('span', { class: diff > 7.2 ? 'warnt' : undefined }, `${n(diff, 1)} / ${n(7, 1)} psi`)), row(t('Controle', 'Control'), mode)];
}

function ice(r: Reader): Kid[] {
  const { t, n } = r, on = r.sw('LETMR') !== 1, stage = r.L('BOOT_STAGE'), full = r.lit('LE4'), prop = r.sw('PRTMR') !== 1, step = r.L('PROP_ICE_STEP'), pct = r.get('STRUCTURAL ICE PCT', 'percent'), tat = r.get('TOTAL AIR TEMPERATURE', 'celsius'), probes = ['PIT1', 'PIT2', 'PITX', 'SLIP', 'AOA1', 'AOA2', 'TAT'].filter((k) => r.sw(k) > 0).length;
  // leading edges in the order they inflate: outer wings, middle wings, inner wings with the inner tailplane, outer tailplane with the fin
  const BOOT: [number, string][] = [[1, 'M22 312L80 303M438 312L380 303'], [2, 'M88 301L140 293M372 301L320 293'], [3, 'M148 292L205 283M312 292L255 283M224 524L198 531M236 524L262 531'], [4, 'M192 532L160 540M268 532L300 540M230 500V518']], both = r.sw('WSH1') + r.sw('WSH2');
  const seen = (v: boolean, off: string): string => (v ? t('Ligado', 'On') : off), no = t('Desligado', 'Off'), inl = (i: 1 | 2): string => (r.sw(`INL${i}`) <= 0 ? no : r.lit(i === 1 ? 'INL_N1' : 'INL_N2') ? t('Normal', 'Normal') : t('Sem ar bastante', 'Not enough air'));
  return [h('div.cols.grow', null, cardC('grow', t('Onde está degelando agora', 'What is deicing now'), null, svg('10 80 440 490', { class: 'elec' }, h('path', { class: 'plane', d: 'M208 282L22 312V336L208 350ZM252 282L438 312V336L252 350ZM118 236q14 -26 28 0V372q-14 26 -28 0ZM314 236q14 -26 28 0V372q-14 26 -28 0ZM230 522L302 540V562L230 556L158 562V540Z' }), h('path', { class: 'plane', d: 'M230 90C246 90 254 128 254 160V430C254 480 240 530 234 556H226C220 530 206 480 206 430V160C206 128 214 90 230 90Z' }),
    BOOT.map(([k, d]) => p(d, stage === k ? 's-mag thick' : on && full ? 's-ok thick' : 's-muted thick')), p('M88 232H176', prop && (step === 1 || step === 3) ? 's-mag thick' : prop ? 's-ok thick' : 's-muted thick'), p('M284 232H372', prop && (step === 2 || step === 4) ? 's-mag thick' : prop ? 's-ok thick' : 's-muted thick'), p('M215 140Q230 122 245 140', both > 0 ? 's-ok thick' : 's-muted thick'))),
  cardC('w330', t('Chaves', 'Switches'), null, row(t('Botas das asas', 'Wing boots'), on ? (r.sw('LEHVY') > 0 ? t('Gelo forte', 'Heavy') : t('Gelo leve', 'Light')) : no), row(t('Hélices', 'Propellers'), prop ? (r.sw('PRCOLD') > 0 ? t('Frio', 'Cold') : t('Normal', 'Normal')) : no), row(t('Entrada motor esq.', 'Left inlet'), inl(1)), row(t('Entrada motor dir.', 'Right inlet'), inl(2)), row(t('Para-brisas', 'Windshields'), both > 1 ? t('Os dois', 'Both') : seen(both > 0, no)), row(t('Sondas aquecidas', 'Heated probes'), t(`${probes} de 7`, `${probes} of 7`)), row(t('Detector', 'Detector'), r.L('ICE_COND') > 0 ? t('Gelo', 'Ice') : t('Sem gelo', 'No ice')), row(t('Gelo na estrutura', 'Ice on the airframe'), `${n(pct)} %`), row(t('Temperatura total', 'Total temperature'), `${n(tat)} °C`))),
  small(t('Verde: ligado. Rosa: inflando ou aquecendo agora. Cinza: desligado.', 'Green: on. Pink: inflating or heating now. Grey: off.'))];
}

function gear(r: Reader): Kid[] {
  const { t, n } = r, leg = (k: string): number => r.get(`GEAR ${k} POSITION`, 'percent'), say = (v: number): string => (v > 99 ? t('Embaixo', 'Down') : v < 1 ? t('Recolhido', 'Up') : t('Em movimento', 'Moving')), st = (v: number): State => (v > 99 ? 'green' : v < 1 ? 'grey' : 'amber'), down = r.on('GEAR HANDLE POSITION'), L = leg('LEFT'), C = leg('CENTER'), R = leg('RIGHT');
  const brake = (k: string): number => r.get(`BRAKE ${k} POSITION`, 'percent'), park = r.on('BRAKE PARKING POSITION'), skid = (k: string): string => r.onOff(r.sw(k) > 0);
  return [cardC('grow', t('Trem de pouso', 'Landing gear'), h('span.dim', null, t(`Alavanca ${down ? 'embaixo' : 'em cima'}`, `Lever ${down ? 'down' : 'up'}`)), svg('0 0 760 300', { class: 'elec' }, r.wire('M380 72V150H150V200', L > 99), r.wire('M380 72V150H610V200', R > 99), r.node(290, 20, 180, t('Nariz', 'Nose'), st(C), say(C)), r.node(60, 200, 180, t('Esquerdo', 'Left'), st(L), say(L)), r.node(520, 200, 180, t('Direito', 'Right'), st(R), say(R)))),
  h('div.cols', null, cardC('half', t('Freios', 'Brakes'), null, r.bar(t('Esquerdo', 'Left'), brake('LEFT'), 100, '%', 'ok'), r.bar(t('Direito', 'Right'), brake('RIGHT'), 100, '%', 'ok'), row(t('Estacionamento', 'Parking'), park ? t('Puxado', 'Set') : t('Solto', 'Off'))),
    cardC('half l', t('Limites e antiderrapante', 'Limits and anti-skid'), null, row(t('Antiderrapante externo', 'Outboard anti-skid'), skid('ASK_O')), row(t('Antiderrapante interno', 'Inboard anti-skid'), skid('ASK_I')), row(t('Máxima com trem', 'Highest speed, gear'), `${n(200)} kt`)))];
}

function controls(r: Reader): Kid[] {
  const { t, n } = r, now = [r.L('FLP_O'), r.L('FLP_N'), r.L('FLP_I')], idx = r.get('FLAPS HANDLE INDEX'), want = [0, 15, 25, 45][Math.round(idx)] ?? 0, vfe: Record<number, number> = { 15: 200, 25: 150, 45: 135 }, trim = (k: string): number => r.get(`${k} TRIM PCT`, 'percent');
  const flap = (name: string, v: number): VNode => r.bar(name, v, 45, '°', Math.abs(v - want) > 1 ? 'warn' : 'ok'), tr = (name: string, v: number, neg: string, pos: string): VNode => h('div.gauge', null, h('span.dim', null, name), h('div.track', null, h('div.mid', { style: `left:${(50 + Math.max(-48, Math.min(48, v / 2))).toFixed(0)}%` })), h('span.mono', null, Math.abs(v) < 0.5 ? '0 %' : `${n(Math.abs(v))} % ${v < 0 ? neg : pos}`));
  return [cardC('', 'Flap', h('span.dim', null, t(`Alavanca em ${want}°`, `Lever at ${want}°`) + (vfe[want] ? t(`, até ${vfe[want]} kt`, `, ${vfe[want]} kt at most`) : '')), flap(t('Externo', 'Outboard'), now[0]), flap(t('Nacele', 'Nacelle'), now[1]), flap(t('Interno', 'Inboard'), now[2])),
    cardC('', t('Compensadores', 'Trims'), null, tr(t('Profundor', 'Elevator'), trim('ELEVATOR'), t('picar', 'down'), t('cabrar', 'up')), tr(t('Aileron', 'Aileron'), trim('AILERON'), t('esq.', 'left'), t('dir.', 'right')), tr(t('Leme', 'Rudder'), trim('RUDDER'), t('esq.', 'left'), t('dir.', 'right'))),
    cardC('grow', t('Estado', 'State'), null, h('div.cols', null, h('div.half', null, row(t('Trava de rajada', 'Gust lock'), h('span', { class: r.L('GUST_LOCK') > 0 ? 'warnt' : undefined }, r.L('GUST_LOCK') > 0 ? t('Travada', 'Locked') : t('Solta', 'Free'))), row(t('Piloto automático', 'Autopilot'), r.onOff(r.on('AUTOPILOT MASTER'))), row('Yaw damper', r.onOff(r.on('AUTOPILOT YAW DAMPER')))),
      h('div.half.l', null, row(t('Aviso de estol', 'Stall warning'), [1, 2].every((i) => r.sw(`STLS${i}`) <= 0) ? t('Os dois ligados', 'Both on') : t('Desligado', 'Off')), row(t('Ailerons', 'Ailerons'), r.L('AIL_DISC') > 0 ? t('Separados', 'Disconnected') : t('Juntos', 'Joined')), row(t('Profundores', 'Elevators'), r.L('ELEV_DISC') > 0 ? t('Separados', 'Disconnected') : t('Juntos', 'Joined')))))];
}

const TABS: Tab[] = [
  { id: 'eng', pt: 'Motores', en: 'Engines', table: 'eng', draw: engines, watch: sides((i, pt, en) => [[`EEC${i}` as Light, `EEC ${pt} em manual`, `${en} EEC in manual`]]) },
  { id: 'elec', pt: 'Elétrico', en: 'Electrics', table: 'bus', draw: electrics, side: electricFigures, watch: [['GEN1', 'Gerador 1 fora', 'Generator 1 off'], ['GEN2', 'Gerador 2 fora', 'Generator 2 off'], ['AUXG1', 'Gerador auxiliar 1 fora', 'Aux generator 1 off'], ['AUXG2', 'Gerador auxiliar 2 fora', 'Aux generator 2 off'], ['BATT', 'Bateria fora', 'Battery off'], ['CBUS', 'Barra Central sem energia', 'Central bus dead'], ['BUS1', 'Barra DC 1 sem energia', 'DC bus 1 dead'], ['BUS2', 'Barra DC 2 sem energia', 'DC bus 2 dead'], ['EMBUS', 'Emergência sem energia', 'Emergency bus dead'], ['XFER', 'Emergência só na bateria', 'Emergency on battery only'], ['INV1', 'Inversor 1 parado', 'Inverter 1 off'], ['INV2', 'Inversor 2 parado', 'Inverter 2 off']] },
  { id: 'apu', pt: 'APU', en: 'APU', table: 'sta', draw: apu, watch: [['APU_FIRE', 'Fogo na APU', 'APU fire'], ['APU_DUCT', 'Vazamento de ar quente', 'Hot air leak'], ['APU_OIL', 'Óleo com pressão baixa', 'Low oil pressure'], ['APU_FUEL', 'Combustível com pressão baixa', 'Low fuel pressure'], ['APU_GEN', 'Gerador fora', 'Generator off'], ['APU_DET', 'Detector de fogo parado', 'Fire detector off'], ['APU_BTL', 'Extintor usado', 'Bottle used']] },
  { id: 'fuel', pt: 'Combustível', en: 'Fuel', table: 'stk', draw: fuel, side: fuelFigures, watch: sides((i, pt, en) => [[`FPRS${i}` as Light, `Pressão baixa, motor ${pt}`, `Low pressure, ${en} engine`], [`FILT${i}` as Light, `Filtro sujo, motor ${pt}`, `Filter blocked, ${en} engine`], [`FTMP${i}` as Light, `Combustível frio, ${pt}`, `Cold fuel, ${en}`]]) },
  { id: 'hyd', pt: 'Hidráulico', en: 'Hydraulics', table: 'eng', draw: hydraulics, watch: ([[1, 'verde', 'green'], [2, 'azul', 'blue']] as const).reduce<Watch[]>((o, [i, pt, en]) => [...o, [`HY${i}_MP` as Light, `Bomba do motor, ${pt}`, `Engine pump, ${en}`], [`HY${i}_LP` as Light, `Reservatório sem ar, ${pt}`, `No reservoir air, ${en}`], [`HY${i}_LL` as Light, `Nível baixo, ${pt}`, `Low level, ${en}`], [`HY${i}_OH` as Light, `Fluido quente, ${pt}`, `Hot fluid, ${en}`], [`HY${i}_FL` as Light, `Filtro sujo, ${pt}`, `Filter blocked, ${en}`]], []) },
  { id: 'air', pt: 'Ar e cabine', en: 'Air, cabin', table: 'prs', draw: air, side: airFigures, watch: sides((i, pt, en) => [[`DLK${i}` as Light, `Vazamento de ar, ${pt}`, `Air leak, ${en}`], [`BOH${i}` as Light, `Sangria quente, ${pt}`, `Bleed too hot, ${en}`], [`PACK${i}` as Light, `Ar-condicionado ${i} parado`, `Pack ${i} failed`], [`DOH${i}` as Light, `Duto quente, ${pt}`, `Duct too hot, ${en}`]]) },
  { id: 'ice', pt: 'Gelo', en: 'Ice', table: 'ice', draw: ice, watch: [['ICE_INOP', 'Detector de gelo parado', 'Ice detector off'], ['PRP_L', 'Hélice esquerda sem degelo', 'Left propeller not deicing'], ['PRP_R', 'Hélice direita sem degelo', 'Right propeller not deicing'], ['LE6', 'Botas sem ar bastante', 'Boots short of air'], ['INL_F1', 'Entrada esquerda sem ar', 'Left inlet short of air'], ['INL_F2', 'Entrada direita sem ar', 'Right inlet short of air'], ['WS_F1', 'Para-brisa esquerdo parado', 'Left windshield failed'], ['WS_F2', 'Para-brisa direito parado', 'Right windshield failed'], ['PIT1', 'Pitot 1 sem aquecimento', 'Pitot 1 not heated'], ['PIT2', 'Pitot 2 sem aquecimento', 'Pitot 2 not heated']] },
  { id: 'gear', pt: 'Trem', en: 'Gear', table: 'sta', draw: gear, watch: [['ASK_O', 'Antiderrapante externo desligado', 'Outboard anti-skid off'], ['ASK_I', 'Antiderrapante interno desligado', 'Inboard anti-skid off'], ['PARK_LP', 'Freio de estacionamento sem pressão', 'Parking brake without pressure'], ['DR_FWD', 'Porta da frente aberta', 'Forward door open'], ['DR_CRG', 'Bagageiro aberto', 'Hold open']] },
  { id: 'ctl', pt: 'Comandos', en: 'Controls', table: 'spd', draw: controls, watch: [['RUD_G', 'Leme, verde sem força', 'Rudder, green off'], ['RUD_B', 'Leme, azul sem força', 'Rudder, blue off'], ['RUD_OB', 'Leme com força demais', 'Rudder overboost'], ['FLP_ASY', 'Flap assimétrico', 'Flap asymmetry'], ['FLP_CTL', 'Falha no controle do flap', 'Flap control fault'], ['FLP_DIS', 'Flap fora do pedido', 'Flap disagreement']] },
];
export const SYSTEMS = TABS.map((q) => q.id);
const RED = RULES.APU_FIRE[1];

/** The aircraft's systems as they are, one to a tab, with the lights of the overhead that belong to each. */
export function sys(a: App): VNode {
  const { t } = a, r = new Reader(a), cur = TABS.find((q) => q.id === a.sysTab) ?? TABS[0], lit = (q: Tab): Watch[] => q.watch.filter(([id]) => r.lit(id)), busy = a.live.run.some(Boolean) || !a.live.ground;
  const mine = lit(cur), most = cur.side ? 5 : 11, quiet = !a.live.run.some(Boolean) && a.live.ground;
  return h('div.page', null, title(t('Sistemas', 'Systems'), cur.table ? btn(t('Abrir a tabela', 'Open the table'), () => { a.table = cur.table as string; a.go('tables'); }) : null),
    h('div.seg.tabs', null, TABS.map((q) => { const w = q.id === cur.id ? [] : lit(q), red = w.some(([id]) => RULES[id][1] === RED); return btn([red || (busy && w.length) ? h('i.dot', { class: red ? 'bad' : 'warn' }) : null, h('span', null, t(q.pt, q.en))], () => { a.sysTab = q.id; }, { on: q.id === cur.id }); })),
    h('div.cols.whole', { key: cur.id }, h('div.stack.grow', null, cur.draw(r)), h('div.stack.' + (cur.side ? 'w330' : 'w300'), null, cur.side ? card(null, null, cur.side(r)) : null, cardC('grow', t('Pede atenção', 'Needs attention'), null, mine.length ? mine.slice(0, most).map(([id, pt, en]) => h('div.lamp', null, h('i.dot', { class: RULES[id][1] === RED ? 'bad' : 'warn' }), h('span', null, t(pt, en)))) : h('p.okt', null, t('Nada neste sistema.', 'Nothing in this system.')), mine.length > most ? small(t(`E mais ${mine.length - most}.`, `And ${mine.length - most} more.`)) : null, h('span.grow', null),
      quiet && mine.length ? small(t('Normal com os motores parados.', 'Normal with the engines stopped.')) : null))));
}
