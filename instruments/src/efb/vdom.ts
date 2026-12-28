/**
 * A page as a tree of plain objects, laid over the DOM with the fewest changes: the tablet draws itself anew several times a second and the sim repaints
 * only what changed. Taps, drags and the wheel are handled once, at the root (in the sim a click on the 3D screen comes as mouse events).
 */
export interface Handlers {
  tap?: () => void;
  /** Position within the element, 0..1, while the button is down. */
  drag?: (x: number, y: number, phase: 'down' | 'move' | 'up', dx: number, dy: number) => void;
  wheel?: (dir: 1 | -1, x: number, y: number) => void;
}
export interface VNode { tag: string; attrs: Record<string, string>; on: Handlers; kids: VNode[]; text?: string; /** Elements the page does not own (the sim's map) are put here once. */ host?: (el: HTMLElement) => void }
export type Kid = VNode | string | number | null | undefined | false | Kid[];
type Attrs = Record<string, unknown> & Handlers & { host?: (el: HTMLElement) => void };

const flat = (kids: Kid[], out: VNode[]): VNode[] => {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) flat(k, out);
    else if (typeof k === 'object') out.push(k);
    else out.push({ tag: '#', attrs: {}, on: {}, kids: [], text: String(k) });
  }
  return out;
};

/** `h('div.card.wide', { style, tap }, ...)`: classes may follow the tag; attributes that are false or undefined are left out. */
export function h(sel: string, a: Attrs | null, ...kids: Kid[]): VNode {
  const [tag, ...cls] = sel.split('.'), attrs: Record<string, string> = {}, on: Handlers = {};
  let host: VNode['host'];
  if (a) for (const k of Object.keys(a)) {
    const v = a[k];
    if (v === undefined || v === null || v === false) continue;
    if (k === 'tap' || k === 'drag' || k === 'wheel') (on as Record<string, unknown>)[k] = v;
    else if (k === 'host') host = v as VNode['host'];
    else if (k === 'class') cls.push(String(v));
    else attrs[k] = v === true ? '' : String(v);
  }
  if (on.tap) cls.push('tap');
  if (cls.length) attrs.class = cls.join(' ');
  return { tag, attrs, on, kids: flat(kids, []), host };
}

const SVG = 'http://www.w3.org/2000/svg';
type Live = (HTMLElement | SVGElement | Text) & { v?: VNode };

function create(v: VNode, svg: boolean): Live {
  if (v.tag === '#') { const t = document.createTextNode(v.text ?? '') as Live; t.v = v; return t; }
  const s = svg || v.tag === 'svg', el = (s ? document.createElementNS(SVG, v.tag) : document.createElement(v.tag)) as Live & Element;
  for (const k of Object.keys(v.attrs)) el.setAttribute(k, v.attrs[k]);
  for (const k of v.kids) el.appendChild(create(k, s));
  el.v = v;
  if (v.host) v.host(el as unknown as HTMLElement);
  return el;
}

function patch(el: Live, v: VNode, svg: boolean): Live {
  const o = el.v;
  if (!o || o.tag !== v.tag || o.attrs.key !== v.attrs.key) { const n = create(v, svg); el.parentNode?.replaceChild(n, el); return n; }
  el.v = v;
  if (v.tag === '#') { if (o.text !== v.text) (el as Text).data = v.text ?? ''; return el; }
  const e = el as Live & Element, s = svg || v.tag === 'svg';
  for (const k of Object.keys(v.attrs)) if (o.attrs[k] !== v.attrs[k]) e.setAttribute(k, v.attrs[k]);
  for (const k of Object.keys(o.attrs)) if (!(k in v.attrs)) e.removeAttribute(k);
  if (v.host) return el;   // its inside is not ours
  while (e.childNodes.length > v.kids.length) e.removeChild(e.lastChild as Node);
  v.kids.forEach((k, i) => { const c = e.childNodes[i] as unknown as Live | undefined; if (c) patch(c, k, s); else e.appendChild(create(k, s)); });
  return el;
}

/** Shows trees in `box` and passes on what the mouse does there. `after` runs after every tap. */
export class View {
  private root: Live | null = null;
  private held: { el: Element; v: VNode; tap: boolean; x: number; y: number } | null = null;

  constructor(private readonly box: HTMLElement, private readonly after: () => void) {
    const find = (t: EventTarget | null, k: keyof Handlers): (Element & { v?: VNode }) | null => {
      let e = t as (Element & { v?: VNode }) | null;
      while (e && e !== box) { if (e.v?.on[k]) return e; e = e.parentNode as Element | null; }
      return null;
    };
    const at = (el: Element, e: MouseEvent): [number, number] => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / (r.width || 1), (e.clientY - r.top) / (r.height || 1)]; };
    const drop = (): void => { if (this.held) { this.held.el.classList.remove('press'); this.held = null; } };
    box.addEventListener('mousedown', (e) => {
      drop();
      const t = find(e.target, 'tap'), d = t ? null : find(e.target, 'drag'), el = t ?? d;
      if (!el?.v) return;
      this.held = { el, v: el.v, tap: !!t, x: e.clientX, y: e.clientY };
      if (t) el.classList.add('press'); else { const [x, y] = at(el, e); el.v.on.drag?.(x, y, 'down', 0, 0); this.after(); }
    });
    box.addEventListener('mousemove', (e) => {
      const p = this.held; if (!p || p.tap) return;
      const [x, y] = at(p.el, e); (p.el as Live).v?.on.drag?.(x, y, 'move', e.clientX - p.x, e.clientY - p.y); p.x = e.clientX; p.y = e.clientY; this.after();
    });
    box.addEventListener('mouseup', (e) => {
      const p = this.held; drop(); if (!p) return;
      const v = (p.el as Live).v;
      if (p.tap) { if (find(e.target, 'tap') === p.el) v?.on.tap?.(); }
      else { const [x, y] = at(p.el, e); v?.on.drag?.(x, y, 'up', 0, 0); }
      this.after();
    });
    box.addEventListener('mouseleave', drop);
    box.addEventListener('wheel', (e) => { const el = find(e.target, 'wheel'); if (el?.v) { const [x, y] = at(el, e); el.v.on.wheel?.(e.deltaY < 0 ? 1 : -1, x, y); this.after(); } });
  }

  public show(v: VNode): void {
    if (this.root) this.root = patch(this.root, v, false);
    else { this.root = create(v, false); this.box.appendChild(this.root); }
  }
}
