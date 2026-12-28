import { App } from '../app';
import { ChartGroup } from '../services';
import { h, VNode } from '../vdom';
import { btn, p, PLANE, seg, small, svg } from '../ui';

const VIEW = { w: 815, h: 588 }, FULL = { w: 1135, h: 640 };

/** The open chart: moved with a drag, enlarged with the wheel or the buttons, drawn on when asked, with the aircraft where the chart has a position. */
function sheet(a: App): VNode {
  const { t } = a, c = a.ch, v = c.full ? FULL : VIEW, pg = c.pages[c.page], st = `width:${v.w}px;height:${v.h}px`;
  if (c.map) {
    a.sv.map.size(v.w, v.h); a.sv.map.range(c.nm); a.sv.map.route(a.points());
    return h('div.sheetbox', { style: st, key: 'map', wheel: (d: 1 | -1) => zoom(a, d) }, h('div.mapbox', { style: st, host: (el: HTMLElement) => a.sv.map.attach(el) }));
  }
  const say = c.state === 'busy' ? t('Buscando as cartas...', 'Fetching the charts...') : c.state === 'none' ? t(`${c.from} não tem cartas de ${c.apt}. Tente a outra fonte.`, `${c.from} has no charts for ${c.apt}. Try the other source.`) : c.state === 'fail' ? t('O simulador não respondeu.', 'The sim did not answer.') : !c.open ? t('Escolha uma carta na lista.', 'Choose a chart from the list.') : !c.src ? t('Abrindo a carta...', 'Opening the chart...') : '';
  if (!pg || !c.src) return h('div.sheetbox', { style: st, key: 'none' }, h('div.empty', null, h('p.dim', null, say)));
  const fit = Math.min(v.w / pg.w, v.h / pg.h), k = fit * c.zoom, w = pg.w * k, ht = pg.h * k, fix = pg.place(a.live.lat, a.live.lon, a.live.hdg);
  if (c.follow && fix) { c.x = w / 2 - fix.x * k; c.y = ht / 2 - fix.y * k; }
  const mx = Math.max(0, (w - v.w) / 2), my = Math.max(0, (ht - v.h) / 2); c.x = Math.max(-mx, Math.min(mx, c.x)); c.y = Math.max(-my, Math.min(my, c.y));
  const left = (v.w - w) / 2 + c.x, top = (v.h - ht) / 2 + c.y, key = `${c.open?.guid}/${c.page}`, ink = a.ink[key] ?? [];
  const drag = (x: number, y: number, f: 'down' | 'move' | 'up', dx: number, dy: number): void => {
    if (!c.draw) { if (f === 'move') { c.x += dx; c.y += dy; c.follow = false; } return; }
    const at: [number, number] = [(x * v.w - left) / w, (y * v.h - top) / ht];
    if (f === 'down') a.ink[key] = [...ink, [at]]; else if (f === 'move') { const l = a.ink[key]; l?.[l.length - 1].push(at); }
  };
  return h('div.sheetbox', { style: st, key: 'chart', drag, wheel: (d) => zoom(a, d) },
    h('img', { src: c.src, style: `left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${w.toFixed(1)}px;height:${ht.toFixed(1)}px` }),
    svg(`0 0 ${v.w} ${v.h}`, { style: st }, ink.map((l) => p('M' + l.map(([x, y]) => `${(left + x * w).toFixed(1)} ${(top + y * ht).toFixed(1)}`).join('L'), 's-ink')),
      fix ? p(PLANE, 'own', { transform: `translate(${(left + fix.x * k).toFixed(1)} ${(top + fix.y * k).toFixed(1)}) rotate(${fix.deg.toFixed(0)}) scale(1.6)` }) : null),
    !pg.hasPlace ? h('div.hint', null, t('Esta carta não tem posição', 'This chart carries no position')) : !fix ? h('div.hint', null, t('O avião está fora desta carta', 'The aircraft is off this chart')) : null);
}
function zoom(a: App, d: 1 | -1): void { const c = a.ch; if (c.map) { const R = [2, 5, 10, 20, 40, 80, 160], i = R.indexOf(c.nm) - d; c.nm = R[Math.max(0, Math.min(R.length - 1, i))]; return; } const z = Math.max(1, Math.min(6, c.zoom * (d > 0 ? 1.3 : 1 / 1.3))); c.x *= z / c.zoom; c.y *= z / c.zoom; c.zoom = z; }

export function charts(a: App): VNode {
  const { t } = a, c = a.ch, G: [ChartGroup, string][] = [['apt', t('Aeroporto', 'Airport')], ['dep', t('Saída', 'Departure')], ['arr', t('Chegada', 'Arrival')], ['app', t('Aproxim.', 'Approach')]];
  const all = c.list.filter((x) => x.group === c.group), N = 5, near = [a.orig, a.dest, a.altn].filter((x) => x).map((x) => x!.id).filter((x, i, l) => l.indexOf(x) === i), key = `${c.open?.guid}/${c.page}`;
  const bar = h('div.bar', null, btn(c.full ? t('Sair da tela cheia', 'Leave full screen') : t('Tela cheia', 'Full screen'), () => { c.full = !c.full; }, { on: c.full }), btn(t('Mapa', 'Map'), () => { c.map = !c.map; }, { on: c.map }),
    !c.map ? [btn(t('Seguir', 'Follow'), () => { c.follow = !c.follow; if (c.follow && c.zoom < 1.5) c.zoom = 2; }, { on: c.follow }), btn(t('Rabiscar', 'Draw'), () => { c.draw = !c.draw; }, { on: c.draw }), a.ink[key]?.length ? btn(t('Apagar', 'Erase'), () => { delete a.ink[key]; }) : null] : null,
    btn('-', () => zoom(a, -1), { cls: 'sq' }), btn('+', () => zoom(a, 1), { cls: 'sq' }), c.map ? h('span.mono.dim', null, `${c.nm} NM`) : null,
    c.pages.length > 1 && !c.map ? btn(`${t('Pág.', 'Page')} ${c.page + 1}/${c.pages.length}`, () => a.showPage((c.page + 1) % c.pages.length)) : null, h('span.grow', null),
    c.open && !c.map ? btn(a.pinned() ? t('Soltar', 'Unpin') : t('Fixar', 'Pin'), () => a.pin(), { main: !a.pinned() }) : null);
  if (c.full) return h('div.page', null, sheet(a), bar);
  return h('div.page', null, h('div.cols.whole', null, h('div.stack.w300', null,
    h('div.seg.three', null, near.map((id) => btn(id, () => void a.openAirport(id), { on: id === c.apt })), !near.includes(c.apt) && c.apt ? btn(c.apt, undefined, { on: true }) : null,
      btn(t('Outro', 'Other'), () => { a.keys = { title: t('Aeroporto (ICAO)', 'Airport (ICAO)'), value: '', num: false, done: (v) => { if (/^[A-Za-z0-9]{3,4}$/.test(v.trim())) void a.openAirport(v.trim().toUpperCase()); } }; })),
    seg(G, c.group, (g) => { c.group = g; c.first = 0; }, 'two'),
    h('div.card.grow.list', null, all.slice(c.first, c.first + N).map((x) => btn(x.name, () => void a.openChart(x), { on: x.guid === c.open?.guid, cls: 'line' })), !all.length && c.state === 'ok' ? small(t('Nenhuma carta neste grupo.', 'No charts in this group.')) : null,
      all.length > N ? btn(`${Math.floor(c.first / N) + 1}/${Math.ceil(all.length / N)}  ${t('mais', 'more')}`, () => { c.first = c.first + N >= all.length ? 0 : c.first + N; }, { cls: 'line more' }) : null,
      h('div.pins', null, h('h2', null, t('Fixadas', 'Pinned')), a.pins.length ? a.pins.slice(-4).map((q) => btn(`${q.apt}  ${q.c.name}`, () => { if (c.apt !== q.apt) void a.openAirport(q.apt).then(() => a.openChart(q.c)); else void a.openChart(q.c); }, { cls: 'line', on: q.c.guid === c.open?.guid })) : small(t('Abra uma carta e toque em Fixar.', 'Open a chart and tap Pin.')))),
    seg([['LIDO', 'LIDO'], ['FAA', t('FAA (EUA)', 'FAA (US)')]], c.from, (f) => { c.from = f; void a.openAirport(c.apt); }, 'two')),
    h('div.grow.stack', null, sheet(a), bar)));
}
