(function (msfsSdk) {
    'use strict';

    /**
     * Letters as the EFIS tubes write them: strokes of one width on a grid 4 wide and 6 high with cut corners.
     * Each letter: strokes apart by a space, points as two digits (x from the left, y from the bottom). Letters without strokes here fall back to the font.
     */
    const G$2 = {
        A: '00 04 26 44 40|02 42', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00', E: '46 06 00 40|03 33', F: '46 06 00|03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06|40 46|03 43',
        I: '10 30|20 26|16 36', J: '46 41 30 10 01', K: '00 06|46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10', P: '00 06 36 45 44 33 03', Q: '10 01 05 16 36 45 41 30 10|22 40', R: '00 06 36 45 44 33 03|23 40',
        S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46|26 20', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46|06 40', Y: '06 23 46|23 20', Z: '06 46 00 40',
        0: '10 01 05 16 36 45 41 30 10', 1: '15 26 20|10 30', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 13|33 42 41 30 10 01', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43',
        '-': '03 43', '+': '03 43|21 25', '.': '20 21', '/': '00 46', ':': '21 22|24 25', '\u00b0': '14 15 25 24 14', ' ': '',
    };
    const P = {};
    for (const k of Object.keys(G$2))
        P[k] = G$2[k].split('|').filter(Boolean).map((s) => s.split(' ').map((q) => [Number(q[0]), Number(q[1])]));
    const ADVANCE = 0.62, HIGH$1 = 0.7, WIDE = 0.4; // of the size: next letter, height, width
    const canStroke = (s) => { for (let i = 0; i < s.length; i++)
        if (!P[s[i]])
            return false; return true; };
    /** Draws s with the current stroke style, its middle at y; x is its left end, middle or right end. */
    function strokes(c, s, x, y, size, align) {
        const adv = size * ADVANCE, w = size * WIDE, h = size * HIGH$1, len = adv * (s.length - 1) + w;
        let px = align === 'center' ? x - len / 2 : align === 'right' ? x - len - (adv - w) / 2 : x + (adv - w) / 2;
        c.lineWidth = Math.max(1.7, size * 0.105);
        const join = c.lineJoin, cap = c.lineCap;
        c.lineJoin = 'round';
        c.lineCap = 'round';
        c.beginPath();
        for (let i = 0; i < s.length; i++, px += adv)
            for (const l of P[s[i]])
                l.forEach(([a, b], j) => { const X = px + (a / 4) * w, Y = y + h / 2 - (b / 6) * h; if (j)
                    c.lineTo(X, Y);
                else
                    c.moveTo(X, Y); });
        c.stroke();
        c.lineJoin = join;
        c.lineCap = cap;
    }

    /**
     * Drawing kit for the Collins EFIS-85 look: stroke-written CRT symbology on black, the EFIS-85 colour set.
     * Colours (adjust here):
     *   sky cyan-blue / ground brown, white scales, YELLOW aircraft symbol, MAGENTA flight director, GREEN active modes and on-side nav
     *   data, WHITE armed modes, CYAN selected values (heading bug, DH), YELLOW cross-side nav data, AMBER cautions, RED warnings/flags.
     */
    const C = {
        sky: '#1f6fc4', ground: '#8f621e', white: '#f2f2f2', grey: '#8a8a8a', dim: '#4a4a4a', yellow: '#ffe14a', magenta: '#ff52ff',
        green: '#3cf05a', cyan: '#3fe6ff', amber: '#ffaa1e', red: '#ff3030', black: '#000000', panel: '#3a3d42', panelDark: '#26282c',
        lampOff: '#2c2c2c', key: '#191919', legend: '#e8e8e8',
    };
    const FONT$1 = '"Roboto Mono", "Consolas", "DejaVu Sans Mono", monospace';
    /** Letters written with strokes, as the tubes of the EFIS do (strokes.ts); set around the drawing of those screens. */
    let crt = false;
    function setCrt(on) { crt = on; }
    /** Colour factors of the light in front of the instrument being drawn (lamp.ts); null = daylight, colours as written. */
    let tint = null;
    function setInk(t) { const was = tint; tint = t; return was; }
    const ink = (c) => {
        if (!tint || c[0] !== '#')
            return c;
        const h = c.length === 4 ? c.replace(/[0-9a-f]/gi, '$&$&') : c;
        return `rgb(${tint.map((f, i) => Math.round(parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16) * f)).join(',')})`;
    };
    function text(ctx, s, x, y, color, size = 20, align = 'left', weight = 'bold') {
        if (crt && canStroke(s)) {
            ctx.strokeStyle = ink(color);
            strokes(ctx, s, x, y, size, align);
            return;
        }
        ctx.font = `${weight} ${size}px ${FONT$1}`;
        ctx.textAlign = align;
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ink(color);
        ctx.fillText(s, x, y);
    }
    function line(ctx, x0, y0, x1, y1, color, w = 2) {
        ctx.strokeStyle = ink(color);
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
    }
    function poly(ctx, pts, color, fill = false, w = 2) {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
        if (fill) {
            ctx.fillStyle = ink(color);
            ctx.fill();
        }
        else {
            ctx.strokeStyle = ink(color);
            ctx.lineWidth = w;
            ctx.stroke();
        }
    }
    function circle(ctx, x, y, r, color, fill = false, w = 2) {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        if (fill) {
            ctx.fillStyle = ink(color);
            ctx.fill();
        }
        else {
            ctx.strokeStyle = ink(color);
            ctx.lineWidth = w;
            ctx.stroke();
        }
    }
    /** Dashed lines where the sim's canvas has them (Coherent may not): solid otherwise. */
    function dash(ctx, d) { if (typeof ctx.setLineDash === 'function')
        ctx.setLineDash(d); }
    const rad = (d) => (d * Math.PI) / 180;
    const clamp$1 = (v, a, b) => Math.max(a, Math.min(b, v));
    const wrap360 = (d) => ((d % 360) + 360) % 360;
    const angDiff = (a, b) => ((a - b + 540) % 360) - 180;
    const pad3 = (n) => String(Math.round(wrap360(n)) % 360 || 360).padStart(3, '0');
    /** Round dial helper: angle (deg, 0 = up, clockwise) for a value on a linear scale. */
    const dialAngle = (v, v0, v1, a0, a1) => a0 + ((clamp$1(v, v0, v1) - v0) / (v1 - v0)) * (a1 - a0);
    function needle(ctx, cx, cy, angDeg, len, color, w = 4, tail = 0) {
        const a = rad(angDeg);
        line(ctx, cx - Math.sin(a) * tail, cy + Math.cos(a) * tail, cx + Math.sin(a) * len, cy - Math.cos(a) * len, color, w);
    }
    /** Arc band on a dial (angles in the dial convention). */
    function band(ctx, cx, cy, r, a0, a1, color, w) {
        ctx.strokeStyle = ink(color);
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(cx, cy, r, rad(a0 - 90), rad(a1 - 90));
        ctx.stroke();
    }
    /** Rectangular hit areas for touch panels. */
    class HitMap {
        constructor() {
            this.areas = [];
        }
        add(x, y, w, h, fn) { this.areas.push({ x, y, w, h, fn }); }
        /** Knob: left/right halves step, the centre pushes. */
        knob(cx, cy, r, step, push) {
            this.add(cx - r, cy - r, 2 * r, 2 * r, (dx) => { if (push && Math.abs(dx - r) < r * 0.35)
                push();
            else
                step(dx < r ? -1 : 1); });
        }
        hit(x, y) {
            const a = this.areas.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
            if (a)
                a.fn(x - a.x);
            return !!a;
        }
        /** Wheel over a knob = its step. */
        wheel(x, y, dir) {
            const a = this.areas.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
            if (a)
                a.fn(dir > 0 ? a.w * 0.95 : a.w * 0.05);
        }
    }

    /** The sim's navigation database and the route planned on the world map, for the FMC (the browser preview uses a fake). Made on first use, so the other screens never open the facility listener. */
    class SimNavDb {
        /** Synced with the other pages of the aircraft (the EFB). */
        get bus() { var _a; return (_a = this.events) !== null && _a !== void 0 ? _a : (this.events = new msfsSdk.EventBus()); }
        get client() { var _a; return (_a = this.loader) !== null && _a !== void 0 ? _a : (this.loader = new msfsSdk.FacilityLoader(msfsSdk.FacilityRepository.getRepository(this.bus))); }
        async byIcao(icao) {
            if (!icao || !msfsSdk.ICAO.isValueFacility(icao))
                return null;
            const f = await this.client.tryGetFacility(msfsSdk.ICAO.getFacilityTypeFromValue(icao), icao);
            return f ? { ident: icao.ident.trim(), lat: f.lat, lon: f.lon } : null;
        }
        async planned() {
            const r = await (await msfsSdk.FlightPlanRouteManager.getManager()).getEfbRoute(), id = (i) => { var _a, _b; return (_b = (_a = i === null || i === void 0 ? void 0 : i.ident) === null || _a === void 0 ? void 0 : _a.trim()) !== null && _b !== void 0 ? _b : ''; };
            if (!id(r.departureAirport) && !id(r.destinationAirport))
                return null;
            const legs = [];
            for (const l of r.enroute) {
                if (l.isPpos)
                    continue;
                const w = l.hasLatLon ? { ident: (l.name || l.fixIcao.ident).trim().slice(0, 7) || 'LATLON', lat: l.lat, lon: l.lon } : await this.byIcao(l.fixIcao);
                if (w)
                    legs.push(Object.assign(Object.assign({}, w), { via: l.via }));
            }
            const c = r.cruiseAltitude, rwy = (x) => { var _a; const n = parseInt(x === null || x === void 0 ? void 0 : x.number, 10); return n ? `${String(n).padStart(2, '0')}${(_a = { LEFT: 'L', RIGHT: 'R', CENTER: 'C', WATER: 'W' }[x.designator]) !== null && _a !== void 0 ? _a : (/^[LRCWAB]$/.test(x.designator) ? x.designator : '')}` : ''; };
            const a = r.approach;
            return { orig: id(r.departureAirport), dest: id(r.destinationAirport), altn: '', flight: '', cruiseFt: c ? (c.isFlightLevel ? c.altitude * 100 : c.altitude) : 0, depRwy: rwy(r.departureRunway), sid: r.departure.trim(), sidTrans: r.departureTransition.trim(), star: r.arrival.trim(), starTrans: r.arrivalTransition.trim(),
                arrRwy: rwy(r.destinationRunway), appr: (a === null || a === void 0 ? void 0 : a.type) ? [a.type, a.suffix, rwy(a.runway)].filter(Boolean).join(' ') : '', apprTrans: r.approachTransition.trim(), legs };
        }
    }

    const heard = [];
    let air$1 = null, airReady = false, heardReady = false;
    const realSim = {
        get: (name, unit) => Number(SimVar.GetSimVarValue(name, unit)) || 0,
        getString: (name) => { var _a; return String((_a = SimVar.GetSimVarValue(name, 'string')) !== null && _a !== void 0 ? _a : ''); },
        setL: (name, value) => { void SimVar.SetSimVarValue(`L:${name}`, 'number', value); },
        setA: (name, unit, value) => { void SimVar.SetSimVarValue(name, unit, value); },
        setS: (name, value) => { void SimVar.SetSimVarValue(name, 'string', value); },
        key: (name, value = 0) => { void SimVar.SetSimVarValue(`K:${name}`, 'number', value); },
        onKey: (names, f) => {
            const g = (typeof globalThis !== 'undefined' ? globalThis : window);
            if (!g.RegisterViewListener || !g.Coherent)
                return;
            heard.push({ names, f });
            if (heard.length > 1) {
                if (heardReady)
                    for (const n of names)
                        g.Coherent.call('INTERCEPT_KEY_EVENT', n, 0);
                return;
            } // one listener for all who ask
            g.RegisterViewListener('JS_LISTENER_KEYEVENT', () => { var _a, _b; heardReady = true; (_a = g.Coherent) === null || _a === void 0 ? void 0 : _a.on('keyIntercepted', (k) => { for (const q of heard)
                if (q.names.includes(k))
                    q.f(k); }); for (const q of heard)
                for (const n of q.names)
                    (_b = g.Coherent) === null || _b === void 0 ? void 0 : _b.call('INTERCEPT_KEY_EVENT', n, 0); });
        },
        traffic: () => {
            const g = (typeof globalThis !== 'undefined' ? globalThis : window);
            if (!air$1 && g.RegisterViewListener)
                air$1 = g.RegisterViewListener('JS_LISTENER_AIR_TRAFFIC', () => { airReady = true; });
            return air$1 && airReady ? Promise.race([air$1.call('GET_AIR_TRAFFIC'), new Promise((r) => { setTimeout(() => r(null), 1000); })]) : Promise.resolve(null);
        },
        now: () => Date.now(),
    };
    /** VMO, kt: lower down it is less, for bird strikes. */
    const vmoAt = (s) => (s.get('PRESSURE ALTITUDE', 'feet') < 8000 ? 250 : 272);
    /** Local variables of this aircraft (all start at 0 = the default choice). side: 1 pilot, 2 copilot. */
    const LV = {
        ehsiFormat: (side) => `EMB120_EHSI_FMT_${side}`, // 0 HSI, 1 ARC, 2 MAP
        ehsiRange: (side) => `EMB120_EHSI_RNG_${side}`, // index into RANGES
        ehsiRdr: (side) => `EMB120_EHSI_RDR_${side}`, // 1 = weather on the EHSI (RDR of the DCP)
        navSource: (side) => `EMB120_NAVSRC_${side}`, // 0 = on-side VOR/LOC, 1 = cross-side, 2 = LRN (GPS)
        crsPre: (side) => `EMB120_CRSPRE_${side}`, // preselected course: 0 none, else the source above + 1
        brg: (side) => `EMB120_BRG_${side}`, // bearing pointer: 0 none, else 1 + index into BRG_SRC (nav.ts)
        menu: (side) => `EMB120_DCPMENU_${side}`, // menu of the DCP on the EHSI: 0 none, 1 CRS ACT, 2 CRS PRE, 3 BRG
        menuSel: (side) => `EMB120_DCPSEL_${side}`, // the source in its box
        crsCtl: (side) => `EMB120_CRSCTL_${side}`, // the CRS knob of the CHP turns: 0 the active arrow, 1 the preselected one
        dh: (side) => `EMB120_DH_${side}`, // decision height, feet (0 = not set)
        dhPull: (side) => `EMB120_DHPULL_${side}`, // 1 = DH SET knob pulled: the setting shows at any height
        dimA: (side) => `EMB120_DIMA_${side}`, // EADI and EHSI dimmed: 0 full brightness .. 1 dark (DIM of the DCP)
        dimH: (side) => `EMB120_DIMH_${side}`,
        navData: (side) => `EMB120_NAVDTA_${side}`, // 0 TTG, 1 GSP, 2 ET, 3 wind (NAV DATA of the CHP)
        etState: (side) => `EMB120_ETST_${side}`, // elapsed time: 0 at zero, 1 running, 2 stopped
        etTime: (side) => `EMB120_ETT_${side}`, // running: E:SIMULATION TIME at the start; stopped: seconds counted
        raTest: (side) => `EMB120_RATST_${side}`, // time of the last push on RA TST (E:SIMULATION TIME)
        // EFIS CONTROL PANEL, one per pilot
        composite: (side) => `EMB120_SW_COMP_${side}`, // 0 OFF, 1 EADI, 2 EHSI
        dspXfr: (side) => `EMB120_SW_DSPX_${side}`, // 1 = the displays of this side are driven by the MPU
        attXfr: (side) => `EMB120_SW_ATTX_${side}`, // 1 = attitude from the opposite AHRS
        hdgXfr: (side) => `EMB120_SW_HDGX_${side}`,
        devLin: (side) => `EMB120_SW_DEVLIN_${side}`, // 1 = VOR deviation in miles
        monitor: 'EMB120_ATTMON_T', // time of the last push on ATT/HDG MONITOR or ALARM CANCEL
        cat2: (side) => `EMB120_CAT2_${side}`, // CAT II REQUEST pushed in
        mfdFormat: 'EMB120_MFD_FMT', // 0 RDR, 1 NAV, 2 both, 3 checklist pages, 4 SELECT menu of the NAV sources
        mfdRange: 'EMB120_MFD_RNG',
        // weather radar panel WXP-85
        wxMode: 'EMB120_WXR_MODE', wxGain: 'EMB120_WXR_GAIN', wxTilt: 'EMB120_WXR_TILT', wxRange: 'EMB120_WXR_RNG', wxHold: 'EMB120_WXR_HLD', wxStab: 'EMB120_WXR_STB', wxTgt: 'EMB120_WXR_TGT', // gain: steps below MAX; stab: 1 = OFF
        wxOn: 'EMB120_WXR_ON_T', // when its 60 s warm-up began (E:SIMULATION TIME), 0 = off
        softRide: 'EMB120_AP_SR',
        apXfr: 'EMB120_AP_XFR', // autopilot computer in use: 0 the pilot's, 1 the copilot's
        altPre: 'EMB120_ALT_PRE', // altitude preselector, feet (autoflight.ts)
    };
    const RANGES = [5, 10, 25, 50, 100, 200, 300, 600]; // EFIS ranges; the MFD stops at 300
    const WX_RANGES = [10, 25, 50, 100, 200, 300];

    /** Circuit breakers of the overhead (tools/breakers.mjs). Name = row + column, 'G22'. L:EMB120_CB_<name> = 1 when pulled. */
    const ROWS = {
        J: [5, 30, [19, 20]], H: [4, 31, [9]], G: [3, 32, []], F: [2, 33, [11, 25]], E: [1, 34, []], D: [1, 34, [1, 2, 3]], C: [1, 34, [1, 33]], B: [1, 34, [5, 18, 30]], A: [1, 34, [17, 34]],
    };
    const breakerIds = () => {
        const q = [];
        for (const r in ROWS)
            for (let c = ROWS[r][0]; c <= ROWS[r][1]; c++)
                if (ROWS[r][2].indexOf(c) < 0)
                    q.push(r + c);
        return q;
    };
    /** Is one of these pulled? 'F26+F27' counts only with both out: two supplies, either is enough. */
    const cb = (s, ...ids) => ids.some((e) => e.split('+').every((k) => s.get(`L:EMB120_CB_${k}`, 'bool') > 0));
    /** Landing gear lever DOWN. With B25 (LANDING GEAR UP/DOWN CONTROL) out, or the free fall selector in EMERG, it moves on its own and the sim's handle stays where it was (tools/lib/gear-free-fall.mjs). */
    const gearLoose = (s) => cb(s, 'B25') || s.get('L:EMB120_FF_SEL', 'bool') > 0;
    const gearLever = (s) => s.get(gearLoose(s) ? 'L:EMB120_GEAR_LEVER' : 'GEAR HANDLE POSITION', 'bool') > 0;
    /** Breakers behind the overhead switches: with one of them out the lever still moves, but the system is as with the switch OFF. What a system does without its
     * power (valve shut, heater cold) is read from the breaker's name; the manual at hand does not list it [EST]. */
    const GATE = {
        INV1: ['F2'], INV2: ['F3'], AUXG1: ['G7'], AUXG2: ['G8'],
        PMP_LF: ['E18', 'E22'], PMP_LR: ['E19', 'E23'], PMP_RR: ['E20', 'E24'], PMP_RF: ['E21', 'E25'],
        HYD1: ['J7', 'J13'], HYD2: ['J8', 'J14'], RUD1: ['F16'], RUD2: ['F17'], ASK_I: ['B28'], ASK_O: ['B29'],
        FTHR1: ['C7'], FTHR2: ['C8'], PSYNC: ['C4'], EEC1: ['D6'], EEC2: ['D7'], BLD1: ['C27'], BLD2: ['C28'], PACK1: ['C29'], PACK2: ['C30'], XBLD: ['C31'], RECIRC1: ['C21'], RECIRC2: ['C22'],
        LETMR: ['A1+A2'], PRTMR: ['B3+B4', 'B1+B2'], INL1: ['A3'], INL2: ['A4'], TAT: ['A7'], SLIP: ['A9'], AOA1: ['A11'], AOA2: ['A13'], PIT1: ['B12'], PIT2: ['B14'], PITX: ['B16'],
        WSH1: ['B6', 'B7'], WSH2: ['B8', 'B9'], WIP1: ['B10'], WIP2: ['B11'], SMKDET: ['E15'], NOSMK: ['A33'], BELTS: ['A33'], BKB: ['G11'],
    };
    /** Position that means OFF, where it is not 0. */
    const REST = { LETMR: 1, PRTMR: 1 };
    /** Breakers of the indications: the annunciator stays dark. */
    const DARK = {
        EEC1: ['D8'], EEC2: ['D9'], XFEED: ['E29'], RUD_G: ['E16'], RUD_B: ['E17'], TAT: ['A8'], SLIP: ['A10'], AOA1: ['A12'], AOA2: ['A14'], PIT1: ['B13'], PIT2: ['B15'], PITX: ['B17'],
        APU_FIRE: ['C9'], APU_DET: ['C10'], APU_BTL: ['C11'], APU_ABLE: ['C11'], APU_FSOV: ['C13'], APU_DUCT: ['C17'], MON: ['A5+A6'],
        ESS115: ['F6'], EMG115: ['F6'], BUS1: ['F7'], BUS2: ['F8'], EMBUS: ['F9+F10'], BRK_LO: ['B27'], BRK_LI: ['B27'], BRK_RI: ['B27'], BRK_RO: ['B27'], DR_ACT: ['A32'], DR_FWD: ['A32'], DR_CRG: ['A32'], DR_SVC: ['A32'],
    };
    for (const i of [1, 2]) {
        for (const k of ['LP', 'LL', 'MP', 'OH', 'FL', 'EP'])
            DARK[`HY${i}_${k}`] = ['J17'];
        for (const k of ['DOH', 'PACK', 'BOH', 'DLK', 'BCL'])
            DARK[`${k}${i}`] = [`C${18 + i}`];
    }

    /**
     * Failures set from the tablet. One variable each, L:EMB120_FAIL_<id>, with a bit per side (1 left / green / first, 2 right / blue / second, 4 third); OverheadSys runs FailSys and
     * clears them all at load. Most act on what the units read: `withFailures` stands between them and the sim, so gauge, light, voice and logic agree. The rest are the few places that ask
     * `failing` (overhead-sys.ts, autoflight.ts, nav.ts, aux-page.ts) and the keys sent here. Rates, times and what ends a failure are ours [EST].
     */
    const L$3 = (id) => `L:EMB120_${id}`;
    const failVar = (id) => `EMB120_FAIL_${id}`;
    const failing = (s, id, bit = 1) => (Math.round(s.get('L:' + failVar(id), 'number')) & bit) !== 0;
    const OVER = new Map();
    const over = (name, id, bit, value) => { var _a; OVER.set(name, [...((_a = OVER.get(name)) !== null && _a !== void 0 ? _a : []), [id, bit, typeof value === 'number' ? () => value : value]]); };
    const lever = (s, i) => s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent'), cond = (s, i) => s.get(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent');
    const wave = (s, secs) => Math.sin((s.now() / 1000 / secs) * 2 * Math.PI);
    for (const i of [1, 2]) {
        // a light, with its voice where it has one
        for (const [id, v] of [['BLEED_OVHT', 'BLEED_OVHT'], ['PACK', 'PACK_FAIL'], ['DUCT_LEAK', 'DUCT_LEAK'], ['DUCT_OVHT', 'DUCT_OVHT'], ['FILTER', 'FUEL_FILT'], ['WS_OVHT', 'WSH_OVHT'], ['WS_HEAT', 'WSH_FAIL'], ['EEC', 'EEC_FAULT'], ['AHRS', 'AHRS_FAIL']])
            over(L$3(`${v}_${i}`), id, i, 1);
        over(L$3(`HYD${i}_FILT`), 'HYD_FILT', i, 1);
        over(L$3(`HYD${i}_OVHT`), 'HYD_OVHT', i, 1);
        over(L$3(`PROP${i}_DEICE_FAIL`), 'PROP_ICE', i, 1);
        over(L$3(`RUD${i}_INOP`), 'RUDDER', i, 1);
        // a switch as its system sees it with the box behind it dead
        over(L$3(`SW_BLD${i}`), 'BLEED', i, 0);
        over(L$3(`SW_INV${i}`), 'INVERTER', i, 0);
        over(L$3(`SW_AOA${i}`), 'AOA', i, 0);
        over(L$3(`SW_PIT${i}`), 'PITOT', i, 0);
        over(L$3(`SW_INL${i}`), 'INLET', i, 0);
        over(L$3(`SW_STLS${i}`), 'STALL_SYS', i, 1);
        over(L$3(i === 1 ? 'SW_ASK_O' : 'SW_ASK_I'), 'ANTISKID', i, 0);
        over(L$3(`GEN${i}_TRIP`), 'GEN', i, 1);
        over(L$3(`GEN${i}_TRIP`), 'ALL_GENS', 1, 1);
        over(L$3(`GEN${i}_TRIP`), i === 1 ? 'SHORT_DC1' : 'SHORT_DC2', 1, 1);
        over(L$3(`AUXG${i}_TRIP`), 'AUX_GEN', i, 1);
        over(L$3(`AUXG${i}_TRIP`), 'ALL_GENS', 1, 1);
        // the engine as its gauges show it
        over(`ENG ON FIRE:${i}`, 'FIRE', i, 1);
        over(`ENG ON FIRE:${i}`, 'FIRE_GND', i, 1);
        over(`GENERAL ENG OIL PRESSURE:${i}`, 'OIL_LOW', i, (_s, v) => Math.min(v, 28));
        over(`GENERAL ENG OIL TEMPERATURE:${i}`, 'OIL_HOT', i, (s) => (lever(s, i) < 5 ? 112 : 134));
        over(`PROP RPM:${i}`, 'OVERSPEED', i, (s, v) => (cond(s, i) < 3 ? v : v * (1.02 + 0.13 * Math.max(0, Math.min(1, lever(s, i) / 60)))));
        over(L$3(`BETA_${i}`), 'BETA', i, (s, v) => (cond(s, i) > 3 ? 1 : v));
        over(`PROP RPM:${i}`, 'BETA', i, (s, v) => (cond(s, i) > 3 ? v * (1.04 + 0.03 * wave(s, 3)) : v));
        over(`TURB ENG N1:${i}`, 'FUEL_CTL', i, (s, v) => (v > 55 ? v + 1.8 * wave(s, 4) : v));
        over(`TURB ENG ITT:${i}`, 'FUEL_CTL', i, (s, v) => (v > 300 ? v + 30 * wave(s, 4) : v));
        over(`TURB ENG MAX TORQUE PERCENT:${i}`, 'FUEL_CTL', i, (s, v) => (v > 5 ? Math.max(1, v + 7 * wave(s, 4)) : v));
        over(`FUELSYSTEM LINE FUEL PRESSURE:${i === 1 ? 14 : 16}`, 'FUEL_LOW', i, 0);
        over(L$3(`FUEL_PSI_${i}`), 'FUEL_LOW', i, (_s, v) => (v > 15 ? v : 4));
        // hydraulic fluid: at 10 % nothing pumps, LOW LEVEL comes on at 18.6 %
        const res = `HYDRAULIC RESERVOIR PERCENT:${i}`;
        over(res, i === 1 ? 'GREEN' : 'BLUE', 1, 5);
        over(res, 'HYD_BOTH', 1, 5);
        over(res, 'HYD_LEVEL', i, 14);
    }
    over(L$3('SW_PITX'), 'PITOT', 4, 0);
    over(L$3('SW_SLIP'), 'SLIP', 1, 0);
    over(L$3('SW_TAT'), 'TAT', 1, 0);
    over('APU ON FIRE DETECTED', 'APU_FIRE', 1, 1);
    over(L$3('APU_DUCT_LEAK'), 'APU_LEAK', 1, 1);
    over(L$3('APU_OVHT'), 'APU_OIL_HOT', 1, 1);
    over(L$3('APU_EGT'), 'APU_EGT', 1, 745);
    over(L$3('APU_OIL_FAIL'), 'APU_OIL', 1, 1);
    over(L$3('APU_FUEL_FAIL'), 'APU_FUEL', 1, 1);
    over('APU GENERATOR SWITCH:1', 'APU_GEN', 1, 0);
    over(L$3('EBAY_OVHT'), 'EBAY', 1, 1);
    over(L$3('EFIS_OVHT'), 'EFIS_HOT', 1, 1);
    over(L$3('ATT_FAIL'), 'ATTITUDE', 1, 1);
    over(L$3('XDATA_FAIL'), 'XDATA', 1, 1);
    over(L$3('ADC_FAIL'), 'ADC', 1, 1);
    for (const id of ['CABIN', 'AIR', 'ELEC', 'BAG', 'TOILET'])
        for (const b of [1, 2])
            over(L$3('SMOKE_DET'), 'SMOKE_' + id, b, 1);
    for (const b of [1, 2])
        over(L$3('TRIM_FAIL'), 'TRIM_RUN', b, 1);
    over(L$3('FLP_CTL_FAULT'), 'FLAP_CTL', 1, 1);
    over(L$3('FLP_DISAGREE'), 'FLAP_DIS', 1, 1);
    over('TRAILING EDGE FLAPS RIGHT ANGLE', 'FLAP_ASYM', 1, (_s, v) => (v > 9 ? v - 9 : v + 9));
    over(L$3('RUD_OVB'), 'OVERBOOST', 1, 1);
    over(L$3('RUD_SPD_SW'), 'RUD_SPEED', 1, 1);
    over(L$3('STEER_FAIL'), 'STEER', 1, 1);
    over(L$3('HYD_RES_PSI'), 'HYD_AIR', 1, 8);
    over('GEAR LEFT POSITION', 'GEAR_IND', 1, 60);
    over('INTERACTIVE POINT OPEN:0', 'DOOR', 1, 5);
    over('INTERACTIVE POINT OPEN:1', 'DOOR', 2, 5);
    over(L$3('FUEL_HATCH'), 'DOOR', 4, 1);
    /** The sim as the aircraft's units see it, with the failures of the moment. `raw` is the one behind it. */
    const withFailures = (raw) => (Object.assign(Object.assign({}, raw), { raw, get: (name, unit) => { const v = raw.get(name, unit), o = OVER.get(name); if (o)
            for (const [id, bit, f] of o)
                if (failing(raw, id, bit))
                    return f(raw, v); return v; } }));
    const on$1 = (s, n) => s.get(n, 'bool') > 0, sw$1 = (s, id) => s.get(L$3('SW_' + id), 'number'), cbOut = (s, id) => on$1(s, L$3('CB_' + id));
    const pushed = (s, id) => { const t = sw$1(s, id + '_T'); return t > 0 && s.get('E:SIMULATION TIME', 'second') - t < 1; };
    const both = (s, a, b, v) => sw$1(s, a) === v && sw$1(s, b) === v, apuStopped = (s) => s.get('APU PCT RPM', 'percent') < 50;
    const AGENTS = ['A', 'B'], bottles = (s, i) => AGENTS.filter((k) => s.get(L$3('AGENT_' + k), 'number') === i).length;
    /** Breakers that may trip by themselves in CB_TRIP: each is missed at once, and none is needed to keep flying. */
    const TRIPS = ['A33', 'H21', 'F16', 'B34', 'A9', 'B12', 'C21', 'B10'];
    const CURE = {
        BLEED_OVHT: { secs: 60, when: (s, i) => sw$1(s, `BLD${i}`) === 0 }, PACK: { secs: 3, when: (s, i) => sw$1(s, `PACK${i}`) === 0 }, DUCT_LEAK: { secs: 60, when: (s, i) => sw$1(s, `BLD${i}`) === 0 && sw$1(s, 'XBLD') === 0 },
        DUCT_OVHT: { secs: 20, when: (s, i) => sw$1(s, `PACK${i}`) === 0 || sw$1(s, `TEMP${i}`) <= 10 },
        APU_FIRE: { secs: 4, when: (s) => sw$1(s, 'APUSOV') === 2 && !cbOut(s, 'C11'), hard: (s) => sw$1(s, 'APUSOV') === 2 && !cbOut(s, 'C11') }, APU_LEAK: { secs: 15, when: (s) => !on$1(s, 'BLEED AIR APU') || apuStopped(s) },
        APU_OIL_HOT: { secs: 3, when: apuStopped }, APU_EGT: { secs: 3, when: apuStopped }, APU_OIL: { secs: 3, when: apuStopped }, APU_FUEL: { secs: 3, when: apuStopped }, APU_START: { secs: 2, when: (s) => apuStopped(s) || cbOut(s, 'C15') }, APU_GEN: { secs: 1, when: (s) => !on$1(s, 'APU GENERATOR SWITCH:1') },
        AUX_GEN: { secs: 0, when: (s, i) => pushed(s, `AUXG${i}`) }, GEN: { secs: 0, when: (s, i) => pushed(s, `GEN${i}`) }, INVERTER: { secs: 1, when: (s, i) => sw$1(s, `INV${i}`) === 0 },
        EEC: { secs: 3, when: (s, i) => sw$1(s, `EEC${i}`) === 0 }, FUEL_CTL: { secs: 3, when: (s, i) => sw$1(s, `EEC${i}`) === 0 }, IGNITION: { secs: 3, when: (s, i) => !on$1(s, `GENERAL ENG COMBUSTION:${i}`) },
        FEATHER: { secs: 5, when: (s, i) => sw$1(s, 'AFTHR') === 0 && cond(s, i) < 3 }, FLAMEOUT: { secs: 5, when: (s, i, m) => s.now() - m.t > 8000 && on$1(s, `GENERAL ENG COMBUSTION:${i}`) }, ALL_ENG: { secs: 5, when: (s, _i, m) => s.now() - m.t > 8000 && [1, 2].some((k) => on$1(s, `GENERAL ENG COMBUSTION:${k}`)) },
        FIRE: { secs: 6, when: (s, i) => bottles(s, i) > 0, hard: (s, i) => bottles(s, i) > 1 }, FIRE_GND: { secs: 6, when: (s, i) => bottles(s, i) > 0, hard: (s, i) => bottles(s, i) > 1 },
        SMOKE_CABIN: { secs: 20, when: (s) => both(s, 'RECIRC1', 'RECIRC2', 0) && sw$1(s, 'GASP') === 0 }, SMOKE_AIR: { secs: 20, when: (s, i) => sw$1(s, `BLD${i}`) === 0 || sw$1(s, `PACK${i}`) === 0 }, SMOKE_ELEC: { secs: 60, when: (s) => sw$1(s, 'EMERG') > 0 && ![1, 2].some((i) => on$1(s, `GENERAL ENG MASTER ALTERNATOR:${i}`)) },
        SMOKE_BAG: { secs: 10, when: (s) => s.get(L$3('AGENT_BAG'), 'number') > 0 }, SMOKE_TOILET: { secs: 30, when: (s) => both(s, 'RECIRC1', 'RECIRC2', 0) },
        FLAP_ASYM: { secs: 3, when: (s) => on$1(s, L$3('FLP_OVR_ON')) }, FLAP_CTL: { secs: 0, when: (s) => on$1(s, L$3('FLP_OVR_RST')) }, FLAP_DIS: { secs: 1, when: (s, _i, m) => s.get('FLAPS HANDLE INDEX', 'number') !== m.v }, OVERBOOST: { secs: 2, when: (s) => sw$1(s, 'RUD1') === 0 }, YAW: { secs: 3, when: (s) => both(s, 'RUD1', 'RUD2', 0) },
        GEAR_IND: { secs: 1, when: (s, _i, m) => m.n >= 2 }, GEAR_CTL: { secs: 1, when: (s, _i, m) => m.up && ['LEFT', 'CENTER', 'RIGHT'].every((g) => s.get(`GEAR ${g} POSITION`, 'percent') > 99) },
        WS_OVHT: { secs: 5, when: (s, i) => sw$1(s, `WSH${i}`) === 0 }, INLET: { secs: 5, when: (s, i) => sw$1(s, `INL${i}`) === 0 }, LOW_SPEED: { secs: 3, when: (s) => s.get('AIRSPEED INDICATED', 'knots') > 165 }, BOOTS: { secs: 5, when: (s) => sw$1(s, 'LETMR') === 1 },
        AHRS: { secs: 3, when: (s, i) => (i === 1 ? cbOut(s, 'G18') && cbOut(s, 'G19') : cbOut(s, 'G20') && cbOut(s, 'G21')) }, AP_SERVO: { secs: 3, when: (s) => !on$1(s, 'AUTOPILOT MASTER') }, AP_TRIM: { secs: 3, when: (s) => !on$1(s, 'AUTOPILOT MASTER') },
    };
    /** Sets off what lasts a moment: the engine stops, and can be lit again. */
    const stop = (s, i) => { var _a; if (on$1(s, `GENERAL ENG COMBUSTION:${i}`))
        (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, `GENERAL ENG COMBUSTION:${i}`, 'bool', 0); };
    const trim = (s) => s.get('RUDDER TRIM PCT', 'percent'), computer$1 = (s) => (s.get(L$3('AP_XFR'), 'number') > 0 && !cbOut(s, 'D18') ? 2 : 1);
    const pop = (s, id, out) => s.setL('EMB120_CB_' + id, out);
    const agents = (s) => { for (const k of AGENTS)
        s.setL('EMB120_AGENT_' + k, 0); };
    const ACT = {
        // the sim's own failure of an engine; if it goes on running all the same, its combustion is stopped
        ENGINE: {
            start: (s, i, m) => { m.up = !on$1(s, `ENG FAILED:${i}`); if (m.up)
                s.key(`TOGGLE_ENGINE${i}_FAILURE`); },
            run: (s, i, m) => { if (s.now() - m.t > 3000 && s.now() - m.at > 1000) {
                m.at = s.now();
                stop(s, i);
            } },
            end: (s, i, m) => { if (m.up && on$1(s, `ENG FAILED:${i}`))
                s.key(`TOGGLE_ENGINE${i}_FAILURE`); },
        },
        FLAMEOUT: { run: (s, i, m) => { if (s.now() - m.t < 4000)
                stop(s, i); } }, ALL_ENG: { run: (s, _i, m) => { if (s.now() - m.t < 4000) {
                stop(s, 1);
                stop(s, 2);
            } } },
        FIRE: { start: agents }, FIRE_GND: { start: agents }, APU_FIRE: { start: (s) => s.setL('EMB120_APU_EXTG', 0) }, SMOKE_BAG: { start: (s) => s.setL('EMB120_AGENT_BAG', 0) },
        OXYGEN: { run: (s, _i, _m, dt) => { const p = s.get(L$3('OXY_PSI'), 'number'); if (p > 150)
                s.setL('EMB120_OXY_PSI', Math.max(150, p - 15 * dt)); }, end: (s) => s.setL('EMB120_OXY_PSI', 1800) },
        CB_TRIP: {
            start: (s, _i, m) => { m.n = Math.floor(s.now() / 7) % TRIPS.length; pop(s, TRIPS[m.n], 1); s.setL('EMB120_FAIL_CB', m.n + 1); m.at = s.now(); },
            run: (s, _i, m) => { if (s.now() - m.at < 1000 || cbOut(s, TRIPS[m.n]))
                return false; if (!on$1(s, L$3('FAIL_STAY')))
                return true; if (!m.ok)
                m.ok = s.now();
            else if (s.now() - m.ok > 3000) {
                m.ok = 0;
                m.at = s.now();
                pop(s, TRIPS[m.n], 1);
            } return false; },
            end: (s, _i, m) => pop(s, TRIPS[m.n], 0),
        },
        // elevator trim running away: from the autopilot computer in use, until the other one takes over or its breakers are out
        TRIM_RUN: { start: (s, _i, m) => { m.n = computer$1(s); }, run: (s, i, m) => { if (computer$1(s) !== m.n || (m.n === 1 ? ['D19', 'D20', 'D21'] : ['D22', 'D23', 'D24']).some((b) => cbOut(s, b)))
                return true; s.key(i === 1 ? 'ELEV_TRIM_UP' : 'ELEV_TRIM_DN'); return false; } },
        TRIM_JAM: { start: (s, _i, m) => { m.v = s.get('ELEVATOR TRIM POSITION', 'degrees'); }, run: (s, _i, m) => { var _a; if (Math.abs(s.get('ELEVATOR TRIM POSITION', 'degrees') - m.v) > 0.05)
                (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, 'ELEVATOR TRIM POSITION', 'degrees', m.v); } },
        YAW: {
            start: (s, _i, m) => { m.v = trim(s); }, run: (s, i, _m, dt) => { var _a; if (both(s, 'RUD1', 'RUD2', 0))
                return; const to = i === 1 ? -45 : 45, t = trim(s); if (Math.abs(to - t) > 0.5)
                (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, 'RUDDER TRIM PCT', 'percent', t + Math.max(-4 * dt, Math.min(4 * dt, to - t))); },
            end: (s, _i, m) => { var _a; if (both(s, 'RUD1', 'RUD2', 0))
                s.setL('EMB120_RUDTRIM_KEPT', m.v);
            else
                (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, 'RUDDER TRIM PCT', 'percent', m.v); },
        },
        FLAP_DIS: { start: (s, _i, m) => { m.v = s.get('FLAPS HANDLE INDEX', 'number'); } },
        GEAR_IND: { start: (s, _i, m) => { m.v = s.get('GEAR HANDLE POSITION', 'bool'); }, run: (s, _i, m) => { const h = s.get('GEAR HANDLE POSITION', 'bool'); if (h !== m.v) {
                m.v = h;
                m.n++;
            } } },
        // the control of the gear dies as with its breaker out; the override and the free fall still work
        GEAR_CTL: { start: (s) => pop(s, 'B25', 1), run: (s, _i, m) => { if (s.get('GEAR LEFT POSITION', 'percent') < 1)
                m.up = true; }, end: (s) => pop(s, 'B25', 0) },
    };
    /** Every failure and its bits. */
    const FAILURES = {
        DEPRESS: 1, AUTO_PRESS: 1, CABIN_ALT: 1, BLEED_OVHT: 3, BLEED: 3, PACK: 3, DUCT_LEAK: 3, DUCT_OVHT: 3, EBAY: 1, OXYGEN: 1,
        APU_FIRE: 1, APU_LEAK: 1, APU_OIL_HOT: 1, APU_EGT: 1, APU_START: 1, APU_GEN: 1, APU_OIL: 1, APU_FUEL: 1,
        BATT_HOT: 1, ALL_GENS: 1, GEN: 3, AUX_GEN: 3, CB_TRIP: 1, EMERG_BUS: 1, INVERTER: 3, SHORT_C: 1, SHORT_DC1: 1, SHORT_DC2: 1,
        ENGINE: 3, FLAMEOUT: 3, ALL_ENG: 1, FIRE: 3, FIRE_GND: 3, OVERSPEED: 3, BETA: 3, FEATHER: 3, EEC: 3, FUEL_CTL: 3, FILTER: 3, FUEL_LOW: 3, FUEL_COLD: 3, OIL_HOT: 3, OIL_LOW: 3, IGNITION: 3,
        SMOKE_CABIN: 1, SMOKE_AIR: 3, SMOKE_ELEC: 1, SMOKE_BAG: 1, SMOKE_TOILET: 1,
        TRIM_RUN: 3, TRIM_JAM: 1, FLAP_ASYM: 1, FLAP_CTL: 1, FLAP_DIS: 1, SWS: 1, RUDDER: 3, OVERBOOST: 1, RUD_SPEED: 1, STALL_SYS: 3, YAW: 3,
        GREEN: 1, BLUE: 1, HYD_BOTH: 1, HYD_PUMP: 3, HYD_LEVEL: 3, HYD_AIR: 1, HYD_FILT: 3, HYD_OVHT: 3, GEAR_CTL: 1, GEAR_IND: 1, ANTISKID: 3, STEER: 1,
        WS_OVHT: 3, WS_HEAT: 3, AOA: 3, INLET: 3, LOW_SPEED: 1, BOOTS: 3, MONITOR: 1, PITOT: 7, PROP_ICE: 3, SLIP: 1, TAT: 1,
        AHRS: 3, ATTITUDE: 1, AP_COMP: 3, AP_SERVO: 7, AP_TRIM: 1, DISPLAY: 3, TUBE: 3, XDATA: 1, ADC: 1, EFIS_HOT: 1, DOOR: 7,
    };
    const FAIL_IDS = Object.keys(FAILURES);
    /** Runs in the cockpit, before the systems, five times a second. */
    class FailSys {
        constructor() {
            this.mem = new Map();
            this.quiet = 0;
        }
        /** At load: the variables outlive a flight. */
        init(s) { this.quiet = s.now() + 1000; this.mem.clear(); for (const id of FAIL_IDS)
            s.setL(failVar(id), 0); for (const k of ['A', 'B', 'BAG'])
            s.setL('EMB120_AGENT_' + k, 0); }
        step(sim, dt) {
            var _a, _b, _c, _d, _e, _f, _g, _h, _j;
            const s = (_a = sim.raw) !== null && _a !== void 0 ? _a : sim, now = s.now(), stay = on$1(s, L$3('FAIL_STAY'));
            if (now < this.quiet)
                return; // what was just written takes a moment to read back
            for (const id of FAIL_IDS) {
                const v = Math.round(s.get('L:' + failVar(id), 'number'));
                let left = v;
                for (const bit of [1, 2, 4]) {
                    const key = id + bit;
                    let m = this.mem.get(key);
                    if (!(v & bit)) {
                        if (m) {
                            this.mem.delete(key);
                            (_c = (_b = ACT[id]) === null || _b === void 0 ? void 0 : _b.end) === null || _c === void 0 ? void 0 : _c.call(_b, s, bit, m);
                        }
                        continue;
                    }
                    if (!m) {
                        this.mem.set(key, (m = { t: now, ok: 0, v: 0, up: false, at: 0, n: 0 }));
                        (_e = (_d = ACT[id]) === null || _d === void 0 ? void 0 : _d.start) === null || _e === void 0 ? void 0 : _e.call(_d, s, bit, m);
                    }
                    let over = ((_g = (_f = ACT[id]) === null || _f === void 0 ? void 0 : _f.run) === null || _g === void 0 ? void 0 : _g.call(_f, s, bit, m, dt)) === true;
                    const c = CURE[id], cured = c && (stay ? (_j = (_h = c.hard) === null || _h === void 0 ? void 0 : _h.call(c, s, bit)) !== null && _j !== void 0 ? _j : false : c.when(s, bit, m));
                    if (c) {
                        if (!cured)
                            m.ok = 0;
                        else {
                            if (!m.ok)
                                m.ok = now;
                            if (now - m.ok >= c.secs * 1000)
                                over = true;
                        }
                    }
                    if (over)
                        left &= ~bit;
                }
                if (left !== v)
                    s.setL(failVar(id), left);
            }
        }
    }

    const FIRST = [1, 1, 1, 1, 2]; // place of the mode switch in a fresh aircraft: ON, ON, ON, ON, ADF
    /** Place of the mode switch: COM OFF ON SQ OFF, NAV OFF ON HLD, ADF OFF ANT ADF TONE. */
    const radioMode = (s, i) => s.get(`L:EMB120_RAD${i}_MD`, 'number') + FIRST[i];
    /** The ADF gives a bearing only in ADF; in ANT it is a plain receiver. */
    const adfBearing = (s) => radioMode(s, 4) >= 2 && !cb(s, 'H21');

    /** Attitude in display conventions: pitch up +, roll right-wing-down +. The sim's PLANE PITCH/BANK are the other way round
     * (to confirm on the first flight: if the horizon turns the wrong way, flip ROLL_SIGN / PITCH_SIGN). */
    const PITCH_SIGN = -1, ROLL_SIGN = -1;
    function attitude(sim) {
        return {
            pitch: PITCH_SIGN * sim.get('PLANE PITCH DEGREES', 'degrees'),
            roll: ROLL_SIGN * sim.get('PLANE BANK DEGREES', 'degrees'),
            slip: sim.get('TURN COORDINATOR BALL', 'position 128') / 127, // -1..1, + = ball right
        };
    }
    function heading(sim) { return sim.get('PLANE HEADING DEGREES MAGNETIC', 'degrees'); }
    /** EMB-120 electrical bus indices matching systems.cfg [ELECTRICAL] (1..12). */
    const BUS = { central: 1, dc1: 2, dc2: 3, dc3: 4, aux: 5, emerg1: 6, emerg2: 7, hot: 8, backup: 9, ac_ess: 10, ac_emerg: 11, radio: 12, rm1a: 13, rm2c: 14 };
    /** Voltage on a specific EMB-120 bus: reads the sim's multi-bus voltage, or OverheadSys's mirror L: var when the sim/test only populates legacy vars. */
    function busVolts(sim, bus) {
        const idx = BUS[bus], v = idx <= 12 ? sim.get(`ELECTRICAL MAIN BUS VOLTAGE:${idx}`, 'volts') : 0;
        // the solver decides whether the bus is alive, the sim gives its volts (13 and 14 exist only in the solver)
        if (sim.get('L:EMB120_ELEC_READY', 'bool') > 0) {
            const lv = sim.get(`L:EMB120_ELEC_V_${idx}`, 'volts');
            return lv > 0 && v > 0.5 ? v : lv;
        }
        if (v > 0.5)
            return v;
        // Pre-init / legacy fallback (e.g. browser preview before first OverheadSys tick)
        if (bus === 'backup')
            return 24;
        return Math.max(sim.get('ELECTRICAL MAIN BUS VOLTAGE:1', 'volts'), sim.get('ELECTRICAL MAIN BUS VOLTAGE', 'volts'));
    }
    /** Whether the given EMB-120 bus (or any main/emergency DC bus if omitted) has usable power (> 18 V). */
    function powered(sim, bus) {
        if (bus)
            return busVolts(sim, bus) > 18;
        const v = (n) => sim.get(n, 'volts');
        return Math.max(busVolts(sim, 'central'), busVolts(sim, 'dc1'), busVolts(sim, 'dc2'), busVolts(sim, 'emerg1'), v('ELECTRICAL MAIN BUS VOLTAGE'), v('ELECTRICAL GENALT BUS VOLTAGE:1'), v('ELECTRICAL GENALT BUS VOLTAGE:2'), sim.get('ELECTRICAL MASTER BATTERY:1', 'bool') > 0 ? v('ELECTRICAL BATTERY VOLTAGE:1') : 0) > 18;
    }
    /** NM off the active leg, + = right of it. The FMC gives it with its sign; for the sim's own flight plan the side comes from the two points of the leg. */
    function crossTrack(sim) {
        if (sim.get('L:EMB120_FMS_ACT', 'number') > 0)
            return sim.get('L:EMB120_FMS_XTK', 'number');
        const g = (n) => sim.get(n, 'degrees'), size = Math.abs(sim.get('GPS WP CROSS TRK', 'nautical miles')), la = g('GPS WP PREV LAT'), lo = g('GPS WP PREV LON'), k = Math.cos(rad(la));
        if (!la && !lo)
            return size;
        const e = (g('GPS WP NEXT LON') - lo) * k, n = g('GPS WP NEXT LAT') - la, x = (g('PLANE LONGITUDE') - lo) * k, y = g('PLANE LATITUDE') - la;
        return n * x - e * y < 0 ? -size : size;
    }
    /** Receiver behind a source of this side: 0 on-side, 1 cross-side, 2 LRN. */
    const receiver = (side, src) => (src === 2 ? 0 : (src === 1 ? 3 - side : side));
    function nav(sim, side, source) {
        const sel = source !== null && source !== void 0 ? source : sim.get(`L:${LV.navSource(side)}`, 'number'), hdg = heading(sim);
        if (sel === 2) {
            const xtk = crossTrack(sim);
            const valid = sim.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') > 0;
            return {
                label: 'LRN', kind: 'LRN', color: side === 2 ? C.yellow : C.white, course: sim.get('GPS WP DESIRED TRACK', 'degrees'), valid, loc: false, lin: true, bc: false, rx: 0,
                dev: clamp$1(-xtk / 2.5, -2.5, 2.5), toFrom: valid ? 1 : 0, gs: false, gsDev: 0,
                dme: valid ? sim.get('GPS WP DISTANCE', 'nautical miles') : -1, ident: sim.getString('GPS WP NEXT ID'), rel: valid ? angDiff(sim.get('GPS WP BEARING', 'degrees'), hdg) : null,
            };
        }
        const i = receiver(side, sel);
        const loc = sim.get(`NAV HAS LOCALIZER:${i}`, 'bool') > 0, valid = sim.get(`NAV HAS NAV:${i}`, 'bool') > 0;
        const course = sim.get(`NAV OBS:${i}`, 'degrees'), dme = sim.get(`NAV HAS DME:${i}`, 'bool') > 0 && !(i === 1 && cb(sim, 'H23')) ? sim.get(`NAV DME:${i}`, 'nautical miles') : -1; // the arrow is where the CRS knob put it, also on a localizer
        const radial = sim.get(`NAV RADIAL:${i}`, 'degrees'), toFrom = sim.get(`NAV TOFROM:${i}`, 'number');
        let dev = (sim.get(`NAV CDI:${i}`, 'number') / 127) * 2, lin = false;
        if (!loc && valid && dme >= 0 && sim.get(`L:${LV.devLin(side)}`, 'number') > 0) { // 10 miles for the two dots: distance times the sine of the angle off the radial
            lin = true;
            dev = clamp$1((dme * Math.sin(rad(toFrom === 2 ? angDiff(course, radial) : angDiff(radial, course + 180)))) / 5, -2.5, 2.5);
        }
        return {
            label: `${loc ? 'LOC' : 'VOR'}${i}`, kind: loc ? 'LOC' : 'VOR', color: i === side ? C.green : C.yellow, course, valid, loc, dev, lin, rx: i, bc: loc && Math.abs(angDiff(course, hdg)) > 105,
            toFrom: loc ? 0 : toFrom, gs: loc && sim.get(`NAV HAS GLIDE SLOPE:${i}`, 'bool') > 0, gsDev: (sim.get(`NAV GSI:${i}`, 'number') / 119) * 2,
            dme, ident: sim.getString(`NAV IDENT:${i}`), rel: valid && !loc ? angDiff(radial + 180, hdg) : null,
        };
    }
    /** A red flag flashes for 10 s, then stays. */
    class Flag {
        constructor() {
            this.since = 0;
        }
        show(sim, bad) {
            const t = sim.now();
            if (!bad) {
                this.since = 0;
                return false;
            }
            if (!this.since)
                this.since = t;
            return t - this.since > 10000 || t % 800 < 500;
        }
    }
    /** A comparator warning flashes until ATT/HDG MONITOR or ALARM CANCEL is pushed, then stays until the difference is gone. */
    class Caution {
        constructor() {
            this.since = 0;
        }
        show(sim, bad) {
            if (!bad) {
                this.since = 0;
                return false;
            }
            const t = sim.get('E:SIMULATION TIME', 'second');
            if (!this.since)
                this.since = t || 1e-6;
            return sim.get(`L:${LV.monitor}`, 'number') > this.since || sim.now() % 800 < 500;
        }
    }
    /** Share of the alignment of this side's AHRS still to go (0 = aligned), overhead-sys.ts. */
    const aligning = (sim, side) => sim.get(`L:EMB120_AHRS${side}_ALIGN`, 'number');
    /** An AHRS that gives valid data: powered, aligned, not failed. */
    const ahrsOk = (sim, k) => aligning(sim, k) <= 0 && sim.get('L:EMB120_AHRS_FAIL', 'bool') <= 0 && sim.get(`L:EMB120_AHRS_FAIL_${k}`, 'bool') <= 0;
    /** AHRS this side takes its attitude or heading from, chosen on the EFIS CONTROL PANEL. */
    const attSource = (sim, side) => (sim.get(`L:${LV.attXfr(side)}`, 'number') > 0 ? 3 - side : side);
    const hdgSource = (sim, side) => (sim.get(`L:${LV.hdgXfr(side)}`, 'number') > 0 ? 3 - side : side);
    /** State of one tube: 'off' (no power), the unit that fails to feed it, or 'ok'. Each side has a DPU; with DISPLAY SOURCE at XFR the MPU of the MFD takes over. */
    function tube(sim, side, which) {
        const dc = powered(sim, side === 1 ? 'rm1a' : 'rm2c') && sim.get('L:EMB120_SW_RMN', 'number') > 0; // RADIO MASTER NORMAL
        const ac = powered(sim, 'ac_ess') || (side === 1 && powered(sim, 'ac_emerg'));
        if (!dc || !ac || cb(sim, `G${(which === 'EADI' ? 21 : 23) + side}`) || (which === 'EADI' && failing(sim, 'TUBE', side)))
            return 'off';
        if (sim.get(`L:${LV.dspXfr(side)}`, 'number') > 0)
            return cb(sim, 'G30+G31') ? 'MPU' : 'ok';
        return cb(sim, `G${27 + side}`) || failing(sim, 'DISPLAY', side) ? 'DPU' : 'ok';
    }
    /** The display control panel of this side answers (its breaker is in). */
    const dcpOk = (sim, side) => !cb(sim, `G${25 + side}`);
    const BRG_SRC = ['ADF1', 'ADF2', 'VOR1', 'VOR2', 'LRN']; // the order of the menu; no VLF on board
    /** The bearing pointer: its source, and the relative bearing (null = no signal: the source turns red and the pointer goes). */
    function bearing(sim, side) {
        const sel = sim.get(`L:${LV.brg(side)}`, 'number');
        if (sel < 1 || sel > BRG_SRC.length)
            return null;
        const label = BRG_SRC[sel - 1], k = sel <= 2 ? sel : sel - 2;
        if (sel === 5) {
            const n = nav(sim, side, 2);
            return { rel: n.rel, label, kind: 'LRN', color: n.color };
        }
        const color = k === side ? C.green : C.yellow;
        if (sel <= 2)
            return { rel: sim.get(`ADF SIGNAL:${k}`, 'number') > 0 && (k > 1 || adfBearing(sim)) ? sim.get(`ADF RADIAL:${k}`, 'degrees') : null, label, kind: 'ADF', color };
        const ok = sim.get(`NAV HAS NAV:${k}`, 'bool') > 0 && sim.get(`NAV HAS LOCALIZER:${k}`, 'bool') <= 0; // radial FROM the station; bearing TO it = radial + 180
        return { rel: ok ? sim.get(`NAV RADIAL:${k}`, 'degrees') + 180 - heading(sim) : null, label, kind: 'VOR', color };
    }
    /** Altitude on the preselector. The sim's own selected altitude is another thing: autoflight.ts puts it out of reach while ALT SEL is not armed. */
    const preselected = (s) => s.get(`L:${LV.altPre}`, 'number') || s.get('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
    /** The aircraft moves away from the armed altitude: ALT ARM flashes. */
    const altMissed = (s) => { const d = preselected(s) - s.get('INDICATED ALTITUDE', 'feet'), v = s.get('VERTICAL SPEED', 'feet per minute'); return Math.abs(d) > 100 && Math.abs(v) > 200 && d * v < 0; };
    /** Autopilot / flight director modes as the EFIS-85 annunciates them (green active, white armed). */
    function apModes(sim) {
        const b = (n) => sim.get(n, 'bool') > 0;
        const appr = b('AUTOPILOT APPROACH HOLD'), apprArm = b('AUTOPILOT APPROACH ARM'), loc = b('AUTOPILOT APPROACH ACTIVE') || b('AUTOPILOT APPROACH CAPTURED');
        const bc = b('AUTOPILOT BACKCOURSE HOLD'), navHold = b('AUTOPILOT NAV1 LOCK'), hdg = b('AUTOPILOT HEADING LOCK');
        const ga = b('AUTOPILOT TAKEOFF POWER ACTIVE');
        let lat = '', latArm = '';
        if (ga)
            lat = 'GA';
        else if (bc)
            lat = 'BC';
        else if (appr && loc)
            lat = 'LOC';
        else if (navHold && !hdg)
            lat = b('GPS DRIVES NAV1') ? 'LNAV' : 'VOR';
        else if (hdg) {
            lat = 'HDG';
            if (navHold || appr)
                latArm = appr ? 'LOC' : (b('GPS DRIVES NAV1') ? 'LNAV' : 'VOR');
        }
        if (apprArm && !lat)
            latArm = 'LOC';
        const gsHold = b('AUTOPILOT GLIDESLOPE HOLD') && b('AUTOPILOT GLIDESLOPE ACTIVE');
        const sel = sim.get('L:EMB120_AP_ALTSEL', 'number');
        let vert = '', vertArm = '';
        if (ga)
            vert = 'GA';
        else if (gsHold)
            vert = 'GS';
        else if (b('AUTOPILOT ALTITUDE LOCK'))
            vert = sel === 2 ? 'ALTS' : 'ALT'; // ALTS = capturing the preselected altitude
        else if (b('AUTOPILOT FLIGHT LEVEL CHANGE'))
            vert = b('L:EMB120_AP_CLM') ? 'CLM' : 'IAS';
        else if (b('AUTOPILOT VERTICAL HOLD'))
            vert = b('L:EMB120_AP_DSC') ? 'DSC' : 'VS';
        else if (b('AUTOPILOT PITCH HOLD') && b('AUTOPILOT MASTER'))
            vert = 'PIT';
        if (b('AUTOPILOT GLIDESLOPE ARM') && !gsHold)
            vertArm = 'GS';
        else if (sel === 1)
            vertArm = 'ALTS';
        return {
            lat, latArm, vert, vertArm, ap: b('AUTOPILOT MASTER'), yd: b('AUTOPILOT YAW DAMPER'), fd: b('AUTOPILOT FLIGHT DIRECTOR ACTIVE'),
            halfBank: sim.get('AUTOPILOT MAX BANK ID', 'number') > 0, sr: sim.get(`L:${LV.softRide}`, 'number') > 0, altArm: sel > 0, altMiss: sel === 1 && altMissed(sim),
        };
    }

    /**
     * Weather radar with the WXP-85 panel: modes, 60 s of warm-up, gain, hold, target alert, and what the antenna beam can see with its tilt. The echoes come from
     * the sim's own weather radar picture (radar-image.ts), laid under the canvas of the MFD or EHSI, which is left open in the sector.
     */
    const MODES = ['OFF', 'STBY', 'TEST', 'NORM', 'WX', 'MAP'];
    const WARM = 60;
    const L$2 = (s, n) => s.get(`L:${n}`, 'number');
    const radarPower = (s) => powered(s, 'dc1') && powered(s, 'ac_ess') && !cb(s, 'J21', 'J22');
    const radarMode = (s) => (radarPower(s) ? MODES[clamp$1(Math.round(L$2(s, LV.wxMode)), 0, 5)] : 'OFF');
    /** Transmitting, or drawing its test pattern: a mode is on and the warm-up is over. */
    const radarReady = (s) => { const t0 = L$2(s, LV.wxOn); return MODES.indexOf(radarMode(s)) >= 2 && t0 > 0 && s.get('E:SIMULATION TIME', 'second') - t0 >= WARM; };
    const wxRange = (s) => WX_RANGES[clamp$1(Math.round(L$2(s, LV.wxRange)), 0, WX_RANGES.length - 1)];
    /** Keeps the time the warm-up started; the hold is lost with the power. */
    function radarStep(s) {
        const on = radarMode(s) !== 'OFF', t = s.get('E:SIMULATION TIME', 'second'), t0 = L$2(s, LV.wxOn);
        if (!on) {
            if (t0)
                s.setL(LV.wxOn, 0);
            if (L$2(s, LV.wxHold))
                s.setL(LV.wxHold, 0);
        }
        else if (!t0 || t0 > t + 1)
            s.setL(LV.wxOn, t || 1e-3);
    }
    /** Mode annunciator: alternates with GAIN below the highest gain, and with HOLD. */
    function radarLabel(s) {
        const m = radarMode(s);
        if (m === 'OFF')
            return '';
        const extra = L$2(s, LV.wxHold) > 0 ? 'HOLD' : L$2(s, LV.wxGain) > 0 && (m === 'NORM' || m === 'WX' || m === 'MAP') ? 'GAIN' : '';
        return extra && s.now() % 2000 >= 1000 ? extra : m;
    }
    /** The yellow T in its box: target alert armed and the radar neither off nor in standby. It would flash for a storm 60 to 160 NM ahead, but a script cannot read the sim's radar picture. */
    const targetBox = (s) => L$2(s, LV.wxTgt) > 0 && MODES.indexOf(radarMode(s)) >= 2;
    function drawTarget(c, x, y) { c.strokeStyle = C.yellow; c.lineWidth = 2; c.strokeRect(x - 11, y - 11, 22, 22); text(c, 'T', x, y + 1, C.yellow, 18, 'center'); }
    const HALF_BEAM = 4; // half the width of the beam of a 12 inch dish, deg [EST]
    const TOPS = 45000; // no echoes above, ft [EST]
    /** Height of a ray above the aircraft's level at d NM, ft: angle up, plus the curve of the earth (4/3 radius). */
    const ray = (deg, d) => d * 6076 * Math.tan(rad(deg)) + 0.662 * d * d;
    /** Antenna angle to the horizon at this azimuth: the knob, and with STB off the pitch and bank of the aircraft too. */
    function beamAngle(s, az) {
        const tilt = L$2(s, LV.wxTilt);
        if (L$2(s, LV.wxStab) <= 0)
            return tilt;
        return tilt - s.get('PLANE PITCH DEGREES', 'degrees') * Math.cos(rad(az)) + s.get('PLANE BANK DEGREES', 'degrees') * Math.sin(rad(az));
    }
    /** Distances the beam gives echoes from at this azimuth, NM: weather while it is between the ground and the highest tops; ground (MAP) where it touches it. */
    function seen$1(s, az, nm, ground) {
        const h = Math.max(0, s.get('PLANE ALT ABOVE GROUND', 'feet')), alt = s.get('PLANE ALTITUDE', 'feet'), a = beamAngle(s, az), N = 40;
        let from = -1, to = 0;
        for (let k = 1; k <= N; k++) {
            const d = (k / N) * nm, low = ray(a - HALF_BEAM, d), high = ray(a + HALF_BEAM, d), ok = ground ? h + low <= 0 && h + high >= -h : alt + low < TOPS && h + high > 0;
            if (ok) {
                if (from < 0)
                    from = ((k - 1) / N) * nm;
                to = d;
            }
        }
        return from < 0 ? [nm, nm] : [ground ? from : 0, to];
    }
    /**
     * Opens the sector of +-half deg of the canvas for the picture beneath, and closes again what the beam does not reach. TEST draws its colour bands instead, sized for the 25 NM range
     * as the manual says; which band lies where is an estimate.
     */
    function openSector(c, s, cx, cy, r, half, nm, dim = 1) {
        if (!radarReady(s))
            return null;
        const mode = radarMode(s), a0 = rad(-90 - half), a1 = rad(-90 + half);
        if (mode === 'TEST') {
            c.save();
            c.beginPath();
            c.moveTo(cx, cy);
            c.arc(cx, cy, r, a0, a1);
            c.closePath();
            c.clip();
            for (const [n0, n1, col] of [[4, 8, '#18b030'], [8, 12, '#f0d820'], [12, 16, '#f02828'], [16, 20, '#e040e0'], [20, 23, '#18b030']]) {
                c.strokeStyle = col;
                c.lineWidth = ((n1 - n0) / nm) * r;
                c.beginPath();
                c.arc(cx, cy, ((n0 + n1) / 2 / nm) * r, a0, a1);
                c.stroke();
            }
            c.restore();
            return null;
        }
        c.save();
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, r, a0, a1);
        c.closePath();
        c.clip();
        c.clearRect(cx - r, cy - r, 2 * r, r + 1);
        c.restore();
        const STEP = 5;
        c.fillStyle = C.black;
        for (let az = -half; az < half; az += STEP) {
            const [d0, d1] = seen$1(s, az + STEP / 2, nm, mode === 'MAP'), b0 = rad(az - 90 - 0.2), b1 = rad(az - 90 + STEP + 0.2);
            if (d0 > 0) {
                c.beginPath();
                c.moveTo(cx, cy);
                c.arc(cx, cy, (d0 / nm) * r, b0, b1);
                c.closePath();
                c.fill();
            }
            if (d1 < nm) {
                c.beginPath();
                c.arc(cx, cy, r + 2, b0, b1);
                c.arc(cx, cy, (d1 / nm) * r, b1, b0, true);
                c.closePath();
                c.fill();
            }
        }
        return { cx, cy, r, nm, mode, dim };
    }
    /** Rain rates where the colours begin, mm/h: green, yellow, red, magenta. Each step of the gain knob below MAX takes the light echoes away [levels: usual ones of the Collins WXR; gain steps EST]. */
    const levels = (gain) => [0.75, 4, 12.7, 50.8].map((v) => v * 2.2 ** gain);
    /** Colours of the picture: NORM green, yellow, red; WX the same with red blinking to black once a second, and magenta above it. */
    function echoColors(mode, gain, blink) {
        const [g, y, r, m] = levels(gain), red = '#f02020ff';
        return [['#00000000', g], ['#10a828ff', y], ['#e8d020ff', r], [red, m], [mode === 'WX' ? '#e030e0ff' : '#f02020ff', m]];
    }

    const host = (typeof globalThis !== 'undefined' ? globalThis : window);
    const hex = (h) => { const b = (i) => parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16); return b(0) + b(1) * 256 + b(2) * 65536 + (h.length > 7 ? b(3) * 16777216 : 0); };
    /** Ground mapping: water black, then cyan, yellow, magenta; by the height of the terrain, as the sim gives no strength of the echo [EST]. */
    const GROUND = ['#000000', '#0c8c98', '#14b4c0', '#c8b41c', '#e0c824', '#d838d0'].map(hex);
    /** The radar picture of one screen, under its canvas. Asks the sim for a map only when the radar is first shown. */
    class RadarImage {
        constructor(root, id, x, y, w, h) {
            this.id = id;
            this.box = document.createElement('div');
            this.img = document.createElement('img');
            this.uid = null;
            this.asked = false;
            this.sent = '';
            this.at = 0;
            this.pos = null;
            this.src = '';
            this.now = null;
            this.ask = null;
            this.boundAt = 0;
            this.held = 0;
            this.box.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;overflow:hidden;background:#000;display:none`;
            this.img.style.cssText = 'position:absolute';
            this.box.appendChild(this.img);
            root.appendChild(this.box);
        }
        call(n, ...a) { var _a; (_a = host.Coherent) === null || _a === void 0 ? void 0 : _a.call(n, this.uid, ...a); }
        bind() {
            if (this.asked || !host.RegisterViewListener || !host.Coherent)
                return;
            this.asked = true;
            const m = host.RegisterViewListener('JS_LISTENER_MAPS', () => {
                // The sim gives the map a new number whenever it makes it again (new size, end of a pause): always take the last one, and give it size and place at once, or its picture never comes.
                m.on('MapBinded', ((b, uid) => {
                    if (!b || b.friendlyName !== this.id)
                        return;
                    this.uid = uid;
                    this.sent = '';
                    this.at = 0;
                    this.src = '';
                    this.boundAt = Date.now();
                    this.call('SHOW_MAP', true);
                    if (this.now)
                        this.push(this.now[0], this.now[1]);
                }));
                m.on('MapUpdated', ((uid, src) => { if (uid === this.uid && src && this.src !== src) {
                    this.src = src;
                    this.img.src = src;
                } }));
                this.ask = () => { this.boundAt = Date.now(); m.trigger('JS_BIND_BINGMAP', this.id, 0); };
                this.ask();
            });
        }
        /** After every draw of the screen: where the picture goes (null = no radar on it). */
        update(s, w) {
            const show = w ? 'block' : 'none';
            if (this.box.style.display !== show)
                this.box.style.display = show;
            this.now = w ? [s, w] : null;
            if (!w)
                return;
            this.bind();
            if (this.ask && !this.src && Date.now() - this.boundAt > 5000)
                this.ask(); // no picture after 5 s: ask again
            const ground = w.mode === 'MAP', st = this.img.style, hold = s.get(`L:${LV.wxHold}`, 'number') > 0;
            st.left = `${w.cx - w.r}px`;
            st.top = `${w.cy - w.r}px`;
            st.width = st.height = `${2 * w.r}px`;
            st.opacity = String(w.dim);
            const hdg = s.get('PLANE HEADING DEGREES TRUE', 'degrees');
            if (hold) {
                if (!ground)
                    st.transform = `rotate(${(hdg - this.held).toFixed(1)}deg)`;
            } // HLD: the held picture stays still on the screen, also in a turn
            else {
                this.held = hdg;
                st.transform = ground ? `rotate(${(-hdg).toFixed(1)}deg)` : '';
            } // the weather comes heading up, the ground map north up
            if (this.uid !== null)
                this.push(s, w);
        }
        /** Sends what changed to the sim's map. The red of WX does not blink as on the aircraft: the sim repaints its map a slice at a time, and a change of colours twice a second left red wedges on the screen (seen 28/12/2026). */
        push(s, w) {
            var _a, _b;
            const ground = w.mode === 'MAP', hold = s.get(`L:${LV.wxHold}`, 'number') > 0;
            const gain = s.get(`L:${LV.wxGain}`, 'number'), blink = false, key = `${w.mode}|${gain}|${blink}|${w.r}`, R = host.EWeatherRadar;
            if (key !== this.sent) {
                if (this.sent.split('|')[3] !== String(w.r))
                    this.call('SET_MAP_RESOLUTION', 2 * w.r, 2 * w.r);
                if (this.sent.split('|')[0] !== w.mode) {
                    this.call('SET_MAP_HEIGHT_COLORS', ground ? GROUND : [0, 0]);
                    this.call('SET_MAP_ALTITUDE_RANGE', ground ? -1200 : -3e4, ground ? 6000 : 60000);
                    this.call('SET_MAP_CLEAR_COLOR', 0);
                    this.call('SHOW_MAP_WEATHER', ground ? (_a = R === null || R === void 0 ? void 0 : R.OFF) !== null && _a !== void 0 ? _a : 'Off' : (_b = R === null || R === void 0 ? void 0 : R.HORIZONTAL) !== null && _b !== void 0 ? _b : 'Horizontal', (120 * Math.PI) / 180);
                }
                if (!ground) {
                    const q = echoColors(w.mode, gain);
                    this.call('SET_MAP_WEATHER_RADAR_COLORS', q.map(([c]) => hex(c)), q.map(([, v]) => v));
                }
                this.sent = key;
            }
            if (s.now() - this.at < 200)
                return;
            this.at = s.now();
            const lat = s.get('PLANE LATITUDE', 'degrees'), long = s.get('PLANE LONGITUDE', 'degrees');
            if (!hold || !this.pos)
                this.pos = typeof LatLong === 'function' ? new LatLong(lat, long) : { __Type: 'LatLong', lat, long }; // HLD keeps the picture where it was
            if (this.pos)
                this.call('SET_MAP_PARAMS', this.pos, w.nm * 1852);
        }
    }

    /**
     * What the sim's autopilot does not have of the Collins one: two computers with a transfer switch, ALT SEL as a mode of its own, CLIMB and DSC, the turn knob, the vertical trim switch in every
     * mode, SYNC on the control wheel, and the electric trim switch that lets the autopilot go. The sim flies the modes; this only sends it references.
     * Local variables: EMB120_AP_CLM / _DSC (mode in use), EMB120_AP_ALTSEL (0 off, 1 armed, 2 capturing), EMB120_ALT_PRE (altitude preselector), EMB120_AP_TURN (turn knob, degrees, right +), EMB120_AP_WHL
     * (a counter: every notch of the pedestal switch adds or takes one), EMB120_AP_HOLD (+1 / -1 while that switch is held), EMB120_AP_SYNC (1 = the servos are let go), EMB120_AP_XFR (computer in use), EMB120_AP_PUP (the lights flash after power-up), EMB120_AP_COLD (no vertical modes yet).
     */
    const on = (s, n) => s.get(n, 'bool') > 0;
    const lv = (s, n) => s.get(`L:EMB120_${n}`, 'number');
    const FLC = 'AUTOPILOT FLIGHT LEVEL CHANGE', VSH = 'AUTOPILOT VERTICAL HOLD', ALT = 'AUTOPILOT ALTITUDE LOCK', GS$1 = 'AUTOPILOT GLIDESLOPE ACTIVE', AP = 'AUTOPILOT MASTER', GA = 'AUTOPILOT TAKEOFF POWER ACTIVE', PIT = 'AUTOPILOT PITCH HOLD';
    const HDG = 'AUTOPILOT HEADING LOCK', NAV$1 = 'AUTOPILOT NAV1 LOCK', APR = 'AUTOPILOT APPROACH HOLD', BC = 'AUTOPILOT BACKCOURSE HOLD';
    const ias$1 = (s) => s.get('AIRSPEED INDICATED', 'knots'), vs = (s) => s.get('VERTICAL SPEED', 'feet per minute');
    const alt = (s) => s.get('INDICATED ALTITUDE', 'feet'), slot = (s) => s.get('AUTOPILOT ALTITUDE LOCK VAR', 'feet');
    const lateral = (s) => [HDG, NAV$1, APR, BC].some((v) => on(s, v));
    /** A flight guidance computer with its supplies in: 1 = D19 to D21, 2 = D22 to D24. */
    const fgcOk = (s, k) => !failing(s, 'AP_COMP', k) && !(k === 1 ? cb(s, 'D19', 'D20', 'D21') : cb(s, 'D22', 'D23', 'D24'));
    /** Computer in use, chosen with the AP transfer switches of the glareshield; without the breaker of the transfer box it is always the pilot's [EST]. */
    const computer = (s) => (s.get(`L:${LV.apXfr}`, 'number') > 0 && !cb(s, 'D18') ? 2 : 1);
    /** Speed of CLIMB: 170 KIAS at sea level, 155 at 20,000 ft and above (computer P/N 622-8135-402 MOD 71). */
    const climbSpeed = (ft) => 170 - 15 * Math.min(1, Math.max(0, ft / 20000));
    const DSC_VS = -2e3; // average rate of DSC
    const clear = (s) => { s.setL('EMB120_AP_CLM', 0); s.setL('EMB120_AP_DSC', 0); };
    /** Vertical modes wait for a flight director lateral mode or the autopilot, for the glideslope to be let go and for the 3 minutes after power-up. */
    const locked = (s) => on(s, GS$1) || lv(s, 'AP_COLD') > 0 || (!on(s, AP) && !lateral(s) && !on(s, GA));
    const HIGH = 99900, LOW = 0; // selected altitudes the aircraft never reaches
    /**
     * ALT of the sim flies to its selected altitude whatever that is, also when it changes later (seen in flight, 29 Dec 2026). So while ALT is on that altitude is the one held, not the preselector's, and it is
     * moved before a mode is changed: on to the altitude of now, off to the preselected one or out of reach, or the sim would capture again at once. `told` is what was sent here, for Autoflight to know.
     */
    let told = null, altAsked = false;
    function setSlot(s, v) { told = v; s.key('AP_ALT_VAR_SET_ENGLISH', v); }
    function leaveAlt(s) { if (on(s, ALT))
        setSlot(s, lv(s, 'AP_ALTSEL') > 0 ? preselected(s) : vs(s) < 0 ? LOW : HIGH); }
    function dropVertical(s) { leaveAlt(s); clear(s); if (on(s, FLC))
        s.key('FLIGHT_LEVEL_CHANGE'); if (on(s, VSH))
        s.key('AP_PANEL_VS_HOLD'); if (on(s, ALT))
        s.key('AP_ALT_HOLD'); }
    function pressIas(s) {
        if (locked(s))
            return;
        leaveAlt(s);
        const was = lv(s, 'AP_CLM') > 0;
        clear(s);
        s.key('AP_SPD_VAR_SET', Math.round(ias$1(s)));
        if (!(was && on(s, FLC)))
            s.key('FLIGHT_LEVEL_CHANGE'); // from CLM the sim's mode is already the right one
    }
    function pressVs(s) {
        if (locked(s))
            return;
        leaveAlt(s);
        const was = lv(s, 'AP_DSC') > 0;
        clear(s);
        s.key('AP_VS_VAR_SET_ENGLISH', Math.round(vs(s) / 100) * 100);
        if (!(was && on(s, VSH)))
            s.key('AP_PANEL_VS_HOLD');
    }
    function pressAlt(s) { if (locked(s))
        return; clear(s); if (lv(s, 'AP_ALTSEL') > 1)
        s.setL('EMB120_AP_ALTSEL', 0); if (on(s, ALT))
        leaveAlt(s);
    else {
        setSlot(s, Math.round(alt(s)));
        altAsked = true;
    } s.key('AP_ALT_HOLD'); }
    function pressAltSel(s) { if (on(s, GS$1) || lv(s, 'AP_COLD') > 0)
        return; s.setL('EMB120_AP_ALTSEL', lv(s, 'AP_ALTSEL') > 0 ? 0 : 1); }
    function pressClimb(s) {
        if (locked(s))
            return;
        const was = lv(s, 'AP_CLM') > 0;
        clear(s);
        if (was) {
            if (on(s, FLC))
                s.key('FLIGHT_LEVEL_CHANGE');
            return;
        }
        s.setL('EMB120_AP_CLM', 1);
        s.setL('EMB120_AP_ALTSEL', 1);
        if (on(s, ALT))
            setSlot(s, preselected(s));
        s.key('AP_SPD_VAR_SET', Math.round(climbSpeed(alt(s))));
        if (!on(s, FLC))
            s.key('FLIGHT_LEVEL_CHANGE'); // CLIMB and DSC arm ALT SEL by themselves
    }
    function pressDescent(s) {
        if (locked(s))
            return;
        const was = lv(s, 'AP_DSC') > 0;
        clear(s);
        if (was) {
            if (on(s, VSH))
                s.key('AP_PANEL_VS_HOLD');
            return;
        }
        s.setL('EMB120_AP_DSC', 1);
        s.setL('EMB120_AP_ALTSEL', 1);
        if (on(s, ALT))
            setSlot(s, preselected(s));
        s.key('AP_VS_VAR_SET_ENGLISH', Math.min(0, Math.round(vs(s) / 100) * 100));
        if (!on(s, VSH))
            s.key('AP_PANEL_VS_HOLD');
    }
    /** NAV and APPR: until the course is captured the selected heading is flown, so HDG comes on with them. */
    function pressNav(s, event) {
        if (!on(s, event === 'AP_NAV1_HOLD' ? NAV$1 : APR) && !on(s, HDG) && Math.abs(s.get('NAV CDI:1', 'number')) > 60)
            s.key('AP_PANEL_HEADING_HOLD');
        s.key(event);
    }
    const wheel = (s, dir) => s.setL('EMB120_AP_WHL', lv(s, 'AP_WHL') + dir);
    class Autoflight {
        constructor() {
            this.seen = null;
            this.since = 0; // when the mode in use was selected: the sim takes a moment to report it
            this.mode = '';
            this.offset = 0; // knots added to the climb profile by the trim switch
            this.rate = 0;
            this.goal = DSC_VS;
            this.stepAt = 0;
            this.sent = 0;
            this.held = null;
            this.lockAt = -1e9;
            this.altKeyAt = -1e9; // altitude held, since when, and when ALT was last asked for by a key
            this.slotSent = null;
            this.slotAt = 0;
            this.slotOld = NaN;
            this.slotIs = 0;
            this.slotOk = true; // sent, when, what stood there before, what the sim reads back for it, and whether it has
            this.far = HIGH;
            this.pre = 0;
            this.lockWas = false;
            this.capAt = 0;
            this.sync = 0;
            this.wasOn = false;
            this.resumeAt = 0;
            this.modes = [];
            this.vsNow = 0;
            this.iasNow = 0;
            this.heard = false;
            this.trimmed = false;
            this.apWas = null;
            this.xfr = null;
            this.okWas = null;
            this.pupUntil = 0;
            this.coldUntil = 0;
            this.bank = null;
            this.bankAt = 0;
            this.sign = -1;
            this.wrongAt = 0;
            this.dropAt = 0;
            this.holdAt = 0;
            this.slewAt = 0;
            this.dropped = false;
            this.navWant = '';
            /** True while the servos are off only because SYNC is pressed: no disconnect warning. */
            this.syncing = false;
            this.noPitchAt = 0;
            this.pitchAsked = 0;
            this.knobWas = 0;
            this.limitAt = 0;
        }
        step(s, now, ground) {
            var _a, _b;
            if (!this.heard) {
                this.heard = true;
                (_a = s.onKey) === null || _a === void 0 ? void 0 : _a.call(s, ['ELEV_TRIM_UP', 'ELEV_TRIM_DN'], () => { this.trimmed = true; });
                (_b = s.onKey) === null || _b === void 0 ? void 0 : _b.call(s, ['AP_ALT_HOLD', 'AP_ALT_HOLD_ON', 'AP_PANEL_ALTITUDE_HOLD', 'AP_PANEL_ALTITUDE_ON'], () => { altAsked = true; });
            }
            if (this.trimmed) {
                this.trimmed = false;
                if (on(s, AP))
                    s.key('AUTOPILOT_OFF');
            } // the electric trim switch lets the autopilot go
            this.computers(s, now);
            this.engage(s, now);
            this.basicPitch(s, now);
            this.vertical(s, now);
            this.altitude(s, now);
            this.preselector(s, now);
            this.turnWheel(s, now);
            this.syncButton(s, now, ground);
            this.turnKnob(s, now);
        }
        /** Transfer switch, loss of the computer in use, and what follows its power-up. */
        computers(s, now) {
            const k = computer(s), ok = fgcOk(s, k) && powered(s, 'dc2');
            if (this.okWas === null) {
                this.okWas = ok;
                this.xfr = k;
            }
            if (k !== this.xfr) {
                this.xfr = k;
                if (on(s, AP))
                    s.key('AUTOPILOT_OFF');
            }
            if (ok && !this.okWas) {
                this.pupUntil = now + 5000;
                this.coldUntil = now + 180000;
            }
            if (!ok && this.okWas) {
                if (on(s, AP))
                    s.key('AUTOPILOT_OFF');
                s.key('YAW_DAMPER_OFF'); // ON and OFF, never the toggle: the sim moves the yaw damper by itself when the autopilot changes
            }
            this.okWas = ok;
            s.setL('EMB120_AP_PUP', now < this.pupUntil ? 1 : 0);
            s.setL('EMB120_AP_COLD', now < this.coldUntil ? 1 : 0);
            // the autopilot follows the navigation source of the side whose computer is in use
            const src = s.get(`L:${LV.navSource(k)}`, 'number'), gps = src === 2, rx = gps ? 0 : src === 1 ? 3 - k : k, want = `${rx}`;
            if (want !== this.navWant) {
                const first = this.navWant === '';
                this.navWant = want;
                if (!first || rx !== 1) {
                    if (gps !== on(s, 'GPS DRIVES NAV1'))
                        s.key('TOGGLE_GPS_DRIVES_NAV1');
                    if (rx)
                        s.key('AP_NAV_SELECT_SET', rx);
                }
            }
        }
        /** What engaging and letting go do to the modes. */
        engage(s, now) {
            const ap = on(s, AP);
            if (this.apWas === null)
                this.apWas = ap;
            if (ap && !this.apWas && !this.syncing) { // engaging cancels the vertical modes and go-around, brings the yaw damper on, and keeps the bank of the moment
                dropVertical(s);
                if (on(s, GA))
                    s.key('AUTO_THROTTLE_TO_GA');
                s.key('YAW_DAMPER_ON');
                if (!lateral(s))
                    this.holdBank(s, now);
            }
            if (!ap && this.apWas && !this.syncing && !lateral(s))
                dropVertical(s); // let go in the basic lateral mode: the flight director loses its vertical modes too
            if (!ap && !this.syncing)
                this.bank = null;
            this.apWas = ap;
        }
        /**
         * Basic vertical mode: engaged without a vertical mode, the autopilot holds the pitch attitude of the moment. systems.cfg asks the sim for it (default_pitch_mode = 1); if the sim comes out of another mode
         * without it, nothing would command the elevator, so it is asked for here, three times at most.
         */
        basicPitch(s, now) {
            if (!on(s, AP) || this.syncing || [VSH, FLC, ALT, GS$1, GA, PIT].some((v) => on(s, v))) {
                this.noPitchAt = 0;
                if (!on(s, AP) || on(s, PIT))
                    this.pitchAsked = 0;
                return;
            }
            if (!this.noPitchAt) {
                this.noPitchAt = now;
                return;
            }
            if (now - this.noPitchAt < 1000 || this.pitchAsked >= 3)
                return;
            this.pitchAsked++;
            this.noPitchAt = now;
            s.key('AP_PITCH_LEVELER_ON');
            s.key('SYNC_FLIGHT_DIRECTOR_PITCH'); // the first takes 0 deg as its reference, the second the attitude of now
        }
        holdBank(s, now) { const b = -s.get('PLANE BANK DEGREES', 'degrees'); this.bank = Math.abs(b) < 5 ? 0 : Math.max(-30, Math.min(30, b)); this.bankAt = now; this.wrongAt = 0; }
        /**
         * Turn knob: up to 30 deg of bank. Out of its detent it takes HDG, NAV and B/C off; it does nothing in APPR, nor while SYNC is pressed. Back in the detent the wings are levelled; a bank flown with SYNC or
         * found on engaging is kept until the knob moves or a lateral mode is chosen. The sign of the sim's bank reference is checked against what the aircraft does.
         */
        turnKnob(s, now) {
            var _a;
            const k = lv(s, 'AP_TURN'), apr = on(s, APR);
            if (!on(s, AP) || this.syncing || apr) {
                if (apr)
                    this.bank = null;
                return;
            }
            if (k !== 0) {
                if (this.bank !== k) {
                    this.bank = k;
                    this.bankAt = now;
                    this.wrongAt = 0;
                }
                if (lateral(s) && now - this.dropAt > 1000) {
                    this.dropAt = now;
                    if (on(s, HDG))
                        s.key('AP_PANEL_HEADING_HOLD');
                    if (on(s, BC))
                        s.key('AP_BC_HOLD');
                    if (on(s, NAV$1))
                        s.key('AP_NAV1_HOLD');
                }
            }
            else if (lateral(s)) {
                this.bank = null;
                return;
            }
            else if (this.bank !== null && this.knobWas !== 0) {
                this.bank = 0;
                this.bankAt = now;
            }
            this.knobWas = k;
            if (this.bank === null)
                return;
            if (!on(s, 'AUTOPILOT BANK HOLD') && now - this.dropAt > 500) {
                this.dropAt = now;
                s.key('AP_BANK_HOLD_ON');
            }
            const real = -s.get('PLANE BANK DEGREES', 'degrees');
            if (Math.abs(this.bank) >= 10 && real * this.bank < 0 && Math.abs(real) > 5 && now - this.bankAt > 5000) {
                if (!this.wrongAt)
                    this.wrongAt = now;
                else if (now - this.wrongAt > 2000) {
                    this.sign = -this.sign;
                    this.bankAt = now;
                    this.wrongAt = 0;
                }
            }
            else
                this.wrongAt = 0;
            (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, 'AUTOPILOT BANK HOLD REF', 'degrees', this.sign * this.bank);
        }
        vertical(s, now) {
            const clm = lv(s, 'AP_CLM') > 0, dsc = lv(s, 'AP_DSC') > 0, m = clm ? 'CLM' : dsc ? 'DSC' : '';
            if (m !== this.mode) {
                this.mode = m;
                this.since = now;
                this.offset = 0;
                this.goal = DSC_VS;
                this.rate = Math.min(0, Math.round(vs(s) / 100) * 100);
                this.stepAt = now;
                this.sent = 0;
            }
            if (!m || this.syncing)
                return;
            if (now - this.since > 1500 && !on(s, clm ? FLC : VSH)) {
                clear(s);
                return;
            } // captured the altitude, or another mode was selected
            if (clm) {
                const v = Math.round(climbSpeed(alt(s)) + this.offset);
                if (v !== this.sent) {
                    this.sent = v;
                    s.key('AP_SPD_VAR_SET', v);
                }
            }
            else if (this.rate !== this.goal && now - this.stepAt >= 1000) {
                this.stepAt = now;
                const d = this.goal - this.rate;
                this.rate += Math.sign(d) * Math.min(100, Math.abs(d));
                s.key('AP_VS_VAR_SET_ENGLISH', this.rate);
            } // a gradual descent: 100 ft/min more each second [EST]
        }
        /** The altitude held: the preselected one after a capture, else the one at which ALT was pressed; the trim switch moves it by 25 ft. */
        altitude(s, now) {
            const lock = on(s, ALT);
            if (altAsked) {
                altAsked = false;
                this.altKeyAt = now;
            }
            const rise = lock && !this.lockWas, asked = now - this.altKeyAt < 1500;
            // ALT SEL: capture when the sim levels off for the preselected altitude; ALT ARM stays lit until it is held
            const sel = lv(s, 'AP_ALTSEL'), capture = sel === 1 && rise && !asked && Math.abs(preselected(s) - alt(s)) < 1500;
            if (capture) {
                s.setL('EMB120_AP_ALTSEL', 2);
                this.capAt = now;
            }
            else if (sel === 2 && (!lock || now - this.capAt > 30000 || (now - this.capAt > 2000 && Math.abs(preselected(s) - alt(s)) < 40 && Math.abs(vs(s)) < 200)))
                s.setL('EMB120_AP_ALTSEL', lock ? 0 : 1);
            if (sel && on(s, GS$1))
                s.setL('EMB120_AP_ALTSEL', 0);
            this.lockWas = lock;
            if (!lock)
                this.held = null;
            else if (rise || this.held === null) {
                this.held = capture || (sel === 2 && !rise) ? preselected(s) : Math.round(alt(s));
                this.lockAt = now;
            }
        }
        /** Keeps the sim's selected altitude: the one held while ALT is on, else the preselected one, or out of reach while a vertical mode flies with ALT SEL off, since the sim would arm it by itself. A change from outside (a key, a hardware panel) moves the preselector. */
        preselector(s, now) {
            const cur = slot(s);
            if (this.slotSent === null) {
                this.slotSent = this.slotIs = cur;
                if (!lv(s, 'ALT_PRE'))
                    s.setL('EMB120_ALT_PRE', Math.round(cur / 100) * 100);
                this.pre = preselected(s);
                return;
            }
            if (told !== null) {
                this.slotSent = this.slotIs = told;
                told = null;
                this.slotOk = false;
                this.slotAt = now;
                this.slotOld = cur;
            }
            if (Math.abs(cur - this.slotIs) <= 1)
                this.slotOk = true;
            else if (now - this.slotAt > 1500 && !this.slotOk) {
                if (cur !== this.slotOld) {
                    this.slotIs = cur;
                    this.slotOk = true;
                }
                else if (now - this.slotAt > 5000)
                    this.slotSent = this.slotIs = cur;
            } // the sim made another value of it, or did not take it: then once more
            else if (this.slotOk) {
                const d = cur - this.slotIs, fake = this.slotSent === HIGH || this.slotSent === LOW, step = fake ? Math.abs(d) <= 5000 : this.held !== null && Math.abs(d) <= 1000 && d % 100 === 0;
                this.slotSent = this.slotIs = cur; // a step counts from the preselector
                if (now - this.lockAt > 2000 && (step || cur <= 45000))
                    s.setL('EMB120_ALT_PRE', Math.max(0, step ? preselected(s) + d : cur)); // as ALT comes on the sim may write the altitude of the moment itself
            }
            const pre = preselected(s);
            if (pre !== this.pre) {
                this.pre = pre;
                if (lv(s, 'AP_ALTSEL') === 2) {
                    s.setL('EMB120_AP_ALTSEL', 1);
                    if (on(s, ALT)) {
                        this.held = null;
                        leaveAlt(s);
                        s.key('AP_ALT_HOLD');
                    }
                }
            } // the knob turned while capturing: back to armed, without a vertical mode
            const v = vs(s), ref = s.get('AUTOPILOT AIRSPEED HOLD VAR', 'knots'), flc = on(s, FLC);
            if (this.far === HIGH ? v < -300 || (flc && v < 100 && ias$1(s) < ref - 5) : v > 300 || (flc && v > -100 && ias$1(s) > ref + 5))
                this.far = this.far === HIGH ? LOW : HIGH;
            const free = (on(s, AP) || on(s, 'AUTOPILOT FLIGHT DIRECTOR ACTIVE')) && !on(s, ALT) && lv(s, 'AP_ALTSEL') <= 0 && !this.syncing, want = this.held !== null ? this.held : free ? this.far : pre;
            if (told === null && want !== this.slotSent && now - this.slotAt > 300)
                this.select(s, now, want);
        }
        select(s, now, v) { this.slotOld = slot(s); this.slotSent = this.slotIs = v; this.slotOk = false; this.slotAt = now; s.key('AP_ALT_VAR_SET_ENGLISH', v); }
        turnWheel(s, now) {
            const n = lv(s, 'AP_WHL'), d = this.seen === null ? 0 : n - this.seen, h = Math.sign(lv(s, 'AP_HOLD'));
            this.seen = n;
            // basic pitch mode: 15 deg up, 10 down; the sim's own limit is the same both ways. Beyond them it comes back
            const nose = -s.get('PLANE PITCH DEGREES', 'degrees'), room = (up) => (up ? nose < 15 : nose > -10);
            if (on(s, AP) && !this.syncing && ![VSH, FLC, ALT, GS$1, GA].some((v) => on(s, v)) && (nose > 15.5 || nose < -10.5) && now - this.limitAt > 500) {
                this.limitAt = now;
                s.key(nose > 0 ? 'AP_PITCH_REF_INC_DN' : 'AP_PITCH_REF_INC_UP');
            }
            if (on(s, GS$1))
                return; // dead after glideslope capture
            if (!h) {
                this.holdAt = 0;
                this.dropped = false;
            }
            else { // held for more than a second: the vertical mode goes off, and the pitch attitude moves 1 deg/s until it is released
                if (!this.holdAt)
                    this.holdAt = now;
                if (now - this.holdAt > 1000) {
                    if (!this.dropped) {
                        this.dropped = true;
                        if (!on(s, GA))
                            dropVertical(s);
                        this.slewAt = now;
                    }
                    if (now - this.slewAt >= 500) {
                        this.slewAt = now;
                        if (room(h > 0))
                            s.key(h > 0 ? 'AP_PITCH_REF_INC_UP' : 'AP_PITCH_REF_INC_DN');
                    }
                }
            }
            if (!d)
                return;
            if (on(s, ALT) && this.held !== null)
                this.held += 25 * d;
            else if (this.mode === 'CLM')
                this.offset -= d; // nose up = slower
            else if (this.mode === 'DSC') {
                this.goal = Math.min(0, this.goal + 200 * d);
                this.rate = this.goal;
                s.key('AP_VS_VAR_SET_ENGLISH', this.rate);
            }
            else if (on(s, VSH))
                s.key('AP_VS_VAR_SET_ENGLISH', Math.round(s.get('AUTOPILOT VERTICAL HOLD VAR', 'feet per minute') / 200) * 200 + d * 200);
            else if (on(s, FLC))
                s.key('AP_SPD_VAR_SET', Math.round(s.get('AUTOPILOT AIRSPEED HOLD VAR', 'knots')) - d);
            else if (room(d > 0))
                for (let k = 0; k < Math.min(10, Math.abs(d)); k++)
                    s.key(d > 0 ? 'AP_PITCH_REF_INC_UP' : 'AP_PITCH_REF_INC_DN');
        }
        syncButton(s, now, ground) {
            const q = lv(s, 'AP_SYNC') > 0 ? 1 : 0;
            if (q && !this.sync) {
                if (on(s, GS$1) || ground) {
                    s.setL('EMB120_AP_SYNC', 0);
                    return;
                } // no effect while the glideslope is tracked
                if (on(s, GA))
                    s.key('AUTO_THROTTLE_TO_GA'); // SYNC cancels go-around
                this.wasOn = on(s, AP);
                if (this.wasOn) {
                    this.syncing = true;
                    const M = [[HDG, 'AP_PANEL_HEADING_HOLD'], [NAV$1, 'AP_NAV1_HOLD'], [APR, 'AP_APR_HOLD'], [VSH, 'AP_PANEL_VS_HOLD'], [FLC, 'FLIGHT_LEVEL_CHANGE'], [ALT, 'AP_ALT_HOLD']];
                    this.modes = M.filter(([v]) => on(s, v));
                    s.key('AUTOPILOT_OFF');
                }
            }
            if (!q && this.sync) {
                if (this.wasOn)
                    s.key('AUTOPILOT_ON');
                this.resumeAt = now + 600;
                this.vsNow = Math.round(vs(s) / 100) * 100;
                this.iasNow = Math.round(ias$1(s));
            }
            this.sync = q;
            if (this.resumeAt && now >= this.resumeAt) { // the modes stay, their references become those of the moment
                this.resumeAt = 0;
                const had = (v) => (this.wasOn ? this.modes.some(([n]) => n === v) : on(s, v));
                if (had(VSH)) {
                    this.rate = this.goal = Math.min(0, this.vsNow);
                    s.key('AP_VS_VAR_SET_ENGLISH', this.vsNow);
                }
                if (had(FLC)) {
                    this.offset = Math.round(this.iasNow - climbSpeed(alt(s)));
                    s.key('AP_SPD_VAR_SET', this.iasNow);
                }
                if (this.wasOn)
                    for (const [v, k] of this.modes)
                        if (!on(s, v))
                            s.key(k);
                if (!had(VSH) && !had(FLC) && !had(ALT))
                    s.key('SYNC_FLIGHT_DIRECTOR_PITCH');
                if (had(ALT) && on(s, ALT)) {
                    s.key('AP_ALT_HOLD');
                    s.key('AP_ALT_HOLD');
                    this.held = Math.round(alt(s));
                } // off and on again: holds the altitude of now
                if (this.wasOn && ![HDG, NAV$1, APR].some(had))
                    this.holdBank(s, now);
                this.since = now;
                this.wasOn = false;
                this.modes = [];
            }
            if (!q && !this.resumeAt)
                this.syncing = false;
        }
    }

    /** What the EADI and the EHSI of one side share: power and failures of the tube, transfer of its sources, comparators, flags. */
    const L$1 = (s, n) => s.get(`L:${n}`, 'number');
    /** Letters in a box: red = flag, yellow = comparator or cross-side data. */
    function boxed(c, t, x, y, col, size = 16) {
        const w = t.length * size * 0.62 + 8;
        c.fillStyle = C.black;
        c.fillRect(x - w / 2, y - size * 0.68, w, size * 1.3);
        c.strokeStyle = col;
        c.lineWidth = 2;
        c.strokeRect(x - w / 2, y - size * 0.68, w, size * 1.3);
        text(c, t, x, y + 1, col, size, 'center');
    }
    /** Letters one under the other, as the sources stand at the left of the EHSI. */
    function column(c, t, x, y, col, size = 16, box = false) {
        if (box) {
            c.strokeStyle = col;
            c.lineWidth = 2;
            c.strokeRect(x - size * 0.55, y - size * 0.7, size * 1.1, t.length * size * 1.02 + size * 0.35);
        }
        for (let i = 0; i < t.length; i++)
            text(c, t[i], x, y + i * size * 1.02, col, size, 'center');
    }
    /** Flags of one screen by name: each flashes for 10 s, then stays. */
    class Flags {
        constructor(s) {
            this.s = s;
            this.all = {};
        }
        show(name, bad) { var _a; return ((_a = this.all[name]) !== null && _a !== void 0 ? _a : (this.all[name] = new Flag())).show(this.s, bad); }
        /** Draws it where it is due; true while the fault lasts, so the caller leaves the data out also in the dark half of the flash. */
        put(c, name, bad, x, y, size = 16) { if (this.show(name, bad))
            boxed(c, name, x, y, C.red, size); return bad; }
    }
    /**
     * Whether the screen draws, and its brightness. Without power it is black. With its display processor dead the last picture stays under the words DPU FAIL (or MPU FAIL when transferred), and
     * after 5 s only the words are left.
     */
    class Tube {
        constructor(s, side, which) {
            this.s = s;
            this.side = side;
            this.which = which;
            this.failed = 0;
            this.lit = false;
        }
        begin(c, w, h) {
            const t = tube(this.s, this.side, this.which), now = this.s.now(), black = () => { c.globalAlpha = 1; c.fillStyle = C.black; c.fillRect(0, 0, w, h); };
            if (t === 'off') {
                black();
                this.failed = 0;
                this.lit = false;
                return false;
            }
            if (t !== 'ok') {
                if (!this.failed)
                    this.failed = now;
                if (!this.lit || now - this.failed > 5000)
                    black();
                text(c, `${t} FAIL`, w / 2, h / 2 + 30, C.red, 30, 'center');
                return false;
            }
            black();
            this.failed = 0;
            this.lit = true;
            c.globalAlpha = this.level();
            return true;
        }
        level() { return Math.max(0.05, 1 - L$1(this.s, (this.which === 'EADI' ? LV.dimA : LV.dimH)(this.side))); }
    }
    /** Sides that take their attitude (or heading) from different, valid AHRS can be compared; the difference itself comes from the failure variables. */
    const comparable = (s, src) => src(s, 1) !== src(s, 2) && ahrsOk(s, 1) && ahrsOk(s, 2);
    /** Comparators of both sides: 1 = pitch, 2 = roll, 3 = both; heading. */
    const attMismatch = (s) => (comparable(s, attSource) ? L$1(s, 'EMB120_ADI_COMP_MISCOMPARE') : 0);
    const hdgMismatch = (s) => comparable(s, hdgSource) && L$1(s, 'EMB120_HDG_COMP_MISCOMPARE') > 0;
    /** The source is named only when one side has gone over to the other AHRS; then in yellow on both sides. */
    const attNote = (s, side) => (attSource(s, 1) === attSource(s, 2) ? `ATT${attSource(s, side)}` : '');
    const hdgNote = (s, side) => (hdgSource(s, 1) === hdgSource(s, 2) ? `HDG${hdgSource(s, side)}` : '');
    /** Radio altimeter of the EADI: feet, null without it; RA TST shows 50 ft for 3 s. */
    function radioAlt(s, side, off) {
        if (off)
            return null;
        const t0 = L$1(s, LV.raTest(side)), t = s.get('E:SIMULATION TIME', 'second');
        return t0 > 0 && t >= t0 && t - t0 < 3 ? 50 : s.get('RADIO HEIGHT', 'feet');
    }
    const cat = (s, what, side) => L$1(s, `EMB120_CAT2_${what}_${side}`) > 0;
    /** Course arrow along its rotated axis: head at -r1, shaft to -r0, tail between r0 and r1. */
    function courseArrow(c, r0, r1, col, pre, tail = true) {
        if (pre) {
            dash(c, [9, 6]);
            for (const x of [-4, 4]) {
                line(c, x, -r1 + 16, x, -r0, col, 2);
                if (tail)
                    line(c, x, r0, x, r1, col, 2);
            }
            dash(c, []);
        }
        else {
            line(c, 0, -r1 + 16, 0, -r0, col, 4);
            if (tail)
                line(c, 0, r0, 0, r1, col, 4);
        }
        poly(c, [[0, -r1], [-10, -r1 + 17], [10, -r1 + 17]], col, !pre);
    }
    const turned = (c, x, y, deg, f) => { c.save(); c.translate(x, y); c.rotate(rad(deg)); f(); c.restore(); };

    /** Words of the aural warning unit, in the order of their number in L:EMB120_SND_VOICE (1 = the first). Named in the manuals: TAKEOFF FLAPS / TRIM / BRAKES / AUTOFEATHER,
     * LANDING GEAR, TRIM FAIL, AUTO PILOT, OIL, ENGINE CONTROL, DUCT LEAK; the rest follow the red legends of the alarm panel [EST]. Read by tools/make-sound.mjs. */
    const VOICE_WORDS = ['FIRE', 'OIL', 'CABIN', 'SMOKE', 'LANDING GEAR', 'WINDSHIELD', 'TRIM FAIL', 'DUCT LEAK', 'DOORS', 'AUTO PILOT', 'BATTERY', 'ELECTRONIC BAY', 'INSTRUMENTS',
        'ENGINE CONTROL', 'TAKEOFF FLAPS', 'TAKEOFF TRIM', 'TAKEOFF BRAKES', 'TAKEOFF AUTOFEATHER'];

    /** Order of the tones, measured on a recording of a real aircraft, in ms: three tones of 0.5 s, the voice, a pause; again until cancelled. */
    const WARN = { tones: 1550, voice: 1650, cycle: 5200 }, FIRE = { tone: 2100, cycle: 3600 }, CHIME = 600, BEEP = 300;
    /** Power-up of the unit, ms after the battery relay: when the voice says 'Aural unit OK' and when the first alarm may sound; gap = the shortest power cut that counts as one. */
    const AURAL_BOOT = { voice: 5200, end: 7100, gap: 1000 };
    /**
     * Aural warning unit: turns the alarms into L:EMB120_SND_* variables that start the sounds of sound.xml. FIRE: steady tone, then the voice; other red alarms: three
     * tones and their voice, one after the other; amber: one chime when it comes on; ALARM CANCEL: a short high beep. Fire comes before the rest.
     */
    class Aural {
        constructor() {
            this.start = 0;
            this.turn = 0;
            this.mode = '';
            this.chimeAt = -1e9;
            this.beepAt = -1e9;
            this.extV = 0;
            this.extAt = 0;
            this.bootAt = -1e9;
            this.bootAmber = false; // power came on; an amber alarm met meanwhile
            this.offAt = null; // since when without power (-1: powered); null until the first step, so a flight loaded with power on says nothing
            this.sent = {};
        }
        step(s, power, words, newAmber, cancelled) {
            const now = s.now();
            if (!power) {
                if (this.offAt === null || this.offAt < 0)
                    this.offAt = now;
            }
            else {
                if (this.offAt !== null && this.offAt >= 0 && now - this.offAt >= AURAL_BOOT.gap) {
                    this.bootAt = now;
                    this.bootAmber = false;
                }
                this.offAt = -1;
            }
            const since = now - this.bootAt, booting = power && since < AURAL_BOOT.end, on = power && !booting;
            if (booting)
                this.bootAmber = this.bootAmber || newAmber; // gets its chime once the unit is ready
            else if (this.bootAmber) {
                newAmber = true;
                this.bootAmber = false;
            }
            const fire = words.indexOf('FIRE') >= 0, list = words.filter((w) => w !== 'FIRE'), mode = !on ? '' : fire ? 'fire' : list.length ? 'warn' : '';
            const ext = s.get('L:EMB120_SND_EXT', 'number'); // walkaround click sounds: a pulse set by the click, cleared here so the next click plays again
            if (ext !== this.extV) {
                this.extV = ext;
                this.extAt = now;
            }
            else if (ext > 0 && now - this.extAt > 700) {
                s.setL('EMB120_SND_EXT', 0);
                this.extV = 0;
            }
            if (cancelled)
                this.beepAt = now;
            if (newAmber && on)
                this.chimeAt = now;
            if (mode !== this.mode) {
                this.mode = mode;
                this.start = now;
                this.turn = 0;
            }
            const len = mode === 'fire' ? FIRE.cycle : WARN.cycle;
            if (mode && now - this.start >= len) {
                this.start = now;
                this.turn++;
            }
            const t = now - this.start, beep = on && now - this.beepAt < BEEP, word = mode === 'fire' ? 'FIRE' : mode ? list[this.turn % list.length] : null, from = mode === 'fire' ? FIRE.tone : WARN.voice;
            this.set(s, 'BEEP', beep ? 1 : 0);
            this.set(s, 'FIRE', mode === 'fire' && t < FIRE.tone ? 1 : 0);
            this.set(s, 'WARN', mode === 'warn' && t < WARN.tones ? 1 : 0);
            this.set(s, 'VOICE', booting ? (since >= AURAL_BOOT.voice ? VOICE_WORDS.length + 1 : 0) : word && t >= from && t < len - 300 ? VOICE_WORDS.indexOf(word) + 1 : 0);
            this.set(s, 'CHIME', on && !mode && now - this.chimeAt < CHIME ? 1 : 0); // a red alarm covers the chime
        }
        set(s, k, v) { if (this.sent[k] !== v) {
            this.sent[k] = v;
            s.setL(`EMB120_SND_${k}`, v);
        } }
    }

    /** Words of the ground proximity warning unit and the height call-outs, most urgent first; order of L:EMB120_SND_GPWS (1 = the first). Read by tools/make-sound.mjs. */
    const GPWS_WORDS = ['STALL', 'WINDSHEAR', 'PULL UP', 'TERRAIN', 'TOO LOW TERRAIN', 'TOO LOW GEAR', 'TOO LOW FLAPS', 'SINK RATE', 'DONT SINK', 'GLIDESLOPE', 'BANK ANGLE', 'MINIMUMS', 'APPROACHING MINIMUMS',
        'TEN', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'ONE HUNDRED', 'FIVE HUNDRED', 'ONE THOUSAND', 'TWENTY FIVE HUNDRED'];

    /** Height of each call-out, ft of radio altimeter. */
    const CALLS = [['TEN', 10], ['TWENTY', 20], ['THIRTY', 30], ['FORTY', 40], ['FIFTY', 50], ['ONE HUNDRED', 100], ['FIVE HUNDRED', 500], ['ONE THOUSAND', 1000], ['TWENTY FIVE HUNDRED', 2500]];
    const table = (T, x) => {
        if (x <= T[0][0])
            return T[0][1];
        for (let i = 1; i < T.length; i++)
            if (x <= T[i][0])
                return T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (x - T[i - 1][0])) / (T[i][0] - T[i - 1][0]);
        return T[T.length - 1][1];
    };
    /** Ends (s) after which a warning that still holds is said again. */
    const AGAIN = { STALL: 1.2, WINDSHEAR: 1.6, 'PULL UP': 2.0, TERRAIN: 1.6, 'TOO LOW TERRAIN': 3, 'TOO LOW GEAR': 3, 'TOO LOW FLAPS': 3, 'SINK RATE': 2.5, 'DONT SINK': 2.5, GLIDESLOPE: 3, 'BANK ANGLE': 3 };
    /**
     * Ground proximity warning, stall and wind shear voices, minimums and height call-outs, altitude alert and autopilot disconnect tones. The EMB-120 manuals at hand name none of these words: the list
     * comes from recordings, the limits are those published for units of the Mark V class, rounded [EST]. One word at a time, the most urgent first.
     */
    class Gpws {
        constructor() {
            this.saying = 0;
            this.until = 0;
            this.last = {};
            this.queue = [];
            this.t = 0;
            this.ra = 0;
            this.closure = 0;
            this.wind = [0, 0];
            this.lost = [];
            this.inhT = NaN;
            this.inhibit = false;
            this.air = false;
            this.climbed = false;
            this.top = 0;
            this.apPrev = false;
            this.apAt = -1e9;
            this.altSel = 0;
            this.near = '';
            this.altAt = -1e9;
            this.sent = {};
        }
        /** `on`: aural unit alive; `dh`: decision height set, 0 = none; `busy`: the aural warning is speaking (fire and red alarms go before call-outs). */
        step(s, on, dh, busy) {
            const now = s.now(), dt = this.t ? (now - this.t) / 1000 : 0;
            this.t = now;
            const A = (n, u = 'number') => s.get(n, u), ground = A('SIM ON GROUND', 'bool') > 0, ra = A('RADIO HEIGHT', 'feet'), vs = A('VERTICAL SPEED', 'feet per minute'), ias = A('AIRSPEED INDICATED', 'knots');
            const jump = dt <= 0 || dt > 2 || Math.abs(ra - this.ra) > 1500, prev = this.ra, k = Math.min(1, dt / 1.5);
            const wd = (A('AMBIENT WIND DIRECTION', 'degrees') * Math.PI) / 180, wv = A('AMBIENT WIND VELOCITY', 'knots'), hd = (A('PLANE HEADING DEGREES TRUE', 'degrees') * Math.PI) / 180, wind = [wv * Math.cos(wd), wv * Math.sin(wd)];
            if (jump) {
                this.closure = 0;
                this.lost = [];
            }
            else {
                this.closure += (((this.ra - ra) / dt) * 60 - this.closure) * k;
                // F = head wind lost (kt/s over 19.07 = g; heading held, so a turn does not count) plus air going down over airspeed. A jump of 15 kt between two frames is new weather, not wind.
                const fall = (this.wind[0] - wind[0]) * Math.cos(hd) + (this.wind[1] - wind[1]) * Math.sin(hd);
                this.lost.push([dt, Math.abs(fall) > 15 ? 0 : fall / 19.07 - (dt * A('AMBIENT WIND Y', 'feet per second')) / Math.max(100, A('AIRSPEED TRUE', 'knots') * 1.688)]);
                for (let t = this.lost.reduce((a, q) => a + q[0], 0); t > 10;)
                    t -= this.lost.shift()[0];
            }
            this.ra = ra;
            this.wind = wind;
            if (ground) {
                this.air = false;
                this.climbed = false;
                this.top = 0;
            }
            else {
                if (!this.air) {
                    this.air = true;
                    if (ra > 1000)
                        this.climbed = true;
                }
                if (ra > 1000)
                    this.climbed = true;
                this.top = Math.max(this.top, A('INDICATED ALTITUDE', 'feet'));
            }
            const raOk = !cb(s, 'H27'), unit = on && raOk && !cb(s, 'J25', 'J26') && !ground, gear = ['LEFT', 'CENTER', 'RIGHT'].every((g) => A(`GEAR ${g} POSITION`, 'percent') > 99), flap = A('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees'), sink = -vs;
            const W = {};
            W.STALL = on && ((!ground && !cb(s, 'D27+D28') && !(A('L:EMB120_SW_STLS1') > 0 && A('L:EMB120_SW_STLS2') > 0) && A('STALL WARNING', 'bool') > 0) || A('L:EMB120_STALL_TEST') === 3);
            if (unit) {
                // mode 7: a mean F of 0.105 over 10 s, or twice that over 5 s, between 50 and 1,500 ft: the hazard limit of the reactive systems [EST]
                W.WINDSHEAR = ra < 1500 && ra > 50 && this.lost.reduce((a, q) => a + q[1], 0) > 1.05;
                if (ra > 10 && ra < 2450) {
                    W['PULL UP'] = sink > table([[10, 1500], [284, 1710], [2450, 7125]], ra);
                    W['SINK RATE'] = !W['PULL UP'] && ra < 0.6035 * sink - 572;
                } // mode 1
                const config = gear && flap > 20, near = !config && ra > 30 && ra < (gear ? 789 : 1650) && this.closure > 2000 + 1.7 * ra;
                W.TERRAIN = near;
                if (near && this.closure > 3000 + 2.2 * ra)
                    W['PULL UP'] = true; // mode 2
                if (!this.climbed && ra > 30 && ra < 1500 && !config && this.top - A('INDICATED ALTITUDE', 'feet') > 10 + 0.092 * ra)
                    W['DONT SINK'] = true; // mode 3
                if (this.climbed && ra > 30) { // mode 4
                    const high = table([[190, 500], [250, 1000]], ias);
                    if (!gear && ra < high)
                        W[ias < 190 ? 'TOO LOW GEAR' : 'TOO LOW TERRAIN'] = true;
                    else if (gear && flap < 20 && ra < table([[159, 245], [250, 1000]], ias))
                        W[ias < 159 ? 'TOO LOW FLAPS' : 'TOO LOW TERRAIN'] = true;
                }
                W.GLIDESLOPE = gear && ra > 50 && ra < 1000 && [1, 2].some((i) => A(`NAV HAS GLIDE SLOPE:${i}`, 'bool') > 0 && Math.abs(A(`NAV CDI:${i}`)) < 120 && (A(`NAV GSI:${i}`) / 119) * 2 > 1.3) && vs < 0 && !this.inhibit; // mode 5
                W['BANK ANGLE'] = Math.abs(A('PLANE BANK DEGREES', 'degrees')) > table([[5, 10], [30, 10], [150, 40], [2450, 40]], ra) && ra > 5;
                if (!jump && prev > ra) { // going down through a height
                    const down = (h) => prev > h && ra <= h;
                    if (dh > 0 && down(dh))
                        this.queue.push('MINIMUMS');
                    else if (dh > 0 && down(dh + 80))
                        this.queue.push('APPROACHING MINIMUMS');
                    else {
                        const c = CALLS.find(([, h]) => down(h));
                        if (c)
                            this.queue = this.queue.filter((q) => /MINIMUMS/.test(q)).concat(c[0]);
                    }
                }
            }
            // GPWS TEST, on the ground or above 1,000 ft: BELOW G/S and GLIDESLOPE once, a second of silence, GPWS and WHOOP WHOOP PULL UP again and again; a short push runs 7 s of it
            const p = A('L:EMB120_SW_GPWST_T'), since = A('E:SIMULATION TIME', 'second') - p, test = on && raOk && !cb(s, 'J25', 'J26') && (ground || ra > 1000) && p > 0 && since >= 0 && since < (A('L:EMB120_SW_GPWST_DN') > 0 ? 30 : 7);
            if (test) {
                for (const k of GPWS_WORDS)
                    W[k] = false;
                W.GLIDESLOPE = since < 1;
                W['PULL UP'] = since > 2.2;
                this.queue = [];
            }
            // a push on BELOW G/S keeps the glide slope voice quiet until the aircraft is on the ground or back above 1,000 ft
            const push = A('L:EMB120_SW_GSINH_T');
            if (push !== this.inhT) {
                if (!Number.isNaN(this.inhT) && !ground && ra < 1000)
                    this.inhibit = true;
                this.inhT = push;
            }
            if (ground || ra > 1000)
                this.inhibit = false;
            s.setL('EMB120_GS_LT', test ? (since < 2.2 ? 1 : 0) : W.GLIDESLOPE ? 1 : 0);
            s.setL('EMB120_GPWS_LT', test ? (since >= 2.2 ? 1 : 0) : ['PULL UP', 'TERRAIN', 'SINK RATE', 'DONT SINK', 'TOO LOW TERRAIN', 'TOO LOW GEAR', 'TOO LOW FLAPS'].some((k) => W[k]) ? 1 : 0);
            if (!on || ground)
                this.queue = [];
            // tones: autopilot off (not while SYNC is pressed); 1,000 ft before the selected altitude, and 250 ft away from it once held
            const ap = A('AUTOPILOT MASTER', 'bool') > 0;
            if (this.apPrev && !ap && A('L:EMB120_AP_DISC_ALERT') > 0 && A('L:EMB120_AP_SYNC') <= 0)
                this.apAt = now;
            if (ap || A('L:EMB120_AP_DISC_ALERT') > 0)
                this.apPrev = ap;
            const sel = preselected(s), off = Math.abs(sel - A('INDICATED ALTITUDE', 'feet')), was = this.near;
            if (sel !== this.altSel || ground || sel <= 0) {
                this.altSel = sel;
                this.near = off > 1000 ? 'far' : off > 250 ? 'close' : 'held';
            }
            else if (off > 1000)
                this.near = 'far';
            else if (off < 200)
                this.near = 'held';
            else if (was === 'far' || (was === 'held' && off > 250)) {
                this.near = 'close';
                if (!(gear && flap > 20) && !cb(s, 'H31'))
                    this.altAt = now;
            }
            this.set(s, 'APDISC', on && now - this.apAt < 1500 ? 1 : 0);
            this.set(s, 'ALTALERT', on && now - this.altAt < 1000 ? 1 : 0);
            // one word at a time
            if (!on) {
                this.saying = 0;
                this.until = 0;
            }
            else if (now >= this.until) {
                this.saying = 0;
                const w = GPWS_WORDS.find((x) => { var _a, _b; return W[x] && now - ((_a = this.last[x]) !== null && _a !== void 0 ? _a : -1e9) >= ((_b = AGAIN[x]) !== null && _b !== void 0 ? _b : 0) * 1000; }), next = w && !(busy && w !== 'STALL' && w !== 'PULL UP' && w !== 'WINDSHEAR') ? w : !w && !busy ? this.queue.shift() : undefined;
                if (next && now >= this.until + 120) {
                    this.saying = GPWS_WORDS.indexOf(next) + 1;
                    this.last[next] = now;
                    this.until = now + (next === 'PULL UP' ? 1700 : /^(TEN|TWENTY|THIRTY|FORTY|FIFTY)$/.test(next) ? 450 : / /.test(next) ? 1150 : 850);
                }
            }
            this.set(s, 'GPWS', this.saying);
        }
        set(s, k, v) { if (this.sent[k] !== v) {
            this.sent[k] = v;
            s.setL(`EMB120_SND_${k}`, v);
        } }
    }

    /** Pixel rectangles [x, y, w, h] of the windows on the shared page AUX. Valid JSON after the "=": tools/cockpit-layout.mjs reads this file. */
    const AUXMAP = {
        "RMI1": [0, 0, 256, 256], "RMI2": [256, 0, 256, 256], "RA1": [512, 0, 256, 256], "RA2": [768, 0, 256, 256],
        "HOR": [0, 256, 192, 192], "FLAP": [192, 256, 192, 192], "OXY": [384, 256, 160, 160], "CLK1": [544, 256, 160, 160], "CLK2": [704, 256, 160, 160],
        "CMP": [864, 256, 160, 64], "CHR": [864, 320, 160, 64], "CHR2": [916, 518, 107, 43], "PBRK": [864, 386, 120, 51],
        "PRESS": [0, 448, 240, 240], "O2C": [240, 448, 192, 192], "CABCT": [784, 634, 152, 152], "SETALT": [432, 530, 240, 90],
        "OAT": [672, 448, 160, 65], "CABALT": [832, 448, 160, 65], "TOTM": [672, 515, 120, 53], "TOTV": [794, 515, 120, 53], "FLPTXT": [676, 574, 344, 30],
        "GRN0": [0, 700, 74, 60], "GRN1": [78, 700, 74, 60], "GRN2": [156, 700, 74, 60], "RED0": [234, 700, 74, 60], "RED1": [312, 700, 74, 60], "RED2": [390, 700, 74, 60],
        "MW": [470, 692, 144, 86], "MC": [616, 692, 144, 86], "ALARM": [0, 790, 1024, 126],
        "PSTR": [434, 624, 72, 66], "GPUA": [510, 624, 108, 34], "XFO": [622, 624, 38, 66],
        "CAT1": [434, 450, 72, 78], "CAT2": [508, 450, 72, 78], "DSX1": [584, 450, 34, 78], "DSX2": [620, 450, 34, 78], "APX1": [942, 696, 39, 46], "APX2": [983, 696, 39, 46], "APYW": [942, 744, 39, 46],
        "APNL": [384, 417, 480, 15], "APNR": [384, 432, 480, 15],
        "APY": [242, 644, 46, 54], "APA": [290, 644, 46, 54], "APSR": [338, 644, 44, 38], "APHB": [386, 644, 44, 38],
        "LSPD": [664, 624, 60, 60], "BGS": [940, 608, 84, 42], "GPWSL": [940, 652, 84, 42],
        "GSL": [0, 920, 1008, 84]
    };

    /** Cohesive tungsten bulb palette calibrated to the night cockpit (subtle bulb-to-bulb temperature variation without flat orange discs). */
    const LAMPS = {
        asi1: { ink: [255, 224, 180], face: [34, 22, 14] }, alt1: { ink: [255, 232, 198], face: [32, 23, 17] },
        rmi1: { ink: [255, 214, 154], face: [38, 23, 12] },
        asi2: { ink: [244, 236, 208], face: [27, 25, 19] }, alt2: { ink: [255, 216, 168], face: [40, 23, 13] },
        rmi2: { ink: [242, 234, 198], face: [29, 25, 17] },
        engine: { ink: [255, 216, 164], face: [32, 20, 11] }, torque: { ink: [255, 206, 140], face: [36, 22, 10] },
        qty: { ink: [255, 212, 152], face: [38, 23, 12] }, warm: { ink: [255, 214, 158], face: [34, 21, 12] },
    };
    let seen = false;
    /** 0 by day, 0.55 at dusk and dawn, 1 at night. E:TIME OF DAY: 0 dawn, 1 day, 2 dusk, 3 night; a 0 before any other value may only mean "not readable". */
    function night(s) {
        const t = s.get('E:TIME OF DAY', 'enum');
        if (t > 0)
            seen = true;
        return t === 3 ? 1 : t === 2 || (t === 0 && seen) ? 0.55 : 0;
    }
    /** Level of the panel dimmer (0.06 residual ambient floor .. 0.94 full BRT), from PANEL L/R on the glareshield or PANEL LT on the overhead. */
    function panelLevel(s, side = 1) {
        if (!powered(s, 'emerg1'))
            return 0.06;
        if (side === 'ovh')
            return Math.max(0.06, 0.94 * Math.max(0, Math.min(1, s.get('L:EMB120_PANEL_BRT', 'number'))));
        if (cb(s, side === 2 ? 'A24' : 'A23'))
            return 0.06;
        return Math.max(0.06, 0.94 * Math.max(0, Math.min(1, s.get(`L:EMB120_LT_PANEL_${side === 2 ? 'R' : 'L'}`, 'number'))));
    }
    /** Scales an RGB hex colour down at night for dead-front unlit annunciator caps (unchanged by day, ~15 % at night). */
    function deadFront(hex, k, floor = 0.15) {
        if (k <= 0 || hex[0] !== '#')
            return hex;
        const h = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex, f = 1 - (1 - floor) * k;
        const c = [0, 1, 2].map((i) => Math.round(parseInt(h.slice(1 + 2 * i, 3 + 2 * i), 16) * f));
        return `rgb(${c.join(',')})`;
    }
    /**
     * CoherentGT-safe round instrument dial background (no createRadialGradient: MSFS renders radial gradients black):
     * recessed bezel shadow rings + upper incandescent wedge-bulb wash + subtle warm inner rim reflection at night.
     */
    function paintDialFace(ctx, cx, cy, r, dialCol, nightGlow = 0) {
        ctx.fillStyle = dialCol;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        for (const [f, w, a] of [[0.96, 0.08, 0.22], [0.90, 0.14, 0.14], [0.82, 0.20, 0.09], [0.72, 0.24, 0.05]]) {
            ctx.strokeStyle = `rgba(0,0,0,${a})`;
            ctx.lineWidth = Math.max(1.5, r * w);
            ctx.beginPath();
            ctx.arc(cx, cy, r * f, 0, Math.PI * 2);
            ctx.stroke();
        }
        if (nightGlow > 0.03) {
            for (const [rf, wf, a, s0, s1] of [[0.76, 0.42, 0.065, -152, -28], [0.86, 0.24, 0.085, -142, -38], [0.93, 0.12, 0.10, -132, -48]]) {
                ctx.strokeStyle = `rgba(255,186,102,${(a * nightGlow).toFixed(3)})`;
                ctx.lineWidth = Math.max(1.5, r * wf);
                ctx.beginPath();
                ctx.arc(cx, cy, r * rf, rad(s0), rad(s1));
                ctx.stroke();
            }
            ctx.strokeStyle = `rgba(255,194,116,${(0.15 * nightGlow).toFixed(3)})`;
            ctx.lineWidth = Math.max(1.5, r * 0.028);
            ctx.beginPath();
            ctx.arc(cx, cy, r - Math.max(1, r * 0.018), 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    /** Draws with every colour of the drawing helpers seen under this lamp; by day nothing changes. */
    function withLamp(s, lamp, f, side = 1) {
        const k = night(s), q = panelLevel(s, side), glowAmt = k * q;
        const was = setInk(k > 0 ? lamp.ink.map((c) => 1 - k + (k * Math.max(0.18, q) * c) / 255) : null);
        try {
            f((d) => `rgb(${d.map((c, i) => Math.round(c * (1 - k) + lamp.face[i] * q * k)).join(',')})`, k > 0.5 && q > 0.2, glowAmt, q);
        }
        finally {
            setInk(was);
        }
    }

    /** Oil temperature colour: red < -40 or > 115 C, amber -40..45 and 100..115 C, normal 45..100 C. */
    function oilTempColor(temp) {
        if (temp < -40 || temp > 115)
            return C.red;
        if (temp < 45 || temp > 100)
            return C.amber;
        return '#d8d4c8';
    }
    /** Digital readout colour state for an engine/fuel dial against its redlines and amber bands (green wins at shared boundaries like 100 % torque). */
    function dialState(row, v, running) {
        if (row.redline !== undefined && v > row.redline)
            return 'red';
        if (row.redMin !== undefined && running && v < row.redMin)
            return 'red';
        if (row.warnLow !== undefined && v < row.warnLow && (!row.direct || running))
            return 'amber';
        if (row.bands.some(([a, b, col]) => col === C.green && v >= a && v <= b))
            return 'normal';
        if ((!row.direct || running) && row.bands.some(([a, b, col]) => col === C.amber && v >= a && v <= b))
            return 'amber';
        return 'normal';
    }
    const afArmed = (s) => s.get('L:EMB120_AFTHR_ARMED', 'bool') > 0; // overhead-sys.ts
    /** PW118 real torque %: prefers TURB ENG MAX TORQUE PERCENT:i, falling back to ENG TORQUE:i / 7272 lb.ft. */
    function readTorquePct(s, i) {
        const pct = s.get(`TURB ENG MAX TORQUE PERCENT:${i}`, 'percent');
        if (pct > 0.5)
            return pct;
        const ftlb = s.get(`ENG TORQUE:${i}`, 'foot pounds');
        return ftlb > 0 ? (ftlb / 7272) * 100 : pct;
    }
    /** PW118 real fuel qty (lb): reads legacy Left/Right tanks with fallback to modern FUELSYSTEM tanks and Jet-A 6.7 lb/gal. */
    function fuelQtyLb(s, i) {
        const t0 = s.get('L:EMB120_FP_TEST_T', 'number');
        if (t0 > 0 && s.get('E:SIMULATION TIME', 'second') - t0 < 5)
            return 3000; // test button of the fueling panel: to full scale
        let gal = s.get(i === 1 ? 'FUEL LEFT QUANTITY' : 'FUEL RIGHT QUANTITY', 'gallons');
        if (gal <= 0)
            gal = s.get(`FUELSYSTEM TANK QUANTITY:${i}`, 'gallons');
        const ppg = s.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7;
        return gal * ppg;
    }
    /** Main panel: five pairs, 416 x 1024, 3200 px per metre (T6, torque, NH, NP, oil), calibrated to PW118. */
    const ENGINE = { pitchX: 211, pitchY: 204.8, r: 92, rows: [
            {
                brk: ['E1', 'E2'], emerg: true, label: 'T6', unit: '\u00b0C x100', min: 200, max: 1200, major: 100, scale: 100,
                read: (s, i) => s.get(`TURB ENG ITT:${i}`, 'celsius'),
                fmt: (v) => v.toFixed(0),
                bands: [[400, 800, C.green], [800, 816, C.amber]],
                redline: 816,
                startPeak: 925,
            },
            {
                brk: ['E3', 'E4'], lamp: LAMPS.torque, emerg: true, label: 'TORQUE', unit: '% x10', min: 0, max: 120, major: 10, scale: 10,
                read: (s, i) => (s.get(`L:EMB120_SW_AFT${i}`, 'number') > 0 && afArmed(s) ? 75 : readTorquePct(s, i)), // an autofeather TEST button puts 75 % on its needle
                fmt: (v) => v.toFixed(0),
                bands: [[0, 100, C.green], [100, 110, C.amber]],
                redline: 110,
                extra: (ctx, s, i, cx, cy, r) => {
                    var _a;
                    const fault = s.get(`L:EMB120_EEC_FAULT_${i}`, 'bool') > 0 || s.get(`L:EMB120_EEC_OFF_${i}`, 'bool') > 0;
                    const eecSw = s.get(`L:EMB120_ELEC_READY`, 'bool') > 0 ? s.get(`L:EMB120_SW_EEC${i}`, 'number') : 1;
                    const mode = fault ? 0 : eecSw;
                    if (mode === 0)
                        text(ctx, 'MAN', cx, cy - r * 0.34, C.amber, 12, 'center');
                    else
                        text(ctx, (_a = ['', 'TO', 'CL', 'CR'][mode]) !== null && _a !== void 0 ? _a : 'TO', cx, cy - r * 0.34, '#7d9e82', 11, 'center');
                    if (!afArmed(s))
                        return;
                    const tq = readTorquePct(s, i);
                    const act = tq > 62;
                    text(ctx, 'AF', cx - r * 0.45, cy + r * 0.30, act ? C.green : C.amber, 13, 'center');
                },
            },
            {
                brk: ['E7', 'E8'], label: 'NH', unit: '% x10', min: 0, max: 110, major: 10, scale: 10,
                read: (s, i) => s.get(`TURB ENG N1:${i}`, 'percent'),
                fmt: (v) => v.toFixed(1),
                bands: [[62, 100, C.green]],
                redline: 100,
            },
            {
                brk: ['E5', 'E6'], label: 'NP', unit: '% RPM', min: 30, max: 130, major: 10,
                read: (s, i) => (s.get(`PROP RPM:${i}`, 'rpm') / 1300) * 100 - s.get(`L:EMB120_NP_DIP_${i}`, 'number'), // dip: propeller tests, overhead-sys.ts
                fmt: (v) => v.toFixed(0),
                // scale 30..130 as drawn in the manual; below it (feathered, about 20 %) the needle rests on its stop. Green 50..100 %, redline 100 %
                bands: [[50, 100, C.green]],
                redline: 100,
                extra: (ctx, s, i, cx, cy, r) => {
                    const fthr = s.get(`PROP FEATHERED:${i}`, 'bool') > 0 || s.get(`PROP BETA:${i}`, 'degrees') > 65;
                    if (fthr)
                        text(ctx, 'FTHR', cx - r * 0.42, cy + r * 0.26, C.amber, 12, 'center');
                },
            },
            {
                brk: ['E13', 'E14'], label: 'OIL', unit: 'PSI', min: 0, max: 100, major: 20,
                read: (s, i) => s.get(`GENERAL ENG OIL PRESSURE:${i}`, 'psi'),
                fmt: (v) => v.toFixed(0),
                // red min 40, amber 40..55 & 65..70, green 55..65, red max 70
                bands: [[40, 55, C.amber], [55, 65, C.green], [65, 70, C.amber]],
                redMin: 40,
                redline: 70,
                warnLow: 40,
                direct: true,
                extra: (ctx, s, i, cx, cy, r) => {
                    const temp = s.get(`GENERAL ENG OIL TEMPERATURE:${i}`, 'celsius');
                    text(ctx, `${temp.toFixed(0)}\u00b0C`, cx - r * 0.46, cy + r * 0.20, oilTempColor(temp), 14, 'center');
                },
            },
        ] };
    /** Centre console: fuel flow over fuel quantity, 424 x 424. */
    const FUEL = { pitchX: 211, pitchY: 211, r: 92, rows: [
            {
                brk: ['F31', 'F32'], label: 'FUEL FLOW', unit: 'PPH x100', min: 0, max: 1200, major: 100, scale: 100,
                read: (s, i) => s.get(`TURB ENG FUEL FLOW PPH:${i}`, 'pounds per hour') || s.get(`ENG FUEL FLOW PPH:${i}`, 'pounds per hour'),
                fmt: (v) => v.toFixed(0),
                bands: [],
            },
            {
                brk: ['F29', 'F30'], lamp: LAMPS.qty, label: 'FUEL QTY', unit: 'LB x1000', min: 0, max: 3000, major: 500, scale: 1000,
                read: fuelQtyLb,
                fmt: (v) => (Math.round(v / 10) * 10).toFixed(0),
                bands: [[0, 300, C.amber]],
                warnLow: 300,
            },
        ] };
    class Dials {
        constructor(sim, g) {
            this.sim = sim;
            this.g = g;
        }
        draw(ctx, w, h) {
            ctx.fillStyle = '#040405';
            ctx.fillRect(0, 0, w, h);
            const s = this.sim, { rows, pitchX, pitchY, r } = this.g;
            const live = { emerg: [powered(s, 'emerg1'), powered(s, 'emerg2')], dc: [powered(s, 'dc1'), powered(s, 'dc2')] };
            rows.forEach((row, k) => {
                var _a;
                return withLamp(s, (_a = row.lamp) !== null && _a !== void 0 ? _a : LAMPS.engine, (face, night, glowAmt, q) => {
                    var _a, _b;
                    const cy = h / 2 + (k - (rows.length - 1) / 2) * pitchY, ang = (v) => dialAngle(v, row.min, row.max, -140, 110);
                    for (const e of [1, 2]) {
                        const cx = w / 2 + (e === 1 ? -0.5 : 0.5) * pitchX;
                        paintDialFace(ctx, cx, cy, r, face([6, 6, 7]), glowAmt);
                        for (const [a, b, c] of row.bands)
                            band(ctx, cx, cy, r - 12, ang(a), ang(b), c, 5);
                        for (let v = row.min, i = 0; v <= row.max + 1e-6; v += row.major / 5, i++) {
                            const a = rad(ang(v)), mj = i % 5 === 0, l = mj ? 14 : 8;
                            line(ctx, cx + Math.sin(a) * (r - 8), cy - Math.cos(a) * (r - 8), cx + Math.sin(a) * (r - 8 - l), cy - Math.cos(a) * (r - 8 - l), C.white, mj ? 3 : 1.5);
                            if (mj && (row.max - row.min) / row.major <= 6 || mj && i % 10 === 0)
                                text(ctx, String(+(v / ((_a = row.scale) !== null && _a !== void 0 ? _a : 1)).toFixed(1)), cx + Math.sin(a) * (r - 33), cy - Math.cos(a) * (r - 33), C.white, 17, 'center');
                        }
                        if (row.redMin !== undefined) {
                            const a = rad(ang(row.redMin));
                            line(ctx, cx + Math.sin(a) * (r - 3), cy - Math.cos(a) * (r - 3), cx + Math.sin(a) * (r - 22), cy - Math.cos(a) * (r - 22), C.red, 4);
                        }
                        if (row.redline !== undefined) {
                            const a = rad(ang(row.redline));
                            line(ctx, cx + Math.sin(a) * (r - 3), cy - Math.cos(a) * (r - 3), cx + Math.sin(a) * (r - 22), cy - Math.cos(a) * (r - 22), C.red, 4);
                        }
                        if (row.startPeak !== undefined) {
                            const a = rad(ang(row.startPeak));
                            const sx = cx + Math.sin(a) * (r - 12), sy = cy - Math.cos(a) * (r - 12);
                            circle(ctx, sx, sy, 4, C.red, true);
                        }
                        text(ctx, row.label, cx + 8, cy + 22, C.white, 14, 'center');
                        text(ctx, row.unit, cx + 8, cy + 37, C.grey, 10, 'center');
                        if (row.brk && cb(s, row.brk[e - 1]))
                            continue;
                        if (!live[row.emerg ? 'emerg' : 'dc'][e - 1] && !row.direct)
                            continue; // electrical gauges park without power
                        const v = row.read(s, e);
                        const running = s.get(`TURB ENG N1:${e}`, 'percent') > 50;
                        const st = dialState(row, v, running);
                        if (night) { // backlit drum strip: warm incandescent amber glow scaled by PANEL dimmer, dark digits
                            const d = 0.25 + 0.75 * q, strip = st === 'red' ? [216, 92, 66] : st === 'amber' ? [224, 154, 56] : [208, 146, 76];
                            ctx.fillStyle = `rgb(${strip.map((c) => Math.round(c * d)).join(',')})`;
                            ctx.fillRect(cx - 34, cy + r * 0.66 - 12, 68, 23);
                            ctx.fillStyle = '#180c04';
                            ctx.font = 'bold 21px "Roboto Mono", "Consolas", "DejaVu Sans Mono", monospace';
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillText(row.fmt(v), cx, cy + r * 0.66);
                        }
                        else
                            text(ctx, row.fmt(v), cx, cy + r * 0.66, st === 'red' ? C.red : st === 'amber' ? C.amber : '#d8d4c8', 21, 'center');
                        (_b = row.extra) === null || _b === void 0 ? void 0 : _b.call(row, ctx, s, e, cx, cy, r, v);
                        needle(ctx, cx, cy, ang(clamp$1(v, row.min, row.max)), r - 20, C.white, 5, 12);
                        circle(ctx, cx, cy, 8, '#26282b', true);
                    }
                });
            });
        }
    }

    const PULL = 3; // seconds the knob is held out before it sets
    /**
     * FUEL TOTALIZER of the pedestal, pounds: FU = used, FR = remaining; FCTN changes between them. PULL TO SET held out 3 s: FU goes back to zero, FR takes the
     * total of the quantity indicators; turned, it moves FR up or down. Positions live in L:EMB120_TOT_*; the clicks are in tools/make-cfgs.mjs.
     * [EST] A flight starts with FR shown, equal to the indicators. The unit does not count without power.
     */
    class Totalizer {
        constructor() {
            this.seen = [NaN, NaN];
            this.set = false;
        }
        init(s) {
            this.seen = [NaN, NaN];
            this.set = false;
            s.setL('EMB120_TOT_FR_ON', 1);
            s.setL('EMB120_TOT_USED', 0);
            s.setL('EMB120_TOT_FR', total(s));
            s.setL('EMB120_TOT_PULL_T', 0);
        }
        step(s) {
            const on = totalizerOn(s), now = s.get('E:SIMULATION TIME', 'second');
            let burnt = 0;
            [1, 2].forEach((i, j) => {
                const q = s.get(`GENERAL ENG FUEL USED SINCE START:${i}`, 'pounds'), d = q - this.seen[j];
                this.seen[j] = q;
                if (d > 0 && d < 500)
                    burnt += d;
            });
            if (!on)
                return;
            if (burnt > 0) {
                s.setL('EMB120_TOT_USED', s.get('L:EMB120_TOT_USED', 'number') + burnt);
                s.setL('EMB120_TOT_FR', Math.max(0, s.get('L:EMB120_TOT_FR', 'number') - burnt));
            }
            const t = s.get('L:EMB120_TOT_PULL_T', 'number');
            if (!(t > 0))
                this.set = false;
            else if (!this.set && now - t >= PULL) {
                this.set = true;
                if (s.get('L:EMB120_TOT_FR_ON', 'number') > 0)
                    s.setL('EMB120_TOT_FR', total(s));
                else
                    s.setL('EMB120_TOT_USED', 0);
            }
        }
    }
    const total = (s) => fuelQtyLb(s, 1) + fuelQtyLb(s, 2);
    /** Power on the aircraft and its breaker (F33) in. */
    const totalizerOn = (s) => powered(s) && !cb(s, 'F33');
    /** What the two windows show: letters, and four digits of which the last is always zero. */
    const totalizer = (s) => {
        const fr = s.get('L:EMB120_TOT_FR_ON', 'number') > 0;
        return [fr ? 'Fr' : 'FU', String(Math.min(9990, Math.max(0, Math.floor(s.get(`L:EMB120_TOT_${fr ? 'FR' : 'USED'}`, 'number') / 10) * 10)))];
    };

    /**
     * Category II monitor, started with the CAT II REQUEST switches of the glareshield. Writes, per side: EMB120_CAT2_OK_n (0 dark, 1 amber, 2 green), _LOCCMP_n and _GSCMP_n (the two receivers
     * differ), _EXLOC_n and _EXGS_n (excessive deviation). The manual names the limits "CAT II limits" without a figure: localizer a third of a dot, glide slope one dot, comparators a third and two thirds [EST].
     */
    const LOC = 1 / 3, GS = 1, CLOC = 1 / 3, CGS = 2 / 3;
    class Cat2 {
        constructor() {
            this.locAt = 0;
            this.gsAt = 0;
            this.sent = {};
        }
        put(s, k, v) { const q = Number(v); if (this.sent[k] !== q) {
            this.sent[k] = q;
            s.setL(`EMB120_CAT2_${k}`, q);
        } }
        step(s, now) {
            const L = (n) => s.get(`L:${n}`, 'number'), S = [1, 2], req = S.map((k) => L(LV.cat2(k)) > 0);
            if (!req[0] && !req[1]) {
                this.locAt = this.gsAt = 0;
                for (const k of S)
                    for (const n of ['OK', 'LOCCMP', 'GSCMP', 'EXLOC', 'EXGS'])
                        this.put(s, `${n}_${k}`, 0);
                return;
            }
            const own = S.map((k) => nav(s, k, 0)), act = S.map((k) => nav(s, k)), m = apModes(s), ra = cb(s, 'H27') ? -1 : s.get('RADIO HEIGHT', 'feet');
            if (!own.every((n) => n.loc && n.valid))
                this.locAt = 0;
            else if (!this.locAt)
                this.locAt = now;
            if (!this.locAt || !own.every((n) => n.gs))
                this.gsAt = 0;
            else if (!this.gsAt)
                this.gsAt = now;
            const locOk = this.locAt > 0 && now - this.locAt >= 15000, gsOk = this.gsAt > 0 && now - this.gsAt >= 15000, ga = m.vert === 'GA', low = ra >= 0 && ra < 1000, band = ra >= 100 && ra <= 600;
            const ils = S.map((k, i) => dcpOk(s, k) && receiver(k, L(LV.navSource(k))) !== 0 && act[i].loc && act[i].valid && !act[i].bc);
            const exLoc = S.map((_, i) => req[i] && ils[i] && band && !ga && Math.abs(act[i].dev) > LOC), exGs = S.map((_, i) => req[i] && ils[i] && act[i].gs && band && !ga && Math.abs(act[i].gsDev) > GS);
            const all = locOk && gsOk && !own.some((n) => n.bc) && ra >= 0 && ils[0] && ils[1] && S.every((k) => ahrsOk(s, k) && fgcOk(s, k) && L(LV.ehsiFormat(k)) < 2 && [LV.composite, LV.dspXfr, LV.attXfr, LV.hdgXfr, LV.devLin].every((f) => L(f(k)) <= 0))
                && m.fd && m.ap && (m.lat === 'LOC' || m.latArm === 'LOC') && Math.abs(s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') - 25) < 1.5;
            S.forEach((k, i) => {
                const cmp = req[i] && ils[i] && low && !ga;
                this.put(s, `OK_${k}`, req[i] ? (all ? 2 : 1) : 0);
                this.put(s, `LOCCMP_${k}`, cmp && locOk && Math.abs(own[0].dev - own[1].dev) > CLOC);
                this.put(s, `GSCMP_${k}`, cmp && gsOk && Math.abs(own[0].gsDev - own[1].gsDev) > CGS);
                this.put(s, `EXLOC_${k}`, exLoc[i] || (exLoc[1 - i] && act[i].loc));
                this.put(s, `EXGS_${k}`, exGs[i] || (exGs[1 - i] && act[i].loc)); // what one side finds shows on both
            });
        }
    }

    /** Seconds the packs of the emergency lights last: 17 minutes. */
    const EM_PACK = 17 * 60;
    /**
     * Systems behind the overhead switches. The levers write L:EMB120_SW_<id> (tools/overhead-switches.mjs); this sets them at load, passes them on to the sim
     * and works out the annunciators. Legends, colours and conditions unless marked [EST]; which of the blank caps carries which legend is
     * inferred from the lines and groups on the panel, since the photos only show them dark.
     */
    const is$1 = (s, n) => s.get(n, 'bool') > 0;
    /** Position of a lever as its system sees it: OFF with the breaker out. */
    const sw = (s, id) => {
        var _a;
        if (GATE[id] && cb(s, ...GATE[id]))
            return (_a = REST[id]) !== null && _a !== void 0 ? _a : 0;
        if (id === 'XFEED' && cb(s, 'E28'))
            return s.get('FUELSYSTEM VALVE SWITCH:3', 'bool') > 0 ? 1 : 0; // a motor valve stays where it was
        return s.get(`L:EMB120_SW_${id}`, 'number');
    };
    const held = (s, id, secs = 0.7) => { const t = s.get(`L:EMB120_SW_${id}_T`, 'number'); return t > 0 && s.get('E:SIMULATION TIME', 'second') - t < secs; };
    /** Since the last push of a button, s; a button held down (L:EMB120_SW_<id>_DN) counts from the push. 1e9 = not pushed. */
    const since = (s, id) => { const t = s.get(`L:EMB120_SW_${id}_T`, 'number'), d = s.get('E:SIMULATION TIME', 'second') - t; return t > 0 && d >= 0 ? d : 1e9; };
    /** TEST buttons that act for as long as they are held; a short click runs the whole test [EST]. Their click code lets T go to 0 when a long push ends (tools/make-cfgs.mjs). */
    const pressed = (s, id, secs) => since(s, id) < (is$1(s, `L:EMB120_SW_${id}_DN`) ? 30 : secs);
    const nh = (s, i) => s.get(`TURB ENG N1:${i}`, 'percent');
    const np = (s, i) => s.get(`PROP RPM:${i}`, 'rpm') / 13;
    const ias = (s) => s.get('AIRSPEED INDICATED', 'knots');
    const ENG = [1, 2];
    /** Switch of a stall warning system on the aft pedestal, under its red guard: 0 = ON, 1 = OFF. */
    const stallSys = (s, i) => s.get(`L:EMB120_SW_STLS${i}`, 'number') <= 0;
    const simple = (id, get, key, arg) => ({ want: (s) => sw(s, id) > 0, get, toggle: [key, arg], back: (s, on) => s.setL(`EMB120_SW_${id}`, on ? 1 : 0) });
    const PUMPS = [['PMP_LF', 'PMP_LR'], ['PMP_RF', 'PMP_RR']];
    const PUMP_LIST = [['PMP_LF', 1, 1], ['PMP_LR', 1, 2], ['PMP_RF', 2, 3], ['PMP_RR', 2, 4]];
    /** Fuel AUTO: electric boost pump runs below 9 psi (or NH < 50 % when sim line pressure is unavailable). */
    const fuelLinePsi = (s, i) => {
        const lineIdx = i === 1 ? 14 : 16;
        const kpa = s.get(`FUELSYSTEM LINE FUEL PRESSURE:${lineIdx}`, 'kilopascals');
        if (kpa > 0.5)
            return kpa * 0.145038;
        return s.get('L:EMB120_FUEL_READY', 'bool') > 0 ? s.get(`L:EMB120_FUEL_PSI_${i}`, 'number') : (nh(s, i) >= 50 ? 14 : 0);
    };
    const fuelAuto = (s, id, i) => {
        const p = sw(s, id);
        if (p === 2)
            return true;
        if (p !== 1)
            return false;
        if (nh(s, i) < 50)
            return true;
        // engine running and low pressure: the pump and its light cycle until the crew puts the switch at ON; 3 s on, 3 s off [EST]
        return s.get('L:EMB120_FUEL_READY', 'bool') > 0 && fuelLinePsi(s, i) < 9 && s.get('E:SIMULATION TIME', 'second') % 6 < 3;
    };
    /** Electric hydraulic pumps on the opposite side's bus: green on DC bus 2, blue on DC bus 1. */
    const hydBus = (i) => (i === 1 ? 3 : 2);
    /** Hydraulic AUTO: electric standby pump runs when Green/Blue system pressure drops below 1,500 psi (fallback NH < 50 %). */
    const hydAuto = (s, i) => {
        const p = sw(s, `HYD${i}`);
        if (p === 2)
            return busV(s, hydBus(i)) > 18;
        if (p !== 1 || busV(s, hydBus(i)) <= 18)
            return false;
        if (s.get('L:EMB120_HYD_READY', 'bool') > 0)
            return s.get(i === 1 ? 'L:EMB120_HYD_GRN_PSI' : 'L:EMB120_HYD_BLU_PSI', 'number') < 1500;
        return nh(s, i) < 50;
    };
    /** Bleed valve of an engine: closed by its selector, by the fire handle and by BLEED OVERHEAT, 315 C. */
    const engBleed = (s, i) => sw(s, `BLD${i}`) > 0 && !is$1(s, `L:EMB120_FIRE_HANDLE_${i}`) && !is$1(s, `L:EMB120_BLEED_OVHT_${i}`);
    /** Bleed valve of the APU: open 4 s after 95 % rpm. The engines have priority: it shuts when the left engine feeds the line, and with the crossbleed open when the right one does. */
    const apuBleed = (s) => is$1(s, 'BLEED AIR APU') && is$1(s, 'L:EMB120_APU_READY') && ![1, 2].some((k) => (k === 1 || sw(s, 'XBLD') > 0) && engBleed(s, k) && is$1(s, `GENERAL ENG COMBUSTION:${k}`));
    const timer = (id, get, key) => ({ want: (s) => sw(s, id) !== 1, get, toggle: [key], back: (s, on) => s.setL(`EMB120_SW_${id}`, on ? 2 : 1) });
    /** The electrical feathering of a propeller is commanded and has its breaker, ELEC FEATHER, in. */
    const elecFeather = (s, i) => !cb(s, `C${6 + i}`) && (sw(s, `FTHR${i}`) > 0 || is$1(s, `L:EMB120_FIRE_HANDLE_${i}`) || is$1(s, `L:EMB120_AF_FTHR_${i}`) || failing(s, 'FEATHER', i));
    /** A hydraulic system without fluid. */
    const dry = (s, i) => failing(s, i === 1 ? 'GREEN' : 'BLUE') || failing(s, 'HYD_BOTH');
    const LINKS = [
        simple('BELTS', 'CABIN SEATBELTS ALERT SWITCH', 'CABIN_SEATBELTS_ALERT_SWITCH_TOGGLE'),
        ...PUMP_LIST.map(([id, eng, pumpIdx]) => ({
            want: (s) => fuelAuto(s, id, eng) && !is$1(s, `L:EMB120_FIRE_HANDLE_${eng}`),
            get: `FUELSYSTEM PUMP SWITCH:${pumpIdx}`,
            toggle: ['FUELSYSTEM_PUMP_TOGGLE', pumpIdx],
        })),
        ...([].concat(...ENG.map((i) => [
            // The sim's HYDRAULIC SWITCH is the whole pump of that side, engine-driven too: keep ON while engine runs or electric pump runs (avoids 0.8.2 gear-stuck bug).
            { want: (s) => !dry(s, i) && (failing(s, 'HYD_PUMP', i) ? s.get(`L:EMB120_HYD_${i === 1 ? 'GRN' : 'BLU'}_PSI`, 'number') > 1000 : nh(s, i) >= 50 || hydAuto(s, i)), get: `HYDRAULIC SWITCH:${i}`, toggle: ['HYDRAULIC_SWITCH_TOGGLE', i] },
            { want: (s) => engBleed(s, i), get: `BLEED AIR ENGINE:${i}`, toggle: ['ENGINE_BLEED_AIR_SOURCE_TOGGLE', i] },
            simple(`INL${i}`, `ENG ANTI ICE:${i}`, `ANTI_ICE_TOGGLE_ENG${i}`),
            Object.assign(Object.assign({}, simple(`FTHR${i}`, `PROP FEATHER SWITCH:${i}`, `TOGGLE_FEATHER_SWITCH_${i}`)), { want: (s) => elecFeather(s, i) }),
        ]))),
        { want: (s) => sw(s, 'XFEED') > 0, get: 'FUELSYSTEM VALVE SWITCH:3', toggle: ['FUELSYSTEM_VALVE_TOGGLE', 3] },
        { want: (s) => sw(s, 'NOSMK') === 2 || (sw(s, 'NOSMK') === 1 && gearLever(s)), get: 'CABIN NO SMOKING ALERT SWITCH', toggle: ['CABIN_NO_SMOKING_ALERT_SWITCH_TOGGLE'] },
        { want: (s) => sw(s, 'EXT') > 0 && is$1(s, 'EXTERNAL POWER AVAILABLE:1') && !cb(s, 'NB4'), get: 'EXTERNAL POWER ON:1', toggle: ['TOGGLE_EXTERNAL_POWER', 1] },
        { want: (s) => sw(s, 'WSH1') + sw(s, 'WSH2') > 0, get: 'WINDSHIELD DEICE SWITCH', toggle: ['WINDSHIELD_DEICE_TOGGLE'] },
        { want: (s) => antiskid(s, 'O') || antiskid(s, 'I'), get: 'ANTISKID BRAKES ACTIVE', toggle: ['ANTISKID_BRAKES_TOGGLE'] },
        timer('LETMR', 'STRUCTURAL DEICE SWITCH', 'TOGGLE_STRUCTURAL_DEICE'), timer('PRTMR', 'PROP DEICE SWITCH:1', 'TOGGLE_PROPELLER_DEICE'),
        simple('PIT1', 'PITOT HEAT', 'PITOT_HEAT_TOGGLE'), simple('AFTHR', 'PROP AUTO FEATHER ARMED:1', 'TOGGLE_AUTOFEATHER_ARM'),
        Object.assign(Object.assign({}, simple('PSYNC', 'PROP SYNC ACTIVE:1', 'TOGGLE_PROPELLER_SYNC')), { want: (s) => { const [a, b] = ENG.map((i) => np(s, i)); return sw(s, 'PSYNC') > 0 && a > 80 && b > 80 && Math.abs(a - b) <= 2.5; } }),
        { want: (s) => sw(s, 'PRSYS') === 2 && s.get('PRESSURIZATION CABIN ALTITUDE', 'feet') < 13000, get: 'PRESSURIZATION DUMP SWITCH', toggle: ['PRESSURIZATION_PRESSURE_DUMP_SWITCH'] }, // DUMP: the cabin stops at 13,000 ft
    ];
    class OverheadSys {
        constructor() {
            this.ready = false;
            this.st = LINKS.map(() => ({ want: null, cur: false, hold: 0 }));
            this.from = 0;
            this.temp = [NaN, NaN];
            this.bTemp = NaN;
            this.hydPsi = [0, 0];
            this.brkAcc = NaN;
            this.brkWas = false;
            this.hydLatch = [false, false];
            this.cabAlt = NaN;
            this.cabOff = false;
            this.fail = new FailSys();
            this.startSince = [0, 0];
            this.bootTimer = 0;
            this.apPrev = false;
            this.ydPrev = false;
            this.ydDiscUntil = 0;
            this.af = new Autoflight();
            this.cat2 = new Cat2();
            this.apDiscUntil = 0;
            this.apFailUntil = 0;
            this.ydOffSent = 0;
            this.apOffSent = 0;
            this.apuPanel = 0;
            this.ahrs = [{ until: -1, seen: 0, off: 0 }, { until: -1, seen: 0, off: 0 }];
            this.last = 0;
            this.hadGen = false;
            this.lostAt = 0;
            this.autoEmerg = false;
            this.afArmed = false;
            this.afDone = false;
            this.afDrop = 0;
            this.afWait = 0;
            this.prop = ENG.map(() => ({ cmd: true, pump: 0, dip: 0 }));
            this.epsTemp = NaN;
            this.epsWarm = false; // its own temperature and thermostat
            this.bkb = 1800; // seconds of standby horizon left in the back-up battery
            this.resAir = NaN;
            this.ec = ENG.map(() => ({ on: false, seen: false, out: 50, sent: NaN, hold: 0 }));
            this.ice = { ref: NaN, until: -1 };
            this.lowSpd = { was: false, quiet: false, ack: NaN };
            this.tot = new Totalizer();
            this.batTest = 0;
            this.propT = 0;
            this.pumpLow = [true, true];
            this.hydT = [NaN, NaN];
            this.hydHot = [false, false];
            this.apuUp = 0;
            this.apuBad = 0;
            this.call = { t: 0, left: 0, at: -1e9 };
            this.manAt = 0;
            this.pre = 0;
            this.airSince = 0;
            this.gov = ENG.map(() => ({ back: -1, sent: 0, at: 0 }));
            this.duct = [40, 40];
            this.ductHot = [false, false];
            this.flap = [0, 1, 2].map(() => ({ deg: 0, own: false, back: false })); // outboard, nacelle, inboard pair; own = let go by the computer
            this.startWas = 0;
            this.bootAt = 0;
            this.cold = false;
            this.supply = false;
            this.jet = [5, 6].map(() => ({ at: 0, tries: 0 }));
            this.o2Last = 0;
            this.emPack = EM_PACK;
            this.emDead = 0;
            this.eltAge = 0;
            this.eltOn = false;
            this.ign = ENG.map(() => ({ out: false, at: 0 }));
            this.steerAt = 0;
            this.trimAt = 0;
        }
        /** OVERRIDE switches of the flap computer: each moves its pair while held (0.7 s a click), without the electronic control, which lets go of that pair until
         * RST. Outboard on green pressure, inboard on blue, nacelle on either; 6 deg/s, so a click is about 4 deg [EST]. The sim has one flap
         * system: the bars and the surfaces show the pair, the lift and drag stay those of the lever. */
        flapOverride(s, dt) {
            const ang = (s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') + s.get('TRAILING EDGE FLAPS RIGHT ANGLE', 'degrees')) / 2, [grn, blu] = this.hydPsi.map((p) => p > 1000), step = 6 * dt;
            const reset = s.get('L:EMB120_FLP_OVR_RST', 'bool') > 0;
            if (reset)
                s.setL('EMB120_FLP_OVR_RST', 0);
            ['O', 'N', 'I'].forEach((id, i) => {
                const f = this.flap[i], ok = [grn, grn || blu, blu][i], dn = held(s, `FLPOVR_${id}D`), up = held(s, `FLPOVR_${id}U`);
                if (reset && f.own) {
                    f.own = false;
                    f.back = true;
                }
                if (up || dn) {
                    f.own = true;
                    f.back = false;
                    if (ok)
                        f.deg = Math.max(0, Math.min(45, f.deg + (dn ? step : -step)));
                }
                else if (f.back) {
                    const d = ang - f.deg;
                    if (Math.abs(d) <= step)
                        f.back = false;
                    else if (ok)
                        f.deg += Math.sign(d) * step;
                } // after RST the pair runs back to the lever's position
                if (!f.own && !f.back)
                    f.deg = ang;
                s.setL(`EMB120_FLP_${id}`, Math.round(f.deg * 10) / 10);
            });
            s.setL('EMB120_FLP_OVR_ON', this.flap.some((f) => f.own) ? 1 : 0);
            s.setL('EMB120_FLP_OVR_SHOW', this.flap.some((f) => f.own || f.back) ? 1 : 0);
        }
        /** Sets the switches at load, and again when the .flt or the engines report only after the first pass. */
        starting(s, now) {
            const start = s.get('L:EMB120_START', 'number');
            if (!this.ready) {
                this.ready = true;
                this.bootAt = this.last = now;
                this.init(s, start);
                this.gearKeys(s);
            }
            else if (start > 0 && start !== this.startWas)
                this.init(s, start);
            // no start cycle gets an engine to 50 % NH in 15 s: it was running already
            else if (this.cold && now - this.bootAt < 15000 && ENG.some((i) => is$1(s, `GENERAL ENG COMBUSTION:${i}`) && nh(s, i) >= 50 && !is$1(s, `GENERAL ENG STARTER:${i}`)))
                this.init(s, 0);
            this.startWas = start;
        }
        /** Ready for flight: battery and generators ON, once. The engine-driven jet pumps have no switch: ON, always. */
        supplies(s, now) {
            if (this.supply) {
                this.supply = false;
                if (!is$1(s, 'ELECTRICAL MASTER BATTERY:1'))
                    s.key('TOGGLE_MASTER_BATTERY', 1);
                for (const i of ENG)
                    if (!is$1(s, `GENERAL ENG MASTER ALTERNATOR:${i}`))
                        s.key('ALTERNATOR_ON', i);
            }
            this.jet.forEach((q, j) => { if (is$1(s, `FUELSYSTEM PUMP SWITCH:${5 + j}`))
                q.tries = 0;
            else if (q.tries < 5 && now - q.at > 2000) {
                q.at = now;
                q.tries++;
                s.key('FUELSYSTEM_PUMP_ON', 5 + j);
            } });
        }
        /** Cold and dark: ALL switches OFF. Engines running (runway/flight): everything ready for flight. */
        init(s, start) {
            this.fail.init(s);
            this.tot.init(s); // no failure outlives its flight
            // L:EMB120_START comes from the .flt of the start: 1 cold and dark (gate), 2 ready for flight (runway, air). 0 = none of ours, a saved flight: the engines tell.
            // The engines alone were not enough: when this ran before the sim had them alight, a runway start got every switch OFF, the fuel pumps too.
            const ready = start === 2, run = ready || (start !== 1 && ENG.some((i) => is$1(s, `GENERAL ENG COMBUSTION:${i}`))) ? 1 : 0, set = (o) => { for (const k in o)
                s.setL(`EMB120_SW_${k}`, o[k]); };
            // Every time the aircraft loads: L: variables outlive a flight, and a cold start left behind used to leave the next flight (engines running)
            // with heaters, pumps and hydraulics off, INOP lights and a master caution.
            set({
                INIT: 1, INV1: run, INV2: run, AUXG1: run, AUXG2: run, TIE1: run, TIE2: run, ALARM: run, NOSMK: run, CABLT: run ? 2 : 0, EMLT: run,
                APUSOV: 0, EEC1: run, EEC2: run, RUD1: run, RUD2: run, ASK_O: run, ASK_I: run, SMKDET: 0, LEHVY: run,
                PMP_LF: run, PMP_LR: run, PMP_RF: run, PMP_RR: run, HYD1: run, HYD2: run, PIT2: run, PITX: run, SLIP: run, AOA1: run, AOA2: run, TAT: run, WSH1: run, WSH2: run,
                TEMP1: 50, TEMP2: 50, TMODE1: run, TMODE2: run * 2, WSDEF: 0, GASP: run, RECIRC1: run, RECIRC2: run,
                PACK1: run ? 2 : 0, PACK2: run ? 2 : 0, BLD1: run ? 2 : 0, BLD2: run ? 2 : 0,
                BKB: run, BKBT_T: 0, BELTS: is$1(s, 'CABIN SEATBELTS ALERT SWITCH') ? 1 : 0,
                RMN: run, RME: run, // RADIO MASTER NORMAL and EMERG on the main panel
                PRSYS: 0, PRMAN: 0, PRATE: 0, XBLD: 0, RAM: 0, XFEED: 0, EMERG: 0, EXT: 0, VSEL: 0, WIP1: 0, WIP2: 0,
                LETMR: run && is$1(s, 'STRUCTURAL DEICE SWITCH') ? 2 : 1,
                PRTMR: run && is$1(s, 'PROP DEICE SWITCH:1') ? 2 : 1,
                INL1: run && is$1(s, 'ENG ANTI ICE:1') ? 1 : 0,
                INL2: run && is$1(s, 'ENG ANTI ICE:2') ? 1 : 0,
                PIT1: ready || (run && is$1(s, 'PITOT HEAT')) ? 1 : 0,
                AFTHR: ready || (run && is$1(s, 'PROP AUTO FEATHER ARMED:1')) ? 1 : 0,
                PSYNC: run && is$1(s, 'PROP SYNC ACTIVE:1') ? 1 : 0,
            });
            for (const id of breakerIds())
                if (cb(s, id))
                    s.setL(`EMB120_CB_${id}`, 0); // every breaker in
            // left behind by the flight before, each of these stops an engine, or a generator, of the next one
            for (const i of ENG)
                for (const k of [`FIRE_HANDLE_${i}`, `COND_CUT_${i}`, `CUT_ARM_${i}`, `EEC_FAULT_${i}`, `GEN${i}_TRIP`, `AUXG${i}_TRIP`])
                    s.setL(`EMB120_${k}`, 0);
            s.setL('EMB120_GUST_LOCK', 0);
            s.setL('EMB120_START', 0);
            this.supply = ready;
            this.cold = !run && start === 0;
            this.from = s.now() + 1000;
            this.st.forEach((q) => { q.want = null; });
            s.setL('EMB120_PANEL_BRT', 1);
            s.setL('EMB120_RUDTRIM_KEPT', 0);
            for (const k of ['AIL_DISC', 'ELEV_DISC', 'AF_FTHR_1', 'AF_FTHR_2', 'FF_LEVER', 'FF_SEL', 'FF_NOSE', 'FF_L', 'FF_R', 'FF_LID', 'FF_GUARD', 'GEAR_OVRD', 'GEAR_FDOOR_0', 'GEAR_FDOOR_1', 'GEAR_FDOOR_2'])
                s.setL(`EMB120_${k}`, 0);
            const floodInit = run && s.get('E:TIME OF DAY', 'enum') === 3 ? 0.22 : 0; // subtle warm glareshield wash at night when spawning ready to fly
            for (const k of ['L', 'R']) {
                s.setL(`EMB120_LT_PANEL_${k}`, 1);
                s.setL(`EMB120_LT_FLOOD_${k}`, floodInit);
                for (const n of ['CHART', 'MAP'])
                    s.setL(`EMB120_LT_${n}_${k}`, 0);
            } // dimmers at the ends of the glareshield
            s.setL('EMB120_OXY_PSI', 1800);
            s.setL('EMB120_O2_FLOW', 0.5);
            s.setL('EMB120_MIC_VOL', 0.5);
            s.setL('EMB120_SW_SPKR', 1);
            s.setL('EMB120_HYD_GRN_PSI', run ? 3000 : 0);
            s.setL('EMB120_HYD_BLU_PSI', run ? 3000 : 0);
            s.setL('EMB120_HYD_READY', 1);
            s.setL('EMB120_BRK_ACC_PSI', 3000);
            s.setL('EMB120_FUEL_PSI_1', run ? 14 : 0);
            s.setL('EMB120_FUEL_PSI_2', run ? 14 : 0);
            s.setL('EMB120_FUEL_READY', 1);
            this.emPack = EM_PACK;
            this.emDead = 0;
            this.eltAge = 0;
            this.eltOn = false;
            for (const k of ['EMLT_LIT', 'ELT_TX', 'ELT_LID', 'SW_ELT'])
                s.setL(`EMB120_${k}`, 0);
            for (const t of ['L', 'R'])
                for (const k of ['M', 'RUN', 'T0', 'ACC', 'DT'])
                    s.setL(`EMB120_CHR_${k}_${t}`, 0); // yoke clocks (chrono in aux-page.ts)
            this.syncElec(s);
        }
        /**
         * Crew oxygen, panel OXYGEN / MIC of the left console [EST]. MASK on: the bottle feeds the crew, 1,800 psi lasting
         * two hours at full O2 FLOW. TEST or PRESS TO TEST: the needles dip 150 psi while the flow is tested. HOT MIC, SPKR and MIC VOL have nothing to act on in the sim.
         */
        oxygen(s, now) {
            const dt = this.o2Last ? Math.min(1, Math.max(0, (now - this.o2Last) / 1000)) : 0;
            this.o2Last = now;
            const flow = Math.max(0, Math.min(1, s.get('L:EMB120_O2_FLOW', 'number'))), t = s.get('E:SIMULATION TIME', 'second') - s.get('L:EMB120_O2_PRESS_T', 'number');
            const pressed = s.get('L:EMB120_O2_PRESS_T', 'number') > 0 && t >= 0 && t < 1.5, test = sw(s, 'O2_TEST') > 0 || pressed;
            const use = (sw(s, 'O2_MASK') > 0 ? flow : 0) + (test ? 1 : 0), psi = s.get('L:EMB120_OXY_PSI', 'number');
            if (use > 0 && psi > 0)
                s.setL('EMB120_OXY_PSI', Math.max(0, psi - use * dt * 0.25));
            s.setL('EMB120_O2_DIP', test ? 150 : 0);
        }
        /**
         * Emergency lights, EMERG LT switch: OFF (0) they are apart from their packs, ARM (1) they come on by themselves when EMERGENCY DC BUS 1 dies or the electrical system goes into emergency mode, ON (2) they burn. The packs last 17 minutes
         * and that bus recharges them whenever the lights are out, in about an hour [EST]. A second without the bus, so that the transfer of a contactor does not flash them [EST].
         */
        emergencyLights(s, dt) {
            const k = sw(s, 'EMLT'), bus = s.get('L:EMB120_ELEC_V_6', 'number') > 18;
            this.emDead = bus && !is$1(s, 'L:EMB120_ELEC_EMERG') ? 0 : this.emDead + dt;
            const lit = (k > 1 || (k === 1 && this.emDead > 1)) && this.emPack > 0;
            this.emPack = Math.max(0, Math.min(EM_PACK, this.emPack + (lit ? -dt : bus ? dt * 0.28 : 0)));
            s.setL('EMB120_EMLT_LIT', lit ? 1 : 0);
        }
        /** Emergency locator transmitter, on its own battery: ON transmits; in ARM a longitudinal deceleration of 5 G or more starts it, and only ON and back to ARM (reset) stops it. The red light burns while it transmits. */
        elt(s, dt) {
            const on = s.get('L:EMB120_SW_ELT', 'number') > 0, was = s.get('L:EMB120_ELT_TX', 'bool') > 0;
            this.eltAge += dt; // the first seconds of a flight may jolt
            const hit = this.eltAge > 10 && !is$1(s, 'IS SLEW ACTIVE') && s.get('ACCELERATION BODY Z', 'feet per second squared') < -5 * 32.174;
            const tx = on || hit || (was && !this.eltOn);
            this.eltOn = on;
            s.setL('EMB120_ELT_TX', tx ? 1 : 0);
        }
        /**
         * Multi-bus electrical topology solver. Writes contactor commands (L:EMB120_BUS_*_CMD) for ElecLogic in the interior XML
         * and mirrors solved bus voltages (L:EMB120_ELEC_V_1..12) so displays and tests agree even before/without sim bus feedback.
         */
        syncElec(s) {
            const g1 = gen(s, 1), g2 = gen(s, 2), apuG = apuGen(s), ext = is$1(s, 'EXTERNAL POWER ON:1'), bat = is$1(s, 'ELECTRICAL MASTER BATTERY:1') && !cb(s, 'NB2'); // NB1 to NB6: breakers in the nose compartment
            const aux = auxGen(s, 1) || auxGen(s, 2), genSw = ENG.map((i) => is$1(s, `GENERAL ENG MASTER ALTERNATOR:${i}`));
            const emg = this.emergencyMode(s, g1, g2, bat && !ext && !apuG, genSw);
            const shortC = failing(s, 'SHORT_C'), short1 = failing(s, 'SHORT_DC1'), short2 = failing(s, 'SHORT_DC2'); // a shorted bus is cut off from the others and stays dead
            const tie1 = !emg && !shortC && !short1 && sw(s, 'TIE1') > 0, tie2 = !emg && !shortC && !short2 && sw(s, 'TIE2') > 0;
            const bv = bat ? (s.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts') || 24.2) : 0;
            const gv = (i, on) => (on ? (s.get(`ELECTRICAL GENALT BUS VOLTAGE:${i}`, 'volts') || 28.5) : 0);
            // Source voltages per primary bus
            let v1 = shortC ? 0 : Math.max(emg ? 0 : bv, ext ? 28.5 : 0, gv(3, apuG)); // bus.1 CENTRAL_BUS (emergency mode: battery contactor open, the battery feeds the emergency buses)
            let v2 = gv(1, g1); // bus.2 DC_BUS_1
            let v3 = gv(2, g2); // bus.3 DC_BUS_2
            // Propagate through closed bus ties (two passes cover DC1 <-> Central <-> DC2)
            for (let k = 0; k < 2; k++) {
                if (tie1) {
                    const m = Math.max(v1, v2);
                    v1 = m;
                    v2 = m;
                }
                if (tie2) {
                    const m = Math.max(v1, v3);
                    v1 = m;
                    v3 = m;
                }
            }
            const v5 = aux ? 28.5 : 0; // bus.5 AUX_BUS: auxiliary generators only
            const v4 = aux && !emg ? v5 : v3; // bus.4 DC_BUS_3: auxiliary bus, otherwise DC bus 2
            // Both emergency buses are one network: from DC bus 2 (emergency bus contactor 2), else DC bus 1 (contactor 1), in emergency mode from the
            // auxiliary generators and the battery. GEN 1 OFF + BUS TIE 1 OFF takes them off line on purpose (smoke procedure). Central as last source is ours.
            const smoke = (!genSw[0] && !(sw(s, 'TIE1') > 0) && g2) || failing(s, 'EMERG_BUS'), src = emg || smoke ? 0 : v3 > 18 ? 3 : v2 > 18 ? 2 : 1;
            const v6 = emg ? Math.max(cb(s, 'NB3') ? 0 : bv, v5) : [0, v1, v2, v3][src], v7 = v6;
            const v8 = cb(s, 'NB5') ? 0 : s.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts') || (bat ? 24.2 : 24.0); // bus.8 HOT_BATT_BUS
            // bus.9, standby horizon: emergency DC bus 1; below 19 V, or in TEST, the back-up battery if BACK-UP BATT is not OFF. Thirty minutes of charge, taken back
            // from emergency DC bus 2 in ARM, in an hour [EST]
            const now = s.now(), dts = this.last ? Math.min(5, Math.max(0, (now - this.last) / 1000)) : 0, arm = sw(s, 'BKB') > 0, bkbTest = arm && held(s, 'BKBT', 3), onBkb = arm && this.bkb > 0 && (bkbTest || v6 < 19);
            this.bkb = Math.max(0, Math.min(1800, this.bkb + (onBkb ? -dts : arm && v7 > 19 ? dts / 2 : 0)));
            const v9 = onBkb ? s.get('ELECTRICAL BATTERY VOLTAGE:2', 'volts') || 24.2 : v6 >= 19 ? v6 : 0;
            s.setL('EMB120_BKB_LIT', onBkb ? 1 : 0);
            this.emergencySupply(s, v7, dts);
            // Static inverters: INV 1 (DC bus 2) feeds all AC buses, INV 2 (emergency bus 1) stands by and takes over. On the battery alone INV 2 feeds only the emergency AC buses.
            const inv1Ok = sw(s, 'INV1') > 0 && v3 > 18, inv2Ok = !inv1Ok && sw(s, 'INV2') > 0 && v6 > 18, inv2Ess = inv2Ok && !(emg && !aux);
            const v10 = inv1Ok ? v3 : inv2Ess ? v6 : 0; // bus.10 AC_ESS_BUS (115/26 VAC)
            const v11 = inv1Ok ? v3 : inv2Ok ? v6 : 0; // bus.11 AC_EMERG_BUS (115/26 VAC)
            // RADIO MASTER, centre of the main panel: NORMAL feeds the radio master buses 1A, 1B, 1C, 2A, 2B and 2C, EMERG the radio master emergency bus (ADF 1, TDR 1)
            const rmN = sw(s, 'RMN') > 0;
            const v12 = cb(s, 'H18') || !rmN ? 0 : v2; // bus.12 RADIO_MASTER_BUS (1B, 1C)
            // 13, 14: Radio Master 1A and 2C with AHRS 1 and 2, the primary navigation: on the emergency buses while an auxiliary generator is on line
            // 13 and 14 also feed AHRS 1 and 2, which the RADIO MASTER does not switch: the EFIS checks EMB120_SW_RMN itself
            const v13 = aux ? v6 : v2, v14 = aux ? v7 : v3;
            s.setL('EMB120_GEN3_LINE', cb(s, 'C15') ? 0 : 1);
            // Commands for ElecLogic (EMB120ER_INTERIOR.xml)
            for (const i of [1, 2])
                s.setL(`EMB120_GEN${i}_LINE`, genReady(s, i) && s.get(`L:EMB120_GEN${i}_TRIP`, 'bool') <= 0 ? 1 : 0);
            const cmd = { TIE1: tie1, TIE2: tie2, EM1_NORM: src === 2, EM2_NORM: src === 3, EM1_BATT: (emg && !cb(s, 'NB3')) || src === 1, INV1: inv1Ok, INV2_ESS: inv2Ess, INV2_EMG: inv2Ok, AC_TIE: inv1Ok, RM: v12 > 0 };
            for (const k in cmd)
                s.setL(`EMB120_BUS_${k}_CMD`, cmd[k] ? 1 : 0);
            [v1, v2, v3, v4, v5, v6, v7, v8, v9, v10, v11, v12, v13, v14].forEach((v, i) => s.setL(`EMB120_ELEC_V_${i + 1}`, Math.round(v * 10) / 10));
            s.setL('EMB120_ELEC_EMERG', emg ? 1 : 0);
            // the entry door's motor and lamp: from the hot battery bus (it is on its list) or from external power, each with its breaker
            s.setL('EMB120_DOOR_PWR', (v8 > 18 && !cb(s, 'NB6')) || (ext && !cb(s, 'NB1')) ? 1 : 0);
            // emergency mode with no auxiliary generator on the emergency buses: they live on the battery alone
            s.setL('EMB120_ELEC_XFER_FAIL', emg && !aux ? 1 : 0);
            s.setL('EMB120_ELEC_READY', 1);
        }
        /**
         * Panel of the back-up battery in the nose, J.E.T. PS-835 [L-3 SL-80 and CMM TP-329]. Its voltage lamps show the 28 V input when there is one; with none they are dark until TEST is
         * held, which puts the battery on its own heater (7.5 ohm): 24 VDC flashes above half charge, 20 VDC goes out when it is flat. The heater keeps the cells at 19 to 27 C
         * and is locked out above 55 C. Volts under load, warming and cooling rates are ours [EST]; the pages at hand do not describe the 25 and 27 VDC lamps, which follow their labels.
         */
        emergencySupply(s, input, dt) {
            const oat = s.get('AMBIENT TEMPERATURE', 'celsius'), since = s.get('E:SIMULATION TIME', 'second') - s.get('L:EMB120_SW_EPST_T', 'number'), test = held(s, 'EPST', 5), fed = input > 19;
            if (Number.isNaN(this.epsTemp))
                this.epsTemp = oat;
            const hot = this.epsTemp > 55;
            this.epsWarm = this.epsTemp <= 19 || (this.epsWarm && this.epsTemp < 27);
            const heat = !hot && (test || (fed && this.epsWarm));
            this.epsTemp += (heat ? 0.0075 * dt : 0) - (this.epsTemp - oat) * (1 - Math.exp(-dt / 10800));
            if (test && !fed && heat)
                this.bkb = Math.max(0, this.bkb - dt);
            const c = this.bkb / 1800, rest = c < 0.1 ? 19 + 38.8 * c : 22.6 + 2.8 * c, v = fed ? input : test ? rest - (heat ? 1.8 * (1 - Math.exp(-since / 1.2)) : 0) : 0;
            s.setL('EMB120_EPS_V', Math.round(v * 100) / 100);
            s.setL('EMB120_EPS_HEAT', heat ? 1 : 0);
            s.setL('EMB120_EPS_HOT', hot && (fed || test) ? 1 : 0);
            s.setL('EMB120_EPS_CELLS', test && sw(s, 'EPSC') > 0 && this.bkb > 0 ? 1 : 0);
        }
        /**
         * Emergency mode: by the EMERG switch, or by itself 2 s after both main generators are lost, with a main generator switch ON and the battery on the
         * Central bus. It stays until both generator switches are OFF and EMERG is NORMAL; on the ground both generators back on line also end it [ours].
         */
        emergencyMode(s, g1, g2, battOnly, genSw) {
            const now = s.now(), any = genSw[0] || genSw[1];
            if (g1 || g2) {
                this.hadGen = true;
                this.lostAt = 0;
            }
            else if (this.hadGen && any && battOnly) {
                if (!this.lostAt)
                    this.lostAt = now;
                else if (now - this.lostAt >= 2000 && !cb(s, 'G9'))
                    this.autoEmerg = true;
            }
            else
                this.lostAt = 0;
            if (!any)
                this.autoEmerg = this.hadGen = false;
            if (g1 && g2 && is$1(s, 'SIM ON GROUND'))
                this.autoEmerg = false;
            return this.autoEmerg || sw(s, 'EMERG') > 0;
        }
        /**
         * Auto feather: armed with the switch ON, both power levers past 62 deg and both torques above 62 % (a TEST button stands for lever and torque of its side).
         * A torque below 23.6 % for 0.5 s feathers that propeller; the light goes out and the other side is locked out, as it is by ELEC FEATHER or a fire handle.
         */
        autofeather(s, now) {
            const on = sw(s, 'AFTHR') > 0, test = ENG.map((i) => sw(s, `AFT${i}`) > 0);
            const lever = ENG.every((i, j) => test[j] || s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') > 62); // percent of the lever for degrees PLA [EST]
            const tq = ENG.map((i, j) => (test[j] ? 100 : readTorquePct(s, i))), high = tq.every((q) => q > 62);
            const locked = ENG.some((i) => sw(s, `FTHR${i}`) > 0 || is$1(s, `L:EMB120_FIRE_HANDLE_${i}`));
            if (!on)
                for (const i of ENG)
                    if (is$1(s, `L:EMB120_AF_FTHR_${i}`))
                        s.setL(`EMB120_AF_FTHR_${i}`, 0); // after it has acted, only AUTO FEATHER OFF lets the blades come back
            if (!on || !lever) {
                this.afArmed = this.afDone = false;
                this.afDrop = 0;
            }
            else if (high && !this.afDone && !locked)
                this.afArmed = true;
            if (this.afArmed) {
                const j = tq.findIndex((q) => q < 23.6);
                if (j < 0 || tq[1 - j] < 23.6)
                    this.afDrop = 0;
                else if (!this.afDrop)
                    this.afDrop = now;
                else if (now - this.afDrop >= 500) {
                    if (!is$1(s, `PROP FEATHERED:${j + 1}`) && s.get(`PROP BETA:${j + 1}`, 'degrees') <= 65)
                        s.setL(`EMB120_AF_FTHR_${j + 1}`, 1);
                    this.afArmed = false;
                    this.afDone = true;
                    this.afDrop = 0;
                }
            }
            if (!(on && lever && !this.afArmed && !this.afDone))
                this.afWait = 0;
            else if (!this.afWait)
                this.afWait = now;
            s.setL('EMB120_AFTHR_ARMED', this.afArmed ? 1 : 0);
            s.setL('EMB120_AFTHR_FAIL', this.afWait && now - this.afWait >= 8000 ? 1 : 0);
        }
        /**
         * Propellers. Auxiliary feathering pump: 20 s for every electrical feathering or push on PROP AUX PUMP. BETA light: blade at 12.6 deg or less.
         * SECONDARY LOW PITCH STOP test, blades in the ground range: the feathering solenoid cycles about 12.6 deg, the light goes on and off and Np dips. NP OVERSPEED test: the
         * overspeed governor takes the propeller over and Np falls. The manual gives no figures for the tests: 3 s a push, 4 and 6 % Np, on the gauge only [EST].
         */
        propellers(s, now, dt) {
            const live = busV(s, 6) > 18; // breakers BETA and AUX PUMP are on the emergency buses
            ENG.forEach((i, j) => {
                const p = this.prop[j], cmd = elecFeather(s, i);
                if ((cmd && !p.cmd) || held(s, `PAUX${i}`, 0.3))
                    p.pump = now + 20000;
                p.cmd = cmd;
                s.setL(`EMB120_FTH_PUMP_${i}`, now < p.pump && live && !cb(s, `C${4 + i}`) ? 1 : 0);
                const low = live && !cb(s, `C${1 + i}`) && s.get(`PROP BETA:${i}`, 'degrees') <= 12.6, stop = low && held(s, `SLPS${i}`, 3), over = held(s, `NPOS${i}`, 3) && !cb(s, `E${10 + i}`) && s.get(`PROP RPM:${i}`, 'rpm') > 1040, up = stop && now % 1000 < 500;
                p.dip += ((over ? 6 : up ? 4 : 0) - p.dip) * (1 - Math.exp(-dt / 0.4));
                if (p.dip < 0.05)
                    p.dip = 0;
                s.setL(`EMB120_NP_DIP_${i}`, Math.round(p.dip * 10) / 10);
                s.setL(`EMB120_BETA_${i}`, low && !up ? 1 : 0);
            });
            s.setL('EMB120_CTL_DISENG', is$1(s, 'L:EMB120_AIL_DISC') || is$1(s, 'L:EMB120_ELEV_DISC') ? 1 : 0);
        }
        /**
         * Overspeed governor: from 103 % Np it takes more pitch, from 108 % it also takes fuel away; it does nothing with the power lever below FLT IDLE. The sim's governor stops at
         * 100 %, so this waits for a failure or a dive: here it pulls the propeller command back in steps and gives it back below 100.5 % [EST]. A lever moved meanwhile by the pilot wins.
         */
        overspeed(s, now) {
            ENG.forEach((i, j) => {
                const q = this.gov[j], n = np(s, i), cond = s.get(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent'), ok = s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') >= 0 && !is$1(s, 'SIM ON GROUND') && cond > 2 && !failing(s, 'OVERSPEED', i);
                const send = (v) => { q.sent = v; q.at = now; s.key(`PROP_PITCH${i}_SET`, Math.round(v * 163.83)); };
                if (q.back >= 0 && now - q.at > 1000 && Math.abs(cond - q.sent) > 3)
                    q.back = -1;
                if (ok && n >= 103 && now - q.at > 500) {
                    if (q.back < 0) {
                        q.back = cond;
                        q.sent = cond;
                    }
                    const v = Math.max(q.back - 30, 10, q.sent - (n >= 108 ? 8 : 4));
                    if (v < q.sent)
                        send(v);
                }
                else if (q.back >= 0 && (n < 100.5 || !ok) && now - q.at > 1500) {
                    send(Math.min(q.back, q.sent + 4));
                    if (q.sent >= q.back)
                        q.back = -1;
                }
                s.setL(`EMB120_OVSPD_${i}`, ok && n >= 103 ? 1 : 0);
            });
        }
        /**
         * EEC. On, it holds a lowest Np while the power lever is between FLT IDLE and GND IDLE: 65 % with the condition lever
         * at MAX, 50 % between MAX and MIN, rising to 80 % at full reverse. In MAN, or after it tripped (NH over 103 %), idle NH is lower and Np goes where the air takes it. Once off it takes
         * over again only from 56 % NH up; below 50 % the solenoid of the fuel control is locked. The sim has no EEC: its mixture stands for the trim of the idle, 58 to 66 % NH (engines.cfg) [EST].
         * Never written with the fuel cut, nor within 1 s of a lever moved by the pilot.
         */
        eecs(s, now, dt) {
            ENG.forEach((i, j) => {
                const q = this.ec[j], n = nh(s, i), want = sw(s, `EEC${i}`) > 0 && !is$1(s, `L:EMB120_EEC_FAULT_${i}`);
                if (!want)
                    q.on = false;
                else if (!q.seen || n < 50 || n >= 56)
                    q.on = true;
                q.seen = true;
                s.setL(`EMB120_EEC_OFF_${i}`, q.on ? 0 : 1);
                const mix = s.get(`GENERAL ENG MIXTURE LEVER POSITION:${i}`, 'percent'), lever = s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent'), cond = s.get(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent');
                if (mix < 5 || !is$1(s, `GENERAL ENG COMBUSTION:${i}`)) {
                    q.sent = NaN;
                    q.out = 50;
                    q.hold = now + 1000;
                    return;
                }
                if (now > q.hold && Math.abs(mix - q.sent) > 3) {
                    q.sent = NaN;
                    q.hold = now + 1000;
                } // someone else moved it
                const governs = q.on && is$1(s, 'SIM ON GROUND') && lever < 3 && cond > 2 && !this.prop[j].cmd, floor = lever < -1 ? 65 + 15 * Math.min(1, -lever / 25) : cond >= 95 ? 65 : 50;
                if (!q.on)
                    q.out = 8;
                else
                    q.out = Math.max(50, Math.min(100, Math.max(q.out, 50) + (governs ? Math.max(-3, Math.min(3, (floor + 1 - np(s, i)) * 0.6)) : -3) * dt));
                if (now > q.hold && !(Math.abs(q.out - q.sent) <= 2)) {
                    s.key(`MIXTURE${i}_SET`, Math.round(q.out * 163.83));
                    q.sent = q.out;
                    q.hold = now + 700;
                }
            });
        }
        /**
         * Ice detector and LOW SPEED ALARM. The probe gives a 60 s signal each time it finds ice, without a break while ice keeps building. The alarm
         * box on top of the glareshield: in flight with the right gear up, flap 0 and less than 160 KIAS while ice is detected or the boots are on. ALARM CANCEL stops the buzzer, not the light.
         */
        icing(s, now) {
            const live = busV(s, 3) > 18, pct = s.get('STRUCTURAL ICE PCT', 'percent'), q = this.ice, L = this.lowSpd;
            if (Number.isNaN(q.ref) || pct < q.ref)
                q.ref = pct;
            if (pct > q.ref + 0.3 || pct > 99) {
                q.ref = pct;
                q.until = now + 60000;
            }
            const iced = live && now < q.until;
            s.setL('EMB120_ICE_COND', iced || (live && held(s, 'ICETEST', 3)) ? 1 : 0);
            const ack = s.get('L:EMB120_MASTER_ACK', 'number'), test = live && pressed(s, 'LSTEST', 3);
            const low = live && !is$1(s, 'SIM ON GROUND') && s.get('GEAR RIGHT POSITION', 'percent') < 1 && ias(s) > 30 && ias(s) < 160 && s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') < 2 && (iced || sw(s, 'LETMR') !== 1);
            const on = low || test || (live && failing(s, 'LOW_SPEED'));
            if (on !== L.was)
                L.quiet = false;
            else if (!Number.isNaN(L.ack) && ack !== L.ack)
                L.quiet = true;
            L.was = on;
            L.ack = ack;
            s.setL('EMB120_LOWSPD', on ? 1 : 0);
            s.setL('EMB120_SND_LOWSPD', on && !L.quiet ? 1 : 0);
        }
        /** Propeller deicing: NORM 10 s on in 60 s, COLD 20 s on; blades 1 and 3 of the left propeller, of the right one, then 2 and 4. Needs 40 psi of oil. */
        propIce(s, dt) {
            const on = sw(s, 'PRTMR') !== 1, len = sw(s, 'PRCOLD') > 0 ? 20 : 10;
            this.propT = on ? this.propT + dt : 0;
            const k = Math.floor(this.propT / len) % (4 + Math.round(60 / len));
            s.setL('EMB120_PROP_ICE_STEP', on && k < 4 ? k + 1 : 0);
            for (const i of ENG)
                s.setL(`EMB120_PROP_ICE_OIL_${i}`, on && is$1(s, `GENERAL ENG COMBUSTION:${i}`) && s.get(`GENERAL ENG OIL PRESSURE:${i}`, 'psi') < 40 ? 1 : 0);
        }
        /** Stall warning test, once started it runs by itself: 2.5 s of nothing, then the pointer to SLOW with the shaker, the voice and the pusher in turn, 5 s in all. */
        stallTest(s) { const t = Math.min(...ENG.map((i) => (stallSys(s, i) ? since(s, `STLT${i}`) : 1e9))); return t >= 7.5 || cb(s, 'D27+D28') ? 0 : t < 2.5 ? 1 : t < 4.2 ? 2 : t < 5.8 ? 3 : 4; }
        /** Calls to the cabin from the audio panels: CAB one hi-lo (its light is in the cabin, on the attendant's panel), ATDT CALL two. */
        calls(s, now) {
            const q = this.call, cab = s.get('L:EMB120_SW_CABCALL_T', 'number'), atd = s.get('L:EMB120_SW_ATDCALL_T', 'number'), t = Math.max(cab, atd);
            if (t > q.t) {
                if (q.t || s.get('E:SIMULATION TIME', 'second') - t < 2)
                    q.left = atd > cab ? 2 : 1;
                q.t = t;
            }
            if (q.left > 0 && now - q.at > 2000) {
                q.at = now;
                q.left--;
            }
            s.setL('EMB120_SND_HILO', now - q.at < 1500 ? 1 : 0);
        }
        /** APU: ready for load 4 s after 95 % rpm; its control unit shuts it down for overspeed (110 %) and, on the ground only, for low oil pressure, hot oil and an EGT over 732 C. */
        apu(s, now) {
            const rpm = apuRpm(s);
            if (rpm <= 95)
                this.apuUp = 0;
            else if (!this.apuUp)
                this.apuUp = this.last === now ? now - 4000 : now;
            s.setL('EMB120_APU_READY', this.apuUp && now - this.apuUp >= 4000 ? 1 : 0);
            const bad = rpm > 110 || (is$1(s, 'SIM ON GROUND') && rpm > 95 && (is$1(s, 'L:EMB120_APU_OIL_FAIL') || is$1(s, 'L:EMB120_APU_OVHT') || s.get('L:EMB120_APU_EGT', 'number') > 732));
            if (!bad || !is$1(s, 'APU SWITCH'))
                this.apuBad = 0;
            else if (!this.apuBad)
                this.apuBad = now;
            else if (rpm > 110 || now - this.apuBad > 10000) {
                s.key('APU_OFF_SWITCH');
                this.apuBad = 0;
            }
        }
        /** Breakers IGNITION 1 and 2: the exciter is dead, so the sim's switch goes to OFF and L:EMB120_IGN_LEVER_n holds the pilot's lever (tools/overhead-switches.mjs). */
        ignition(s, now) {
            ENG.forEach((i, j) => {
                const q = this.ign[j], out = cb(s, `D${11 + i}`), pos = s.get(`TURB ENG IGNITION SWITCH EX1:${i}`, 'enum'), send = (v) => { s.key(`TURBINE_IGNITION_SWITCH_SET${i}`, v); q.at = now; };
                if (out !== q.out) {
                    q.out = out;
                    if (out) {
                        s.setL(`EMB120_IGN_LEVER_${i}`, pos);
                        send(0);
                    }
                    else
                        send(s.get(`L:EMB120_IGN_LEVER_${i}`, 'number'));
                }
                else if (out && pos > 0 && now - q.at > 1000) {
                    s.setL(`EMB120_IGN_LEVER_${i}`, pos);
                    send(0);
                } // a key of the pilot's moves the lever only
            });
        }
        /** Breaker STEER: no nose wheel steering, by tiller or pedals; the wheel stays centred. The limit of the sim goes down to next to nothing and back to the 50 deg of flight_model.cfg. */
        steering(s, now) {
            var _a;
            const lim = s.get('NOSEWHEEL MAX STEERING ANGLE', 'degrees'), out = cb(s, 'B34') || is$1(s, 'L:EMB120_STEER_FAIL');
            if (now - this.steerAt > 1000 && (out ? lim > 1 : lim > 0 && lim < 1)) {
                this.steerAt = now;
                (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, 'NOSEWHEEL MAX STEERING ANGLE', 'degrees', out ? 0.1 : 50);
            }
        }
        /**
         * Mechanical reversion of the rudder: both sides off, by switch, breaker or lost pressure. The trim works through the power unit, so there is none: the sim's goes to zero, while
         * L:EMB120_RUDTRIM_KEPT holds the wheel, which can still be turned, and gives it back with the power. The sim has no way to limit the rudder's travel, so that part is missing.
         */
        rudderTrim(s, now) {
            var _a, _b;
            const man = rudInop(s, 1) && rudInop(s, 2), kept = s.get('L:EMB120_RUDTRIM_KEPT', 'number'), t = s.get('RUDDER TRIM PCT', 'percent');
            if (now - this.trimAt < 1000)
                return; // what was just written takes a moment to read back
            if (man && Math.abs(t) > 0.2) {
                s.setL('EMB120_RUDTRIM_KEPT', Math.max(-100, Math.min(100, kept + t)));
                (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, 'RUDDER TRIM PCT', 'percent', 0);
                this.trimAt = now;
            }
            else if (!man && kept) {
                s.setL('EMB120_RUDTRIM_KEPT', 0);
                (_b = s.setA) === null || _b === void 0 ? void 0 : _b.call(s, 'RUDDER TRIM PCT', 'percent', Math.max(-100, Math.min(100, kept + t)));
                this.trimAt = now;
            }
        }
        /** The pilot's own gear keys with B25 out or the free fall selector in EMERG: only the lever moves (the lever of the cockpit does the same by its click code). On the ground its latch keeps it DOWN. */
        gearKeys(s) {
            var _a;
            (_a = s.onKey) === null || _a === void 0 ? void 0 : _a.call(s, ['GEAR_TOGGLE', 'GEAR_UP', 'GEAR_DOWN'], (k) => {
                if (!gearLoose(s))
                    return;
                const down = k === 'GEAR_TOGGLE' ? !gearLever(s) : k === 'GEAR_DOWN';
                if (down || !is$1(s, 'SIM ON GROUND'))
                    s.setL('EMB120_GEAR_LEVER', down ? 1 : 0);
            });
        }
        step(s) {
            const now = s.now();
            this.starting(s, now);
            this.fail.step(s, Math.min(5, Math.max(0, (now - this.last) / 1000)));
            this.syncElec(s);
            // NiCd main battery thermal model [EST]: warms above OAT with current load, cools slowly toward ambient
            const dt = Math.min(5, Math.max(0, (now - this.last) / 1000)), oatRaw = s.get('AMBIENT TEMPERATURE', 'celsius'), oat = Math.max(10, Math.min(30, oatRaw));
            const batAmps = Math.abs(s.get('ELECTRICAL BATTERY LOAD:1', 'amperes'));
            const bGoal = Math.max(15, oatRaw + 4) + Math.min(38, batAmps * 0.14);
            this.bTemp = Number.isNaN(this.bTemp) ? Math.max(15, oatRaw + 4) : this.bTemp + (bGoal - this.bTemp) * (1 - Math.exp(-dt / 240));
            if (failing(s, 'BATT_HOT') && is$1(s, 'ELECTRICAL MASTER BATTERY:1'))
                this.bTemp = Math.min(92, this.bTemp + 1.5 * dt); // it runs hot for as long as it is charged or drawn from
            // TEST of the gauge: the needle climbs while it is held, past 70 C with light and voice, and comes back when released; 9 C a second [EST]
            this.batTest = Math.max(0, Math.min(Math.max(0, 80 - this.bTemp), this.batTest + (pressed(s, 'BATTT', 8) ? 9 : -12) * dt));
            s.setL('EMB120_BATT_TEMP', Math.round(this.battTemp() * 10) / 10);
            // Pacote 4 \u2014 Engines: starter 30 s duty cycle / 50 % NH cutoff, EEC > 103 % NH trip & manual disengage
            ENG.forEach((i, j) => {
                const starting = is$1(s, `GENERAL ENG STARTER:${i}`), noStart = is$1(s, 'L:EMB120_ELEC_EMERG') && (sw(s, 'EMERG') > 0 || !is$1(s, 'SIM ON GROUND')); // no start in emergency mode
                if (starting) {
                    if (!this.startSince[j])
                        this.startSince[j] = now;
                    if (noStart || nh(s, i) >= 50 || now - this.startSince[j] > 30000) {
                        if (now - this.startSince[j] > 30000)
                            s.setL(`EMB120_START_OVERTIME_${i}`, 1);
                        s.key(`TOGGLE_STARTER${i}`);
                        this.startSince[j] = 0;
                    }
                }
                else {
                    this.startSince[j] = 0;
                    if (nh(s, i) < 10)
                        s.setL(`EMB120_START_OVERTIME_${i}`, 0);
                }
                if (nh(s, i) > 103)
                    s.setL(`EMB120_EEC_FAULT_${i}`, 1);
                else if (sw(s, `EEC${i}`) > 0 && nh(s, i) <= 101 && nh(s, i) >= 56 && s.get(`L:EMB120_EEC_FAULT_${i}`, 'bool') > 0 && held(s, `EEC${i}`, 1))
                    s.setL(`EMB120_EEC_FAULT_${i}`, 0);
            });
            // Pacote 5 \u2014 Dual hydraulics: Green (engine 1) & Blue (engine 2), 3,000 psi nominal, elec pump AUTO < 1,500 psi
            ENG.forEach((i, j) => {
                const busOk = busV(s, hydBus(i)) > 18;
                const res = s.get(`HYDRAULIC RESERVOIR PERCENT:${i}`, 'percent');
                const resOk = res > 10 || (res === 0 && !s.get('L:EMB120_HYD_RES_SIM', 'bool'));
                const mainPump = (nh(s, i) >= 50 || s.get(`PROP RPM:${i}`, 'rpm') > 650) && resOk && !failing(s, 'HYD_PUMP', i) && !is$1(s, `L:EMB120_FIRE_HANDLE_${i}`); // the handle shuts the fluid off ahead of the engine pump
                const hSw = sw(s, `HYD${i}`);
                const prev = this.hydPsi[j] || (mainPump ? 3000 : 0);
                if (hSw === 2 && busOk && resOk)
                    this.hydLatch[j] = true;
                else if (hSw === 1 && busOk && resOk) {
                    if (prev < 1500)
                        this.hydLatch[j] = true;
                    else if (prev >= 2800)
                        this.hydLatch[j] = false;
                }
                else
                    this.hydLatch[j] = false;
                const elecDemand = this.hydLatch[j];
                const target = mainPump ? 3000 : elecDemand ? 2850 : 0;
                const stepPsi = dt > 0 ? prev + (target - prev) * (1 - Math.exp(-dt / (target > prev ? 0.6 : 1.5))) : target;
                this.hydPsi[j] = target > 0 && stepPsi > target - 20 ? target : stepPsi;
                // MAIN PUMP LOW PRESS: on below 1,500 psi, off above 1,950; it stays with the electric pump alone. Fluid: FLUID OVERHEAT at 120 C, off at 110; its temperature is [EST]
                const main = mainPump ? this.hydPsi[j] : 0;
                if (main < 1500)
                    this.pumpLow[j] = true;
                else if (main > 1950)
                    this.pumpLow[j] = false;
                s.setL(`EMB120_HYD${i}_MPL`, this.pumpLow[j] ? 1 : 0);
                const hot = oatRaw + (mainPump ? 40 : 0) + (elecDemand ? 25 : 0) + ((mainPump || elecDemand) && res > 0 && res < 18.6 ? 70 : 0);
                this.hydT[j] = Number.isNaN(this.hydT[j]) ? hot : this.hydT[j] + (hot - this.hydT[j]) * (1 - Math.exp(-dt / 400));
                if (this.hydT[j] > 120)
                    this.hydHot[j] = true;
                else if (this.hydT[j] < 110)
                    this.hydHot[j] = false;
                s.setL(`EMB120_HYD${i}_HOT`, this.hydHot[j] ? 1 : 0);
                s.setL(i === 1 ? 'EMB120_HYD_GRN_ELEC' : 'EMB120_HYD_BLU_ELEC', elecDemand ? 1 : 0);
                s.setL(i === 1 ? 'EMB120_HYD_GRN_MAIN' : 'EMB120_HYD_BLU_MAIN', mainPump ? 1 : 0);
            });
            s.setL('EMB120_HYD_GRN_PSI', Math.round(this.hydPsi[0]));
            s.setL('EMB120_HYD_BLU_PSI', Math.round(this.hydPsi[1]));
            s.setL('EMB120_HYD_READY', 1);
            // accumulator of the emergency / parking brake: the blue system charges it through a check valve, so it keeps its pressure without the system; each time the handle is
            // pulled takes a tenth of a full charge, 9 applications down to the LOW PRESS light. Found charged at the start of a flight [EST]
            if (Number.isNaN(this.brkAcc))
                this.brkAcc = 3000;
            const parked = is$1(s, 'BRAKE PARKING POSITION');
            if (parked && !this.brkWas)
                this.brkAcc = Math.max(0, this.brkAcc - 165);
            this.brkWas = parked;
            if (this.hydPsi[1] > this.brkAcc)
                this.brkAcc += (this.hydPsi[1] - this.brkAcc) * (1 - Math.exp(-dt / 4));
            s.setL('EMB120_BRK_ACC_PSI', Math.round(this.brkAcc));
            s.setL('EMB120_PARK_BRK_PSI', parked ? Math.round(Math.min(1300, this.brkAcc)) : 0);
            // either engine or the APU keeps both reservoirs at 30 psi, light below 12 psi; the slow leak is [EST]
            const airGoal = bleedOk(s, 1) || bleedOk(s, 2) ? 30 : 0;
            if (Number.isNaN(this.resAir))
                this.resAir = airGoal;
            this.resAir += (airGoal - this.resAir) * (1 - Math.exp(-dt / (airGoal ? 5 : 1800)));
            s.setL('EMB120_HYD_RES_PSI', Math.round(this.resAir * 10) / 10);
            // Pacote 6 \u2014 Fuel manifold pressure: 14 psi motive jet pump when NH >= 50 % & fuel available; 18 psi electric boost pump
            const totalW = s.get('FUEL TOTAL QUANTITY WEIGHT', 'pounds');
            ENG.forEach((i) => {
                const tankGal = Math.max(s.get(i === 1 ? 'FUEL LEFT QUANTITY' : 'FUEL RIGHT QUANTITY', 'gallons'), s.get(`FUELSYSTEM TANK QUANTITY:${i}`, 'gallons'));
                const starved = s.get('L:EMB120_FUEL_STARVED', 'bool') > 0 || (totalW > 0 && tankGal <= 3);
                const elecOn = PUMP_LIST.some(([id, e]) => e === i && sw(s, id) === 2) || (sw(s, 'XFEED') > 0 && PUMP_LIST.some(([id]) => sw(s, id) === 2));
                const motiveOn = nh(s, i) >= 50 && sw(s, 'XFEED') === 0;
                const psi = starved || is$1(s, `L:EMB120_FIRE_HANDLE_${i}`) ? 0 : elecOn ? 18 : motiveOn ? 14 : 0;
                s.setL(`EMB120_FUEL_PSI_${i}`, psi);
            });
            s.setL('EMB120_FUEL_READY', 1);
            // Pacotes 8, 9, 10, 11, 12, 13 \u2014 Pressurization, Boots, Fire/Smoke, Panel Light, Rudder/Pusher, AP disconnect
            for (const i of ENG)
                if (is$1(s, `L:EMB120_PACK_FAIL_${i}`) && sw(s, `PACK${i}`) === 0)
                    s.setL(`EMB120_PACK_FAIL_${i}`, 0); // 218 C shut the pack; only its selector at OFF resets it
            const packsRunning = ENG.some((i) => packOn(s, i));
            // PRESS SYS at MAN: the DN / UP knob moves the cabin, here through the altitude the sim's controller aims at
            const man = sw(s, 'PRSYS') === 1 ? sw(s, 'PRMAN') : 0;
            if (man && now - this.manAt > 500) {
                this.manAt = now;
                s.key(man > 0 ? 'PRESSURIZATION_PRESSURE_ALT_INC' : 'PRESSURIZATION_PRESSURE_ALT_DEC');
            }
            const pressAlt = s.get('PRESSURE ALTITUDE', 'feet'), simCab = s.get('PRESSURIZATION CABIN ALTITUDE', 'feet');
            // Pre-pressurization: power levers up for takeoff, the cabin goes down at 450 fpm, to 300 ft below the field at most; 15 s after rotation it climbs again, at 650 fpm. The sim's
            // controller knows none of it: the gauges show the difference.
            const ground = is$1(s, 'SIM ON GROUND');
            if (ground)
                this.airSince = 0;
            else if (!this.airSince)
                this.airSince = this.last ? now : now - 15000;
            const to = packsRunning && sw(s, 'PRSYS') === 0 && (ground ? ENG.some((i) => s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') > 62) : now - this.airSince < 15000 && this.pre > 0);
            const pre0 = this.pre;
            this.pre = to ? Math.min(300, this.pre + (ground || this.pre < 300 ? 7.5 : 0) * dt) : Math.max(0, this.pre - (650 / 60) * dt);
            s.setL('EMB120_CAB_PRE', Math.round(this.pre));
            s.setL('EMB120_CAB_PRE_RATE', dt > 0 ? Math.round(((pre0 - this.pre) / dt) * 60) : 0);
            const cur = Number.isNaN(this.cabAlt) ? simCab : this.cabAlt, climbs = sw(s, 'PRSYS') > 0 ? 0 : failing(s, 'CABIN_ALT') ? 3000 : failing(s, 'AUTO_PRESS') ? 800 : 0; // the automatic control lets the cabin climb, the manual one holds it
            if (failing(s, 'DEPRESS')) {
                this.cabAlt = cur + (pressAlt - cur) * (1 - Math.exp(-dt / 15));
                this.cabOff = true;
            }
            else if (climbs) {
                this.cabAlt = Math.max(cur, Math.min(pressAlt, cur + (climbs / 60) * dt));
                this.cabOff = true;
            }
            else if (packsRunning) {
                const goal = simCab - this.pre, d = goal - cur;
                if (Math.abs(d) <= 30 * dt)
                    this.cabOff = false;
                this.cabAlt = this.cabOff ? cur + Math.sign(d) * 30 * dt : goal; // back to the sim's cabin at 1,800 fpm
            }
            else {
                this.cabAlt = cur + (pressAlt - cur) * (1 - Math.exp(-dt / 12));
            }
            s.setL('EMB120_CAB_ALT', Math.round(this.cabAlt));
            s.setL('EMB120_PACKS_AIR_OK', packsRunning ? 1 : 0);
            // De-ice boot timer cycle (60 s cycle HEAVY / 180 s LIGHT; 4 steps of 6 s, then flat until the next cycle)
            if (sw(s, 'LETMR') !== 1 && boots(s)) {
                const period = sw(s, 'LEHVY') > 0 ? 60 : 180;
                this.bootTimer = (this.bootTimer + dt) % period;
            }
            else {
                this.bootTimer = 0;
            }
            s.setL('EMB120_BOOT_STAGE', this.bootStage());
            this.icing(s, now);
            this.propIce(s, dt);
            this.calls(s, now);
            ENG.forEach((i) => s.setL(`EMB120_WIPER_SPEED_${i}`, sw(s, `WIP${i}`)));
            // Smoke / Fire test & APU extinguisher
            s.setL('EMB120_FIRE_TEST', sw(s, 'SMKDET') === 5 || pressed(s, 'FIRETEST', 2.5) ? 1 : 0); // TEST button in the middle of the glareshield
            if (is$1(s, 'L:EMB120_SW_FIRETEST_DN') && since(s, 'FIRETEST') > 10 && is$1(s, 'APU SWITCH'))
                s.key('APU_OFF_SWITCH'); // held for more than 10 s it shuts the APU down
            s.setL('EMB120_BAGG_TEST', held(s, 'BAGTEST', 2.5) && !cb(s, 'D5') ? 1 : 0);
            const computer$1 = !cb(s, 'D27+D28') && ENG.some((i) => stallSys(s, i)), shaker = computer$1 && !cb(s, 'D29+D30');
            const stall = this.stallTest(s);
            s.setL('EMB120_STALL_TEST', stall);
            for (const i of ENG)
                s.setL(`EMB120_STALL_LT_${i}`, (stall && since(s, `STLT${i}`) < 7.5) || !stallSys(s, i) || cb(s, 'D27+D28') ? 1 : 0); // the TEST buttons are the lights of the systems: they go out when the test ends well; lit with the switch at OFF [EST]
            s.setL('EMB120_SND_SHAKER', shaker && (stall === 2 || is$1(s, 'STALL WARNING')) ? 1 : 0);
            if (cb(s, 'C14') && is$1(s, 'APU SWITCH'))
                s.key('APU_OFF_SWITCH'); // the control unit shuts the APU down without power
            if (sw(s, 'APUSOV') === 2 && !cb(s, 'C11') && is$1(s, 'APU ON FIRE DETECTED'))
                s.setL('EMB120_APU_EXTG', 1);
            if (is$1(s, 'APU ON FIRE DETECTED') && is$1(s, 'SIM ON GROUND') && is$1(s, 'APU SWITCH'))
                s.key('APU_OFF_SWITCH'); // automatic shutdown, on the ground only
            if (apuOn(s))
                this.apuPanel = now + 20000; // master OFF: the two CLOSED lights stay 20 s, then the panel is dark
            s.setL('EMB120_APU_PNL', now < this.apuPanel ? 1 : 0);
            this.apu(s, now);
            this.ahrsAlign(s, now);
            this.flapOverride(s, dt);
            this.oxygen(s, now);
            this.emergencyLights(s, dt);
            this.elt(s, dt);
            // Tandem rudder Green disconnect > 120 KIAS & Stall stick pusher (< 153 KIAS, inhibited > 173 KIAS, releases < 0.5 G)
            this.autofeather(s, now);
            this.propellers(s, now, dt);
            this.eecs(s, now, dt);
            this.overspeed(s, now);
            s.setL('EMB120_SND_VMO', is$1(s, 'OVERSPEED WARNING') || (!is$1(s, 'SIM ON GROUND') && ias(s) > vmoAt(s) + 2) ? 1 : 0);
            s.setL('EMB120_RUD_GRN_DIS', ias(s) > 120 ? 1 : 0);
            const spd = ias(s), gLoad = s.get('G FORCE', 'Gforce') || 1;
            const pusher = !is$1(s, 'SIM ON GROUND') && spd < 153 && is$1(s, 'STALL WARNING') && gLoad >= 0.5 && ENG.every((i) => stallSys(s, i)) && !cb(s, 'D27+D28', 'D31+D32'); // both computers must agree to push [EST]
            s.setL('EMB120_STALL_PUSHER', pusher || stall === 4 ? 1 : 0);
            // Autopilot: drops by itself past 45 deg of bank or 30 of pitch, with the stick shaker or without attitude; DIS flashes for 7 s
            const apOn = is$1(s, 'AUTOPILOT MASTER');
            const upset = Math.abs(s.get('PLANE BANK DEGREES', 'degrees')) > 45 || Math.abs(s.get('PLANE PITCH DEGREES', 'degrees')) > 30 || is$1(s, 'STALL WARNING') || !ENG.every((i) => ahrsOk(s, i)) || !fgcOk(s, computer(s)); // the last two: either AHRS, or the computer in use without power
            if (apOn && upset && now > this.apOffSent) {
                s.key('AUTOPILOT_OFF');
                this.apOffSent = now + 2000;
                this.apFailUntil = now + 7000;
            }
            if (is$1(s, 'AUTOPILOT YAW DAMPER') && now > this.ydOffSent && !ENG.every((i) => ahrsOk(s, i))) {
                s.key('YAW_DAMPER_OFF');
                this.ydOffSent = now + 2000;
            } // a lost AHRS lets the yaw damper go too
            s.setL('EMB120_AP_FAIL', now < this.apFailUntil ? 1 : 0);
            this.af.step(s, now, is$1(s, 'SIM ON GROUND'));
            this.cat2.step(s, now);
            radarStep(s);
            if (this.apPrev && !apOn && !this.af.syncing)
                this.apDiscUntil = now + 7000;
            this.apPrev = apOn;
            s.setL('EMB120_AP_DISC_ALERT', (!apOn && now < this.apDiscUntil) || this.af.syncing ? 1 : 0); // DIS also shows while SYNC is pressed
            const ydOn = is$1(s, 'AUTOPILOT YAW DAMPER');
            if (this.ydPrev && !ydOn)
                this.ydDiscUntil = now + 7000;
            this.ydPrev = ydOn;
            s.setL('EMB120_YD_DISC_ALERT', !ydOn && now < this.ydDiscUntil ? 1 : 0);
            if (now < this.from) {
                this.last = now;
                return;
            } // the variables just set take a moment to read back; after that every link is sent once
            this.supplies(s, now);
            this.tot.step(s);
            this.ignition(s, now);
            this.steering(s, now);
            this.rudderTrim(s, now);
            LINKS.forEach((k, n) => {
                const q = this.st[n], want = k.want(s), cur = is$1(s, k.get);
                if (want !== q.want && (q.want === null || now > q.hold || !k.back)) {
                    if (cur !== want)
                        s.key(...k.toggle);
                    q.hold = now + 1500;
                    q.want = want;
                }
                else if (cur !== q.cur && cur !== want && now > q.hold && k.back) {
                    k.back(s, cur);
                    q.want = cur;
                    q.hold = now + 1500;
                }
                q.cur = cur;
            });
            // Supply ducts: in MAN the knob moves the mixing valve itself, and full hot leads to DUCT OVERHEAT at 118 C; the limiter then shuts the hot air until 107 C. Duct temperatures and times [EST]
            // CAB AT hands the cabin to the attendant's selector, which is not modelled: AUTO with the knob in the middle [EST]
            const knob = (i) => (i === 2 && sw(s, 'TMODE2') === 0 ? 50 : sw(s, `TEMP${i}`)), manual = (i) => sw(s, `TMODE${i}`) === i - 1;
            ENG.forEach((i, j) => {
                const on = packOn(s, i), goal = !on || this.ductHot[j] ? 30 : manual(i) ? 5 + knob(i) * 1.3 : 15 + knob(i) * 0.6;
                this.duct[j] += (goal - this.duct[j]) * (1 - Math.exp(-dt / 40));
                if (this.duct[j] > 118)
                    this.ductHot[j] = true;
                else if (this.duct[j] < 107)
                    this.ductHot[j] = false;
                s.setL(`EMB120_DUCT_HOT_${i}`, this.ductHot[j] ? 1 : 0);
            });
            // cockpit and cabin temperature: 15.5 to 32.2 C on the knobs with air to the packs, otherwise slowly to the outside air [EST]
            this.last = now;
            ENG.forEach((i, j) => { const airOk = packOn(s, i), goal = airOk ? 15.5 + knob(i) * 0.167 : oat; this.temp[j] = Number.isNaN(this.temp[j]) ? goal : this.temp[j] + (goal - this.temp[j]) * (1 - Math.exp(-dt / (airOk ? 90 : 900))); });
        }
        /** Each AHRS takes 70 s to align on the ground, 18 s in the air, from the moment it gets power. L:EMB120_AHRSn_ALIGN = share still to go, 1 to 0. */
        ahrsAlign(s, now) {
            this.ahrs.forEach((q, k) => {
                const out = k ? cb(s, 'G20', 'G21') : cb(s, 'G18', 'G19'), on = !busDead(s, 13 + k) && !out, time = is$1(s, 'SIM ON GROUND') ? 70000 : 18000;
                // Only power that was seen to be off counts: a menu of the sim stops this script for as long as it is open, and that is no power cut.
                if (!on && !q.off)
                    q.off = now;
                if (on && (!q.seen || (q.off && now - q.off > 2000)))
                    q.until = q.until < 0 && ENG.some((i) => is$1(s, `GENERAL ENG COMBUSTION:${i}`)) ? now : now + time; // a flight that starts with the engines running has it aligned
                if (on) {
                    q.seen = now;
                    q.off = 0;
                }
                s.setL(`EMB120_AHRS${k + 1}_ALIGN`, on ? Math.max(0, Math.min(1, (q.until - now) / time)) : out ? 1 : 0);
            });
        }
        /** Boots inflated now: 1 outboard wings, 2 middle wings, 3 inboard wings and stabilizers, 4 outboard stabilizers and fin, 0 none. */
        bootStage() { return this.bootTimer > 0 && this.bootTimer < 24 ? Math.floor(this.bootTimer / 6) + 1 : 0; }
        /** Cockpit, cabin; degrees Celsius. */
        temps() { return this.temp.map((t) => (Number.isNaN(t) ? 22 : t)); }
        /** Main NiCd battery temperature, degrees Celsius [EST]. */
        battTemp() { return Number.isNaN(this.bTemp) ? 24 : this.bTemp + this.batTest; }
    }
    /** Voltammeters, as chosen on the knob between them: GEN 1 | GEN 2, AUX GEN | BATTERY, CENTRAL BUS | APU GEN. [volts, amps] */
    function meters(s) {
        const genM = (i) => [s.get(`ELECTRICAL GENALT BUS VOLTAGE:${i}`, 'volts'), s.get(`ELECTRICAL GENALT BUS AMPS:${i}`, 'amperes')];
        const auxOn = auxGen(s, 1) || auxGen(s, 2), auxAmps = (auxGen(s, 1) ? 45 : 0) + (auxGen(s, 2) ? 45 : 0);
        const cBusV = Math.max(s.get('ELECTRICAL MAIN BUS VOLTAGE:1', 'volts'), s.get('L:EMB120_ELEC_V_1', 'volts'));
        const ind = (m) => m.map((q, i) => (cb(s, `G${3 + i}`) ? [0, 0] : q));
        switch (sw(s, 'VSEL')) {
            case 1: return ind([auxOn ? [28.5, auxAmps] : [0, 0], [s.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts') || (is$1(s, 'ELECTRICAL MASTER BATTERY:1') ? 24.2 : 0), Math.abs(s.get('ELECTRICAL BATTERY LOAD:1', 'amperes'))]]); // auxiliary generators: prop gearbox 150 A [EST]
            case 2: return ind([[cBusV, s.get('ELECTRICAL TOTAL LOAD AMPS', 'amperes')], genM(3)]);
            default: return ind([genM(1), genM(2)]);
        }
    }
    /** The auxiliary generators turn with the propeller gearbox; on line from about 70 % Np (910 rpm). */
    const auxGen = (s, i) => sw(s, `AUXG${i}`) > 0 && s.get(`L:EMB120_AUXG${i}_TRIP`, 'bool') <= 0 && s.get(`PROP RPM:${i}`, 'rpm') > 910;
    const R = '#ff4a34', Y = '#ffb63c', G$1 = '#63e07a', W$1 = '#f2f1e6';
    /** Starter-generator fit to take its bus: on speed (start cycle ends at 50 % NH) and not cranking. The sim calls it active even with the engine stopped. */
    const genReady = (s, i) => nh(s, i) >= 50 && !is$1(s, `GENERAL ENG STARTER ACTIVE:${i}`) && !cb(s, `G${4 + i}`);
    const gen = (s, i) => genReady(s, i) && is$1(s, `GENERAL ENG GENERATOR ACTIVE:${i}`) && s.get(`L:EMB120_GEN${i}_TRIP`, 'bool') <= 0;
    /** The solver decides whether a bus is alive (in emergency mode the sim still has the battery on the Central bus), the sim gives its volts. */
    const busV = (s, idx) => { const v = s.get(`ELECTRICAL MAIN BUS VOLTAGE:${idx}`, 'volts'), w = s.get(`L:EMB120_ELEC_V_${idx}`, 'volts'); return w <= 0 && is$1(s, 'L:EMB120_ELEC_READY') ? 0 : v > 0.5 ? v : w; };
    const busDead = (s, idx) => busV(s, idx) <= 18;
    const apuOn = (s) => s.get('L:EMB120_APU_MASTER', 'number') > 0, apuRpm = (s) => s.get('APU PCT RPM', 'percent'), apuGen = (s) => is$1(s, 'APU GENERATOR SWITCH:1') && apuRpm(s) > 95 && !cb(s, 'C15');
    const pump = (id, i) => ['ON', W$1, (s) => fuelAuto(s, id, i)];
    const off = (id, t = 'INOP') => [t, Y, (s) => !sw(s, id)];
    const hydSidePsi = (s, i) => {
        if (s.get('L:EMB120_HYD_READY', 'bool') > 0)
            return s.get(i === 1 ? 'L:EMB120_HYD_GRN_PSI' : 'L:EMB120_HYD_BLU_PSI', 'number');
        return s.get(`HYDRAULIC PRESSURE:${i}`, 'psi');
    };
    /** Pressure in a brake line: the outboard pair of wheels is on the green system, the inboard pair on the blue; the valve gives up to 1,200 psi, in proportion to the pedal. */
    const linePsi = (s, side, pair) => Math.min(hydSidePsi(s, pair === 'O' ? 1 : 2), 1200 * Math.min(1, Math.max(0, s.get(`BRAKE ${side} POSITION`, 'percent') / 100)));
    /** BRAKES TEST: the light tells that its line has 300 psi, only while the button is pressed. The mouse has one hand, so a short click keeps a button in for 10 s: time for the other one and the pedals. */
    const brk = (s, side, pair) => pressed(s, `BRKT_${pair}`, 10) && linePsi(s, side, pair) >= 300;
    /** Anti-skid of a pair of wheels: its switch, its breaker and its bus (OUTBD on DC bus 1, INBD on DC bus 2). */
    const antiskid = (s, pair) => sw(s, `ASK_${pair}`) > 0 && !busDead(s, pair === 'O' ? 2 : 3);
    const hyd = (i) => ({
        LP: ['LOW|PRESS', Y, (s) => is$1(s, 'L:EMB120_HYD_READY') && s.get('L:EMB120_HYD_RES_PSI', 'number') < 12], // reservoir air, not the system
        LL: ['LOW|LEVEL', Y, (s) => s.get(`HYDRAULIC RESERVOIR PERCENT:${i}`, 'percent') < 18.6], // 0.8 of 4.3 litres
        OH: ['FLUID|OVHT', Y, (s) => is$1(s, `L:EMB120_HYD${i}_OVHT`) || is$1(s, `L:EMB120_HYD${i}_HOT`)],
        FL: ['FILTER', Y, (s) => s.get(`L:EMB120_HYD${i}_FILT`, 'bool') > 0],
        MP: ['MAIN PUMP|LOW PRESS', Y, (s) => (is$1(s, 'L:EMB120_HYD_READY') ? is$1(s, `L:EMB120_HYD${i}_MPL`) : nh(s, i) < 50)],
        EP: ['ELEC|PUMP', W$1, (s) => hydAuto(s, i)],
    });
    /** INOP: switch OFF, or that system without pressure below 120 KIAS; above it only when both are lost. */
    const rudInop = (s, i) => {
        const low = (k) => hydSidePsi(s, k) < 1500;
        return !sw(s, `RUD${i}`) || is$1(s, `L:EMB120_RUD${i}_INOP`) || (ias(s) < 120 ? low(i) : low(1) && low(2));
    };
    /** BIT button of the flap computer, lever at 0: 1 = testing (3 s), 2 = END OF BIT: all bars lit, until RST or the lever moves. CONTROL FAULT, FLAP and ADVANCED S.W.S. are on all along. */
    const flapBit = (s) => (s.get('FLAPS HANDLE INDEX', 'number') > 0 ? 0 : held(s, 'FLPBIT', 3) ? 1 : s.get('L:EMB120_SW_FLPBIT_T', 'number') > 0 ? 2 : 0);
    /** The boots need 80 % NH to fill; the amber lights mean a boot that did not fill and never follow the cycle. */
    const boots = (s) => ENG.some((i) => nh(s, i) >= 80);
    /** MONITOR test, 7 s: INOP alone for 2 s, every light of the deicing panel for 2 s, then all dark until it ends. */
    const monLit = (s) => held(s, 'MON', 4) && !held(s, 'MON', 2);
    const mon = (r) => [r[0], r[1], (s) => { var _a; return (held(s, 'MON', 7) ? monLit(s) : !!((_a = r[2]) === null || _a === void 0 ? void 0 : _a.call(r, s))); }];
    const boot = (t) => [t, Y, (s) => sw(s, 'LETMR') !== 1 && (!boots(s) || (t.endsWith('WING|OUTBD') && failing(s, 'BOOTS', t[0] === 'L' ? 1 : 2)))];
    /** Bleed air at pack i: its engine, or the other engine or the APU through the crossbleed valve. */
    const bleedOk = (s, i) => {
        const eng = (k) => engBleed(s, k) && is$1(s, `GENERAL ENG COMBUSTION:${k}`), apu = apuBleed(s);
        return eng(i) || (i === 1 && apu) || (sw(s, 'XBLD') > 0 && (eng(3 - i) || apu));
    };
    /** Pack i runs: knob out of OFF, no failure, bleed air, and RAM AIR INLET shut (it must be, to operate the packs). */
    const packOn = (s, i) => sw(s, `PACK${i}`) > 0 && !is$1(s, `L:EMB120_PACK_FAIL_${i}`) && bleedOk(s, i) && sw(s, 'RAM') === 0;
    const air = (i) => ({
        DOH: ['DUCT|OVHT', Y, (s) => s.get(`L:EMB120_DUCT_OVHT_${i}`, 'bool') > 0 || is$1(s, `L:EMB120_DUCT_HOT_${i}`)],
        PACK: ['PACK|FAIL', Y, (s) => (sw(s, `PACK${i}`) > 0 && !bleedOk(s, i)) || s.get(`L:EMB120_PACK_FAIL_${i}`, 'bool') > 0],
        BOH: ['BLEED|OVHT', Y, (s) => s.get(`L:EMB120_BLEED_OVHT_${i}`, 'bool') > 0],
        DLK: ['DUCT|LEAK', R, (s) => s.get(`L:EMB120_DUCT_LEAK_${i}`, 'bool') > 0],
        BCL: ['BLEED|CLOSED', W$1, (s) => !engBleed(s, i)],
    });
    const tag = (o, f) => { const q = {}; for (const k in o)
        q[f(k)] = o[k]; return q; };
    const TABLE = Object.assign(Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({ INV1: ['INOP', Y, (s) => !sw(s, 'INV1') || busDead(s, 3)], INV2: ['INOP', Y, (s) => !sw(s, 'INV2') || busDead(s, 6)], ESS115: ['115 VAC|BUS OFF', Y, (s) => busDead(s, 10)], ESS26: ['26 VAC|BUS OFF', Y, (s) => busDead(s, 10)], EMG115: ['115 VAC|BUS OFF', Y, (s) => busDead(s, 11)], EMG26: ['26 VAC|BUS OFF', Y, (s) => busDead(s, 11)], AUXG1: ['AUX GEN|OFF BUS', Y, (s) => !auxGen(s, 1)], AUXG2: ['AUX GEN|OFF BUS', Y, (s) => !auxGen(s, 2)], EMBUS: ['EMERG|BUS OFF', Y, (s) => busDead(s, 6) || busDead(s, 7)], XFER: ['TRANSFER|FAIL', Y, (s) => s.get('L:EMB120_ELEC_XFER_FAIL', 'bool') > 0], CBUS: ['CENTRAL|BUS OFF', Y, (s) => busDead(s, 1)], BATT: ['BATT|OFF BUS', Y, (s) => !is$1(s, 'ELECTRICAL MASTER BATTERY:1') || is$1(s, 'L:EMB120_ELEC_EMERG')], BUS1: ['BUS 1|OFF', Y, (s) => busDead(s, 2)], BUS2: ['BUS 2|OFF', Y, (s) => busDead(s, 3)], GEN1: ['GEN 1|OFF BUS', Y, (s) => !gen(s, 1)], GEN2: ['GEN 2|OFF BUS', Y, (s) => !gen(s, 2)], DR_ACT: ['FWD|ACTUATOR', R, (s) => s.get('INTERACTIVE POINT OPEN:0', 'percent') > 2 && hydSidePsi(s, 1) < 1000], DR_FWD: ['FWD|DOOR', R, (s) => s.get('INTERACTIVE POINT OPEN:0', 'percent') > 2], DR_CRG: ['CARGO|DOOR', R, (s) => s.get('INTERACTIVE POINT OPEN:1', 'percent') > 2], DR_SVC: ['SERVICE', R, (s) => is$1(s, 'L:EMB120_FUEL_HATCH') || is$1(s, 'L:EMB120_ADAPTER_HATCH')], APU_START: ['START|CONTACTOR', W$1, (s) => (is$1(s, 'APU SWITCH') && apuRpm(s) < 50) || failing(s, 'APU_START')], APU_OIL: ['LOW|PRESS', Y, (s) => (apuOn(s) && apuRpm(s) < 50) || s.get('L:EMB120_APU_OIL_FAIL', 'bool') > 0], APU_FUEL: ['LOW|PRESS', Y, (s) => (apuOn(s) && (sw(s, 'APUSOV') > 0 || (s.get('L:EMB120_FUEL_READY', 'bool') > 0 && fuelLinePsi(s, 2) < 9))) || s.get('L:EMB120_APU_FUEL_FAIL', 'bool') > 0], APU_FSOV: ['CLOSED', W$1, (s) => is$1(s, 'L:EMB120_APU_PNL') && (!apuOn(s) || sw(s, 'APUSOV') > 0) || is$1(s, 'L:EMB120_FIRE_TEST')], APU_GEN: ['GEN|OFF BUS', Y, (s) => apuOn(s) && !apuGen(s)], APU_BLD: ['CLOSED', W$1, (s) => is$1(s, 'L:EMB120_APU_PNL') && (!apuOn(s) || !apuBleed(s))], APU_DUCT: ['DUCT|LEAK', R, (s) => s.get('L:EMB120_APU_DUCT_LEAK', 'bool') > 0], APU_FIRE: ['FIRE', R, (s) => (is$1(s, 'APU ON FIRE DETECTED') && !is$1(s, 'L:EMB120_APU_EXTG')) || is$1(s, 'L:EMB120_FIRE_TEST')], APU_DET: ['INOP', Y, (s) => s.get('L:EMB120_APU_DET_FAIL', 'bool') > 0 || is$1(s, 'L:EMB120_FIRE_TEST')], APU_BTL: ['INOP', Y, (s) => sw(s, 'APUSOV') === 2 || is$1(s, 'L:EMB120_FIRE_TEST')], APU_ABLE: ['ABLE', G$1, (s) => (apuOn(s) && apuRpm(s) > 95 && !is$1(s, 'APU ON FIRE DETECTED')) || is$1(s, 'L:EMB120_FIRE_TEST')], FILT1: ['FILTER', Y, (s) => s.get('L:EMB120_FUEL_FILT_1', 'bool') > 0], FILT2: ['FILTER', Y, (s) => s.get('L:EMB120_FUEL_FILT_2', 'bool') > 0], FTMP1: ['LOW|TEMP', Y, (s) => s.get('AMBIENT TEMPERATURE', 'celsius') < -35 && nh(s, 1) < 50 || failing(s, 'FUEL_COLD', 1)], FTMP2: ['LOW|TEMP', Y, (s) => s.get('AMBIENT TEMPERATURE', 'celsius') < -35 && nh(s, 2) < 50 || failing(s, 'FUEL_COLD', 2)], FPRS1: ['LOW|PRESS', Y, (s) => fuelLinePsi(s, 1) < 9 && !PUMPS[0].some((p) => fuelAuto(s, p, 1))], FPRS2: ['LOW|PRESS', Y, (s) => fuelLinePsi(s, 2) < 9 && !PUMPS[1].some((p) => fuelAuto(s, p, 2))], XFEED: ['CROSSFEED|OPEN', W$1, (s) => sw(s, 'XFEED') > 0], PMP_LF: pump('PMP_LF', 1), PMP_LR: pump('PMP_LR', 1), PMP_RR: pump('PMP_RR', 2), PMP_RF: pump('PMP_RF', 2), AFTHR: ['ARMED', G$1, (s) => is$1(s, 'L:EMB120_AFTHR_ARMED')], EEC1: ['MANUAL', W$1, (s) => !sw(s, 'EEC1') || is$1(s, 'L:EMB120_EEC_FAULT_1') || is$1(s, 'L:EMB120_EEC_OFF_1')], EEC2: ['MANUAL', W$1, (s) => !sw(s, 'EEC2') || is$1(s, 'L:EMB120_EEC_FAULT_2') || is$1(s, 'L:EMB120_EEC_OFF_2')], IGN1: ['IGNITION', W$1, (s) => ign(s, 1)], IGN2: ['IGNITION', W$1, (s) => ign(s, 2)], RUD_G: ['INOP', Y, (s) => rudInop(s, 1)], RUD_B: ['INOP', Y, (s) => rudInop(s, 2)], RUD_OB: ['OVERBOOST', Y, (s) => s.get('L:EMB120_RUD_OVB', 'bool') > 0], FLP_ASY: ['ASYMMETRY', Y, (s) => Math.abs(s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') - s.get('TRAILING EDGE FLAPS RIGHT ANGLE', 'degrees')) > 7], FLP_CTL: ['CONTROL|FAULT', Y, (s) => s.get('L:EMB120_FLP_CTL_FAULT', 'bool') > 0 || s.get('L:EMB120_FLP_OVR_ON', 'bool') > 0 || flapBit(s) > 0], FLP_DIS: ['DISAGREE-|MENT', Y, (s) => s.get('L:EMB120_FLP_DISAGREE', 'bool') > 0], BRK_LO: ['OUTBOARD', G$1, (s) => brk(s, 'LEFT', 'O')], BRK_LI: ['INBOARD', G$1, (s) => brk(s, 'LEFT', 'I')], BRK_RI: ['INBOARD', G$1, (s) => brk(s, 'RIGHT', 'I')], BRK_RO: ['OUTBOARD', G$1, (s) => brk(s, 'RIGHT', 'O')], PARK_LP: ['LOW|PRESS', Y, (s) => is$1(s, 'L:EMB120_HYD_READY') && s.get('L:EMB120_BRK_ACC_PSI', 'number') < 1500], ASK_O: ['INOP', Y, (s) => !antiskid(s, 'O') && gearLever(s)], ASK_I: ['INOP', Y, (s) => !antiskid(s, 'I') && gearLever(s)], ICE_INOP: ['INOP', Y, (s) => held(s, 'ICETEST', 3) || is$1(s, 'L:EMB120_ICE_DET_FAIL')] }, tag(hyd(1), (k) => `HY1_${k}`)), tag(hyd(2), (k) => `HY2_${k}`)), { LE0: boot('L STAB|OUTBD'), LE1: boot('L STAB|INBD'), LE2: boot('R STAB|INBD'), LE3: boot('R STAB|OUTBD'), LE4: ['NORMAL', G$1, (s) => (sw(s, 'LETMR') !== 1 && boots(s))], LE5: boot('VERTICAL|FIN'), LE6: boot('L WING|OUTBD'), LE7: boot('L WING|MIDDLE'), LE8: boot('L WING|INBD'), LE9: boot('R WING|INBD'), LE10: boot('R WING|MIDDLE'), LE11: boot('R WING|OUTBD'), PRP_L: ['LEFT|INOP', Y, (s) => is$1(s, 'L:EMB120_PROP1_DEICE_FAIL') || is$1(s, 'L:EMB120_PROP_ICE_OIL_1')], PRP_R: ['RIGHT|INOP', Y, (s) => is$1(s, 'L:EMB120_PROP2_DEICE_FAIL') || is$1(s, 'L:EMB120_PROP_ICE_OIL_2')], PRP_N: ['NORMAL', G$1, (s) => (sw(s, 'PRTMR') !== 1 && ENG.some((i) => is$1(s, `GENERAL ENG COMBUSTION:${i}`)))], INL_N1: ['NORMAL', G$1, (s) => (sw(s, 'INL1') > 0 && nh(s, 1) >= 80)], INL_N2: ['NORMAL', G$1, (s) => (sw(s, 'INL2') > 0 && nh(s, 2) >= 80)], INL_F1: ['INOP', Y, (s) => (sw(s, 'INL1') > 0 && nh(s, 1) < 80 && is$1(s, 'GENERAL ENG COMBUSTION:1')) || failing(s, 'INLET', 1)], INL_F2: ['INOP', Y, (s) => (sw(s, 'INL2') > 0 && nh(s, 2) < 80 && is$1(s, 'GENERAL ENG COMBUSTION:2')) || failing(s, 'INLET', 2)], MON: ['INOP', Y, (s) => held(s, 'MON', 4) || (!held(s, 'MON', 7) && failing(s, 'MONITOR'))], TAT: off('TAT'), PIT1: off('PIT1'), PIT2: off('PIT2'), PITX: off('PITX'), SLIP: off('SLIP'), AOA1: off('AOA1'), AOA2: off('AOA2'), WS_ON1: ['ON', G$1, (s) => sw(s, 'WSH1') > 0], WS_ON2: ['ON', G$1, (s) => sw(s, 'WSH2') > 0], WS_F1: ['INOP', Y, (s) => held(s, 'WSTL', 3) || s.get('L:EMB120_WSH_FAIL_1', 'bool') > 0], WS_F2: ['INOP', Y, (s) => held(s, 'WSTR', 3) || s.get('L:EMB120_WSH_FAIL_2', 'bool') > 0] }), tag(air(1), (k) => `${k}1`)), tag(air(2), (k) => `${k}2`)), { XBLD: ['OPEN', W$1, (s) => sw(s, 'XBLD') > 0] });
    for (const id in DARK) {
        const [t, c, lit] = TABLE[id], out = DARK[id];
        TABLE[id] = [t, c, lit && ((s) => !cb(s, ...out) && lit(s))];
    } // indication breaker out: dark
    for (const id in TABLE)
        if (/^(LE\d+|PRP_[LRN]|INL_[NF]\d|TAT|PIT.|SLIP|AOA\d|WS_(ON|F)\d)$/.test(id))
            TABLE[id] = mon(TABLE[id]);
    const RULES = TABLE; // complete: checked by tools/test-overhead.mjs
    function ign(s, i) { const p = s.get(`TURB ENG IGNITION SWITCH EX1:${i}`, 'enum'); return !cb(s, `D${11 + i}`) && (failing(s, 'IGNITION', i) || p === 2 || (p === 1 && is$1(s, `GENERAL ENG STARTER:${i}`) && nh(s, i) < 50)); }
    /** 1 = bright; DIM on the ALARM LT switch: 0.45 at night, 0.75 by day, when less cannot be read. PANEL LT dims the print only, not the warnings. */
    const brightness = (s) => {
        return sw(s, 'ALARM') > 0 ? 1 : s.get('E:TIME OF DAY', 'enum') === 1 ? 0.75 : 0.45;
    };

    /** Annunciators of the overhead: one 102.4 x 56 px cell each on the lower part of the page OVH, in this order (ten per row). Shared with tools/make-cockpit.mjs. */
    const CELL = { top: 512, w: 102.4, h: 56, cols: 10 };
    const OVH_LIGHTS = [
        'INV1', 'ESS115', 'ESS26', 'EMG115', 'EMG26', 'INV2', 'AUXG1', 'EMBUS', 'AUXG2', 'XFER', 'CBUS', 'BATT', 'BUS1', 'GEN1', 'BUS2', 'GEN2',
        'DR_ACT', 'DR_FWD', 'DR_CRG', 'DR_SVC',
        'APU_START', 'APU_OIL', 'APU_FUEL', 'APU_FSOV', 'APU_GEN', 'APU_BLD', 'APU_DUCT', 'APU_FIRE', 'APU_DET', 'APU_BTL', 'APU_ABLE',
        'FILT1', 'FTMP1', 'FPRS1', 'FILT2', 'FTMP2', 'FPRS2', 'XFEED', 'PMP_LF', 'PMP_LR', 'PMP_RR', 'PMP_RF', 'AFTHR', 'EEC1', 'EEC2', 'IGN1', 'IGN2',
        'RUD_G', 'RUD_OB', 'RUD_B', 'FLP_ASY', 'FLP_CTL', 'FLP_DIS', 'BRK_LO', 'BRK_LI', 'BRK_RO', 'BRK_RI', 'PARK_LP', 'ASK_O', 'ASK_I', 'ICE_INOP',
        'HY1_LP', 'HY1_LL', 'HY1_MP', 'HY1_OH', 'HY1_FL', 'HY1_EP', 'HY2_LP', 'HY2_LL', 'HY2_MP', 'HY2_OH', 'HY2_FL', 'HY2_EP',
        'LE0', 'LE1', 'LE2', 'LE3', 'LE4', 'LE5', 'LE6', 'LE7', 'LE8', 'LE9', 'LE10', 'LE11', 'PRP_L', 'PRP_R', 'PRP_N', 'INL_N1', 'INL_F1', 'INL_N2', 'INL_F2', 'MON', 'TAT', 'PIT1', 'PIT2', 'PITX', 'SLIP', 'AOA1', 'AOA2',
        'WS_ON1', 'WS_F1', 'WS_ON2', 'WS_F2',
        'DOH1', 'PACK1', 'BOH1', 'DLK1', 'BCL1', 'DOH2', 'PACK2', 'BOH2', 'DLK2', 'BCL2', 'XBLD',
    ];
    /** Flap computer bars, in the free cells after the last light: OUTBD L R, NAC L R, INBD L R, COMD; 9 segments each, placed on the model by tools/one-page.mjs. */
    const FLAP_BARS = { x: 512, y: 1128, w: 73, h: 72, seg: 9 };

    const LIME = '#a4ff1f', DOT_GREEN = '#3cf04a';
    /** 5 x 7 dot letters, one number per row, bit 4 = left column. Only what the messages need. */
    const G = {
        A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31],
        F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], I: [14, 4, 4, 4, 4, 4, 14], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17],
        O: [14, 17, 17, 17, 17, 17, 14], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], Y: [17, 17, 10, 4, 4, 4, 4], "'": [4, 4, 8, 0, 0, 0, 0],
    };
    /** What the display says; two messages at once take turns. indicator = the round indicator has power. */
    function flapMessage(s, indicator) {
        const bit = flapBit(s);
        if (bit)
            return bit === 2 ? 'END OF BIT' : '';
        const on = (id) => { var _a, _b; return Boolean((_b = (_a = RULES[id])[2]) === null || _b === void 0 ? void 0 : _b.call(_a, s)); }, l = [];
        if (on('FLP_CTL'))
            l.push('CONTROL FAULT');
        if (on('FLP_DIS'))
            l.push('DISAGREEMENT', "DON'T OVRD");
        if (on('FLP_ASY'))
            l.push('ASYMMETRY');
        if (!indicator)
            l.push('INVALID ANLG IND');
        return l.length ? l[Math.floor(s.now() / 2000) % l.length] : '';
    }
    /** The 16 characters of the display, in dots. */
    function dotText(c, t, w, h, lum) {
        c.fillStyle = '#050605';
        c.fillRect(0, 0, w, h);
        if (!t)
            return;
        const p = w / 98, q = Math.min(p * 1.12, h / 8), y0 = (h - q * 7) / 2;
        c.globalAlpha = lum;
        c.fillStyle = DOT_GREEN;
        [...t].forEach((ch, i) => { var _a; return ((_a = G[ch]) !== null && _a !== void 0 ? _a : []).forEach((row, y) => { for (let x = 0; x < 5; x++)
            if (row & (16 >> x))
                c.fillRect((1 + i * 6 + x) * p + 0.25, y0 + y * q + 0.25, p - 0.5, q - 0.5); }); });
        c.globalAlpha = 1;
    }
    /** One light bar: two columns of round dots, n rows lit from the bottom; the cell is squeezed on the panel, so the dots are flat here. */
    function dotBar(c, x, y, w, h, rows, n, unlit, back, lum) {
        const sh = h / rows;
        c.globalAlpha = 1;
        c.fillStyle = n ? '#0b0d06' : back;
        c.fillRect(x, y, w, h);
        for (let k = 0; k < rows; k++)
            for (const a of [0.27, 0.73]) {
                const lit = k < n;
                c.globalAlpha = lit ? lum : 1;
                c.fillStyle = lit ? LIME : unlit;
                c.save();
                c.translate(x + a * w, y + h - (k + 0.5) * sh);
                c.scale(w * 0.205, sh * 0.44);
                c.beginPath();
                c.arc(0, 0, 1, 0, Math.PI * 2);
                c.fill();
                c.restore();
            }
        c.globalAlpha = 1;
    }
    /** Face of the FLAP indicator: the pointer turns about a point left of the centre, 2 deg of dial for one of flap, UP at three o'clock. deg < 0 = off the scale. */
    function flapDial(c, m, deg, white, off) {
        const r = m * 0.98, hx = m - 0.265 * r, hy = m - 0.17 * r, at = (d, k) => { const a = rad(90 + 2 * d); return [hx + Math.sin(a) * k * r, hy - Math.cos(a) * k * r]; };
        /** A block along the ray of d: [distance, half width] from the inside out. */
        const wedge = (d, q) => { const n = rad(90 + 2 * d), side = (k) => ([a, w]) => { const [x, y] = at(d, a); return [x + k * Math.cos(n) * r * w, y + k * Math.sin(n) * r * w]; }; poly(c, [...q.map(side(-1)), ...q.map(side(1)).reverse()], white, true); };
        for (const [d, a, b] of [[0, 0.76, 1.05], [15, 0.76, 1.09], [25, 0.76, 1.06], [45, 0.72, 0.99]])
            wedge(d, [[a, 0.035], [a + 0.05, 0.075], [b, 0.075]]);
        for (const [d, k] of [[5, 1.03], [10, 1.03], [20, 1.02], [30, 1.0], [35, 0.98], [40, 0.98]]) {
            const [x, y] = at(d, k);
            circle(c, x, y, r * 0.022, white, true);
        }
        text(c, 'FLAP', m - 0.03 * r, m - 0.71 * r, white, r * 0.20, 'center');
        text(c, 'DEG', m - 0.03 * r, m - 0.54 * r, white, r * 0.12, 'center');
        text(c, 'DOWN', m - 0.53 * r, m + 0.42 * r, white, r * 0.13, 'center');
        text(c, 'UP', m + 0.62 * r, m - 0.36 * r, white, r * 0.12, 'center');
        text(c, '15', m + 0.77 * r, m + 0.40 * r, white, r * 0.12, 'center');
        text(c, '25', m + 0.52 * r, m + 0.70 * r, white, r * 0.12, 'center');
        text(c, '45', m - 0.23 * r, m + 0.91 * r, white, r * 0.12, 'center');
        if (off)
            deg = -9;
        circle(c, hx, hy, r * 0.25, '#0b0b0c', true);
        wedge(deg, [[0.26, 0.055], [0.60, 0.045], [0.93, 0.006]]);
    }

    const WHITE$1 = '#eceee8', LCD = '#ff9a2e';
    /** Legend of a key or lamp that is out: engraved grey that can be read by day and, dimmer, at night. */
    const IDLE = '#a3a093';
    const CARD = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    /** Scale marks and numbers of a round dial along an angle function. */
    function scale(ctx, c, r, ang, v0, v1, minor, major, label, size) {
        for (let i = 0; v0 + i * minor <= v1 + 1e-6; i++) {
            const v = v0 + i * minor, a = rad(ang(v)), big = Math.abs(v / major - Math.round(v / major)) < 1e-6, q = r * (big ? 0.80 : 0.87);
            line(ctx, c + Math.sin(a) * r * 0.95, c - Math.cos(a) * r * 0.95, c + Math.sin(a) * q, c - Math.cos(a) * q, WHITE$1, big ? 3 : 1.5);
            if (big)
                text(ctx, label(v), c + Math.sin(a) * r * 0.63, c - Math.cos(a) * r * 0.63, WHITE$1, size, 'center');
        }
    }
    function hand(ctx, c, r, a, w = 5) { needle(ctx, c, c, a, r * 0.84, WHITE$1, w, r * 0.18); circle(ctx, c, c, r * 0.10, '#2a2c30', true); }
    const hhmm = (sec) => `${String(Math.floor(sec / 3600) % 24).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;
    const A = (s, n, u = 'number') => s.get(n, u);
    /**
     * Yoke clock, [figures, seconds counted, timer mode]. MODE changes between clock and timer; ST/SP starts, stops and goes on, RST zeroes (the clicks are in the cockpit's XML, tools/finish/func53.py).
     * Timer: minutes and seconds up to 59:59, the colon blinking every second, then hours and minutes up to 23:59 with a slower blink. Clock: UTC; ST/SP shows month and day for 1.5 s.
     */
    function chrono(s, side) {
        const v = (k) => s.get(`L:EMB120_CHR_${k}_${side}`, 'number'), now = s.get('E:SIMULATION TIME', 'second'), two = (n) => String(Math.floor(n)).padStart(2, '0');
        if (v('M') > 0) {
            const run = v('RUN') > 0, e = Math.max(0, Math.min(86399, v('ACC') + (run ? now - v('T0') : 0))), long = e >= 3600, dot = !run || (long ? Math.floor(e / 10) % 2 === 0 : Math.floor(e * 2) % 2 === 0);
            return [(long ? [two(e / 3600), two((e / 60) % 60)] : [two(e / 60), two(e % 60)]).join(dot ? ':' : ' '), e, true];
        }
        const d = now - v('DT');
        if (v('DT') > 0 && d >= 0 && d < 1.5)
            return [`${two(s.get('E:ZULU MONTH OF YEAR', 'number'))} ${two(s.get('E:ZULU DAY OF MONTH', 'number'))}`, 0, false];
        return [hhmm(s.get('E:ZULU TIME', 'seconds')), 0, false];
    }
    const is = (s, n) => s.get(n, 'bool') > 0;
    const flying = (s) => !is(s, 'SIM ON GROUND');
    const LEGS = ['LEFT', 'CENTER', 'RIGHT'];
    const gearDown = (s) => LEGS.every((g) => A(s, `GEAR ${g} POSITION`, 'percent') > 99);
    const flap = (s, side) => A(s, `TRAILING EDGE FLAPS ${side} ANGLE`, 'degrees');
    const fuelSideLb = (s, i) => {
        const leg = A(s, i === 1 ? 'FUEL LEFT QUANTITY' : 'FUEL RIGHT QUANTITY', 'gallons');
        const mod = A(s, `FUELSYSTEM TANK QUANTITY:${i}`, 'gallons');
        return (leg > 0 ? leg : mod) * (A(s, 'FUEL WEIGHT PER GALLON', 'pounds') || 6.7);
    };
    const hydPsi = (s, i) => {
        const lv = A(s, i === 1 ? 'L:EMB120_HYD_GRN_PSI' : 'L:EMB120_HYD_BLU_PSI');
        return A(s, 'L:EMB120_HYD_READY') > 0 ? lv : A(s, `HYDRAULIC PRESSURE:${i}`, 'psi');
    };
    const rLit = (s, k) => { var _a, _b; return Boolean((_b = (_a = RULES[k]) === null || _a === void 0 ? void 0 : _a[2]) === null || _b === void 0 ? void 0 : _b.call(_a, s)); };
    /** Gear warning: flap past 17 deg; a power lever below 46 deg PLA (66 with the EEC off) under 1,500 ft; or 200 ft in descent. Lever percent for degrees [EST].
     * Without the radio altimeter the lever warning works at any height. (158 kt and the minute after retraction are for older aircraft, without the 1,500 and 200 ft rules.) */
    const gearWarning = (s) => {
        if (!flying(s) || gearDown(s))
            return false;
        const ra = A(s, 'RADIO HEIGHT', 'feet');
        const idle = [1, 2].some((i) => A(s, `GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') < (A(s, `L:EMB120_SW_EEC${i}`) > 0 && A(s, `L:EMB120_EEC_FAULT_${i}`) <= 0 ? 46 : 66));
        const raOut = cb(s, 'H27');
        return flap(s, 'LEFT') > 17 || (idle && (raOut || ra < 1500)) || (!raOut && ra < 200 && A(s, 'VERTICAL SPEED', 'feet per minute') < -100);
    };
    /** Voice messages of the aircraft that have no legend on the panel: TAKEOFF BRAKES / FLAPS / TRIM / AUTOFEATHER, GPWS. Here they light MASTER WARNING. */
    // Either power lever in the take-off range is enough, engines running or not: that is how the crew tests it before the start, words in this order.
    const takeoff = (s) => !flying(s) && [1, 2].some((i) => A(s, `GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent') > 62 || A(s, `TURB ENG MAX TORQUE PERCENT:${i}`, 'percent') > 60);
    const VOICES = [
        ['TAKEOFF BRAKES', (s) => takeoff(s) && is(s, 'BRAKE PARKING POSITION')],
        ['TAKEOFF TRIM', (s) => takeoff(s) && Math.abs(A(s, 'ELEVATOR TRIM PCT', 'percent')) > 45],
        ['TAKEOFF FLAPS', (s) => takeoff(s) && Math.abs(flap(s, 'LEFT') - 15) > 4], // the take-off setting is 15
        ['TAKEOFF AUTOFEATHER', (s) => !flying(s) && A(s, 'L:EMB120_AFTHR_FAIL') > 0],
        ['ENGINE CONTROL', (s) => takeoff(s) && [1, 2].some((i) => is(s, `GENERAL ENG COMBUSTION:${i}`) && A(s, `GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent') < 85)],
    ];
    const any = (...keys) => (s) => keys.some((k) => rLit(s, k)), fail = (id) => (s) => A(s, `L:EMB120_${id}`) > 0;
    /** WINDSHIELD test switch, 3 s: warning light and voice, as on a real aircraft. */
    const wsTest = (s, k) => { const t = A(s, `L:EMB120_SW_WST${k}_T`); return t > 0 && s.get('E:SIMULATION TIME', 'second') - t < 3 && !cb(s, k === 'L' ? 'B7' : 'B9'); };
    /** What the aural warning says for each red legend; STALL WARN has the stick shaker instead. */
    const SAYS = {
        'ENG 1|FIRE': 'FIRE', 'ENG 2|FIRE': 'FIRE', 'FIRE|APU': 'FIRE', 'EFIS|OVERHEAT': 'INSTRUMENTS', 'OIL|PRESS 1': 'OIL', 'OIL|PRESS 2': 'OIL', 'CABIN|ALT': 'CABIN', SMOKE: 'SMOKE', 'L W/S|OVERHEAT': 'WINDSHIELD',
        'R W/S|OVERHEAT': 'WINDSHIELD', GEAR: 'LANDING GEAR', 'TRIM|FAIL': 'TRIM FAIL', 'DUCT|LEAK': 'DUCT LEAK', DOORS: 'DOORS', 'AUTO PLT|FAIL': 'AUTO PILOT', 'ELEC BAY|OVERTEMP': 'ELECTRONIC BAY', 'BATT|OVERHEAT': 'BATTERY',
    };
    /** Lights of the glareshield, in the order of glareLights() in tools/one-page.mjs. The legends of the fire panel are those of the filmed aircraft. */
    const fireTest = (s) => A(s, 'L:EMB120_FIRE_TEST') > 0, bagTest = (s) => A(s, 'L:EMB120_BAGG_TEST') > 0;
    const firePanel = (i) => {
        const det = `F${10 + 2 * i}`, ind = `F${11 + 2 * i}`, squib = i === 1 ? ['G12', 'G14', 'G13'] : ['G15', 'G17', 'G16'], hot = (s) => (is(s, `ENG ON FIRE:${i}`) || fireTest(s)) && !cb(s, det), inop = (s) => (cb(s, det) || fireTest(s)) && !cb(s, ind);
        const shut = (s) => A(s, `L:EMB120_FIRE_HANDLE_${i}`) > 0 || fireTest(s);
        return [['FIRE|PIPE ZONE', 'r', (s) => fireTest(s) && !cb(s, det)], ['FIRE|ENG/WW', 'r', hot], ['DET|INOP', 'a', inop], ['DET|INOP', 'a', inop], ['CLOSED', 'a', (s) => shut(s) && !cb(s, 'E32')], ['CLOSED', 'a', shut],
            ['ABLE', 'g', (s) => fireTest(s) && !cb(s, squib[0], squib[1])], ['INOP', 'a', (s) => (fireTest(s) || cb(s, squib[0], squib[1]) || A(s, `L:EMB120_AGENT_${i === 1 ? 'A' : 'B'}`) > 0) && !cb(s, squib[2])]];
    };
    const GSL_LIGHTS = [...firePanel(1), ...firePanel(2),
        ['EEC 1', 'a', (s) => rLit(s, 'EEC1')], ['EEC 2', 'a', (s) => rLit(s, 'EEC2')], ['BETA', 'a', (s) => A(s, 'L:EMB120_BETA_1') > 0], ['BETA', 'a', (s) => A(s, 'L:EMB120_BETA_2') > 0], // EEC 1/2 and BETA/BETA side by side
        ['ABLE', 'g', (s) => bagTest(s) && !cb(s, 'D4')], ['INOP', 'a', (s) => bagTest(s) || cb(s, 'D4')], ['EXT', 'r', (s) => bagTest(s) || failing(s, 'SMOKE_BAG')],
        ['ON', 'w', (s) => A(s, 'L:EMB120_BKB_LIT') > 0]]; // BACK-UP BATT, on the main panel
    /**
     * Multiple alarm panel, 10 x 4, legends and places of the Embraer drawing (Collins EFIS aircraft). The drawing has four blank caps; ours say
     * ENG 1/2 FIRE, EEC (either one; EEC 1 and EEC 2 are on the glareshield) and ICE CONDITION,  on this panel. Red or amber is not in the manual: [EST].
     * A legend with fail() only waits for a failure the aircraft does not simulate yet.
     */
    const ALARMS = [
        ['ENG 1|FIRE', (s) => (is(s, 'ENG ON FIRE:1') || A(s, 'L:EMB120_FIRE_TEST') > 0) && !cb(s, 'F12'), true],
        ['ATTITUDE|DISPLAY', (s) => fail('ATT_FAIL')(s) || attMismatch(s) > 0 || hdgMismatch(s)],
        ['EFIS|OVERHEAT', fail('EFIS_OVHT'), true],
        ['OIL|PRESS 1', (s) => A(s, 'GENERAL ENG OIL PRESSURE:1', 'psi') < 40, true],
        ['CABIN|ALT', (s) => Math.max(A(s, 'PRESSURIZATION CABIN ALTITUDE', 'feet'), A(s, 'L:EMB120_CAB_ALT')) > 10000 && !cb(s, 'D34'), true],
        ['SMOKE', (s) => ((A(s, 'L:EMB120_SMOKE_DET') > 0 || A(s, 'L:EMB120_SW_SMKDET') >= 2) && !cb(s, 'E15')) || A(s, 'L:EMB120_BAGG_TEST') > 0, true],
        ['OIL|PRESS 2', (s) => A(s, 'GENERAL ENG OIL PRESSURE:2', 'psi') < 40, true],
        ['STEER|INOP', (s) => A(s, 'L:EMB120_STEER_FAIL') > 0 || cb(s, 'B34') || (!flying(s) && hydPsi(s, 1) < 1000)], // steering lives on the green system
        ['AIR COND', any('PACK1', 'PACK2', 'DOH1', 'DOH2', 'BOH1', 'BOH2', 'BCL1', 'BCL2')],
        ['ENG 2|FIRE', (s) => (is(s, 'ENG ON FIRE:2') || A(s, 'L:EMB120_FIRE_TEST') > 0) && !cb(s, 'F14'), true],
        ['AHRS 1|TEST', fail('AHRS1_TEST')],
        ['FUEL', (s) => fuelSideLb(s, 1) < 300 || fuelSideLb(s, 2) < 300 || any('FPRS1', 'FPRS2', 'FTMP1', 'FTMP2', 'FILT1', 'FILT2')(s)],
        ['FLAP', (s) => any('FLP_ASY', 'FLP_CTL', 'FLP_DIS')(s) || flapBit(s) > 0],
        ['L W/S|OVERHEAT', (s) => A(s, 'L:EMB120_WSH_OVHT_1') > 0 || wsTest(s, 'L'), true],
        ['ICE|CONDITION', fail('ICE_COND')],
        ['GEAR', gearWarning, true],
        ['R W/S|OVERHEAT', (s) => A(s, 'L:EMB120_WSH_OVHT_2') > 0 || wsTest(s, 'R'), true],
        ['CONTR|DISENG', fail('CTL_DISENG')],
        ['DE-ICE', (s) => !is(s, 'PITOT HEAT') || A(s, 'L:EMB120_ICE_COND') > 0 || any('MON', 'PIT1', 'PIT2', 'PITX', 'AOA1', 'AOA2', 'TAT', 'SLIP', 'INL_F1', 'INL_F2', 'WS_F1', 'WS_F2', 'PRP_L', 'PRP_R')(s)],
        ['AHRS 2|TEST', fail('AHRS2_TEST')],
        ['RUDDER', any('RUD_G', 'RUD_B', 'RUD_OB')],
        ['HYD', any('HY1_LP', 'HY1_LL', 'HY1_MP', 'HY1_OH', 'HY2_LP', 'HY2_LL', 'HY2_MP', 'HY2_OH')],
        ['ELEC', any('GEN1', 'GEN2', 'BUS1', 'BUS2', 'CBUS', 'EMBUS', 'XFER', 'ESS115', 'EMG115')],
        ['TRIM|FAIL', (s) => Math.abs(A(s, 'ELEVATOR TRIM PCT', 'percent')) > 95 || A(s, 'L:EMB120_TRIM_FAIL') > 0, true], // red
        ['DUCT|LEAK', any('DLK1', 'DLK2', 'APU_DUCT'), true],
        ['DOORS', (s) => ([0, 1].some((i) => A(s, `INTERACTIVE POINT OPEN:${i}`, 'percent') > 2) || ['DOOR_OPEN', 'FUEL_HATCH', 'ADAPTER_HATCH'].some((k) => A(s, `L:EMB120_${k}`) > 0)) && !cb(s, 'A32'), true],
        ['AUTO PLT|FAIL', (s) => A(s, 'L:EMB120_AP_FAIL') > 0 || A(s, 'L:EMB120_YD_FAIL') > 0, true], // red; a failure or an automatic disengagement, not the pilot's button
        ['AURAL|WARNING', (s) => any('BUS1')(s) || cb(s, 'H8')], // the aural warning unit is on DC bus 1
        ['CREW|OXY', (s) => A(s, 'L:EMB120_OXY_PSI') > 0 && A(s, 'L:EMB120_OXY_PSI') < 400],
        ['EMERG LT|NOT ARMED', (s) => A(s, 'L:EMB120_SW_EMLT') !== 1],
        ['RUDDER|SPEED SW', fail('RUD_SPD_SW')],
        ['APU', (s) => any('APU_OIL', 'APU_FUEL')(s) || A(s, 'L:EMB120_APU_OVHT') > 0],
        ['ELEC BAY|OVERTEMP', fail('EBAY_OVHT'), true],
        ['STALL|WARN', (s) => is(s, 'STALL WARNING') || A(s, 'L:EMB120_STALL_PUSHER') > 0 || A(s, 'L:EMB120_STALL_TEST') > 0, true],
        ['BATT|OVERHEAT', (s) => A(s, 'L:EMB120_BATT_TEMP') > 70 && !cb(s, 'G10'), true],
        ['FIRE|APU', (s) => (is(s, 'APU ON FIRE DETECTED') || A(s, 'L:EMB120_FIRE_TEST') > 0) && !cb(s, 'C9'), true],
        ['EEC', (s) => fail('EEC_FAULT_1')(s) || fail('EEC_FAULT_2')(s)],
        ['POWER|OFF', fail('MAP_PWR_OFF')],
        ['BRAKES', any('ASK_O', 'ASK_I', 'PARK_LP')],
        ['ADVANCED|S.W.S.', (s) => any('FLP_CTL', 'FLP_DIS')(s) || failing(s, 'SWS')],
    ];
    class AlarmTracker {
        constructor() {
            this.acked = new Set();
            this.ackT = NaN;
            this.before = [];
            this.on = [];
            /** For the aural warning: words still to be said, an amber alarm just came on, ALARM CANCEL was pressed. */
            this.words = [];
            this.newAmber = false;
            this.cancelled = false;
            this.pushed = false;
        }
        ack() { this.acked = new Set(this.on); this.pushed = true; }
        step(s, pw) {
            const t = A(s, 'L:EMB120_MASTER_ACK');
            if (t !== this.ackT) {
                if (!Number.isNaN(this.ackT))
                    this.ack();
                this.ackT = t;
            }
            const n = ALARMS.length; // past it: the voices
            this.on = pw ? [...ALARMS, ...VOICES].map((_, i) => i).filter((i) => (i < n ? ALARMS[i] : VOICES[i - n])[1](s)) : [];
            for (const k of [...this.acked])
                if (!this.on.includes(k))
                    this.acked.delete(k);
            const red = (i) => i >= n || !!ALARMS[i][2];
            const loud = this.on.filter((i) => red(i) && !this.acked.has(i)).map((i) => (i >= n ? VOICES[i - n][0] : SAYS[ALARMS[i][0]])).filter(Boolean);
            // flap past 17 deg with the gear up: ALARM CANCEL puts the light out, the voice goes on until the configuration is right
            if (this.on.some((i) => i < n && ALARMS[i][0] === 'GEAR') && flap(s, 'LEFT') > 17)
                loud.push('LANDING GEAR');
            this.words = loud.filter((v, k) => loud.indexOf(v) === k);
            this.newAmber = this.on.some((i) => !red(i) && this.before.indexOf(i) < 0);
            this.before = this.on;
            this.cancelled = this.pushed;
            this.pushed = false;
            return { mw: this.on.some((i) => red(i) && !this.acked.has(i)), mc: this.on.some((i) => !red(i) && !this.acked.has(i)) };
        }
    }
    /**
     * Small instruments of the panels on one 1024 x 1024 page (windows: auxmap.ts): standby VOR/RMI, radio altimeters, standby horizon, flap
     * position, clocks, pressurization, gear and alarm lights, value windows, standby compass.
     */
    class Aux {
        constructor(sim) {
            this.sim = sim;
            this.period = 50;
            this.alarms = new AlarmTracker();
            this.aural = new Aural();
            this.gpws = new Gpws();
            this.air = 0;
            this.lastT = 0;
            this.tested = false;
            this.trimPct = 0;
            this.trimAt = -1e4;
        }
        /** A push on MASTER WARNING or MASTER CAUTION puts both out until something new comes on. */
        click(x, y) {
            for (const k of ['MW', 'MC']) {
                const [a, b, w, h] = AUXMAP[k];
                if (x >= a && x < a + w && y >= b && y < b + h)
                    this.alarms.ack();
            }
            for (const i of [1, 2]) { // ADF/VOR switches of the RMI, left corner = single bar, right corner = double bar
                const [a, b, w, h] = AUXMAP[`RMI${i}`];
                if (x < a || x >= a + w || y < b + h * 0.75 || y >= b + h)
                    continue;
                const n = x < a + w * 0.3 ? 1 : x > a + w * 0.7 ? 2 : 0;
                if (n)
                    this.sim.setL(`EMB120_RMI${i}_VOR${n}`, A(this.sim, `L:EMB120_RMI${i}_VOR${n}`) > 0 ? 0 : 1);
            }
        }
        draw(ctx, w, h) {
            ctx.fillStyle = '#040405';
            ctx.fillRect(0, 0, w, h);
            const s = this.sim, pw = powered(s, 'emerg1'), t = s.get('E:ZULU TIME', 'seconds'), now = s.now() / 1000;
            if (flying(s) && this.lastT)
                this.air += clamp$1(now - this.lastT, 0, 1);
            this.lastT = now;
            const pressed = s.get('L:EMB120_LAMPTEST_T', 'number'), test = pressed > 0 && s.get('E:SIMULATION TIME', 'second') - pressed < 3;
            const at = (k, f) => { const [x, y, cw, ch] = AUXMAP[k]; ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip(); ctx.translate(x, y); f(ctx, cw, ch); ctx.restore(); };
            this.dials(at, pw, t);
            this.windows(at, pw, t);
            this.lights(at, pw, test);
        }
        dials(at, pw, t) {
            const s = this.sim, acPw = powered(s, 'ac_ess') || powered(s, 'ac_emerg');
            for (const i of [1, 2]) {
                at(`RMI${i}`, (c, q) => withLamp(s, i === 1 ? LAMPS.rmi1 : LAMPS.rmi2, (face, _l, g) => {
                    paintDialFace(c, q / 2, q / 2, q * 0.49, face([8, 9, 10]), g);
                    this.rmi(c, q / 2, pw && acPw && !cb(s, `F${18 + i}`), i);
                }, i));
                at(`RA${i}`, (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
                    const m = q / 2, ang = (v) => dialAngle(v, 0, 2500, -150, 150), ra = s.get('RADIO HEIGHT', 'feet');
                    paintDialFace(c, m, m, m * 0.98, face([8, 9, 10]), g);
                    scale(c, m, m, ang, 0, 2500, 100, 500, (v) => String(v / 100), 24);
                    text(c, 'RADIO ALT', m, m + 44, C.grey, 15, 'center');
                    text(c, 'FT X100', m, m + 62, C.grey, 12, 'center');
                    const raOn = pw && !cb(s, 'H27');
                    if (raOn && ra <= 2500)
                        text(c, String(Math.round(ra / 10) * 10), m, m - 44, C.green, 22, 'center');
                    hand(c, m, m, raOn && ra <= 2500 ? ang(ra) : 172, 6); // above 2,500 ft the pointer parks beyond the end of the scale
                }, i));
                at(`CLK${i}`, (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
                    paintDialFace(c, q / 2, q / 2, q * 0.47, face([8, 9, 10]), g);
                    text(c, 'GMT', q / 2, 24, C.grey, 14, 'center');
                    c.fillStyle = '#120d07';
                    c.fillRect(24, 34, q - 48, 36);
                    c.fillRect(24, 94, q - 48, 36);
                    if (pw) {
                        c.fillStyle = LCD;
                        c.font = 'bold 30px "Roboto Mono", "Consolas", "DejaVu Sans Mono", monospace';
                        c.textAlign = 'center';
                        c.textBaseline = 'middle';
                        c.fillText(hhmm(t), q / 2, 53);
                        c.fillText(hhmm(this.air), q / 2, 113);
                    }
                    text(c, 'FLT TIME', q / 2, 83, C.grey, 12, 'center');
                    circle(c, q / 2, q / 2, q * 0.46, '#3a3c3f', false, 2);
                    needle(c, q / 2, q / 2, (t % 60) * 6, q * 0.46, '#c9c8c0', 3, -q * 0.40);
                }, i));
            }
            at('HOR', (c, q) => withLamp(s, LAMPS.warm, (_face, _l, g, dm) => {
                const m = q / 2, r = q * 0.44, { pitch, roll } = attitude(s), k = r / 28, y = clamp$1(pitch, -60, 60) * k, hOn = powered(s, 'backup') && !cb(s, 'F18');
                const ng = night(s), lit = 1 - ng + ng * (0.28 + 0.60 * dm);
                const sky = `rgb(${Math.round((63 * (1 - ng) + 46 * ng) * lit)},${Math.round((134 * (1 - ng) + 96 * ng) * lit)},${Math.round((192 * (1 - ng) + 128 * ng) * lit)})`;
                const gnd = `rgb(${Math.round((106 * (1 - ng) + 94 * ng) * lit)},${Math.round((69 * (1 - ng) + 54 * ng) * lit)},${Math.round((34 * (1 - ng) + 22 * ng) * lit)})`;
                c.save();
                c.beginPath();
                c.arc(m, m, r, 0, 7);
                c.clip();
                c.translate(m, m);
                if (hOn) {
                    c.rotate(rad(-roll));
                    c.fillStyle = sky;
                    c.fillRect(-q, y - 4 * q, 2 * q, 4 * q);
                    c.fillStyle = gnd;
                    c.fillRect(-q, y, 2 * q, 4 * q);
                    line(c, -q, y, q, y, WHITE$1, 2.5);
                    for (const p of [-20, -10, 10, 20]) {
                        const l = p % 20 ? 14 : 24;
                        line(c, -l, y - p * k, l, y - p * k, WHITE$1, 1.8);
                    }
                    for (const d of [-60, -30, 0, 30, 60]) {
                        const a = rad(d);
                        line(c, Math.sin(a) * r, -Math.cos(a) * r, Math.sin(a) * (r - 9), -Math.cos(a) * (r - 9), WHITE$1, 2);
                    }
                }
                else {
                    c.fillStyle = '#121316';
                    c.fillRect(-q, -q, 2 * q, 2 * q);
                    text(c, 'OFF', 0, 0, '#d83830', 18, 'center');
                }
                c.restore();
                // recessed shadow & warm incandescent bulb rim on the standby horizon sphere
                c.strokeStyle = 'rgba(0,0,0,0.28)';
                c.lineWidth = r * 0.14;
                c.beginPath();
                c.arc(m, m, r * 0.94, 0, Math.PI * 2);
                c.stroke();
                if (g > 0.03) {
                    c.strokeStyle = `rgba(255,186,102,${(0.14 * g).toFixed(3)})`;
                    c.lineWidth = r * 0.16;
                    c.beginPath();
                    c.arc(m, m, r * 0.88, rad(-145), rad(-35));
                    c.stroke();
                }
                for (const d of [-1, 1])
                    line(c, m + d * r * 0.22, m, m + d * r * 0.62, m, '#ffb020', 5);
                circle(c, m, m, 3.5, '#ffb020', true);
                poly(c, [[m, m - r + 11], [m - 6, m - r + 22], [m + 6, m - r + 22]], '#ffb020', true);
            }));
            at('FLAP', (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
                paintDialFace(c, q / 2, q / 2, q * 0.49, face([8, 9, 10]), g);
                flapDial(c, q / 2, pw ? flap(s, 'LEFT') : 0, WHITE$1, !pw || flapBit(s) > 0); // the computer's BIT drives the pointer off the scale
            }));
            // Oxygen bottle: 1,800 psi nominal (L:EMB120_OXY_PSI)
            const oxyPsi = A(s, 'L:EMB120_ELEC_READY') > 0 ? A(s, 'L:EMB120_OXY_PSI') : (A(s, 'L:EMB120_OXY_PSI') || 1800);
            for (const k of ['OXY', 'O2C'])
                at(k, (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
                    const m = q / 2, ang = (v) => dialAngle(v, 0, 2000, -135, 135);
                    paintDialFace(c, m, m, m * 0.97, face([8, 9, 10]), g);
                    band(c, m, m, m * 0.93, ang(0), ang(400), C.red, 5);
                    band(c, m, m, m * 0.93, ang(400), ang(1850), C.green, 5);
                    scale(c, m, m * 0.95, ang, 0, 2000, 100, 500, (v) => String(v / 100), q * 0.10);
                    text(c, 'O2 PSI', m, m * 1.42, C.grey, q * 0.075, 'center');
                    text(c, 'X100', m, m * 1.58, C.grey, q * 0.06, 'center');
                    hand(c, m, m, ang(Math.max(0, oxyPsi - A(s, 'L:EMB120_O2_DIP'))), 4);
                }, k === 'OXY' ? 2 : 1));
            const cabAlt = A(s, 'L:EMB120_ELEC_READY') > 0 ? A(s, 'L:EMB120_CAB_ALT') : s.get('PRESSURIZATION CABIN ALTITUDE', 'feet');
            const dp = A(s, 'L:EMB120_ELEC_READY') > 0 && A(s, 'L:EMB120_PACKS_AIR_OK') <= 0 ? 0 : s.get('PRESSURIZATION PRESSURE DIFFERENTIAL', 'psi') + A(s, 'L:EMB120_CAB_PRE') * 0.00053; // 0.53 psi for 1,000 ft
            at('PRESS', (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
                const m = q / 2, R = m * 0.95, rate = (s.get('PRESSURIZATION CABIN ALTITUDE RATE', 'feet per minute') + A(s, 'L:EMB120_CAB_PRE_RATE')) / 1000, YEL = '#e2b23a';
                const right = (v) => (v <= 10 ? dialAngle(v, 0, 10, 15, 140) : v <= 20 ? dialAngle(v, 10, 20, 140, 155) : dialAngle(v, 20, 40, 155, 172)), left = (v) => (Math.abs(v) <= 1 ? 270 + v * 35 : 270 + Math.sign(v) * dialAngle(Math.abs(v), 1, 2, 35, 70));
                const pt = (a, k) => [m + Math.sin(rad(a)) * R * k, m - Math.cos(rad(a)) * R * k], tick = (a, k, w) => line(c, ...pt(a, 0.96), ...pt(a, k), WHITE$1, w);
                paintDialFace(c, m, m, m * 0.97, face([8, 9, 10]), g);
                band(c, m, m, R * 0.93, right(0), right(7), C.green, 7);
                band(c, m, m, R * 0.93, right(7), right(7.2), C.red, 7);
                band(c, m, m, R * 0.60, right(0), right(7), C.green, 4);
                band(c, m, m, R * 0.60, right(7), right(9.6), '#d8b030', 4);
                band(c, m, m, R * 0.60, right(9.6), right(10), C.red, 4);
                for (const v of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 40]) {
                    const a = right(v);
                    line(c, ...pt(a, 0.66), ...pt(a, 0.56), WHITE$1, 1.6);
                    text(c, String(v), ...pt(a, 0.76), WHITE$1, v > 9 ? 12 : 15, 'center');
                }
                for (let k = -10; k <= 10; k++) {
                    const v = k / 5;
                    tick(left(v), k % 5 ? 0.88 : 0.82, k % 5 ? 1.5 : 3);
                    if (k % 5 === 0)
                        text(c, String(Math.abs(v)), ...pt(left(v), 0.70), WHITE$1, 20, 'center');
                }
                text(c, 'UP', ...pt(291, 0.52), WHITE$1, 10, 'center');
                text(c, 'DN', ...pt(249, 0.52), WHITE$1, 10, 'center');
                text(c, 'CABIN', m, m + R * 0.36, WHITE$1, 18, 'center');
                text(c, 'RATE X1000', m - R * 0.40, m + 11, C.grey, 7, 'center');
                text(c, 'DIFF PSI  ALT X1000', m, m + R * 0.54, C.grey, 7, 'center');
                needle(c, m, m, right(Math.max(0, Math.min(10, dp))), R * 0.50, WHITE$1, 3.5, 0);
                needle(c, m, m, right(Math.max(0, cabAlt) / 1000), R * 0.60, YEL, 5, 0);
                needle(c, m, m, left(Math.max(-2, Math.min(2, rate))), R * 0.80, YEL, 5, 0);
                circle(c, m, m, R * 0.09, '#2a2c30', true);
            }));
        }
        windows(at, pw, t) {
            const s = this.sim, r = (v, q) => String(Math.round(v / q) * q || 0);
            const v = (k, str, ...brk) => at(k, (c, cw, ch) => { c.fillStyle = '#0a0706'; c.fillRect(0, 0, cw, ch); if (pw && !cb(s, ...brk))
                text(c, str, cw / 2, ch * 0.54, LCD, ch * 0.66, 'center'); });
            const cabAltW = A(s, 'L:EMB120_ELEC_READY') > 0 ? A(s, 'L:EMB120_CAB_ALT') : s.get('PRESSURIZATION CABIN ALTITUDE', 'feet');
            v('SETALT', r(preselected(s), 100), 'H31');
            v('OAT', r(s.get('AMBIENT TEMPERATURE', 'celsius'), 1), 'F23');
            v('CABALT', r(cabAltW, 50));
            const [mode, lb] = totalizer(s);
            v('TOTM', mode, 'F33');
            v('TOTV', lb, 'F33');
            at('CABCT', (c, q) => withLamp(s, LAMPS.warm, (face, _l, g) => {
                const m = q / 2, R = m * 0.95, goal = Math.max(0, s.get('PRESSURIZATION CABIN ALTITUDE GOAL', 'feet')) / 1000, pt = (a, k) => [m + Math.sin(rad(a)) * R * k, m - Math.cos(rad(a)) * R * k];
                paintDialFace(c, m, m, m * 0.97, face([8, 9, 10]), g);
                for (let k = 0; k < 50; k++) {
                    const a = k * 7.2;
                    line(c, ...pt(a, 0.98), ...pt(a, k % 5 ? 0.91 : 0.86), WHITE$1, k % 5 ? 1 : 1.8);
                    if (k % 5 === 0)
                        text(c, String(k / 5), ...pt(a, 0.76), WHITE$1, 13, 'center');
                }
                for (const [v, a] of [[20, 85], [25, 170], [30, 250], [35, 318]]) {
                    line(c, ...pt(a, 0.58), ...pt(a, 0.50), WHITE$1, 1.4);
                    text(c, String(v), ...pt(a, 0.39), WHITE$1, 9, 'center');
                }
                band(c, m, m, R * 0.58, 60, 330, WHITE$1, 1);
                text(c, 'CABIN', m, m - R * 0.20, C.grey, 7, 'center');
                text(c, '1000 FT', m, m + R * 0.24, C.grey, 7, 'center');
                needle(c, m, m, (goal % 10) * 36, R * 0.84, WHITE$1, 2.4, R * 0.1);
                circle(c, m, m, R * 0.08, '#2a2c30', true);
            }));
            for (const [win, side] of [['CHR', 'L'], ['CHR2', 'R']])
                at(win, (c, w, h) => {
                    const ng = night(s), q = panelLevel(s, 1), [word, , timer] = chrono(s, side), cw = 160, ch = 64;
                    let ink = '';
                    if (ng > 0.3 && pw) {
                        const d = 0.22 + 0.78 * q;
                        c.fillStyle = `rgb(${Math.round(212 * d)},${Math.round(146 * d)},${Math.round(74 * d)})`;
                        ink = '#1a0d04';
                    }
                    else {
                        c.fillStyle = ng > 0.3 ? '#141612' : '#8f9679';
                        if (pw || ng <= 0.3)
                            ink = '#15170f';
                    }
                    c.save();
                    c.scale(w / cw, h / ch);
                    c.fillRect(0, 0, cw, ch);
                    if (ink) { // a colon that is out leaves its place empty: the figures do not move
                        const [a, b] = word.split(/[: ]/), y = ch * 0.44;
                        text(c, a, 43, y, ink, 46, 'center');
                        text(c, b, 117, y, ink, 46, 'center');
                        if (word.indexOf(':') >= 0)
                            text(c, ':', 80, y - 3, ink, 46, 'center');
                        text(c, timer ? 'TIMER' : 'CLOCK', timer ? 122 : 38, 57, ink, 12, 'center');
                    }
                    c.restore();
                });
            at('CMP', (c, cw, ch) => withLamp(s, LAMPS.warm, (face, _l, g) => {
                var _a;
                const hd = s.get('WISKEY COMPASS INDICATION DEGREES', 'degrees');
                c.fillStyle = night(s) > 0.3 ? face([10, 10, 11]) : '#0c0d0e';
                c.fillRect(0, 0, cw, ch);
                if (g > 0.03) {
                    c.fillStyle = `rgba(255,186,102,${(0.10 * g).toFixed(3)})`;
                    c.fillRect(0, 0, cw, ch * 0.32);
                }
                for (let d = 0; d < 360; d += 5) { // seen from behind the card: higher headings to the LEFT
                    const o = -angDiff(d, hd);
                    if (Math.abs(o) > 50)
                        continue;
                    const x = cw / 2 + Math.sin(rad(o)) * 100;
                    line(c, x, ch, x, ch - (d % 10 ? 9 : 15), WHITE$1, 1.8);
                    if (d % 30 === 0)
                        text(c, (_a = CARD[d]) !== null && _a !== void 0 ? _a : String(d / 10), x, 26, WHITE$1, 27, 'center');
                }
                line(c, cw / 2, 0, cw / 2, ch, '#e04a30', 2.5);
            }, 'ovh'));
        }
        /** Lights of the autopilot and the EFIS outside their panels: annunciator strip of the aft pedestal, AP / YAW and autopilot transfer on the glareshield, CAT II REQUEST [6-18-10], XFR of the EFIS control panels [6-17-53]. */
        flight(at, cap, pw, ap, ng) {
            const s = this.sim, slow = s.now() % 800 < 500, sync = is(s, 'L:EMB120_AP_SYNC'), pup = is(s, 'L:EMB120_AP_PUP') && slow, yd = is(s, 'AUTOPILOT YAW DAMPER'), on = is(s, 'AUTOPILOT MASTER'), t = s.get('ELEVATOR TRIM PCT', 'percent');
            if (Math.abs(t - this.trimPct) > 0.02)
                this.trimAt = s.now();
            this.trimPct = t;
            const G = '#63e08c', Y = '#ffb43c', R = '#ff5a3c', bad = is(s, 'L:EMB120_TRIM_FAIL');
            // T, A, R and E: only by a failure set from the tablet
            const strip = [['YAW', 27, G, yd || pup], ['DIS', 60, Y, (is(s, 'L:EMB120_YD_DISC_ALERT') && slow) || (sync && yd) || pup], ['AP', 99, G, (on && !sync) || pup], ['DIS', 131, Y, (is(s, 'L:EMB120_AP_DISC_ALERT') && (slow || sync)) || pup], ['T', 164, Y, failing(s, 'AP_TRIM')], ['AP', 190, R, is(s, 'L:EMB120_AP_FAIL')], ['A', 226, Y, failing(s, 'AP_SERVO', 1)], ['R', 246, Y, failing(s, 'AP_SERVO', 4)],
                ['E', 266, Y, failing(s, 'AP_SERVO', 2)], ['1/2\u03c6', 326, G, A(s, 'AUTOPILOT MAX BANK ID') > 0], ['SR', 368, G, A(s, 'L:EMB120_AP_SR') > 0], ['TRIM', 410, R, bad], ['TRIM', 452, '#fff3d0', on && !bad && s.now() > 1000 && s.now() - this.trimAt < 700]];
            at('APNL', (c, cw, ch) => { c.fillStyle = '#050506'; c.fillRect(0, 0, cw, ch); for (const [n, x, col, l] of strip)
                text(c, n, x, ch / 2 + 0.5, ap && l ? col : deadFront(IDLE, ng, 0.4), 12.5, 'center'); }); // the whole strip in one window: the panel is 146 mm wide
            at('APYW', (c, cw, ch) => [['AP', on && !sync], ['YAW', yd]].forEach(([n, l], i) => { const q = ap && (l || pup); c.fillStyle = q ? '#15281c' : '#050506'; c.fillRect(0, i * ch / 2, cw, ch / 2 - 1); text(c, n, cw / 2, ch * (0.26 + i * 0.5), q ? G : deadFront(IDLE, ng, 0.4), 15, 'center'); }));
            const used = computer(s);
            for (const side of [1, 2]) {
                at(`APX${side}`, (c, cw, ch) => {
                    c.fillStyle = '#050506';
                    c.fillRect(0, 0, cw, ch);
                    text(c, 'AP', cw / 2, ch * 0.27, ap ? '#fff3d0' : deadFront(IDLE, ng, 0.4), 16, 'center');
                    const y = ch * 0.74, own = side === 1 ? cw * 0.27 : cw * 0.73, d = side === 1 ? 1 : -1, x = cw - own, a = (l) => (ap && l ? G : '#141516');
                    const p = a(used === side), q = a(used !== side); // fat green arrows
                    c.fillStyle = p;
                    c.fillRect(own - 3, y - 9, 6, 10);
                    poly(c, [[own - 8, y], [own + 8, y], [own, y + 9]], p, true);
                    c.fillStyle = q;
                    c.fillRect(Math.min(x - 9 * d, x + d), y - 3, 10, 6);
                    poly(c, [[x, y - 8], [x, y + 8], [x + 9 * d, y]], q, true);
                });
                const k = A(s, `L:EMB120_CAT2_OK_${side}`);
                cap(`CAT${side}`, 'CAT II|REQUEST', k > 1 ? G : Y, k > 1 ? '#15281c' : '#2c2210', pw && k > 0, 16);
                cap(`DSX${side}`, 'X|F|R', Y, '#2c2210', pw && A(s, `L:${LV.dspXfr(side)}`) > 0, 19);
            }
        }
        lights(at, pw, test) {
            const s = this.sim, down = gearLever(s), panel = pw && !cb(s, 'D14+D15'), ng = night(s); panelLevel(s, 1);
            // two separate indication systems, A in the upper half of each cap and B in the lower, each with its breaker (B23, B24) and its test button; the test lights
            // them whatever the circuit does. Plain fills: the sim's engine draws nothing for a gradient (seen in the cockpit, 21/12/2026)
            const SYS = ['A', 'B'].map((n, i) => { const t = s.get(`L:EMB120_GEARTEST_${n}_T`, 'number'), dt = s.get('E:SIMULATION TIME', 'second') - t; return { n, ok: !cb(s, i ? 'B24' : 'B23'), test: t > 0 && dt >= 0 && dt < 3 }; });
            const lamp = (k, lit, hi, lo, off, letter) => at(k, (c, cw, ch) => {
                c.fillStyle = '#050506';
                c.fillRect(0, 0, cw, ch);
                SYS.forEach((q, i) => {
                    const l = pw && ((lit && q.ok) || q.test), y = i * ch / 2 + 1.5, h = ch / 2 - 3;
                    c.fillStyle = l ? lo : deadFront(off, ng, 0.22);
                    c.fillRect(2, y, cw - 4, h);
                    if (l) {
                        c.fillStyle = hi;
                        c.fillRect(cw * 0.16, y + h * 0.14, cw * 0.68, h * 0.72);
                    }
                    text(c, q.n, cw / 2, y + h / 2 + 1, l ? '#16100c' : deadFront(letter, ng, 0.22), 21, 'center');
                });
            });
            // gear: green = that leg down and locked, red = leg and lever disagree; gear up and locked = all dark
            LEGS.forEach((g, i) => {
                const p = s.get(`GEAR ${g} POSITION`, 'percent'), green = p > 99;
                lamp(`GRN${i}`, green, '#b4ffbe', '#2fd058', '#1c211b', '#6d7360');
                lamp(`RED${i}`, down ? !green : p > 0.5, '#ff9a84', '#f02a18', '#260f0d', '#5a302a');
            });
            at('PBRK', (c, cw, ch) => { const q = pw && (is(s, 'BRAKE PARKING POSITION') || test) ? '#fff3d0' : deadFront(IDLE, ng, 0.4); c.fillStyle = '#050506'; c.fillRect(0, 0, cw, ch); text(c, 'PARKING', cw / 2, ch * 0.30, q, 20, 'center'); text(c, 'BRAKE', cw / 2, ch * 0.72, q, 20, 'center'); });
            // display of the flap computer on the overhead, 16 characters (its bars are on the page OVH)
            at('FLPTXT', (c, cw, ch) => { const own = pw && !cb(s, 'F26+F27+F28'); dotText(c, own ? flapMessage(s, pw) : '', cw, ch, (s.get('L:EMB120_FLP_BRT_SET', 'number') > 0 ? Math.max(0.15, s.get('L:EMB120_FLP_BRT', 'number')) : 1) * (1 - 0.28 * ng)); });
            // glareshield: fire panel (left, right), shutoff valves, bottles, EEC and yaw damper, baggage bay; cells of 84 x 42 in the order of tools/one-page.mjs
            at('GSL', (c) => GSL_LIGHTS.forEach(([t, col, on], i) => {
                const l = pw && ((test && i > 15 && i < GSL_LIGHTS.length - 1) || on(s)), x = (i % 12) * 84, y = Math.floor(i / 12) * 42, [hi, lo] = { r: ['#ff5a3c', '#3a1512'], a: ['#ffb43c', '#2c2210'], g: ['#63e08c', '#15281c'], w: ['#fff3d0', '#26262a'] }[col];
                c.fillStyle = l ? lo : '#050506';
                c.fillRect(x, y, 84, 42);
                const q = t.split('|');
                q.forEach((k, j) => text(c, k, x + 42, y + 21 + (j - (q.length - 1) / 2) * 17, l ? hi : deadFront(IDLE, ng, 0.4), Math.min(17, 128 / Math.max(3, k.length)), 'center'));
            }));
            // lights that stand alone: pedal steering (both glareshield ends), external power, crossfeed valve, and the autopilot panel of the aft pedestal
            const cap = (k, legend, hi, lo, lit, size, off = IDLE) => at(k, (c, cw, ch) => {
                c.fillStyle = lit ? lo : ng > 0.3 ? '#0b0b0d' : '#151618';
                c.fillRect(0, 0, cw, ch);
                const q = legend.split('|'), step = size * 1.2;
                q.forEach((l, i) => text(c, l, cw / 2, ch / 2 + (i - (q.length - 1) / 2) * step, lit ? hi : deadFront(off, ng, 0.4), size, 'center'));
            });
            const ap = powered(s, 'dc2');
            cap('PSTR', 'PEDAL|STEER|INOP', '#ffb43c', '#2c2210', pw && (test || (!flying(s) && (A(s, 'L:EMB120_STEER_FAIL') > 0 || cb(s, 'B34') || hydPsi(s, 1) < 1000))), 16);
            cap('GPUA', 'GPU|AVAILABLE', '#63e08c', '#15281c', (pw && test) || is(s, 'EXTERNAL POWER AVAILABLE:1'), 14); // fed by the unit itself, so it shows with the aircraft dead [Electrical power]
            cap('XFO', 'CROSS|FEED|OPEN', '#fff3d0', '#26262a', pw && (test || (s.get('FUELSYSTEM VALVE OPEN:3', 'percent over 100') > 0.99)), 10);
            cap('APY', 'YAW|ENG', '#63e08c', '#15281c', ap && is(s, 'AUTOPILOT YAW DAMPER'), 14);
            cap('APA', 'AP|ENG', '#63e08c', '#15281c', ap && is(s, 'AUTOPILOT MASTER'), 14);
            cap('APSR', 'SR', '#63e08c', '#15281c', ap && A(s, 'L:EMB120_AP_SR') > 0, 16);
            cap('APHB', '1/2\u03c6', '#63e08c', '#15281c', ap && A(s, 'AUTOPILOT MAX BANK ID') > 0, 15);
            cap('LSPD', 'LOW|SPEED', '#ffb43c', '#5a4212', pw && (test || A(s, 'L:EMB120_LOWSPD') > 0), 19);
            cap('BGS', 'BELOW|G/S', '#ffb43c', '#2c2210', pw && (test || A(s, 'L:EMB120_GS_LT') > 0), 16);
            cap('GPWSL', 'GPWS', '#ff5a3c', '#3a1512', pw && (test || A(s, 'L:EMB120_GPWS_LT') > 0), 19);
            this.flight(at, cap, pw, ap, ng);
            const { mw, mc } = this.alarms.step(s, pw), blink = test && s.now() % 1000 < 600, chime = this.alarms.newAmber || (test && !this.tested);
            this.tested = test; // ALARM TEST: these lights flash and one chime sounds
            this.aural.step(s, pw && !cb(s, 'H8'), this.alarms.words, chime, this.alarms.cancelled); // the manual lists the unit on DC bus 1, but the filmed aircraft sounds with the battery alone: warnings at BATT on, and the fire test before the APU start
            this.gpws.step(s, pw && !cb(s, 'H8'), Math.max(s.get(`L:${LV.dh(1)}`, 'number'), s.get(`L:${LV.dh(2)}`, 'number')), this.alarms.words.length > 0);
            at('ALARM', (c, cw, ch) => ALARMS.forEach(([n, , red], i) => {
                // the flap computer makes its legends flash
                const bw = cw / 10, bh = ch / 4, x = (i % 10) * bw, y = Math.floor(i / 10) * bh, dark = /^(FLAP|ADVANCED)/.test(n) && !flapBit(s) && s.now() % 1000 > 600;
                const l = panel && ((this.alarms.on.includes(i) && !dark) || blink), q = n.split('|');
                c.fillStyle = ng > 0.3 ? '#050506' : '#17191b';
                c.fillRect(x + 2, y + 1.5, bw - 4, bh - 3);
                const unlit = deadFront(red ? '#6a3530' : '#69562f', ng, 0.14);
                q.forEach((o, k) => text(c, o, x + bw / 2, y + bh / 2 + 1 + (k - (q.length - 1) / 2) * 14, l ? (red ? '#ff4a34' : '#ffb63c') : unlit, q.length > 1 ? 14.5 : 18, 'center'));
            }));
            const master = (k, word, lit, c1, c0, bg) => at(k, (c, cw, ch) => {
                const l = pw && (lit || blink), q = l ? '#1a0a06' : deadFront(c0, ng, 0.18);
                c.fillStyle = l ? c1 : deadFront(bg, ng, 0.25);
                c.fillRect(0, 0, cw, ch);
                text(c, 'MASTER', cw / 2, ch * 0.32, q, 27, 'center');
                text(c, word, cw / 2, ch * 0.70, q, 27, 'center');
            });
            master('MW', 'WARNING', mw, '#ff3a24', '#4e2622', '#1c0b0a');
            master('MC', 'CAUTION', mc, '#ffb02c', '#4e3d22', '#1c150a');
        }
        /**
         * RMI: turning compass card. Single bar = ADF 1 or VOR 1, double bar = ADF 2 or VOR 2, chosen on the two switches at the bottom corners; without a
         * signal they park at 3 o'clock. RMI 1 takes its heading from AHRS 2 and RMI 2 from AHRS 1.
         */
        rmi(c, m, pw, side) {
            const s = this.sim, align = A(s, `L:EMB120_AHRS${3 - side}_ALIGN`), bad = !pw || align > 0 || is(s, 'L:EMB120_AHRS_FAIL'), hd = align > 0 ? 360 * (1 - align) : heading(s);
            const turned = (d, f) => { c.save(); c.translate(m, m); c.rotate(rad(d)); f(); c.restore(); };
            for (let d = 0; d < 360; d += 5)
                turned(d - hd, () => { var _a; line(c, 0, -m * 0.90, 0, -m * (d % 10 ? 0.84 : 0.79), WHITE$1, d % 10 ? 1.5 : 2.5); if (d % 30 === 0)
                    text(c, (_a = CARD[d]) !== null && _a !== void 0 ? _a : String(d / 10), 0, -m * 0.66, WHITE$1, 21, 'center'); });
            const brg = (n) => {
                if (!pw)
                    return 90;
                if (A(s, `L:EMB120_RMI${side}_VOR${n}`) > 0)
                    return is(s, `NAV HAS NAV:${n}`) && !is(s, `NAV HAS LOCALIZER:${n}`) ? s.get(`NAV RELATIVE BEARING TO STATION:${n}`, 'degrees') : 90;
                return s.get(`ADF SIGNAL:${n}`, 'number') > 0 && (n > 1 || adfBearing(s)) ? s.get(`ADF RADIAL:${n}`, 'degrees') : 90;
            };
            turned(brg(2), () => { for (const x of [-5, 5])
                line(c, x, m * 0.74, x, -m * 0.58, '#6fbf45', 3); poly(c, [[0, -m * 0.76], [-11, -m * 0.56], [11, -m * 0.56]], '#6fbf45', true); });
            turned(brg(1), () => { line(c, 0, m * 0.76, 0, -m * 0.60, '#ffd23c', 4); poly(c, [[0, -m * 0.78], [-8, -m * 0.60], [8, -m * 0.60]], '#ffd23c', true); });
            poly(c, [[m, m * 0.17], [m - 8, 3], [m + 8, 3]], '#ff6a3a', true);
            circle(c, m, m, 7, '#2a2c30', true);
            for (const n of [1, 2])
                text(c, A(s, `L:EMB120_RMI${side}_VOR${n}`) > 0 ? 'VOR' : 'ADF', n === 1 ? 4 : 2 * m - 4, 2 * m - 10, n === 1 ? '#ffd23c' : '#6fbf45', 15, n === 1 ? 'left' : 'right');
            if (bad) {
                c.fillStyle = C.red;
                c.fillRect(m * 1.28, m * 0.50, 40, 18);
                text(c, 'HDG', m * 1.28 + 20, m * 0.50 + 10, '#fff', 13, 'center');
            }
        }
    }
    /** Two-inch gauges of the overhead, one 256 px cell each, in the order drawn by tools/overhead.mjs. */
    /** EGT against rpm while the APU burns, no load, 15 C: light-up at 10 % rpm, peak near half speed, then back as the airflow grows. The shape is an
     * estimate; the manual only gives the limits (green to 680, maximum 732 C). */
    const EGT = [[10, 200], [30, 540], [50, 640], [70, 600], [90, 470], [96, 400], [110, 390]];
    class ApuEgt {
        constructor() {
            this.t = NaN;
            this.last = 0;
        }
        /** rpm in percent; gen and bleed = load on. Returns degrees Celsius. */
        step(now, rpm, on, gen, bleed, oat) {
            const lit = on && rpm >= 10;
            let goal = oat;
            if (lit) {
                const i = Math.max(1, EGT.findIndex(([r]) => r >= rpm)), [r0, e0] = EGT[i - 1], [r1, e1] = EGT[i], k = clamp$1((rpm - r0) / (r1 - r0), 0, 1), ready = rpm >= 95;
                goal = e0 + (e1 - e0) * k + (oat - 15) + (ready && gen ? 60 : 0) + (ready && bleed ? 120 : 0);
            }
            if (Number.isNaN(this.t))
                this.t = goal; // loaded with the APU already running, or cold
            else
                this.t += (goal - this.t) * (1 - Math.exp(-clamp$1((now - this.last) / 1000, 0, 5) / (lit ? (goal > this.t ? 1.2 : 3) : rpm > 5 ? 20 : 180))); // a stopped APU keeps its heat
            this.last = now;
            return this.t;
        }
    }
    class Overhead {
        constructor(sim) {
            this.sim = sim;
            this.period = 200;
            this.egt = new ApuEgt();
            this.sys = new OverheadSys();
        }
        draw(ctx, w, h) {
            var _a, _b, _c;
            ctx.fillStyle = '#040405';
            ctx.fillRect(0, 0, w, h);
            const s = this.sim;
            this.sys.step(s);
            const on = powered(s, 'emerg1'), ng = night(s);
            const g = (n, i, u) => s.get(`${n}:${i}`, u);
            const cell = (i, f) => { ctx.save(); ctx.translate((i % 4) * 256, Math.floor(i / 4) * 256); f(); ctx.restore(); };
            const G = '#2f9a55', Y = '#d9b12a', R = '#c5322a';
            withLamp(s, LAMPS.warm, (face, _l, glowAmt) => {
                const single = (i, n, u, v, top, minor, major, bands) => cell(i, () => {
                    paintDialFace(ctx, 128, 128, 122, face([8, 9, 10]), glowAmt);
                    const ang = (x) => dialAngle(x, 0, top, -128, 128);
                    for (const [a, b, q] of bands)
                        band(ctx, 128, 128, 112, ang(a), ang(b), q, 12);
                    scale(ctx, 128, 124, ang, 0, top, minor, major, String, 22);
                    if (i) {
                        text(ctx, n, 128, 186, WHITE$1, 19, 'center');
                        text(ctx, u, 128, 206, C.grey, 14, 'center');
                    }
                    else {
                        text(ctx, u, 128, 82, C.grey, 14, 'center');
                        text(ctx, 'BATT TEMP', 128, 102, WHITE$1, 13, 'center');
                        text(ctx, 'TEST', 128, 174, C.grey, 13, 'center');
                    } // its TEST button stands in the lower part of the face
                    hand(ctx, 128, 124, ang(on ? v : 0), 7);
                });
                const twin = (i, u, halves) => cell(i, () => {
                    paintDialFace(ctx, 128, 128, 122, face([8, 9, 10]), glowAmt);
                    halves.forEach((q, j) => {
                        var _a;
                        const sg = j ? 1 : -1, cx = 128 + sg * 26, ang = (x) => sg * dialAngle(x, q.min, q.max, 132, 36);
                        for (const [a, b, col] of q.bands)
                            band(ctx, cx, 128, 94, Math.min(ang(a), ang(b)), Math.max(ang(a), ang(b)), col, 10);
                        for (let k = 0, x = q.min; x <= q.max + 1e-6; x = q.min + ++k * q.minor) {
                            const a = rad(ang(x)), e = (x - q.min) / q.major, big = Math.abs(e - Math.round(e)) < 1e-6, r0 = big ? 80 : 88;
                            line(ctx, cx + Math.sin(a) * 99, 128 - Math.cos(a) * 99, cx + Math.sin(a) * r0, 128 - Math.cos(a) * r0, WHITE$1, big ? 3.5 : 2);
                            if (big)
                                text(ctx, ((_a = q.lab) !== null && _a !== void 0 ? _a : String)(x), cx + Math.sin(a) * 62, 128 - Math.cos(a) * 62, WHITE$1, 17, 'center');
                        }
                        needle(ctx, cx, 128, ang(on ? q.v : q.min), 88, '#efe9cf', 6, 12);
                        circle(ctx, cx, 128, 11, '#2a2c30', true);
                        text(ctx, q.name, 128 + sg * 30, 226, C.grey, 13, 'center');
                    });
                    text(ctx, u, 128, 34, WHITE$1, 18, 'center');
                });
                single(0, 'BATT', '\u00b0C', cb(s, 'G10') ? 0 : this.sys.battTemp(), 85, 5, 20, [[15, 60, G], [60, 70, Y], [70, 85, R]]); // NiCd thermal model [EST]
                meters(s).forEach(([volts, amps], k) => twin(k + 1, 'DC', [{ name: 'VOLTS', v: volts, min: 10, max: 35, minor: 1, major: 5, bands: [[26, 29.5, G]] }, { name: 'AMPS', v: amps / 100, min: 0, max: 6, minor: 0.5, major: 2, bands: [[0, 4, G]] }]));
                // both dead with the APU master OFF, as on the aircraft; bands and limits
                const rpm = s.get('APU PCT RPM', 'percent'), master = s.get('L:EMB120_APU_MASTER', 'number') > 0 && !cb(s, 'C16'), egt = this.egt.step(s.now(), rpm, is(s, 'APU SWITCH'), is(s, 'APU GENERATOR SWITCH:1'), is(s, 'BLEED AIR APU'), s.get('AMBIENT TEMPERATURE', 'celsius'));
                s.setL('EMB120_APU_EGT', Math.round(egt));
                single(3, 'EGT', '\u00b0C X100', master ? Math.max(0, (failing(s, 'APU_EGT') ? 745 : egt) / 100) : 0, 10, 0.5, 2, [[0, 6.8, G], [6.8, 7.32, Y], [7.32, 7.5, R]]);
                single(4, '% RPM', 'APU', master ? rpm : 0, 120, 5, 20, [[96, 104, G], [104, 110, Y], [110, 112, R]]);
                twin(5, 'QTY', ['GREEN', 'BLUE'].map((name, i) => ({ name, v: cb(s, `J${11 + i}`) ? 0 : g('HYDRAULIC RESERVOIR PERCENT', i + 1, 'percent'), min: 0, max: 100, minor: 25, major: 100, bands: [[0, 18.6, Y], [18.6, 100, G]], lab: (x) => (x ? 'F' : 'E') })));
                twin(6, 'PSI X1000', ['GREEN', 'BLUE'].map((name, i) => ({ name, v: cb(s, `J${9 + i}`) ? 0 : hydPsi(s, (i + 1)) / 1000, min: 0, max: 5, minor: 0.5, major: 1, bands: [[1, 2.7, Y], [2.7, 3.1, G], [3.1, 3.7, Y], [3.8, 5, R]] })));
                twin(7, '\u00b0C', ['CKPT', 'CABIN'].map((name, i) => ({ name, v: cb(s, 'C32') ? -40 : this.sys.temps()[i], min: -40, max: 60, minor: 10, major: 20, bands: [] })));
            }, 'ovh');
            // annunciators: faint grey by day so pilots can locate dark caps; dead-front black at night
            const t0 = s.get('L:EMB120_LAMPTEST_T', 'number'), test = t0 > 0 && s.get('E:SIMULATION TIME', 'second') - t0 < 3;
            ctx.fillStyle = '#030304';
            ctx.fillRect(0, CELL.top, w, h - CELL.top);
            // flap computer: bars fill from the bottom, none at 0 deg and all nine at 45; COMD is the lever
            const left = s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees'), right = s.get('TRAILING EDGE FLAPS RIGHT ANGLE', 'degrees'), comd = (_a = [0, 15, 25, 45][Math.round(s.get('FLAPS HANDLE INDEX', 'number'))]) !== null && _a !== void 0 ? _a : 0;
            // computer buttons: BIT lights every bar when it passes; a fault makes the bars flash until CFD is pressed
            const bit = flapBit(s), L = (n) => s.get(`L:EMB120_${n}`, 'number') > 0, fault = Boolean((_c = (_b = RULES.FLP_ASY)[2]) === null || _c === void 0 ? void 0 : _c.call(_b, s)) || L('FLP_CTL_FAULT') || L('FLP_DISAGREE'), dark = bit === 1 || (fault && !L('FLP_CFD') && s.now() % 1000 > 600);
            if (!fault && L('FLP_CFD'))
                s.setL('EMB120_FLP_CFD', 0);
            const lum = (L('FLP_BRT_SET') ? Math.max(0.15, s.get('L:EMB120_FLP_BRT', 'number')) : 1) * (1 - 0.28 * ng);
            const own = L('FLP_OVR_SHOW'), pair = (n) => (own ? [s.get(`L:EMB120_FLP_${n}`, 'number'), s.get(`L:EMB120_FLP_${n}`, 'number')] : [left, right]); // OVERRIDE keeps the true position in the bars
            const unlitBar = deadFront('#8d8a56', ng, 0.10), backBar = deadFront('#6f6c40', ng, 0.08), unlitCap = deadFront('#5f5e58', ng, 0.14);
            [...pair('O'), ...pair('N'), ...pair('I'), comd].forEach((deg, i) => {
                const n = !on || cb(s, 'F26+F27+F28') || (dark && i < 6) ? 0 : bit === 2 ? FLAP_BARS.seg : Math.round((clamp$1(deg, 0, 45) / 45) * FLAP_BARS.seg);
                dotBar(ctx, FLAP_BARS.x + i * FLAP_BARS.w, FLAP_BARS.y, FLAP_BARS.w, FLAP_BARS.h, FLAP_BARS.seg, n, unlitBar, backBar, lum);
            });
            ctx.globalAlpha = 1;
            OVH_LIGHTS.forEach((id, i) => {
                const [t, col, rule] = RULES[id], lit = on && ((test && !/^APU_(FIRE|DET|BTL|ABLE)$/.test(id)) || Boolean(rule === null || rule === void 0 ? void 0 : rule(s))); // ALARM TEST leaves out the fire panels, flap bars, gear, autopilot and back-up battery lights
                const x = (i % CELL.cols) * CELL.w, y = CELL.top + Math.floor(i / CELL.cols) * CELL.h, l = t.split('|'), size = Math.min(19, 150 / Math.max(...l.map((q) => q.length)));
                ctx.save();
                ctx.globalAlpha = lit ? brightness(s) : 1;
                if (lit) {
                    ctx.fillStyle = '#1c1a14';
                    ctx.fillRect(x, y, CELL.w, CELL.h);
                    ctx.save();
                    ctx.globalAlpha *= 0.30;
                    ctx.fillStyle = col;
                    ctx.fillRect(x + 3, y + 3, CELL.w - 6, CELL.h - 6);
                    ctx.restore();
                }
                l.forEach((q, k) => text(ctx, q, x + CELL.w / 2, y + CELL.h / 2 + (k - (l.length - 1) / 2) * 20, lit ? col : unlitCap, id.startsWith('PMP') ? 17 : size, 'center'));
                ctx.restore();
            });
        }
    }

    /** Common face of a 3-inch round instrument (256 x 256). */
    function face(ctx, w, h, dial, glowAmt = 0) {
        ctx.fillStyle = '#050506';
        ctx.fillRect(0, 0, w, h);
        const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 6;
        paintDialFace(ctx, cx, cy, r, dial, glowAmt);
        circle(ctx, cx, cy, r, '#2c2e32', false, 3.5);
        return [cx, cy, r];
    }
    const lit = (s, side, lamp, f) => withLamp(s, lamp, (dialFn, _lit, glowAmt) => f(dialFn([6, 6, 7]), glowAmt), side === 2 ? 2 : 1);
    /** Servo instrument without its breaker: red OFF flag. */
    const offFlag = (ctx, cx, cy) => { ctx.fillStyle = C.red; ctx.fillRect(cx + 18, cy - 34, 44, 20); text(ctx, 'OFF', cx + 40, cy - 24, C.white, 15, 'center'); };
    /** Small triangular bug pointing inward on the dial rim at angle `deg`. */
    function rimBug(ctx, cx, cy, r, deg, col) {
        const a = rad(deg);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, -(r - 18));
        ctx.lineTo(-7, -(r - 2));
        ctx.lineTo(7, -(r - 2));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    /** Airspeed indicator: 40-300 kt over 330 deg, dynamic VMO/MMO barber pole (250 kt below 8,000 ft, 272 kt / M 0.52 above), flap white arc 87-135 kt, interactive IAS bug. */
    class Asi {
        constructor(sim, side = 1) {
            this.sim = sim;
            this.side = side;
        }
        draw(ctx, w, h) { lit(this.sim, this.side, this.side === 2 ? LAMPS.asi2 : LAMPS.asi1, (dial, g) => this.paint(ctx, w, h, dial, g)); }
        paint(ctx, w, h, dial, glowAmt) {
            const [cx, cy, r] = face(ctx, w, h, dial, glowAmt);
            // non-linear: 40-160 kt over the first 200 deg, 160-300 over the rest (the usual turboprop ASI layout)
            const ang = (v) => (v <= 160 ? dialAngle(v, 40, 160, 15, 215) : dialAngle(v, 160, 300, 215, 345));
            const rawVmo = this.sim.get('AIRSPEED BARBER POLE', 'knots');
            const vmo = Math.min(vmoAt(this.sim), rawVmo > 140 ? clamp$1(rawVmo, 160, 272) : 272);
            const off = cb(this.sim, `F${20 + this.side}`), ias = off ? 0 : this.sim.get('AIRSPEED INDICATED', 'knots');
            const mach = this.sim.get('AIRSPEED MACH', 'mach');
            const spdBug = this.sim.get('AUTOPILOT AIRSPEED HOLD VAR', 'knots');
            band(ctx, cx, cy, r - 14, ang(87), ang(135), C.white, 6);
            band(ctx, cx, cy, r - 6, ang(112), ang(vmo), C.green, 6);
            for (let v = 40; v <= 300; v += 10) {
                const a = rad(ang(v)), l = v % 20 === 0 ? 16 : 9;
                line(ctx, cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2), cx + Math.sin(a) * (r - 2 - l), cy - Math.cos(a) * (r - 2 - l), C.white, 2);
                if (v % 40 === 0 && v <= 240)
                    text(ctx, String(v), cx + Math.sin(a) * (r - 38), cy - Math.cos(a) * (r - 38), C.white, 17, 'center');
            }
            text(ctx, 'KNOTS', cx, cy + 36, C.white, 14, 'center');
            if (mach >= 0.25) {
                ctx.fillStyle = '#000';
                ctx.fillRect(cx - 34, cy + 50, 68, 22);
                text(ctx, `M.${Math.round(mach * 100).toString().padStart(2, '0')}`, cx, cy + 61, C.cyan, 14, 'center');
            }
            if (spdBug >= 40 && spdBug <= 300)
                rimBug(ctx, cx, cy, r, ang(spdBug), C.cyan);
            // Dynamic VMO / MMO barber pole (red/white striped)
            const va = ang(vmo);
            for (let k = 0; k < 6; k++)
                needle(ctx, cx, cy, va, r - 8 - k * 14, k % 2 ? C.white : C.red, 5, -(r - 8 - (k + 1) * 14));
            needle(ctx, cx, cy, ang(clamp$1(ias, 40, 300)), r - 12, ias > vmo ? C.red : C.white, 5, 18);
            if (off)
                offFlag(ctx, cx, cy);
            circle(ctx, cx, cy, 9, '#333', true);
        }
        wheel(_x, _y, dir) {
            this.sim.key(dir > 0 ? 'AP_SPD_VAR_INC' : 'AP_SPD_VAR_DEC');
        }
    }
    /** Altimeter: one needle per 1,000 ft, digital counter, selected altitude bug, interactive baro setting (wheel = QNH, click = STD 1013 hPa). */
    class Alt {
        constructor(sim, side) {
            this.sim = sim;
            this.side = side;
            this.held = 0;
        }
        draw(ctx, w, h) { lit(this.sim, this.side, this.side === 2 ? LAMPS.alt2 : LAMPS.alt1, (dial, g) => this.paint(ctx, w, h, dial, g)); }
        paint(ctx, w, h, dial, glowAmt) {
            const [cx, cy, r] = face(ctx, w, h, dial, glowAmt);
            const altSide = this.sim.get(`INDICATED ALTITUDE:${this.side}`, 'feet');
            const off = cb(this.sim, `H${28 + this.side}`), alt = off ? this.held : (altSide !== 0 ? altSide : this.sim.get('INDICATED ALTITUDE', 'feet'));
            this.held = alt; // without power it stays where it was
            const altSel = preselected(this.sim);
            for (let k = 0; k < 50; k++) {
                const a = rad(k * 7.2), l = k % 5 === 0 ? 16 : 8;
                line(ctx, cx + Math.sin(a) * (r - 2), cy - Math.cos(a) * (r - 2), cx + Math.sin(a) * (r - 2 - l), cy - Math.cos(a) * (r - 2 - l), C.white, 2);
                if (k % 5 === 0)
                    text(ctx, String(k / 5), cx + Math.sin(a) * (r - 32), cy - Math.cos(a) * (r - 32), C.white, 20, 'center');
            }
            if (altSel > 0)
                rimBug(ctx, cx, cy, r, ((altSel % 1000) / 1000) * 360, C.cyan);
            ctx.fillStyle = '#000';
            ctx.fillRect(cx - 62, cy - 52, 124, 34);
            ctx.strokeStyle = '#666';
            ctx.lineWidth = 2;
            ctx.strokeRect(cx - 62, cy - 52, 124, 34);
            const a100 = Math.round(Math.abs(alt) / 20) * 20;
            text(ctx, `${alt < 0 ? '-' : ''}${Math.floor(a100 / 1000)}`, cx - 8, cy - 35, C.white, 26, 'right');
            text(ctx, String(a100 % 1000).padStart(3, '0'), cx - 4, cy - 35, C.white, 20, 'left');
            const hpaRaw = this.sim.get(`KOHLSMAN SETTING MB:${this.side}`, 'millibars') || this.sim.get('KOHLSMAN SETTING MB', 'millibars') || 1013.25;
            const inhgRaw = this.sim.get(`KOHLSMAN SETTING HG:${this.side}`, 'inHg') || this.sim.get('KOHLSMAN SETTING HG', 'inHg') || (hpaRaw / 33.8639);
            const isStd = Math.abs(hpaRaw - 1013.25) < 0.6;
            ctx.fillStyle = '#000';
            ctx.fillRect(cx - 50, cy + 30, 100, 44);
            text(ctx, isStd ? 'STD 1013' : hpaRaw.toFixed(0), cx, cy + 42, isStd ? C.green : C.white, 15, 'center');
            text(ctx, inhgRaw.toFixed(2), cx, cy + 62, C.white, 16, 'center');
            needle(ctx, cx, cy, ((((alt % 1000) + 1000) % 1000) / 1000) * 360, r - 14, C.white, 6, 20);
            if (off)
                offFlag(ctx, cx, cy);
            circle(ctx, cx, cy, 9, '#333', true);
        }
        wheel(_x, _y, dir) {
            this.sim.key(dir > 0 ? 'KOHLSMAN_INC' : 'KOHLSMAN_DEC', this.side);
        }
        click() {
            const hpa = this.sim.get(`KOHLSMAN SETTING MB:${this.side}`, 'millibars') || this.sim.get('KOHLSMAN SETTING MB', 'millibars') || 1013.25;
            if (Math.abs(hpa - 1013.25) < 0.6)
                this.sim.key('BAROMETRIC');
            else
                this.sim.key('KOHLSMAN_SET', 16212); // 1013.25 hPa * 16 = 16212 (MSFS standard pressure)
        }
    }

    /** The FMC's route and its unread message, written by units/fmc.ts: the points from the active one on, the path with its turns, leg by leg (both empty without a route), and the MSG annunciator of the EHSI. */
    const fmc = { pts: [], path: [], msg: false };
    /** From, TO and up to four more points of the active flight plan; the later ones only while the FMC flies to the same TO point as the sim's GPS. */
    function waypoints(sim) {
        if (sim.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') <= 0)
            return { from: null, to: [] };
        const g = (n) => ({ ident: sim.getString(`GPS WP ${n} ID`), lat: sim.get(`GPS WP ${n} LAT`, 'degrees'), lon: sim.get(`GPS WP ${n} LON`, 'degrees') });
        const to = g('NEXT'), from = g('PREV'), k = fmc.path.length ? 0 : fmc.pts.findIndex((p) => p.ident === to.ident);
        return { from: from.lat || from.lon ? from : null, to: [to, ...(k >= 0 ? fmc.pts.slice(k + 1, k + 5) : [])] };
    }
    /** Place of a point on the map (flat earth, good for the ranges of the screens). */
    const place = (sim, p) => placer(sim)(p);
    /** The same for many points at once. */
    function placer(sim) {
        const lat = sim.get('PLANE LATITUDE', 'degrees'), lon = sim.get('PLANE LONGITUDE', 'degrees'), a = rad(sim.get('PLANE HEADING DEGREES TRUE', 'degrees'));
        const k = 60 * Math.cos(rad(lat)), ca = Math.cos(a), sa = Math.sin(a);
        return (p) => { const e = (p.lon - lon) * k, n = (p.lat - lat) * 60; return [e * ca - n * sa, e * sa + n * ca]; };
    }
    /** Symbols by sensor: octagon VOR, star VLF / LRN, cross ADF, runway LOC. */
    function symbol(c, kind, x, y, r, col, fill = false) {
        if (kind === 'VOR')
            poly(c, Array.from({ length: 8 }, (_, i) => [x + r * Math.sin(rad(22.5 + i * 45)), y - r * Math.cos(rad(22.5 + i * 45))]), col, fill);
        else if (kind === 'LOC')
            poly(c, [[x - r, y + r * 0.7], [x + r, y + r * 0.7], [x + r * 0.6, y - r * 0.7], [x - r * 0.6, y - r * 0.7]], col, fill);
        else {
            const q = r * (kind === 'ADF' ? 0.28 : 0.34), t = kind === 'ADF' ? q : 0.5;
            poly(c, [[x - t, y - r], [x + t, y - r], [x + q, y - q], [x + r, y - t], [x + r, y + t], [x + q, y + q], [x + t, y + r], [x - t, y + r], [x - q, y + q], [x - r, y + t], [x - r, y - t], [x - q, y - q]], col, fill || kind === 'ADF');
        }
    }
    const inside = (g, x, y) => Math.hypot(x, y) <= g.nm && y > 0 && Math.abs(Math.atan2(x, y)) <= rad(g.half);
    function arrow(c, x, y, dx, dy, col) {
        const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
        poly(c, [[x + ux * 9, y + uy * 9], [x - ux * 7 - uy * 7, y - uy * 7 + ux * 7], [x - ux * 7 + uy * 7, y - uy * 7 - ux * 7]], col);
    }
    /**
     * One navigation source as a picture. VOR: octagon where it is, ident beside it, the course line solid to the station and dashed beyond; out of the picture, an arrow on the line
     * towards it, with the ident. LRN: stars joined by the track, or the same arrow. Nothing for a localizer.
     */
    function drawSource(c, sim, n, g, hdg, col, dashed = false) {
        if (!n.valid || n.kind === 'LOC')
            return;
        const k = g.r / g.nm, X = (x) => g.cx + x * k, Y = (y) => g.cy - y * k, far = 3 * g.nm;
        c.save();
        c.beginPath();
        c.moveTo(g.cx, g.cy + 40);
        c.arc(g.cx, g.cy, g.r - 20, rad(-90 - g.half - 12), rad(-90 + g.half + 12));
        c.closePath();
        c.clip();
        if (n.kind === 'VOR') {
            if (n.rel === null) {
                c.restore();
                return;
            }
            const a = rad(angDiff(n.course, hdg)), ux = Math.sin(a), uy = Math.cos(a), b = rad(n.rel), d = n.dme >= 0 ? n.dme : far; // no DME: only the direction is known
            const x = d * Math.sin(b), y = d * Math.cos(b), shown = n.dme >= 0 && inside(g, x, y);
            if (dashed)
                dash(c, [8, 6]);
            line(c, X(x), Y(y), X(x - ux * 2 * far), Y(y - uy * 2 * far), col, 2);
            dash(c, [8, 6]);
            line(c, X(x), Y(y), X(x + ux * 2 * far), Y(y + uy * 2 * far), col, 2);
            dash(c, []);
            if (shown) {
                symbol(c, 'VOR', X(x), Y(y), 9, col);
                text(c, n.ident, X(x) + (x > 0 ? -14 : 14), Y(y), col, 16, x > 0 ? 'right' : 'left');
            }
            else { // the point of the line abeam the aircraft, and from there towards the station
                const t = -(x * ux + y * uy), px = x + ux * t, py = y + uy * t, sgn = t < 0 ? 1 : -1, m = 0.4 * g.nm, ax = px + ux * sgn * m, ay = py + uy * sgn * m;
                if (inside(g, ax, ay)) {
                    arrow(c, X(ax), Y(ay), ux * sgn, -uy * sgn, col);
                    text(c, n.ident, X(ax) + 12, Y(ay) + 10, col, 16);
                }
            }
        }
        else {
            const w = waypoints(sim), P = w.to.map((p) => place(sim, p)), f = w.from ? place(sim, w.from) : [0, 0];
            if (dashed)
                dash(c, [8, 6]);
            if (fmc.path.length) {
                const at = placer(sim);
                c.strokeStyle = col;
                c.lineWidth = 2;
                c.beginPath();
                for (const L of fmc.path)
                    L.forEach((p, i) => { const [x, y] = at(p); if (i)
                        c.lineTo(X(x), Y(y));
                    else
                        c.moveTo(X(x), Y(y)); });
                c.stroke();
            } // the FMC's path, turns and arcs included
            else {
                let q = f;
                for (const p of P) {
                    line(c, X(q[0]), Y(q[1]), X(p[0]), Y(p[1]), col, 2);
                    q = p;
                }
            }
            dash(c, []);
            if (w.from && inside(g, f[0], f[1]))
                symbol(c, 'LRN', X(f[0]), Y(f[1]), 10, col);
            const near = sim.get('GROUND VELOCITY', 'knots') > 30 && (n.dme / sim.get('GROUND VELOCITY', 'knots')) * 3600 < 60; // waypoint alert: the TO star flashes for the last minute [time EST]
            P.forEach((p, i) => { if (inside(g, p[0], p[1]) && (i || !near || sim.now() % 800 < 500)) {
                symbol(c, 'LRN', X(p[0]), Y(p[1]), 10, col);
                text(c, w.to[i].ident, X(p[0]) + 13, Y(p[1]) - 9, col, 15);
            } });
            if (P.length && !inside(g, P[0][0], P[0][1])) {
                const [x, y] = P[0], l = Math.hypot(x, y) || 1, ax = (x / l) * 0.45 * g.nm, ay = (y / l) * 0.45 * g.nm;
                if (ay > 0) {
                    arrow(c, X(ax), Y(ay), x, -y, col);
                    text(c, w.to[0].ident, X(ax) + 12, Y(ay) + 10, col, 15);
                }
            }
        }
        c.restore();
    }
    /** Compass sector of +-half degrees: a mark every five, letters and numbers every thirty. */
    function sector(c, cx, cy, r, hdg, half, size = 20, rose = false) {
        var _a;
        for (let d = 0; d < 360; d += 5) {
            const rel = angDiff(d, hdg);
            if (Math.abs(rel) > half)
                continue;
            const s = Math.sin(rad(rel)), q = Math.cos(rad(rel)), l = (d % 10 === 0 ? (rose ? 0.95 : 0.8) : rose ? 0.6 : 0.45) * size;
            line(c, cx + s * r, cy - q * r, cx + s * (r - l), cy - q * (r - l), C.white, 2);
            if (d % 30 === 0) {
                c.save();
                c.translate(cx + s * (r - 1.6 * size), cy - q * (r - 1.6 * size));
                c.rotate(rad(rel));
                text(c, (_a = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[d]) !== null && _a !== void 0 ? _a : String(d / 10), 0, 0, C.white, size, 'center');
                c.restore();
            }
        }
    }
    /** Selected heading: two open rectangles side by side on the edge of the card. */
    function bug(c, cx, cy, r, rel, k = 1) {
        c.save();
        c.translate(cx, cy);
        c.rotate(rad(rel));
        c.strokeStyle = C.magenta;
        c.lineWidth = 2.6 * k;
        for (const x of [-13, 3])
            c.strokeRect(x * k, -r - 11 * k, 10 * k, 9 * k);
        c.restore();
    }
    /** Aircraft of the EHSI and the MFD: a cross with its tail. */
    function plane(c, x, y) { line(c, x, y - 20, x, y + 26, C.white, 3); line(c, x - 22, y - 2, x + 22, y - 2, C.white, 3); line(c, x - 9, y + 20, x + 9, y + 20, C.white, 3); }
    /** The smaller aircraft in the middle of the full rose. */
    function planeHsi(c, x, y) { line(c, x, y - 11, x, y + 24, C.white, 2.5); line(c, x - 17, y + 2, x + 17, y + 2, C.white, 2.5); line(c, x - 8, y + 18, x + 8, y + 18, C.white, 2.5); }
    /** Marks around the full rose that stay put: triangles every 45 deg, strokes at 90, 180 and 270. */
    function marks(c, cx, cy, r) {
        for (const a of [45, 90, 135, 180, 225, 270, 315]) {
            c.save();
            c.translate(cx, cy);
            c.rotate(rad(a));
            if (a % 90)
                poly(c, [[0, -r - 4], [-5.5, -r - 14], [5.5, -r - 14]], C.white, false, 2);
            else
                line(c, 0, -r - 5, 0, -r - (a === 180 ? 13 : 19), C.white, 2);
            c.restore();
        }
    }
    /** Range arc half way out, +-60 deg. */
    function ring(c, cx, cy, r, col, dashed) { if (dashed)
        dash(c, [8, 8]); c.strokeStyle = col; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, rad(-150), rad(-30)); c.stroke(); dash(c, []); }
    const dotRound = (c, x, y) => { c.strokeStyle = C.white; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 4.5, 0, 7); c.stroke(); }; // EADI
    const dot = (c, x, y) => { c.strokeStyle = C.white; c.lineWidth = 2; c.strokeRect(x - 4, y - 4, 8, 8); }; // small open squares on the real tube

    /**
     * Collins EADI of the EFIS-86, 512 x 400: sphere with pitch and roll scales, yellow airplane, magenta command bars, speed command at the left, glide slope at the right, lateral deviation
     * below with the symbol of its sensor (the runway grows from 200 ft down), radio altitude, DH and markers. The modes of the autopilot are on the flight control panels, not here. paint() with composite
     * adds the lower part of an HSI, on whichever tube COMPOSITE MODE chooses. The slip trapezoid under the roll pointer is kept because the ball under the tube does not move in our cockpit.
     */
    class Eadi {
        constructor(sim, side) {
            this.sim = sim;
            this.side = side;
            this.attCmp = new Caution();
            this.locCmp = new Caution();
            this.gsCmp = new Caution();
            this.dhAt = 0; // when the aircraft came down to the decision height
            this.tube = new Tube(sim, side, 'EADI');
            this.flags = new Flags(sim);
        }
        draw(ctx, w, h) { if (this.tube.begin(ctx, w, h))
            this.paint(ctx, w, h, this.sim.get(`L:${LV.composite(this.side)}`, 'number') === 1); }
        paint(ctx, w, h, composite) {
            const s = this.sim, side = this.side, F = this.flags, slow = s.now() % 800 < 500, cx = w / 2, cy = h / 2 + 6, PX = 5.2; // pixels per degree of pitch
            const bad = !ahrsOk(s, attSource(s, side)), att = attitude(s), n = nav(s, side), dcp = dcpOk(s, side);
            // ---- sphere: fills the raster; gone with the attitude ----
            if (!bad) {
                const hx = w / 2 - 8, hy = h / 2 - 8, ch = 10, cyw = h / 2;
                ctx.save();
                ctx.beginPath();
                [[cx - hx + ch, cyw - hy], [cx + hx - ch, cyw - hy], [cx + hx, cyw - hy + ch], [cx + hx, cyw + hy - ch], [cx + hx - ch, cyw + hy], [cx - hx + ch, cyw + hy], [cx - hx, cyw + hy - ch], [cx - hx, cyw - hy + ch]].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
                ctx.closePath();
                ctx.clip();
                ctx.translate(cx, cy);
                ctx.rotate(-rad(att.roll));
                ctx.translate(0, att.pitch * PX);
                ctx.fillStyle = C.sky;
                ctx.fillRect(-600, -1200, 1200, 1200);
                ctx.fillStyle = C.ground;
                ctx.fillRect(-600, 0, 1200, 1200);
                line(ctx, -600, 0, 600, 0, C.white, 2);
                for (let p = -90; p <= 90; p += 2.5) {
                    if (p === 0 || Math.abs(p - att.pitch) > 21)
                        continue;
                    const y = -p * PX, lw = p % 10 === 0 ? 50 : p % 5 === 0 ? 28 : 12;
                    line(ctx, -lw, y, lw, y, C.white, 2);
                    if (p % 10 === 0)
                        for (const q of [-1, 1])
                            text(ctx, String(Math.abs(p)), q * (lw + 20), y, C.white, 16, 'center');
                }
                ctx.restore();
                const R = 132; // roll scale (fixed) and pointer
                for (const a of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) {
                    const l = Math.abs(a) % 30 === 0 ? 16 : 9, u = Math.sin(rad(a)), v = Math.cos(rad(a)), x0 = cx + u * R, y0 = cy - v * R, x1 = cx + u * (R + l), y1 = cy - v * (R + l);
                    if (Math.abs(a) === 45)
                        poly(ctx, [[x1, y1], [x0 - 4, y0], [x0 + 4, y0]], C.white, true);
                    else
                        line(ctx, x0, y0, x1, y1, C.white, 2);
                }
                poly(ctx, [[cx, cy - R], [cx - 9, cy - R - 14], [cx + 9, cy - R - 14]], C.white);
                turned(ctx, cx, cy, -att.roll, () => { poly(ctx, [[0, -R + 1], [-9, -R + 15], [9, -R + 15]], C.yellow, true); const q = clamp$1(att.slip, -1, 1) * 18; poly(ctx, [[q - 11, -R + 18], [q + 11, -R + 18], [q + 13, -R + 23], [q - 13, -R + 23]], C.white, true); });
            }
            // ---- command bars: with a lateral mode, within 15 deg of pitch ----
            const m = apModes(s), fdBad = !fgcOk(s, side);
            if (!F.put(ctx, 'FD', m.fd && fdBad, 118, 66) && m.fd && m.lat && !bad) {
                const p = clamp$1(-s.get('AUTOPILOT FLIGHT DIRECTOR PITCH', 'degrees'), -15, 15), r = -s.get('AUTOPILOT FLIGHT DIRECTOR BANK', 'degrees');
                ctx.save();
                ctx.translate(cx, cy - clamp$1((p - att.pitch) * PX, -120, 120));
                ctx.rotate(rad(clamp$1(r - att.roll, -40, 40)));
                for (const q of [-1, 1])
                    poly(ctx, [[0, 0], [q * 95, 30], [q * 95, 40], [q * 18, 14]], C.magenta, true);
                ctx.restore();
            }
            for (const q of [-1, 1]) {
                poly(ctx, [[cx, cy], [cx + q * 100, cy + 34], [cx + q * 100, cy + 26], [cx + q * 14, cy + 8]], C.yellow, true);
                ctx.fillStyle = C.yellow;
                ctx.fillRect(cx + q * 150 - (q < 0 ? 26 : 0), cy - 3, 26, 6);
            }
            poly(ctx, [[cx - 6, cy], [cx + 6, cy], [cx, cy - 6]], C.yellow, true);
            F.put(ctx, 'ATT', bad, cx, cy - 40, 20);
            // ---- glide slope: only on an ILS frequency and not on the back course ----
            const gx = w - 40;
            if (n.loc && n.valid && !n.bc) {
                for (const d of [-2, -1, 1, 2])
                    dotRound(ctx, gx, cy - d * 34);
                line(ctx, gx - 12, cy, gx + 12, cy, C.white, 2);
                const far = cat(s, 'EXGS', side), y = cy - clamp$1(n.gsDev, -2.4, 2.4) * 34;
                if (!F.put(ctx, 'GS', !n.gs, gx, cy - 92) && (!far || slow))
                    poly(ctx, [[gx - 8, y], [gx + 12, y - 10], [gx + 12, y + 10]], far ? C.amber : n.color, true);
                if (this.gsCmp.show(s, cat(s, 'GSCMP', side)))
                    boxed(ctx, 'GS', gx - 34, cy + 24, C.amber);
            }
            else
                F.show('GS', false);
            // ---- radio altitude and DH ----
            const ra = radioAlt(s, side, cb(s, 'H27')), dh = dcp ? s.get(`L:${LV.dh(side)}`, 'number') : 0, inRange = ra !== null && ra < 2500;
            if (!F.put(ctx, 'RA', ra === null, w - 110, 34, 18) && inRange) {
                const q = ra < 1000 ? 10 : 50;
                text(ctx, String(Math.max(0, Math.round(ra / q) * q)), w - 84, 34, C.green, 24, 'right');
            }
            if (dh > 0 && (inRange || s.get(`L:${LV.dhPull(side)}`, 'number') > 0) && !(ra !== null && ra <= dh + 50 && ra > dh && !slow)) {
                text(ctx, 'DH', w - 50, h - 76, C.cyan, 16, 'center');
                text(ctx, String(dh), w - 50, h - 54, C.cyan, 20, 'center');
            }
            const low = dh > 0 && ra !== null && ra <= dh && ra > 5 && (s.get('SIM ON GROUND', 'bool') <= 0 || ra === 50); // flashes for 5 s, then steady, out at 5 ft
            if (!low)
                this.dhAt = 0;
            else if (!this.dhAt)
                this.dhAt = s.now();
            if (low && (s.now() - this.dhAt > 5000 || slow))
                text(ctx, 'DH', cx - 112, cy - 52, C.yellow, 26, 'center');
            // ---- lateral deviation: its outer dots are the inner ones of the EHSI ----
            const ly = h - 48, far = cat(s, 'EXLOC', side), dx = clamp$1(n.dev * 2, -2.4, 2.4) * 44;
            if (composite)
                this.hsi(ctx, w, h);
            else {
                for (const d of [-2, -1, 1, 2])
                    dotRound(ctx, cx + d * 44, ly);
                line(ctx, cx, ly - 12, cx, ly + 12, C.white, 2);
                if (!F.put(ctx, n.kind, !n.valid, cx, h - 20) && (!far || slow)) {
                    if (n.loc) {
                        const up = ra === null || ra >= 200 ? 0 : 1 - Math.max(0, ra) / 200, a = 15 + 75 * up, b = 14 + 26 * up, top = ly - 7 - (ly - 7 - (cy + 34)) * up, x = cx + dx, col = far ? C.amber : n.color;
                        poly(ctx, [[x - a, top + b], [x + a, top + b], [x + a * 0.6, top], [x - a * 0.6, top]], col, false, 3);
                        if (up)
                            line(ctx, x, top + b, x, ly + 8, col, 2);
                    }
                    else
                        symbol(ctx, n.kind, cx + dx, ly, 10, n.color, true);
                }
            }
            if (this.locCmp.show(s, cat(s, 'LOCCMP', side)))
                boxed(ctx, 'LOC', cx, cy + 62, C.amber);
            // ---- speed command: from the angle of attack against 1.3 Vs, 7 deg [EST] ----
            const fx = 40;
            if (!F.put(ctx, 'SPD', cb(s, 'D27+D28') || s.get('L:EMB120_ADC_FAIL', 'bool') > 0, fx + 4, cy)) {
                text(ctx, 'F', fx, cy - 84, C.white, 16, 'center');
                text(ctx, 'S', fx, cy + 84, C.white, 16, 'center');
                for (const d of [-1, 1])
                    dotRound(ctx, fx, cy - d * 40);
                line(ctx, fx - 9, cy, fx + 9, cy, C.yellow, 3);
                const v = s.get('L:EMB120_STALL_TEST', 'number') >= 2 ? 2 : clamp$1((s.get('INCIDENCE ALPHA', 'degrees') - 7) / 3, -2, 2);
                poly(ctx, [[fx, cy + v * 34 - 9], [fx + 9, cy + v * 34], [fx, cy + v * 34 + 9], [fx - 9, cy + v * 34]], C.green, false, 3); // the stall warning test sends it to SLOW
            }
            // ---- markers: outer cyan, middle yellow, airway or inner a white empty box ----
            const mk = s.get('MARKER BEACON STATE', 'number');
            if (mk > 0) {
                const col = mk === 1 ? C.cyan : mk === 2 ? C.yellow : C.white;
                ctx.strokeStyle = col;
                ctx.lineWidth = 2;
                ctx.strokeRect(cx + 90, cy - 66, 46, 28);
                if (mk < 3)
                    text(ctx, mk === 1 ? 'OM' : 'MM', cx + 113, cy - 51, col, 20, 'center');
            }
            // ---- comparators, sources, bus and control panel flags ----
            const d = attMismatch(s);
            if (this.attCmp.show(s, d > 0)) {
                if (d !== 2)
                    boxed(ctx, 'PIT', 108, h - 96, C.yellow);
                if (d >= 2)
                    boxed(ctx, 'ROL', 108, h - 70, C.yellow);
            }
            const note = attNote(s, side);
            if (note)
                text(ctx, note, w - 130, h - 92, C.yellow, 16, 'center');
            F.put(ctx, 'XDTA', s.get('L:EMB120_XDATA_FAIL', 'number') > 0, 108, h - 24);
            F.put(ctx, 'DCP', !dcp, w - 52, h - 24);
        }
        /** Lower part of the composite format: a piece of the compass card with the selected heading, the source, its deviation and TO/FROM. */
        hsi(c, w, h) {
            const s = this.sim, side = this.side, F = this.flags, cx = w / 2, cy = h - 34, R = 104, src = hdgSource(s, side), a = aligning(s, src), hdg = a > 0 ? 360 * (1 - a) : heading(s), n = nav(s, side), rel = angDiff(n.course, hdg);
            c.fillStyle = C.black;
            c.beginPath();
            c.moveTo(cx, cy + 26);
            c.arc(cx, cy, R + 14, rad(-90 - 52), rad(-90 + 52));
            c.closePath();
            c.fill();
            sector(c, cx, cy, R, hdg, 44, 16);
            {
                const b = angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg);
                if (Math.abs(b) <= 44)
                    bug(c, cx, cy, R, b, 0.7);
            }
            if (!F.put(c, 'HDG', !ahrsOk(s, src), cx, cy - R - 8))
                poly(c, [[cx, cy - R], [cx - 6, cy - R - 12], [cx + 6, cy - R - 12]], C.white, true);
            turned(c, cx, cy, rel, () => {
                for (const d of [-2, -1, 1, 2])
                    circle(c, d * 24, 0, 4, C.white);
                if (Math.abs(rel) <= 44) {
                    line(c, 0, -R + 28, 0, -R + 42, n.color, 3);
                    poly(c, [[0, -R + 18], [-6, -R + 30], [6, -R + 30]], n.color, true);
                }
                if (n.valid) {
                    const x = clamp$1(n.dev, -2.4, 2.4) * 24;
                    line(c, x, -56, x, 14, n.color, 3);
                    if (n.toFrom)
                        poly(c, n.toFrom === 1 ? [[0, -34], [-7, -22], [7, -22]] : [[0, 12], [-7, 0], [7, 0]], n.color, true);
                }
            });
            const x = cx - 122;
            if (n.valid) {
                column(c, n.label, x, h - 104, n.color);
                F.show('NAV', false);
            }
            else if (F.show('NAV', true))
                column(c, n.label, x, h - 104, C.red, 16, true);
            const note = hdgNote(s, side);
            if (note)
                text(c, note, w - 130, h - 112, C.yellow, 16, 'center');
        }
    }

    /** Sources offered by the menus of the DCP: active and preselected course, bearing pointer. */
    const CRS_MENU = (s, side) => [0, 1, 2].map((k) => nav(s, side, k).label);
    /**
     * Collins EHSI of the EFIS-86, 512 x 400: HSI (full rose), ARC (sector of 40 deg to each side with the range arc, and the weather with RDR) and MAP (the same with the
     * sources drawn as pictures). Sources stand at the left, active above preselected; the CRS ACT, CRS PRE and BRG menus open beside them. With COMPOSITE at EHSI it shows the attitude picture.
     */
    class Ehsi {
        constructor(sim, side) {
            this.sim = sim;
            this.side = side;
            this.wx = null;
            this.hdgCmp = new Caution();
            this.locCmp = new Caution();
            this.gsCmp = new Caution();
            this.lin = '';
            this.linAt = 0;
            this.tube = new Tube(sim, side, 'EHSI');
            this.flags = new Flags(sim);
            this.comp = new Eadi(sim, side);
        }
        draw(ctx, w, h) {
            this.wx = null;
            const s = this.sim, side = this.side;
            if (!this.tube.begin(ctx, w, h))
                return;
            if (s.get(`L:${LV.composite(side)}`, 'number') === 2) {
                this.comp.paint(ctx, w, h, true);
                return;
            }
            const L = (n) => s.get(`L:${n}`, 'number'), F = this.flags, slow = s.now() % 800 < 500;
            const src = hdgSource(s, side), align = aligning(s, src), hdgBad = !ahrsOk(s, src), hdg = align > 0 ? 360 * (1 - align) : heading(s), n = nav(s, side), dcp = dcpOk(s, side);
            const fmt = clamp$1(L(LV.ehsiFormat(side)), 0, 2), arc = fmt >= 1, map = fmt === 2, cx = w / 2, cy = arc ? 336 : 215, R = arc ? 286 : 146;
            const act = L(LV.navSource(side)), preSel = L(LV.crsPre(side)) - 1, pre = preSel >= 0 && preSel !== act ? nav(s, side, preSel) : null, brg = bearing(s, side);
            const dv = arc ? 32 : 36, DEV = 76, rel = angDiff(n.course, hdg), seen = (a) => !arc || Math.abs(a) <= 40;
            // ---- weather and range arc ----
            const g = { cx, cy, r: R, nm: RANGES[clamp$1(L(LV.ehsiRange(side)), 0, RANGES.length - 1)], half: 40 };
            if (arc) {
                const rdr = L(LV.ehsiRdr(side)) > 0, on = radarMode(s) !== 'OFF';
                if (rdr) {
                    g.nm = on ? wxRange(s) : 300;
                    this.wx = openSector(ctx, s, cx, cy, R, 60, g.nm, this.tube.level());
                } // the range is the radar's then, and 300 with the radar off
                if (!rdr || on) {
                    const col = rdr && radarMode(s) === 'MAP' ? C.green : C.cyan;
                    ring(ctx, cx, cy, R / 2, col, !rdr);
                    text(ctx, String(g.nm / 2), cx + R * 0.433 + 8, cy - R / 4 + 8, col, 17);
                    if (rdr)
                        text(ctx, radarLabel(s), cx - R * 0.433 - 8, cy - R / 4 + 8, C.cyan, 17, 'right');
                }
                sector(ctx, cx, cy, R, hdg, 40);
            }
            else {
                sector(ctx, cx, cy, R, hdg, 180, 20, true);
                marks(ctx, cx, cy, R);
            }
            // ---- selected heading ----
            {
                const b = angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg);
                if (seen(b))
                    bug(ctx, cx, cy, R, b);
                else {
                    const q = Math.sign(b) || 1, x = cx + q * 205;
                    poly(ctx, [[x, 116], [x + q * 12, 124], [x, 132]], C.magenta, true);
                }
            }
            // ---- preselected, then active course ----
            if (pre && pre.valid) {
                if (map)
                    drawSource(ctx, s, pre, g, hdg, C.cyan, true);
                else if (arc) { // the arrow is replaced by the symbol of the station or waypoint
                    if (pre.rel !== null) {
                        const near = pre.dme >= 0 && pre.dme < g.nm * 0.9, r = near ? (pre.dme / g.nm) * R : R - 40;
                        if (Math.abs(pre.rel) <= 40)
                            symbol(ctx, pre.kind, cx + r * Math.sin(rad(pre.rel)), cy - r * Math.cos(rad(pre.rel)), 9, C.cyan);
                    }
                }
                else
                    turned(ctx, cx, cy, angDiff(pre.course, hdg), () => courseArrow(ctx, 44, R - 20, C.cyan, true));
            }
            if (!n.valid) ;
            else if (map)
                drawSource(ctx, s, n, g, hdg, n.color);
            if (!map) {
                const far = cat(s, 'EXLOC', side), col = far ? C.amber : n.color;
                ctx.save();
                if (arc) {
                    ctx.beginPath();
                    ctx.rect(0, 40, w, h - 40);
                    ctx.clip();
                }
                turned(ctx, cx, cy, rel, () => {
                    if (arc) {
                        if (Math.abs(rel) <= 40)
                            courseArrow(ctx, 100, R - 20, n.color, false, false);
                    }
                    else {
                        const f = n.color, q = n.valid ? DEV + 14 : 0;
                        line(ctx, 0, -98, 0, -q, f, 2.5);
                        line(ctx, 0, q, 0, R - 15, f, 2.5);
                        poly(ctx, [[0, -R + 11], [-12, -98], [12, -98]], f, false, 2.5);
                    } // as on the real tube: thin line, open head; one line from end to end without a source
                    for (const d of [-2, -1, 1, 2])
                        dot(ctx, d * dv, 0);
                    if (n.valid && (!far || slow)) {
                        const x = clamp$1(n.dev, -2.4, 2.4) * dv;
                        if (arc)
                            line(ctx, x, -86, x, 86, col, 4);
                        else
                            line(ctx, x, -DEV - 8, x, DEV + 8, col, 3);
                    }
                    if (n.valid && n.toFrom && !arc)
                        poly(ctx, n.toFrom === 1 ? [[0, -62], [-11, -44], [11, -44]] : [[0, 62], [-11, 44], [11, 44]], n.color, true);
                });
                ctx.restore();
                if (arc && n.valid && n.toFrom)
                    text(ctx, n.toFrom === 1 ? 'TO' : 'FR', cx + 86, h - 58, n.color, 17, 'center');
            }
            // ---- bearing pointer: magenta, its head shaped after the sensor, the tail a line with a V ----
            if (brg && brg.rel !== null)
                turned(ctx, cx, cy, brg.rel, () => {
                    if (!arc || Math.abs(angDiff(brg.rel, 0)) <= 42) {
                        line(ctx, 0, -R + 2, 0, -R + 16, C.magenta, 3);
                        symbol(ctx, brg.kind, 0, -R + 27, 10, C.magenta);
                        line(ctx, 0, -R + 38, 0, -R + 50, C.magenta, 3);
                    }
                    if (!arc) {
                        line(ctx, 0, R - 50, 0, R - 4, C.magenta, 3);
                        line(ctx, -9, R - 22, 0, R - 36, C.magenta, 3);
                        line(ctx, 9, R - 22, 0, R - 36, C.magenta, 3);
                    }
                });
            if (arc)
                plane(ctx, cx, cy);
            else
                planeHsi(ctx, cx, cy);
            if (!F.put(ctx, 'HDG', hdgBad, cx, cy - R - 20))
                poly(ctx, arc ? [[cx, cy - R - 2], [cx - 9, cy - R - 19], [cx + 9, cy - R - 19]] : [[cx, cy - R - 2], [cx - 8, cy - R - 15], [cx + 8, cy - R - 15]], C.white, false, 2.5);
            // ---- glideslope ----
            if (n.loc && n.valid) {
                const x = arc ? w - 34 : w - 72, y = arc ? 226 : cy, far = cat(s, 'EXGS', side);
                for (const d of [-2, -1, 1, 2])
                    dot(ctx, x, y - d * 30);
                line(ctx, x - 9, y, x + 9, y, C.white, 2);
                if (n.gs) {
                    const v = y - clamp$1(n.gsDev, -2.4, 2.4) * 30;
                    if (!far || slow)
                        poly(ctx, [[x - 6, v], [x + 11, v - 9], [x + 11, v + 9]], far ? C.amber : n.color, true);
                }
                else
                    F.put(ctx, 'GS', !n.bc, x, y);
                if (this.gsCmp.show(s, cat(s, 'GSCMP', side)))
                    boxed(ctx, 'GS', arc ? x - 36 : x + 38, y, C.amber);
                if (this.locCmp.show(s, cat(s, 'LOCCMP', side)))
                    boxed(ctx, 'LOC', cx + 62, cy - 26, C.amber);
            }
            else
                F.show('GS', false);
            // ---- distance, message, comparator, deviation type, target alert, nav data ----
            // full rose: every word at the place it has on the real tube, close around the rose; ARC and MAP need the room: in the corners
            const X = arc ? { dx: 58, dy: 18, dv: 40, mx: 140, kx: 318, ky: 18, nx: w - 58, sx: 24, sy: 118, ox: 46, ko: 24, bx: 50, by: h - 50, cx: w - 50, cy: h - 50, cs: 20, dc: 22 } : { dx: 100, dy: 58, dv: 81, mx: 178, kx: 305, ky: 36, nx: 412, sx: 76, sy: 172, ox: 102, ko: 5, bx: 96, by: 326, cx: 416, cy: 326, cs: 24, dc: 24 };
            text(ctx, 'DIST', X.dx, X.dy, n.color, 17, 'center');
            if (n.valid && n.dme >= 0)
                text(ctx, n.dme.toFixed(n.dme < 100 ? 1 : 0), X.dx, X.dv, n.color, 20, 'center');
            else
                text(ctx, '----', X.dx, X.dv, n.color, 18, 'center');
            if (fmc.msg)
                text(ctx, 'MSG', X.mx, arc ? 18 : 36, C.yellow, 16, 'center');
            if (this.hdgCmp.show(s, hdgMismatch(s)))
                boxed(ctx, 'HDG', 198, 18, C.yellow);
            const kind = n.kind === 'VOR' ? (n.lin ? 'LIN' : 'ANG') : n.kind === 'LRN' ? 'LIN' : '';
            if (kind !== this.lin) {
                this.linAt = this.lin && kind ? s.now() : 0;
                this.lin = kind;
            }
            if (kind && !map && (s.now() - this.linAt > 10000 || slow))
                text(ctx, kind, X.kx, X.ky, n.color, 17, 'center');
            if (targetBox(s) && radarMode(s) !== 'MAP')
                drawTarget(ctx, 376, 19);
            this.data(ctx, X.nx, X.dy, n);
            // ---- sources, bearing, course ----
            const y0 = X.sy, knob = L(LV.crsCtl(side)) > 0 && pre ? 1 : 0;
            if (n.valid)
                column(ctx, n.label, X.sx, y0, n.color);
            else if (F.show('NAV', true))
                column(ctx, n.label, X.sx, y0, C.red, 16, true);
            if (n.valid)
                F.show('NAV', false);
            if (pre) {
                if (pre.valid)
                    column(ctx, pre.label, X.sx, y0 + 84, C.cyan);
                else if (F.show('PRE', true))
                    column(ctx, pre.label, X.sx, y0 + 84, C.red, 16, true);
            }
            if (!pre || pre.valid)
                F.show('PRE', false);
            if (pre) {
                const y = y0 + X.ko + knob * 84, col = knob ? C.cyan : n.color;
                circle(ctx, X.ox, y, 5.5, col, false, 2.5);
            } // which arrow the CRS knob turns
            if (brg) {
                text(ctx, 'BRG', X.bx, X.by, C.magenta, 16, 'center');
                if (brg.rel !== null) {
                    text(ctx, brg.label, X.bx, X.by + 22, brg.color, 17, 'center');
                    F.show('BRG', false);
                }
                else if (F.show('BRG', true))
                    boxed(ctx, brg.label, X.bx, X.by + 22, C.red);
            }
            else
                F.show('BRG', false);
            text(ctx, n.bc ? 'B/C' : 'CRS', X.cx, X.cy, n.color, 17, 'center');
            text(ctx, String(Math.round(wrap360(n.course)) % 360).padStart(3, '0'), X.cx, X.cy + X.dc, n.color, X.cs, 'center'); // 000, not 360, on the real tube
            const note = hdgNote(s, side);
            if (note)
                text(ctx, note, w - 122, h - 28, C.yellow, 16, 'center');
            F.put(ctx, 'XDTA', L('EMB120_XDATA_FAIL') > 0, w - 130, h - 10);
            F.put(ctx, 'DCP', !dcp, w - 50, h - 10);
            if (dcp)
                this.menu(ctx);
        }
        /** NAV DATA of the CHP: time to go or ground speed of the active source, elapsed time, wind. */
        data(c, x, y, n) {
            const s = this.sim, side = this.side, k = s.get(`L:${LV.navData(side)}`, 'number'), v = n.kind === 'LRN' ? s.get('GROUND VELOCITY', 'knots') : Math.abs(s.get(`NAV DMESPEED:${n.rx}`, 'knots')), ok = n.valid && n.dme >= 0;
            if (k === 3) {
                if (n.kind !== 'LRN' && s.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') <= 0) {
                    text(c, 'WIND', x, y, C.white, 16, 'center');
                    return;
                } // the wind comes from the long range navigation
                const d = s.get('AMBIENT WIND DIRECTION', 'degrees') + 180 - s.get('PLANE HEADING DEGREES TRUE', 'degrees');
                turned(c, x - 26, y + 10, d, () => { line(c, 0, 14, 0, -8, C.white, 2); poly(c, [[0, -15], [-6, -5], [6, -5]], C.white, true); });
                text(c, String(Math.round(s.get('AMBIENT WIND VELOCITY', 'knots'))), x - 6, y + 11, C.white, 20);
                return;
            }
            if (k === 2) {
                const st = s.get(`L:${LV.etState(side)}`, 'number'), q = s.get(`L:${LV.etTime(side)}`, 'number'), t = st === 1 ? Math.max(0, s.get('E:SIMULATION TIME', 'second') - q) : st === 2 ? q : 0;
                text(c, 'ET', x, y, C.white, 16, 'center');
                text(c, `${String(Math.floor(t / 60) % 100).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`, x, y + 22, C.white, 19, 'center');
                return;
            }
            if (!n.valid) {
                text(c, '---', x, y, C.white, 18, 'center');
                return;
            }
            text(c, k === 1 ? 'GSP' : 'TTG', x, y, n.color, 16, 'center');
            if (ok && (k === 1 || v > 20))
                text(c, k === 1 ? String(Math.round(v)) : Math.min(999, (n.dme / v) * 60).toFixed(1), x, y + 22, n.color, 20, 'center');
        }
        /** Menu of the DCP: the list of sources, the chosen one in a box. */
        menu(c) {
            const s = this.sim, m = s.get(`L:${LV.menu(this.side)}`, 'number');
            if (m < 1)
                return;
            const list = m === 3 ? [...BRG_SRC] : CRS_MENU(s, this.side), sel = s.get(`L:${LV.menuSel(this.side)}`, 'number'), hsi = s.get(`L:${LV.ehsiFormat(this.side)}`, 'number') < 1, x = hsi ? 98 : 66, y = hsi ? 100 : 70, col = m === 1 ? C.green : m === 2 ? C.cyan : C.magenta;
            c.fillStyle = C.black;
            c.fillRect(x, y, 78, 34 + list.length * 24);
            c.strokeStyle = C.white;
            c.lineWidth = 2;
            c.strokeRect(x, y, 78, 34 + list.length * 24);
            text(c, ['', 'ACT', 'PRE', 'BRG'][m], x + 39, y + 15, col, 16, 'center');
            list.forEach((t, i) => { text(c, t, x + 39, y + 41 + i * 24, C.white, 17, 'center'); if (i === sel) {
                c.strokeStyle = col;
                c.strokeRect(x + 7, y + 30 + i * 24, 64, 21);
            } });
        }
    }

    const R_NM = 3440.065, FT = 3.28084;
    const gcDist = (a, b) => {
        const p = rad(a.lat), q = rad(b.lat), s = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
        return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(s)));
    };
    /** True initial course. */
    const gcCourse = (a, b) => {
        const p = rad(a.lat), q = rad(b.lat), d = rad(b.lon - a.lon);
        return wrap360(Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) * 180 / Math.PI);
    };
    const offset = (a, crs, nm) => { const g = new msfsSdk.GeoPoint(a.lat, a.lon).offset(crs, nm / R_NM); return { lat: g.lat, lon: g.lon }; };
    let count = 0; // the planners of the SDK are shared by name; only the tests make more than one
    const LETTER = ['', 'L', 'R', 'C', 'W', 'A', 'B'];
    const rwyName = (n, d) => { var _a; return (n ? `${String(n).padStart(2, '0')}${(_a = LETTER[d]) !== null && _a !== void 0 ? _a : ''}` : ''); };
    const pad2 = (r) => (/^\d(\D|$)/.test(r) ? `0${r}` : r);
    const apprName = (a) => [msfsSdk.ApproachUtils.typeToName(a.approachType) || 'APPR', a.approachSuffix, rwyName(a.runwayNumber, a.runwayDesignator)].filter(Boolean).join(' ');
    const same = (a, b) => !!a && !!b && !a.gap && !b.gap && toFix(a) && toFix(b) && a.name === b.name;
    /** The leg ends at a point known beforehand. */
    const toFix = (i) => msfsSdk.FlightPlanUtils.isToFixLeg(i.leg.type) || isHold(i) || i.leg.type === msfsSdk.LegType.HF;
    const isHold = (i) => i.leg.type === msfsSdk.LegType.HM || i.leg.type === msfsSdk.LegType.HA;
    const manual = (i) => i.leg.type === msfsSdk.LegType.FM || i.leg.type === msfsSdk.LegType.VM;
    const ALT_WORD = ['', 'AT', 'A', 'B', 'AB'];
    /** Name of a leg on the pages: its fix, or what ends it. */
    function legName(l) {
        const f = l.fixIcaoStruct.ident.trim(), o = l.originIcaoStruct.ident.trim(), nm = (l.distance / 1852).toFixed(1), crs = String(Math.round(l.course) || 360).padStart(3, '0');
        switch (l.type) {
            case msfsSdk.LegType.CA:
            case msfsSdk.LegType.FA:
            case msfsSdk.LegType.HA:
            case msfsSdk.LegType.VA: return `(${Math.round(l.altitude1 * FT)}FT)`;
            case msfsSdk.LegType.FM:
            case msfsSdk.LegType.VM: return '(VECTOR)';
            case msfsSdk.LegType.FC: return `D${crs}${f.slice(0, 3)}`;
            case msfsSdk.LegType.CD:
            case msfsSdk.LegType.FD:
            case msfsSdk.LegType.VD: return `${o || f}${nm}`;
            case msfsSdk.LegType.CR:
            case msfsSdk.LegType.VR: return `${o}R${String(Math.round(l.theta)).padStart(3, '0')}`;
            case msfsSdk.LegType.CI:
            case msfsSdk.LegType.VI:
            case msfsSdk.LegType.PI: return '(INTCPT)';
            case msfsSdk.LegType.HM: return `${f || 'PPOS'}`;
            default: return f || 'PPOS';
        }
    }
    class Fms {
        constructor(sim, db, bus) {
            this.sim = sim;
            this.db = db;
            this.orig = null;
            this.dest = null;
            this.altn = null;
            this.dep = { rwy: '', sid: '', trans: '' };
            this.arr = { rwy: '', star: '', trans: '', appr: '', apprTrans: '' };
            this.cruise = 0;
            this.flight = '';
            /** The legs as they are flown, and the one being flown. */
            this.list = [];
            this.act = 0;
            this.version = 0; // counts every change of the route or of its path
            this.nav = { dtk: 0, xtk: 0, dist: 0, brg: 0, steer: 0, tracking: false, suspended: false, heading: false };
            this.onMsg = () => undefined;
            this.onChange = () => undefined;
            this.sec = { dep: [], enr: [], arr: [], app: [] };
            this.start = null;
            this.end = null;
            this.after = new WeakMap();
            this.closed = new WeakSet();
            this.built = [];
            this.pos = msfsSdk.Value.create(new msfsSdk.GeoPoint(NaN, NaN));
            this.gs = msfsSdk.Value.create(0);
            this.trk = msfsSdk.Value.create(0);
            this.hdg = msfsSdk.Value.create(0);
            this.mv = msfsSdk.Value.create(0);
            this.tas = msfsSdk.Value.create(0);
            this.state = null;
            this.steer = null;
            this.awaiting = false;
            this.calcAt = 0;
            this.wrote = new Map();
            this.over = false;
            this.saidGap = -1;
            this.pposItem = null;
            this.armed = false;
            this.bus = bus !== null && bus !== void 0 ? bus : new msfsSdk.EventBus();
            this.joint = this.newGap('app');
            const id = `emb120${count++ || ''}`;
            const s = sim, d = (n, u = 'degrees') => s.get(n, u);
            const calculator = new msfsSdk.FlightPathCalculator(db, {
                id: 'emb120', defaultClimbRate: 1200, defaultSpeed: 160, bankAngle: 22, holdBankAngle: 25, courseReversalBankAngle: 25, turnAnticipationBankAngle: 20, maxBankAngle: 25,
                airplaneSpeedMode: msfsSdk.FlightPathAirplaneSpeedMode.TrueAirspeedPlusWind, airplaneWindMode: msfsSdk.FlightPathAirplaneWindMode.Automatic,
                dataProvider: {
                    getPlanePosition: () => ({ lat: d('PLANE LATITUDE'), lon: d('PLANE LONGITUDE') }), getPlaneTrueAirspeed: () => d('AIRSPEED TRUE', 'knots'), getPlaneGroundSpeed: () => d('GROUND VELOCITY', 'knots'), getPlaneWindDirection: () => d('AMBIENT WIND DIRECTION'),
                    getPlaneWindSpeed: () => d('AMBIENT WIND VELOCITY', 'knots'), getPlaneAltitude: () => d('INDICATED ALTITUDE', 'feet'), getPlaneVerticalSpeed: () => d('VERTICAL SPEED', 'feet per minute'), getPlaneTrueHeading: () => d('PLANE HEADING DEGREES TRUE'),
                },
            }, this.bus);
            this.planner = msfsSdk.FlightPlanner.getPlanner(id, this.bus, { calculator, getLegName: legName });
            if (!this.planner.hasFlightPlan(0))
                this.planner.createFlightPlan(0);
            this.planner.setActivePlanIndex(0);
            if (this.plan.segmentCount === 0)
                this.plan.addSegment(0);
            this.lnav = new msfsSdk.LNavComputer(0, this.bus, this.planner, undefined, {
                maxBankAngle: 25, hasVectorAnticipation: true, dataProvider: { planePos: this.pos, gs: this.gs, track: this.trk, heading: this.hdg, magVar: this.mv, tas: this.tas },
            });
            const on = this.bus.getSubscriber();
            on.on('lnav_dtk').handle((v) => { if (this.nav.tracking)
                this.nav.dtk = v; });
            on.on('lnav_xtk').handle((v) => { this.nav.xtk = v; });
            on.on('lnav_leg_distance_remaining').handle((v) => { this.nav.dist = v; });
            on.on('lnav_course_to_steer').handle((v) => { this.steer = v; });
            on.on('lnav_is_steer_heading').handle((v) => { this.nav.heading = v; });
            on.on('lnav_is_suspended').handle((v) => { this.nav.suspended = v; });
            on.on('lnav_is_tracking').handle((v) => { this.nav.tracking = v; });
            on.on('lnav_tracking_state').handle((v) => { this.state = v; });
            on.on('lnav_is_awaiting_calc').handle((v) => { this.awaiting = v; });
            this.planner.onEvent('fplCalculated').handle(() => { this.version++; });
        }
        get plan() { return this.planner.getFlightPlan(0); }
        here() { return { lat: this.sim.get('PLANE LATITUDE', 'degrees'), lon: this.sim.get('PLANE LONGITUDE', 'degrees') }; }
        get loaded() { return this.list.length > 1; }
        /** The leg being flown and the one before it. */
        get to() { return this.list[this.act]; }
        get from() { return this.list[this.act - 1]; }
        // ---- data base ----
        /** Every airport, navaid and fix with this ident, the nearest first; also a position (S2330.5W04628.1) or a fix with radial and distance (GRU/090/10). */
        async find(text, ref = this.here()) {
            var _a, _b, _c;
            const p = /^([NS])(\d{2})(\d{2}(?:\.\d+)?)?([EW])(\d{3})(\d{2}(?:\.\d+)?)?$/.exec(text), r = /^([A-Z0-9]{1,5})\/(\d{1,3})\/(\d{1,3}(?:\.\d+)?)$/.exec(text);
            if (p) {
                const lat = (Number(p[2]) + Number((_a = p[3]) !== null && _a !== void 0 ? _a : 0) / 60) * (p[1] === 'S' ? -1 : 1), lon = (Number(p[5]) + Number((_b = p[6]) !== null && _b !== void 0 ? _b : 0) / 60) * (p[4] === 'W' ? -1 : 1);
                return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [{ ident: `${p[1]}${p[2]}${p[4]}${p[5]}`, lat, lon, icao: null, what: 'POSITION' }] : [];
            }
            if (r) {
                const b = (await this.find(r[1], ref))[0];
                if (!b)
                    return [];
                const q = offset(b, Number(r[2]) + this.sim.get('MAGVAR', 'degrees'), Number(r[3]));
                return [Object.assign(Object.assign({ ident: `${r[1].slice(0, 3)}${r[3].split('.')[0].padStart(2, '0')}` }, q), { icao: null, what: `${r[1]} ${r[2]}/${r[3]}` })];
            }
            if (!/^[A-Z0-9]{1,5}$/.test(text))
                return [];
            const all = await this.db.findNearestFacilitiesByIdent(msfsSdk.FacilitySearchType.AllExceptVisual, text, ref.lat, ref.lon, 12), out = [];
            const WHAT = { A: 'AIRPORT', V: 'VOR', N: 'NDB', W: 'FIX' };
            for (const f of all) {
                if (!f || f.icaoStruct.ident.trim() !== text)
                    continue;
                const w = { ident: text, lat: f.lat, lon: f.lon, icao: f.icaoStruct, what: (_c = WHAT[f.icaoStruct.type]) !== null && _c !== void 0 ? _c : 'FIX' };
                if (!out.some((o) => gcDist(o, w) < 1.5))
                    out.push(w);
            }
            return out.sort((a, b) => gcDist(ref, a) - gcDist(ref, b));
        }
        /** An airport with its runways and procedures. */
        async airport(ident) {
            var _a;
            const here = this.here(), all = (await this.db.findNearestFacilitiesByIdent(msfsSdk.FacilitySearchType.Airport, ident, here.lat, here.lon, 4)).filter((f) => f && f.icaoStruct.ident.trim() === ident);
            if (!all.length)
                return null;
            return (_a = (await this.db.tryGetFacility(msfsSdk.FacilityType.Airport, all[0].icaoStruct))) !== null && _a !== void 0 ? _a : null;
        }
        /** Airways through a fix, by name. */
        async airways(icao) {
            const f = await this.crossing(icao);
            return f ? [...new Set(f.routes.map((r) => r.name.trim()))].filter(Boolean).sort() : [];
        }
        async crossing(icao) { return msfsSdk.ICAO.isValueFacility(icao) && /^[WVN]$/.test(icao.type) ? this.db.tryGetFacility(msfsSdk.FacilityType.Intersection, icao) : null; }
        async airway(icao, name) {
            const f = await this.crossing(icao), r = f === null || f === void 0 ? void 0 : f.routes.find((x) => x.name.trim() === name);
            return r ? this.db.tryGetAirway(r.name, r.type, icao) : null;
        }
        // ---- procedures on offer ----
        runways(a) { return a ? msfsSdk.RunwayUtils.getOneWayRunwaysFromAirport(a) : []; }
        static serves(p, rwy) { return !rwy || !p.runwayTransitions.length || p.runwayTransitions.some((t) => rwyName(t.runwayNumber, t.runwayDesignation) === pad2(rwy)); }
        sids(rwy = this.dep.rwy) { var _a, _b; return ((_b = (_a = this.orig) === null || _a === void 0 ? void 0 : _a.departures) !== null && _b !== void 0 ? _b : []).filter((p) => Fms.serves(p, rwy)); }
        stars(rwy = this.arr.rwy) { var _a, _b; return ((_b = (_a = this.dest) === null || _a === void 0 ? void 0 : _a.arrivals) !== null && _b !== void 0 ? _b : []).filter((p) => Fms.serves(p, rwy)); }
        approaches(rwy = '') { var _a, _b; return ((_b = (_a = this.dest) === null || _a === void 0 ? void 0 : _a.approaches) !== null && _b !== void 0 ? _b : []).filter((a) => !rwy || rwyName(a.runwayNumber, a.runwayDesignator) === pad2(rwy)); }
        findApproach(name) { const k = (s) => s.split(/[\s-]+/).sort().join(' '); return this.approaches().find((a) => k(apprName(a)) === k(name)); }
        // ---- building legs ----
        item(leg, phase, via = '') {
            var _a;
            const a = leg.altDesc, two = a === 4, runway = leg.fixIcaoStruct.type === 'R';
            return { leg, native: leg.type, name: legName(leg), phase, via, pos: leg.lat !== undefined && leg.lon !== undefined ? { lat: leg.lat, lon: leg.lon } : null, altDesc: runway && !a ? '' : (_a = ALT_WORD[a]) !== null && _a !== void 0 ? _a : '', alt1: a ? Math.round(leg.altitude1 * FT) : 0, alt2: two ? Math.round(leg.altitude2 * FT) : 0, spd: Math.round(leg.speedRestriction) || 0 };
        }
        point(f, phase, via = '') {
            const leg = msfsSdk.FlightPlan.createLeg(f.icao ? { type: msfsSdk.LegType.TF, fixIcaoStruct: f.icao } : { type: msfsSdk.LegType.TF, lat: f.lat, lon: f.lon, fixIcaoStruct: msfsSdk.ICAO.value('U', '', '', f.ident) });
            const i = this.item(leg, phase, via);
            i.name = f.ident;
            i.pos = { lat: f.lat, lon: f.lon };
            return i;
        }
        newGap(phase) { const i = this.item(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.Discontinuity }), phase); i.gap = true; i.name = '*GAP*'; return i; }
        runwayStart(a, r) {
            const i = this.item(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.IF, fixIcaoStruct: msfsSdk.RunwayUtils.getRunwayFacilityIcaoValue(a, r) }), 'dep');
            i.pos = { lat: r.latitude, lon: r.longitude };
            return i;
        }
        airportPoint(a, phase, type) { const i = this.item(msfsSdk.FlightPlan.createLeg({ type, fixIcaoStruct: a.icaoStruct }), phase); i.pos = { lat: a.lat, lon: a.lon }; return i; }
        /** Legs of a procedure as the data base has them, made ready to be joined to others. */
        async procedure(legs, phase, tag) {
            var _a;
            const L = legs.filter((l) => l.type !== msfsSdk.LegType.Unknown).map((l) => msfsSdk.FlightPlanUtils.convertLegRunwayIcaosToSdkFormat(msfsSdk.FlightPlan.createLeg(l))), out = [];
            const at = async (i) => (msfsSdk.ICAO.isValueFacility(i) ? (await this.db.getFacilities([i]))[0] : null);
            for (let i = 0; i < L.length; i++) {
                const l = L[i], p = out[out.length - 1], fx = l.fixIcaoStruct;
                if (p && l.type === msfsSdk.LegType.IF && msfsSdk.FlightPlanUtils.isToFixLeg(p.type) && p.fixIcaoStruct.ident === fx.ident) {
                    if (l.altDesc && !p.altDesc)
                        Object.assign(p, { altDesc: l.altDesc, altitude1: l.altitude1, altitude2: l.altitude2 });
                    if (l.speedRestriction && !p.speedRestriction)
                        Object.assign(p, { speedRestriction: l.speedRestriction, speedRestrictionDesc: l.speedRestrictionDesc });
                    continue;
                } // the join of two parts of a procedure
                if (p && l.type === msfsSdk.LegType.IF && p.type === msfsSdk.LegType.HF && p.fixIcaoStruct.ident === fx.ident)
                    continue;
                if (p && l.type === msfsSdk.LegType.IF && (p.type === msfsSdk.LegType.CI || p.type === msfsSdk.LegType.VI) && ((_a = L[i + 1]) === null || _a === void 0 ? void 0 : _a.type) === msfsSdk.LegType.TF) { // an intercept of the track between two fixes: flown as a course to the second one
                    const a = await at(fx), b = await at(L[i + 1].fixIcaoStruct);
                    if (a && b) {
                        const n = L[++i];
                        out.push(msfsSdk.FlightPlan.createLeg(Object.assign(Object.assign({}, n), { type: msfsSdk.LegType.CF, course: gcCourse(b, a) + 180, trueDegrees: true, originIcaoStruct: msfsSdk.ICAO.emptyValue(), originIcao: undefined })));
                        continue;
                    }
                }
                if (!p) {
                    const start = [msfsSdk.LegType.HA, msfsSdk.LegType.HF, msfsSdk.LegType.HM, msfsSdk.LegType.PI, msfsSdk.LegType.FD, msfsSdk.LegType.FC, msfsSdk.LegType.FA, msfsSdk.LegType.FM].includes(l.type) ? fx : l.type === msfsSdk.LegType.AF || l.type === msfsSdk.LegType.RF ? null : undefined;
                    if (start && msfsSdk.ICAO.isValueFacility(start))
                        out.push(msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.IF, fixIcaoStruct: start }));
                }
                out.push(l);
            }
            const items = out.map((l) => this.item(l, phase, tag));
            if (items.length && phase !== 'dep' && phase !== 'miss' && [msfsSdk.LegType.CF, msfsSdk.LegType.DF, msfsSdk.LegType.TF].includes(items[0].leg.type)) {
                const f = items[0], g = this.item(Object.assign(Object.assign({}, f.leg), { type: msfsSdk.LegType.IF }), phase, tag);
                items[0] = g;
            }
            const fac = await this.db.getFacilities(items.map((i) => i.leg.fixIcaoStruct)).catch(() => []);
            items.forEach((i, k) => { const f = fac[k]; if (f && !i.pos)
                i.pos = { lat: f.lat, lon: f.lon }; });
            return items;
        }
        // ---- the route ----
        clear() {
            this.orig = this.dest = this.altn = null;
            this.dep = { rwy: '', sid: '', trans: '' };
            this.arr = { rwy: '', star: '', trans: '', appr: '', apprTrans: '' };
            this.cruise = 0;
            this.flight = '';
            this.start = this.end = null;
            for (const k of ['dep', 'enr', 'arr', 'app'])
                this.sec[k] = [];
            this.apply(null);
        }
        setOrig(a) { this.orig = a; this.dep = { rwy: '', sid: '', trans: '' }; this.sec.dep = []; this.start = a ? this.airportPoint(a, 'dep', msfsSdk.LegType.IF) : null; this.apply(this.onGround() ? this.first() : undefined); }
        setDest(a) { this.dest = a; this.arr = { rwy: '', star: '', trans: '', appr: '', apprTrans: '' }; this.sec.arr = []; this.sec.app = []; this.end = a ? this.airportPoint(a, 'arr', msfsSdk.LegType.TF) : null; this.apply(); }
        setAltn(a) { this.altn = a; this.changed(); }
        onGround() { return this.sim.get('SIM ON GROUND', 'bool') > 0; }
        first() { var _a, _b; return (_b = (_a = this.sec.dep[0]) !== null && _a !== void 0 ? _a : this.sec.enr[0]) !== null && _b !== void 0 ? _b : null; }
        /** Runway, SID and transition. False when a name is not in the data base (the rest is done). */
        async setDep(d) {
            var _a, _b, _c;
            const miss = [], a = this.orig;
            if (!a)
                return ['ORIGIN'];
            const r = d.rwy ? this.runways(a).find((x) => x.designation === d.rwy || pad2(x.designation) === pad2(d.rwy)) : undefined;
            if (d.rwy && !r)
                miss.push(`RW${d.rwy}`);
            const p = d.sid ? a.departures.find((x) => x.name.trim() === d.sid) : undefined;
            if (d.sid && !p)
                miss.push(d.sid);
            const t = p && d.trans ? p.enRouteTransitions.find((x) => x.name.trim() === d.trans) : undefined;
            if (p && d.trans && !t)
                miss.push(d.trans);
            const legs = p ? [...((_b = (_a = p.runwayTransitions.find((x) => !!r && rwyName(x.runwayNumber, x.runwayDesignation) === pad2(r.designation))) === null || _a === void 0 ? void 0 : _a.legs) !== null && _b !== void 0 ? _b : []), ...p.commonLegs, ...((_c = t === null || t === void 0 ? void 0 : t.legs) !== null && _c !== void 0 ? _c : [])] : [];
            const items = await this.procedure(legs, 'dep', d.sid);
            if (a !== this.orig)
                return miss;
            this.dep = { rwy: r ? pad2(r.designation) : '', sid: p ? d.sid : '', trans: t ? d.trans : '' };
            const flown = !this.onGround() && !!this.to && this.to.phase !== 'dep';
            this.start = r ? this.runwayStart(a, r) : this.airportPoint(a, 'dep', msfsSdk.LegType.IF);
            this.sec.dep = items;
            this.apply(flown ? undefined : this.first());
            return miss;
        }
        /** Runway, STAR, approach and their transitions. */
        async setArr(d) {
            var _a, _b, _c, _d;
            const miss = [], a = this.dest;
            if (!a)
                return ['DEST'];
            const ap = d.appr ? this.findApproach(d.appr) : undefined;
            if (d.appr && !ap)
                miss.push(d.appr);
            const rwy = (ap && rwyName(ap.runwayNumber, ap.runwayDesignator)) || d.rwy, r = rwy ? this.runways(a).find((x) => pad2(x.designation) === pad2(rwy)) : undefined;
            if (rwy && !r)
                miss.push(`RW${rwy}`);
            const p = d.star ? a.arrivals.find((x) => x.name.trim() === d.star) : undefined;
            if (d.star && !p)
                miss.push(d.star);
            const t = p && d.trans ? p.enRouteTransitions.find((x) => x.name.trim() === d.trans) : undefined;
            if (p && d.trans && !t)
                miss.push(d.trans);
            const at = ap && d.apprTrans ? ap.transitions.find((x) => x.name.trim() === d.apprTrans) : undefined;
            if (ap && d.apprTrans && !at)
                miss.push(d.apprTrans);
            const star = p ? await this.procedure([...((_a = t === null || t === void 0 ? void 0 : t.legs) !== null && _a !== void 0 ? _a : []), ...p.commonLegs, ...((_c = (_b = p.runwayTransitions.find((x) => !!r && rwyName(x.runwayNumber, x.runwayDesignation) === pad2(r.designation))) === null || _b === void 0 ? void 0 : _b.legs) !== null && _c !== void 0 ? _c : [])], 'arr', d.star) : [];
            let app = [];
            if (ap) {
                let fin = [...ap.finalLegs];
                const last = at === null || at === void 0 ? void 0 : at.legs[at.legs.length - 1];
                if (last) {
                    const faf = fin.findIndex((l) => l.fixTypeFlags & msfsSdk.FixTypeFlags.FAF), k = fin.findIndex((l) => l.type !== msfsSdk.LegType.HF && l.fixIcaoStruct.ident === last.fixIcaoStruct.ident);
                    if (k > 0 && (faf < 0 || k <= faf))
                        fin = fin.slice(k);
                }
                const tr = [...((_d = at === null || at === void 0 ? void 0 : at.legs) !== null && _d !== void 0 ? _d : [])], f0 = fin[0];
                if (tr.length && f0 && f0.fixIcaoStruct.ident === (last === null || last === void 0 ? void 0 : last.fixIcaoStruct.ident) && msfsSdk.FlightPlanUtils.isToFixLeg(f0.type))
                    fin[0] = Object.assign(Object.assign({}, f0), { type: msfsSdk.LegType.IF }); // merged with the end of the transition
                app = await this.procedure([...tr, ...fin], 'app', apprName(ap));
                const end = app[app.length - 1];
                if (end && !app.some((i) => i.leg.fixTypeFlags === msfsSdk.FixTypeFlags.MAP))
                    end.leg = Object.assign(Object.assign({}, end.leg), { fixTypeFlags: msfsSdk.FixTypeFlags.MAP });
                const m = await this.procedure(ap.missedLegs, 'miss', 'MISSED');
                app = [...app, ...m];
            }
            if (a !== this.dest)
                return miss;
            this.arr = { rwy: r ? pad2(r.designation) : '', star: p ? d.star : '', trans: t ? d.trans : '', appr: ap ? apprName(ap) : '', apprTrans: at ? d.apprTrans : '' };
            this.sec.arr = star;
            this.sec.app = app;
            this.closed.delete(this.joint);
            this.end = r && !ap ? Object.assign(this.airportPoint(a, 'arr', msfsSdk.LegType.TF), { leg: msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.TF, fixIcaoStruct: msfsSdk.RunwayUtils.getRunwayFacilityIcaoValue(a, r) }), name: `RW${r.designation}`, pos: { lat: r.latitude, lon: r.longitude } }) : this.airportPoint(a, 'arr', msfsSdk.LegType.TF);
            this.apply();
            return miss;
        }
        /** All the parts joined into one list. A fix that ends one part and begins the next is there once; legs that end on vectors, and an approach that does not begin where the route ends, leave a gap. */
        flat() {
            var _a;
            const out = [], S = this.sec, last = () => out[out.length - 1];
            const gapAfter = (i) => { let g = this.after.get(i); if (!g) {
                g = this.newGap(i.phase);
                g.auto = true;
                this.after.set(i, g);
            } return g; };
            const add = (i) => { const p = last(); if (p && manual(p) && !i.gap) {
                const g = gapAfter(p);
                if (!this.closed.has(g))
                    out.push(g);
            } out.push(i); };
            if (this.start)
                add(this.start);
            S.dep.forEach((i, k) => { if (!(k === 0 && same(last(), i) && i.native === msfsSdk.LegType.IF))
                add(i); });
            let enr = S.enr;
            const d = S.dep[S.dep.length - 1];
            if (d) {
                const k = enr.findIndex((i) => same(d, i));
                if (k >= 0)
                    enr = enr.slice(k + 1);
            }
            const nextFirst = (_a = S.arr[0]) !== null && _a !== void 0 ? _a : S.app[0];
            if (nextFirst) {
                let k = enr.findIndex((i) => same(nextFirst, i));
                if (k >= 0) {
                    while (enr[k + 1] && isHold(enr[k + 1]) && same(enr[k + 1], nextFirst))
                        k++;
                    enr = enr.slice(0, k + 1);
                }
            }
            enr.forEach(add);
            const join = (L, gap) => L.forEach((i, k) => {
                if (k === 0) {
                    const p = last();
                    if (same(p, i) && p !== this.start) {
                        this.merge(p, i);
                        return;
                    }
                    if (gap && p && !p.gap && p !== this.start && !this.closed.has(this.joint)) {
                        this.joint.auto = true;
                        out.push(this.joint);
                    }
                }
                add(i);
            });
            join(S.arr, false);
            join(S.app, S.arr.length + enr.length + S.dep.length > 0);
            if (!S.app.length && this.end && !same(last(), this.end) && last() !== this.start)
                add(this.end);
            else if (!S.app.length && this.end && last() === this.start)
                out.push(this.end);
            if (out.length && !this.start && !out[0].ppos)
                out.unshift(this.origin());
            // an initial fix after another leg is flown to: a track from a fix, or direct from a leg that ends elsewhere
            out.forEach((i, k) => {
                var _a;
                if (i.gap || i.fixed || (i.native !== msfsSdk.LegType.IF && i.native !== msfsSdk.LegType.TF))
                    return;
                const p = out[k - 1], want = !p || p.gap || ((_a = i.ppos) !== null && _a !== void 0 ? _a : false) ? msfsSdk.LegType.IF : toFix(p) ? (i.native === msfsSdk.LegType.IF || i.phase === 'enr' || i === this.end ? msfsSdk.LegType.TF : i.native) : msfsSdk.LegType.DF;
                if (i.leg.type !== want)
                    i.leg = Object.assign(Object.assign({}, i.leg), { type: want, course: 0 });
            });
            return out;
        }
        merge(p, i) { if (!p.altDesc && i.altDesc) {
            p.altDesc = i.altDesc;
            p.alt1 = i.alt1;
            p.alt2 = i.alt2;
        } if (!p.spd)
            p.spd = i.spd; }
        origin() { if (!this.pposItem)
            this.pposItem = this.pposHere('enr'); return this.pposItem; }
        pposHere(phase) { const h = this.here(), i = this.point(Object.assign(Object.assign({ ident: 'PPOS' }, h), { icao: null, what: '' }), phase); i.leg = Object.assign(Object.assign({}, i.leg), { type: msfsSdk.LegType.IF }); i.ppos = true; return i; }
        /** Rebuilds the flight plan from the first leg that changed on. want = the leg to fly; undefined = the same as before, null = the first. */
        apply(want) {
            const old = this.to;
            this.list = this.flat();
            const L = this.list, P = this.plan, B = this.built;
            if (!L.some((i) => i === this.pposItem))
                this.pposItem = null;
            let k = 0;
            while (k < L.length && k < B.length && B[k].item === L[k] && B[k].leg === L[k].leg)
                k++;
            while (B.length > k) {
                P.removeLeg(0, B.length - 1);
                B.pop();
            }
            for (let i = k; i < L.length; i++) {
                const miss = L[i].phase === 'miss';
                P.addLeg(0, L[i].leg, i, miss ? msfsSdk.LegDefinitionFlags.MissedApproach : 0);
                B.push({ item: L[i], leg: L[i].leg, miss });
            }
            let a = want === null ? 1 : want ? L.indexOf(want) : old ? L.indexOf(old) : 1;
            if (a < 0 && old)
                a = L.findIndex((i) => same(i, old));
            if (a < 0)
                a = Math.min(this.act, L.length - 1);
            a = clamp$1(a, Math.min(1, Math.max(0, L.length - 1)), Math.max(0, L.length - 1));
            const moved = a !== P.activeLateralLeg || k <= a || want !== undefined;
            if (L.length) {
                void P.calculate(Math.max(0, Math.min(k, a) - 1));
                if (moved) {
                    P.setCalculatingLeg(a);
                    if (want !== undefined || !L[a] || L[a].phase !== 'miss')
                        this.bus.getPublisher().pub('activate_missed_approach', false);
                    this.unsuspend();
                    P.setLateralLeg(a);
                }
            }
            this.act = a;
            this.saidGap = -1;
            this.changed();
        }
        changed() { this.version++; this.onChange(); }
        unsuspend() { this.bus.getPublisher().pub('suspend_sequencing', false); }
        where(i) { if (i)
            for (const k of ['dep', 'enr', 'arr', 'app']) {
                const n = this.sec[k].indexOf(i);
                if (n >= 0)
                    return [this.sec[k], n];
            } return null; }
        /** Puts points into the route before list[index]; past the end, before the destination. */
        insert(index, points, via = '') {
            const at = this.list[index], w = this.where(at), S = this.sec, front = !w || ((w[0] === S.arr || w[0] === S.app) && w[1] === 0), to = !front && w ? w[0] : at === this.joint && S.arr.length ? S.arr : S.enr, n = !front && w ? w[1] : to.length;
            const items = points.map((f) => this.point(f, to === S.dep ? 'dep' : to === S.enr ? 'enr' : to === S.arr ? 'arr' : 'app', via));
            if (w && (at === null || at === void 0 ? void 0 : at.phase) === 'miss')
                items.forEach((i) => { i.phase = 'miss'; });
            to.splice(n, 0, ...items);
            this.apply();
            return items;
        }
        /** Deletes a leg, or closes a gap. */
        remove(index) {
            const i = this.list[index], w = this.where(i);
            if (!i)
                return false;
            if (i.auto) {
                this.closed.add(i);
                this.apply();
                return true;
            }
            if (!w || index === this.act - 1)
                return false;
            w[0].splice(w[1], 1);
            this.apply();
            return true;
        }
        addGap(index) { var _a; const w = this.where(this.list[index]); if (!w || this.list[index].gap || ((_a = this.list[index - 1]) === null || _a === void 0 ? void 0 : _a.gap))
            return false; w[0].splice(w[1], 0, this.newGap(this.list[index].phase)); this.apply(); return true; }
        /** An airway from the fix list[index] to its exit. '' or what is wrong. */
        async addAirway(index, name, exit) {
            const from = this.list[index];
            if (!from || !toFix(from))
                return 'NO ENTRY FIX';
            const w = await this.airway(from.leg.fixIcaoStruct, name);
            if (!w)
                return `${name} NOT AT ${from.name}`;
            const L = w.waypoints, id = (f) => f.icaoStruct.ident.trim(), a = L.findIndex((f) => id(f) === from.name), b = L.findIndex((f) => id(f) === exit);
            if (a < 0 || b < 0 || a === b)
                return `${exit} NOT ON ${name}`;
            const part = a < b ? L.slice(a + 1, b + 1) : L.slice(b, a).reverse(), next = this.list.indexOf(from);
            if (next < 0)
                return 'ROUTE CHANGED';
            this.insert(next + 1, part.map((f) => ({ ident: id(f), lat: f.lat, lon: f.lon, icao: f.icaoStruct, what: 'FIX' })), name);
            return '';
        }
        constrain(i, desc, alt1, alt2 = 0) { i.altDesc = desc; i.alt1 = alt1; i.alt2 = alt2; this.changed(); }
        limit(i, kt) { i.spd = kt; this.changed(); }
        /** Overflown before turning, or passed inside the turn. */
        overfly(i) { i.leg = Object.assign(Object.assign({}, i.leg), { flyOver: !i.leg.flyOver }); this.apply(); }
        /** Direct to a leg of the list: from here, turning the short way or as told, or along a course (magnetic) to it. */
        direct(index, turn = '', crs) {
            const t = this.list[index];
            if (!t || t.gap || !(toFix(t) || t.leg.type === msfsSdk.LegType.IF))
                return false;
            const S = this.sec, w = this.where(t), hdg = this.sim.get('PLANE HEADING DEGREES TRUE', 'degrees'), p = this.pposHere(t.phase), fast = !this.onGround(), cut = this.newGap(t.phase);
            cut.ppos = true; // without the gap the path would run from the leg before to here, with a turn cut into it
            const leg = Object.assign(Object.assign({}, msfsSdk.FlightPlan.createLeg({ type: crs === undefined ? msfsSdk.LegType.DF : msfsSdk.LegType.CF, fixIcaoStruct: t.leg.fixIcaoStruct, lat: t.leg.lat, lon: t.leg.lon })), { flyOver: t.leg.flyOver, fixTypeFlags: t.leg.fixTypeFlags, course: crs !== null && crs !== void 0 ? crs : ((fast || !t.pos ? hdg : gcCourse(p.pos, t.pos)) || 360), trueDegrees: crs === undefined, turnDirection: turn === 'L' ? msfsSdk.LegTurnDirection.Left : turn === 'R' ? msfsSdk.LegTurnDirection.Right : msfsSdk.LegTurnDirection.None });
            const n = Object.assign(Object.assign({}, t), { leg, fixed: true });
            if (w)
                w[0].splice(w[1], 1, cut, p, n);
            else if (t === this.end) {
                this.end = n;
                (S.arr.length ? S.arr : S.enr).push(cut, p);
            }
            else
                return false;
            for (const k of ['dep', 'enr', 'arr', 'app'])
                S[k] = S[k].filter((i) => !i.ppos || i === p || i === cut); // the start of the direct-to before this one
            this.apply(n);
            return true;
        }
        /** Flies the leg that ends at list[index], from the point before it. */
        activate(index) { const t = this.list[index]; if (!t || index < 1 || t.gap || this.list[index - 1].gap)
            return false; this.apply(t); return true; }
        /** A holding at the fix list[index]; the inbound course defaults to the one the route arrives with. */
        hold(index, h) {
            const t = this.list[index];
            if (!t || !toFix(t) || isHold(t))
                return false;
            let w = this.where(t);
            if (!w)
                return false;
            const next = this.list[index + 1];
            if (next && isHold(next) && next.name === t.name) {
                const q = this.where(next);
                if (q) {
                    q[0].splice(q[1], 1);
                    w = this.where(t);
                }
            }
            if (!w)
                return false;
            const leg = msfsSdk.FlightPlan.createLeg({ type: msfsSdk.LegType.HM, fixIcaoStruct: t.leg.fixIcaoStruct, lat: t.leg.lat, lon: t.leg.lon, course: h.course || 360, turnDirection: h.turn === 'L' ? msfsSdk.LegTurnDirection.Left : msfsSdk.LegTurnDirection.Right, distanceMinutes: !h.miles, distance: h.miles ? h.miles * 1852 : h.minutes });
            const i = this.item(leg, t.phase);
            i.name = t.name;
            i.pos = t.pos;
            w[0].splice(w[1] + 1, 0, i);
            this.apply();
            return true;
        }
        /** Course the route arrives with at a leg, magnetic. */
        inbound(index) { const c = this.calc(index), v = c === null || c === void 0 ? void 0 : c.flightPath[c.flightPath.length - 1]; return v ? wrap360(msfsSdk.FlightPathUtils.getVectorFinalCourse(v) - c.courseMagVar) || 360 : 360; }
        /** Out of the holding at the end of this circuit, or on holding after all. */
        proceed(go) { this.bus.getPublisher().pub('suspend_sequencing', !go); }
        get canMiss() { var _a; return this.list.some((i, k) => i.phase === 'miss' && k > this.act) && ((_a = this.to) === null || _a === void 0 ? void 0 : _a.phase) === 'app'; }
        get missed() { var _a; return ((_a = this.to) === null || _a === void 0 ? void 0 : _a.phase) === 'miss'; }
        /** The missed approach: the route goes on past the runway by itself. */
        goMissed() { this.armed = true; this.bus.getPublisher().pub('activate_missed_approach', true); this.unsuspend(); this.changed(); }
        get missArmed() { return this.armed; }
        // ---- geometry for the pages and the maps ----
        calc(index) { return this.plan.length > index && index >= 0 ? this.plan.getLeg(index).calculated : undefined; }
        /** Where a leg ends. */
        endOf(index) { var _a; const i = this.list[index], c = this.calc(index); return (_a = i === null || i === void 0 ? void 0 : i.pos) !== null && _a !== void 0 ? _a : (c && c.endLat !== undefined && c.endLon !== undefined ? { lat: c.endLat, lon: c.endLon } : null); }
        /** Length of a leg; across a gap, the straight line. */
        length(index) {
            const i = this.list[index], c = this.calc(index);
            if (!i || i.gap || i.ppos || index === 0)
                return 0;
            if (c && c.flightPath.length && !(isHold(i)))
                return c.distanceWithTransitions / 1852;
            if (isHold(i))
                return 0;
            let p = index - 1;
            while (p > 0 && this.list[p].gap)
                p--;
            const a = this.endOf(p), b = this.endOf(index);
            return a && b ? gcDist(a, b) : 0;
        }
        /** Track of a leg at its start, magnetic; null when it has none. */
        track(index) { const c = this.calc(index), i = this.list[index]; if ((c === null || c === void 0 ? void 0 : c.initialDtk) !== undefined && !isHold(i))
            return c.initialDtk; const a = this.endOf(index - 1), b = this.endOf(index); return i && isHold(i) ? i.leg.course : a && b && !i.gap ? wrap360(gcCourse(a, b) - this.sim.get('MAGVAR', 'degrees')) : null; }
        /** Along the route from here to the end of a leg. */
        toGo(index) { let d = this.nav.dist; for (let i = this.act + 1; i <= index && i < this.list.length; i++)
            d += this.length(i); return d; }
        /** Index of the runway or the destination. */
        get last() { for (let i = this.list.length - 1; i >= 0; i--)
            if (this.list[i].phase !== 'miss')
                return i; return -1; }
        /** The path from the active leg on as points, for the maps. */
        path(max) {
            const out = [];
            for (let i = Math.max(1, this.act); i < Math.min(this.list.length, this.act + max); i++) {
                const c = this.calc(i);
                if (!c || this.list[i].gap)
                    continue;
                const V = isHold(this.list[i]) ? [...c.ingress, ...c.flightPath] : [...c.ingress, ...c.ingressToEgress, ...c.egress], L = [];
                for (const v of V) {
                    if (!L.length)
                        L.push({ lat: v.startLat, lon: v.startLon });
                    if (!msfsSdk.FlightPathUtils.isVectorGreatCircle(v)) {
                        const g = msfsSdk.FlightPathUtils.setGeoCircleFromVector(v, new msfsSdk.GeoCircle(new Float64Array(3), 0)), n = Math.min(24, Math.max(2, Math.ceil(v.distance / 1852 / 0.4))), a = new msfsSdk.GeoPoint(v.startLat, v.startLon), b = new msfsSdk.GeoPoint(0, 0);
                        for (let k = 1; k < n; k++) {
                            g.offsetDistanceAlong(a, (v.distance / 1852 / R_NM) * (k / n), b, Math.PI);
                            L.push({ lat: b.lat, lon: b.lon });
                        }
                    }
                    L.push({ lat: v.endLat, lon: v.endLon });
                }
                if (L.length)
                    out.push(L);
            }
            return out;
        }
        // ---- flying it ----
        /** Called several times a second. on = the unit has power. */
        step(now, on) {
            const s = this.sim;
            if (!this.loaded || !on) {
                this.release(on);
                return;
            }
            const h = this.here();
            this.pos.get().set(h.lat, h.lon);
            this.gs.set(s.get('GROUND VELOCITY', 'knots'));
            this.hdg.set(s.get('PLANE HEADING DEGREES TRUE', 'degrees'));
            this.mv.set(s.get('MAGVAR', 'degrees'));
            this.tas.set(s.get('AIRSPEED TRUE', 'knots'));
            this.trk.set(this.groundTrack());
            const P = this.plan, ground = this.onGround();
            if (now - this.calcAt > 2000) {
                this.calcAt = now;
                if (!this.awaiting)
                    void P.calculate(Math.max(0, this.act - 1));
            } // legs that end at an altitude move with the climb, and turns with the speed
            if (!ground) {
                this.lnav.update();
                if (P.activeLateralLeg !== this.act) {
                    this.act = P.activeLateralLeg;
                    this.armed = false;
                    this.changed();
                }
            }
            this.output(ground);
        }
        output(ground) {
            var _a, _b, _c, _d, _e, _f;
            const n = this.nav, t = this.to, h = this.here(), c = this.calc(this.act), end = this.endOf(this.act), prev = this.endOf(this.act - 1), mv = this.mv.get();
            if (ground) {
                n.dtk = (c === null || c === void 0 ? void 0 : c.flightPath.length) ? wrap360(((_a = c.initialDtk) !== null && _a !== void 0 ? _a : 0) + c.courseMagVar) : end ? gcCourse(h, end) : 0;
                n.xtk = 0;
                n.dist = end ? gcDist(h, end) : 0;
                n.steer = n.dtk;
                n.suspended = false;
                n.heading = false;
            }
            else if (this.steer !== null)
                n.steer = this.lead(this.steer); // otherwise a gap: straight on along the last track
            else {
                n.steer = n.dtk;
                n.xtk = 0;
                n.dist = 0;
            }
            n.brg = end ? gcCourse(h, end) : n.dtk;
            if (!ground && (t.gap || (manual(t) && n.suspended)) && this.saidGap !== this.act) {
                this.saidGap = this.act;
                if (t.gap)
                    this.onMsg('NEXT LEG UNDEFINED');
            }
            const w = (name, unit, v) => { var _a, _b; const k = Math.abs(v) < 1e-9 ? 0 : v; if (this.wrote.get(name) !== k) {
                this.wrote.set(name, k);
                (_b = (_a = this.sim).setA) === null || _b === void 0 ? void 0 : _b.call(_a, name, unit, k);
            } };
            const txt = (name, v) => { var _a, _b; if (this.wrote.get(name) !== v) {
                this.wrote.set(name, v);
                (_b = (_a = this.sim).setS) === null || _b === void 0 ? void 0 : _b.call(_a, name, v);
            } }, r = Math.PI / 180, gs = Math.max(1, this.gs.get()), z = this.sim.get('E:ZULU TIME', 'seconds');
            if (!this.over || this.sim.get('GPS OVERRIDDEN', 'bool') <= 0) {
                this.over = true;
                this.wrote.clear();
                (_c = (_b = this.sim).setA) === null || _c === void 0 ? void 0 : _c.call(_b, 'GPS OVERRIDDEN', 'bool', 1);
            } // from here on the sim leaves these variables to us
            w('GPS IS ACTIVE FLIGHT PLAN', 'bool', 1);
            w('GPS IS ACTIVE WAY POINT', 'bool', 1);
            w('GPS IS DIRECTTO FLIGHTPLAN', 'bool', ((_d = this.from) === null || _d === void 0 ? void 0 : _d.ppos) ? 1 : 0);
            if (end) {
                w('GPS WP NEXT LAT', 'degrees', end.lat);
                w('GPS WP NEXT LON', 'degrees', end.lon);
            }
            txt('GPS WP NEXT ID', t.name.replace(/[()*]/g, ''));
            w('GPS WP PREV VALID', 'bool', prev ? 1 : 0);
            if (prev) {
                w('GPS WP PREV LAT', 'degrees', prev.lat);
                w('GPS WP PREV LON', 'degrees', prev.lon);
            }
            txt('GPS WP PREV ID', ((_f = (_e = this.from) === null || _e === void 0 ? void 0 : _e.name) !== null && _f !== void 0 ? _f : '').replace(/[()*]/g, ''));
            w('GPS WP DESIRED TRACK', 'radians', wrap360(n.dtk - mv) * r);
            w('GPS WP CROSS TRK', 'meters', -n.xtk * 1852);
            w('GPS WP DISTANCE', 'meters', n.dist * 1852);
            w('GPS WP BEARING', 'radians', wrap360(n.brg - mv) * r);
            w('GPS COURSE TO STEER', 'radians', wrap360(n.steer) * r);
            w('GPS WP ETE', 'seconds', Math.round(n.dist / gs * 3600));
            w('GPS WP ETA', 'seconds', Math.round(z + n.dist / gs * 3600));
            const all = this.last >= this.act ? this.toGo(this.last) : 0;
            w('GPS ETE', 'seconds', Math.round(all / gs * 3600));
            w('GPS ETA', 'seconds', Math.round(z + all / gs * 3600));
            w('GPS GROUND SPEED', 'meters per second', this.sim.get('GROUND VELOCITY', 'meters per second'));
            w('GPS POSITION LAT', 'degrees', h.lat);
            w('GPS POSITION LON', 'degrees', h.lon);
            w('GPS POSITION ALT', 'meters', this.sim.get('PLANE ALTITUDE', 'meters'));
            const trk = this.groundTrack();
            w('GPS GROUND TRUE TRACK', 'radians', trk * r);
            w('GPS GROUND MAGNETIC TRACK', 'radians', wrap360(trk - mv) * r);
            w('GPS GROUND TRUE HEADING', 'radians', this.hdg.get() * r);
            w('GPS MAGVAR', 'radians', mv * r);
            w('GPS IS APPROACH LOADED', 'bool', this.arr.appr ? 1 : 0);
            w('GPS IS APPROACH ACTIVE', 'bool', t.phase === 'app' ? 1 : 0);
            w('GPS APPROACH MODE', 'number', t.phase === 'miss' ? 3 : t.phase === 'app' ? 2 : 0);
            this.sim.setL('EMB120_FMS_ACT', 1);
            this.sim.setL('EMB120_FMS_XTK', n.xtk);
        }
        groundTrack() { const e = this.sim.get('VELOCITY WORLD X', 'knots'), n = this.sim.get('VELOCITY WORLD Z', 'knots'); return Math.hypot(e, n) > 3 ? wrap360(Math.atan2(e, n) * 180 / Math.PI) : this.hdg.get(); }
        /** In a turn of the route the autopilot's bank lags: it is told the course a few seconds ahead. */
        lead(steer) {
            var _a;
            const st = this.state, c = st && this.calc(st.globalLegIndex);
            if (!st || !c || this.nav.heading)
                return steer;
            const v = msfsSdk.LNavUtils.getVectorsForTransitionMode(c, (_a = st.transitionMode) !== null && _a !== void 0 ? _a : msfsSdk.LNavTransitionMode.None, st.isSuspended)[st.vectorIndex];
            if (!v || msfsSdk.FlightPathUtils.isVectorGreatCircle(v))
                return steer;
            const nm = msfsSdk.FlightPathUtils.getVectorTurnRadius(v) * R_NM, rate = clamp$1((this.gs.get() / 3600 / Math.max(nm, 0.1)) * 180 / Math.PI, 0, 4);
            return wrap360(steer + (msfsSdk.FlightPathUtils.getVectorTurnDirection(v) === 'right' ? 1 : -1) * rate * 3);
        }
        /** Gives the GPS back to the sim's flight plan; without power, no plan at all. */
        release(on) {
            var _a, _b, _c, _d;
            if (on && this.over) {
                this.over = false;
                this.wrote.clear();
                (_b = (_a = this.sim).setA) === null || _b === void 0 ? void 0 : _b.call(_a, 'GPS OVERRIDDEN', 'bool', 0);
                this.sim.setL('EMB120_FMS_ACT', 0);
            }
            else if (!on && this.over && this.wrote.get('GPS IS ACTIVE FLIGHT PLAN') !== 0) {
                this.wrote.set('GPS IS ACTIVE FLIGHT PLAN', 0);
                (_d = (_c = this.sim).setA) === null || _d === void 0 ? void 0 : _d.call(_c, 'GPS IS ACTIVE FLIGHT PLAN', 'bool', 0);
            }
        }
        // ---- loading and telling ----
        /** A whole route from the EFB or the world map; returns what the data base does not have. */
        async load(r) {
            var _a;
            const miss = [], port = async (id) => { if (!id)
                return null; const a = await this.airport(id); if (!a)
                miss.push(id); return a; };
            const [o, d, x] = [await port(r.orig), await port(r.dest), await port(r.altn)];
            this.clear();
            this.setOrig(o);
            this.setDest(d);
            this.altn = x;
            this.cruise = r.cruiseFt;
            this.flight = r.flight;
            if (o && (r.depRwy || r.sid))
                miss.push(...await this.setDep({ rwy: r.depRwy, sid: r.sid, trans: r.sidTrans }));
            if (d && (r.arrRwy || r.star || r.appr))
                miss.push(...await this.setArr({ rwy: r.arrRwy, star: r.star, trans: r.starTrans, appr: r.appr, apprTrans: r.apprTrans }));
            let prev = null;
            const sidEnd = this.sec.dep[this.sec.dep.length - 1];
            if (sidEnd && toFix(sidEnd) && sidEnd.pos)
                prev = Object.assign(Object.assign({ ident: sidEnd.name }, sidEnd.pos), { icao: sidEnd.leg.fixIcaoStruct, what: '' });
            const L = [];
            for (const p of r.legs) {
                const known = p.lat !== 0 || p.lon !== 0, all = await this.find(p.ident, known ? p : this.here()).catch(() => []), near = known ? all.find((f) => gcDist(f, p) < 3) : all[0], f = near !== null && near !== void 0 ? near : (known ? { ident: p.ident, lat: p.lat, lon: p.lon, icao: null, what: 'POSITION' } : null);
                if (!f) {
                    miss.push(p.ident);
                    prev = null;
                    continue;
                }
                const via = p.via && p.via !== 'DCT' ? p.via : '';
                if (via && (prev === null || prev === void 0 ? void 0 : prev.icao)) {
                    const w = await this.airway(prev.icao, via).catch(() => null), W = (_a = w === null || w === void 0 ? void 0 : w.waypoints) !== null && _a !== void 0 ? _a : [], id = (k) => k.icaoStruct.ident.trim(), a = W.findIndex((k) => id(k) === (prev === null || prev === void 0 ? void 0 : prev.ident)), b = W.findIndex((k) => id(k) === f.ident);
                    if (a >= 0 && b >= 0 && a !== b)
                        for (const k of a < b ? W.slice(a + 1, b) : W.slice(b + 1, a).reverse())
                            L.push([{ ident: id(k), lat: k.lat, lon: k.lon, icao: k.icaoStruct, what: 'FIX' }, via]);
                }
                L.push([f, via]);
                prev = f;
            }
            this.sec.enr = L.map(([f, via]) => this.point(f, 'enr', via));
            this.apply(this.first());
            return miss;
        }
        export() {
            const id = (a) => { var _a; return (_a = a === null || a === void 0 ? void 0 : a.icaoStruct.ident.trim()) !== null && _a !== void 0 ? _a : ''; };
            return { orig: id(this.orig), dest: id(this.dest), altn: id(this.altn), cruiseFt: this.cruise, flight: this.flight, depRwy: this.dep.rwy, sid: this.dep.sid, sidTrans: this.dep.trans, star: this.arr.star, starTrans: this.arr.trans, arrRwy: this.arr.rwy, appr: this.arr.appr, apprTrans: this.arr.apprTrans, act: this.act,
                legs: this.list.map((i, k) => { var _a, _b; const e = this.endOf(k); return { ident: i.name, lat: (_a = e === null || e === void 0 ? void 0 : e.lat) !== null && _a !== void 0 ? _a : 0, lon: (_b = e === null || e === void 0 ? void 0 : e.lon) !== null && _b !== void 0 ? _b : 0, via: i.via, phase: i.phase, disc: !!i.gap, fix: !i.gap && (toFix(i) || i.leg.type === msfsSdk.LegType.IF), altDesc: i.altDesc, alt1: i.alt1, alt2: i.alt2, spd: i.spd }; }) };
        }
    }

    const W = 512, ROW = (i) => 33 + i * 74.9; // line keys sit at these heights of the 372 px page (tools/fmc.mjs)
    const ll = (v, pos, neg, n) => {
        const t = Math.round(Math.abs(v) * 600), d = Math.floor(t / 600);
        return `${v < 0 ? neg : pos}${String(d).padStart(n, '0')}\u00b0${((t % 600) / 10).toFixed(1).padStart(4, '0')}`;
    };
    const hm = (h) => { if (!isFinite(h) || h > 99)
        return '--+--'; const m = Math.round(h * 60); return `${String(Math.floor(m / 60)).padStart(2, '0')}+${String(m % 60).padStart(2, '0')}`; };
    const hdg = (d) => String(Math.round(wrap360(d)) % 360 || 360).padStart(3, '0');
    const ALT_MARK = { '': '', AT: '', A: 'A', B: 'B', AB: 'A' };
    /** Speed and altitude limits of a leg: 220/A7000B9000. */
    const limits = (i) => `${i.spd ? `${i.spd}/` : ''}${i.altDesc ? (i.altDesc === 'AB' ? `A${Math.min(i.alt1, i.alt2)}B${Math.max(i.alt1, i.alt2)}` : `${ALT_MARK[i.altDesc]}${i.alt1}`) : ''}`;
    /**
     * FMC control display unit of the lower centre panel (Universal type, 5 line keys a side): the pages over the route of fms.ts, which the autopilot's LNAV, the EHSI and the MFD follow. Runways, SIDs, STARs,
     * approaches and airways come from the sim's data base; the route can be typed in, or loaded from the EFB or the world map. VNAV is advisory. It also tunes the radios.
     */
    class Fmc {
        constructor(sim, db) {
            this.sim = sim;
            this.db = db;
            this.page = 'INIT';
            this.sub = 0;
            this.pad = '';
            this.msgs = [];
            this.unread = false;
            this.note = '';
            this.wrong = false; // the entry was refused: typing starts a new one, BACK corrects it
            this.on = true;
            this.bright = 0;
            this.core = null;
            this.pos = null;
            this.reserve = 800;
            this.desc = { alt: 0, before: 0 };
            this.speeds = {};
            this.busy = false;
            this.pick = null;
            this.clearing = false;
            this.turn = '';
            this.holding = { fix: null, course: 0, turn: 'R', minutes: 1, miles: 0 };
            this.seen = -1;
            this.seenAt = 0;
            this.told = -1;
            this.toldAt = 0;
            this.tod = 0;
            this.near = {};
        }
        /** The route, made when the unit first runs. */
        get fms() {
            if (this.core)
                return this.core;
            if (!this.db)
                throw new Error('no data base');
            const f = this.core = new Fms(this.sim, this.db.client, this.db.bus), on = this.db.bus.getSubscriber(), out = this.db.bus.getPublisher();
            f.onMsg = (s) => this.msg(s);
            on.on('emb120_route_load').handle((r) => { void f.load(r).then((missing) => { this.loaded(missing); out.pub('emb120_route_load_result', { id: r.id, ok: missing.length === 0, missing }, true, false); }, () => out.pub('emb120_route_load_result', { id: r.id, ok: false, missing: ['DATA BASE'] }, true, false)); });
            on.on('emb120_route_get').handle(() => { this.told = -1; this.toldAt = 0; });
            on.on('emb120_vspeeds').handle((v) => { const n = { V1: v.v1, VR: v.vr, V2: v.v2, VFS: v.vfs, VREF: v.vref }; for (const k of Object.keys(n))
                if (n[k])
                    this.speeds[k] = Math.round(n[k]); });
            return f;
        }
        loaded(missing) { this.msg(missing.length ? `NOT FOUND: ${missing.slice(0, 2).join(' ')}` : 'ROUTE LOADED'); }
        gs() { return this.sim.get('GROUND VELOCITY', 'knots'); }
        ete(d) { const g = this.gs(); return g > 30 ? d / g : Infinity; }
        /** True to magnetic, as text. */
        mag(t) { return hdg(t - this.sim.get('MAGVAR', 'degrees')); }
        utc(h) { if (!isFinite(h))
            return ''; const m = Math.round(this.sim.get('E:ZULU TIME', 'seconds') / 60 + h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}${String(m % 60).padStart(2, '0')}Z`; }
        toDest() { const f = this.fms; return f.loaded && f.dest && f.last >= f.act ? f.toGo(f.last) : NaN; }
        msg(s) { this.note = s; this.wrong = /^(INVALID|NOT |.* NOT (AT|ON) )/.test(s); if (this.msgs[0] !== s) {
            this.msgs = [s, ...this.msgs].slice(0, 4);
            this.unread = true;
        } }
        open(p) { this.page = p; this.sub = 0; this.note = ''; this.clearing = false; }
        choose(p) { this.pick = p; this.open('SEL'); if (!p.items.length)
            this.note = 'NONE IN DATA BASE';
        else {
            const k = p.items.findIndex((i) => i.on);
            if (k > 0)
                this.sub = Math.floor(k / 8);
        } }
        /** Runs something that waits for the data base; one at a time. */
        run(p, then) { if (this.busy)
            return; this.busy = true; p.then((v) => { this.busy = false; then(v); }, () => { this.busy = false; this.msg('DATA BASE FAIL'); }); }
        /** The fix meant by an entry; when there are several, a list to choose from, the nearest first. */
        fix(entry, ref, put) {
            const back = this.page;
            if (this.busy)
                return;
            this.run(this.fms.find(entry, ref !== null && ref !== void 0 ? ref : this.fms.here()), (all) => {
                if (!all.length) {
                    this.msg(/^[A-Z0-9]{1,5}$/.test(entry) ? 'NOT IN DATA BASE' : 'INVALID ENTRY');
                    return;
                }
                const done = (f) => { this.pad = ''; if (this.page === 'SEL')
                    this.open(back); put(f); };
                if (all.length === 1) {
                    done(all[0]);
                    return;
                }
                const o = ref !== null && ref !== void 0 ? ref : this.fms.here();
                this.choose({ title: `WHICH ${entry}`, back, items: all.map((f) => ({ text: `${f.what}`, note: `${this.mag(gcCourse(o, f))}\u00b0 ${gcDist(o, f).toFixed(0)} NM`, go: () => done(f) })) });
            });
        }
        port(entry, put) { if (!/^[A-Z0-9]{2,5}$/.test(entry)) {
            this.msg('INVALID ENTRY');
            return;
        } this.run(this.fms.airport(entry), (a) => { if (a) {
            this.pad = '';
            put(a);
        }
        else
            this.msg('NOT IN DATA BASE'); }); }
        /** A number from the scratchpad within limits, or a message. */
        num(s, lo, hi, put) {
            const v = Number(s.replace(/^FL(\d{2,3})$/, '$100'));
            if (s === '' || !(v >= lo && v <= hi)) {
                this.msg('INVALID ENTRY');
                return;
            }
            put(v);
            this.pad = '';
        }
        // ---- procedures ----
        setDep(d, next) { this.run(this.fms.setDep(d), (m) => { if (m.length)
            this.msg(`NOT FOUND: ${m[0]}`); (next !== null && next !== void 0 ? next : (() => this.open('DEP')))(); }); }
        setArr(a, next) { this.run(this.fms.setArr(a), (m) => { if (m.length)
            this.msg(`NOT FOUND: ${m[0]}`); (next !== null && next !== void 0 ? next : (() => this.open('ARR')))(); }); }
        pickDepRwy() {
            var _a, _b;
            const f = this.fms, L = f.runways(f.orig);
            this.choose({ title: `${(_b = (_a = f.orig) === null || _a === void 0 ? void 0 : _a.icaoStruct.ident) !== null && _b !== void 0 ? _b : ''} RUNWAY`, back: 'DEP', items: L.map((r) => { const d = r.designation.padStart(/\D$/.test(r.designation) ? 3 : 2, '0'); return { text: d, note: `${Math.round(r.length)} M`, on: f.dep.rwy === d, go: () => { const keep = f.sids(d).some((p) => p.name.trim() === f.dep.sid); this.setDep(Object.assign(Object.assign(Object.assign({}, f.dep), { rwy: d }), (keep ? {} : { sid: '', trans: '' })), keep || !f.sids(d).length ? undefined : () => this.pickSid()); } }; }) });
        }
        pickSid() {
            const f = this.fms;
            this.choose({ title: `SID ${f.dep.rwy ? `RW${f.dep.rwy}` : ''}`, back: 'DEP', none: () => this.setDep(Object.assign(Object.assign({}, f.dep), { sid: '', trans: '' })),
                items: f.sids().map((p) => { const n = p.name.trim(); return { text: n, on: f.dep.sid === n, go: () => this.setDep(Object.assign(Object.assign({}, f.dep), { sid: n, trans: '' }), p.enRouteTransitions.length ? () => this.pickSidTrans() : undefined) }; }) });
        }
        pickSidTrans() {
            const f = this.fms, p = f.sids().find((x) => x.name.trim() === f.dep.sid);
            if (!p) {
                this.msg('SELECT SID');
                return;
            }
            this.choose({ title: `${f.dep.sid} TRANSITION`, back: 'DEP', none: () => this.setDep(Object.assign(Object.assign({}, f.dep), { trans: '' })), items: p.enRouteTransitions.map((t) => ({ text: t.name.trim(), on: f.dep.trans === t.name.trim(), go: () => this.setDep(Object.assign(Object.assign({}, f.dep), { trans: t.name.trim() })) })) });
        }
        pickStar() {
            const f = this.fms;
            this.choose({ title: `STAR ${f.arr.rwy ? `RW${f.arr.rwy}` : ''}`, back: 'ARR', none: () => this.setArr(Object.assign(Object.assign({}, f.arr), { star: '', trans: '' })),
                items: f.stars().map((p) => { const n = p.name.trim(); return { text: n, on: f.arr.star === n, go: () => this.setArr(Object.assign(Object.assign({}, f.arr), { star: n, trans: '' }), p.enRouteTransitions.length ? () => this.pickStarTrans() : undefined) }; }) });
        }
        pickStarTrans() {
            const f = this.fms, p = f.stars().find((x) => x.name.trim() === f.arr.star);
            if (!p) {
                this.msg('SELECT STAR');
                return;
            }
            this.choose({ title: `${f.arr.star} TRANSITION`, back: 'ARR', none: () => this.setArr(Object.assign(Object.assign({}, f.arr), { trans: '' })), items: p.enRouteTransitions.map((t) => ({ text: t.name.trim(), on: f.arr.trans === t.name.trim(), go: () => this.setArr(Object.assign(Object.assign({}, f.arr), { trans: t.name.trim() })) })) });
        }
        pickAppr() {
            var _a, _b;
            const f = this.fms;
            this.choose({ title: `${(_b = (_a = f.dest) === null || _a === void 0 ? void 0 : _a.icaoStruct.ident) !== null && _b !== void 0 ? _b : ''} APPROACH`, back: 'ARR', none: () => this.setArr(Object.assign(Object.assign({}, f.arr), { appr: '', apprTrans: '' })),
                items: f.approaches().map((a) => { const n = apprName(a); return { text: n, on: f.arr.appr === n, go: () => this.setArr(Object.assign(Object.assign({}, f.arr), { appr: n, apprTrans: '' }), a.transitions.some((t) => t.name.trim()) ? () => this.pickApprTrans() : undefined) }; }) });
        }
        pickApprTrans() {
            const f = this.fms, a = f.findApproach(f.arr.appr);
            if (!f.arr.appr || !a) {
                this.msg('SELECT APPROACH');
                return;
            }
            this.choose({ title: `${f.arr.appr} VIA`, back: 'ARR', none: () => this.setArr(Object.assign(Object.assign({}, f.arr), { apprTrans: '' })), items: a.transitions.filter((t) => t.name.trim()).map((t) => ({ text: t.name.trim(), on: f.arr.apprTrans === t.name.trim(), go: () => this.setArr(Object.assign(Object.assign({}, f.arr), { apprTrans: t.name.trim() })) })) });
        }
        pickArrRwy() {
            var _a, _b;
            const f = this.fms;
            this.choose({ title: `${(_b = (_a = f.dest) === null || _a === void 0 ? void 0 : _a.icaoStruct.ident) !== null && _b !== void 0 ? _b : ''} RUNWAY`, back: 'ARR', items: f.runways(f.dest).map((r) => { const d = r.designation.padStart(/\D$/.test(r.designation) ? 3 : 2, '0'); return { text: d, note: `${Math.round(r.length)} M`, on: f.arr.rwy === d, go: () => { const a = f.arr.appr && f.approaches(d).some((x) => apprName(x) === f.arr.appr), s = f.stars(d).some((p) => p.name.trim() === f.arr.star); this.setArr({ rwy: d, star: s ? f.arr.star : '', trans: s ? f.arr.trans : '', appr: a ? f.arr.appr : '', apprTrans: a ? f.arr.apprTrans : '' }); } }; }) });
        }
        /** Airways of a fix of the route, then the points of the one chosen: the points up to it go into the route. */
        pickAirway(entry) {
            const f = this.fms, L = f.list, named = entry ? L.findIndex((i) => i.name === entry && !i.gap) : -1;
            if (entry && named < 0) {
                this.msg('NOT IN ROUTE');
                return;
            }
            let k = named;
            if (k < 0) {
                k = L.length - 1;
                while (k > 0 && (L[k].phase !== 'enr' || L[k].gap || isHold(L[k])))
                    k--;
                if (k <= 0) {
                    k = L.length - 1;
                    while (k > 0 && (L[k].phase !== 'dep' || L[k].gap))
                        k--;
                }
            }
            const at = L[k];
            if (!at) {
                this.msg('NO ROUTE');
                return;
            }
            this.pad = '';
            this.run(f.airways(at.leg.fixIcaoStruct), (names) => this.choose({ title: `AIRWAYS AT ${at.name}`, back: 'LIST', items: names.map((n) => ({ text: n, go: () => this.run(f.airway(at.leg.fixIcaoStruct, n), (w) => {
                        var _a, _b, _c, _d, _e;
                        const P = (_a = w === null || w === void 0 ? void 0 : w.waypoints) !== null && _a !== void 0 ? _a : [], o = { lat: (_c = (_b = P[0]) === null || _b === void 0 ? void 0 : _b.lat) !== null && _c !== void 0 ? _c : 0, lon: (_e = (_d = P[0]) === null || _d === void 0 ? void 0 : _d.lon) !== null && _e !== void 0 ? _e : 0 }, here = P.findIndex((p) => p.icaoStruct.ident.trim() === at.name);
                        this.choose({ title: `${n} EXIT`, back: 'LIST', items: P.filter((_p, i) => i !== here).map((p) => { var _a; return ({ text: p.icaoStruct.ident.trim(), note: `${gcDist((_a = P[here]) !== null && _a !== void 0 ? _a : o, p).toFixed(0)} NM`, go: () => this.run(f.addAirway(f.list.indexOf(at), n, p.icaoStruct.ident.trim()), (bad) => { this.open('LEGS'); if (bad)
                                    this.msg(bad); }) }); }) });
                    }) })) }));
        }
        nearest(type, title) {
            var _a;
            var _b;
            const f = this.fms, h = f.here(), N = ((_a = (_b = this.near)[type]) !== null && _a !== void 0 ? _a : (_b[type] = { found: new Map() }));
            this.run((async () => {
                var _a;
                (_a = N.session) !== null && _a !== void 0 ? _a : (N.session = await f.db.startNearestSearchSessionWithIcaoStructs(type));
                const r = await N.session.searchNearest(h.lat, h.lon, 200 * 1852, 24), key = (i) => `${i.type}${i.region}${i.airport}${i.ident}`;
                for (const i of r.removed)
                    N.found.delete(key(i));
                for (const i of r.added)
                    N.found.set(key(i), i);
                const T = type === msfsSdk.FacilitySearchType.Airport ? msfsSdk.FacilityType.Airport : type === msfsSdk.FacilitySearchType.Vor ? msfsSdk.FacilityType.VOR : msfsSdk.FacilityType.NDB;
                return (await Promise.all([...N.found.values()].map((i) => f.db.tryGetFacility(T, i, 0)))).filter((x) => !!x).sort((a, b) => gcDist(h, a) - gcDist(h, b)).slice(0, 24);
            })(), (L) => this.choose({ title, back: 'LIST', items: L.map((x) => ({ text: x.icaoStruct.ident.trim(), note: `${this.mag(gcCourse(h, x))}\u00b0 ${gcDist(h, x).toFixed(0)} NM`, go: () => { this.pad = x.icaoStruct.ident.trim(); this.note = ''; } })) }));
        }
        /** What an entry on a line of LEGS does: before that leg. */
        editLeg(k, x) {
            var _a;
            const f = this.fms, w = f.list[k];
            if (!x) {
                if (w && !w.gap)
                    this.pad = w.name.replace(/[()]/g, '');
                return;
            }
            if (x === '-') {
                if (w && f.remove(k))
                    this.pad = '';
                else
                    this.msg('NOT ALLOWED');
                return;
            }
            if (x === '.') {
                if (w && !w.gap) {
                    f.overfly(w);
                    this.pad = '';
                }
                return;
            }
            if (x === 'GAP') {
                if (w && f.addGap(k))
                    this.pad = '';
                else
                    this.msg('NOT ALLOWED');
                return;
            }
            const a = /^([A-Z]{1,2}\d{1,4}[A-Z]?)[/.]([A-Z0-9]{2,5})$/.exec(x); // an airway and its exit: UZ21/NAXOP
            if (a) {
                let p = k - 1;
                while (p > 0 && ((_a = f.list[p]) === null || _a === void 0 ? void 0 : _a.gap))
                    p--;
                this.run(f.addAirway(p, a[1], a[2]), (bad) => { if (bad)
                    this.msg(bad);
                else
                    this.pad = ''; });
                return;
            }
            this.fix(x, k > 0 ? f.endOf(k - 1) : null, (p) => { const at = w ? f.list.indexOf(w) : f.list.length; f.insert(at < 0 ? f.list.length : at, [p]); });
        }
        /** 8000 at, A8000 at or above, B8000 at or below, A7000B9000 between, 220/ a speed, 220/A8000 both, - none. */
        editLimit(i, x) {
            var _a;
            const f = this.fms, bad = () => this.msg('INVALID ENTRY');
            if (!x) {
                this.pad = limits(i);
                return;
            }
            if (x === '-') {
                f.constrain(i, '', 0);
                f.limit(i, 0);
                this.pad = '';
                return;
            }
            const m = /^(?:(\d{2,3})\/)?(.*)$/.exec(x), spd = Number((_a = m[1]) !== null && _a !== void 0 ? _a : 0), alt = (s) => (/^FL/.test(s) ? Number(s.slice(2)) * 100 : Number(s)), q = /^([AB]?)((?:FL)?\d{2,5})(?:B((?:FL)?\d{2,5}))?$/.exec(m[2]);
            if ((m[2] && !q) || (m[1] && (spd < 90 || spd > 300)) || (q && (alt(q[2]) > 32000 || (q[3] && (q[1] !== 'A' || alt(q[3]) <= alt(q[2])))))) {
                bad();
                return;
            }
            if (spd)
                f.limit(i, spd);
            if (q) {
                if (q[3])
                    f.constrain(i, 'AB', alt(q[3]), alt(q[2]));
                else
                    f.constrain(i, q[1] === 'A' ? 'A' : q[1] === 'B' ? 'B' : 'AT', alt(q[2]));
            }
            this.pad = '';
        }
        /** The limit that calls for the earliest descent, or the target typed in: where it is, how far, and the way to it. */
        descent() {
            var _a;
            const f = this.fms, now = this.sim.get('INDICATED ALTITUDE', 'feet'), all = this.toDest();
            if (!f.loaded)
                return null;
            let best = null, slack = Infinity;
            const take = (alt, dist, name) => { const s = dist - (now - alt) / 318.4; if (alt < now - 50 && dist > 0 && s < slack) {
                slack = s;
                best = { alt, dist, name };
            } };
            if (this.desc.alt && isFinite(all)) {
                take(this.desc.alt, all - this.desc.before, 'TARGET');
                return best;
            }
            for (let i = f.act; i <= f.last; i++) {
                const w = f.list[i];
                if (w.phase === 'dep' || !w.altDesc || w.altDesc === 'A')
                    continue;
                take(w.alt1, f.toGo(i), w.name);
            }
            if (!best && f.dest && isFinite(all))
                take(Math.round(((_a = f.dest.runways[0]) === null || _a === void 0 ? void 0 : _a.elevation) * 3.28084 / 10) * 10 + 1500 || 1500, all - 5, 'DEST');
            return best;
        }
        // ---- pages ----
        view() {
            var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _q;
            const s = this.sim, f = this.fms, L = f.list, G = C.green, Y = C.cyan, box = '\u25a1\u25a1\u25a1\u25a1';
            const lk = (value, to) => ({ value, go: () => this.open(to) }), id = (a) => { var _a; return (_a = a === null || a === void 0 ? void 0 : a.icaoStruct.ident.trim()) !== null && _a !== void 0 ? _a : ''; };
            switch (this.page) {
                case 'MENU': return { title: 'INDEX', pages: 2, rows: this.sub === 0
                        ? [[lk('<IDENT/POS', 'INIT'), lk('TUNE>', 'TUNE')], [lk('<ROUTE', 'ROUTE'), lk('LEGS>', 'LEGS')], [lk('<DEPART', 'DEP'), lk('ARRIVE>', 'ARR')], [lk('<NAV', 'NAV'), lk('VNAV>', 'VNAV')], [lk('<DIRECT', 'DTO'), lk('LIST>', 'LIST')]]
                        : [[lk('<FUEL', 'FUEL'), lk('PERF>', 'PERF')], [{ value: '<HOLDING', go: () => this.openHold() }, lk('MSG>', 'MSG')]] };
                case 'INIT': {
                    const p = f.here(), accept = () => { this.pos = { lat: p.lat, lon: p.lon }; this.msg('POSITION ACCEPTED'); };
                    const z = s.get('E:ZULU TIME', 'seconds'), d2 = (v) => String(Math.floor(v)).padStart(2, '0');
                    return { title: 'IDENT / POS INIT', pages: 1, enter: accept, rows: [
                            [{ label: 'AIRCRAFT', value: 'EMB-120ER' }, { label: 'ENGINES', value: '2 X PW118' }],
                            [{ label: 'NAV DATA', value: 'SIM CURRENT' }, { label: 'UTC', value: `${d2(z / 3600)}:${d2((z / 60) % 60)}:${d2(z % 60)}` }],
                            [{ label: 'GPS POSITION', value: `${ll(p.lat, 'N', 'S', 2)} ${ll(p.lon, 'E', 'W', 3)}`, color: G }],
                            [{ label: 'FMC POSITION', value: this.pos ? `${ll(this.pos.lat, 'N', 'S', 2)} ${ll(this.pos.lon, 'E', 'W', 3)}` : `${box}${box}${box}`, color: this.pos ? G : C.amber }],
                            [lk('<INDEX', 'MENU'), this.pos ? lk('ROUTE>', 'ROUTE') : { value: 'ACCEPT>', color: C.amber, go: accept }]
                        ] };
                }
                case 'ROUTE': {
                    const put = (k) => (x) => {
                        if (!x) {
                            const w = f[k];
                            if (w)
                                this.pad = id(w);
                            return;
                        }
                        if (k === 'altn' && x === '-') {
                            f.setAltn(null);
                            this.pad = '';
                            return;
                        }
                        this.port(x, (a) => { if (k === 'orig')
                            f.setOrig(a);
                        else if (k === 'dest')
                            f.setDest(a);
                        else
                            f.setAltn(a); });
                    };
                    let total = 0;
                    for (let i = 1; i <= f.last; i++)
                        total += f.length(i);
                    if (this.sub === 1)
                        return { title: 'ROUTE', pages: 2, enter: put('altn'), rows: [
                                [{ label: 'ALTERNATE', value: f.altn ? id(f.altn) : '----', color: Y, go: put('altn') }, { label: 'DEST TO ALTN', value: f.altn && f.dest ? `${gcDist(f.dest, f.altn).toFixed(0)} NM` : '---' }],
                                [{ label: 'ALTN NAME', value: ((_b = (_a = f.altn) === null || _a === void 0 ? void 0 : _a.name) !== null && _b !== void 0 ? _b : '').replace(/^TT:.*/, '').slice(0, 15) || '---' }], [], [], [lk('<INDEX', 'MENU'), lk('LEGS>', 'LEGS')]
                            ] };
                    return { title: 'ROUTE', pages: 2, enter: (x) => put(f.orig ? 'dest' : 'orig')(x), rows: [
                            [{ label: 'ORIGIN', value: f.orig ? id(f.orig) : box, color: f.orig ? G : C.amber, go: put('orig') }, { label: 'DEST', value: f.dest ? id(f.dest) : box, color: f.dest ? G : C.amber, go: put('dest') }],
                            [{ label: 'CRUISE ALT', value: f.cruise ? (f.cruise >= 10000 ? `FL${Math.round(f.cruise / 100)}` : `${f.cruise} FT`) : '-----', color: Y, go: (x) => this.num(x, 0, 32000, (v) => { f.cruise = v <= 320 ? v * 100 : v; this.told = -1; }) },
                                { label: 'FLIGHT NO', value: f.flight || '-------', color: Y, go: (x) => { f.flight = x.slice(0, 7); this.pad = ''; this.told = -1; } }],
                            [{ label: 'DEPART', value: `<${[f.dep.rwy, f.dep.sid].filter(Boolean).join(' ') || '-----'}`, color: f.dep.rwy ? G : C.white, go: () => this.open('DEP') }, { label: 'ARRIVE', value: `${f.arr.appr || f.arr.star || f.arr.rwy || '-----'}>`, color: f.arr.appr || f.arr.star ? G : C.white, go: () => this.open('ARR') }],
                            [{ label: 'WORLD MAP ROUTE', value: '<LOAD', go: () => this.load() }, { label: `${L.filter((i) => !i.gap && !i.ppos && i.phase !== 'miss').length} POINTS`, value: `${Math.round(total)} NM` }],
                            [this.clearing ? { value: '<CONFIRM CLEAR', color: C.amber, go: () => { f.clear(); this.clearing = false; } } : { value: '<CLEAR', go: () => { this.clearing = L.length > 0; } }, lk('LEGS>', 'LEGS')]
                        ] };
                }
                case 'DEP': {
                    const p = f.sids().find((x) => x.name.trim() === f.dep.sid), first = f.list.find((i) => i.phase === 'dep' && i.altDesc), need = (go) => () => { if (f.orig)
                        go();
                    else
                        this.msg('ENTER ORIGIN'); };
                    return { title: `DEPART ${id(f.orig)}`, pages: 1, rows: [
                            [{ label: 'RUNWAY', value: `<${f.dep.rwy || '---'}`, color: f.dep.rwy ? G : C.amber, go: need(() => this.pickDepRwy()) }, { label: 'FIRST LIMIT', value: first ? limits(first) : '---' }],
                            [{ label: `SID (${f.sids().length})`, value: `<${f.dep.sid || '------'}`, color: f.dep.sid ? G : C.white, go: need(() => this.pickSid()) }, { label: 'TRANSITION', value: `${f.dep.trans || (p && !p.enRouteTransitions.length ? 'NONE' : '-----')}>`, color: f.dep.trans ? G : C.white, go: need(() => this.pickSidTrans()) }],
                            [{ label: 'POINTS', value: L.filter((i) => i.phase === 'dep' && !i.gap && !i.ppos).slice(1).map((i) => i.name).join(' ').slice(0, 34) || '---', color: C.white }], [],
                            [lk('<ROUTE', 'ROUTE'), lk('LEGS>', 'LEGS')]
                        ] };
                }
                case 'ARR': {
                    const need = (go) => () => { if (f.dest)
                        go();
                    else
                        this.msg('ENTER DEST'); }, r = f.runways(f.dest).find((x) => x.designation.padStart(/\D$/.test(x.designation) ? 3 : 2, '0') === f.arr.rwy), mhz = (_d = (_c = r === null || r === void 0 ? void 0 : r.ilsFrequency) === null || _c === void 0 ? void 0 : _c.freqMHz) !== null && _d !== void 0 ? _d : 0, ils = /^(ILS|LOC)/.test(f.arr.appr) && mhz > 0;
                    return { title: `ARRIVE ${id(f.dest)}`, pages: 1, rows: [
                            [{ label: 'RUNWAY', value: `<${f.arr.rwy || '---'}`, color: f.arr.rwy ? G : C.white, go: need(() => this.pickArrRwy()) }, ils ? { label: 'ILS TO NAV 1 STBY', value: `${mhz.toFixed(2)}>`, color: Y, go: () => { this.tune('NAV', 1, mhz.toFixed(2)); this.msg('ILS IN NAV 1 STBY'); } } : { label: 'ELEV', value: r ? `${Math.round(r.elevation * 3.28084)} FT` : '---' }],
                            [{ label: `STAR (${f.stars().length})`, value: `<${f.arr.star || '------'}`, color: f.arr.star ? G : C.white, go: need(() => this.pickStar()) }, { label: 'TRANSITION', value: `${f.arr.trans || '-----'}>`, color: f.arr.trans ? G : C.white, go: need(() => this.pickStarTrans()) }],
                            [{ label: `APPROACH (${f.approaches().length})`, value: `<${f.arr.appr || '------'}`, color: f.arr.appr ? G : C.white, go: need(() => this.pickAppr()) }, { label: 'VIA', value: `${f.arr.apprTrans || '-----'}>`, color: f.arr.apprTrans ? G : C.white, go: need(() => this.pickApprTrans()) }],
                            [{ label: 'POINTS', value: L.filter((i) => (i.phase === 'arr' || i.phase === 'app') && !i.ppos).map((i) => i.name).join(' ').slice(0, 34) || '---' }],
                            [lk('<ROUTE', 'ROUTE'), lk('LEGS>', 'LEGS')]
                        ] };
                }
                case 'SEL': {
                    const P = this.pick, n = (_e = P === null || P === void 0 ? void 0 : P.items.length) !== null && _e !== void 0 ? _e : 0, pages = Math.max(1, Math.ceil(n / 8)), at = Math.min(this.sub, pages - 1) * 8;
                    const cell = (k, right) => { const i = P === null || P === void 0 ? void 0 : P.items[at + k]; return i && { label: i.note, value: right ? `${i.text}>` : `<${i.text}`, color: i.on ? C.magenta : G, go: i.go }; };
                    return { title: (_f = P === null || P === void 0 ? void 0 : P.title) !== null && _f !== void 0 ? _f : '', pages, rows: [...[0, 1, 2, 3].map((i) => [cell(i, false), cell(i + 4, true)]), [{ value: '<RETURN', go: () => { var _a; return this.open((_a = P === null || P === void 0 ? void 0 : P.back) !== null && _a !== void 0 ? _a : 'ROUTE'); } }, (P === null || P === void 0 ? void 0 : P.none) && { value: 'NONE>', go: P.none }]] };
                }
                case 'LEGS': {
                    const first = Math.max(0, f.act - 1), pages = Math.max(1, Math.ceil((L.length - first + 1) / 5)), from = first + Math.min(this.sub, pages - 1) * 5, rows = [];
                    for (let i = from; i < from + 5; i++) {
                        const w = L[i];
                        if (!w) {
                            if (i === L.length)
                                rows.push([{ label: 'ADD', value: '-----', color: Y, go: (x) => { if (x)
                                            this.editLeg(i, x); } }]);
                            continue;
                        }
                        const on = i === f.act && L.length > 1, col = on ? C.magenta : i < f.act ? C.grey : w.phase === 'miss' ? Y : G, t = f.track(i), d = f.length(i), go = (x) => this.editLeg(i, x);
                        if (w.gap) {
                            rows.push([{ label: 'NO LINK - DELETE TO JOIN', value: '*GAP*', color: C.amber, go }]);
                            continue;
                        }
                        const via = isHold(w) ? `HOLD ${w.leg.turnDirection === 1 ? 'L' : 'R'}` : w.phase === 'miss' ? 'MISSED' : w.via || (w.fixed ? 'DIRECT' : ''), far = i >= f.act && L.length > 1 ? f.toGo(i) : 0;
                        rows.push([{ label: i <= first && !on ? 'FROM' : `${via ? `${via} ` : ''}${t === null ? '---' : hdg(t)}\u00b0 ${d ? `${d.toFixed(d < 10 ? 1 : 0)}NM` : ''}`, value: `${w.name}${w.leg.flyOver ? '*' : ''}`, color: col, go },
                            { label: i >= f.act && L.length > 1 ? `${far.toFixed(0)} NM ${this.utc(this.ete(far))}`.trim() : '', value: limits(w) || '-----', color: limits(w) ? (on ? C.magenta : C.white) : C.dim, go: (x) => this.editLimit(w, x) }]);
                    }
                    return { title: 'LEGS', pages, rows, enter: (x) => { let k = L.findIndex((i, n) => n >= f.act && (i.phase === 'arr' || i.phase === 'app')); if (k < 0)
                            k = L.length; this.editLeg(k, x); } };
                }
                case 'NAV': {
                    const own = f.loaded, sims = !own && s.get('GPS IS ACTIVE FLIGHT PLAN', 'bool') > 0, a = own ? f.to : undefined, none = !own && !sims, n = f.nav;
                    if (this.sub === 1) {
                        const h = a && isHold(a), next = L[f.act + 1], ahead = !!next && isHold(next);
                        return { title: 'NAV - MANEUVER', pages: 2, rows: [
                                [{ value: '<HOLDING', go: () => this.openHold() }, h ? { label: n.suspended ? 'IN HOLDING' : 'LEAVING', value: n.suspended ? 'PROCEED>' : 'HOLD ON>', color: C.amber, go: () => f.proceed(n.suspended) } : ahead ? { label: `HOLDING AT ${next.name}`, value: 'CANCEL HOLD>', go: () => { f.remove(f.act + 1); } } : undefined],
                                [lk('<DIRECT', 'DTO'), f.canMiss ? { label: f.missArmed ? 'ARMED' : f.arr.appr, value: 'MISSED APPR>', color: f.missArmed ? G : C.amber, go: () => { f.goMissed(); this.msg('MISSED APPROACH ARMED'); } } : undefined],
                                [lk('<DEPART', 'DEP'), lk('ARRIVE>', 'ARR')], [], [lk('<INDEX', 'MENU'), lk('LEGS>', 'LEGS')]
                            ] };
                    }
                    const to = a ? a.name : sims ? s.getString('GPS WP NEXT ID') : '', from = own ? (_h = (_g = f.from) === null || _g === void 0 ? void 0 : _g.name) !== null && _h !== void 0 ? _h : '' : sims ? s.getString('GPS WP PREV ID') : '', d = own ? n.dist : s.get('GPS WP DISTANCE', 'nautical miles'), xtk = crossTrack(s), all = this.toDest();
                    return { title: own ? ((a === null || a === void 0 ? void 0 : a.gap) ? 'NAV - NEXT LEG UNDEFINED' : `NAV${(a === null || a === void 0 ? void 0 : a.phase) === 'miss' ? ' - MISSED APPROACH' : (a === null || a === void 0 ? void 0 : a.phase) === 'app' ? ` - ${f.arr.appr}` : ''}`) : sims ? 'NAV - SIM FLIGHT PLAN' : 'NAV', pages: 2, rows: [
                            [{ label: 'FROM', value: from || '-----' }, { label: 'TO', value: `${to || '-----'}${a && isHold(a) ? ' HOLD' : ''}`, color: C.magenta }],
                            [{ label: 'DIST / ETE', value: none ? '---' : `${d.toFixed(1)} ${hm(this.ete(d))}`, color: G }, { label: 'DTK / TRK', value: `${own ? this.mag(n.dtk) : sims ? hdg(s.get('GPS WP DESIRED TRACK', 'degrees')) : '---'}\u00b0 ${hdg(s.get('GPS GROUND MAGNETIC TRACK', 'degrees'))}\u00b0`, color: G }],
                            [{ label: 'CROSS TRACK', value: none ? '---' : `${xtk < 0 ? 'L' : 'R'} ${Math.abs(xtk).toFixed(2)} NM` }, { label: 'GS / TAS', value: `${Math.round(this.gs())} ${Math.round(s.get('AIRSPEED TRUE', 'knots'))}`, color: G }],
                            [{ label: 'DEST', value: f.dest ? `${id(f.dest)} ${isFinite(all) ? `${all.toFixed(0)} NM` : ''}` : '-----' }, { label: 'DEST ETE / ETA', value: isFinite(all) ? `${hm(this.ete(all))} ${this.utc(this.ete(all))}` : '--+--' }],
                            [{ label: 'WIND', value: `${this.mag(s.get('AMBIENT WIND DIRECTION', 'degrees'))}\u00b0/${Math.round(s.get('AMBIENT WIND VELOCITY', 'knots'))}` }, { value: 'MNVR>', go: () => { this.sub = 1; } }]
                        ] };
                }
                case 'HOLD': {
                    const h = this.holding, k = h.fix ? L.indexOf(h.fix) : -1, off = k < 0 ? 0 : ((f.inbound(k) - h.course) * (h.turn === 'R' ? 1 : -1) + 720) % 360, entry = k < 0 ? '---' : off <= 110 || off >= 290 ? 'DIRECT' : off < 180 ? 'TEARDROP' : 'PARALLEL';
                    const setFix = (x) => { const i = L.findIndex((w, n) => n >= f.act && !w.gap && w.name === x); if (!x) {
                        this.openHold();
                        return;
                    } if (i < 0) {
                        this.msg('NOT IN ROUTE');
                        return;
                    } h.fix = L[i]; h.course = Math.round(f.inbound(i)) % 360 || 360; this.pad = ''; };
                    const arm = () => { if (k < 0) {
                        this.msg('ENTER FIX');
                        return;
                    } if (f.hold(k, Object.assign({}, h))) {
                        this.open('LEGS');
                        this.msg('HOLD ARMED');
                    }
                    else
                        this.msg('NOT ALLOWED'); };
                    return { title: 'HOLDING', pages: 1, enter: setFix, art: (c) => drawHold(c, 256, 243, h.course, h.turn), rows: [
                            [{ label: 'FIX', value: (_k = (_j = h.fix) === null || _j === void 0 ? void 0 : _j.name) !== null && _k !== void 0 ? _k : box, color: h.fix ? G : C.amber, go: setFix }, { label: 'INBOUND COURSE', value: `${hdg(h.course)}\u00b0`, color: Y, go: (x) => this.num(x, 1, 360, (v) => { h.course = v; }) }],
                            [{ label: 'TURN', value: h.turn === 'R' ? '<RIGHT' : '<LEFT', color: Y, go: () => { h.turn = h.turn === 'R' ? 'L' : 'R'; } }, { label: 'ENTRY', value: entry }],
                            [{ label: 'TIME', value: h.miles ? '---' : `${h.minutes.toFixed(1)} MIN`, color: Y, go: (x) => this.num(x, 0.5, 9, (v) => { h.minutes = v; h.miles = 0; }) }, { label: 'LEG DIST', value: h.miles ? `${h.miles.toFixed(1)} NM` : '---', color: Y, go: (x) => this.num(x, 0, 30, (v) => { h.miles = v; }) }],
                            [], [lk('<NAV', 'NAV'), { value: 'ARM HOLD>', color: C.amber, go: arm }]
                        ] };
                }
                case 'VNAV': {
                    const alt = s.get('INDICATED ALTITUDE', 'feet'), t = this.descent(), g = this.gs(), drop = t ? alt - t.alt : 0, need = drop / 318.4, D = (_l = t === null || t === void 0 ? void 0 : t.dist) !== null && _l !== void 0 ? _l : 0, vs = t && g > 30 ? `${-Math.round(drop / ((D / g) * 60) / 10) * 10} FPM` : '---'; // 3 deg = 318 ft/NM
                    const lim = L.slice(f.act, f.last + 1).find((i) => limits(i));
                    return { title: 'VNAV - ADVISORY', pages: 1, rows: [
                            [{ label: 'TARGET ALT', value: this.desc.alt ? `${this.desc.alt} FT` : 'AUTO', color: Y, go: (x) => { if (x === '-') {
                                        this.desc.alt = 0;
                                        this.pad = '';
                                    }
                                    else
                                        this.num(x, 0, 32000, (v) => { this.desc.alt = v; }); } }, { label: 'NM BEFORE DEST', value: `${this.desc.before}`, color: Y, go: (x) => this.num(x, 0, 200, (v) => { this.desc.before = v; }) }],
                            [{ label: 'DESCEND TO', value: t ? `${t.alt} FT` : '---', color: G }, { label: t ? `AT ${t.name}` : 'AT', value: t ? `${D.toFixed(0)} NM` : '---', color: G }],
                            [{ label: 'TOP OF DESCENT 3\u00b0', value: !t ? '---' : D > need ? `IN ${(D - need).toFixed(1)} NM` : 'PASSED', color: t && D <= need ? C.amber : G }, { label: 'VS NOW', value: vs, color: G }],
                            [{ label: 'NEXT LIMIT', value: lim ? `${lim.name} ${limits(lim)}` : '---' }], [lk('<INDEX', 'MENU'), lk('NAV>', 'NAV')]
                        ] };
                }
                case 'DTO': {
                    const next = L.map((w, i) => [w, i]).filter(([w, i]) => i >= Math.max(1, f.act) && !w.gap && !isHold(w) && f.endOf(i) && !/^\(/.test(w.name)), pages = Math.max(1, Math.ceil(next.length / 4)), at = Math.min(this.sub, pages - 1) * 4, h = f.here();
                    const rows = [[{ label: 'DIRECT TO', value: '-----', color: Y, go: (x) => { if (x)
                                    this.direct(x); } }, { label: 'TURN', value: `${{ '': 'AUTO', L: 'LEFT', R: 'RIGHT' }[this.turn]}>`, color: Y, go: () => { this.turn = this.turn === '' ? 'L' : this.turn === 'L' ? 'R' : ''; } }]];
                    for (const [w, i] of next.slice(at, at + 4)) {
                        const e = f.endOf(i);
                        rows.push([{ label: `${this.mag(gcCourse(h, e))}\u00b0 ${gcDist(h, e).toFixed(1)} NM`, value: `<${w.name}`, color: i === f.act ? C.magenta : G, go: (x) => this.goTo(i, x) }, ((_m = L[i - 1]) === null || _m === void 0 ? void 0 : _m.gap) ? undefined : { label: `FROM ${(_q = (_o = L[i - 1]) === null || _o === void 0 ? void 0 : _o.name) !== null && _q !== void 0 ? _q : ''}`, value: 'FLY LEG>', go: () => { if (f.activate(i))
                                    this.open('NAV'); } }]);
                    }
                    return { title: 'DIRECT TO', pages, rows, enter: (x) => this.direct(x) };
                }
                case 'LIST': return { title: 'LIST', pages: 1, enter: (x) => this.pickAirway(x), rows: [
                        [{ value: '<AIRWAYS', go: (x) => this.pickAirway(x) }, { value: 'ROUTE POINTS>', go: () => this.choose({ title: 'ROUTE POINTS', back: 'LIST', items: L.filter((w) => !w.gap && !w.ppos && !isHold(w) && !/^\(/.test(w.name)).map((w) => ({ text: w.name, note: w.via, go: () => { this.pad = w.name; } })) }) }],
                        [{ value: '<NEAR AIRPORTS', go: () => this.nearest(msfsSdk.FacilitySearchType.Airport, 'NEAREST AIRPORTS') }, { value: 'NEAR VOR>', go: () => this.nearest(msfsSdk.FacilitySearchType.Vor, 'NEAREST VOR') }],
                        [undefined, { value: 'NEAR NDB>', go: () => this.nearest(msfsSdk.FacilitySearchType.Ndb, 'NEAREST NDB') }], [], [lk('<INDEX', 'MENU'), lk('LEGS>', 'LEGS')]
                    ] };
                case 'FUEL': {
                    const lb = s.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7, l = s.get('FUEL LEFT QUANTITY', 'gallons') * lb, q = s.get('FUEL RIGHT QUANTITY', 'gallons') * lb;
                    const f1 = s.get('TURB ENG FUEL FLOW PPH:1', 'pounds per hour'), f2 = s.get('TURB ENG FUEL FLOW PPH:2', 'pounds per hour'), ff = f1 + f2, all = this.toDest();
                    const end = ff > 20 ? (l + q) / ff : Infinity, at = l + q - ff * (isFinite(all) ? this.ete(all) : Infinity), lbs = (v) => `${Math.round(v / 10) * 10}`;
                    return { title: 'FUEL - LB', pages: 1, rows: [
                            [{ label: 'LEFT', value: lbs(l), color: G }, { label: 'RIGHT', value: lbs(q), color: G }],
                            [{ label: 'TOTAL', value: lbs(l + q), color: G }, { label: 'FLOW 1 / 2 PPH', value: `${lbs(f1)} ${lbs(f2)}`, color: G }],
                            [{ label: 'ENDURANCE', value: hm(end) }, { label: 'RANGE', value: isFinite(end) && this.gs() > 30 ? `${Math.round(end * this.gs())} NM` : '---' }],
                            [{ label: 'RESERVE', value: `${this.reserve}`, color: Y, go: (x) => this.num(x, 0, 5700, (v) => { this.reserve = v; }) }, { label: 'AT DEST', value: isFinite(at) ? lbs(at) : '---', color: isFinite(at) && at < this.reserve ? C.amber : G }],
                            [lk('<INDEX', 'MENU'), lk('PERF>', 'PERF')]
                        ] };
                }
                case 'PERF': {
                    const gw = s.get('TOTAL WEIGHT', 'pounds'), fu = s.get('FUEL TOTAL QUANTITY WEIGHT', 'pounds'), ten = (v) => `${Math.round(v / 10) * 10}`;
                    const v = (k) => ({ label: k, value: this.speeds[k] ? `${this.speeds[k]} KT` : '---', color: Y, go: (x) => this.num(x, 60, 250, (n) => { this.speeds[k] = n; }) });
                    return { title: 'PERFORMANCE', pages: 1, rows: [
                            [{ label: 'GROSS WT LB', value: ten(gw), color: G }, { label: 'ZERO FUEL WT', value: ten(gw - fu), color: G }],
                            [v('V1'), v('VR')], [v('V2'), v('VFS')], [v('VREF'), { label: 'OAT / PRESS ALT', value: `${Math.round(s.get('AMBIENT TEMPERATURE', 'celsius'))}\u00b0C ${ten(s.get('PRESSURE ALTITUDE', 'feet'))}` }],
                            [lk('<INDEX', 'MENU'), lk('FUEL>', 'FUEL')]
                        ] };
                }
                case 'TUNE': {
                    const row = (n, i) => {
                        const q = (k) => s.get(`${n} ${k} FREQUENCY:${i}`, 'MHz').toFixed(n === 'COM' ? 3 : 2);
                        const swap = n === 'NAV' ? `NAV${i}_RADIO_SWAP` : i === 1 ? 'COM_STBY_RADIO_SWAP' : 'COM2_RADIO_SWAP';
                        return [{ label: `${n} ${i} - SWAP`, value: `<${q('ACTIVE')}`, color: G, go: () => s.key(swap) }, { label: 'STANDBY', value: q('STANDBY'), color: Y, go: (x) => this.tune(n, i, x) }];
                    };
                    const code = (x) => { if (/^[0-7]{4}$/.test(x)) {
                        s.key('XPNDR_SET', parseInt(x, 16));
                        this.pad = '';
                    }
                    else
                        this.msg('INVALID ENTRY'); }; // the event takes BCD
                    return { title: 'TUNE', pages: 1, enter: (x) => this.tune('COM', 1, x), rows: [row('COM', 1), row('COM', 2), row('NAV', 1), row('NAV', 2),
                            [{ label: 'ATC CODE', value: String(Math.round(s.get('TRANSPONDER CODE:1', 'number'))).padStart(4, '0'), color: Y, go: code }, lk('INDEX>', 'MENU')]] };
                }
                case 'MSG': return { title: 'MESSAGES', pages: 1, rows: [
                        ...[0, 1, 2, 3].map((i) => [this.msgs[i] ? { value: this.msgs[i], color: C.amber } : i ? undefined : { value: 'NO MESSAGES' }]),
                        [{ value: '<CLEAR', go: () => { this.msgs = []; } }, lk('INDEX>', 'MENU')]
                    ] };
            }
        }
        load() { if (this.db && !this.busy)
            this.run(this.db.planned().then((r) => (r ? this.fms.load(r) : null)), (m) => { if (m)
                this.loaded(m);
            else
                this.msg('NO ROUTE ON WORLD MAP'); }); }
        openHold() {
            const f = this.fms, L = f.list;
            let k = f.act;
            while (k < L.length && (L[k].gap || isHold(L[k]) || /^\(/.test(L[k].name)))
                k++;
            this.open('HOLD');
            const w = f.loaded ? L[k] : undefined;
            this.holding.fix = w !== null && w !== void 0 ? w : null;
            if (w)
                this.holding.course = Math.round(f.inbound(k)) % 360 || 360;
        }
        /** Direct to a leg of the route; with a course in the scratchpad, along that course to it. */
        goTo(i, x) {
            const crs = /^\d{1,3}$/.test(x) ? Number(x) : NaN;
            if (x && !(crs >= 1 && crs <= 360)) {
                this.msg('INVALID ENTRY');
                return;
            }
            if (this.fms.direct(i, this.turn, x ? crs : undefined)) {
                this.pad = '';
                this.turn = '';
                this.open('NAV');
            }
            else
                this.msg('NOT ALLOWED');
        }
        direct(x) {
            const f = this.fms, i = f.list.findIndex((w, k) => k >= Math.max(1, f.act) && !w.gap && !isHold(w) && w.name === x);
            if (i >= 0) {
                this.pad = '';
                this.goTo(i, '');
                return;
            }
            this.fix(x, null, (p) => { const n = f.insert(Math.max(f.act, 0), [p])[0]; this.goTo(f.list.indexOf(n), ''); });
        }
        /** 1182, 11825, 118.25 or 118.255 to the standby side. */
        tune(n, i, x) {
            const d = x.replace('.', ''), mhz = /^\d{4,6}$/.test(d) ? Number(d) / 10 ** (d.length - 3) : 0;
            if (n === 'COM' ? mhz < 118 || mhz >= 137 : mhz < 108 || mhz >= 118) {
                this.msg('INVALID ENTRY');
                return;
            }
            this.sim.key(n === 'NAV' ? `NAV${i}_STBY_SET_HZ` : i === 1 ? 'COM_STBY_RADIO_SET_HZ' : 'COM2_STBY_RADIO_SET_HZ', Math.round(mhz * 1e6));
            this.pad = '';
        }
        // ---- input ----
        get dark() { return !this.on || !powered(this.sim, 'radio') || cb(this.sim, 'J18', 'J26'); }
        /** A key of the keyboard or a line key: the id in tools/fmc.mjs. */
        key(id) {
            var _a, _b;
            if (id === 'PWR') {
                this.on = !this.on;
                return;
            }
            if (this.dark)
                return;
            const open = { DATA: 'INIT', NAV: 'NAV', VNAV: 'VNAV', DTO: 'DTO', LIST: 'LIST', FUEL: 'FUEL', TUNE: 'TUNE', PERF: 'PERF', MENU: 'MENU', MSG: 'MSG' };
            const sign = { HASH: '/', STAR: '.', SP: ' ', SIGN: '-' };
            if (open[id]) {
                if (id === 'NAV' && this.page === 'NAV') {
                    this.sub = (this.sub + 1) % 2;
                    return;
                }
                this.open(open[id]);
                if (id === 'MSG')
                    this.unread = false;
                return;
            }
            if (id === 'FPL') {
                this.open(this.page === 'ROUTE' ? 'LEGS' : 'ROUTE');
                return;
            }
            if (id === 'DIM') {
                this.bright = (this.bright + 1) % 3;
                return;
            }
            if (id === 'BACK') {
                this.wrong = false;
                if (this.note)
                    this.note = '';
                else if (this.pad)
                    this.pad = this.pad.slice(0, -1);
                else if (this.page === 'SEL' && this.pick)
                    this.open(this.pick.back);
                return;
            }
            const c = (_a = sign[id]) !== null && _a !== void 0 ? _a : (/^[A-Z0-9]$/.test(id) ? id : '');
            if (c) {
                if (this.wrong)
                    this.pad = '';
                this.wrong = false;
                this.note = '';
                if (this.pad.length < 17)
                    this.pad += c;
                return;
            }
            const v = this.view(), at = Math.min(this.sub, v.pages - 1);
            if (id === 'NEXT')
                this.sub = (at + 1) % v.pages;
            if (id === 'PREV')
                this.sub = (at + v.pages - 1) % v.pages;
            if (id === 'ENTER' && v.enter && (this.pad || this.page === 'INIT')) {
                this.note = '';
                v.enter(this.pad.trim());
            }
            const k = /^LSK_([LR])([1-5])$/.exec(id), cell = k ? (_b = v.rows[Number(k[2]) - 1]) === null || _b === void 0 ? void 0 : _b[k[1] === 'L' ? 0 : 1] : undefined;
            if (cell === null || cell === void 0 ? void 0 : cell.go) {
                this.note = '';
                cell.go(this.pad.trim());
            }
        }
        /** Touching a line on the glass works like its line key. */
        click(x, y) {
            const i = Math.round((y - ROW(0) - 8) / 74.9);
            if (i >= 0 && i < 5)
                this.key(`LSK_${x < W / 2 ? 'L' : 'R'}${i + 1}`);
        }
        /** Tells the maps and the EFB about the route when it has changed. */
        tell(now) {
            var _a;
            const f = this.fms;
            if (f.version !== this.seen && now - this.seenAt > 500) {
                this.seen = f.version;
                this.seenAt = now;
                fmc.path = f.loaded ? f.path(8) : [];
                fmc.pts = f.loaded ? f.list.slice(f.act, Math.max(f.last, f.act) + 1).map((w, k) => { var _a; return (Object.assign({ ident: w.gap ? '' : w.name.replace(/[()]/g, '') }, ((_a = f.endOf(f.act + k)) !== null && _a !== void 0 ? _a : { lat: 0, lon: 0 }))); }).filter((p) => p.ident && (p.lat || p.lon)) : [];
            }
            if (f.version !== this.told && now - this.toldAt > 1000) {
                this.told = f.version;
                this.toldAt = now;
                (_a = this.db) === null || _a === void 0 ? void 0 : _a.bus.getPublisher().pub('emb120_route', f.export(), true, true);
            }
            const t = f.loaded && this.sim.get('SIM ON GROUND', 'bool') <= 0 ? this.descent() : null, left = t ? t.dist - (this.sim.get('INDICATED ALTITUDE', 'feet') - t.alt) / 318.4 : 0; // told once, two miles before
            if (t && left < 2 && this.tod >= 2 && Math.abs(this.sim.get('VERTICAL SPEED', 'feet per minute')) < 300)
                this.msg('TOP OF DESCENT');
            this.tod = left;
        }
        draw(ctx, w, h) {
            var _a;
            ctx.fillStyle = '#020303';
            ctx.fillRect(0, 0, w, h);
            const now = this.sim.now();
            if (this.dark) {
                fmc.msg = false;
                if (this.core)
                    this.core.step(now, false);
                return;
            }
            this.fms.step(now, true);
            this.tell(now);
            fmc.msg = this.unread; // for the MSG annunciator of the EHSI
            const v = this.view();
            ctx.save();
            ctx.globalAlpha = [1, 0.7, 0.4][this.bright];
            text(ctx, v.title, W / 2, 11, C.cyan, 18, 'center');
            text(ctx, `${Math.min(this.sub, v.pages - 1) + 1}/${v.pages}`, W - 10, 11, C.white, 15, 'right');
            if (this.unread)
                text(ctx, 'MSG', 10, 11, C.amber, 15);
            (_a = v.art) === null || _a === void 0 ? void 0 : _a.call(v, ctx);
            v.rows.forEach((r, i) => r.forEach((c, k) => {
                var _a, _b, _c, _d, _e;
                if (!c)
                    return;
                const x = k ? W - 10 : 10, al = k ? 'right' : 'left', y = ROW(i), other = (_b = (_a = r[1 - k]) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : '', room = Math.max(9, 28 - other.length), n = (_d = (_c = c.value) === null || _c === void 0 ? void 0 : _c.length) !== null && _d !== void 0 ? _d : 0; // a long value takes smaller letters rather than running into the other column or, on the last line, under the scratchpad
                if (c.label)
                    text(ctx, c.label, x, y - 2, C.white, 17, al, 'normal');
                if (c.value)
                    text(ctx, c.value, x, y + (c.label ? 21 : 10), (_e = c.color) !== null && _e !== void 0 ? _e : C.white, i === 4 ? Math.min(30, Math.floor(128 / n / 0.55)) : n <= 13 && n <= room ? 30 : Math.max(17, Math.min(26, Math.floor((other ? 246 : 492) / n / 0.56))), al);
            }));
            const say = this.busy ? 'SEARCHING' : this.note;
            ctx.fillStyle = '#16211c';
            ctx.fillRect(136, 347, 240, 24);
            if (say)
                text(ctx, say, W / 2, 359, C.amber, say.length > 19 ? 15 : 20, 'center');
            else
                text(ctx, `${this.pad}${now % 1000 < 500 ? '_' : ''}`, 142, 359, C.white, 20);
            ctx.restore();
        }
    }
    /** The holding pattern, north up: the inbound leg ends at the star. */
    function drawHold(c, x, y, course, turn) {
        const r = 16, l = 44, s = turn === 'R' ? 1 : -1;
        c.save();
        c.translate(x, y);
        c.rotate(rad(course));
        c.strokeStyle = C.green;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, l / 2);
        c.lineTo(0, -l / 2);
        c.arc(s * r, -l / 2, r, s > 0 ? Math.PI : 0, s > 0 ? 0 : Math.PI, s < 0);
        c.lineTo(s * 2 * r, l / 2);
        c.arc(s * r, l / 2, r, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI : 0, s < 0);
        c.stroke();
        line(c, -5, 6, 0, -4, C.green, 2);
        line(c, 5, 6, 0, -4, C.green, 2);
        c.fillStyle = C.magenta;
        c.beginPath();
        c.arc(0, -l / 2, 4, 0, 7);
        c.fill();
        c.restore();
    }

    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    /**
     * Avtech audio panels, one for each pilot: what their keys and pull-on knobs do to the sim's radios. The sim has one pair of ears, so a receiver sounds if either
     * panel has it pulled out, at the louder of the two settings. VHF 3, HF and DME 2 are not fitted: their keys answer and give silence. MIC BOOM / MASK has nothing to change.
     * AUTO SEL (the receiver of the chosen transmitter sounds with its knob pushed in) and EMG (straight to VHF 1 or VHF 2, full volume) follow common practice.
     */
    class AudioPanels {
        constructor(sim) {
            this.sim = sim;
            this.sent = new Map();
            this.simTx = NaN;
            this.at = 0;
            this.first = true;
        }
        panel(side) {
            const g = (k) => this.sim.get(`L:EMB120_AUD${side}_${k}`, 'number'), main = clamp(70 + g('MV'), 0, 100) / 100;
            return { tx: g('TX'), emg: g('EMG') > 0, auto: g('AUT') > 0, filter: g('FLT') > 0, spk: g('SPK') > 0, mk: g('MK1') > 0 || g('MK2') > 0, mkh: g('MKH') > 0, main,
                on: (k) => (g(`${k}_ON`) > 0) !== (k === 'V1' || k === 'V2'), vol: (k) => clamp(70 + g(`${k}_VD`), 0, 100) * main / 0.7 };
        }
        /** Sends an event only when its value changes, so what the pilot does by other ways (ATC window, keys) stays. */
        send(k, v, quiet = false) { if (this.sent.get(k) === v)
            return; this.sent.set(k, v); if (!quiet)
            this.sim.key(k, v); }
        /** pw: power of the six radio heads. */
        step(pw) {
            const s = this.sim, P = [this.panel('L'), this.panel('R')], first = this.first;
            this.first = false;
            const live = (i) => pw[i] && radioMode(s, i) > 0;
            // transmitter: the sim's own choice (ATC window, a key) moves the panel, and the panel the sim
            const now = Math.round(s.get('PILOT TRANSMITTER TYPE', 'enum')), tx = P[0].emg ? 0 : P[0].tx < 2 ? P[0].tx : 4;
            if (tx !== this.sent.get('PILOT_TRANSMITTER_SET')) {
                this.send('PILOT_TRANSMITTER_SET', tx, first);
                this.simTx = NaN;
                this.at = s.now();
            }
            else if (s.now() - this.at > 1000) { // the sim has had time to answer
                if (now !== this.simTx && !Number.isNaN(this.simTx) && now < 2 && !P[0].emg) {
                    s.setL('EMB120_AUDL_TX', now);
                    this.sent.set('PILOT_TRANSMITTER_SET', now);
                }
                this.simTx = now;
            }
            this.send('COPILOT_TRANSMITTER_SET', P[1].emg ? 1 : P[1].tx < 2 ? P[1].tx : 4, first);
            const heard = (k, com = -1) => Math.max(0, ...P.map((p, i) => (com >= 0 && p.emg ? (com === i ? 100 : 0) : p.on(k) || (com >= 0 && p.auto && p.tx === com) ? Math.min(100, Math.round(p.vol(k))) : 0)));
            const put = (vol, on, sw, level) => { const l = on && vol > 0; this.send(sw, l ? 1 : 0); if (l && level)
                this.send(level, vol); };
            put(heard('V1', 0), live(0), 'COM1_RECEIVE_SELECT', 'COM1_VOLUME_SET');
            put(heard('V2', 1), live(1), 'COM2_RECEIVE_SELECT', 'COM2_VOLUME_SET');
            // identification tones: FILT takes the tone away and leaves the voice
            const ident = P.every((p) => !p.filter);
            put(heard('N1'), live(2) && ident, 'RADIO_VOR1_IDENT_SET', 'NAV1_VOLUME_SET_EX1');
            put(heard('N2'), live(3) && ident, 'RADIO_VOR2_IDENT_SET', 'NAV2_VOLUME_SET_EX1');
            put(heard('A1'), live(4), 'RADIO_ADF_IDENT_SET', 'ADF_VOLUME_SET');
            put(heard('D1'), live(2) && ident && !cb(this.sim, 'H23'), 'RADIO_DME1_IDENT_SET', '');
            // the sim starts with its own choice for these: the lamps take it, and from then on the keys rule
            if (first) {
                const v = s.get('MARKER SOUND', 'bool') > 0, h = s.get('MARKER BEACON SENSITIVITY HIGH', 'bool') > 0, k = s.get('SPEAKER ACTIVE', 'bool') > 0;
                if (v)
                    s.setL('EMB120_AUDL_MK1', 1);
                if (h)
                    s.setL('EMB120_AUDL_MKH', 1);
                if (k)
                    s.setL('EMB120_AUDL_SPK', 1);
                this.sent.set('mk', v ? 1 : 0);
                this.sent.set('spk', k ? 1 : 0);
                this.sent.set('MARKER_BEACON_SENSITIVITY_HIGH', h ? 1 : 0);
                return;
            }
            this.flip('mk', P.some((p) => p.mk), 'MARKER SOUND', 'MARKER_SOUND_TOGGLE');
            this.flip('spk', P.some((p) => p.spk), 'SPEAKER ACTIVE', 'TOGGLE_SPEAKER');
            this.send('MARKER_BEACON_SENSITIVITY_HIGH', P.some((p) => p.mkh) ? 1 : 0);
        }
        flip(k, on, is, toggle) { const v = on ? 1 : 0; if (this.sent.get(k) === v)
            return; this.sent.set(k, v); if ((this.sim.get(is, 'bool') > 0) !== on)
            this.sim.key(toggle); }
    }

    const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd', '-': 'g' };
    const RED$1 = '#ff5426', RED_NIGHT = '#eb4c20';
    /** Seven-segment text, right aligned at x; a '.' takes no cell. */
    function seg7(ctx, s, x, y, h, col = RED$1) {
        var _a;
        const w = h * 0.52, gap = h * 0.24, t = h * 0.13;
        let cx = x - w;
        ctx.strokeStyle = col;
        ctx.lineWidth = t;
        ctx.lineCap = 'round';
        for (const c of [...s].reverse()) {
            if (c === '.') {
                ctx.fillStyle = col;
                ctx.beginPath();
                ctx.arc(cx + w + gap * 0.5, y + h, t * 0.75, 0, 7);
                ctx.fill();
                continue;
            }
            const m = h / 2, k = { a: [0, 0, w, 0], b: [w, 0, w, m], c: [w, m, w, h], d: [0, h, w, h], e: [0, m, 0, h], f: [0, 0, 0, m], g: [0, m, w, m] };
            for (const q of (_a = SEG[c]) !== null && _a !== void 0 ? _a : '') {
                const [a, b, d, e] = k[q], i = t * 0.65, hz = b === e;
                ctx.beginPath();
                ctx.moveTo(cx + a - (b - y) * 0 + (hz ? i : 0), y + b + (hz ? 0 : i));
                ctx.lineTo(cx + d - (hz ? i : 0), y + e - (hz ? 0 : i));
                ctx.stroke();
            }
            cx -= w + gap;
        }
        ctx.lineCap = 'butt';
    }
    const com = (n) => ({ act: `COM ACTIVE FREQUENCY:${n}`, stby: `COM STANDBY FREQUENCY:${n}`, unit: 'MHz', lo: 118000, hi: 136975, big: 1000, small: 25, mem: 6, dec: 3, setAct: `COM${n === 1 ? '' : 2}_RADIO_SET_HZ`, setStby: `COM${n === 1 ? '' : 2}_STBY_RADIO_SET_HZ`, swap: n === 1 ? 'COM_STBY_RADIO_SWAP' : 'COM2_RADIO_SWAP' });
    const vor = (n) => ({ act: `NAV ACTIVE FREQUENCY:${n}`, stby: `NAV STANDBY FREQUENCY:${n}`, unit: 'MHz', lo: 108000, hi: 117950, big: 1000, small: 50, mem: 4, dec: 2, setAct: `NAV${n}_RADIO_SET_HZ`, setStby: `NAV${n}_STBY_SET_HZ`, swap: `NAV${n}_RADIO_SWAP` });
    /** Frequencies in kHz. Tuning range and steps of the CTL-22, 32 and 62. */
    const KINDS = [com(1), com(2), vor(1), vor(2), { act: 'ADF ACTIVE FREQUENCY:1', stby: 'ADF STANDBY FREQUENCY:1', unit: 'KHz', lo: 190, hi: 1799, big: 10, small: 1, mem: 4, dec: 1, setAct: 'ADF_ACTIVE_SET', setStby: 'ADF_STBY_SET', swap: 'ADF1_RADIO_SWAP' }];
    const bcd = (n) => parseInt(String(Math.round(n)), 16);
    /** Power of the six heads: ADF 1 and TDR 1 on the Radio Master Emergency bus, VHF 2 and VOR 2 on the side of DC bus 2. */
    function radioPower(s) {
        const L = (n) => s.get(`L:EMB120_SW_${n}`, 'number') > 0, emg1 = powered(s, 'emerg1') && !cb(s, 'H20'), rme = emg1 && L('RME'), rad = powered(s, 'dc2') && !cb(s, 'H19') && L('RMN');
        return [emg1 && !cb(s, 'H11'), rad && !cb(s, 'H12'), emg1 && !cb(s, 'J27', 'J29'), rad && !cb(s, 'J28', 'J30'), rme && !cb(s, 'H21'), rme && !cb(s, 'H25')];
    }
    const HOLD = 1200, STO = 5000, TEST$1 = 3000;
    /**
     * The six Collins control heads: CTL-22 (COM), CTL-32 (NAV), CTL-62 (ADF) and CTL-92 (ATC), their red windows on one 512 x 336 page (2 columns x 3 rows). The upper line is the
     * frequency in use, the lower one the preset. XFR changes their places, MEM goes through the stored ones, STO keeps the preset (push, choose the channel, push again within
     * 5 seconds), ACT lets the knobs tune the line in use, TEST lights every segment. Memories last until the flight is closed.
     */
    class Radios {
        constructor(sim) {
            this.sim = sim;
            this.want = new Map(); // what was just asked for, until the sim gives it back
            this.direct = [false, false, false, false, false];
            this.chan = [0, 0, 0, 0, 0]; // memory shown in the lower line, 0 = none
            this.sto = KINDS.map(() => ({ t: -1e9, n: 1 }));
            this.tst = [0, 0, 0, 0, 0, 0].map(() => -1e9);
            this.pre = 2000;
            this.audio = new AudioPanels(sim);
        }
        value(name, read) { const w = this.want.get(name); if (w && this.sim.now() - w.t < HOLD)
            return w.v; return read(); }
        khz(i, act) { const k = KINDS[i], n = act ? k.act : k.stby; return this.value(n, () => Math.round(this.sim.get(n, k.unit) * (k.unit === 'MHz' ? 1000 : 1))); }
        tune(i, act, v) {
            const k = KINDS[i];
            this.want.set(act ? k.act : k.stby, { v, t: this.sim.now() });
            this.sim.key(act ? k.setAct : k.setStby, i === 4 ? bcd(v * 10000) : v * 1000);
        }
        get code() { return this.value('XPDR', () => Math.round(this.sim.get('TRANSPONDER CODE:1', 'number'))); }
        squawk(c) { this.want.set('XPDR', { v: c, t: this.sim.now() }); this.sim.key('XPNDR_SET', parseInt(String(c).padStart(4, '0'), 16)); }
        get atcMode() { return this.value('XMODE', () => { const m = Math.round(this.sim.get('TRANSPONDER STATE:1', 'number')); return m >= 4 ? 3 : m === 3 ? 2 : m > 0 ? 1 : 0; }); }
        on(i) { return radioPower(this.sim)[i] && (i === 5 ? this.atcMode : radioMode(this.sim, i)) > 0; }
        /** <head><control>: MU MD MC mode, BU BD large knob, SU SD small knob, STO TST ACT, XU XD the spring switch; ATC: IDT ident, PRE preset code. */
        key(id) {
            var _a;
            const m = /^([0-5])([A-Z]+)$/.exec(id);
            if (!m)
                return;
            const s = this.sim, i = Number(m[1]), k = m[2], now = s.now();
            if (k[0] === 'M' && k.length === 2) { // the switch turns with or without power
                if (i === 5) {
                    const p = this.atcMode, n = k === 'MU' ? Math.min(3, p + 1) : k === 'MD' ? Math.max(0, p - 1) : (p + 1) % 4;
                    this.want.set('XMODE', { v: n, t: now });
                    (_a = s.setA) === null || _a === void 0 ? void 0 : _a.call(s, 'TRANSPONDER STATE:1', 'enum', [0, 1, 3, 4][n]);
                    return;
                }
                const top = i === 4 ? 3 : 2, p = radioMode(s, i), n = k === 'MU' ? Math.min(top, p + 1) : k === 'MD' ? Math.max(0, p - 1) : (p + 1) % (top + 1);
                s.setL(`EMB120_RAD${i}_MD`, n - FIRST[i]);
                return;
            }
            if (!this.on(i))
                return;
            if (k === 'TST') {
                this.tst[i] = now;
                return;
            }
            const step = /^([BS])([UD])$/.exec(k), d = (step === null || step === void 0 ? void 0 : step[2]) === 'D' ? -1 : 1;
            if (i === 5) {
                const c = String(this.code).padStart(4, '0'), hi = parseInt(c.slice(0, 2), 8), lo = parseInt(c.slice(2), 8), oct = (n) => ((n + 64) % 64).toString(8).padStart(2, '0');
                if (step)
                    this.squawk(Number(step[1] === 'B' ? oct(hi + d) + oct(lo) : oct(hi) + oct(lo + d)));
                else if (k === 'IDT')
                    s.key('XPNDR_IDENT_ON');
                else if (k === 'PRE') {
                    const was = this.code;
                    this.squawk(this.pre);
                    this.pre = was;
                }
                else if (k === 'XU' || k === 'XD')
                    s.setL('EMB120_XPDR_SEL', k === 'XD' ? 1 : 0);
                return;
            }
            const q = KINDS[i], st = this.sto[i], storing = now - st.t < STO, mem = (n) => `EMB120_RAD${i}_M${n}`;
            if (step) {
                if (storing) {
                    st.n = (st.n - 1 + d + q.mem) % q.mem + 1;
                    st.t = now;
                    return;
                }
                const act = this.direct[i], v = this.khz(i, act), span = i === 4 ? q.hi - q.lo + 1 : 0;
                let n;
                if (i === 4)
                    n = q.lo + (v - q.lo + d * (step[1] === 'B' ? q.big : q.small) + span) % span;
                else {
                    const mhz = Math.floor(v / 1000), f = Math.round((v % 1000) / q.small) * q.small, a = q.lo / 1000, b = Math.floor(q.hi / 1000) - a + 1;
                    n = step[1] === 'B' ? (a + (mhz - a + d + b) % b) * 1000 + f % 1000 : mhz * 1000 + (f + d * q.small + 1000) % 1000;
                }
                this.chan[i] = 0;
                this.tune(i, act, n);
            }
            else if (k === 'ACT') {
                this.direct[i] = !this.direct[i];
                this.chan[i] = 0;
            }
            else if (k === 'STO') {
                if (storing) {
                    s.setL(mem(st.n), this.khz(i, false));
                    this.chan[i] = st.n;
                    st.t = -1e9;
                }
                else {
                    st.t = now;
                    st.n = this.chan[i] || 1;
                    this.direct[i] = false;
                }
            }
            else if (k === 'XU') {
                if (this.direct[i]) {
                    this.direct[i] = false;
                    return;
                }
                const a = this.khz(i, true), b = this.khz(i, false);
                this.want.set(q.act, { v: b, t: now });
                this.want.set(q.stby, { v: a, t: now });
                this.chan[i] = 0;
                s.key(q.swap);
            }
            else if (k === 'XD') {
                this.direct[i] = false;
                st.t = -1e9;
                for (let n = 1; n <= q.mem; n++) {
                    const c = (this.chan[i] + n - 1) % q.mem + 1, v = s.get(`L:${mem(c)}`, 'number');
                    if (v > 0) {
                        this.chan[i] = c;
                        this.tune(i, false, v);
                        return;
                    }
                }
            }
        }
        draw(ctx, w, h) {
            const s = this.sim, ng = night(s) > 0.5, col = ng ? RED_NIGHT : RED$1, now = s.now(), pw = radioPower(s);
            this.audio.step(pw);
            ctx.fillStyle = ng ? '#050303' : '#080505';
            ctx.fillRect(0, 0, w, h);
            for (let i = 0; i < 6; i++) {
                const x = (i % 2) * 256, y = Math.floor(i / 2) * 112, lbl = (t, a, b, z = 14, c = col) => text(ctx, t, x + a, y + b, c, z);
                if (i < 5) {
                    lbl('XFR', 217, 12, 14, '#a8402c');
                    lbl('MEM', 215, 101, 14, '#a8402c');
                }
                else {
                    lbl('1', 232, 12, 15, '#a8402c');
                    lbl('2', 232, 101, 15, '#a8402c');
                } // printed on the window, beside the spring switch
                if (!this.on(i))
                    continue;
                const test = now - this.tst[i] < TEST$1, blink = now % 600 < 350, X = x + 204;
                if (i === 5) {
                    seg7(ctx, test ? '8888' : String(this.code).padStart(4, '0'), X, y + 40, 40, col);
                    lbl(test ? 'TEST' : ['', 'STBY', 'ON', 'ALT'][this.atcMode], 12, 28, 17);
                    if (s.get('L:EMB120_XPDR_SEL', 'number') > 0)
                        lbl('ATC 2', 12, 92, 15);
                    else
                        lbl('ATC 1', 12, 92, 15);
                    if (s.get('TRANSPONDER IDENT:1', 'bool'))
                        lbl('ID', 12, 60, 17);
                    continue;
                }
                const k = KINDS[i], f = (v) => (i === 4 ? v : v / 1000).toFixed(k.dec), st = this.sto[i], storing = now - st.t < STO, all = i === 4 ? '1888.8' : i > 1 ? '188.88' : '188.888';
                seg7(ctx, test ? all : f(this.khz(i, true)), X, y + 13, 34, col);
                lbl('ACT', 6, 30, 13);
                if (this.direct[i] && blink)
                    lbl('>', 32, 30, 15);
                if (test || !this.direct[i])
                    seg7(ctx, test ? all : f(this.khz(i, false)), X, y + 64, 34, col);
                else
                    seg7(ctx, '-----', X, y + 64, 34, col);
                if (storing) {
                    if (blink)
                        lbl(`CH ${st.n}`, 4, 80, 14);
                }
                else if (this.chan[i])
                    lbl(`M ${this.chan[i]}`, 6, 80, 14);
                else if (!this.direct[i])
                    lbl('PRE', 6, 80, 13);
                if (i > 1 && i < 4 && radioMode(s, i) === 2)
                    lbl('HLD', 6, 55, 13);
                if (i < 2 && radioMode(s, i) === 2)
                    lbl('SQ', 6, 55, 13);
                if (i === 4 && radioMode(s, i) !== 2)
                    lbl(radioMode(s, i) === 1 ? 'ANT' : 'BFO', 6, 55, 13);
            }
        }
    }

    const L = (t) => t.trim().split('\n').map((q) => q.trim().split('|'));
    const NORMAL = [
        { title: 'BEFORE START', lines: L(`EXT INSPECT|COMPL
    BELTS|SECURE
    INVERTERS|CKD/ON
    CABIN LIGHTS|PAX ON
    CABIN SIGNS|SET
    EMERG LIGHTS|CKD/ON
    ALARM LIGHTS|CKD
    AUX/EL FTHR|CKD
    FLAPS BIT|CKD
    RUDDER SYS|CKD/ON
    BRAKES/PARK|CKD/SET
    EL HYD PUMPS|CKD/OFF
    ICE PROT|CKD/OFF
    OXY MASKS|CKD100%
    PAX OXY SW|AUTO
    PAX OXY KNOB|AUTO
    FD/AUTOPILOT|CKD/OFF
    LO SPD ALARM|CKD
    FIRE/SMK DET|CKD
    GPWS|CKD
    FLT INSTR|SET/XCK
    NAV/RADIOS|SET
    RADAR/XPDR|STBY
    FUEL TOT/QTY|SET
    VOICE RCDR|CKD
    T/O WARNING|CKD
    POWER LEVERS|G IDLE
    COND LEVERS|F CUT
    PRESSURIZ|SET
    STALL WARN|CKD
    FLT RECORDER|SET
    AIL/RUD TRIM|ZERO
    LOGBOOK/PINS|ONBOARD
    T/O DATA|CKD/SET
    ELEV TRIM|SET
    DOORS/WINDOW|CLOSED
    CABIN|SECURE
    ROTATE BCN|ON
    FUEL PUMPS|ON
    AIR COND|OFF
    RADIO MASTER|OFF
    VOLT/AMP|CKD`) },
        { title: 'THRU FLIGHT', lines: L(`EXT INSPECT|COMPL
    BELTS|SECURE
    BACKUP BATT|ON
    CABIN LIGHTS|PAX ON
    CABIN SIGNS|SET
    EMERG LIGHTS|ARMED
    PARK BRAKE|SET
    FLT INSTR|X-CKD
    NAV/RADIOS|SET
    RADAR/XPDR|STBY
    FUEL TOT/QTY|SET
    POWER LEVERS|G IDLE
    COND LEVERS|F CUT
    PRESSURIZ|SET
    T/O DATA|CKD/SET
    FLT RECORDER|SET
    AIL/RUD TRIM|SET
    ELEV TRIM|SET
    DOORS/WINDOW|CLOSED
    CABIN|SECURE
    ROTATE BCN|ON
    FUEL PUMPS|ON
    AIR COND|OFF
    RADIO MASTER|OFF
    VOLT/AMP|CKD`) },
        { title: 'BEFORE TAXI', lines: L(`ELEC PANEL|CKD/SET
    FUEL SYSTEM|CKD/AUT
    FLAPS|15
    PROP SYNC|OFF
    EEC|CKD/ON
    EL HYD PUMPS|AUTO
    ICE PROT|AS REQD
    AIR COND|SET
    RADIO MASTER|ON
    GROUND EQPT|REMOVED`) },
        { title: 'BEFORE T/O', lines: L(`T/O BRIEFING|COMPL
    AUTOFEATHER|CKD/ON
    COND LEVERS|CKD/MIN
    FLT DIRECTOR|SET
    FLAPS|15 SET
    FLT CONTROLS|CKD
    FLT ATTDT|NOTIFD
    CONTAM CHECK|AS REQD
    HOLD ITEMS
    EXT LIGHTS|SET
    PITOT STATIC|ON
    AIR COND|SET
    TRANSPONDER|ON ALT
    ANTI-SKID|ON
    ALARM PANEL|CKD
    COND LEVERS|MAX RPM`) },
        { title: 'AFTER T/O', lines: L(`AUTOFEATHER|OFF
    PROP SYNC|ON
    AIR COND/APU|SET
    LANDING GEAR|UP
    FLAPS|0
    PRESSURIZ|CKD
    ABOVE 10000 FT
    EXT LIGHTS|OFF
    FLT ATTDT|NOTIFD`) },
        { title: 'CRUISE', lines: L(`POWER LEVERS|SET
    PRESSURIZ|CHECK`) },
        { title: 'DESCENT', lines: L(`WSHLD HEAT|AS REQD
    AIR COND|SET
    LDG DATA|SET
    PRESSURIZ|SET
    APP BRIEFING|COMPL
    BELOW 10000 FT
    EXT LIGHTS|ON
    SEAT BELTS|ON
    PITCH TRIM|CKD
    FLT ATTDT|NOTIFD
    ALTIMETERS|SET/XCK`) },
        { title: 'APPROACH', lines: L(`WSHLD HEAT|AS REQD
    AUTOFEATHER|ON
    PROP SYNC|OFF
    ALTIMETERS|SET/XCK
    APP AIDS|SET/XCK`) },
        { title: 'LANDING', lines: L(`FLT ATTDT|NOTIFY
    LANDING GEAR|DOWN
    FLAPS|SET
    COND LEVERS|MAX RPM
    AP/YAW DAMP|OFF`) },
        { title: 'AFTER LDG', lines: L(`EXT LIGHTS|SET
    FUEL PUMPS|SET
    AUTOFEATHER|OFF
    PROP SYNC|OFF
    ICE/PITOT|OFF
    RADAR/XPDR|STBY
    FLAPS|UP
    TRIMS|SET
    APU|AS REQD
    ANTI-SKID|OFF`) },
        { title: 'SHUTDOWN', lines: L(`PARK BRAKE|SET
    MAIN GENS|OFF
    EL HYD PUMPS|OFF
    AIR COND|AS REQD
    RADIO MASTER|AS REQD
    BACKUP BATT|AS REQD
    POWER LEVERS|IDLE
    COND LEVERS|F CUT
    ROTATE BCN|OFF
    SEAT BELTS|OFF
    EMERG LIGHTS|OFF
    PWR SELECT|AS REQD`) },
        { title: 'LEAVING', lines: L(`EMERG LIGHTS|OFF
    EXT/INT LTS|OFF
    AUTOFEATHER|OFF
    PROP SYNC|OFF
    APU/GPU|OFF
    AIR COND|OFF
    INVRTR 2 - 1|OFF
    STBY HORIZON|CAGED
    BACKUP BATT|OFF
    RADAR/XPDR|OFF
    RADIO MASTER|OFF
    GUST LOCK|LOCKED
    PWR SELECT|OFF
    DOORS/WINDOW|CLOSED
    GEAR PINS|INSTLD
    WHEEL CHOCKS|INSTLD`) },
    ];
    const EMERGENCY = [
        { title: 'ENG FAIL T/O', lines: L(`ABOVE V1 - FLAPS 15
    POWER LEVERS|SET
    AT VR ROTATE|7 DEG
    POS CLIMB|GEAR UP
    35 FT SPEED|V2
    MAX PITCH|12 DEG
    LEVEL OFF ALT
    V2+20 FLAPS|0
    ACCELERATE|VFS
    MAX CONT PWR|SET
    CLIMB|VFS`) }, // SOP patterns, p. 6-8
        { title: 'ENG FIRE', lines: L(`AFFECTED ENGINE
    POWER LEVER|FLT IDL
    COND LEVER|FEATHER
    ELEC FEATHER|IF REQD
    IF FIRE REMAINS
    COND LEVER|CUT OFF
    FIRE HANDLE|PULL
    FUEL SHUTOFF|CLOSED
    NOT FOR PIPE ZONE
    AGENT A|DISCH
    WAIT 30 SEC
    AGENT B|IF REQD
    MAIN/AUX GEN|OFF
    AUTOFEATHER|OFF
    PROP SYNC|OFF
    FUEL PUMPS|AS REQD
    EL HYD PUMPS|AS REQD
    ENG BLEED|CLOSE
    PACK|AS REQD
    APU|START
    LAND|NEAREST`) },
        { title: 'ENG SHUTDOWN', lines: L(`AFFECTED ENGINE
    POWER LEVER|FLT IDL
    COND LEVER|FEATHER
    ELEC FEATHER|IF REQD
    ONCE FEATHERED
    COND LEVER|CUT OFF
    MAIN/AUX GEN|OFF
    AUTOFEATHER|OFF
    PROP SYNC|OFF
    FUEL PUMPS|AS REQD
    EL HYD PUMPS|AS REQD
    ENG BLEED|CLOSE
    PACK|AS REQD
    CROSSBLEED|AS REQD
    APU|START`) },
        { title: 'RELIGHT', lines: L(`ELEC LOAD|<150 A
    ENG BLEED|CLOSE
    AIR COND|AS REQD
    EEC|AS REQD
    POWER LEVER|FLT IDL
    COND LEVER|CUT OFF
    PWR SELECT|BATT
    MAIN/AUX GEN|OFF
    EMERG SWITCH|NORMAL
    IGNITION|AUTO
    FUEL PUMPS|1 ON
    STARTER|ON
    IGN LIGHT|ON
    AT 10% NH
    COND LEVER|FEATHER
    ENG INSTR|MONITOR
    AT 50% NH
    IGN LIGHT|OFF
    AFTER 60% NH
    COND LEVER|MIN RPM
    POWER LEVER|SET
    MAIN/AUX GEN|ON
    FUEL PUMPS|AUTO
    EL HYD PUMPS|AUTO
    ENG BLEED|AS REQD
    ELEC LOAD|RESTORE
    PROP SYNC|ON`) },
        { title: 'OEI VISUAL', lines: L(`APP CHECK|COMPL
    SPEED|160
    ABEAM MID RUNWAY
    FLAPS|15
    SPEED|140
    ABEAM THRESHOLD
    LANDING GEAR|DOWN
    FLAPS|25
    SPEED|130
    MAX BANK|30 DEG
    FINAL|VREF25`) }, // SOP patterns, p. 6-9
        { title: 'OEI GO ARND', lines: L(`ROTATE|GA ATT
    GO-ARND PWR|SET
    FLAPS|15
    POS CLIMB|GEAR UP
    CLIMB|APP CLB
    LEVEL OFF ALT
    ACCELERATE|VFS
    V2+20 FLAPS|0
    CLIMB|VFS`) }, // SOP patterns, p. 6-9
        { title: 'DRIFTDOWN', lines: L(`POWER LEVER|MAXCONT
    AIRSPEED|VFS
    LEVEL-OFF AT ISA
    12000KG 150KT 12500
    11000KG 143KT 15200
    10000KG 138KT 18000
    9000KG 132KT 21000
    ALTITUDE|CHECK`) },
        { title: 'PROP OVERSPD', lines: L(`POWER LEVER|FLT IDL
    COND LEVER|FEATHER
    FLAPS|15
    AIRSPEED|125 MIN
    FEATHERING|CHECK
    IF NOT FEATHERED
    NP OVER 120%: SLOW
    ELEC FEATHER|ON
    STILL NOT FEATHERED
    AIRSPEED|125-130
    FLAPS|15
    KEEP ENGINE RUNNING
    LAND|NEAREST`) },
        { title: 'EEC FAIL', lines: L(`POWER LEVER|FLT IDL
    EEC SWITCH|MAN/RST
    IF LIGHT STAYS ON
    EEC SWITCH|MAN
    MAX ALTITUDE|CHECK
    POWER LEVER|AS REQD
    KEEP TORQUE OVER 20%`) },
        { title: 'OIL PRESS LO', lines: L(`40-55 PSI: FLT IDLE
    BELOW 40 PSI
    POWER LEVER|FLT IDL
    COND LEVER|FEATHER
    ELEC FEATHER|IF REQD
    ONCE FEATHERED
    COND LEVER|CUT OFF
    MAIN/AUX GEN|OFF
    AUTOFEATHER|OFF
    PROP SYNC|OFF
    FUEL PUMPS|1 OFF
    EL HYD PUMPS|AS REQD
    ENG BLEED|CLOSE
    PACK|AS REQD
    APU|START`) },
        { title: 'CABIN SMOKE', lines: L(`OXY MASKS|ON 100%
    RECIRC/GASP|OFF
    GOGGLES|ON
    CREW COMM|ESTAB
    EXTINGUISHER|AS REQD
    SMOKE EVAC|AS REQD
    LAND|NEAREST`) },
        { title: 'SMOKE EVAC', lines: L(`PRESSURIZED
    CABIN KNOB|1 OCLK
    CABIN MODE|MAN
    CABIN KNOB|AS REQD
    FASTER
    CABIN MODE|DUMP
    EMERG DESC|IF REQD
    NOT PRESSURIZED
    RAM AIR|OPEN
    PACKS|OFF
    BELOW 140 KIAS
    WINDOWS|OPEN
    CABIN MODE|DUMP
    CABIN KNOB|UP`) },
        { title: 'ELEC SMOKE', lines: L(`APU GEN|OFF
    AUX GENS|OFF
    EMERG SWITCH|EMERG
    MAIN GENS|OFF
    WAIT 1 MINUTE
    IF IT STOPS
    AUX GEN 1|ON
    IF IT COMES BACK
    AUX GEN 1|OFF
    RADIO MASTER|OFF
    MAIN GENS|ON
    EMERG SWITCH|NORMAL
    IF NOT
    AUX GEN 2|ON
    ALTITUDE|10000FT
    IF IT DID NOT STOP
    BUS TIE 1|OFF
    MAIN GEN 2|ON
    EMERG SWITCH|NORMAL
    LAND|ASAP`) },
        { title: 'CABIN PRESS', lines: L(`OXY MASKS|ON
    CREW COMM|ESTAB
    PAX OXYGEN|AS REQD
    MAN ABOVE 14000 FT
    EMERG DESC|IF REQD
    NO SMOKING|ON`) },
        { title: 'EMERG DESC', lines: L(`POWER LEVERS|FLT IDL
    AIRSPEED|200 MAX
    GEAR LEVER|DOWN
    COND LEVERS|MAX RPM
    MIN ALTITUDE|CHECK
    ATC|NOTIFY
    SEAT BELTS|ON
    CABIN CREW|NOTIFY
    TO 10000 FT OR MIN`) },
        { title: 'ALL GENS OUT', lines: L(`ELEC LOAD|REDUCE
    WITH APU
    MAIN GENS|OFF
    EMERG SWITCH|NORMAL
    APU|START
    APU GEN|ON
    ELEC LOAD|RESTORE
    WITHOUT APU
    EMERG SWITCH|EMERG
    ALTITUDE|10000FT
    BATTERY ABOUT 30 MIN
    NO ANTI-SKID
    LDG DIST X 1.8`) },
        { title: 'ELEC EMERG', lines: L(`EMERG SWITCH|EMERG
    MAIN GENS|OFF
    BACK TO NORMAL
    MAIN GENS|OFF
    EMERG SWITCH|NORMAL`) }, // Electrical power, emergency mode: the switch goes to EMERG before the generators go off
        { title: 'BATT OVHT', lines: L(`PWR SELECT|OFF
    ELEC SYSTEM|MONITOR
    IF IT STAYS HOT
    LAND|NEAREST`) },
        { title: 'HYD BOTH OUT', lines: L(`AIRSPEED|<200 KT
    EL HYD PUMPS|OFF
    GEAR|FREE F
    GEAR LEVER NOT DOWN
    FLAPS 0-14 REF45+35
    FLAPS 15-44 REF45+10
    AFTER TOUCHDOWN
    POWER LEVERS|REVERSE
    EMERG BRAKE|ACTUATE
    DO NOT TAXI`) },
        { title: 'HYD ONE OUT', lines: L(`ELEC PUMP|OFF
    GREEN OUT
    GEAR|FREE F
    GEAR LEVER NOT DOWN
    DO NOT RESET FLAPS
    FLAPS 0-14 REF45+35
    FLAPS 15-44 REF45+10
    LDG DIST +88%`) },
        { title: 'GEAR OVRD', lines: L(`GREEN SYSTEM OK
    GEAR LEVER|DOWN
    OVERRIDE|DOORS
    WAIT 3 SECONDS
    OVERRIDE|GEAR/DR
    GEAR LIGHTS|CHECK
    IF IT IS DOWN
    OVERRIDE|NORMAL
    IF NOT: FREE FALL`) },
        { title: 'GEAR FREE F', lines: L(`GREEN OUT: NO LEVER
    GEAR LEVER|UP
    FF LEVER|IN SEL
    SELECTOR|EMERG
    FF LEVER|IN SOCK
    NOSE, LEFT, RIGHT
    EACH GEAR|ACTUATE
    DOWNLOCK|3 GREEN
    GEAR LEVER|DOWN`) },
        { title: 'FLAP FAULT', lines: L(`CONTROL FAULT
    RADIO MASTER|ON
    FLAP POS|CHECK
    RESET BUTTON|PRESS
    FLAP LEVER|AS REQD
    DISAGREEMENT
    NO RESET OR OVERRIDE
    FLAP LEVER|BACK
    SELECT AGAIN|ONCE`) },
        { title: 'ICE LO SPEED', lines: L(`AIRSPEED|>165 KT
    DEICERS|TIMER
    ALARM OUT
    AUTOPILOT|AS REQD
    ICING|MONITOR`) },
        { title: 'DEICER FAIL', lines: L(`ENG BLEED|LO/AUTO
    DEICERS|OFF
    WAIT 5 SECONDS
    OTHER TIMER|ON
    ONE OUT
    APPR SPEEDS|+15 KT
    LDG FLAPS|25
    AIRSPEED|REF25+5
    TWO OR MORE OUT
    ICING|EXIT`) },
        { title: 'DITCHING', lines: L(`CREW/ATC|NOTIFY
    TRANSPONDER|7700
    PITOT 1|IF REQD
    ELT|ON
    EMERG LIGHTS|ON
    PASSENGERS|READY
    CABIN|DEPRESS
    HORN CB H8|PULL
    GPWS CB|PULL
    BACKUP BATT|OFF
    AT 1000 FT
    AIR COND|OFF
    ENG BLEEDS|CLOSE
    GEAR LEVER|UP
    FLAPS|45
    AIRSPEED|VREF45
    DESCENT RATE|<180FPM
    ATTITUDE|4 DEG
    IN THE WATER
    COND LEVERS|CUT OFF
    FIRE HANDLES|PULL
    OVERWING EXITS ONLY`) },
        { title: 'FORCED LDG', lines: L(`AIRSPEED|1.3 VS
    PITOT 1|IF REQD
    CREW/ATC|NOTIFY
    TRANSPONDER|7700
    ELT|ON
    EMERG LIGHTS|ON
    PASSENGERS|READY
    CABIN|DEPRESS
    GEAR|AS REQD
    FLAPS|45
    AIRSPEED|VREF45
    BEFORE A CRASH
    FIRE HANDLES|PULL
    APU SHUTOFF|CLOSE
    PWR SELECT|OFF`) },
        { title: 'EVACUATION', lines: L(`PARK BRAKE|SET
    ATC|NOTIFY
    ENGINES/APU|OFF
    CABIN|DEPRESS
    FIRE HANDLES|PULL
    EXTG AGENTS|IF REQD
    EMERG LIGHTS|ON
    EVACUATE|START
    BACKUP BATT|OFF
    PWR SELECT|OFF`) },
        { title: 'START ABORT', lines: L(`NO IGN LIGHT
    NO T6 IN 10 SEC
    T6 FAST OR OVER LIM
    NO OIL PRESSURE
    SMOKE OR VIBRATION
    START SWITCH|ABORT`) }, // SOP, p. 5-41
    ];

    /** Height of the four line keys on the screen: tools/lib/mfd-keys.mjs puts them at v = 0.0755, 0.0580, 0.0405, 0.0230. */
    const LS_Y = [63, 137, 210, 284];
    /** Lines of a page: the title and eleven more, twelve in all. */
    const PAGE = 11;
    /**
     * The page data of the MFD, apart from the drawing: chapter titles by fours, then one chapter with its current line. ack = the lines acknowledged. Where the manual says nothing:
     * PGE and EMG open on the titles; a page turned with the joystick starts at its first line still to do; at the end of the chapter the first line left over comes back [EST].
     */
    class Pages {
        constructor() {
            this.set = 'PGE';
            this.menu = true;
            this.first = 0;
            this.ch = 0;
            this.cur = 0;
            this.recall = false;
            this.ack = { PGE: NORMAL.map((c) => c.lines.map(() => false)), EMG: EMERGENCY.map((c) => c.lines.map(() => false)) };
        }
        get chapters() { return this.set === 'PGE' ? NORMAL : EMERGENCY; }
        get lines() { return this.chapters[this.ch].lines; }
        get page() { return Math.floor(this.cur / PAGE); }
        get pages() { return Math.ceil(this.lines.length / PAGE); }
        done(i) { return this.ack[this.set][this.ch][i]; }
        item(i) { var _a; return ((_a = this.lines[i]) === null || _a === void 0 ? void 0 : _a[1]) !== undefined; }
        /** First line at or after `from` that is an item (and still to do); -1 = none. */
        next(from, todo = false) { return this.lines.findIndex((_, i) => i >= from && this.item(i) && !(todo && this.done(i))); }
        open(ch) { this.ch = (ch + this.chapters.length) % this.chapters.length; this.menu = false; this.recall = false; this.cur = Math.max(0, this.next(0)); }
        turn(d) { const from = ((this.page + d + this.pages) % this.pages) * PAGE, k = this.next(from, true); this.recall = false; this.cur = k >= 0 && k < from + PAGE ? k : this.next(from); }
        /** On to the next line; in a recall, or past the last one, to the next line left over, else back to the top. */
        go() {
            const k = this.recall ? this.next(this.cur + 1, true) : this.next(this.cur + 1), left = this.next(0, true);
            if (k >= 0)
                this.cur = k;
            else {
                this.recall = this.recall ? false : left >= 0;
                this.cur = this.recall ? left : this.next(0);
            }
        }
        press(id) {
            if (id === 'PGE' || id === 'EMG') {
                if (this.set !== id) {
                    this.set = id;
                    this.first = 0;
                    this.ch = 0;
                }
                this.menu = true;
                return;
            }
            const n = this.chapters.length, K = this.ack[this.set][this.ch];
            if (this.menu) {
                const last = Math.floor((n - 1) / 4) * 4;
                if (id === 'JU')
                    this.first = this.first >= last ? 0 : this.first + 4;
                else if (id === 'JD')
                    this.first = this.first <= 0 ? last : this.first - 4; // upward = the next four
                const k = /^LS([1-4])$/.exec(id);
                if (k && this.first + Number(k[1]) - 1 < n)
                    this.open(this.first + Number(k[1]) - 1);
                return;
            }
            switch (id) {
                case 'DN':
                    K[this.cur] = true;
                    this.go();
                    break;
                case 'SKP':
                    K[this.cur] = false;
                    this.go();
                    break;
                case 'UP': {
                    K[this.cur] = false;
                    let i = this.cur - 1;
                    while (i >= 0 && !this.item(i))
                        i--;
                    if (i >= 0)
                        this.cur = i;
                    this.recall = false;
                    break;
                }
                case 'RCL': {
                    const k = this.next(0, true);
                    this.recall = k >= 0;
                    this.cur = k >= 0 ? k : this.next(0);
                    break;
                }
                case 'CLR':
                    K.fill(false);
                    this.recall = false;
                    this.cur = this.next(0);
                    break;
                case 'JD':
                    this.turn(1);
                    break;
                case 'JU':
                    this.turn(-1);
                    break;
                case 'JR':
                    this.open(this.ch + 1);
                    break;
                case 'JL':
                    this.open(this.ch - 1);
                    break;
            }
        }
    }
    /** Navigation sources of the MFD, beside the line keys of its SELECT menu: VOR 1, VOR 2, LRN and the selected heading. */
    const SRC = ['VOR 1', 'VOR 2', 'LRN', 'HDG'];
    const RDR = 0, NAV = 1, BOTH = 2, DATA = 3, SELECT = 4;
    /**
     * Collins MFD-85 (centre multifunction display), 512 x 400. RDR and NAV each add or take away their layer: the weather radar with its range arc, and up to two navigation
     * sources drawn as pictures, chosen with the upper line key. The joystick moves a symbol whose bearing and distance are shown; left alone it goes after 30 s. PGE and EMG are the checklist pages. Everything is
     * chosen on the keys of the bezel, which send H:EMB120_MFD_<key> (tools/lib/mfd-keys.mjs): RDR NAV RMT PGE EMG, LS1 to LS4, UP DN RCL SKP CLR, JU JD JL JR, PWR, INTU INTD INTC.
     */
    class Mfd {
        constructor(sim) {
            this.sim = sim;
            this.data = new Pages();
            this.wx = null;
            this.on = true;
            this.int = 1;
            this.dead = false;
            this.src = [0, 2];
            this.joy = null;
            this.joyAt = 0;
            this.flags = new Flags(sim);
        }
        range(radar) { const s = this.sim; return radar ? (radarMode(s) === 'OFF' ? 300 : wxRange(s)) : RANGES[clamp$1(s.get(`L:${LV.mfdRange}`, 'number'), 0, RANGES.length - 2)]; }
        key(id) {
            var _a, _b, _c;
            const s = this.sim, fmt = s.get(`L:${LV.mfdFormat}`, 'number'), to = (v) => s.setL(LV.mfdFormat, v);
            if (id === 'PWR') {
                this.on = !this.on;
                return;
            }
            if (id === 'INTU' || id === 'INTD') {
                this.int = clamp$1(this.int + (id === 'INTU' ? 0.1 : -0.1), 0.2, 1);
                return;
            }
            if (id === 'INTC') {
                this.int = this.int > 0.75 ? 0.7 : this.int > 0.45 ? 0.4 : 1;
                return;
            }
            if (!this.on || this.dead)
                return;
            if (id === 'RDR')
                to(fmt === NAV ? BOTH : fmt === BOTH ? NAV : RDR);
            else if (id === 'NAV')
                to(fmt === RDR ? BOTH : fmt === BOTH ? RDR : NAV);
            else if (id === 'PGE' || id === 'EMG') {
                to(DATA);
                this.data.press(id);
            }
            else if (fmt === DATA)
                this.data.press(id);
            else if (fmt === SELECT) {
                const k = Number((_b = (_a = /^LS([1-4])$/.exec(id)) === null || _a === void 0 ? void 0 : _a[1]) !== null && _b !== void 0 ? _b : 0) - 1;
                if (k >= 0)
                    this.src = this.src.includes(k) ? this.src.filter((v) => v !== k) : [...this.src, k].slice(-2);
            }
            else if (id === 'LS1' && fmt !== RDR)
                to(SELECT);
            else if (/^J[UDLR]$/.test(id)) {
                const d = this.range(fmt !== NAV) / 20, [x, y] = (_c = this.joy) !== null && _c !== void 0 ? _c : [0, this.range(fmt !== NAV) / 4];
                this.joy = [x + (id === 'JR' ? d : id === 'JL' ? -d : 0), Math.max(0, y + (id === 'JU' ? d : id === 'JD' ? -d : 0))];
                this.joyAt = s.now();
            }
            else if (id === 'CLR')
                this.joy = null;
            else if (fmt === NAV && (id === 'UP' || id === 'DN'))
                s.setL(LV.mfdRange, clamp$1(s.get(`L:${LV.mfdRange}`, 'number') + (id === 'UP' ? 1 : -1), 0, RANGES.length - 2)); // with the radar shown its own panel sets the range
        }
        /** Titles beside the line keys, or a page of twelve lines of twenty characters: done green, current cyan, still to do yellow. */
        drawPages(ctx, w) {
            const d = this.data;
            if (radarLabel(this.sim))
                text(ctx, radarLabel(this.sim), 44, 32, C.cyan, 17);
            if (d.menu) {
                text(ctx, d.set === 'PGE' ? 'NORMAL' : 'EMERGENCY', 44, 58, d.set === 'PGE' ? C.white : C.red, 22);
                d.chapters.slice(d.first, d.first + 4).forEach((c, i) => text(ctx, c.title, w - 34, LS_Y[i], C.white, 24, 'right'));
                text(ctx, `${d.first / 4 + 1}/${Math.ceil(d.chapters.length / 4)}`, 44, 366, C.white, 17);
                return;
            }
            const X = 78, W = 18, row = (i) => 46 + i * 29, from = d.page * PAGE;
            text(ctx, d.chapters[d.ch].title, X, row(0), d.set === 'PGE' ? C.white : C.red, 26);
            text(ctx, String(d.page + 1), X + 19.5 * W, row(0), C.white, 26, 'center');
            d.lines.slice(from, from + PAGE).forEach(([item, resp], k) => {
                const i = from + k, col = resp === undefined ? C.white : i === d.cur ? C.cyan : d.done(i) ? C.green : C.yellow;
                text(ctx, item, X, row(k + 1), col, 26);
                if (resp !== undefined)
                    text(ctx, resp, X + 13 * W, row(k + 1), col, 26);
            });
        }
        draw(ctx, w, h) {
            ctx.fillStyle = C.black;
            ctx.fillRect(0, 0, w, h);
            this.wx = null;
            const s = this.sim;
            this.dead = !powered(s, 'dc1') || !powered(s, 'ac_ess') || cb(s, 'G32');
            if (this.dead || !this.on)
                return;
            if (cb(s, 'G30+G31')) {
                this.dead = true;
                text(ctx, 'MPU FAIL', w / 2, h / 2, C.red, 30, 'center');
                return;
            } // the processor of this screen
            ctx.globalAlpha = this.int;
            const fmt = s.get(`L:${LV.mfdFormat}`, 'number');
            if (fmt === DATA) {
                this.drawPages(ctx, w);
                return;
            }
            const mode = radarMode(s), radar = fmt === RDR || fmt === BOTH, navOn = fmt !== RDR, ann = mode === 'MAP' ? C.cyan : C.white;
            if (radarLabel(s))
                text(ctx, radarLabel(s), 44, 32, ann, 18); // the radar mode stands in every format
            if (fmt === SELECT) {
                text(ctx, 'SELECT', w / 2 - 40, 22, C.white, 20, 'center');
                SRC.forEach((n, i) => { text(ctx, n, w - 40, LS_Y[i], C.white, 24, 'right'); if (this.src.includes(i)) {
                    ctx.strokeStyle = C.cyan;
                    ctx.lineWidth = 2;
                    ctx.strokeRect(w - 40 - n.length * 14.8 - 8, LS_Y[i] - 17, n.length * 14.8 + 14, 33);
                } });
                return;
            }
            const cx = w / 2, cy = 322, R = 252, k = attSourceOk(s), hdg = heading(s), nm = this.range(radar), g = { cx, cy, r: R, nm, half: 40 };
            if (radar)
                this.wx = openSector(ctx, s, cx, cy, R, 60, nm, this.int);
            if (radar)
                text(ctx, 'RDR', 44, 54, ann, 18);
            if (navOn)
                text(ctx, 'NAV', 44, radar ? 76 : 54, ann, 18);
            if (!radar || mode !== 'OFF') {
                const col = radar ? ann : C.white;
                ring(ctx, cx, cy, R / 2, col, false);
                text(ctx, String(nm / 2), cx + R * 0.433 + 8, cy - R / 4 + 10, col, 18);
            }
            if (targetBox(s))
                drawTarget(ctx, w - 116, 24);
            if (!this.flags.put(ctx, 'HDG', !k, cx, cy - R - 18)) {
                sector(ctx, cx, cy, R, hdg, 40);
                poly(ctx, [[cx, cy - R - 2], [cx - 9, cy - R - 19], [cx + 9, cy - R - 19]], C.white, true);
                const b = angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg);
                if (Math.abs(b) <= 40)
                    bug(ctx, cx, cy, R, b);
            }
            if (navOn && k) {
                line(ctx, w - 56, LS_Y[0], w - 34, LS_Y[0], C.white, 3);
                poly(ctx, [[w - 24, LS_Y[0]], [w - 36, LS_Y[0] - 7], [w - 36, LS_Y[0] + 7]], C.white, true); // the key beside it opens the menu of the sources
                this.src.forEach((v, i) => {
                    const x = i ? w - 28 : 28, al = i ? 'right' : 'left';
                    if (v === 3) {
                        const b = rad(angDiff(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'), hdg));
                        if (Math.abs(b) <= rad(40)) {
                            dash(ctx, [8, 6]);
                            line(ctx, cx, cy, cx + (R - 24) * Math.sin(b), cy - (R - 24) * Math.cos(b), C.magenta, 2);
                            dash(ctx, []);
                        }
                        text(ctx, `HDG ${pad3(s.get('AUTOPILOT HEADING LOCK DIR', 'degrees'))}`, x, h - 40, C.magenta, 18, al);
                        return;
                    }
                    const n = v === 2 ? nav(s, 1, 2) : nav(s, v + 1, 0), name = v === 2 ? 'LRN' : `VOR${v + 1}`;
                    if (!n.valid) {
                        if (this.flags.show(name, true))
                            boxed(ctx, name, i ? w - 54 : 54, h - 40, C.red, 18);
                        return;
                    }
                    this.flags.show(name, false);
                    drawSource(ctx, s, n, g, hdg, i ? C.cyan : C.green);
                    text(ctx, `CRS ${pad3(n.course)} ${n.ident}`.trim(), x, h - 40, i ? C.cyan : C.green, 18, al);
                });
            }
            if (this.joy && s.now() - this.joyAt > 30000)
                this.joy = null;
            if (this.joy) {
                const [x, y] = this.joy, px = cx + (x / nm) * R, py = cy - (y / nm) * R, d = Math.hypot(x, y);
                if (d <= nm * 1.02) {
                    line(ctx, px - 9, py, px + 9, py, C.yellow, 2);
                    line(ctx, px, py - 9, px, py + 9, C.yellow, 2);
                    circle(ctx, px, py, 6, C.yellow);
                }
                text(ctx, `${pad3(hdg + (Math.atan2(x, y) * 180) / Math.PI)}/${d < 100 ? d.toFixed(1) : Math.round(d)}`, cx, h - 14, C.yellow, 18, 'center');
            }
            plane(ctx, cx, cy);
        }
    }
    /** The compass of the MFD comes from either AHRS: the pilot's, or the copilot's while that one gives nothing [EST]. */
    const attSourceOk = (s) => ahrsOk(s, 1) || ahrsOk(s, 2);

    const bool = (s, n) => s.get(n, 'bool') > 0;
    function panelTheme(s, side = 1) {
        const k = night(s), q = panelLevel(s, side);
        const mix = (a, b) => Math.round(a * (1 - k) + b * k);
        const bg = (day, ngt) => `rgb(${day.map((c, i) => mix(c, ngt[i])).join(',')})`;
        const bl = (r, g, b, base = 232) => `rgb(${mix(base, Math.round(24 + r * q))},${mix(base, Math.round(20 + g * q))},${mix(base, Math.round(16 + b * q))})`;
        return {
            k, q,
            plate: bg([58, 61, 66], [5, 5, 6]),
            plateDark: bg([38, 40, 44], [4, 4, 5]),
            keyFill: bg([25, 25, 25], [8, 8, 10]),
            keyBorder: bg([85, 85, 85], [Math.round(18 + 68 * q), Math.round(15 + 46 * q), Math.round(11 + 22 * q)]),
            apFrame: bg([201, 200, 194], [Math.round(22 + 102 * q), Math.round(18 + 70 * q), Math.round(13 + 34 * q)]),
            lampOff: bg([44, 44, 44], [12, 12, 13]),
            legend: bl(230, 174, 92, 232),
            knobFill: bg([16, 16, 16], [6, 6, 7]),
            knobRim: bg([102, 102, 102], [Math.round(18 + 74 * q), Math.round(15 + 50 * q), Math.round(11 + 24 * q)]),
            knobCap: bg([42, 42, 42], [13, 13, 15]),
            arrow: bl(200, 150, 78, 187),
            pushTxt: bl(220, 166, 88, 221),
            wheelSlot: [bg([42, 42, 42], [13, 13, 14]), bg([58, 58, 58], [21, 19, 17])],
        };
    }
    function screw(ctx, t, x, y, r = 10) { circle(ctx, x, y, r, t.plateDark, true); circle(ctx, x, y, r, t.keyBorder, false, 1.5); line(ctx, x - r * 0.6, y + r * 0.5, x + r * 0.6, y - r * 0.5, t.keyBorder, 2.5); }
    /** x of the annunciators of the flight control panel, in pixels: [legend, x, colour]. */
    const A1 = [['TRIM', 30, C.white], ['TRIM', 72, C.red], ['HDG', 115, C.green], ['NAV', 152, C.green], ['ARM', 188, C.white], ['DR', 224, C.green], ['APPR', 264, C.green], ['ARM', 303, C.white], ['B/C', 340, C.green], ['SR', 373, C.green], ['1/2\u03c6', 409, C.green], ['AP', 487, C.red]];
    const A2 = [['YAW', 29, C.green], ['DIS', 65, C.amber], ['ALT', 101, C.green], ['ALT', 156, C.green], ['ARM', 192, C.white], ['VS', 227, C.green], ['GS', 259, C.green], ['ARM', 294, C.white], ['IAS', 330, C.green], ['GA', 362, C.green], ['DSC', 395, C.green], ['CLM', 429, C.green], ['AP', 460, C.green], ['DIS', 488, C.amber]];
    /**
     * Flight control panel of the glareshield (512 x 192), one per pilot: two lines of annunciators, ten mode keys and the TEST button. The servos, half bank, soft ride, the turn knob and the
     * vertical trim switch are on the autopilot panel of the aft pedestal; as a shortcut the mouse wheel over this panel is that switch. Both panels show the computer in use.
     */
    class ApPanel {
        constructor(sim) {
            this.sim = sim;
            this.hits = new HitMap();
            this.trim = NaN;
            this.trimAt = -1e9;
            const s = sim, F = [
                ['HDG', () => s.key('AP_PANEL_HEADING_HOLD')], ['NAV', () => pressNav(s, 'AP_NAV1_HOLD')], ['APPR', () => pressNav(s, 'AP_APR_HOLD')], ['B/C', () => s.key('AP_BC_HOLD')], ['CLIMB', () => pressClimb(s)],
                ['ALT', () => pressAlt(s)], ['ALT SEL', () => pressAltSel(s)], ['VS', () => pressVs(s)], ['IAS', () => pressIas(s)], ['DSC', () => pressDescent(s)],
            ];
            this.keys = F.map(([label, act], i) => ({ x: 44 + (i % 5) * 78, y: i < 5 ? 68 : 130, label, act: () => { if (this.alive())
                    act(); } }));
            for (const b of this.keys)
                this.hits.add(b.x, b.y, 64, 50, () => b.act());
            // on the ground a push starts the test and another ends it; in the air it lasts while the button is held, here 3 s
            this.hits.add(430, 62, 50, 52, () => { const latch = bool(s, 'SIM ON GROUND') && !bool(s, 'L:EMB120_FCP_TEST'); s.setL('EMB120_FCP_TEST', latch ? 1 : 0); s.setL('EMB120_FCP_TEST_T', bool(s, 'SIM ON GROUND') && !latch ? 0 : s.get('E:SIMULATION TIME', 'second')); });
        }
        alive() { return powered(this.sim, 'dc2') && fgcOk(this.sim, computer(this.sim)); }
        click(x, y) { this.hits.hit(x, y); }
        wheel(_x, _y, dir) { wheel(this.sim, dir); }
        /** The solid keys of both panels: K0 to K9 in the order of the drawing, TST. */
        key(id) { var _a; if (id === 'TST')
            this.hits.hit(455, 88);
        else
            (_a = this.keys[Number(id.slice(1))]) === null || _a === void 0 ? void 0 : _a.act(); }
        /** Which lights are on: the names of the first line, then of the second, in the order of A1 and A2. */
        lit() {
            const s = this.sim, m = apModes(s), slow = s.now() % 800 < 500, t0 = s.get('L:EMB120_FCP_TEST_T', 'number'), dt = t0 > 0 ? s.get('E:SIMULATION TIME', 'second') - t0 : 1e9, k = computer(s);
            const trimPct = s.get('ELEVATOR TRIM PCT', 'percent');
            if (Math.abs(trimPct - this.trim) > 0.02)
                this.trimAt = s.now();
            this.trim = trimPct;
            const nose = m.ap && s.now() - this.trimAt < 700 && s.now() > 1000, trimBad = bool(s, 'L:EMB120_TRIM_FAIL'), apBad = bool(s, 'L:EMB120_AP_FAIL'), latch = bool(s, 'L:EMB120_FCP_TEST');
            if (dt < 3)
                return [...A1, ...A2].map(() => true);
            if (latch)
                return [false, trimBad, ...A1.slice(3).map(() => false), apBad, ...A2.map(([n]) => n === 'GA')]; // the test holds GA alone: no fault
            const nav1 = m.lat === 'VOR' || m.lat === 'LNAV', navArm = m.latArm === 'VOR' || m.latArm === 'LNAV', bc = m.lat === 'BC', loc = m.lat === 'LOC', ok = nav(s, k).valid, air = s.get('L:EMB120_ADC_FAIL', 'bool') <= 0, att = s.get('L:EMB120_AHRS_FAIL', 'bool') <= 0;
            const f = (v, good) => v && (good || slow), pup = bool(s, 'L:EMB120_AP_PUP'), alts = m.altArm && f(true, !m.altMiss && att), sync = bool(s, 'L:EMB120_AP_SYNC');
            return [
                nose, trimBad, f(m.lat === 'HDG', att), f(nav1 || navArm, ok && att), navArm, nav1 && m.lat === 'VOR' && ok && !nav(s, k).toFrom, f(loc || bc, ok && att), m.latArm === 'LOC', bc, m.sr, m.halfBank, apBad,
                m.yd || (pup && slow), (bool(s, 'L:EMB120_YD_DISC_ALERT') && slow) || (sync && m.yd) || (pup && slow), f(m.vert === 'ALT', air && att), alts, alts, f(m.vert === 'VS', air && att), f(m.vert === 'GS', nav(s, k).gs && att), m.vertArm === 'GS',
                f(m.vert === 'IAS', air && att), f(m.vert === 'GA', att), m.vert === 'DSC', m.vert === 'CLM', (m.ap && !sync) || (pup && slow), (bool(s, 'L:EMB120_AP_DISC_ALERT') && (slow || sync)) || (pup && slow)
            ];
        }
        draw(ctx, w, h) {
            const s = this.sim, t = panelTheme(s, 1);
            ctx.fillStyle = t.plate;
            ctx.fillRect(0, 0, w, h);
            const on = this.alive(), L = this.lit();
            ctx.fillStyle = '#060708';
            ctx.fillRect(6, 6, 500, 50);
            [...A1, ...A2].forEach(([n, x, col], i) => text(ctx, n, x, i < A1.length ? 20 : 43, on && L[i] ? col : '#26282a', 14.5, 'center'));
            for (const b of this.keys) {
                for (const x of b.x < 50 ? [b.x - 10, b.x + 71] : [b.x + 71]) {
                    ctx.fillStyle = t.keyFill;
                    ctx.fillRect(x - 3, b.y - 2, 6, 54);
                    ctx.strokeStyle = t.keyBorder;
                    ctx.lineWidth = 1.5;
                    ctx.strokeRect(x - 3, b.y - 2, 6, 54);
                }
                ctx.fillStyle = t.keyFill;
                ctx.fillRect(b.x, b.y, 64, 50);
                ctx.strokeStyle = t.apFrame;
                ctx.lineWidth = t.k > 0.3 ? 2 : 3;
                ctx.strokeRect(b.x + 1.5, b.y + 1.5, 61, 47);
                ctx.strokeStyle = t.keyBorder;
                ctx.lineWidth = 1.5;
                ctx.strokeRect(b.x + 7, b.y + 8, 50, 34);
                text(ctx, b.label, b.x + 32, b.y + 26, t.legend, b.label.length > 5 ? 11.5 : b.label.length > 4 ? 15 : 18, 'center');
            }
            circle(ctx, 455, 80, 9, t.keyFill, true);
            circle(ctx, 455, 80, 9, t.legend, false, 2.5);
            text(ctx, 'TEST', 455, 101, t.legend, 13, 'center');
            screw(ctx, t, 17, 100, 13);
            screw(ctx, t, 495, 100, 13);
        }
    }
    /** Places of the DCP-85E, pixels. */
    const DP = { dh: [82, 65, 26], rdr: [142, 65], fmt: [232, 66, 27], act: [314, 65], sel: [376, 65, 26], ra: [82, 142], dim: [152, 142, 26], xfr: [279, 152], pre: [345, 142], brg: [408, 142] };
    /**
     * Display control panel DCP-85E (480 x 192), one per pilot: DH SET (pushed at its centre it is pulled out or in: the DH shows at any height), RDR, format switch, SEL/RNG, the CRS ACT, CRS PRE
     * and BRG menus, CRS XFR, RA TST and the two DIM knobs (outer EADI, inner EHSI). The keys of the course heading panel CHP-85D on the pedestal come here too, as H:EMB120_DCP_<key>.
     */
    class Dcp {
        constructor(sim, side) {
            this.sim = sim;
            this.side = side;
            this.hits = new HitMap();
            this.preLast = 1;
            this.brgLast = 1;
            this.from = 0; // last preselected source and bearing source; what the menu opened with
            const s = sim, h = this.hits, on = (f) => () => { if (dcpOk(s, side))
                f(); }, step = (f) => (d) => { if (dcpOk(s, side))
                f(d); };
            const box = (p, w, k, f) => h.add(p[0] - w / 2, p[1] - k / 2, w, k, on(f));
            h.knob(DP.dh[0], DP.dh[1], DP.dh[2], step((d) => s.setL(LV.dh(side), clamp$1(this.L(LV.dh(side)) + d * 10, 0, 990))), on(() => s.setL(LV.dhPull(side), this.L(LV.dhPull(side)) ? 0 : 1)));
            box(DP.rdr, 38, 40, () => s.setL(LV.ehsiRdr(side), this.L(LV.ehsiRdr(side)) ? 0 : 1));
            h.add(172, 26, 34, 30, on(() => s.setL(LV.ehsiFormat(side), 0)));
            h.add(212, 8, 40, 28, on(() => s.setL(LV.ehsiFormat(side), 1)));
            h.add(260, 26, 34, 30, on(() => s.setL(LV.ehsiFormat(side), 2)));
            h.knob(DP.fmt[0], DP.fmt[1], DP.fmt[2], step((d) => s.setL(LV.ehsiFormat(side), clamp$1(this.L(LV.ehsiFormat(side)) + d, 0, 2))));
            box(DP.act, 38, 44, () => this.menu(1));
            box(DP.pre, 38, 44, () => this.menu(2));
            box(DP.brg, 44, 40, () => this.menu(3));
            box(DP.xfr, 40, 26, () => this.transfer());
            h.knob(DP.sel[0], DP.sel[1], DP.sel[2], step((d) => this.select(d)));
            box(DP.ra, 44, 42, () => s.setL(LV.raTest(side), s.get('E:SIMULATION TIME', 'second')));
            const dim = (k) => step((d) => s.setL(k, clamp$1(Math.round((this.L(k) - d * 0.1) * 10) / 10, 0, 1)));
            h.knob(DP.dim[0], DP.dim[1], 12, dim(LV.dimH(side)));
            h.knob(DP.dim[0], DP.dim[1], DP.dim[2], dim(LV.dimA(side)));
        }
        L(n) { return this.sim.get(`L:${n}`, 'number'); }
        get pre() { const v = this.L(LV.crsPre(this.side)) - 1; return v >= 0 && v !== this.L(LV.navSource(this.side)) ? v : -1; }
        /** CRS ACT, CRS PRE and BRG: the first push opens the menu, SEL moves the box, the second takes the choice; PRE and BRG pushed again without a new choice take the source off, or bring the last one back. */
        menu(m) {
            const s = this.sim, side = this.side, open = this.L(LV.menu(side)), sel = this.L(LV.menuSel(side)), brg = this.L(LV.brg(side)) - 1;
            if (open !== m) {
                this.from = m === 1 ? this.L(LV.navSource(side)) : m === 2 ? (this.pre >= 0 ? this.pre : this.preLast) : brg >= 0 ? brg : this.brgLast - 1;
                s.setL(LV.menuSel(side), this.from);
                s.setL(LV.menu(side), m);
                return;
            }
            s.setL(LV.menu(side), 0);
            if (m === 1) {
                s.setL(LV.navSource(side), sel);
                return;
            }
            const same = sel === this.from;
            if (m === 2) {
                const off = same && this.pre >= 0;
                s.setL(LV.crsPre(side), off ? 0 : sel + 1);
                this.preLast = sel;
                if (off)
                    s.setL(LV.crsCtl(side), 0);
            }
            else {
                s.setL(LV.brg(side), same && brg >= 0 ? 0 : sel + 1);
                this.brgLast = sel + 1;
            }
        }
        /** CRS XFR: the preselected course becomes the active one; the one that was active goes off the screen and waits under CRS PRE. */
        transfer() {
            const s = this.sim, side = this.side, p = this.pre;
            if (p < 0)
                return;
            this.preLast = this.L(LV.navSource(side));
            s.setL(LV.navSource(side), p);
            s.setL(LV.crsPre(side), 0);
            s.setL(LV.crsCtl(side), 0);
        }
        /** SEL/RNG: the box of an open menu, else the range of ARC and MAP while they show no weather. */
        select(d) {
            const s = this.sim, side = this.side, m = this.L(LV.menu(side));
            if (m > 0) {
                const n = m === 3 ? BRG_SRC.length : 3;
                s.setL(LV.menuSel(side), (this.L(LV.menuSel(side)) + d + n) % n);
                return;
            }
            if (this.L(LV.ehsiFormat(side)) > 0 && !this.L(LV.ehsiRdr(side)))
                s.setL(LV.ehsiRange(side), clamp$1(this.L(LV.ehsiRange(side)) + d, 0, RANGES.length - 1));
        }
        press(k) {
            var _a;
            const s = this.sim, side = this.side, fmt = this.L(LV.ehsiFormat(side)), dim = (n, d) => s.setL(n, clamp$1(Math.round((this.L(n) + d * 0.1) * 10) / 10, 0, 1));
            const DO = {
                DHU: () => s.setL(LV.dh(side), clamp$1(this.L(LV.dh(side)) + 10, 0, 990)), DHD: () => s.setL(LV.dh(side), clamp$1(this.L(LV.dh(side)) - 10, 0, 990)), DHP: () => s.setL(LV.dhPull(side), this.L(LV.dhPull(side)) ? 0 : 1),
                RDR: () => s.setL(LV.ehsiRdr(side), this.L(LV.ehsiRdr(side)) ? 0 : 1), FMTU: () => s.setL(LV.ehsiFormat(side), clamp$1(fmt + 1, 0, 2)), FMTD: () => s.setL(LV.ehsiFormat(side), clamp$1(fmt - 1, 0, 2)), FMTC: () => s.setL(LV.ehsiFormat(side), (fmt + 1) % 3),
                ACT: () => this.menu(1), PRE: () => this.menu(2), BRG: () => this.menu(3), XFR: () => this.transfer(), SELU: () => this.select(1), SELD: () => this.select(-1), RA: () => s.setL(LV.raTest(side), s.get('E:SIMULATION TIME', 'second')),
                AU: () => dim(LV.dimA(side), -1), AD: () => dim(LV.dimA(side), 1), HU: () => dim(LV.dimH(side), -1), HD: () => dim(LV.dimH(side), 1),
            };
            (_a = DO[k]) === null || _a === void 0 ? void 0 : _a.call(DO);
        }
        /** Course heading panel: CRS1U CRS1D CRS1P (push: direct to), CTL1, NAV1, ET1, the same with 2, and HDGU HDGD HDGP (push: sync). */
        key(id) {
            const s = this.sim, side = this.side;
            if (!dcpOk(s, side))
                return;
            const own = /^([12])([A-Z]+)$/.exec(id);
            if (own) {
                if (Number(own[1]) === side)
                    this.press(own[2]);
                return;
            } // the keys and knobs of the display control panel itself
            if (id.startsWith('HDG')) {
                if (side === (dcpOk(s, 1) ? 1 : 2)) {
                    if (id === 'HDGP')
                        s.key('HEADING_BUG_SET', Math.round(heading(s)) || 360);
                    else
                        s.key(id === 'HDGU' ? 'HEADING_BUG_INC' : 'HEADING_BUG_DEC');
                }
                return;
            }
            const m = /^(CRS|CTL|NAV|ET)([12])([UDP]?)$/.exec(id);
            if (!m || Number(m[2]) !== side)
                return;
            if (m[1] === 'CTL')
                s.setL(LV.crsCtl(side), this.pre >= 0 && !this.L(LV.crsCtl(side)) ? 1 : 0);
            else if (m[1] === 'NAV')
                s.setL(LV.navData(side), (this.L(LV.navData(side)) + 1) % 4);
            else if (m[1] === 'ET') {
                const st = this.L(LV.etState(side)), t = s.get('E:SIMULATION TIME', 'second');
                s.setL(LV.etTime(side), st === 0 ? t : st === 1 ? t - this.L(LV.etTime(side)) : 0);
                s.setL(LV.etState(side), (st + 1) % 3);
            }
            else {
                const src = this.L(LV.crsCtl(side)) > 0 && this.pre >= 0 ? this.pre : this.L(LV.navSource(side)), rx = receiver(side, src);
                if (!rx)
                    return; // the long range navigation gives its own course
                if (m[3] === 'P') {
                    const n = nav(s, side, src);
                    if (n.valid && !n.loc)
                        s.key(`VOR${rx}_SET`, (Math.round(s.get(`NAV RADIAL:${rx}`, 'degrees') + 180) % 360 + 360) % 360);
                }
                else
                    s.key(`VOR${rx}_OBI_${m[3] === 'U' ? 'INC' : 'DEC'}`);
            }
        }
        click(x, y) { this.hits.hit(x, y); }
        wheel(x, y, dir) { this.hits.wheel(x, y, dir); }
        /** The panel is solid since 0.8.41 (tools/finish/kit42.py); nothing of it is drawn here. */
        draw(ctx, w, h) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
    }
    /** Marks of the rotary switches of the WXP-85: [legend, x, y] around the knob. */
    const WM = [['OFF', 28, 82], ['STBY', 30, 62], ['TEST', 56, 44], ['NORM', 116, 44], ['WX', 137, 61], ['MAP', 144, 82]], WR = [['10', 630, 82], ['25', 637, 61], ['50', 664, 44], ['100', 712, 44], ['200', 739, 61], ['300', 746, 82]];
    /**
     * Weather radar panel WXP-85 (768 x 160), under the MFD: MODE, TGT, GAIN (five positions), HLD, TILT (+-15 deg), STB (pushed in = stabilization off) and RANGE. What they do is in radar.ts.
     */
    class Wxp {
        constructor(sim) {
            this.sim = sim;
            this.hits = new HitMap();
            const s = sim, L = (n) => s.get(`L:${n}`, 'number'), flip = (n) => () => s.setL(n, L(n) > 0 ? 0 : 1), turn = (n, lo, hi, k = 1) => (d) => s.setL(n, clamp$1(L(n) + d * k, lo, hi));
            WM.forEach(([, x, y], i) => this.hits.add(x - 20, y - 9, 40, 18, () => s.setL(LV.wxMode, i)));
            WR.forEach(([, x, y], i) => this.hits.add(x - 18, y - 9, 36, 18, () => s.setL(LV.wxRange, i)));
            this.hits.knob(86, 100, 38, turn(LV.wxMode, 0, 5));
            this.hits.knob(286, 100, 38, turn(LV.wxGain, 0, 4, -1));
            this.hits.knob(490, 100, 38, turn(LV.wxTilt, -15, 15));
            this.hits.knob(688, 100, 38, turn(LV.wxRange, 0, WX_RANGES.length - 1));
            this.hits.add(162, 62, 48, 46, flip(LV.wxTgt));
            this.hits.add(362, 62, 48, 46, flip(LV.wxHold));
            this.hits.add(562, 62, 48, 46, flip(LV.wxStab));
        }
        click(x, y) { this.hits.hit(x, y); }
        wheel(x, y, dir) { this.hits.wheel(x, y, dir); }
        /** Solid since 0.8.41 (tools/finish/kit42.py): its knobs write the same variables. */
        draw(ctx, w, h) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); }
    }

    /** Words of the TCAS in the order of their number in L:EMB120_SND_TCAS (1 = the first): the phrases of version 7.1. Read by tools/finish/vsita43.py. */
    const TCAS_WORDS = ['TRAFFIC TRAFFIC', 'CLIMB CLIMB', 'DESCEND DESCEND', 'INCREASE CLIMB', 'INCREASE DESCENT', 'CLIMB NOW', 'DESCEND NOW', 'LEVEL OFF', 'MONITOR VERTICAL SPEED', 'MAINTAIN VERTICAL SPEED', 'CLEAR OF CONFLICT', 'TCAS SYSTEM TEST OK', 'CROSSING CLIMB', 'CROSSING DESCEND'];

    // from height or altitude (ft): TA tau (s), radius (NM), height (ft); RA tau, radius, height, separation wanted (ft), miss distance that needs nothing (NM)
    const SL = [[0, 20, 0.30, 850, 0, 0, 0, 0, 0], [1000, 25, 0.33, 850, 15, 0.20, 600, 300, 0.2], [2350, 30, 0.48, 850, 20, 0.35, 600, 300, 0.35], [5000, 40, 0.75, 850, 25, 0.55, 600, 350, 0.55], [10000, 45, 1.0, 850, 30, 0.80, 600, 400, 0.80], [20000, 48, 1.3, 850, 35, 1.10, 700, 600, 1.10]];
    const TEST_S = 8;
    const TEST = [{ id: -1, x: 2, y: 0, rel: 200, vs: 0, lvl: 3 }, { id: -2, x: -2, y: 0, rel: -200, vs: 600, lvl: 2 }, { id: -3, x: 1.9, y: 2.9, rel: -1e3, vs: -600, lvl: 1 }, { id: -4, x: -1.9, y: 2.9, rel: 1000, vs: 0, lvl: 0 }];
    class Tcas {
        constructor(s) {
            this.s = s;
            this.state = 'OFF';
            this.targets = [];
            this.ra = null;
            this.tracks = new Map();
            this.busy = false;
            this.polled = -1e9;
            this.stepped = -1e9;
            this.raAt = 0;
            this.raTurned = false;
            this.raLow = false;
            this.threats = new Set();
            this.queue = [];
            this.saying = 0;
            this.until = 0;
            this.quiet = -1e9;
            this.testT = NaN;
            this.testing = false;
        }
        /** Called by both indicators; works about five times a second whoever calls. */
        step() {
            const s = this.s, now = s.now();
            if (now - this.stepped < 180)
                return;
            this.stepped = now;
            const t = s.get('E:SIMULATION TIME', 'second'), md = s.get('L:EMB120_TCAS_MD', 'number'), xp = s.get('TRANSPONDER STATE:1', 'enum'), dead = cb(s, 'F24');
            const p = s.get('L:EMB120_TCAS_TEST_T', 'number');
            if (Number.isNaN(this.testT))
                this.testT = p;
            if (p !== this.testT) {
                this.testT = p;
                this.testing = !dead && md > -2;
            }
            const since = t - this.testT;
            if (this.testing && (since < 0 || since >= TEST_S || dead || md <= -2)) {
                if (since >= TEST_S && !dead && md > -2)
                    this.say('TCAS SYSTEM TEST OK');
                this.testing = false;
                this.ra = null;
            }
            this.state = md <= -2 ? 'OFF' : dead ? 'FAIL' : this.testing ? 'TEST' : md < 0 || xp < 3 ? 'STBY' : md > 0 ? 'TA ONLY' : 'AUTO';
            if (this.state === 'TEST') {
                this.targets = TEST;
                this.ra = { sense: 1, rate: 0, fix: true, keep: false };
                this.threats.clear();
            }
            else if (this.state !== 'AUTO' && this.state !== 'TA ONLY') {
                this.tracks.clear();
                this.targets = [];
                this.drop();
            }
            else {
                this.poll(now, t);
                this.watch(t, this.state === 'AUTO');
            }
            this.voice(now);
        }
        poll(now, t) {
            if (this.busy || now - this.polled < 950 || !this.s.traffic)
                return;
            this.polled = now;
            this.busy = true;
            void this.s.traffic().then((l) => { this.busy = false; if (l)
                this.take(l, t); }, () => { this.busy = false; });
        }
        /** Positions once a second; speeds from one to the next, smoothed. */
        take(list, t) {
            for (const c of list) {
                const alt = c.alt * 3.28084, k = this.tracks.get(c.uId);
                if (![c.lat, c.lon, alt].every(Number.isFinite))
                    continue;
                const fresh = { id: c.uId, lat: c.lat, lon: c.lon, alt, at: t, ve: 0, vn: 0, vs: 0, n: 0, x: 0, y: 0, z: 0, r: 99, close: 0, lvl: 0, taAt: -99, brg: [0, 0] };
                if (!k) {
                    this.tracks.set(c.uId, fresh);
                    continue;
                }
                const dt = t - k.at;
                if (dt < 0.4)
                    continue;
                const vn = ((c.lat - k.lat) * 60) / dt, ve = ((c.lon - k.lon) * 60 * Math.cos((c.lat * Math.PI) / 180)) / dt, vs = ((alt - k.alt) / dt) * 60;
                if (dt > 6 || Math.hypot(vn, ve) > 0.4) {
                    this.tracks.set(c.uId, fresh);
                    continue;
                } // lost for a while, or moved by the sim
                const g = k.n ? 0.5 : 1;
                k.vn += (vn - k.vn) * g;
                k.ve += (ve - k.ve) * g;
                k.vs += (vs - k.vs) * g;
                k.lat = c.lat;
                k.lon = c.lon;
                k.alt = alt;
                k.at = t;
                k.n++;
            }
            for (const [id, k] of this.tracks)
                if (t - k.at > 6)
                    this.tracks.delete(id);
        }
        watch(t, auto) {
            const s = this.s, A = (n, u) => s.get(n, u), lat = A('PLANE LATITUDE', 'degrees'), lon = A('PLANE LONGITUDE', 'degrees'), alt = A('PLANE ALTITUDE', 'feet'), agl = A('RADIO HEIGHT', 'feet'), vs = A('VERTICAL SPEED', 'feet per minute');
            const hd = (A('PLANE HEADING DEGREES TRUE', 'degrees') * Math.PI) / 180, sin = Math.sin(hd), cos = Math.cos(hd), oe = A('VELOCITY WORLD X', 'knots') / 3600, on = A('VELOCITY WORLD Z', 'knots') / 3600, ground = A('SIM ON GROUND', 'bool') > 0;
            const low = agl < 2500 && agl > -50, h = low && agl < 2350 ? agl : Math.max(2350, alt), L = SL.reduce((a, q) => (h >= q[0] ? q : a)), [, tauT, dT, zT, tauR, dR, zR, alim, miss] = L;
            if (agl < 900 || !low)
                this.raLow = agl < 900 && low;
            else if (agl > 1100)
                this.raLow = false; // no RA below 1,000 ft
            const g = A('L:EMB120_SND_GPWS', 'number');
            if (g > 0 && g < 12)
                this.quiet = s.now(); // stall, wind shear and ground warnings go first
            const hush = s.now() - this.quiet < 8000 && this.quiet > 0, raOk = auto && !ground && !this.raLow && !hush && tauR > 0, up = A('L:EMB120_TCAS_AB', 'number'), out = [];
            let news = false;
            const hot = [];
            for (const k of this.tracks.values()) {
                const dt = t - k.at, e = ((k.lon - lon) * 60 * Math.cos((lat * Math.PI) / 180)) + k.ve * dt, n = (k.lat - lat) * 60 + k.vn * dt, z = k.alt + (k.vs * dt) / 60 - alt, r = Math.hypot(e, n);
                if (r > 40 || !k.n) {
                    k.lvl = 0;
                    continue;
                }
                if (r < 0.08 && Math.abs(z) < 60 && Math.hypot(k.ve - oe, k.vn - on) < 0.006)
                    continue; // ourselves, should the list have us
                if (low && agl < 1700 && k.alt < alt - agl + 380) {
                    k.lvl = 0;
                    continue;
                } // on the ground
                const re = k.ve - oe, rn = k.vn - on, rr = (e * re + n * rn) / Math.max(r, 0.01), vz = (k.vs - vs) / 60, v2 = re * re + rn * rn, tc = v2 > 1e-9 ? Math.max(0, -(e * re + n * rn) / v2) : 0, md = Math.hypot(e + re * tc, n + rn * tc);
                k.x = e * cos - n * sin;
                k.y = e * sin + n * cos;
                k.z = z;
                k.r = r;
                k.close = rr < 0 && r > 0.05 ? Math.min(60, tc) : 0;
                k.brg = [re, rn];
                const tz = z * vz < 0 ? -z / vz : 999, near = (tau, d) => r < d || (rr < 0 && -(r * r - d * d) / (r * rr) < tau), level = (tau, zt) => Math.abs(z) < zt || tz < tau;
                const was = k.lvl, known = k.n > 1, ta = known && near(tauT, dT) && level(tauT, zT) && !(rr > 0 && r > dT), ra = raOk && known && near(tauR, dR) && level(tauR, zR) && (md < Math.max(miss, dR) || r < dR) && (this.threats.has(k.id) || Math.abs(z + vz * tc) < zR);
                if (ta || ra)
                    k.taAt = t;
                k.lvl = ra || (this.threats.has(k.id) && raOk && rr < 0) ? 3 : ta || (was >= 2 && t - k.taAt < 8) ? 2 : r < 6 && Math.abs(z) < 1200 ? 1 : 0;
                if (k.lvl === 3)
                    hot.push(k);
                if (k.lvl === 2 && was < 2)
                    news = true;
                if (k.lvl >= 2 || (z > (up === 2 ? -9900 : -2700) && z < (up === 1 ? 9900 : 2700)))
                    out.push({ id: k.id, x: k.x, y: k.y, rel: z, vs: k.vs, lvl: k.lvl });
            }
            this.targets = out.sort((a, b) => a.lvl - b.lvl);
            if (news && !hot.length && !this.ra && !hush && !(agl < 500 && low))
                this.say('TRAFFIC TRAFFIC');
            if (raOk)
                this.resolve(t, hot, vs, agl, low, alim);
            else
                this.drop();
        }
        /** Distance (ft) the closest threat would be left on our side `sense`, if from now + `wait` s we go at least `rate` ft/min that way. */
        room(hot, vs, sense, rate, wait) {
            return Math.min(...hot.map((k) => {
                const T = Math.max(2, k.close), v0 = (sense * vs) / 60, v1 = Math.max(v0, rate / 60), a = 8, tr = (v1 - v0) / a, T1 = Math.max(0, T - wait), own = v0 * Math.min(T, wait) + (T1 < tr ? v0 * T1 + (a * T1 * T1) / 2 : v0 * tr + (a * tr * tr) / 2 + v1 * (T1 - tr));
                return own - sense * (k.z + (k.vs / 60) * T);
            }));
        }
        resolve(t, hot, vs, agl, low, alim) {
            const now = this.ra;
            if (!now && !hot.length)
                return;
            if (!hot.length) {
                if (t - this.raAt < 5)
                    return;
                this.drop();
                this.say('CLEAR OF CONFLICT');
                return;
            }
            const noDown = low && agl < 1100, age = t - this.raAt;
            this.threats = new Set(hot.map((k) => k.id));
            if (!now) {
                const cross = (q) => hot.some((k) => q * k.z > 100), full = (q) => (q < 0 && noDown ? -1e9 : this.room(hot, vs, q, 1500, 5)), rank = (q) => full(q) + (full(q) >= alim && !cross(q) ? 1e5 : 0), sense = rank(1) >= rank(-1) ? 1 : -1;
                this.raAt = t;
                this.raTurned = false;
                if (this.room(hot, vs, sense, 0, 5) >= alim) {
                    const fix = sense * vs < -300;
                    this.ra = { sense, rate: 0, fix, keep: false };
                    this.say(fix ? 'LEVEL OFF' : 'MONITOR VERTICAL SPEED');
                }
                else {
                    const keep = sense * vs >= 1500;
                    this.ra = { sense, rate: 1500, fix: true, keep };
                    this.say(keep ? 'MAINTAIN VERTICAL SPEED' : cross(sense) ? (sense > 0 ? 'CROSSING CLIMB' : 'CROSSING DESCEND') : sense > 0 ? 'CLIMB CLIMB' : 'DESCEND DESCEND');
                }
                return;
            }
            const q = now.sense, set = (a, w) => { this.ra = Object.assign(Object.assign(Object.assign({}, now), { keep: false, fix: true }), a); this.raAt = t; this.say(w); };
            if (q < 0 && noDown) {
                set({ sense: 1, rate: 1500 }, 'CLIMB NOW');
                this.raTurned = true;
                return;
            }
            const T = Math.min(...hot.map((k) => k.close)), clear = hot.every((k) => -q * k.z >= alim);
            if (now.rate === 0) {
                if (age > 3 && T > 3 && !clear && this.room(hot, vs, q, 0, 2.5) < alim * 0.8)
                    set({ rate: 1500 }, q > 0 ? 'CLIMB CLIMB' : 'DESCEND DESCEND');
                return;
            }
            if (clear && age > 5 && this.room(hot, vs, q, 0, 2.5) >= alim) {
                set({ rate: 0 }, 'LEVEL OFF');
                return;
            }
            if (age < 5 || T < 4)
                return;
            if (!this.raTurned && this.room(hot, vs, q, 2500, 2.5) < 100 && this.room(hot, vs, -q, 1500, 2.5) > 200 && !(q > 0 && noDown)) {
                this.raTurned = true;
                set({ sense: -q, rate: 1500 }, q > 0 ? 'DESCEND NOW' : 'CLIMB NOW');
                return;
            }
            if (now.rate < 2500 && this.room(hot, vs, q, 1500, 2.5) < alim * 0.6 && !(q < 0 && low && agl < 1550))
                set({ rate: 2500 }, q > 0 ? 'INCREASE CLIMB' : 'INCREASE DESCENT');
        }
        drop() { this.ra = null; this.threats.clear(); }
        say(w) { this.queue = /TRAFFIC|TEST/.test(w) ? this.queue.concat(w) : [w]; if (this.queue[0] === w && w !== 'TRAFFIC TRAFFIC')
            this.until = Math.min(this.until, this.s.now()); }
        voice(now) {
            const prev = this.saying, hush = now - this.quiet < 1500 && this.quiet > 0;
            if (hush || this.state === 'OFF' || this.state === 'FAIL') {
                this.queue = [];
                this.saying = 0;
            }
            else if (now >= this.until) {
                const w = prev ? undefined : this.queue.shift();
                this.saying = w ? TCAS_WORDS.indexOf(w) + 1 : 0;
                if (w)
                    this.until = now + (/VERTICAL|CROSSING|CLEAR|TEST/.test(w) ? 2400 : 1700);
            }
            if (this.saying !== prev)
                this.s.setL('EMB120_SND_TCAS', this.saying);
        }
    }
    const all = new WeakMap();
    /** The one TCAS of the aircraft, shared by the two indicators. */
    function tcasOf(s) { let t = all.get(s); if (!t) {
        t = new Tcas(s);
        all.set(s, t);
    } return t; }

    const WHITE = '#f4f4f0', CYAN = '#48c8ff', AMBER = '#ffb020', FLAG = '#ff6848', RED = '#ff2a20', GREEN = '#20d048', BG = '#07080c';
    const FONT = '"Roboto Condensed", "Arial Narrow", Arial, sans-serif';
    const TCAS_RANGES = [5, 10, 20]; // NM ahead of the aircraft, to the top of the scale; the dashed ring is 2 NM away
    /** Degrees from zero (nine o'clock) for a rate in thousands of ft/min: the same way up and down, 6 at three o'clock. */
    const SCALE = [[0, 0], [0.5, 34], [1, 66], [1.5, 87], [2, 109], [4, 150], [6, 178]];
    function sweep(fpm) {
        const v = Math.min(6, Math.abs(fpm) / 1000), i = Math.max(1, SCALE.findIndex(([x]) => x >= v)), [a, p] = SCALE[i - 1], [b, q] = SCALE[i];
        return Math.sign(fpm) * (p + ((q - p) * (v - a)) / (b - a));
    }
    /** Vertical speed indicator with traffic (VSI/TA): the scale round the edge, our aircraft and the traffic inside, green and red arcs for a resolution advisory. */
    class VsiTa {
        constructor(sim, side = 1) {
            this.sim = sim;
            this.side = side;
            this.shown = NaN;
            this.at = 0;
        }
        draw(c, w, h) {
            const s = this.sim, tc = tcasOf(s);
            tc.step();
            c.fillStyle = '#020203';
            c.fillRect(0, 0, w, h);
            if (cb(s, this.side === 2 ? 'H28' : 'H22') || !powered(s, 'emerg1')) {
                this.shown = NaN;
                return;
            }
            const now = s.now(), v = s.get('VERTICAL SPEED', 'feet per minute');
            this.shown = Number.isNaN(this.shown) ? v : this.shown + (v - this.shown) * Math.min(1, (now - this.at) / 400);
            this.at = now;
            const cx = w / 2, cy = h / 2, R = w * 0.352, k = w / 360, page = s.get('L:EMB120_TCAS_PG', 'number') > 0 && !tc.ra && !tc.targets.some((t) => t.lvl > 1) && tc.state !== 'TEST';
            c.save();
            c.globalAlpha = 1 - 0.45 * night(s);
            c.fillStyle = BG;
            c.fillRect(0, 0, w, h);
            const T = (t, x, y, col, size, al = 'center') => { c.font = `bold ${size * k}px ${FONT}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(t, x, y); };
            const P = (fpm, r) => { const a = rad(sweep(fpm) - 90); return [cx + Math.sin(a) * r, cy - Math.cos(a) * r]; };
            if (tc.ra)
                this.arcs(c, cx, cy, R, k, tc.ra, v);
            c.strokeStyle = WHITE;
            c.lineCap = 'butt';
            const tick = (fpm, l, wd) => { const [a, b] = P(fpm, R), [d, e] = P(fpm, R + l * k); c.lineWidth = wd * k; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); };
            for (const q of [1, -1]) {
                for (let i = 1; i <= 10; i++)
                    tick(q * i * 100, i % 5 ? 8 : 15, i % 5 ? 2 : 3);
                for (const f of [1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500])
                    tick(q * f, f % 2000 ? 9 : 15, f % 2000 ? 2 : 3);
                for (const [f, t] of [[500, '.5'], [1000, '1'], [2000, '2'], [4000, '4']]) {
                    const [x, y] = P(q * f, R + 29 * k);
                    T(t, x, y, WHITE, 23);
                }
            }
            tick(0, 15, 3);
            tick(6000, 15, 3);
            T('0', cx - R - 27 * k, cy, WHITE, 23);
            T('6', cx + R + 27 * k, cy, WHITE, 23);
            if (page) {
                c.lineWidth = 2.5 * k;
                c.beginPath();
                c.arc(cx, cy, R, 0, 7);
                c.stroke();
                T('VERTICAL', cx, cy - 52 * k, CYAN, 21);
                T('SPEED', cx, cy - 30 * k, CYAN, 21);
                T('1000 FPM', cx, cy + 38 * k, CYAN, 17);
            }
            else
                this.traffic(c, cx, cy, R, k, tc.targets);
            // pointer from the middle, its head on the scale
            const a = rad(sweep(this.shown) - 90);
            c.save();
            c.translate(cx, cy);
            c.rotate(a);
            c.fillStyle = WHITE;
            c.strokeStyle = BG;
            c.lineWidth = 1.5 * k;
            c.beginPath();
            for (const [x, y] of [[-3, 0], [-3, -R + 34 * k], [-9 * k, -R + 34 * k], [0, -R + 2 * k], [9 * k, -R + 34 * k], [3, -R + 34 * k], [3, 0]])
                c.lineTo(x, y);
            c.closePath();
            c.stroke();
            c.fill();
            c.restore();
            const box = (a1, b1, col) => { const x = w - 78 * k, y = 9 * k; c.fillStyle = BG; c.fillRect(x, y, 66 * k, 46 * k); c.strokeStyle = col; c.lineWidth = 2 * k; c.strokeRect(x, y, 66 * k, 46 * k); T(a1, x + 33 * k, y + 14 * k, col, 19); T(b1, x + 33 * k, y + 33 * k, col, 19); };
            if (tc.state === 'OFF')
                box('TCAS', 'OFF', FLAG);
            else if (tc.state === 'FAIL')
                box('TCAS', 'FAIL', FLAG);
            const L = tc.state === 'TA ONLY' ? ['TA', 'ONLY'] : tc.state === 'STBY' ? ['TCAS', 'STBY'] : tc.state === 'TEST' ? ['TCAS', 'TEST'] : null;
            if (L) {
                T(L[0], 20 * k, h - 48 * k, CYAN, 20, 'left');
                T(L[1], 20 * k, h - 27 * k, CYAN, 20, 'left');
            }
            if (!page && tc.state !== 'OFF' && tc.state !== 'FAIL') {
                T(`${this.range()} NM`, w - 24 * k, h - 27 * k, CYAN, 18, 'right');
                const ab = s.get('L:EMB120_TCAS_AB', 'number');
                if (ab > 0)
                    T(ab === 1 ? 'ABV' : 'BLW', w - 24 * k, h - 48 * k, CYAN, 18, 'right');
            }
            c.restore();
        }
        range() { return TCAS_RANGES[Math.max(0, Math.min(2, Math.round(this.sim.get('L:EMB120_TCAS_RNG', 'number'))))]; }
        arcs(c, cx, cy, R, k, ra, vs) {
            const arc = (a, b, col, wd) => { const p = rad(sweep(a) - 180), q = rad(sweep(b) - 180); c.strokeStyle = col; c.lineWidth = wd * k; c.beginPath(); c.arc(cx, cy, R + (wd / 2) * k, Math.min(p, q), Math.max(p, q)); c.stroke(); }, q = ra.sense;
            if (ra.rate > 0) {
                arc(-6e3 * q, ra.rate * q, RED, 9);
                arc(ra.rate * q, (ra.keep ? Math.min(4400, Math.max(2000, Math.abs(vs) + 300)) : ra.rate + 500) * q, GREEN, 18);
            }
            else {
                arc(-6e3 * q, 0, RED, 9);
                if (ra.fix)
                    arc(0, 300 * q, GREEN, 18);
            }
        }
        traffic(c, cx, cy, R, k, list) {
            const oy = cy + 0.45 * R, px = (1.45 * R) / this.range();
            c.strokeStyle = WHITE;
            c.lineWidth = 3 * k;
            for (let i = 0; i < 12; i++) {
                const a = (i * Math.PI) / 6, d = Math.min(0.13, 11 / (2 * px));
                c.beginPath();
                c.arc(cx, oy, 2 * px, a - d, a + d);
                c.stroke();
            } // whole, also where it leaves the scale
            c.save();
            c.beginPath();
            c.arc(cx, cy, R - 1, 0, 7);
            c.clip();
            c.fillStyle = WHITE;
            c.beginPath();
            for (const [x, y] of [[0, -11], [3, -4], [11, 1], [11, 4], [3, 3], [2.5, 8], [6, 11], [-6, 11], [-2.5, 8], [-3, 3], [-11, 4], [-11, 1], [-3, -4]])
                c.lineTo(cx + x * k, oy + y * k);
            c.fill();
            for (const t of list) {
                let x = cx + t.x * px, y = oy - t.y * px;
                const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), out = d > R - 12 * k;
                if (out) { // off the scale: only advisories stay, half drawn at the edge, on their bearing from our aircraft
                    if (t.lvl < 2)
                        continue;
                    const ux = t.x / (Math.hypot(t.x, t.y) || 1), uy = -t.y / (Math.hypot(t.x, t.y) || 1), b = uy * (oy - cy), e = -b + Math.sqrt(b * b + R * R - (oy - cy) ** 2);
                    x = cx + ux * e;
                    y = oy + uy * e;
                }
                const col = t.lvl === 3 ? RED : t.lvl === 2 ? AMBER : CYAN, z = 9 * k;
                c.fillStyle = col;
                c.strokeStyle = col;
                c.lineWidth = 2 * k;
                c.beginPath();
                if (t.lvl === 3)
                    c.rect(x - z, y - z, 2 * z, 2 * z);
                else if (t.lvl === 2)
                    c.arc(x, y, z, 0, 7);
                else {
                    c.moveTo(x, y - z);
                    c.lineTo(x + z, y);
                    c.lineTo(x, y + z);
                    c.lineTo(x - z, y);
                    c.closePath();
                }
                if (t.lvl)
                    c.fill();
                else
                    c.stroke();
                const n = Math.round(t.rel / 100), up = t.rel >= 0, tag = n === 0 ? '00' : `${up ? '+' : '-'}${String(Math.min(99, Math.abs(n))).padStart(2, '0')}`, ty = y + (up ? -18 : 19) * k;
                c.font = `bold ${17 * k}px ${FONT}`;
                c.textAlign = 'center';
                c.textBaseline = 'middle';
                c.fillText(tag, x, ty);
                if (Math.abs(t.vs) >= 500) {
                    const q = t.vs > 0 ? 1 : -1, ax = x + 16 * k;
                    c.beginPath();
                    c.moveTo(ax, y + 8 * k * q);
                    c.lineTo(ax, y - 6 * k * q);
                    c.stroke();
                    c.beginPath();
                    c.moveTo(ax - 4 * k, y - 4 * k * q);
                    c.lineTo(ax, y - 11 * k * q);
                    c.lineTo(ax + 4 * k, y - 4 * k * q);
                    c.closePath();
                    c.fill();
                }
            }
            c.restore();
        }
    }

    /** The unit named in the gauge URL (?unit=EADI&side=1), see tools/cockpit-layout.mjs. */
    function createUnit(name, side, sim, db) {
        switch (name) {
            case 'EADI': return new Eadi(sim, side);
            case 'EHSI': return new Ehsi(sim, side);
            case 'MFD': return new Mfd(sim);
            case 'ENG': return new Dials(sim, ENGINE);
            case 'FUEL': return new Dials(sim, FUEL);
            case 'RAD': return new Radios(sim);
            case 'FMC': return new Fmc(sim, db);
            case 'AUX': return new Aux(sim);
            case 'OVH': return new Overhead(sim);
            case 'ASI': return new Asi(sim, side);
            case 'ALT': return new Alt(sim, side);
            case 'VSI': return new VsiTa(sim, side);
            case 'AP': return new ApPanel(sim);
            case 'DCP': return new Dcp(sim, side);
            case 'WXP': return new Wxp(sim);
            default: return { draw: (ctx, w, h) => { ctx.fillStyle = '#300'; ctx.fillRect(0, 0, w, h); } };
        }
    }

    /**
     * The one cockpit page: [x, y, w, h] in pixels of every screen on it (w, h = the unit's own page, tools/cockpit-layout.mjs). One [VCockpit] for all of them, since
     * with 21 the sim kept only the first one refreshing (0.8.0 to 0.8.6). Valid JSON after the "=": tools/lib/page.mjs reads this file.
     */
    const PAGEMAP = {
        "OVH": [0, 0, 1024, 1200], "AUX": [1032, 0, 1024, 1024], "WXP": [1032, 1032, 768, 160],
        "EADI1": [0, 1208, 512, 400], "EHSI1": [520, 1208, 512, 400], "EADI2": [1040, 1208, 512, 400], "EHSI2": [1560, 1208, 512, 400],
        "ENG": [0, 1616, 416, 1024], "MFD": [424, 1616, 512, 400], "FMC": [944, 1616, 512, 372], "RAD": [1464, 1616, 512, 336],
        "AP": [424, 2024, 512, 192], "DCP1": [944, 2024, 240, 96], "DCP2": [1192, 2024, 240, 96],
        "ASI1": [424, 2224, 256, 256], "ALT1": [688, 2224, 256, 256], "VSI1": [1648, 2024, 356, 356], "FUEL": [1216, 2224, 424, 424],
        "ASI2": [424, 2488, 256, 256], "ALT2": [688, 2488, 256, 256], "VSI2": [1648, 2388, 356, 356]
    };

    /** Milliseconds between redraws of each kind of screen. The attitude needs to be smooth; the rest saves time for it. */
    const PERIOD = { EADI: 33, EHSI: 50, MFD: 66, ASI: 50, ALT: 50, VSI: 50, AUX: 66, ENG: 100, FUEL: 200, RAD: 150, AP: 150, WXP: 5000, DCP: 5000, FMC: 100, OVH: 200 };
    const aircraft = withFailures(realSim);
    /** One screen of the cockpit: a canvas at its place on the page, its unit, and its own errors. */
    class Screen {
        constructor(root, id, rect) {
            var _a, _b, _c, _d;
            this.id = id;
            this.last = 0;
            this.err = '';
            this.errors = 0;
            this.flip = false;
            const [x, y, w, h] = rect;
            this.w = w;
            this.h = h;
            const name = id.replace(/\d$/, ''), canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            this.radar = name === 'EHSI' || name === 'MFD' ? new RadarImage(root, `EMB120_WXR_${id}`, x, y, w, h) : null;
            canvas.style.position = 'absolute';
            canvas.style.left = `${x}px`;
            canvas.style.top = `${y}px`;
            canvas.style.width = `${w}px`;
            canvas.style.height = `${h}px`;
            root.appendChild(canvas);
            this.ctx = canvas.getContext('2d');
            this.unit = createUnit(name, Number((_b = (_a = /\d$/.exec(id)) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : 0), aircraft, new SimNavDb());
            this.crt = name === 'EADI' || name === 'EHSI';
            this.period = (_d = (_c = PERIOD[name]) !== null && _c !== void 0 ? _c : this.unit.period) !== null && _d !== void 0 ? _d : 66;
            this.keyPrefix = `EMB120_${name}_`;
            const toPage = (e) => {
                const r = canvas.getBoundingClientRect();
                return [((e.clientX - r.left) / r.width) * this.w, ((e.clientY - r.top) / r.height) * this.h];
            };
            canvas.addEventListener('mousedown', (e) => { var _a, _b; try {
                const [a, b] = toPage(e);
                (_b = (_a = this.unit).click) === null || _b === void 0 ? void 0 : _b.call(_a, a, b);
                this.last = 0;
            }
            catch (err) {
                this.fail(err);
            } });
            canvas.addEventListener('wheel', (e) => { var _a, _b; try {
                const [a, b] = toPage(e);
                (_b = (_a = this.unit).wheel) === null || _b === void 0 ? void 0 : _b.call(_a, a, b, e.deltaY < 0 ? 1 : -1);
                this.last = 0;
            }
            catch (err) {
                this.fail(err);
            } });
        }
        /** How late the redraw is, in periods (>= 1 = due). */
        due(now) { return (now - this.last) / this.period; }
        draw(now) {
            var _a, _b;
            this.last = now;
            // An error never leaves this method; the message is drawn small on the screen itself, to find it in the sim.
            const c = this.ctx;
            c.save();
            setCrt(this.crt);
            try {
                this.unit.draw(c, this.w, this.h);
            }
            catch (e) {
                this.fail(e);
            }
            finally {
                setCrt(false);
                c.restore();
            }
            try {
                (_a = this.radar) === null || _a === void 0 ? void 0 : _a.update(aircraft, (_b = this.unit.wx) !== null && _b !== void 0 ? _b : null);
            }
            catch (e) {
                this.fail(e);
            }
            if (this.err) {
                c.fillStyle = '#ff3030';
                c.font = '12px monospace';
                c.textAlign = 'left';
                c.textBaseline = 'top';
                c.fillText(this.err, 4, 4);
            }
            // The sim does not repaint the cockpit texture for what is drawn on a canvas, only for a change of the page: without this the picture stays as it was
            // at loading while the script runs on (seen live on 21/12/2026). The two values look the same.
            this.flip = !this.flip;
            c.canvas.style.opacity = this.flip ? '0.999' : '1';
        }
        key(event) { var _a, _b; try {
            if (event.startsWith(this.keyPrefix)) {
                (_b = (_a = this.unit).key) === null || _b === void 0 ? void 0 : _b.call(_a, event.slice(this.keyPrefix.length));
                this.last = 0;
            }
        }
        catch (e) {
            this.fail(e);
        } }
        fail(e) {
            var _a;
            this.err = String((_a = e === null || e === void 0 ? void 0 : e.message) !== null && _a !== void 0 ? _a : e).slice(0, 60);
            try {
                this.ctx.setTransform(1, 0, 0, 1, 0, 0);
            }
            catch (_e) { /* nothing */ }
            if (this.errors++ < 3)
                console.error(`EMB120 ${this.id}`, e);
        }
    }
    /**
     * Every EFIS-85 tube, analog dial and touch panel of the EMB-120 on ONE page (units/pagemap.ts): the models map each screen to its rectangle of it. Until
     * 0.8.6 each screen was a [VCockpit] of its own, 21 of them, and in the sim only the first one went on refreshing.
     */
    class CockpitPage {
        constructor(instrument) {
            this.instrument = instrument;
            const root = instrument.querySelector('#EMB120Root');
            root.style.position = 'relative';
            this.screens = Object.entries(PAGEMAP).map(([id, rect]) => new Screen(root, id, rect));
            // A floor of 10 Hz, should the sim slow Update down: the overhead screen also runs the aircraft's systems.
            window.setInterval(() => this.tick(), 100);
        }
        Update() { this.tick(); }
        /** Redraws what is due, the latest first, within a share of the frame; at least four, so none starves at a low refresh rate. */
        tick() {
            const now = Date.now(), due = this.screens.filter((s) => s.due(now) >= 1).sort((a, b) => b.due(now) - a.due(now));
            for (let i = 0; i < due.length && (i < 4 || Date.now() - now < 12); i++)
                due[i].draw(now);
        }
        /** H events of the cockpit's hardware keys. */
        onInteractionEvent(args) { var _a; if ((_a = args[0]) === null || _a === void 0 ? void 0 : _a.startsWith('EMB120_'))
            this.screens.forEach((s) => s.key(args[0])); }
        onFlightStart() { }
        onGameStateChanged() { }
        onSoundEnd() { }
    }
    class EMB120Efis85 extends msfsSdk.FsBaseInstrument {
        get templateID() { return 'EMB120_EFIS85'; }
        get isInteractive() { return true; }
        constructInstrument() { return new CockpitPage(this); }
    }
    registerInstrument('emb120-efis85', EMB120Efis85);

})(msfssdk);
