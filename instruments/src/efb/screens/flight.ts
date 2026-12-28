import { App } from '../app';
import { gc } from '../calc';
import { h, VNode } from '../vdom';
import { btn, card, cardC, p, PLANE, row, small, svg, title, tx } from '../ui';

/** Altitudes of the plan against distance: from the navlog when it has them, else climb, cruise and the 3:1 descent. */
function profile(a: App): { x: number; y: number; name: string }[] {
  const o = a.ofp, e0 = a.orig?.elev ?? 0, e1 = a.dest?.elev ?? 0; if (!o) return [];
  const f = o.fixes, out = [{ x: 0, y: e0, name: '' }]; let d = 0;
  if (f.length > 2 && f.some((q) => q.nm > 0)) { f.forEach((q, i) => { d += q.nm; out.push({ x: d, y: i === f.length - 1 ? e1 : q.alt, name: q.ident }); }); return out; }
  const n = Math.max(20, o.nm || 100), up = Math.min(n * 0.35, ((o.cruise - e0) / 1000) * 2.6), dn = Math.min(n * 0.4, ((o.cruise - e1) / 1000) * 3 + 5);
  return [...out, { x: up, y: o.cruise, name: 'TOC' }, { x: n - dn, y: o.cruise, name: 'TOD' }, { x: n, y: e1, name: '' }];
}

function chart(a: App): VNode {
  const pr = profile(a), len = pr.length ? pr[pr.length - 1].x : 1, top = Math.max(10000, ...pr.map((q) => q.y)), X = (d: number): number => 40 + (d / len) * 1040, Y = (ft: number): number => 180 - (Math.max(0, ft) / top) * 140;
  const tod = a.tod(), left = a.toDest(), l = a.live, crz = a.cruise(), flying = !l.ground, at = Math.max(0, Math.min(len, len - (left < 0 ? len : left)));
  const mark = pr.filter((q) => q.name === 'TOC'), marks: VNode[] = []; let lastX = -99;
  for (const q of pr) if (q.name && q.name !== 'TOC' && q.name !== 'TOD' && X(q.x) - lastX > 64 && X(q.x) < 1010 && X(q.x) > 110) { lastX = X(q.x); marks.push(p(`M${lastX.toFixed(0)} 180V186`, 's-muted'), tx(lastX, 204, q.name, 'dimt', 'middle', 15)); }
  return svg('0 0 1120 216', { class: 'prof' }, p('M40 40H1080M40 110H1080M40 180H1080', 's-line'), p('M' + pr.map((q) => `${X(q.x).toFixed(1)} ${Y(q.y).toFixed(1)}`).join('L'), 's-accent'),
    tod && len > tod ? [p(`M${X(len - tod).toFixed(0)} 30V180`, 's-mag dash2'), tx(X(len - tod) - 8, 150, a.t(`Descida, ${a.n(tod)} NM antes`, `Descent, ${a.n(tod)} NM before`), '', 'end', 17)] : null,
    mark.length ? tx(X(mark[0].x) + 8, 66, a.t('Fim da subida', 'Top of climb'), '', 'start', 17) : null, marks,
    p(PLANE, 'f-ink', { transform: `translate(${X(flying ? at : 0).toFixed(1)} ${Y(flying ? l.alt : a.orig?.elev ?? 0).toFixed(1)}) rotate(90)` }),
    tx(40, 204, a.orig ? a.orig.id : '', 'bold', 'start', 17), tx(1080, 204, a.dest ? a.dest.id : '', 'bold', 'end', 17), tx(560, 30, crz ? `FL${a.n(crz / 100)}` : '', '', 'middle', 17));
}

/** The operational flight plan, page by page, dragged like paper. */
function ofpView(a: App): VNode {
  const pg = a.ofp?.pages ?? [], i = a.ofpPage, q = pg[i];
  const turn = (k: number): void => { if (pg[i + k]) { a.ofpPage = i + k; a.ofpScroll = 0; } }, max = q ? Math.max(0, q.text.split('\n').length * 19 - 520) + q.images.length * 640 : 0, roll = (d: number): void => { a.ofpScroll = Math.max(0, Math.min(max, a.ofpScroll + d)); };
  return h('div.page', null, title('OFP', btn('<', () => turn(-1), { off: !pg[i - 1] }), h('span.mono', null, `${i + 1} / ${pg.length}`), btn('>', () => turn(1), { off: !pg[i + 1] }), btn(a.t('Fechar', 'Close'), () => { a.ofpPage = -1; }, { main: true })),
    h('div.paper', { key: 'p' + i, drag: (_x, _y, _f, _dx, dy) => roll(-dy), wheel: (d) => roll(-d * 90) }, h('div.sheet', { style: `transform:translateY(${-Math.round(a.ofpScroll)}px)` }, h('pre', null, q?.text ?? ''), (q?.images ?? []).map((s) => h('img', { src: s })))));
}

export function flight(a: App): VNode {
  if (a.ofpPage >= 0) return ofpView(a);
  const { t, n, w } = a, o = a.ofp, l = a.live;
  if (!o) return h('div.page', null, title(t('Voo', 'Flight')), h('div.empty', null, h('h2', null, t('Nenhum plano carregado', 'No plan loaded')), h('p.dim', null, t('Traga o voo do SimBrief ou leia a rota planejada no mapa do simulador.', 'Bring the flight from SimBrief, or read the route planned on the sim map.')),
    h('div.seg.mid', null, btn(a.ofpBusy ? t('Buscando...', 'Fetching...') : t('Importar do SimBrief', 'Import from SimBrief'), () => a.importOfp(), { main: true }), btn(t('Ler rota do simulador', "Read the sim's route"), () => a.importSim()))));
  const left = a.toDest(), flow = a.flow(), hrs = l.gs > 60 && left > 0 ? left / l.gs : NaN, est = l.fuel - hrs * flow, f = o.fixes, mid = f.filter((q) => q.windKt > 0 && q.alt > o.cruise * 0.8);
  const wind = mid.length ? mid[Math.floor(mid.length / 2)] : null, name = (id: string, s: string): string => s || id;
  // on the way: the time and fuel the plan had at the last point passed
  let ahead = ''; if (!l.ground && f.length > 2 && f.some((q) => q.sec > 0)) { const tot = f.reduce((s, q) => s + q.nm, 0), gone = tot - left; let d = 0, k = 0; while (k < f.length - 1 && d + f[k].nm < gone) d += f[k++].nm; const q = f[Math.max(0, k - 1)], df = l.fuel - q.fuel; ahead = `${df >= 0 ? '+' : ''}${w(df)} (${q.ident})`; }
  const st = { no: t('O tablet preenche o FMC da cabine. Confira a rota nele antes de voar.', "The tablet fills in the cockpit's FMC. Check the route there before you fly it."), wait: t('Esperando o FMC...', 'Waiting for the FMC...'),
    ok: t('O FMC recebeu a rota inteira.', 'The FMC has the whole route.'), part: t(`Não existe no banco do simulador: ${a.missing.join(', ')}. O resto foi carregado.`, `Not in the sim's database: ${a.missing.join(', ')}. The rest was loaded.`), mute: t('O FMC não respondeu. Ele precisa de energia.', 'The FMC did not answer. It needs power.') }[a.sent];
  const rw = (which: 'dep' | 'arr'): string => a.runway(which)?.id ?? '--', turnRw = (which: 'dep' | 'arr') => (): void => { const ap = which === 'dep' ? a.orig : a.dest, all = ap?.runways ?? []; if (!all.length) return; const nx = all[(all.findIndex((r) => r.id === rw(which)) + 1) % all.length].id; if (which === 'dep') a.rwyDep = nx; else a.rwyArr = nx; };
  return h('div.page', null, title(`${name(o.orig, a.orig?.name || o.origName)} ${t('a', 'to')} ${name(o.dest, a.dest?.name || o.destName)}`, btn(t('Ler do simulador', 'Read from sim'), () => a.importSim()), btn(a.ofpBusy ? t('Buscando...', 'Fetching...') : t('Atualizar SimBrief', 'Update SimBrief'), () => a.importOfp())),
    card(t('Perfil do voo', 'Flight profile'), h('span.dim', null, l.ground ? `${n(o.nm)} NM, ${a.hm(o.ete)}` : left > 0 ? t(`Faltam ${n(left)} NM, ${isFinite(hrs) ? a.hm(hrs * 3600) : '--:--'}`, `${n(left)} NM, ${isFinite(hrs) ? a.hm(hrs * 3600) : '--:--'} to go`) : ''), chart(a)),
    h('div.cols.top16', null, cardC('grow', t('Plano', 'Plan'), o.pages.length ? btn(t('Abrir o OFP completo', 'Open the whole OFP'), () => { a.ofpPage = 0; a.ofpScroll = 0; }) : null, h('div.cols', null,
      h('div.half', null, row(t('Voo', 'Flight'), o.flight || '---'), row(t('Alternativa', 'Alternate'), o.altn || '---'), row('SID', o.sid || '---'), row('STAR', o.star || '---'), row(t('Vento em rota', 'Wind on the way'), wind ? `${String(wind.windDir).padStart(3, '0')}/${wind.windKt}` : '---')),
      h('div.half.l', null, row(t('Bloco', 'Block fuel'), o.block ? w(o.block) : '---'), row(t('Viagem', 'Trip fuel'), o.trip ? w(o.trip) : '---'), row(t('Reserva', 'Reserve'), o.reserve ? w(o.reserve) : '---'), row(t('Decolagem', 'Takeoff weight'), o.tow ? w(o.tow) : '---'),
        l.ground ? row(t('Passageiros', 'Passengers'), o.pax || '---') : row(ahead ? t('Contra o plano', 'Against the plan') : t('No destino', 'At destination'), ahead || (isFinite(est) ? w(est) : '---'))))),
      cardC('w400', t('Mandar para o avião', 'Send to the aircraft'), null, h('div.seg.wide', null, btn(`${o.orig} ${rw('dep')}`, turnRw('dep')), btn(`${o.dest} ${rw('arr')}`, turnRw('arr'))),
        btn(a.sent === 'ok' || a.sent === 'part' ? t('Mandar de novo ao FMC', 'Send to the FMC again') : t('Mandar a rota ao FMC', 'Send the route to the FMC'), () => a.sendRoute(), { main: true, cls: 'full' }), small(st, a.sent === 'part' || a.sent === 'mute' ? 'warnt' : ''))));
}

/** Distance between two known airports, for the range table. */
export const direct = (a: App): number => (a.orig && a.dest ? gc(a.orig, a.dest).nm : 0);
