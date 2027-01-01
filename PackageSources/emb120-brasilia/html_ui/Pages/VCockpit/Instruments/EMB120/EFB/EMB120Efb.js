(function (msfsSdk) {
    'use strict';

    /**
     * Failures set from the tablet. One variable each, L:EMB120_FAIL_<id>, with a bit per side (1 left / green / first, 2 right / blue / second, 4 third); OverheadSys runs FailSys and
     * clears them all at load. Most act on what the units read: `withFailures` stands between them and the sim, so gauge, light, voice and logic agree. The rest are the few places that ask
     * `failing` (overhead-sys.ts, autoflight.ts, nav.ts, aux-page.ts) and the keys sent here. Rates, times and what ends a failure are ours [EST].
     */
    const L$1 = (id) => `L:EMB120_${id}`;
    const failVar = (id) => `EMB120_FAIL_${id}`;
    const failing = (s, id, bit = 1) => (Math.round(s.get('L:' + failVar(id), 'number')) & bit) !== 0;
    const OVER = new Map();
    const over = (name, id, bit, value) => { var _a; OVER.set(name, [...((_a = OVER.get(name)) !== null && _a !== void 0 ? _a : []), [id, bit, typeof value === 'number' ? () => value : value]]); };
    const lever = (s, i) => s.get(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, 'percent'), cond = (s, i) => s.get(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, 'percent');
    const wave = (s, secs) => Math.sin((s.now() / 1000 / secs) * 2 * Math.PI);
    for (const i of [1, 2]) {
        // a light, with its voice where it has one
        for (const [id, v] of [['BLEED_OVHT', 'BLEED_OVHT'], ['PACK', 'PACK_FAIL'], ['DUCT_LEAK', 'DUCT_LEAK'], ['DUCT_OVHT', 'DUCT_OVHT'], ['FILTER', 'FUEL_FILT'], ['WS_OVHT', 'WSH_OVHT'], ['WS_HEAT', 'WSH_FAIL'], ['EEC', 'EEC_FAULT'], ['AHRS', 'AHRS_FAIL']])
            over(L$1(`${v}_${i}`), id, i, 1);
        over(L$1(`HYD${i}_FILT`), 'HYD_FILT', i, 1);
        over(L$1(`HYD${i}_OVHT`), 'HYD_OVHT', i, 1);
        over(L$1(`PROP${i}_DEICE_FAIL`), 'PROP_ICE', i, 1);
        over(L$1(`RUD${i}_INOP`), 'RUDDER', i, 1);
        // a switch as its system sees it with the box behind it dead
        over(L$1(`SW_BLD${i}`), 'BLEED', i, 0);
        over(L$1(`SW_INV${i}`), 'INVERTER', i, 0);
        over(L$1(`SW_AOA${i}`), 'AOA', i, 0);
        over(L$1(`SW_PIT${i}`), 'PITOT', i, 0);
        over(L$1(`SW_INL${i}`), 'INLET', i, 0);
        over(L$1(`SW_STLS${i}`), 'STALL_SYS', i, 1);
        over(L$1(i === 1 ? 'SW_ASK_O' : 'SW_ASK_I'), 'ANTISKID', i, 0);
        over(L$1(`GEN${i}_TRIP`), 'GEN', i, 1);
        over(L$1(`GEN${i}_TRIP`), 'ALL_GENS', 1, 1);
        over(L$1(`GEN${i}_TRIP`), i === 1 ? 'SHORT_DC1' : 'SHORT_DC2', 1, 1);
        over(L$1(`AUXG${i}_TRIP`), 'AUX_GEN', i, 1);
        over(L$1(`AUXG${i}_TRIP`), 'ALL_GENS', 1, 1);
        // the engine as its gauges show it
        over(`ENG ON FIRE:${i}`, 'FIRE', i, 1);
        over(`ENG ON FIRE:${i}`, 'FIRE_GND', i, 1);
        over(`GENERAL ENG OIL PRESSURE:${i}`, 'OIL_LOW', i, (_s, v) => Math.min(v, 28));
        over(`GENERAL ENG OIL TEMPERATURE:${i}`, 'OIL_HOT', i, (s) => (lever(s, i) < 5 ? 112 : 134));
        over(`PROP RPM:${i}`, 'OVERSPEED', i, (s, v) => (cond(s, i) < 3 ? v : v * (1.02 + 0.13 * Math.max(0, Math.min(1, lever(s, i) / 60)))));
        over(L$1(`BETA_${i}`), 'BETA', i, (s, v) => (cond(s, i) > 3 ? 1 : v));
        over(`PROP RPM:${i}`, 'BETA', i, (s, v) => (cond(s, i) > 3 ? v * (1.04 + 0.03 * wave(s, 3)) : v));
        over(`TURB ENG N1:${i}`, 'FUEL_CTL', i, (s, v) => (v > 55 ? v + 1.8 * wave(s, 4) : v));
        over(`TURB ENG ITT:${i}`, 'FUEL_CTL', i, (s, v) => (v > 300 ? v + 30 * wave(s, 4) : v));
        over(`TURB ENG MAX TORQUE PERCENT:${i}`, 'FUEL_CTL', i, (s, v) => (v > 5 ? Math.max(1, v + 7 * wave(s, 4)) : v));
        over(`FUELSYSTEM LINE FUEL PRESSURE:${i === 1 ? 14 : 16}`, 'FUEL_LOW', i, 0);
        over(L$1(`FUEL_PSI_${i}`), 'FUEL_LOW', i, (_s, v) => (v > 15 ? v : 4));
        // hydraulic fluid: at 10 % nothing pumps, LOW LEVEL comes on at 18.6 %
        const res = `HYDRAULIC RESERVOIR PERCENT:${i}`;
        over(res, i === 1 ? 'GREEN' : 'BLUE', 1, 5);
        over(res, 'HYD_BOTH', 1, 5);
        over(res, 'HYD_LEVEL', i, 14);
    }
    over(L$1('SW_PITX'), 'PITOT', 4, 0);
    over(L$1('SW_SLIP'), 'SLIP', 1, 0);
    over(L$1('SW_TAT'), 'TAT', 1, 0);
    over('APU ON FIRE DETECTED', 'APU_FIRE', 1, 1);
    over(L$1('APU_DUCT_LEAK'), 'APU_LEAK', 1, 1);
    over(L$1('APU_OVHT'), 'APU_OIL_HOT', 1, 1);
    over(L$1('APU_EGT'), 'APU_EGT', 1, 745);
    over(L$1('APU_OIL_FAIL'), 'APU_OIL', 1, 1);
    over(L$1('APU_FUEL_FAIL'), 'APU_FUEL', 1, 1);
    over('APU GENERATOR SWITCH:1', 'APU_GEN', 1, 0);
    over(L$1('EBAY_OVHT'), 'EBAY', 1, 1);
    over(L$1('EFIS_OVHT'), 'EFIS_HOT', 1, 1);
    over(L$1('ATT_FAIL'), 'ATTITUDE', 1, 1);
    over(L$1('XDATA_FAIL'), 'XDATA', 1, 1);
    over(L$1('ADC_FAIL'), 'ADC', 1, 1);
    for (const id of ['CABIN', 'AIR', 'ELEC', 'BAG', 'TOILET'])
        for (const b of [1, 2])
            over(L$1('SMOKE_DET'), 'SMOKE_' + id, b, 1);
    for (const b of [1, 2])
        over(L$1('TRIM_FAIL'), 'TRIM_RUN', b, 1);
    over(L$1('FLP_CTL_FAULT'), 'FLAP_CTL', 1, 1);
    over(L$1('FLP_DISAGREE'), 'FLAP_DIS', 1, 1);
    over('TRAILING EDGE FLAPS RIGHT ANGLE', 'FLAP_ASYM', 1, (_s, v) => (v > 9 ? v - 9 : v + 9));
    over(L$1('RUD_OVB'), 'OVERBOOST', 1, 1);
    over(L$1('RUD_SPD_SW'), 'RUD_SPEED', 1, 1);
    over(L$1('STEER_FAIL'), 'STEER', 1, 1);
    over(L$1('HYD_RES_PSI'), 'HYD_AIR', 1, 8);
    over('GEAR LEFT POSITION', 'GEAR_IND', 1, 60);
    over('INTERACTIVE POINT OPEN:0', 'DOOR', 1, 5);
    over('INTERACTIVE POINT OPEN:1', 'DOOR', 2, 5);
    over(L$1('FUEL_HATCH'), 'DOOR', 4, 1);
    /** The sim as the aircraft's units see it, with the failures of the moment. `raw` is the one behind it. */
    const withFailures = (raw) => (Object.assign(Object.assign({}, raw), { raw, get: (name, unit) => { const v = raw.get(name, unit), o = OVER.get(name); if (o)
            for (const [id, bit, f] of o)
                if (failing(raw, id, bit))
                    return f(raw, v); return v; } }));
    const on$2 = (s, n) => s.get(n, 'bool') > 0;
    /** What the bottle does: only with its handle pulled. False = not pulled, or already empty. */
    function discharge(s, k, i) {
        if (s.get(L$1('AGENT_' + k), 'number') > 0 || (k !== 'BAG' && !on$2(s, L$1('FIRE_HANDLE_' + i))))
            return false;
        s.setL('EMB120_AGENT_' + k, i);
        return true;
    }
    /** Breakers that may trip by themselves in CB_TRIP: each is missed at once, and none is needed to keep flying. */
    const TRIPS = ['A33', 'H21', 'F16', 'B34', 'A9', 'B12', 'C21', 'B10'];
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
    const clearFailures = (s) => { for (const id of FAIL_IDS)
        if (s.get('L:' + failVar(id), 'number'))
            s.setL(failVar(id), 0); };

    const heard = [];
    let air$2 = null, airReady = false, heardReady = false;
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
            if (!air$2 && g.RegisterViewListener)
                air$2 = g.RegisterViewListener('JS_LISTENER_AIR_TRAFFIC', () => { airReady = true; });
            return air$2 && airReady ? Promise.race([air$2.call('GET_AIR_TRAFFIC'), new Promise((r) => { setTimeout(() => r(null), 1000); })]) : Promise.resolve(null);
        },
        now: () => Date.now(),
    };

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

    /** Circuit breakers of the overhead (tools/breakers.mjs). Name = row + column, 'G22'. L:EMB120_CB_<name> = 1 when pulled. */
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
     * Letters as the EFIS tubes write them: strokes of one width on a grid 4 wide and 6 high with cut corners.
     * Each letter: strokes apart by a space, points as two digits (x from the left, y from the bottom). Letters without strokes here fall back to the font.
     */
    const G$1 = {
        A: '00 04 26 44 40|02 42', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 44 42 20 00', E: '46 06 00 40|03 33', F: '46 06 00|03 33', G: '45 36 16 05 01 10 30 41 43 23', H: '00 06|40 46|03 43',
        I: '10 30|20 26|16 36', J: '46 41 30 10 01', K: '00 06|46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10', P: '00 06 36 45 44 33 03', Q: '10 01 05 16 36 45 41 30 10|22 40', R: '00 06 36 45 44 33 03|23 40',
        S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46|26 20', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46|06 40', Y: '06 23 46|23 20', Z: '06 46 00 40',
        0: '10 01 05 16 36 45 41 30 10', 1: '15 26 20|10 30', 2: '05 16 36 45 44 00 40', 3: '05 16 36 45 44 33 13|33 42 41 30 10 01', 4: '30 36 02 42', 5: '46 06 03 33 42 41 30 10 01', 6: '45 36 16 05 01 10 30 41 42 33 03', 7: '06 46 10', 8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33', 9: '01 10 30 41 45 36 16 05 04 13 43',
        '-': '03 43', '+': '03 43|21 25', '.': '20 21', '/': '00 46', ':': '21 22|24 25', '\u00b0': '14 15 25 24 14', ' ': '',
    };
    for (const k of Object.keys(G$1))
        G$1[k].split('|').filter(Boolean).map((s) => s.split(' ').map((q) => [Number(q[0]), Number(q[1])]));

    /** PW118 real torque %: prefers TURB ENG MAX TORQUE PERCENT:i, falling back to ENG TORQUE:i / 7272 lb.ft. */
    function readTorquePct(s, i) {
        const pct = s.get(`TURB ENG MAX TORQUE PERCENT:${i}`, 'percent');
        if (pct > 0.5)
            return pct;
        const ftlb = s.get(`ENG TORQUE:${i}`, 'foot pounds');
        return ftlb > 0 ? (ftlb / 7272) * 100 : pct;
    }

    /**
     * Figures of the EMB-120ER (PW118) for the tablet's tables and calculators. Weights in kilograms and distances in metres unless said otherwise.
     * No table exists here for takeoff torque, wind, slope or wet runway: the tablet leaves those to the pilot and says so.
     */
    const KG = 2.204623;
    /** Structural limits. */
    const LIMIT = { mzfw: 10900, mtow: 11990, mlw: 11700, fuel: 2600, bagRear: 550};
    /** V1, VR and V2, KIAS: flap 15, balanced field, bleed off, EEC on, set power on the brakes. Per pressure altitude, four temperatures, each with a column per weight; null = none. */
    const VSPD = {
        kg: [8000, 9000, 10000, 11000, 12000], alt: [0, 2000, 4000, 6000, 8000, 10000],
        rows: [
            [[-54, [[107, 113, 132], [106, 112, 128], [106, 112, 124], [107, 112, 121], [109, 112, 118]]], [-11, [[102, 109, 125], [101, 108, 120], [102, 108, 117], [104, 108, 114], [113, 115, 118]]], [30, [[97, 105, 118], [98, 105, 114], [100, 105, 111], [107, 110, 113], [116, 118, 118]]], [50, [[92, 96, 102], [97, 99, 102], [108, 109, 108], [115, 115, 116], [122, 122, 118]]]],
            [[-54, [[105, 111, 129], [105, 111, 125], [104, 111, 121], [106, 111, 119], [110, 113, 118]]], [-17, [[100, 107, 122], [100, 107, 119], [102, 107, 115], [104, 108, 113], [114, 116, 118]]], [22, [[95, 104, 116], [97, 103, 112], [100, 103, 109], [108, 111, 113], [117, 119, 118]]], [46, [[91, 94, 99], [99, 101, 102], [108, 108, 108], [117, 117, 113], [124, 124, 118]]]],
            [[-54, [[103, 110, 126], [103, 109, 122], [103, 109, 119], [105, 109, 116], [112, 114, 118]]], [-20, [[99, 106, 120], [98, 106, 116], [101, 106, 113], [106, 109, 113], [115, 117, 118]]], [15, [[94, 102, 113], [97, 102, 110], [100, 103, 108], [109, 112, 113], [118, 119, 118]]], [42, [[90, 93, 96], [101, 102, 102], [110, 110, 108], [119, 119, 113], [125, 125, 118]]]],
            [[-54, [[101, 108, 123], [100, 107, 119], [102, 107, 116], [104, 107, 113], [114, 116, 118]]], [-24, [[96, 105, 118], [98, 105, 114], [100, 105, 111], [107, 110, 113], [116, 118, 118]]], [8, [[93, 101, 111], [96, 101, 108], [101, 104, 108], [110, 112, 113], [119, 119, 118]]], [38, [[92, 95, 96], [104, 104, 102], [112, 112, 108], [121, 121, 113], [127, 127, 128]]]],
            [[-54, [[98, 106, 120], [98, 106, 116], [101, 106, 113], [106, 109, 113], [115, 117, 118]]], [-27, [[97, 103, 115], [97, 103, 112], [99, 103, 109], [108, 111, 113], [117, 119, 118]]], [0, [[93, 99, 108], [95, 99, 105], [102, 105, 108], [111, 113, 113], [120, 120, 118]]], [34, [[94, 96, 96], [105, 105, 102], [114, 114, 108], [122, 122, 113], [129, 129, 128]]]],
            [[-54, [[97, 104, 117], [100, 104, 113], [102, 104, 110], [108, 110, 113], [116, 118, 118]]], [-6, [[94, 98, 105], [96, 98, 102], [105, 106, 108], [112, 114, 113], [121, 121, 118]]], [10, [[91, 94, 98], [100, 101, 102], [109, 109, 108], [118, 118, 113], [125, 125, 118]]], [30, [[97, 98, 96], [106, 106, 102], [115, 115, 103], null, null]]],
        ],
    };
    /** Final segment climb speed and landing reference speeds by weight, KIAS. */
    const VREF$1 = { kg: [8000, 8500, 9000, 9500, 10000, 10500, 11000, 11500, 12000], vfs: [125, 128, 132, 135, 138, 140, 143, 146, 150], f25: [105, 107, 110, 113, 115, 118, 121, 124, 127], f45: [97, 99, 102, 105, 107, 110, 112, 115, 117] };
    /** Takeoff field length, flap 15, dry paved level runway, no wind, bleed off, EEC on. Rows: pressure altitude; columns: 8,250 to 12,000 kg every 250. */
    const TKOF = {
        kg0: 8250, step: 250, alt: [0, 2000, 4000, 6000, 8000],
        isa: [
            [1003, 1016, 1034, 1052, 1075, 1097, 1123, 1148, 1185, 1227, 1269, 1312, 1366, 1442, 1532, 1645],
            [1043, 1057, 1075, 1093, 1116, 1141, 1173, 1210, 1256, 1308, 1364, 1436, 1507, 1600, 1716, 1850],
            [1102, 1112, 1128, 1149, 1174, 1201, 1240, 1287, 1338, 1401, 1482, 1566, 1671, 1792, 1924, 2108],
            [1139, 1153, 1176, 1204, 1235, 1266, 1309, 1363, 1435, 1503, 1596, 1685, 1805, 1902, 2076, 2222],
            [1256, 1276, 1311, 1345, 1379, 1423, 1500, 1558, 1658, 1739, 1850, 1934, 2065, 2164, 2346, 2522],
        ],
        isa15: [
            [1031, 1046, 1064, 1083, 1106, 1131, 1161, 1195, 1240, 1289, 1341, 1402, 1478, 1551, 1672, 1832],
            [1093, 1103, 1119, 1140, 1167, 1192, 1230, 1278, 1331, 1393, 1477, 1560, 1665, 1793, 1935, 2112],
            [1145, 1158, 1179, 1206, 1238, 1269, 1310, 1365, 1439, 1505, 1597, 1682, 1805, 1898, 2064, 2245],
            [1218, 1243, 1277, 1313, 1356, 1406, 1477, 1547, 1645, 1727, 1836, 1914, 2055, 2172, 2339, 2525],
            [1292, 1334, 1383, 1457, 1521, 1609, 1695, 1807, 1890, 1989, 2091, 2206, 2331, 2509, 2703, 2822],
        ],
    };
    /** Takeoff weight limited by the climb, flap 15, bleed off, EEC on: [outside temperature, kg] for each pressure altitude, up to ISA + 35. */
    const CLIMB = [
        { alt: 0, pts: [[15.1, 12431], [33.2, 12285], [50, 10203]] },
        { alt: 2000, pts: [[11.25, 12307], [25.05, 12178], [45, 9941]] },
        { alt: 4000, pts: [[7.1, 12169], [17, 12036], [42.3, 9541]] },
        { alt: 6000, pts: [[3, 12006], [9, 11916], [37.1, 9125]] },
        { alt: 8000, pts: [[-1, 11676], [1.05, 11641], [33.1, 8691]] },
    ];
    /** Landing field length, flap 45, dry level runway, no wind, ISA: metres at 8,000 and at 12,000 kg. */
    const LAND = { alt: [0, 2000, 4000, 6000, 8000, 10000], kg: [8000, 12000], m: [[1067, 1403], [1111, 1471], [1160, 1537], [1212, 1609], [1269, 1682], [1382, 1834]] };
    /** Payload against range at FL250, ISA, reserves for 100 NM and 45 minutes, for an aircraft of 7,628 kg empty and equipped. */
    const RANGE = {
        bow: 7628, maxPayload: 3272,
        fast: [[308, 3272], [1382, 1780], [1452, 0]],
        long: [[322, 3272], [1517, 1778], [1745, 0]],
        /** Takeoff weight lines at maximum cruise speed: kg, then two points (range, payload). */
        tow: [
            [9000, 0, 775, 612, 0], [9250, 0, 1022, 787, 0], [9500, 0, 1272, 962, 0], [9750, 0, 1524, 1130, 0], [10000, 0, 1770, 1305, 0], [10250, 0, 2022, 1452, 30],
            [10500, 0, 2270, 1440, 310], [10750, 0, 2520, 1430, 540], [11000, 0, 2770, 1418, 800], [11250, 0, 3025, 1407, 1055], [11500, 0, 3268, 1400, 1300],
            [11750, 150, 3272, 1388, 1545], [11990, 308, 3272, 1382, 1780],
        ],
    };
    /** Balance: arms in feet from the datum, as in flight_model.cfg; envelope in % MAC and pounds. */
    const BALANCE = {
        macLe: 314.45, mac: 78.74, emptyLb: 15823, emptyArm: 27.71,
        /** Payload stations of the sim, 1-based: pilot, copilot, attendant, rows 1-3, 4-7, 8-10, rear and front baggage. */
        arm: [12, 12, 13.9, 20.59, 28.34, 36.08, 43.59, 12.26], fuelArm: 28.17, paxLb: 170, crewLb: [190, 190, 150],
        ground: [[6, 14330], [6, 18297], [18.2, 24030], [21.9, 25794], [23.3, 26433], [42, 26433], [42, 15873]],
        /** Wider limits in flight, drawn only as far as they are known: forward and aft. */
        flight: [[[4, 14330], [4, 18297], [13.4, 22707], [19.5, 25353]], [[43.5, 25353], [44, 22707], [44, 15873]]],
    };
    /** Turning radii on the ground, metres, by nose wheel angle: nose, nose wheel, outer gear, inner gear, outer wing tip, inner wing tip, tail. */
    const TURN = {
        deg: [30, 35, 40, 45, 50],
        r: [[15.24, 14.16, 15.66, 8.52, 21.99, 2.28, 18.96], [13.59, 12.37, 13.54, 6.39, 19.87, 0.63, 17.27], [12.42, 11.06, 11.89, 4.75, 18.22, 1.69, 16.02],
            [11.55, 10.08, 10.55, 3.41, 16.88, 2.98, 15.06], [10.9, 9.32, 9.43, 2.29, 15.76, 4.08, 14.3]],
        pavement180: 18.85,
    };
    const SIZE = { length: 20, span: 19.78, height: 6.35};
    /** Fuel sticks under each wing, 1 (root) to 4 (tip): litres in that wing at reading 0.1, litres for each unit more, highest reading. */
    const STICK = [[233, 41.7, 9.5], [505, 39.19, 7.5], [724, 49.22, 6.5], [971, 51.67, 5.5]];
    const DIALS = [
        { id: 'trq', pt: 'Torque', en: 'Torque', unit: '%', min: 0, max: 120, bands: [[0, 100, 'ok'], [100, 110, 'warn'], [110, 120, 'bad']] },
        { id: 't6', pt: 'T6', en: 'T6', unit: '\u00b0C', min: 0, max: 1000, bands: [[400, 800, 'ok'], [800, 816, 'warn'], [816, 1000, 'bad']] },
        { id: 'nh', pt: 'NH e NL', en: 'NH and NL', unit: '%', min: 0, max: 110, bands: [[62, 100, 'ok'], [100, 110, 'bad']] },
        { id: 'np', pt: 'Np, h\u00e9lice', en: 'Np, propeller', unit: '%', min: 0, max: 110, bands: [[50, 100, 'ok'], [100, 110, 'bad']], notePt: '100 % = 1.300 rpm', noteEn: '100 % = 1,300 rpm' },
        { id: 'oilp', pt: 'Press\u00e3o do \u00f3leo', en: 'Oil pressure', unit: 'psi', min: 0, max: 100, bands: [[0, 40, 'bad'], [40, 55, 'warn'], [55, 65, 'ok'], [65, 70, 'warn'], [70, 100, 'bad']] },
        { id: 'oilt', pt: 'Temperatura do \u00f3leo', en: 'Oil temperature', unit: '\u00b0C', min: -60, max: 140, bands: [[-60, -40, 'bad'], [-40, 45, 'warn'], [45, 100, 'ok'], [100, 115, 'warn'], [115, 140, 'bad']] },
        { id: 'hyd', pt: 'Hidr\u00e1ulico', en: 'Hydraulics', unit: 'psi', min: 0, max: 4000, bands: [[0, 1000, 'bad'], [1000, 2700, 'warn'], [2700, 3100, 'ok'], [3100, 3800, 'warn'], [3800, 4000, 'bad']] },
        { id: 'apur', pt: 'APU, rota\u00e7\u00e3o', en: 'APU speed', unit: '%', min: 0, max: 120, bands: [[96, 104, 'ok'], [104, 110, 'warn'], [110, 120, 'bad']] },
        { id: 'apue', pt: 'APU, EGT', en: 'APU EGT', unit: '\u00b0C', min: 0, max: 900, bands: [[0, 680, 'ok'], [680, 732, 'warn'], [732, 900, 'bad']] },
    ];
    /** Service points: metres from the nose, from the centre line and above the ground. */
    const SERVICE = [
        { pt: 'Fonte externa', en: 'External power', x: 2.3, side: 1.0, left: true, h: 1.6, notePt: '28 V, 300 a 1.500 A', noteEn: '28 V, 300 to 1,500 A' },
        { pt: 'Oxig\u00eanio', en: 'Oxygen', x: 4.0, side: 0.8, left: false, h: 1.5, notePt: 'carga 1.850 psi', noteEn: 'charge 1,850 psi' },
        { pt: 'Toalete dianteiro', en: 'Forward toilet', x: 4.6, side: 0.7, left: false, h: 1.3, notePt: '', noteEn: '' },
        { pt: '\u00d3leo dos motores', en: 'Engine oil', x: 6.9, side: 3.0, left: false, h: 1.8, notePt: 'tanque de 8,9 l', noteEn: '8.9 l tank' },
        { pt: 'Combust\u00edvel, press\u00e3o', en: 'Pressure refuelling', x: 8.4, side: 4.3, left: false, h: 1.5, notePt: '35 a 50 psi', noteEn: '35 to 50 psi' },
        { pt: 'Combust\u00edvel, por cima', en: 'Overwing refuelling', x: 8.6, side: 8.4, left: true, h: 2.1, notePt: 'um bocal por asa', noteEn: 'one filler each wing' },
        { pt: 'Ar condicionado', en: 'Air conditioning', x: 10.8, side: 0.3, left: false, h: 1.1, notePt: 'at\u00e9 40 kg/min', noteEn: 'up to 40 kg/min' },
        { pt: 'Toalete traseiro', en: 'Aft toilet', x: 12.7, side: 0.4, left: false, h: 1.2, notePt: '', noteEn: '' },
    ];
    /** Minutes of a turnaround and of a stop on the way: name, start, length in each. */
    const TURNAROUND = [
        { pt: 'Desembarque', en: 'Deplane', full: [0, 2], stop: [0, 1] },
        { pt: 'Descarregar bagagem', en: 'Unload bags', full: [0, 3], stop: [0, 2] },
        { pt: 'Limpeza e galley', en: 'Cabin and galley', full: [2, 5], stop: [1, 3] },
        { pt: 'Carregar bagagem', en: 'Load bags', full: [3, 3], stop: [2, 2] },
        { pt: 'Combust\u00edvel', en: 'Fuel', full: [2, 4], stop: [1, 2] },
        { pt: 'Toalete', en: 'Toilet', full: [2, 6], stop: [0, 0] },
        { pt: 'Embarque', en: 'Board', full: [7, 2], stop: [4, 1] },
    ];

    /** Straight line between points; the ends hold beyond the table. */
    function lerp(xs, ys, x) {
        if (x <= xs[0])
            return ys[0];
        for (let i = 1; i < xs.length; i++)
            if (x <= xs[i])
                return ys[i - 1] + ((ys[i] - ys[i - 1]) * (x - xs[i - 1])) / (xs[i] - xs[i - 1]);
        return ys[ys.length - 1];
    }
    const along = (pts, x) => lerp(pts.map((p) => p[0]), pts.map((p) => p[1]), x);
    const isaTemp = (ft) => 15 - 1.98 * (ft / 1000);
    /** Pressure altitude of a field, 27 ft to the hectopascal. */
    const pressureAlt = (elevFt, qnh) => elevFt + (1013.25 - qnh) * 27;
    /** Takeoff field length, metres. Colder than ISA and below sea level count as ISA and sea level, so the answer errs on the long side. */
    function takeoffRunway(kg, pa, oat) {
        const dev = Math.max(0, oat - isaTemp(Math.max(0, pa)));
        if (pa > 8000)
            return { off: 'alt' };
        if (dev > 15.5)
            return { off: 'temp' };
        if (kg > 12000)
            return { off: 'weight' };
        const w = TKOF.isa[0].map((_, i) => TKOF.kg0 + i * TKOF.step), row = (t) => lerp(TKOF.alt, t.map((r) => lerp(w, r, kg)), pa);
        const a = row(TKOF.isa), b = row(TKOF.isa15);
        return { v: a + (b - a) * Math.min(1, dev / 15) };
    }
    /** V1, VR and V2 for flap 15, whole knots. Beyond the climb limit the table goes on for a while, only to read between its columns: the caller warns about the weight. */
    function vTakeoff(kg, pa, oat) {
        const p = Math.max(0, pa), k = VSPD.alt.findIndex((a, i) => i > 0 && p <= a);
        if (k < 0)
            return { off: 'alt' };
        if (kg > 12000)
            return { off: 'weight' };
        const hottest = lerp(VSPD.alt, VSPD.rows.map((r) => r[r.length - 1][0]), p);
        if (oat > hottest)
            return { off: 'temp' };
        // the temperature lines of two altitudes differ, so each altitude is read at the same place between its own lines
        const temps = VSPD.rows[0].map((_, j) => lerp(VSPD.alt, VSPD.rows.map((r) => r[j][0]), p)), place = lerp(temps, temps.map((_, j) => j), oat);
        const at = (alt, n) => { const j = Math.min(Math.floor(place), 2), one = (q) => lerp(VSPD.kg, VSPD.rows[alt][q][1].map((v) => (v ? v[n] : NaN)), kg), f = place - j, a = f < 1 ? one(j) : 0, b = f > 0 ? one(j + 1) : 0; return a * (1 - f) + b * f; };
        const w = (p - VSPD.alt[k - 1]) / 2000, get = (n) => Math.round((w < 1 ? at(k - 1, n) * (1 - w) : 0) + (w > 0 ? at(k, n) * w : 0)), v = { v1: get(0), vr: get(1), v2: get(2) };
        return isFinite(v.v1 + v.vr + v.v2) ? v : { off: 'weight' };
    }
    /** Flap 0 climb speed and the reference speeds of flap 25 and 45, whole knots. */
    const vByWeight = (kg) => { const g = (y) => Math.round(lerp(VREF$1.kg, y, kg)); return { vfs: g(VREF$1.vfs), vref25: g(VREF$1.f25), vref: g(VREF$1.f45) }; };
    /** Heaviest takeoff the climb allows, kg. */
    function climbLimit(pa, oat) {
        if (pa > 8000)
            return { off: 'alt' };
        const p = Math.max(0, pa), dev = oat - isaTemp(p);
        if (dev > 35.5)
            return { off: 'temp' };
        // compared at the same distance from ISA, since the lines of two altitudes bend at different temperatures
        return { v: lerp(CLIMB.map((c) => c.alt), CLIMB.map((c) => along(c.pts, isaTemp(c.alt) + dev)), p) };
    }
    /** Landing field length, metres; the table is for ISA only. */
    function landingRunway(kg, pa) {
        if (pa > 10000)
            return { off: 'alt' };
        if (kg > 12000)
            return { off: 'weight' };
        return { v: lerp(LAND.alt, LAND.m.map((r) => lerp(LAND.kg, r, kg)), pa) };
    }
    /** Fuel at takeoff for a distance and payload at maximum cruise and FL250, reserves in it, kg; NaN beyond the aircraft's reach. */
    function fuelFor(nm, payload) {
        if (payload > RANGE.maxPayload || nm > along(RANGE.fast.map(([r, p]) => [-p, r]), -payload) + 0.5)
            return NaN;
        const at = RANGE.tow.map(([, r0, p0, r1, p1]) => p0 + ((p1 - p0) * (nm - r0)) / (r1 - r0)), w = RANGE.tow.map((t) => t[0]);
        let i = 1;
        while (i < at.length - 1 && at[i] < payload)
            i++;
        const tow = w[i - 1] + ((w[i] - w[i - 1]) * (payload - at[i - 1])) / (at[i] - at[i - 1]);
        return tow - RANGE.bow - payload;
    }
    /** Farthest with this payload, NM. */
    const reach = (payload, long) => { const t = long ? RANGE.long : RANGE.fast; return payload > RANGE.maxPayload ? 0 : along(t.map(([r, p]) => [-p, r]), -payload); };
    /** Distance to begin the descent: 3 NM to the thousand feet and 5 to slow down. */
    const descentNm = (fromFt, toFt) => Math.max(0, ((fromFt - toFt) / 1000) * 3 + (fromFt > toFt ? 5 : 0));
    /** Added to VREF: half the steady headwind and the whole gust. */
    const windAdd = (steady, gust) => Math.round(Math.max(0, steady) / 2 + Math.max(0, gust));
    /** Head (+) or tail (-) and cross (+ from the right) of a wind on a runway, knots. */
    function windOn(rwyDeg, dir, kt) {
        const a = ((dir - rwyDeg) * Math.PI) / 180;
        return { head: kt * Math.cos(a), cross: kt * Math.sin(a) };
    }
    /** Standard pressure, psi. */
    const isaPsi = (ft) => 14.696 * Math.pow(1 - 6.8756e-6 * ft, 5.2559);
    /** Lowest cabin altitude the pressurisation can hold (7.0 psi). */
    function cabinAlt(ft, diff = 7) {
        const p = isaPsi(ft) + diff;
        return p >= 14.696 ? 0 : (1 - Math.pow(p / 14.696, 1 / 5.2559)) / 6.8756e-6;
    }
    // ---- weight and balance, pounds and feet ----
    const macOf = (lb, moment) => ((moment / lb) * 12 - BALANCE.macLe) / BALANCE.mac * 100;
    function balance(l, taxi, trip) {
        let w = BALANCE.emptyLb, m = w * BALANCE.emptyArm;
        l.st.forEach((lb, i) => { w += lb; m += lb * BALANCE.arm[i]; });
        const tof = Math.max(0, l.fuel - taxi), lf = Math.max(0, tof - trip), cg = (f) => macOf(w + f, m + f * BALANCE.fuelArm);
        return { zfw: w, tow: w + tof, ldw: w + lf, cgZfw: cg(0), cgTow: cg(tof), cgLdw: cg(lf) };
    }
    /** Inside the envelope for takeoff and landing? */
    function cgOk(lb, mac) {
        const f = BALANCE.ground.slice(1, 5);
        return lb <= BALANCE.ground[4][1] && mac <= 42 && mac >= lerp(f.map((p) => p[1]), f.map((p) => p[0]), lb);
    }
    /** Radii at a nose wheel angle of 30 to 50 degrees. */
    const turnRadii = (deg) => TURN.r[0].map((_, i) => lerp(TURN.deg, TURN.r.map((r) => r[i]), deg));
    /** Litres in the wing from the outermost stick (1 to 4) that reads more than zero. */
    function stickLitres(stick, reading) { const [l0, k, top] = STICK[stick - 1]; return Math.round(l0 + k * (Math.max(0.1, Math.min(top, reading)) - 0.1)); }
    /** Great circle: nautical miles and the first true course. */
    function gc(a, b) {
        const r = Math.PI / 180, p = a.lat * r, q = b.lat * r, d = (b.lon - a.lon) * r, s = Math.sin((q - p) / 2) ** 2 + Math.cos(p) * Math.cos(q) * Math.sin(d / 2) ** 2;
        return { nm: 2 * 3440.065 * Math.asin(Math.min(1, Math.sqrt(s))), crs: ((Math.atan2(Math.sin(d) * Math.cos(q), Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(d)) / r) + 360) % 360 };
    }
    const kgOf = (lb) => lb / KG, lbOf = (kg) => kg * KG;

    /**
     * Items of the normal checklists that the aircraft can answer by itself: true = as asked, false = not yet. The rest gives null and is ticked by hand.
     * Items about a check done by eye or a test are left to the pilot even where a switch could be read.
     */
    const on$1 = (s, n) => s.get(n, 'bool') > 0, sw$2 = (s, id) => s.get(`L:EMB120_SW_${id}`, 'number');
    const all = (s, ids, ok) => ids.every((i) => ok(sw$2(s, i)));
    const PUMPS$1 = ['PMP_LF', 'PMP_LR', 'PMP_RF', 'PMP_RR'], flap$1 = (s) => s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees');
    const lights = (s, any) => { const l = ['LIGHT LANDING:1', 'LIGHT LANDING:2'].map((n) => on$1(s, n)); return any ? l.every(Boolean) : !l.some(Boolean); };
    const BY = {
        'PARK BRAKE|SET': (s) => on$1(s, 'BRAKE PARKING POSITION'),
        'EMERG LIGHTS|ARMED': (s) => sw$2(s, 'EMLT') === 1, 'EMERG LIGHTS|OFF': (s) => sw$2(s, 'EMLT') === 0,
        'BACKUP BATT|ON': (s) => sw$2(s, 'BKB') > 0, 'BACKUP BATT|OFF': (s) => sw$2(s, 'BKB') === 0,
        'ROTATE BCN|ON': (s) => on$1(s, 'LIGHT BEACON'), 'ROTATE BCN|OFF': (s) => !on$1(s, 'LIGHT BEACON'),
        'FUEL PUMPS|ON': (s) => all(s, PUMPS$1, (v) => v > 0),
        'RADIO MASTER|ON': (s) => sw$2(s, 'RMN') > 0, 'RADIO MASTER|OFF': (s) => sw$2(s, 'RMN') === 0,
        'DOORS/WINDOW|CLOSED': (s) => [0, 1].every((i) => s.get(`INTERACTIVE POINT OPEN:${i}`, 'percent') < 1),
        'SEAT BELTS|ON': (s) => sw$2(s, 'BELTS') > 0, 'SEAT BELTS|OFF': (s) => sw$2(s, 'BELTS') === 0,
        'AIR COND|OFF': (s) => all(s, ['PACK1', 'PACK2'], (v) => v === 0),
        'FLAPS|15': (s) => Math.abs(flap$1(s) - 15) < 1, 'FLAPS|15 SET': (s) => Math.abs(flap$1(s) - 15) < 1, 'FLAPS|0': (s) => flap$1(s) < 1, 'FLAPS|UP': (s) => flap$1(s) < 1,
        'PROP SYNC|ON': (s) => sw$2(s, 'PSYNC') > 0, 'PROP SYNC|OFF': (s) => sw$2(s, 'PSYNC') === 0,
        'EL HYD PUMPS|AUTO': (s) => all(s, ['HYD1', 'HYD2'], (v) => v === 1), 'EL HYD PUMPS|OFF': (s) => all(s, ['HYD1', 'HYD2'], (v) => v === 0),
        'AUTOFEATHER|ON': (s) => sw$2(s, 'AFTHR') > 0, 'AUTOFEATHER|OFF': (s) => sw$2(s, 'AFTHR') === 0,
        'PITOT STATIC|ON': (s) => all(s, ['PIT1', 'PIT2', 'PITX'], (v) => v > 0),
        'TRANSPONDER|ON ALT': (s) => s.get('TRANSPONDER STATE:1', 'enum') === 4,
        'ANTI-SKID|ON': (s) => all(s, ['ASK_O', 'ASK_I'], (v) => v > 0), 'ANTI-SKID|OFF': (s) => all(s, ['ASK_O', 'ASK_I'], (v) => v === 0),
        'LANDING GEAR|UP': (s) => !gearLever(s) && s.get('GEAR LEFT POSITION', 'percent') < 1,
        'LANDING GEAR|DOWN': (s) => ['LEFT', 'CENTER', 'RIGHT'].every((g) => s.get(`GEAR ${g} POSITION`, 'percent') > 99),
        'EXT LIGHTS|ON': (s) => lights(s, true), 'EXT LIGHTS|OFF': (s) => lights(s, false),
        'AP/YAW DAMP|OFF': (s) => !on$1(s, 'AUTOPILOT MASTER') && !on$1(s, 'AUTOPILOT YAW DAMPER'),
        'MAIN GENS|OFF': (s) => [1, 2].every((i) => !on$1(s, `GENERAL ENG MASTER ALTERNATOR:${i}`)),
        'ICE/PITOT|OFF': (s) => all(s, ['PIT1', 'PIT2', 'PITX', 'INL1', 'INL2', 'WSH1', 'WSH2'], (v) => v === 0),
        'INVRTR 2 - 1|OFF': (s) => all(s, ['INV1', 'INV2'], (v) => v === 0),
        'APU/GPU|OFF': (s) => sw$2(s, 'EXT') === 0 && s.get('APU PCT RPM', 'percent') < 5,
        'GUST LOCK|LOCKED': (s) => on$1(s, 'L:EMB120_GUST_LOCK'),
        'PWR SELECT|OFF': (s) => !on$1(s, 'ELECTRICAL MASTER BATTERY:1') && sw$2(s, 'EXT') === 0,
    };
    const measured = (s, _list, item, want) => { const f = BY[`${item}|${want}`]; return f ? f(s) : null; };

    /** Reads the figures of a METAR written out in full: what the tablet uses of it. null = not a METAR. */
    function parseMetar(raw) {
        const s = ` ${raw.trim().toUpperCase().split(/\s(?:TEMPO|BECMG|NOSIG|RMK)\b/)[0]} `, wind = /\s(\d{3}|VRB|\/\/\/)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)\s/.exec(s), temp = /\s(M?\d{2})\/(?:M?\d{2}|\/\/)?\s/.exec(s), q = /\s([QA])(\d{4})\b/.exec(s);
        if (!wind && !temp && !q)
            return null;
        const k = (wind === null || wind === void 0 ? void 0 : wind[4]) === 'MPS' ? 1.94384 : (wind === null || wind === void 0 ? void 0 : wind[4]) === 'KMH' ? 0.539957 : 1, kt = wind ? Math.round(Number(wind[2]) * k) : 0;
        return {
            raw: raw.trim(), dir: wind && /\d/.test(wind[1]) ? Number(wind[1]) : null, kt, gust: (wind === null || wind === void 0 ? void 0 : wind[3]) ? Math.max(0, Math.round(Number(wind[3]) * k) - kt) : 0,
            temp: temp ? Number(temp[1].replace('M', '-')) : null, qnh: q ? (q[1] === 'Q' ? Number(q[2]) : Math.round((Number(q[2]) / 100) * 33.8639)) : null,
        };
    }
    /** Time of the observation in minutes of the day, UTC; null when the report does not give it. */
    function metarTime(raw) { const m = /\b\d{2}(\d{2})(\d{2})Z\b/.exec(raw); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }

    /** `message` is 'net' or what SimBrief said. */
    class OfpError extends Error {
    }
    const num = (v) => { const n = Number(v); return isFinite(n) ? n : 0; };
    const str = (v) => (typeof v === 'string' ? v : '');
    /** The text of the plan: line breaks kept, tags dropped. It is shown as text, never as HTML. */
    const plainText = (html) => html
        .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|h\d|tr)>/gi, '\n').replace(/<[^>]*>/g, '')
        .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, '&')
        .replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').replace(/^\n+|\s+$/g, '');
    /** Cut where SimBrief turns the page; only SimBrief's own pictures are kept. */
    const planPages = (html) => html.split(/<h2[^>]*page-break[^>]*>[\s\S]*?<\/h2>/i).map((part) => {
        const images = [], re = /<img[^>]*\ssrc="(https:\/\/www\.simbrief\.com\/[^"]+)"/gi;
        for (let m = re.exec(part); m; m = re.exec(part))
            images.push(m[1]);
        return { text: plainText(part), images };
    }).filter((p) => p.text !== '' || p.images.length > 0);
    /** The reports in the plan; SimBrief gives the same one in two places, and not always both. */
    function weather(j) {
        var _a, _b, _c;
        const out = {};
        for (const [end, short] of [['origin', 'orig'], ['destination', 'dest'], ['alternate', 'altn']]) {
            const id = str((_a = j === null || j === void 0 ? void 0 : j[end]) === null || _a === void 0 ? void 0 : _a.icao_code), raw = str((_b = j === null || j === void 0 ? void 0 : j[end]) === null || _b === void 0 ? void 0 : _b.metar) || str((_c = j === null || j === void 0 ? void 0 : j.weather) === null || _c === void 0 ? void 0 : _c[short + '_metar']);
            if (id && raw)
                out[id] = raw;
        }
        return out;
    }
    /** SimBrief's answer as an Ofp. */
    function readOfp(j) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11;
        const lb = str((_a = j === null || j === void 0 ? void 0 : j.params) === null || _a === void 0 ? void 0 : _a.units).toLowerCase().startsWith('kg') ? 2.204623 : 1, w = (v) => num(v) * lb;
        const fx = (_b = j === null || j === void 0 ? void 0 : j.navlog) === null || _b === void 0 ? void 0 : _b.fix, list = fx ? (Array.isArray(fx) ? fx : [fx]) : [], pax = num((_c = j === null || j === void 0 ? void 0 : j.weights) === null || _c === void 0 ? void 0 : _c.pax_count);
        return {
            orig: str((_d = j === null || j === void 0 ? void 0 : j.origin) === null || _d === void 0 ? void 0 : _d.icao_code), origName: str((_e = j === null || j === void 0 ? void 0 : j.origin) === null || _e === void 0 ? void 0 : _e.name), origRwy: str((_f = j === null || j === void 0 ? void 0 : j.origin) === null || _f === void 0 ? void 0 : _f.plan_rwy),
            dest: str((_g = j === null || j === void 0 ? void 0 : j.destination) === null || _g === void 0 ? void 0 : _g.icao_code), destName: str((_h = j === null || j === void 0 ? void 0 : j.destination) === null || _h === void 0 ? void 0 : _h.name), destRwy: str((_j = j === null || j === void 0 ? void 0 : j.destination) === null || _j === void 0 ? void 0 : _j.plan_rwy), altn: str((_k = j === null || j === void 0 ? void 0 : j.alternate) === null || _k === void 0 ? void 0 : _k.icao_code),
            route: str((_l = j === null || j === void 0 ? void 0 : j.general) === null || _l === void 0 ? void 0 : _l.route), cruise: num((_m = j === null || j === void 0 ? void 0 : j.general) === null || _m === void 0 ? void 0 : _m.initial_altitude), nm: num((_o = j === null || j === void 0 ? void 0 : j.general) === null || _o === void 0 ? void 0 : _o.route_distance) || num((_p = j === null || j === void 0 ? void 0 : j.general) === null || _p === void 0 ? void 0 : _p.air_distance), ete: num((_q = j === null || j === void 0 ? void 0 : j.times) === null || _q === void 0 ? void 0 : _q.est_time_enroute),
            flight: str((_r = j === null || j === void 0 ? void 0 : j.atc) === null || _r === void 0 ? void 0 : _r.callsign) || str((_s = j === null || j === void 0 ? void 0 : j.general) === null || _s === void 0 ? void 0 : _s.icao_airline) + str((_t = j === null || j === void 0 ? void 0 : j.general) === null || _t === void 0 ? void 0 : _t.flight_number), made: num((_u = j === null || j === void 0 ? void 0 : j.params) === null || _u === void 0 ? void 0 : _u.time_generated),
            block: w((_v = j === null || j === void 0 ? void 0 : j.fuel) === null || _v === void 0 ? void 0 : _v.plan_ramp), trip: w((_w = j === null || j === void 0 ? void 0 : j.fuel) === null || _w === void 0 ? void 0 : _w.enroute_burn) || w((_x = j === null || j === void 0 ? void 0 : j.fuel) === null || _x === void 0 ? void 0 : _x.est_burn), taxi: w((_y = j === null || j === void 0 ? void 0 : j.fuel) === null || _y === void 0 ? void 0 : _y.taxi), reserve: w((_z = j === null || j === void 0 ? void 0 : j.fuel) === null || _z === void 0 ? void 0 : _z.reserve), altnFuel: w((_0 = j === null || j === void 0 ? void 0 : j.fuel) === null || _0 === void 0 ? void 0 : _0.alternate_burn),
            zfw: w((_1 = j === null || j === void 0 ? void 0 : j.weights) === null || _1 === void 0 ? void 0 : _1.est_zfw), tow: w((_2 = j === null || j === void 0 ? void 0 : j.weights) === null || _2 === void 0 ? void 0 : _2.est_tow), ldw: w((_3 = j === null || j === void 0 ? void 0 : j.weights) === null || _3 === void 0 ? void 0 : _3.est_ldw), pax, paxLb: w((_4 = j === null || j === void 0 ? void 0 : j.weights) === null || _4 === void 0 ? void 0 : _4.pax_weight), bagLb: Math.max(0, w((_5 = j === null || j === void 0 ? void 0 : j.weights) === null || _5 === void 0 ? void 0 : _5.payload) - pax * w((_6 = j === null || j === void 0 ? void 0 : j.weights) === null || _6 === void 0 ? void 0 : _6.pax_weight)),
            sid: str((_7 = j === null || j === void 0 ? void 0 : j.general) === null || _7 === void 0 ? void 0 : _7.sid_ident), sidTrans: str((_8 = j === null || j === void 0 ? void 0 : j.general) === null || _8 === void 0 ? void 0 : _8.sid_trans), star: str((_9 = j === null || j === void 0 ? void 0 : j.general) === null || _9 === void 0 ? void 0 : _9.star_ident), starTrans: str((_10 = j === null || j === void 0 ? void 0 : j.general) === null || _10 === void 0 ? void 0 : _10.star_trans),
            fixes: list.map((f) => ({
                ident: str(f === null || f === void 0 ? void 0 : f.ident), type: str(f === null || f === void 0 ? void 0 : f.type), via: str(f === null || f === void 0 ? void 0 : f.via_airway), lat: num(f === null || f === void 0 ? void 0 : f.pos_lat), lon: num(f === null || f === void 0 ? void 0 : f.pos_long), sidStar: str(f === null || f === void 0 ? void 0 : f.is_sid_star) === '1', alt: num(f === null || f === void 0 ? void 0 : f.altitude_feet),
                nm: num(f === null || f === void 0 ? void 0 : f.distance), sec: num(f === null || f === void 0 ? void 0 : f.time_total), fuel: w(f === null || f === void 0 ? void 0 : f.fuel_plan_onboard), windDir: num(f === null || f === void 0 ? void 0 : f.wind_dir), windKt: num(f === null || f === void 0 ? void 0 : f.wind_spd),
            })),
            metars: weather(j), pages: planPages(str((_11 = j === null || j === void 0 ? void 0 : j.text) === null || _11 === void 0 ? void 0 : _11.plan_html)),
        };
    }
    /** `user`: the SimBrief name, or the number of the account. */
    async function fetchOfp(user) {
        var _a;
        const id = user.trim();
        let j;
        try {
            j = await (await fetch(`https://www.simbrief.com/api/xml.fetcher.php?${/^\d+$/.test(id) ? 'userid' : 'username'}=${encodeURIComponent(id)}&json=1`)).json();
        }
        catch (_b) {
            throw new OfpError('net');
        }
        const st = str((_a = j === null || j === void 0 ? void 0 : j.fetch) === null || _a === void 0 ? void 0 : _a.status);
        if (st && st !== 'Success')
            throw new OfpError(st);
        return readOfp(j);
    }

    /** Rejects after a while: some of the sim's listeners never answer. */
    const within = (p, ms = 15000) => new Promise((ok, no) => {
        const t = window.setTimeout(() => no(new Error('timeout')), ms);
        p.then((v) => { window.clearTimeout(t); ok(v); }, (e) => { window.clearTimeout(t); no(e); });
    });

    const CHAPTERS = [
        ['air', 'Ar e cabine', 'Air and cabin'], ['apu', 'APU', 'APU'], ['elec', 'El\u00e9trica', 'Electrical'], ['eng', 'Motores', 'Engines'], ['fuel', 'H\u00e9lice e combust\u00edvel', 'Propeller and fuel'], ['smoke', 'Fuma\u00e7a', 'Smoke'],
        ['ctl', 'Comandos de voo', 'Flight controls'], ['hyd', 'Hidr\u00e1ulico e trem', 'Hydraulics and gear'], ['ice', 'Gelo', 'Ice'], ['nav', 'Pain\u00e9is e piloto autom.', 'Displays and autopilot'], ['land', 'Pouso e diversos', 'Landing and other'],
    ];
    /** The side a failure is on: its bit in the variable, and its name. */
    const SIDES = {
        LR: [[1, 'Esquerdo', 'Left'], [2, 'Direito', 'Right']], LRA: [[1, 'Esquerdo', 'Left'], [2, 'Direito', 'Right'], [4, 'Auxiliar', 'Auxiliary']], GB: [[1, 'Verde', 'Green'], [2, 'Azul', 'Blue']], N12: [[1, '1', '1'], [2, '2', '2']],
        UD: [[1, 'Nariz sobe', 'Nose up'], [2, 'Nariz desce', 'Nose down']], IO: [[1, 'Externo', 'Outboard'], [2, 'Interno', 'Inboard']], DOOR: [[1, 'Dianteira', 'Forward'], [2, 'Carga', 'Cargo'], [4, 'Servi\u00e7o', 'Service']], AER: [[1, 'Aileron', 'Aileron'], [2, 'Profundor', 'Elevator'], [4, 'Leme', 'Rudder']],
    };
    const NOTES = {
        lamp: ['Acende o aviso no painel, com a voz quando existe. O sistema segue funcionando.', 'The warning comes on, with its voice where it has one. The system itself goes on working.'],
        mend: ['O aviso acende e o sistema para. A a\u00e7\u00e3o da lista resolve, como no avi\u00e3o.', 'The warning comes on and the system stops. The step in the list mends it, as on the aircraft.'],
        lost: ['O sistema para de verdade no avi\u00e3o e s\u00f3 volta quando voc\u00ea encerrar a pane.', 'The system really stops and comes back only when you end the failure.'],
        cabin: ['A altitude da cabine sobe nos ponteiros, com luz e voz. O simulador n\u00e3o mostra passageiros nem efeitos no piloto.', 'The cabin altitude climbs on the gauges, with light and voice. The sim shows no passengers and no effect on the pilot.'],
        engine: ['O motor para de verdade e n\u00e3o volta a acender at\u00e9 voc\u00ea encerrar a pane.', 'The engine really stops and will not light again until you end the failure.'],
        relight: ['O motor apaga, mas pode ser reaceso em voo com a lista.', 'The engine flames out but can be lit again in flight with the list.'],
        fire: ['Luzes, sino e voz de fogo. N\u00e3o h\u00e1 chamas por fora. Puxe o punho na cabine e dispare a garrafa tocando no item dela aqui.', 'Fire lights, bell and voice. No flames show outside. Pull the handle in the cockpit and tap the bottle here to discharge it.'],
        apufire: ['Luzes, sino e voz de fogo, sem chamas por fora. A chave SHUTOFF/EXTG do teto apaga.', 'Fire lights, bell and voice, no flames outside. The SHUTOFF/EXTG switch overhead puts it out.'],
        gauge: ['Muda s\u00f3 o que os ponteiros e as luzes mostram. O motor do simulador segue normal.', "Only the gauges and lights change. The sim's engine stays healthy."],
        smoke: ['Luz SMOKE e voz. O simulador n\u00e3o mostra fuma\u00e7a na cabine.', 'SMOKE light and voice. The sim shows no smoke in the cockpit.'],
        bag: ['Luz SMOKE e voz. O simulador n\u00e3o mostra fuma\u00e7a. Para disparar o extintor, toque no item dele aqui.', 'SMOKE light and voice, no smoke to be seen. Tap the extinguisher here to discharge it.'],
        list: ['O simulador n\u00e3o consegue provocar isto. Aqui fica s\u00f3 a lista do que fazer.', 'The sim cannot make this happen. Only the list of what to do is here.'],
        normal: ['N\u00e3o \u00e9 uma pane, \u00e9 um procedimento. Use quando outra lista mandar.', 'Not a failure but a procedure. Use it when another list calls for it.'],
        trim: ['O compensador corre sozinho at\u00e9 voc\u00ea passar para o outro computador do piloto autom\u00e1tico ou puxar os disjuntores. Bot\u00f5es do manche n\u00e3o param.', 'The trim runs by itself until you transfer to the other autopilot computer or pull the breakers. The buttons on the wheel do not stop it.'],
        yaw: ['O compensador do leme puxa o nariz para o lado at\u00e9 voc\u00ea desligar as duas chaves RUDDER.', 'The rudder trim pulls the nose aside until you switch both RUDDER switches off.'],
        flap: ['O mostrador e as luzes acusam a pane. As asas do simulador seguem sim\u00e9tricas.', 'The display and lights show it. The wings of the sim stay symmetrical.'],
        gear: ['O trem deixa de obedecer \u00e0 alavanca, como com o disjuntor B25 fora. O override e a queda livre funcionam.', 'The gear stops obeying its lever, as with breaker B25 out. The override and the free fall work.'],
        hyd: ['O fluido acaba e a press\u00e3o vai a zero, com tudo o que depende dela.', 'The fluid is gone and the pressure falls to zero, with all that lives on it.'],
        breaker: ['Um disjuntor do teto salta. Ache qual foi e empurre de volta.', 'One breaker overhead pops out. Find it and push it back in.'],
        elec: ['O barramento morre de verdade, com tudo o que ele alimenta.', 'The bus really dies, with everything on it.'],
        display: ['A tela falha de verdade. As chaves de transfer\u00eancia trazem a imagem de volta.', 'The display really fails. The transfer switches bring the picture back.'],
        ap: ['O computador do piloto autom\u00e1tico morre. Com a transfer\u00eancia para o outro, ele engata de novo.', 'The autopilot computer dies. Transfer to the other one and it engages again.'],
    };
    const S = (t) => t.split('\n').map((q) => q.trim()).filter(Boolean);
    const T = (ch, id, pt, en, kind, note, fail, steps) => ({ id, ch, name: [pt, en], kind, note, fail: Array.isArray(fail) ? fail[0] : fail !== null && fail !== void 0 ? fail : undefined, sides: Array.isArray(fail) ? fail[1] : undefined, steps: S(steps) });
    const MANUAL = `MAN CONTROLLER|1 O'CLOCK
  -WAIT 15 S
  PRESS MODE|MAN`;
    const SHUT = `MAIN GEN (AFFECTED)|OFF
  AUTOFEATHER|OFF
  PROP SYNC|OFF
  FUEL PUMPS (AFFECTED)|OFF
  ENG BLEED (AFFECTED)|CLOSE
  ELEC LOAD|MONITOR
  APU + APU GEN|START / ON`;
    const FEATHERED = `POWER LEVER|FLT IDLE
  CONDITION LEVER|FEATHER
  ELEC FEATHER|FEATHER IF NEEDED`;
    const FREEFALL = `GEAR LEVER|CHECK UP
  FREE FALL SELECTOR|EMERGENCY
  NOSE GEAR|PULL, WAIT GREEN
  LEFT GEAR|PULL, WAIT GREEN
  RIGHT GEAR|PULL, WAIT GREEN
  GEAR LEVER|DOWN AFTER 3 GREEN`;
    const VREF = `-FLAPS 0-14: VREF45 + 35 KT
  -FLAPS 15-44: VREF45 + 10 KT`;
    const LOWALT = 'ALTITUDE|10000 FT OR MEA';
    const TROUBLES = [
        T('air', 'depress', 'Despressuriza\u00e7\u00e3o r\u00e1pida', 'Rapid depressurization', 'show', 'cabin', 'DEPRESS', `!OXYGEN MASKS|DON
    !CREW COMM|ESTABLISH
    PAX OXYGEN|MAN ABOVE 14000 FT
    EMERG DESCENT|IF REQUIRED
    NO SMOKING|ON`),
        T('air', 'descent', 'Descida de emerg\u00eancia', 'Emergency descent', 'list', 'normal', null, `!POWER LEVERS|FLT IDLE
    !AIRSPEED|VMO OR 200 KT, LOWER
    !LANDING GEAR|DOWN
    !CONDITION LEVERS|MAX RPM
    MINIMUM ALTITUDE|CHECK
    ATC|NOTIFY
    SEAT BELTS|ON
    CABIN CREW|NOTIFY
    LEVEL OFF|10000 FT OR MEA`),
        T('air', 'autopress', 'Pressuriza\u00e7\u00e3o autom\u00e1tica', 'Automatic pressurization', 'show', 'cabin', 'AUTO_PRESS', `${MANUAL}
    MAN CONTROLLER|AS REQUIRED
    CABIN ALT + DIFF|MONITOR`),
        T('air', 'cabalt', 'Altitude de cabine alta', 'Cabin altitude high', 'show', 'cabin', 'CABIN_ALT', `!OXYGEN MASKS|DON
    !CREW COMM|ESTABLISH
    CABIN ALTITUDE|CHECK
    #IF ABOVE 10000 FT
    ${MANUAL}
    CABIN ALTITUDE|KEEP BELOW 8000 FT
    #IF IT CANNOT BE HELD
    RAPID DEPRESS LIST|PERFORM`),
        T('air', 'bleedhot', 'Sangria superaquecida', 'Bleed overheat', 'real', 'mend', ['BLEED_OVHT', 'LR'], `PACK (AFFECTED)|LOW OR NORM
    ENG BLEED (AFFECTED)|CLOSE
    -WAIT 1 MIN
    ENG BLEED (AFFECTED)|AUTO
    #IF IT COMES ON AGAIN
    ENG BLEED (AFFECTED)|CLOSE
    CROSSBLEED|OPEN
    PRESSURIZATION|MONITOR`),
        T('air', 'bleed', 'Sangria do motor falhou', 'Engine bleed failure', 'real', 'lost', ['BLEED', 'LR'], `PRESSURIZATION|MONITOR
    CROSSBLEED|OPEN
    ALTITUDE|25000 FT OR BELOW
    POWER LEVERS|MOVE WITH CARE`),
        T('air', 'pack', 'Pack falhou', 'Pack failure', 'real', 'mend', ['PACK', 'LR'], `PACK (AFFECTED)|OFF
    CROSSBLEED|OPEN
    ALTITUDE|25000 FT OR BELOW
    PRESSURIZATION|MONITOR
    #ON GROUND
    ENG BLEED (AFFECTED)|LOW
    -WAIT 1 MIN
    PACK (AFFECTED)|LOW
    #IF THE LIGHT STAYS OUT
    ENG BLEED (AFFECTED)|AUTO
    PACK (AFFECTED)|NORM`),
        T('air', 'ductleak', 'Vazamento de ar quente', 'Duct leak', 'show', 'lamp', ['DUCT_LEAK', 'LR'], `CROSSBLEED|CLOSE
    ENG BLEED (AFFECTED)|CLOSE
    APU BLEED (IF LEFT)|CLOSE
    ALTITUDE|25000 FT OR BELOW
    -WAIT 3 MIN
    #IF THE LIGHT STAYS ON
    -WAIT 3 MIN MORE
    ENG BLEED (AFFECTED)|AUTO: FALSE ALARM`),
        T('air', 'ducthot', 'Duto superaquecido', 'Duct overheat', 'show', 'lamp', ['DUCT_OVHT', 'LR'], `TEMP KNOB (AFFECTED)|FULL COLD
    #IF THE LIGHT STAYS ON
    TEMP MODE|MAN
    TEMP KNOB (AFFECTED)|FULL COLD
    #IF THE LIGHT STAYS ON
    PACK (AFFECTED)|OFF
    CROSSBLEED|OPEN
    ALTITUDE|25000 FT OR BELOW`),
        T('air', 'ebay', 'Baia eletr\u00f4nica quente', 'Electronic bay hot', 'show', 'lamp', 'EBAY', `SPARE EQUIPMENT|TURN OFF
    ELEC BAY LIGHT|MONITOR
    #IF THE LIGHT STAYS ON
    LAND|AS SOON AS PRACTICAL`),
        T('air', 'oxygen', 'Vazamento de oxig\u00eanio', 'Crew oxygen leak', 'real', 'lost', 'OXYGEN', `CREW OXY PRESSURE|CHECK
    ${LOWALT}`),
        T('apu', 'apufire', 'Fogo na APU', 'APU fire', 'show', 'apufire', 'APU_FIRE', `!APU SHUTOFF/EXTG|CLOSE
    APU BLEED|CLOSE
    APU FUEL VALVE LIGHT|CHECK CLOSED
    #IF THE FIRE LIGHT STAYS ON
    APU SHUTOFF/EXTG|EXTG
    LAND|AS SOON AS POSSIBLE
    #IF THE VALVE DID NOT CLOSE
    APU MASTER|OFF
    CROSSFEED|CLOSE
    RIGHT FUEL PUMPS|OFF
    RIGHT ENG SHUTDOWN|PERFORM`),
        T('apu', 'apuleak', 'Vazamento de ar da APU', 'APU duct leak', 'show', 'lamp', 'APU_LEAK', 'APU BLEED|CLOSE'),
        T('apu', 'apuoilhot', '\u00d3leo quente', 'Oil hot', 'show', 'lamp', 'APU_OIL_HOT', 'APU|SHUT DOWN\n-ON GROUND IT STOPS BY ITSELF'),
        T('apu', 'apuegt', 'EGT alta', 'EGT high', 'show', 'lamp', 'APU_EGT', 'APU EGT|CHECK 732 C MAX\nAPU|SHUT DOWN'),
        T('apu', 'apustart', 'Contator de partida preso', 'Start contactor stuck', 'show', 'lamp', 'APU_START', `!APU STOP|PRESS
    !APU MASTER|OFF
    #ON GROUND
    PWR SELECT|OFF
    BUS TIES|OFF
    #IN FLIGHT
    BREAKER C15|PULL`),
        T('apu', 'apugen', 'Gerador fora da barra', 'Generator off bus', 'real', 'mend', 'APU_GEN', `APU GEN|OFF, THEN ON
    #IF THE LIGHT STAYS ON
    APU GEN|OFF
    APU|SHUT DOWN IF NO BLEED`),
        T('apu', 'apuoil', 'Press\u00e3o de \u00f3leo baixa', 'Oil pressure low', 'show', 'lamp', 'APU_OIL', 'APU|MONITOR\n#IF ABNORMAL OR NOT NEEDED\nAPU|SHUT DOWN'),
        T('apu', 'apufuel', 'Combust\u00edvel com press\u00e3o baixa', 'Fuel pressure low', 'show', 'lamp', 'APU_FUEL', 'APU|MONITOR\n#IF ABNORMAL OR NOT NEEDED\nAPU|SHUT DOWN'),
        T('elec', 'batt', 'Bateria superaquecida', 'Battery overheat', 'real', 'mend', 'BATT_HOT', `!PWR SELECT|OFF
    BATT TEMP|MONITOR
    #IF IT GOES ON RISING
    LAND|AS SOON AS POSSIBLE`),
        T('elec', 'allgen', 'Perda de todos os geradores', 'Loss of all generators', 'real', 'elec', 'ALL_GENS', `ELEC LOAD|REDUCE
    #IF THE APU CAN BE USED
    MAIN GENS|OFF
    ELEC EMERGENCY|NORMAL
    APU + APU GEN|START / ON
    ELEC LOAD|RESTORE
    #IF NOT
    ELEC EMERGENCY|EMERG
    ${LOWALT}
    -BATTERY LASTS ABOUT 30 MIN
    EMERG LIGHTS|OFF, ON FOR APPROACH
    ANTI-SKID|INOPERATIVE
    LANDING DISTANCE|X 1.80, FLAPS 45`),
        T('elec', 'gen', 'Gerador principal', 'Main generator', 'real', 'mend', ['GEN', 'LR'], `MAIN GEN (AFFECTED)|RESET
    #IF THE LIGHT STAYS ON
    MAIN GEN (AFFECTED)|OFF
    R WINDSHIELD HEAT|OFF
    ELEC LOAD|MONITOR
    APU + APU GEN|START / ON
    #IF BOTH ARE LOST AND NO APU
    ELEC EMERGENCY|EMERG
    EMERG LIGHTS|OFF, ON FOR APPROACH
    ${LOWALT}`),
        T('elec', 'auxgen', 'Gerador auxiliar', 'Auxiliary generator', 'real', 'mend', ['AUX_GEN', 'LR'], `AUX GEN (AFFECTED)|RESET
    #IF THE LIGHT STAYS ON
    AUX GEN (AFFECTED)|OFF`),
        T('elec', 'breaker', 'Disjuntor saltou', 'Breaker tripped', 'real', 'breaker', 'CB_TRIP', `TRIPPED BREAKER|FIND
    TRIPPED BREAKER|PUSH IN ONCE, IF NEEDED
    #IF IT TRIPS AGAIN
    TRIPPED BREAKER|LEAVE OUT`),
        T('elec', 'emergbus', 'Barra de emerg\u00eancia', 'Emergency bus off', 'real', 'elec', 'EMERG_BUS', `ELEC EMERGENCY|EMERG
    LAND|AS SOON AS POSSIBLE
    #IF THE LIGHT STAYS ON
    ANTI-SKID|OFF
    LANDING GEAR|FREE FALL
    AFTER TOUCHDOWN|REVERSE, DIFF BRAKING`),
        T('elec', 'inverter', 'Inversor', 'Inverter', 'real', 'mend', ['INVERTER', 'N12'], `INVERTER (AFFECTED)|OFF, THEN ON
    #IF THE LIGHT STAYS ON
    INVERTER (AFFECTED)|OFF`),
        T('elec', 'shortc', 'Curto na barra central', 'Central bus short', 'real', 'elec', 'SHORT_C', `GENERATORS|DO NOT RESET
    AIRSTART + CROSSFEED|NOT AVAILABLE
    LAND|AS SOON AS PRACTICAL`),
        T('elec', 'short1', 'Curto na barra DC 1', 'DC bus 1 short', 'real', 'elec', 'SHORT_DC1', `GENERATOR 1|DO NOT RESET
    ALTITUDE|25000 FT OR BELOW
    LAND|AS SOON AS PRACTICAL`),
        T('elec', 'short2', 'Curto na barra DC 2', 'DC bus 2 short', 'real', 'elec', 'SHORT_DC2', `GENERATOR 2|DO NOT RESET
    ALTITUDE|25000 FT OR BELOW
    -LOST: AHRS 2, INVERTER 1, DUMP
    LAND|AS SOON AS PRACTICAL`),
        T('eng', 'engine', 'Falha de motor', 'Engine failure', 'real', 'engine', ['ENGINE', 'LR'], `${FEATHERED}
    CONDITION LEVER|FUEL CUTOFF
    ${SHUT}
    LAND|NEAREST SUITABLE AIRPORT`),
        T('eng', 'engap', 'Falha com piloto autom\u00e1tico', 'Failure with autopilot on', 'real', 'engine', ['ENGINE', 'LR'], `AUTOPILOT|OFF
    ENG FAILURE LIST|PERFORM
    AIRPLANE|TRIM
    AUTOPILOT|AS REQUIRED`),
        T('eng', 'fire', 'Fogo no motor em voo', 'Engine fire in flight', 'show', 'fire', ['FIRE', 'LR'], `!POWER LEVER|FLT IDLE
    !CONDITION LEVER|FEATHER
    !ELEC FEATHER|FEATHER IF NEEDED
    !CONDITION LEVER|FUEL CUTOFF
    !FIRE HANDLE|PULL
    BOTTLE A|DISCHARGE
    -WAIT 30 S
    #IF THE FIRE LIGHT STAYS ON
    BOTTLE B|DISCHARGE
    #THEN
    ${SHUT}
    ENGINE|DO NOT RESTART
    LAND|AS SOON AS POSSIBLE`),
        T('eng', 'firegnd', 'Fogo no motor no solo', 'Engine fire on ground', 'show', 'fire', ['FIRE_GND', 'LR'], `!CONDITION LEVER|FUEL CUTOFF
    !FIRE HANDLE|PULL
    !BOTTLE A|DISCHARGE
    !BOTTLE B|IF REQUIRED
    !ATC|NOTIFY
    #DURING START
    START|ABORT
    IGNITION|OFF
    FUEL PUMPS (AFFECTED)|OFF`),
        T('eng', 'alleng', 'Perda dos dois motores', 'All engines out', 'real', 'relight', 'ALL_ENG', `!AIRSPEED|VFS 126 TO 150 KT
    ELEC EMERGENCY|EMERG
    ELEC LOAD|REDUCE
    ELEC HYD PUMPS|OFF
    EMERG LIGHTS|OFF, ON FOR APPROACH
    #IF THE APU CAN BE USED
    MAIN GENS|OFF
    ELEC EMERGENCY|NORMAL
    PWR SELECT|BATT
    APU + APU GEN|START / ON
    #THEN
    AIRSTART LIST|PERFORM
    #IF NO ENGINE STARTS
    FORCED LANDING|PERFORM`),
        T('eng', 'relight', 'Reacendimento em voo', 'Airstart', 'real', 'relight', ['FLAMEOUT', 'LR'], `ELEC LOAD|BELOW 150 A
    ENG BLEED (AFFECTED)|CLOSE
    POWER LEVER|FLT IDLE
    CONDITION LEVER|FUEL CUTOFF
    PWR SELECT|BATT
    MAIN GEN (AFFECTED)|OFF
    ELEC EMERGENCY|NORMAL
    IGNITION|AUTO
    FUEL PUMP|ONE ON
    STARTER|START
    CONDITION LEVER|FEATHER AT 10 % NH
    IGNITION LIGHT|OUT AT 50 % NH
    CONDITION LEVER|MIN, THEN SET, AT 60 %
    MAIN GEN (AFFECTED)|ON
    ENG BLEED (AFFECTED)|AUTO`),
        T('eng', 'shutdown', 'Corte preventivo', 'Precautionary shutdown', 'list', 'normal', null, `${FEATHERED}
    CONDITION LEVER|FUEL CUTOFF
    MAIN GENS|AFFECTED ONE OFF
    AUTOFEATHER|OFF
    PROP SYNC|OFF
    FUEL PUMPS|AFFECTED SIDE OFF
    ENG BLEED|AFFECTED ONE CLOSE
    CROSSBLEED|AS REQUIRED
    ELEC LOAD|MONITOR
    APU + APU GEN|START / ON`),
        T('eng', 'driftdown', 'Descida com um motor', 'Driftdown', 'list', 'normal', null, `POWER|MAX CONTINUOUS
    AIRSPEED|VFS 132 TO 150 KT
    DESCEND|TO ONE-ENGINE CEILING`),
        T('eng', 'oneland', 'Pouso com um motor', 'One-engine landing', 'list', 'normal', null, `ALTIMETERS|SET
    PRESSURIZATION|SET
    AUTOFEATHER|OFF
    LANDING GEAR|DOWN
    CONDITION LEVER|MAX RPM
    FLAPS|25
    AIRSPEED|VREF25`),
        T('eng', 'oilhot', '\u00d3leo quente', 'Oil hot', 'show', 'gauge', ['OIL_HOT', 'LR'], `POWER LEVER|FLT IDLE
    CONDITION LEVER|MIN RPM
    OIL TEMP|CHECK 115 C MAX
    #IF IT STAYS HIGH
    ENG SHUTDOWN LIST|PERFORM`),
        T('eng', 'oillow', 'Press\u00e3o de \u00f3leo baixa', 'Oil pressure low', 'show', 'gauge', ['OIL_LOW', 'LR'], `OIL PRESSURE|CHECK 40 PSI MIN
    ${FEATHERED}
    #IF IT FEATHERED
    CONDITION LEVER|FUEL CUTOFF
    ${SHUT}
    #IF IT DID NOT FEATHER
    ENGINE|DO NOT SHUT DOWN
    FLAPS|15
    AIRSPEED|110 KT OR MORE
    GO-AROUND|NOT POSSIBLE`),
        T('eng', 'eec', 'EEC falhou', 'EEC failure', 'real', 'mend', ['EEC', 'LR'], `POWER LEVER|FLT IDLE
    EEC (AFFECTED)|MAN, THEN RESET
    #IF THE LIGHT STAYS ON
    EEC (AFFECTED)|MAN
    TORQUE|ABOVE 20 %
    POWER LEVER|MOVE WITH CARE`),
        T('eng', 'fuelctl', 'Controle eletr\u00f4nico inst\u00e1vel', 'Electronic control hunting', 'show', 'gauge', ['FUEL_CTL', 'LR'], `POWER LEVER|FLT IDLE
    EEC (AFFECTED)|MAN
    #IF IT DOES NOT RECOVER
    ENG SHUTDOWN LIST|PERFORM`),
        T('eng', 'ignition', 'Partida presa acima de 50 %', 'Start stuck above 50 % NH', 'show', 'lamp', ['IGNITION', 'LR'], `!CONDITION LEVER|FUEL CUTOFF
    !START|ABORT
    !ELEC EMERGENCY|EMERG
    !BUS TIES|OFF
    !APU GEN|OFF
    #ON GROUND
    MAIN GENS|OFF
    PWR SELECT|OFF
    #IN FLIGHT
    MAIN GENS|ON
    VOLTS + AMPS|CHECK`),
        T('fuel', 'overspeed', 'Disparo de h\u00e9lice', 'Propeller overspeed', 'show', 'gauge', ['OVERSPEED', 'LR'], `!POWER LEVER|FLT IDLE
    !CONDITION LEVER|FEATHER
    !FLAPS|15
    !AIRSPEED|125 KT MIN
    #NP 120 % OR LESS
    ELEC FEATHER|FEATHER
    #NP ABOVE 120 %
    AIRSPEED|REDUCE FIRST
    -FLAPS 15: 125 KT, 25: 115, 45: 110
    ELEC FEATHER|FEATHER
    #IF IT FEATHERED
    CONDITION LEVER|FUEL CUTOFF
    #IF NOT
    ENGINE|DO NOT SHUT DOWN
    AIRSPEED|VREF25`),
        T('fuel', 'beta', 'Luz BETA em voo', 'BETA light in flight', 'show', 'gauge', ['BETA', 'LR'], `POWER LEVER|FLT IDLE
    #NP UP, TORQUE DOWN
    CONDITION LEVER|FEATHER
    ELEC FEATHER|FEATHER
    #NP DOWN, TORQUE UP
    BETA BREAKER C2 / C3|PULL AFFECTED`),
        T('fuel', 'feather', 'H\u00e9lice embandeirou sozinha', 'Uncommanded feathering', 'real', 'mend', ['FEATHER', 'LR'], `!POWER LEVER|FLT IDLE
    !CONDITION LEVER|FEATHER
    !AUTOFEATHER|OFF
    !ENG PARAMETERS|CHECK
    #IF NORMAL
    CONDITION LEVER|RESTORE
    POWER LEVER|RESTORE
    #IF NOT
    ENG SHUTDOWN LIST|PERFORM`),
        T('fuel', 'idleunlk', 'Luz IDLE UNLK', 'IDLE UNLK light', 'list', 'list', null, `#IN FLIGHT
    FLIGHT|CONTINUE
    #ON GROUND
    TAKEOFF|DO NOT`),
        T('fuel', 'filter', 'Filtro de combust\u00edvel', 'Fuel filter', 'show', 'lamp', ['FILTER', 'LR'], `ENG PARAMETERS|MONITOR
    #IF THE OTHER COMES ON TOO
    LAND|AS SOON AS PRACTICAL`),
        T('fuel', 'fuellow', 'Combust\u00edvel com press\u00e3o baixa', 'Fuel pressure low', 'show', 'lamp', ['FUEL_LOW', 'LR'], `FUEL PUMP|ONE ON
    #BOTH ON AND THE LIGHT STAYS
    ALTITUDE|15000 FT OR BELOW
    -OR
    OPPOSITE FUEL PUMP|ON
    CROSSFEED|OPEN
    FUEL BALANCE|MONITOR`),
        T('fuel', 'fuelcold', 'Combust\u00edvel frio', 'Fuel temperature low', 'show', 'lamp', ['FUEL_COLD', 'LR'], 'ALTITUDE|DESCEND TO WARMER AIR\nFUEL FILTER LIGHT|MONITOR'),
        T('smoke', 'smokecabin', 'Fogo ou fuma\u00e7a na cabine', 'Cabin fire or smoke', 'show', 'smoke', 'SMOKE_CABIN', `!OXYGEN MASKS|DON, 100 %
    !RECIRC + GASPER|OFF
    !SMOKE GOGGLES|DON
    !CREW COMM|ESTABLISH
    FIRE EXTINGUISHER|AS REQUIRED
    SMOKE CLEARING LIST|IF REQUIRED
    LAND|NEAREST SUITABLE AIRPORT`),
        T('smoke', 'evacuate', 'Retirar a fuma\u00e7a', 'Smoke clearing', 'list', 'normal', null, `#IF PRESSURIZED
    ${MANUAL}
    MAN CONTROLLER|AS REQUIRED
    #TO CLEAR IT FASTER
    PRESS MODE|DUMP
    EMERG DESCENT|PERFORM
    #IF NOT PRESSURIZED
    RAM AIR|OPEN
    PACKS|OFF
    COCKPIT WINDOWS|OPEN BELOW 140 KT
    PRESS MODE|DUMP
    MAN CONTROLLER|UP`),
        T('smoke', 'smokeair', 'Fuma\u00e7a do ar-condicionado', 'Air conditioning smoke', 'show', 'smoke', ['SMOKE_AIR', 'LR'], `T6 + NH + NL|CHECK BOTH ENGINES
    #IF ABNORMAL
    ENG SHUTDOWN LIST|PERFORM
    #IF NORMAL
    ENG BLEED (AFFECTED)|CLOSE
    #IF THE SMOKE STOPS
    CROSSBLEED|OPEN
    #IF NOT
    CROSSBLEED|CLOSE
    PACK (AFFECTED)|OFF
    -STILL THERE: TRY THE OTHER BLEED`),
        T('smoke', 'smokeelec', 'Fuma\u00e7a el\u00e9trica', 'Electrical smoke', 'show', 'smoke', 'SMOKE_ELEC', `APU GEN|OFF
    AUX GENS|OFF
    ELEC EMERGENCY|EMERG
    MAIN GENS|OFF
    -WAIT 1 MIN
    #IF THE SMOKE STOPS
    AUX GEN 1|ON
    AUX GEN 2|ON IF NO SMOKE
    EMERG LIGHTS|OFF, ON FOR APPROACH
    ${LOWALT}
    LAND|AS SOON AS POSSIBLE
    #IF IT RETURNS WITH AUX GEN 1
    AUX GEN 1|OFF
    RADIO MASTER NORMAL|OFF
    MAIN GENS|ON
    ELEC EMERGENCY|NORMAL
    #IF IT NEVER STOPPED
    BUS TIE 1|OFF
    MAIN GEN 2|ON
    ELEC EMERGENCY|NORMAL
    #AND NOW IT STOPS
    AUX GENS|ON
    ALTITUDE|25000 FT OR BELOW
    ANTI-SKID|OFF
    LANDING GEAR|FREE FALL
    #AND STILL DOES NOT STOP
    INVERTERS|OFF
    MAIN GEN 1|ON
    BUS TIE 1|ON
    AUX GENS|ON`),
        T('smoke', 'smokebag', 'Fuma\u00e7a no bagageiro', 'Baggage smoke', 'show', 'bag', 'SMOKE_BAG', `!BAGGAGE BOTTLE|DISCHARGE
    RECIRC + GASPER|OFF
    ALTITUDE|MAINTAIN
    LAND|WITHIN 60 MIN`),
        T('smoke', 'smokewc', 'Fuma\u00e7a no banheiro', 'Toilet smoke', 'show', 'smoke', 'SMOKE_TOILET', `RECIRC FANS|OFF
    CABIN CREW|NOTIFY
    FIRE EXTINGUISHER|AS REQUIRED
    LAND|NEAREST SUITABLE AIRPORT`),
        T('ctl', 'trimrun', 'Compensador disparado', 'Trim runaway', 'real', 'trim', ['TRIM_RUN', 'UD'], `!CONTROL WHEEL|HOLD FIRMLY
    !AP/TRIM DISC BUTTON|PRESS AND HOLD
    !AP TRANSFER|OTHER COMPUTER
    AP/TRIM DISC BUTTON|RELEASE
    #IF IT STILL RUNS
    BREAKERS D19 D20 D21|PULL FOR COMPUTER 1
    BREAKERS D22 D23 D24|PULL FOR COMPUTER 2`),
        T('ctl', 'trimjam', 'Compensador travado', 'Trim jammed', 'real', 'lost', 'TRIM_JAM', `AIRSPEED|KEEP THE TRIMMED ONE
    LEVEL OFF|START 1000 FT EARLY
    LANDING GEAR|DOWN
    FLAPS|25
    AIRSPEED|VREF25`),
        T('ctl', 'jamail', 'Aileron travado', 'Ailerons jammed', 'list', 'list', null, `!CONTROL WHEELS|HOLD
    !AUTOPILOT|OFF
    !AILERON DISCONNECT|PULL
    LANDING GEAR|DOWN
    FLAPS|25
    AIRSPEED|VREF25 + 5 KT`),
        T('ctl', 'jamelev', 'Profundor travado', 'Elevator jammed', 'list', 'list', null, `!CONTROL WHEELS|HOLD
    !AUTOPILOT|OFF
    !ELEVATOR DISCONNECT|PULL
    LANDING GEAR|DOWN
    FLAPS|25
    AIRSPEED|VREF25 + 15 KT
    LANDING DISTANCE|+ 20 %`),
        T('ctl', 'flapasym', 'Flap assim\u00e9trico', 'Flap asymmetry', 'show', 'flap', 'FLAP_ASYM', `FLAP RST + LEVER|DO NOT USE
    FLAP DISPLAY|CHECK
    #TWO BARS OR LESS
    FLAPS|LAND AS THEY ARE
    #MORE THAN TWO BARS
    FLAP OVERRIDE|HOLD UNTIL EQUAL
    FLAP LEVER|MATCH THE FLAPS
    ${VREF}
    LANDING DISTANCE|+ 73 % / + 16 %`),
        T('ctl', 'flapctl', 'Falha no controle do flap', 'Flap control fault', 'show', 'flap', 'FLAP_CTL', `RADIO MASTER NORMAL|CHECK ON
    FLAP DISPLAY|CHECK
    FLAP RST|PRESS
    #IF THE LIGHT STAYS ON
    FLAP LEVER|MATCH THE FLAPS
    ${VREF}`),
        T('ctl', 'flapdis', 'Flap em desacordo', 'Flap disagreement', 'show', 'flap', 'FLAP_DIS', `FLAP RST + OVERRIDE|DO NOT USE
    FLAP LEVER|BACK, THEN TRY AGAIN
    #IF THE LIGHT STAYS ON
    ${VREF}`),
        T('ctl', 'sws', 'Aviso ADVANCED S.W.S.', 'ADVANCED S.W.S. light', 'show', 'lamp', 'SWS', 'AIRSPEED|APPROACH SPEED + 5 KT\nLANDING DISTANCE|+ 5 %'),
        T('ctl', 'stall', 'Sistema de estol', 'Stall warning system', 'real', 'lost', ['STALL_SYS', 'N12'], 'STALL SWITCH (AFFECTED)|OFF\n#IF BOTH ARE LOST\nAIRSPEED|APPROACH SPEED + 5 KT'),
        T('ctl', 'rudder', 'Leme inoperante', 'Rudder system inoperative', 'real', 'lost', ['RUDDER', 'GB'], 'RUDDER SW (AFFECTED)|OFF'),
        T('ctl', 'overboost', 'Leme OVERBOOST', 'Rudder overboost', 'show', 'lamp', 'OVERBOOST', `GREEN RUDDER SW|OFF
    #IF THE LIGHT GOES OUT
    GREEN RUDDER SW|ON
    -COMES BACK: LEAVE IT OFF
    #IF IT STAYS ON
    GREEN RUDDER SW|ON
    BLUE RUDDER SW|OFF
    #BELOW 120 KT
    BOTH RUDDER SW|ON`),
        T('ctl', 'pedals', 'Pedais travados', 'Pedals jammed', 'list', 'list', null, `POWER|ASYMMETRIC, AS NEEDED
    #ABOVE 120 KT
    BLUE RUDDER SW|OFF
    #IF STILL JAMMED
    BOTH RUDDER SW|OFF`),
        T('ctl', 'rudspeed', 'RUDDER SPEED SW', 'RUDDER SPEED SW light', 'show', 'lamp', 'RUD_SPEED', '#ABOVE 120 KT\nGREEN RUDDER SW|OFF\n#BELOW 120 KT\nGREEN RUDDER SW|ON'),
        T('ctl', 'yaw', 'Guinada sozinha', 'Unwanted yaw', 'real', 'yaw', ['YAW', 'LR'], `BOTH RUDDER SW|OFF
    AUTOPILOT|OFF
    YAW DAMPER|OFF`),
        T('hyd', 'green', 'Perda do sistema verde', 'Green system lost', 'real', 'hyd', 'GREEN', `GREEN ELEC PUMP|OFF
    ${FREEFALL}
    FLAP RST + OVERRIDE|DO NOT USE
    ${VREF}
    LANDING DISTANCE|+ 88 %
    -STEER WITH RUDDER AND BRAKES`),
        T('hyd', 'blue', 'Perda do sistema azul', 'Blue system lost', 'real', 'hyd', 'BLUE', `BLUE ELEC PUMP|OFF
    FLAP RST + OVERRIDE|DO NOT USE
    ${VREF}
    LANDING DISTANCE|+ 88 %
    GPWS BREAKER H27|PULL IF REQUIRED`),
        T('hyd', 'bothhyd', 'Perda dos dois sistemas', 'Both systems lost', 'real', 'hyd', 'HYD_BOTH', `AIRSPEED|BELOW 200 KT
    ELEC HYD PUMPS|OFF
    ${FREEFALL}
    ${VREF}
    AFTER TOUCHDOWN|REVERSE
    EMERG BRAKE|8 TO 10 PULLS
    TAXI|DO NOT`),
        T('hyd', 'mainpump', 'Bomba do motor', 'Main pump lost', 'real', 'lost', ['HYD_PUMP', 'GB'], 'ELEC PUMP (AFFECTED)|ON'),
        T('hyd', 'level', 'N\u00edvel baixo', 'Reservoir low level', 'show', 'lamp', ['HYD_LEVEL', 'GB'], 'HYD QUANTITY|MONITOR\n#IF EMPTY\nELEC PUMP (AFFECTED)|OFF\nSYSTEM LOST LIST|PERFORM'),
        T('hyd', 'resair', 'Reservat\u00f3rio sem ar', 'Reservoir low pressure', 'show', 'lamp', 'HYD_AIR', '#IN FLIGHT\nHYD PRESSURE|MONITOR\n#ON GROUND\nENG OR APU BLEED|OPEN\n-STAYS ON: DO NOT TAKE OFF'),
        T('hyd', 'hydfilter', 'Filtro hidr\u00e1ulico', 'Hydraulic filter', 'show', 'lamp', ['HYD_FILT', 'GB'], 'FLIGHT|CONTINUE\nAFTER LANDING|REPORT'),
        T('hyd', 'hydhot', 'Fluido superaquecido', 'Fluid overheat', 'show', 'lamp', ['HYD_OVHT', 'GB'], 'LAND|AS SOON AS PRACTICAL'),
        T('hyd', 'gearno', 'Trem n\u00e3o desce', 'Gear does not extend', 'real', 'gear', 'GEAR_CTL', `GEAR LEVER|DOWN
    OVERRIDE SWITCH|DOORS
    -WAIT 3 S
    OVERRIDE SWITCH|GEAR/DOORS
    GEAR LIGHTS|CHECK 3 GREEN
    OVERRIDE SWITCH|NORMAL
    #IF IT STILL DOES NOT EXTEND
    ${FREEFALL}`),
        T('hyd', 'gearind', 'Luzes do trem em desacordo', 'Gear lights disagree', 'show', 'lamp', 'GEAR_IND', 'GEAR LIGHTS|TEST\nGEAR LEVER|CYCLE\nGEAR LIGHTS|TRUST THE RIGHT SEQUENCE'),
        T('hyd', 'gearup', 'Alavanca n\u00e3o sobe', 'Gear lever will not go up', 'list', 'list', null, '!DOWNLOCK REL|PRESS\n!GEAR LEVER|UP'),
        T('hyd', 'antiskid', 'Antiderrapante', 'Anti-skid', 'real', 'lost', ['ANTISKID', 'IO'], `-INOP SHOWS WITH THE GEAR LEVER DOWN
    ANTI-SKID (AFFECTED)|OFF
    AFTER TOUCHDOWN|REVERSE FIRST
    BRAKES|LIGHT, ON AND OFF
    LANDING DISTANCE|X 1.80, FLAPS 45`),
        T('hyd', 'steer', 'Dire\u00e7\u00e3o do nariz', 'Nose wheel steering', 'real', 'lost', 'STEER', `ANTI-SKID|CHECK ON
    TAXI|DIFFERENTIAL BRAKING
    POWER|ASYMMETRIC, AS NEEDED
    TILLER|NOT ABOVE 60 KT`),
        T('ice', 'wshot', 'Para-brisa superaquecido', 'Windshield overheat', 'show', 'lamp', ['WS_OVHT', 'LR'], `!W/S HEAT (AFFECTED)|OFF
    ICING|EXIT / AVOID
    #STILL ON, AFTER LANDING
    BUS TIE 2|OFF
    MAIN GEN 2|OFF
    AUX GENS|OFF`),
        T('ice', 'wsheat', 'Aquecimento do para-brisa', 'Windshield heat', 'real', 'lost', ['WS_HEAT', 'LR'], 'W/S HEAT (AFFECTED)|OFF\nWIPER (AFFECTED)|DO NOT USE'),
        T('ice', 'lowspeed', 'LOW SPEED no gelo', 'LOW SPEED in icing', 'show', 'lamp', 'LOW_SPEED', '!AIRSPEED|ABOVE 165 KT\n!DE-ICE BOOTS|TIMER 1 OR 2\nAUTOPILOT|AS REQUIRED\nICING|EXIT IF SEVERE'),
        T('ice', 'boots', 'Degelador da asa', 'Leading edge boots', 'show', 'lamp', ['BOOTS', 'LR'], `ENG BLEEDS|LOW OR AUTO
    DE-ICE BOOTS|OFF
    -WAIT 5 S
    DE-ICE BOOTS|OTHER TIMER
    #IF ONE BOOT STAYS FAILED
    FLAPS|25
    AIRSPEED|VREF25 + 5 KT
    #IF MORE THAN ONE
    ICING|EXIT / AVOID`),
        T('ice', 'monitor', 'Monitor de degelo', 'De-ice monitor', 'show', 'lamp', 'MONITOR', 'DE-ICE MONITOR|TEST\nICING|EXIT / AVOID'),
        T('ice', 'propice', 'Degelo da h\u00e9lice', 'Propeller heat', 'show', 'lamp', ['PROP_ICE', 'LR'], 'PROP DE-ICE|OTHER TIMER\n#IF THE LIGHT STAYS ON\nICING|EXIT / AVOID'),
        T('ice', 'inlet', 'Entrada de ar do motor', 'Engine air inlet', 'real', 'mend', ['INLET', 'LR'], 'ENG BLEEDS|LOW OR AUTO\nINLET DE-ICE (AFFECTED)|OFF\nICING|EXIT / AVOID'),
        T('ice', 'pitot', 'Aquecimento do pitot', 'Pitot heat', 'real', 'lost', ['PITOT', 'LRA'], 'AIRSPEED + ALTITUDE|CROSSCHECK\nICING|EXIT / AVOID'),
        T('ice', 'aoa', 'Sensor de \u00e2ngulo de ataque', 'Angle of attack sensor', 'show', 'lamp', ['AOA', 'LR'], 'AOA HEAT (AFFECTED)|OFF\n#IF BOTH ARE LOST\nAIRSPEED|APPROACH SPEED + 5 KT\nLANDING DISTANCE|+ 5 %'),
        T('ice', 'slip', 'Sensor de derrapagem', 'Sideslip sensor', 'show', 'lamp', 'SLIP', 'SLIP HEAT|OFF\nAIRSPEED|APPROACH SPEED + 5 KT'),
        T('ice', 'tat', 'Sensor TAT', 'TAT sensor', 'show', 'lamp', 'TAT', 'FLIGHT|CONTINUE'),
        T('nav', 'ahrs', 'AHRS', 'AHRS', 'real', 'mend', ['AHRS', 'N12'], `ATT + HDG XFR (AFFECTED)|PRESS
    -FOR AHRS 1: G18 G19, FOR 2: G20 G21
    AHRS BREAKERS|PULL BOTH
    BACKUP BATT|OFF 10 S, THEN ARM
    AHRS BREAKERS|PUSH IN
    -70 S ON GROUND, 18 S IN FLIGHT`),
        T('nav', 'attitude', 'Atitudes diferentes', 'Attitudes disagree', 'show', 'lamp', 'ATTITUDE', 'ATT/HDG MONITOR|PRESS\nSTANDBY HORIZON|COMPARE\nATT XFR|FROM THE GOOD SIDE'),
        T('nav', 'dpu', 'Bandeira DPU FAIL', 'DPU FAIL flag', 'real', 'display', ['DISPLAY', 'LR'], 'DSPL XFR (AFFECTED)|PRESS'),
        T('nav', 'tube', 'EADI apagado', 'EADI blank', 'real', 'display', ['TUBE', 'LR'], 'COMPOSITE (AFFECTED)|EHSI'),
        T('nav', 'xdata', 'Bandeira XDTA', 'XDTA flag', 'show', 'lamp', 'XDATA', 'DSPL XFR|ONE SIDE\nBOTH SIDES|COMPARE'),
        T('nav', 'adc', 'Bandeira SPD', 'SPD flag', 'show', 'lamp', 'ADC', 'AIRSPEED|USE THE DIAL\nBOTH SIDES|COMPARE'),
        T('nav', 'efishot', 'EFIS superaquecido', 'EFIS overheat', 'show', 'lamp', 'EFIS_HOT', '-NO CREW ACTION\nDISPLAYS|MONITOR'),
        T('nav', 'apcomp', 'Computador do piloto autom\u00e1tico', 'Autopilot computer', 'real', 'ap', ['AP_COMP', 'N12'], 'AP TRANSFER|OTHER COMPUTER\nAUTOPILOT|ENGAGE\n#IF IT DROPS AGAIN\nAUTOPILOT|OFF'),
        T('nav', 'apservo', 'Servo do piloto autom\u00e1tico', 'Autopilot servo', 'show', 'lamp', ['AP_SERVO', 'AER'], 'AUTOPILOT|OFF\nAP TRANSFER|OTHER COMPUTER\nAUTOPILOT|ENGAGE\n#IF THE LIGHT RETURNS\nAUTOPILOT|OFF'),
        T('nav', 'aptrim', 'Compensa\u00e7\u00e3o do piloto autom.', 'Autopilot trim', 'show', 'lamp', 'AP_TRIM', 'CONTROL WHEEL|HOLD FIRMLY\nAUTOPILOT|OFF\nAP TRANSFER|OTHER COMPUTER\nAUTOPILOT|ENGAGE'),
        T('nav', 'hardover', 'Piloto autom\u00e1tico puxa forte', 'Autopilot hardover', 'list', 'list', null, 'AUTOPILOT|OFF\nAIRPLANE|RECOVER BY HAND'),
        T('nav', 'gpws', 'GPWS falhou ou alarme falso', 'GPWS failed or false alert', 'list', 'list', null, 'FLIGHT|CONTINUE\n#IF THE ALERT IS FALSE\nGPWS BREAKER J25|PULL'),
        T('land', 'ditching', 'Pouso na \u00e1gua', 'Ditching', 'list', 'normal', null, `ATC + CABIN CREW|NOTIFY
    TRANSPONDER|7700
    ELT|ON
    EMERG LIGHTS|ON
    PASSENGERS|VESTS ON, BELTS ON
    CABIN BELOW 10000 FT|DEPRESSURIZE
    BREAKERS H8 + J25|PULL
    BACKUP BATT|OFF, IF GENS ON
    #AT 1000 FT
    PACKS|OFF
    ENG BLEEDS|CLOSE
    LANDING GEAR|UP
    FLAPS|45
    AIRSPEED|VREF45
    #BEFORE TOUCHDOWN
    DESCENT RATE|BELOW 180 FPM
    PITCH|4 DEG NOSE UP
    -LAND ALONG THE WAVES
    #ON THE WATER
    CONDITION LEVERS|FUEL CUTOFF
    FIRE HANDLES|PULL BOTH
    EVACUATION LIST|OVERWING EXITS`),
        T('land', 'forced', 'Pouso for\u00e7ado', 'Forced landing', 'list', 'normal', null, `AIRSPEED|1.3 VS MIN
    ATC + CABIN CREW|NOTIFY
    TRANSPONDER|7700
    ELT|ON
    EMERG LIGHTS|ON
    PASSENGERS|PREPARE
    CABIN BELOW 10000 FT|DEPRESSURIZE
    LANDING GEAR|AS THE GROUND ALLOWS
    FLAPS|45, IF AVAILABLE
    AIRSPEED|VREF45
    #IF A CRASH IS CERTAIN
    FIRE HANDLES|PULL BOTH
    APU SHUTOFF/EXTG|CLOSE
    PWR SELECT|OFF
    #STOPPED
    EVACUATION LIST|PERFORM`),
        T('land', 'evac', 'Evacua\u00e7\u00e3o', 'Evacuation', 'list', 'normal', null, `!PARK BRAKE|SET
    !ATC|NOTIFY
    !CONDITION LEVERS|FUEL CUTOFF
    !APU|SHUT DOWN
    !CABIN|DEPRESSURIZE
    !FIRE HANDLES|PULL BOTH
    !BOTTLES|IF REQUIRED
    !EMERG LIGHTS|ON
    !EVACUATION|START, SAFE SIDE
    !BACKUP BATT|OFF
    !PWR SELECT|OFF`),
        T('land', 'bird', 'Colis\u00e3o com p\u00e1ssaro', 'Bird strike', 'list', 'list', null, `#COCKPIT
    WINDSHIELD LIST|PERFORM
    #WING OR TAIL
    AIRPLANE|TRIM
    CONTROL CHECK|AT SAFE ALTITUDE
    LANDING SPEED|CHOOSE A SAFE ONE
    #PROPELLER
    PRESSURIZATION|MONITOR
    PROP RPM|REDUCE
    ENG SHUTDOWN LIST|IF IT SHAKES`),
        T('land', 'windshield', 'Para-brisa trincado', 'Cracked windshield', 'list', 'list', null, `W/S HEAT|AFFECTED SIDE OFF
    CABIN DIFF PRESSURE|REDUCE
    AIRSPEED|REDUCE
    MASK OR GOGGLES|DON
    #IF IT BREAKS
    CABIN|DEPRESSURIZE
    COCKPIT DOOR|CLOSE
    ${LOWALT}
    #NO VIEW ON EITHER SIDE
    AIRSPEED|BELOW 140 KT
    SIDE WINDOW|REMOVE`),
        T('land', 'door', 'Porta destravada', 'Door light', 'show', 'lamp', ['DOOR', 'DOOR'], `#FORWARD
    SEAT BELTS|ON
    CABIN CREW|CHECK LOCK MARKS
    ${LOWALT}
    CABIN|DEPRESSURIZE
    DOOR HANDLE|PUSH
    LAND|NEAREST SUITABLE AIRPORT
    #CARGO
    MANEUVERS|SMOOTH
    BEFORE TAKEOFF|CHECK BY EYE
    #SERVICE
    AIRSPEED|KEEP IT LOW`),
        T('land', 'cold', 'Pouso abaixo de -40 \u00b0C', 'Landing below -40 \u00b0C', 'list', 'normal', null, 'DESCENT RATE|BELOW 300 FPM\nAFTER LANDING|REPORT'),
        T('land', 'damage', 'Dano estrutural', 'Structural damage', 'list', 'list', null, `AIRSPEED|BELOW 170 KT IF ROUGH
    LOAD|BELOW 1.7 G
    AILERON + RUDDER|BELOW 30 %
    #FUSELAGE DAMAGED
    ${MANUAL}
    MAN CONTROLLER|UP
    ${LOWALT}
    #CABIN DIFF AT ZERO
    PRESS MODE|DUMP
    #LANDING
    DESCENT RATE|BELOW 300 FPM`),
    ];
    // ---- what the aircraft can answer by itself; i = the affected side, 1 or 2 ----
    const get = (s, n) => s.get(n, 'number'), on = (s, n) => s.get(n, 'bool') > 0, sw$1 = (s, id) => get(s, 'L:EMB120_SW_' + id), out = (s, id) => on(s, 'L:EMB120_CB_' + id);
    const pct = (s, n) => s.get(n, 'percent'), two = (f) => f(1) && f(2), kt = (s) => s.get('AIRSPEED INDICATED', 'knots'), ft = (s) => s.get('INDICATED ALTITUDE', 'feet');
    const flap = (s) => s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees'), legs = (s, f) => ['LEFT', 'CENTER', 'RIGHT'].every((g) => f(pct(s, `GEAR ${g} POSITION`)));
    const alt = (s, i) => on(s, `GENERAL ENG MASTER ALTERNATOR:${i}`), pumps = (i) => (i === 1 ? ['PMP_LF', 'PMP_LR'] : ['PMP_RF', 'PMP_RR']);
    const MEASURES = {
        'POWER LEVER|FLT IDLE': (s, i) => pct(s, `GENERAL ENG THROTTLE LEVER POSITION:${i}`) < 3, 'POWER LEVERS|FLT IDLE': (s) => two((k) => pct(s, `GENERAL ENG THROTTLE LEVER POSITION:${k}`) < 3),
        'CONDITION LEVER|FEATHER': (s, i) => pct(s, `GENERAL ENG PROPELLER LEVER POSITION:${i}`) < 3, 'CONDITION LEVER|FUEL CUTOFF': (s, i) => pct(s, `GENERAL ENG MIXTURE LEVER POSITION:${i}`) < 1, 'CONDITION LEVERS|FUEL CUTOFF': (s) => two((k) => pct(s, `GENERAL ENG MIXTURE LEVER POSITION:${k}`) < 1),
        'CONDITION LEVERS|MAX RPM': (s) => two((k) => pct(s, `GENERAL ENG PROPELLER LEVER POSITION:${k}`) > 97), 'ELEC FEATHER|FEATHER': (s, i) => sw$1(s, `FTHR${i}`) > 0, 'ELEC FEATHER|FEATHER IF NEEDED': (s, i) => sw$1(s, `FTHR${i}`) > 0 || on(s, `PROP FEATHERED:${i}`),
        'FIRE HANDLE|PULL': (s, i) => on(s, `L:EMB120_FIRE_HANDLE_${i}`), 'FIRE HANDLES|PULL BOTH': (s) => two((k) => on(s, `L:EMB120_FIRE_HANDLE_${k}`)), 'BOTTLE A|DISCHARGE': (s, i) => get(s, 'L:EMB120_AGENT_A') === i, 'BOTTLE B|DISCHARGE': (s, i) => get(s, 'L:EMB120_AGENT_B') === i, 'BOTTLE B|IF REQUIRED': (s, i) => get(s, 'L:EMB120_AGENT_B') === i, 'BAGGAGE BOTTLE|DISCHARGE': (s) => get(s, 'L:EMB120_AGENT_BAG') > 0,
        'MAIN GEN (AFFECTED)|OFF': (s, i) => !alt(s, i), 'MAIN GEN (AFFECTED)|ON': (s, i) => alt(s, i), 'MAIN GENS|OFF': (s) => two((k) => !alt(s, k)), 'MAIN GENS|ON': (s) => two((k) => alt(s, k)), 'MAIN GEN 1|ON': (s) => alt(s, 1), 'MAIN GEN 2|ON': (s) => alt(s, 2), 'MAIN GEN 2|OFF': (s) => !alt(s, 2),
        'AUX GEN (AFFECTED)|OFF': (s, i) => sw$1(s, `AUXG${i}`) === 0, 'AUX GENS|OFF': (s) => two((k) => sw$1(s, `AUXG${k}`) === 0), 'AUX GENS|ON': (s) => two((k) => sw$1(s, `AUXG${k}`) > 0), 'AUX GEN 1|ON': (s) => sw$1(s, 'AUXG1') > 0, 'AUX GEN 1|OFF': (s) => sw$1(s, 'AUXG1') === 0,
        'ELEC EMERGENCY|EMERG': (s) => sw$1(s, 'EMERG') > 0, 'ELEC EMERGENCY|NORMAL': (s) => sw$1(s, 'EMERG') === 0, 'PWR SELECT|OFF': (s) => !on(s, 'ELECTRICAL MASTER BATTERY:1') && sw$1(s, 'EXT') === 0, 'PWR SELECT|BATT': (s) => on(s, 'ELECTRICAL MASTER BATTERY:1'), 'BUS TIES|OFF': (s) => two((k) => sw$1(s, `TIE${k}`) === 0), 'BUS TIE 1|OFF': (s) => sw$1(s, 'TIE1') === 0, 'BUS TIE 1|ON': (s) => sw$1(s, 'TIE1') > 0, 'BUS TIE 2|OFF': (s) => sw$1(s, 'TIE2') === 0,
        'INVERTER (AFFECTED)|OFF': (s, i) => sw$1(s, `INV${i}`) === 0, 'INVERTERS|OFF': (s) => two((k) => sw$1(s, `INV${k}`) === 0), 'RADIO MASTER NORMAL|OFF': (s) => sw$1(s, 'RMN') === 0, 'RADIO MASTER NORMAL|CHECK ON': (s) => sw$1(s, 'RMN') > 0, 'BACKUP BATT|OFF': (s) => sw$1(s, 'BKB') === 0,
        'APU + APU GEN|START / ON': (s) => pct(s, 'APU PCT RPM') > 95 && on(s, 'APU GENERATOR SWITCH:1'), 'APU GEN|OFF': (s) => !on(s, 'APU GENERATOR SWITCH:1'), 'APU|SHUT DOWN': (s) => pct(s, 'APU PCT RPM') < 50, 'APU MASTER|OFF': (s) => get(s, 'L:EMB120_APU_MASTER') === 0, 'APU BLEED|CLOSE': (s) => !on(s, 'BLEED AIR APU'), 'APU BLEED (IF LEFT)|CLOSE': (s) => !on(s, 'BLEED AIR APU'),
        'APU SHUTOFF/EXTG|CLOSE': (s) => sw$1(s, 'APUSOV') > 0, 'APU SHUTOFF/EXTG|EXTG': (s) => sw$1(s, 'APUSOV') === 2, 'BREAKER C15|PULL': (s) => out(s, 'C15'),
        'AUTOFEATHER|OFF': (s) => sw$1(s, 'AFTHR') === 0, 'PROP SYNC|OFF': (s) => sw$1(s, 'PSYNC') === 0, 'FUEL PUMPS (AFFECTED)|OFF': (s, i) => pumps(i).every((k) => sw$1(s, k) === 0), 'RIGHT FUEL PUMPS|OFF': (s) => pumps(2).every((k) => sw$1(s, k) === 0), 'FUEL PUMP|ONE ON': (s, i) => pumps(i).some((k) => sw$1(s, k) === 2), 'OPPOSITE FUEL PUMP|ON': (s, i) => pumps(3 - i).some((k) => sw$1(s, k) === 2), 'CROSSFEED|OPEN': (s) => sw$1(s, 'XFEED') > 0, 'CROSSFEED|CLOSE': (s) => sw$1(s, 'XFEED') === 0,
        'EEC (AFFECTED)|MAN': (s, i) => sw$1(s, `EEC${i}`) === 0, 'BETA BREAKER C2 / C3|PULL AFFECTED': (s, i) => out(s, `C${1 + i}`), 'IGNITION|AUTO': (s, i) => get(s, `TURB ENG IGNITION SWITCH EX1:${i}`) === 1, 'IGNITION|OFF': (s, i) => get(s, `TURB ENG IGNITION SWITCH EX1:${i}`) === 0,
        'ENG BLEED (AFFECTED)|CLOSE': (s, i) => sw$1(s, `BLD${i}`) === 0, 'ENG BLEED (AFFECTED)|LOW': (s, i) => sw$1(s, `BLD${i}`) === 1, 'ENG BLEED (AFFECTED)|AUTO': (s, i) => sw$1(s, `BLD${i}`) === 2, 'ENG BLEEDS|LOW OR AUTO': (s) => two((k) => sw$1(s, `BLD${k}`) > 0), 'ENG BLEEDS|CLOSE': (s) => two((k) => sw$1(s, `BLD${k}`) === 0), 'CROSSBLEED|OPEN': (s) => sw$1(s, 'XBLD') > 0, 'CROSSBLEED|CLOSE': (s) => sw$1(s, 'XBLD') === 0,
        'PACK (AFFECTED)|OFF': (s, i) => sw$1(s, `PACK${i}`) === 0, 'PACK (AFFECTED)|LOW': (s, i) => sw$1(s, `PACK${i}`) === 1, 'PACK (AFFECTED)|NORM': (s, i) => sw$1(s, `PACK${i}`) === 2, 'PACK (AFFECTED)|LOW OR NORM': (s, i) => [1, 2].includes(sw$1(s, `PACK${i}`)), 'PACKS|OFF': (s) => two((k) => sw$1(s, `PACK${k}`) === 0), 'TEMP KNOB (AFFECTED)|FULL COLD': (s, i) => sw$1(s, `TEMP${i}`) <= 5, 'RAM AIR|OPEN': (s) => sw$1(s, 'RAM') > 0,
        'PRESS MODE|MAN': (s) => sw$1(s, 'PRSYS') === 1, 'PRESS MODE|DUMP': (s) => sw$1(s, 'PRSYS') === 2, 'RECIRC + GASPER|OFF': (s) => two((k) => sw$1(s, `RECIRC${k}`) === 0) && sw$1(s, 'GASP') === 0, 'RECIRC FANS|OFF': (s) => two((k) => sw$1(s, `RECIRC${k}`) === 0), 'ALTITUDE|25000 FT OR BELOW': (s) => ft(s) <= 25200, 'ALTITUDE|15000 FT OR BELOW': (s) => ft(s) <= 15200,
        'LANDING GEAR|DOWN': (s) => legs(s, (v) => v > 99), 'LANDING GEAR|UP': (s) => legs(s, (v) => v < 1), 'FLAPS|15': (s) => Math.abs(flap(s) - 15) < 1, 'FLAPS|25': (s) => Math.abs(flap(s) - 25) < 1, 'FLAPS|45': (s) => Math.abs(flap(s) - 45) < 1,
        'FREE FALL SELECTOR|EMERGENCY': (s) => on(s, 'L:EMB120_FF_SEL'), 'NOSE GEAR|PULL, WAIT GREEN': (s) => pct(s, 'GEAR CENTER POSITION') > 99, 'LEFT GEAR|PULL, WAIT GREEN': (s) => pct(s, 'GEAR LEFT POSITION') > 99, 'RIGHT GEAR|PULL, WAIT GREEN': (s) => pct(s, 'GEAR RIGHT POSITION') > 99, 'GEAR LIGHTS|CHECK 3 GREEN': (s) => legs(s, (v) => v > 99),
        'OVERRIDE SWITCH|DOORS': (s) => get(s, 'L:EMB120_GEAR_OVRD') >= 1, 'OVERRIDE SWITCH|GEAR/DOORS': (s) => get(s, 'L:EMB120_GEAR_OVRD') === 2, 'AILERON DISCONNECT|PULL': (s) => on(s, 'L:EMB120_AIL_DISC'), 'ELEVATOR DISCONNECT|PULL': (s) => on(s, 'L:EMB120_ELEV_DISC'),
        'AUTOPILOT|OFF': (s) => !on(s, 'AUTOPILOT MASTER'), 'AUTOPILOT|ENGAGE': (s) => on(s, 'AUTOPILOT MASTER'), 'YAW DAMPER|OFF': (s) => !on(s, 'AUTOPILOT YAW DAMPER'), 'RUDDER SW (AFFECTED)|OFF': (s, i) => sw$1(s, `RUD${i}`) === 0, 'GREEN RUDDER SW|OFF': (s) => sw$1(s, 'RUD1') === 0, 'GREEN RUDDER SW|ON': (s) => sw$1(s, 'RUD1') > 0, 'BLUE RUDDER SW|OFF': (s) => sw$1(s, 'RUD2') === 0, 'BOTH RUDDER SW|OFF': (s) => two((k) => sw$1(s, `RUD${k}`) === 0), 'BOTH RUDDER SW|ON': (s) => two((k) => sw$1(s, `RUD${k}`) > 0),
        'BREAKERS D19 D20 D21|PULL FOR COMPUTER 1': (s) => ['D19', 'D20', 'D21'].every((b) => out(s, b)), 'BREAKERS D22 D23 D24|PULL FOR COMPUTER 2': (s) => ['D22', 'D23', 'D24'].every((b) => out(s, b)), 'AHRS BREAKERS|PULL BOTH': (s, i) => (i === 1 ? ['G18', 'G19'] : ['G20', 'G21']).every((b) => out(s, b)), 'BREAKERS H8 + J25|PULL': (s) => out(s, 'H8') && out(s, 'J25'), 'GPWS BREAKER H27|PULL IF REQUIRED': (s) => out(s, 'H27'), 'GPWS BREAKER J25|PULL': (s) => out(s, 'J25'),
        'GREEN ELEC PUMP|OFF': (s) => sw$1(s, 'HYD1') === 0, 'BLUE ELEC PUMP|OFF': (s) => sw$1(s, 'HYD2') === 0, 'ELEC HYD PUMPS|OFF': (s) => two((k) => sw$1(s, `HYD${k}`) === 0), 'ELEC PUMP (AFFECTED)|ON': (s, i) => sw$1(s, `HYD${i}`) === 2, 'ELEC PUMP (AFFECTED)|OFF': (s, i) => sw$1(s, `HYD${i}`) === 0,
        'EMERG LIGHTS|OFF, ON FOR APPROACH': (s) => sw$1(s, 'EMLT') === 0, 'ELT|ON': (s) => sw$1(s, 'ELT') > 0,
        'ANTI-SKID|OFF': (s) => sw$1(s, 'ASK_O') + sw$1(s, 'ASK_I') === 0, 'ANTI-SKID|CHECK ON': (s) => sw$1(s, 'ASK_O') > 0 && sw$1(s, 'ASK_I') > 0, 'ANTI-SKID (AFFECTED)|OFF': (s, i) => sw$1(s, i === 1 ? 'ASK_O' : 'ASK_I') === 0, 'W/S HEAT (AFFECTED)|OFF': (s, i) => sw$1(s, `WSH${i}`) === 0, 'R WINDSHIELD HEAT|OFF': (s) => sw$1(s, 'WSH2') === 0, 'INLET DE-ICE (AFFECTED)|OFF': (s, i) => sw$1(s, `INL${i}`) === 0, 'AOA HEAT (AFFECTED)|OFF': (s, i) => sw$1(s, `AOA${i}`) === 0, 'SLIP HEAT|OFF': (s) => sw$1(s, 'SLIP') === 0, 'STALL SWITCH (AFFECTED)|OFF': (s, i) => sw$1(s, `STLS${i}`) > 0,
        'DE-ICE BOOTS|OFF': (s) => sw$1(s, 'LETMR') === 1, 'DE-ICE BOOTS|TIMER 1 OR 2': (s) => sw$1(s, 'LETMR') !== 1, 'AIRSPEED|ABOVE 165 KT': (s) => kt(s) > 165, 'AIRSPEED|BELOW 200 KT': (s) => kt(s) < 200, 'AIRSPEED|BELOW 140 KT': (s) => kt(s) < 140, 'AIRSPEED|125 KT MIN': (s) => kt(s) >= 125, 'AIRSPEED|110 KT OR MORE': (s) => kt(s) >= 110,
        'DSPL XFR (AFFECTED)|PRESS': (s, i) => sw$1(s, `DSPX_${i}`) > 0, 'ATT + HDG XFR (AFFECTED)|PRESS': (s, i) => sw$1(s, `ATTX_${i}`) > 0 && sw$1(s, `HDGX_${i}`) > 0, 'COMPOSITE (AFFECTED)|EHSI': (s, i) => sw$1(s, `COMP_${i}`) === 2, 'PARK BRAKE|SET': (s) => on(s, 'BRAKE PARKING POSITION'), 'SEAT BELTS|ON': (s) => sw$1(s, 'BELTS') > 0, 'NO SMOKING|ON': (s) => sw$1(s, 'NOSMK') === 2, 'EMERG LIGHTS|ON': (s) => sw$1(s, 'EMLT') === 2, 'TRANSPONDER|7700': (s) => s.get('TRANSPONDER CODE:1', 'number') === 7700,
    };
    /** Steps done by a tap here, since the cockpit has no way to do them: the bottles. */
    const BOTTLES = { 'BOTTLE A|DISCHARGE': 'A', 'BOTTLE B|DISCHARGE': 'B', 'BOTTLE B|IF REQUIRED': 'B', 'BAGGAGE BOTTLE|DISCHARGE': 'BAG' };

    /** The tablet's words in French, German, Italian and Spanish, by the English ones. Where one English word stands for two things, the Portuguese one follows after a '#'. {0} is the first value. tools/test-efb.mjs checks that none is missing. */
    const WORDS = {
        'Descent in 5 NM. Prepare the approach.': ["Descente dans 5 NM. Pr\u00e9parez l'approche.", 'Sinkflug in 5 NM. Anflug vorbereiten.', "Discesa tra 5 NM. Prepara l'avvicinamento.", 'Descenso en 5 NM. Prepare la aproximaci\u00f3n.'],
        "{0} is not in the sim's database": ["{0} n'est pas dans la base du simulateur", '{0} fehlt in der Datenbank des Simulators', '{0} non \u00e8 nel database del simulatore', '{0} no est\u00e1 en la base del simulador'],
        'Departure airport (ICAO code)': ['A\u00e9roport de d\u00e9part (code OACI)', 'Startflughafen (ICAO-Code)', 'Aeroporto di partenza (codice ICAO)', 'Aeropuerto de salida (c\u00f3digo OACI)'],
        'Arrival airport (ICAO code)': ["A\u00e9roport d'arriv\u00e9e (code OACI)", 'Zielflughafen (ICAO-Code)', 'Aeroporto di arrivo (codice ICAO)', 'Aeropuerto de llegada (c\u00f3digo OACI)'],
        ' and ': [' et ', ' und ', ' e ', ' y '],
        '{0} METAR applied': ['METAR de {0} appliqu\u00e9', 'METAR von {0} \u00fcbernommen', 'METAR di {0} applicato', 'METAR de {0} aplicado'],
        'No METAR for {0} now': ['Pas de METAR pour {0}', 'Kein METAR f\u00fcr {0}', 'Nessun METAR per {0}', 'No hay METAR de {0}'],
        'Weather in the sim: {0} \u00b0C, QNH {1}, wind {2}/{3} kt': ['M\u00e9t\u00e9o du simulateur\u00a0: {0} \u00b0C, QNH {1}, vent {2}/{3} kt', 'Wetter im Simulator: {0} \u00b0C, QNH {1}, Wind {2}/{3} kt', 'Meteo del simulatore: {0} \u00b0C, QNH {1}, vento {2}/{3} kt', 'Tiempo del simulador: {0} \u00b0C, QNH {1}, viento {2}/{3} kt'],
        'SimBrief name or number': ['Nom ou num\u00e9ro SimBrief', 'SimBrief-Name oder -Nummer', 'Nome o numero SimBrief', 'Usuario o n\u00famero de SimBrief'],
        'The latest SimBrief plan is {0} to {1}, and this is {2} to {3}. Change the whole flight?': ["Le dernier plan SimBrief va de {0} \u00e0 {1}, et ici c'est {2} \u00e0 {3}. Changer tout le vol\u00a0?", 'Der neueste SimBrief-Plan ist {0} nach {1}, hier steht {2} nach {3}. Den ganzen Flug wechseln?', "L'ultimo piano SimBrief \u00e8 {0} - {1}, qui c'\u00e8 {2} - {3}. Cambiare tutto il volo?", 'El \u00faltimo plan de SimBrief es {0} a {1}, y aqu\u00ed est\u00e1 {2} a {3}. \u00bfCambiar todo el vuelo?'],
        'Change it': ['Changer', 'Wechseln', 'Cambia volo', 'Cambiar'],
        'No answer from SimBrief': ['Pas de r\u00e9ponse de SimBrief', 'Keine Antwort von SimBrief', 'Nessuna risposta da SimBrief', 'SimBrief no responde'],
        '{0} over the limit of {1}': ['{0} de plus que la limite de {1}', '{0} \u00fcber der Grenze von {1}', '{0} oltre il limite di {1}', '{0} por encima del l\u00edmite de {1}'],
        'SimBrief has {0}: another empty weight': ['SimBrief compte {0}\u00a0: autre masse \u00e0 vide', 'SimBrief rechnet {0}: andere Leermasse', 'SimBrief conta {0}: altro peso a vuoto', 'SimBrief cuenta {0}: otro peso vac\u00edo'],
        'SimBrief: {0} to {1}': ['SimBrief\u00a0: {0} \u00e0 {1}', 'SimBrief: {0} nach {1}', 'SimBrief: {0} - {1}', 'SimBrief: {0} a {1}'],
        'Passengers': ['Passagers', 'Passagiere', 'Passeggeri', 'Pasajeros'],
        'The plan has {0}, {1} fit': ['Le plan en a {0}, il y a {1} places', 'Der Plan hat {0}, Platz ist f\u00fcr {1}', 'Il piano ne ha {0}, ce ne stanno {1}', 'El plan tiene {0}, caben {1}'],
        'Baggage': ['Bagages', 'Gep\u00e4ck', 'Bagagli', 'Equipaje'],
        '{0} of the plan do not fit': ['{0} du plan ne rentrent pas', '{0} aus dem Plan passen nicht', '{0} del piano non ci stanno', '{0} del plan no caben'],
        'Fuel': ['Carburant', 'Kraftstoff', 'Carburante', 'Combustible'],
        'The plan wants {0}, {1} fit': ['Le plan demande {0}, il en rentre {1}', 'Der Plan will {0}, es passen {1}', 'Il piano chiede {0}, ci sta {1}', 'El plan pide {0}, caben {1}'],
        'Zero fuel': ['Sans carburant', 'Ohne Kraftstoff', 'Zero carburante', 'Cero combustible'],
        'Takeoff': ['D\u00e9collage', 'Start', 'Decollo', 'Despegue'],
        'Landing': ['Atterrissage', 'Landung', 'Atterraggio', 'Aterrizaje'],
        'Nothing is on board yet. In Weights, tap Board and Fuel.': ["Rien n'est encore \u00e0 bord. Dans Masses, touchez Embarquer et Remplir.", 'Noch ist nichts an Bord. Unter Massen auf Einsteigen und Tanken tippen.', "A bordo non c'\u00e8 ancora nulla. In Pesi, tocca Imbarca e Rifornisci.", 'A\u00fan no hay nada a bordo. En Pesos, toque Embarcar y Repostar.'],
        'The sim has no planned route': ["Le simulateur n'a pas de route pr\u00e9vue", 'Der Simulator hat keine geplante Route', 'Il simulatore non ha una rotta pianificata', 'El simulador no tiene ruta planificada'],
        "The sim's route was read": ['Route du simulateur lue', 'Route des Simulators gelesen', 'Rotta del simulatore letta', 'Ruta del simulador le\u00edda'],
        'The sim did not answer': ["Le simulateur n'a pas r\u00e9pondu", 'Der Simulator hat nicht geantwortet', 'Il simulatore non ha risposto', 'El simulador no respondi\u00f3'],
        'Replace it': ['Remplacer', 'Ersetzen', 'Sostituisci', 'Reemplazar'],
        'Speeds sent to the FMC': ['Vitesses envoy\u00e9es au FMC', 'Geschwindigkeiten an FMC gesendet', "Velocit\u00e0 inviate all'FMC", 'Velocidades enviadas al FMC'],
        'Only at rest on the ground': ["Seulement \u00e0 l'arr\u00eat au sol", 'Nur im Stand am Boden', 'Solo fermi a terra', 'Solo parado en tierra'],
        'Shut the left engine down before boarding': ["Coupez le moteur gauche avant d'embarquer", 'Vor dem Einsteigen das linke Triebwerk abstellen', "Spegni il motore sinistro prima dell'imbarco", 'Apague el motor izquierdo antes de embarcar'],
        'Loading stopped: the aircraft moved': ["Chargement arr\u00eat\u00e9\u00a0: l'avion a boug\u00e9", 'Beladung gestoppt: Flugzeug hat sich bewegt', "Carico interrotto: l'aereo si \u00e8 mosso", 'Carga detenida: el avi\u00f3n se movi\u00f3'],
        'Boarding complete': ['Embarquement termin\u00e9', 'Einsteigen beendet', 'Imbarco completato', 'Embarque completo'],
        'Everyone is off': ['D\u00e9barquement termin\u00e9', 'Aussteigen beendet', 'Sbarco completato', 'Desembarque completo'],
        'Fuelling complete': ['Plein termin\u00e9', 'Betankung beendet', 'Rifornimento completato', 'Repostaje completo'],
        'No power to shut the door': ['Pas de courant pour fermer la porte', 'Kein Strom zum Schlie\u00dfen der T\u00fcr', 'Manca corrente per chiudere la porta', 'Sin energ\u00eda para cerrar la puerta'],
        'Power unit requested': ['Groupe de parc demand\u00e9', 'Bodenstrom angefordert', 'Alimentazione esterna richiesta', 'Planta externa solicitada'],
        'Shut the doors and take the power unit off first': ["Fermez d'abord les portes et retirez le groupe de parc", 'Erst T\u00fcren schlie\u00dfen und Bodenstrom trennen', "Prima chiudi le porte e stacca l'alimentazione", 'Antes cierre las puertas y quite la planta externa'],
        'Release the parking brake': ['Desserrez le frein de parc', 'Parkbremse l\u00f6sen', 'Rilascia il freno di parcheggio', 'Suelte el freno de estacionamiento'],
        'The chart did not open': ["La carte ne s'est pas ouverte", 'Die Karte lie\u00df sich nicht \u00f6ffnen', 'La carta non si \u00e8 aperta', 'La carta no se abri\u00f3'],
        'Cancel': ['Annuler', 'Abbrechen', 'Annulla', 'Cancelar'],
        'Delete': ['Effacer', 'L\u00f6schen', 'Cancella', 'Borrar'],
        '{0} (was {1})': ['{0} (avant {1})', '{0} (vorher {1})', '{0} (era {1})', '{0} (era {1})'],
        'Close': ['Fermer', 'Schlie\u00dfen', 'Chiudi', 'Cerrar'],
        'Open Weights': ['Ouvrir Masses', 'Massen \u00f6ffnen', 'Apri Pesi', 'Abrir Pesos'],
        'Night': ['Nuit', 'Nacht', 'Notte', 'Noche'],
        'Day': ['Jour', 'Tag', 'Giorno', 'D\u00eda'],
        'no METAR': ['pas de METAR', 'kein METAR', 'nessun METAR', 'sin METAR'],
        'from SimBrief': ['de SimBrief', 'von SimBrief', 'da SimBrief', 'de SimBrief'],
        "of {0}, far from the sim's time": ["de {0}, loin de l'heure du simulateur", 'von {0}, weit weg von der Simulatorzeit', "delle {0}, lontano dall'ora del simulatore", 'de las {0}, lejos de la hora del simulador'],
        '{0} m to spare': ['{0} m de marge', '{0} m Reserve', '{0} m di margine', 'Sobran {0} m'],
        'Too short': ['Trop courte', 'Zu kurz', 'Troppo corta', 'No alcanza'],
        'Altitude above the table': ['Altitude hors du tableau', 'H\u00f6he \u00fcber der Tabelle', 'Altitudine oltre la tabella', 'Altitud fuera de la tabla'],
        'Temperature above the table': ['Temp\u00e9rature hors du tableau', 'Temperatur \u00fcber der Tabelle', 'Temperatura oltre la tabella', 'Temperatura fuera de la tabla'],
        'Weight above the table': ['Masse hors du tableau', 'Masse \u00fcber der Tabelle', 'Peso oltre la tabella', 'Peso fuera de la tabla'],
        'Fetching the charts...': ['Recherche des cartes...', 'Karten werden geladen...', 'Ricerca delle carte...', 'Buscando las cartas...'],
        '{0} has no charts for {1}. Try the other source.': ["{0} n'a pas de cartes pour {1}. Essayez l'autre source.", '{0} hat keine Karten f\u00fcr {1}. Versuchen Sie die andere Quelle.', "{0} non ha carte per {1}. Prova l'altra fonte.", '{0} no tiene cartas de {1}. Pruebe la otra fuente.'],
        'The sim did not answer.': ["Le simulateur n'a pas r\u00e9pondu.", 'Der Simulator hat nicht geantwortet.', 'Il simulatore non ha risposto.', 'El simulador no respondi\u00f3.'],
        'Choose a chart from the list.': ['Choisissez une carte dans la liste.', 'Eine Karte aus der Liste w\u00e4hlen.', 'Scegli una carta dalla lista.', 'Elija una carta de la lista.'],
        'Opening the chart...': ['Ouverture de la carte...', 'Karte wird ge\u00f6ffnet...', 'Apertura della carta...', 'Abriendo la carta...'],
        'This chart carries no position': ["Cette carte n'a pas de position", 'Diese Karte hat keine Position', 'Questa carta non ha posizione', 'Esta carta no tiene posici\u00f3n'],
        'The aircraft is off this chart': ["L'avion est hors de cette carte", 'Das Flugzeug ist au\u00dferhalb dieser Karte', "L'aereo \u00e8 fuori da questa carta", 'El avi\u00f3n est\u00e1 fuera de esta carta'],
        'Airport': ['A\u00e9roport', 'Flughafen', 'Aeroporto', 'Aeropuerto'],
        'Departure': ['D\u00e9part', 'Abflug', 'Partenza', 'Salida'],
        'Arrival': ['Arriv\u00e9e', 'Ankunft', 'Arrivo', 'Llegada'],
        'Approach': ['Approche', 'Anflug', 'Avvicin.', 'Aproxim.'],
        'Leave full screen': ['Quitter le plein \u00e9cran', 'Vollbild verlassen', 'Esci da schermo intero', 'Salir de pantalla completa'],
        'Full screen': ['Plein \u00e9cran', 'Vollbild', 'Schermo intero', 'Pantalla completa'],
        'Map': ['Carte', 'Karte', 'Mappa', 'Mapa'],
        'Follow': ['Suivre', 'Folgen', 'Segui', 'Seguir'],
        'Draw': ['Dessiner', 'Zeichnen', 'Disegna', 'Dibujar'],
        'Erase': ['Effacer', 'L\u00f6schen', 'Cancella', 'Borrar'],
        'Page': ['Page', 'Seite', 'Pag.', 'P\u00e1g.'],
        'Unpin': ['D\u00e9tacher', 'L\u00f6sen', 'Stacca', 'Soltar'],
        'Pin': ['\u00c9pingler', 'Anheften', 'Fissa', 'Fijar'],
        'Other': ['Autre', 'Andere', 'Altro', 'Otro'],
        'Airport (ICAO)': ['A\u00e9roport (OACI)', 'Flughafen (ICAO)', 'Aeroporto (ICAO)', 'Aeropuerto (OACI)'],
        'No charts in this group.': ['Aucune carte dans ce groupe.', 'Keine Karten in dieser Gruppe.', 'Nessuna carta in questo gruppo.', 'No hay cartas en este grupo.'],
        'more': ['plus', 'mehr', 'altre', 'm\u00e1s'],
        'Pinned': ['\u00c9pingl\u00e9es', 'Angeheftet', 'Fissate', 'Fijadas'],
        'Open a chart and tap Pin.': ['Ouvrez une carte et touchez \u00c9pingler.', 'Karte \u00f6ffnen und auf Anheften tippen.', 'Apri una carta e tocca Fissa.', 'Abra una carta y toque Fijar.'],
        'FAA (US)': ['FAA (\u00c9.-U.)', 'FAA (USA)', 'FAA (USA)', 'FAA (EE. UU.)'],
        'Descent, {0} NM before': ['Descente, {0} NM avant', 'Sinkflug, {0} NM vorher', 'Discesa, {0} NM prima', 'Descenso, {0} NM antes'],
        'Top of climb': ['Fin de mont\u00e9e', 'Ende des Steigflugs', 'Fine salita', 'Fin del ascenso'],
        'Flight': ['Vol', 'Flug', 'Volo', 'Vuelo'],
        'No plan loaded': ['Aucun plan charg\u00e9', 'Kein Plan geladen', 'Nessun piano caricato', 'Ning\u00fan plan cargado'],
        'Bring the flight from SimBrief, or read the route planned on the sim map.': ['Importez le vol de SimBrief, ou lisez la route pr\u00e9vue sur la carte du simulateur.', 'Den Flug aus SimBrief holen oder die auf der Simulatorkarte geplante Route lesen.', 'Importa il volo da SimBrief o leggi la rotta pianificata sulla mappa del simulatore.', 'Traiga el vuelo de SimBrief o lea la ruta planificada en el mapa del simulador.'],
        'Fetching...': ['Recherche...', 'Wird geladen...', 'Ricerca...', 'Buscando...'],
        'Import from SimBrief': ['Importer de SimBrief', 'Aus SimBrief holen', 'Importa da SimBrief', 'Importar de SimBrief'],
        "Read the sim's route": ['Lire la route du simulateur', 'Route des Simulators lesen', 'Leggi rotta del simulatore', 'Leer ruta del simulador'],
        "The tablet fills in the cockpit's FMC. Check the route there before you fly it.": ['La tablette remplit le FMC du cockpit. V\u00e9rifiez-y la route avant de voler.', 'Das Tablet f\u00fcllt das FMC im Cockpit. Die Route dort vor dem Flug pr\u00fcfen.', "Il tablet compila l'FMC di bordo. Controlla l\u00ec la rotta prima di volare.", 'La tableta rellena el FMC de la cabina. Revise all\u00ed la ruta antes de volar.'],
        'Waiting for the FMC...': ['En attente du FMC...', 'Warten auf das FMC...', "In attesa dell'FMC...", 'Esperando al FMC...'],
        'The FMC has the whole route.': ['Le FMC a toute la route.', 'Das FMC hat die ganze Route.', "L'FMC ha tutta la rotta.", 'El FMC tiene toda la ruta.'],
        "Not in the sim's database: {0}. The rest was loaded.": ['Absent de la base du simulateur\u00a0: {0}. Le reste est charg\u00e9.', 'Nicht in der Datenbank: {0}. Der Rest wurde geladen.', 'Non \u00e8 nel database del simulatore: {0}. Il resto \u00e8 caricato.', 'No est\u00e1 en la base del simulador: {0}. El resto se carg\u00f3.'],
        'The FMC did not answer. It needs power.': ["Le FMC n'a pas r\u00e9pondu. Il lui faut du courant.", 'Das FMC hat nicht geantwortet. Es braucht Strom.', "L'FMC non ha risposto. Ha bisogno di corrente.", 'El FMC no respondi\u00f3. Necesita energ\u00eda.'],
        'to': ['\u00e0', 'nach', 'a', 'a'],
        'Read from sim': ['Lire du simulateur', 'Aus Simulator lesen', 'Leggi dal simulatore', 'Leer del simulador'],
        'Update SimBrief': ['Actualiser SimBrief', 'SimBrief neu laden', 'Aggiorna SimBrief', 'Actualizar SimBrief'],
        'Flight profile': ['Profil du vol', 'Flugprofil', 'Profilo del volo', 'Perfil del vuelo'],
        '{0} NM, {1} to go': ['{0} NM, encore {1}', '{0} NM, noch {1}', '{0} NM, mancano {1}', '{0} NM, faltan {1}'],
        'Plan': ['Plan', 'Plan', 'Piano', 'Plan'],
        'Open the whole OFP': ["Ouvrir l'OFP complet", 'Ganzen OFP \u00f6ffnen', "Apri l'OFP completo", 'Abrir el OFP completo'],
        'Alternate': ['D\u00e9gagement', 'Ausweich', 'Alternato', 'Alternativo'],
        'Wind on the way': ['Vent en route', 'Wind auf Strecke', 'Vento in rotta', 'Viento en ruta'],
        'Block fuel': ['Carburant bloc', 'Block', 'Blocco', 'Bloque'],
        'Trip fuel': ['\u00c9tape', 'Strecke', 'Viaggio', 'Viaje'],
        'Reserve': ['R\u00e9serve', 'Reserve', 'Riserva', 'Reserva'],
        'Against the plan': ['Par rapport au plan', 'Gegen\u00fcber Plan', 'Rispetto al piano', 'Respecto al plan'],
        'At destination': ['\u00c0 destination', 'Am Ziel', 'A destinazione', 'En destino'],
        'Send to the aircraft': ["Envoyer \u00e0 l'avion", 'Ans Flugzeug senden', "Invia all'aereo", 'Enviar al avi\u00f3n'],
        'Send to the FMC again': ['Renvoyer au FMC', 'Erneut ans FMC senden', "Invia di nuovo all'FMC", 'Enviar de nuevo al FMC'],
        'Send the route to the FMC': ['Envoyer la route au FMC', 'Route ans FMC senden', "Invia la rotta all'FMC", 'Enviar la ruta al FMC'],
        'Moving': ['En mouvement', 'In Bewegung', 'In movimento', 'En movimiento'],
        'Shut': ['Ferm\u00e9e', 'Zu', 'Chiusa', 'Cerrada'],
        'Ready to call': ['Pr\u00eat \u00e0 appeler', 'Bereit', 'Pronto da chiamare', 'Listo para llamar'],
        'Not available here': ['Pas disponible ici', 'Hier nicht verf\u00fcgbar', 'Non disponibile qui', 'No disponible aqu\u00ed'],
        'Skipped': ['Ignor\u00e9', '\u00dcbersprungen', 'Saltato', 'Omitido'],
        'On its way': ['En chemin', 'Unterwegs', 'In arrivo', 'En camino'],
        'Pushing': ['Repoussage', 'Schiebt', 'In spinta', 'Empujando'],
        'Finished': ['Termin\u00e9', 'Fertig', 'Finito', 'Terminado'],
        'Tail to the left': ['Queue \u00e0 gauche', 'Heck nach links', 'Coda a sinistra', 'Cola a la izquierda'],
        'Tail to the right': ['Queue \u00e0 droite', 'Heck nach rechts', 'Coda a destra', 'Cola a la derecha'],
        'Pushing back': ['Repoussage en arri\u00e8re', 'Schiebt zur\u00fcck', 'Spinta indietro', 'Empujando hacia atr\u00e1s'],
        'In flight': ['En vol', 'Im Flug', 'In volo', 'En vuelo'],
        'Shut doors, power unit off.': ['Portes ferm\u00e9es, groupe retir\u00e9.', 'T\u00fcren zu, Bodenstrom weg.', 'Porte chiuse, alimentazione staccata.', 'Puertas cerradas, planta quitada.'],
        'Release the parking brake.': ['Desserrez le frein de parc.', 'Parkbremse l\u00f6sen.', 'Rilascia il freno di parcheggio.', 'Suelte el freno de estacionamiento.'],
        'Ready.': ['Pr\u00eat.', 'Bereit.', 'Pronto.', 'Listo.'],
        'door open': ['porte ouverte', 'T\u00fcr offen', 'porta aperta', 'puerta abierta'],
        'hold open': ['soute ouverte', 'Frachtraum offen', 'stiva aperta', 'bodega abierta'],
        'power unit on': ['groupe branch\u00e9', 'Bodenstrom an', 'alimentazione collegata', 'planta conectada'],
        'fuel hatch open': ['trappe carburant ouverte', 'Tankklappe offen', 'sportello carburante aperto', 'tapa de combustible abierta'],
        'Ground': ['Sol', 'Boden', 'Terra', 'Tierra'],
        'Aircraft moving: doors and power locked': ['Avion en mouvement\u00a0: portes et courant verrouill\u00e9s', 'Flugzeug rollt: T\u00fcren und Strom gesperrt', 'Aereo in movimento: porte e corrente bloccate', 'Avi\u00f3n en movimiento: puertas y energ\u00eda bloqueadas'],
        'Only on the ground': ['Seulement au sol', 'Nur am Boden', 'Solo a terra', 'Solo en tierra'],
        'Door and stairs': ['Porte et escalier', 'T\u00fcr und Treppe', 'Porta e scaletta', 'Puerta y escalera'],
        'Baggage hold': ['Soute \u00e0 bagages', 'Frachtraum', 'Stiva bagagli', 'Bodega'],
        'Power unit': ['Groupe de parc', 'Bodenstrom', 'Alimentazione est.', 'Planta externa'],
        'Standing by': ['En place', 'Steht bereit', 'In posizione', 'En su sitio'],
        'Away': ['Absent', 'Nicht da', 'Assente', 'Ausente'],
        'Parking brake': ['Frein de parc', 'Parkbremse', 'Freno di parcheggio', 'Freno de estac.'],
        'Set': ['Serr\u00e9', 'Gesetzt', 'Inserito', 'Puesto'],
        'Before leaving': ['Avant de partir', 'Vor dem Abrollen', 'Prima di partire', 'Antes de salir'],
        'Left: ': ['Reste\u00a0: ', 'Noch: ', 'Manca: ', 'Falta: '],
        'Nothing is connected.': ["Rien n'est branch\u00e9.", 'Nichts ist angeschlossen.', 'Niente \u00e8 collegato.', 'No hay nada conectado.'],
        'Chocks, covers and pins do not exist on this aircraft yet.': ["Cales, housses et goupilles n'existent pas encore sur cet avion.", 'Keile, Abdeckungen und Stifte gibt es an diesem Flugzeug noch nicht.', 'Tacchi, coperture e spine non esistono ancora su questo aereo.', 'Calzos, fundas y pasadores a\u00fan no existen en este avi\u00f3n.'],
        'Door': ['Porte', 'T\u00fcr', 'Porta', 'Puerta'],
        'Hold': ['Soute', 'Frachtraum', 'Stiva', 'Bodega'],
        'Power': ['Courant', 'Strom', 'Corrente', 'Energ\u00eda'],
        'Tug': ['Tracteur', 'Schlepper', 'Trattore', 'Remolcador'],
        'Open the GSX menu': ['Ouvrir le menu GSX', 'GSX-Men\u00fc \u00f6ffnen', 'Apri il menu GSX', 'Abrir el men\u00fa de GSX'],
        'Push back': ['Repousser', 'Zur\u00fcckschieben', 'Spingi indietro', 'Empujar'],
        'Tail left': ['Queue \u00e0 g.', 'Heck links', 'Coda a sin.', 'Cola izq.'],
        'Tail right': ['Queue \u00e0 dr.', 'Heck rechts', 'Coda a des.', 'Cola der.'],
        'Stop': ['Arr\u00eater', 'Stopp', 'Ferma', 'Parar'],
        'Wanted': ['Demand\u00e9', 'Gew\u00fcnscht', 'Richiesto', 'Pedido'],
        'On board': ['\u00c0 bord', 'An Bord', 'A bordo', 'A bordo'],
        'Tanks as wanted': ['R\u00e9servoirs au niveau demand\u00e9', 'Tanks wie gew\u00fcnscht', 'Serbatoi come richiesto', 'Tanques seg\u00fan lo pedido'],
        'Fuel now': ['Remplir maintenant', 'Jetzt tanken', 'Rifornisci ora', 'Repostar ahora'],
        'Boarding': ['Embarquement', 'Einsteigen', 'Imbarco', 'Embarque'],
        'On board: {0} of {1}': ['\u00c0 bord\u00a0: {0} sur {1}', 'An Bord: {0} von {1}', 'A bordo: {0} di {1}', 'A bordo: {0} de {1}'],
        '{0} passengers planned': ['{0} passagers pr\u00e9vus', '{0} Passagiere geplant', '{0} passeggeri previsti', '{0} pasajeros previstos'],
        'auto': ['auto', 'auto', 'auto', 'auto'],
        'Trouble': ['Panne', 'St\u00f6rung', 'Avaria', 'Falla'],
        '{0} of {1}': ['{0} sur {1}', '{0} von {1}', '{0} di {1}', '{0} de {1}'],
        'Only the cases with a known procedure.': ['Seulement les cas dont la proc\u00e9dure est connue.', 'Nur F\u00e4lle mit bekanntem Verfahren.', 'Solo i casi con procedura nota.', 'Solo los casos con procedimiento conocido.'],
        'Items with "auto" are ticked by the aircraft. Tap the others.': ["L'avion coche seul les lignes \u00ab\u00a0auto\u00a0\u00bb. Touchez les autres.", 'Punkte mit \u201eauto\u201c hakt das Flugzeug selbst ab. Die anderen antippen.', "Le voci \u00abauto\u00bb le spunta l'aereo. Tocca le altre.", 'Los puntos con \u00abauto\u00bb los marca el avi\u00f3n. Toque los dem\u00e1s.'],
        'Clear': ['Vider', 'Leeren', 'Azzera', 'Limpiar'],
        'Page {0} of {1}': ['Page {0} sur {1}', 'Seite {0} von {1}', 'Pagina {0} di {1}', 'P\u00e1gina {0} de {1}'],
        'Go on': ['Continuer', 'Weiter', 'Continua', 'Continuar'],
        'Next list': ['Liste suivante', 'N\u00e4chste Liste', 'Prossima lista', 'Lista siguiente'],
        '{0} at most': ['{0} au maximum', 'H\u00f6chstens {0}', 'Massimo {0}', 'M\u00e1ximo {0}'],
        'Weight and balance': ['Masses et centrage', 'Masse und Schwerpunkt', 'Pesi e centraggio', 'Peso y centrado'],
        'Get from SimBrief': ['Prendre de SimBrief', 'Aus SimBrief holen', 'Prendi da SimBrief', 'Traer de SimBrief'],
        'Read the aircraft': ["Lire l'avion", 'Flugzeug lesen', "Leggi dall'aereo", 'Leer del avi\u00f3n'],
        'Empty': ['Vider', 'Leeren', 'Svuota', 'Vaciar'],
        'Fill': ['Remplir', 'F\u00fcllen', 'Riempi', 'Llenar'],
        'Cabin, {0} of 30': ['Cabine, {0} sur 30', 'Kabine, {0} von 30', 'Cabina, {0} di 30', 'Cabina, {0} de 30'],
        'Tap a seat': ['Touchez un si\u00e8ge', 'Sitz antippen', 'Tocca un posto', 'Toque un asiento'],
        'Rear baggage': ['Bagages arri\u00e8re', 'Gep\u00e4ck hinten', 'Bagagli dietro', 'Equipaje atr\u00e1s'],
        'Front baggage': ['Bagages avant', 'Gep\u00e4ck vorn', 'Bagagli davanti', 'Equipaje delante'],
        'Leaving': ['D\u00e9barquement', 'Aussteigen', 'Sbarco', 'Desembarque'],
        'Real pace': ['Rythme r\u00e9el', 'Echtes Tempo', 'Ritmo reale', 'Ritmo real'],
        'At once': ["D'un coup", 'Auf einmal', 'Tutto subito', 'De una vez'],
        'On board: {0} of {1}. Rear baggage: {2}.': ['\u00c0 bord\u00a0: {0} sur {1}. Bagages arri\u00e8re\u00a0: {2}.', 'An Bord: {0} von {1}. Gep\u00e4ck hinten: {2}.', 'A bordo: {0} di {1}. Bagagli dietro: {2}.', 'A bordo: {0} de {1}. Equipaje atr\u00e1s: {2}.'],
        'Opens the door and the hold; people come in one at a time.': ['Ouvre la porte et la soute\u00a0; les gens montent un par un.', '\u00d6ffnet T\u00fcr und Frachtraum; die Leute steigen einzeln ein.', 'Apre la porta e la stiva; si sale uno alla volta.', 'Abre la puerta y la bodega; la gente sube de uno en uno.'],
        'Puts everything on board now.': ['Met tout \u00e0 bord maintenant.', 'Bringt alles sofort an Bord.', 'Mette tutto a bordo subito.', 'Pone todo a bordo ahora.'],
        'Tanks: {0}': ['R\u00e9servoirs\u00a0: {0}', 'Tanks: {0}', 'Serbatoi: {0}', 'Tanques: {0}'],
        'Under way...': ['En cours...', 'L\u00e4uft...', 'In corso...', 'En curso...'],
        'Board': ['Embarquer', 'Einsteigen', 'Imbarca', 'Embarcar'],
        'Everyone off': ['D\u00e9barquer', 'Aussteigen', 'Sbarca', 'Desembarcar'],
        'Centre of gravity': ['Centre de gravit\u00e9', 'Schwerpunkt', 'Baricentro', 'Centro de gravedad'],
        'Too heavy': ['Trop lourd', 'Zu schwer', 'Troppo pesante', 'Demasiado peso'],
        'Inside': ['Dans les limites', 'Im Bereich', 'Nei limiti', 'Dentro'],
        'Out of limits': ['Hors limites', 'Au\u00dferhalb', 'Fuori limite', 'Fuera de l\u00edmite'],
        'CG at takeoff': ['Centrage au d\u00e9collage', 'Schwerpunkt beim Start', 'Baricentro al decollo', 'CG en el despegue'],
        'Aircraft now': ['Avion maintenant', 'Flugzeug jetzt', 'Aereo ora', 'Avi\u00f3n ahora'],
        '{0} of {1} items': ['{0} sur {1} lignes', '{0} von {1} Punkten', '{0} di {1} voci', '{0} de {1} puntos'],
        'Prepare the flight': ['Pr\u00e9parer le vol', 'Flug vorbereiten', 'Prepara il volo', 'Preparar el vuelo'],
        'No plan yet': ['Pas encore de plan', 'Noch kein Plan', 'Ancora nessun piano', 'A\u00fan sin plan'],
        'See the plan and send it to the FMC': ["Voir le plan et l'envoyer au FMC", 'Plan ansehen und ans FMC senden', "Vedi il piano e invialo all'FMC", 'Ver el plan y enviarlo al FMC'],
        'Import the flight from SimBrief': ['Importer le vol de SimBrief', 'Flug aus SimBrief holen', 'Importa il volo da SimBrief', 'Importar el vuelo de SimBrief'],
        'Route, fuel and passengers at once': ["Route, carburant et passagers d'un coup", 'Route, Kraftstoff und Passagiere auf einmal', 'Rotta, carburante e passeggeri insieme', 'Ruta, combustible y pasajeros de una vez'],
        'Check weights and balance': ['V\u00e9rifier masses et centrage', 'Masse und Schwerpunkt pr\u00fcfen', 'Controlla pesi e centraggio', 'Revisar pesos y centrado'],
        '{0} passengers, CG at {1} %': ['{0} passagers, centrage \u00e0 {1} %', '{0} Passagiere, Schwerpunkt bei {1} %', '{0} passeggeri, baricentro al {1} %', '{0} pasajeros, CG en {1} %'],
        'Work out the takeoff runway': ['Calculer la piste de d\u00e9collage', 'Startstrecke berechnen', 'Calcola la pista di decollo', 'Calcular la pista de despegue'],
        'Choose the airport': ["Choisissez l'a\u00e9roport", 'Flughafen w\u00e4hlen', "Scegli l'aeroporto", 'Elija el aeropuerto'],
        'Get the charts ready': ['Pr\u00e9parer les cartes', 'Karten bereitlegen', 'Prepara le carte', 'Preparar las cartas'],
        'Pin those you will use': ['\u00c9pinglez celles du vol', 'Die ben\u00f6tigten anheften', 'Fissa quelle che userai', 'Fije las que va a usar'],
        'Runway': ['Piste', 'Piste', 'Pista', 'Pista'],
        'Climb limit': ['Limite de mont\u00e9e', 'Steiggrenze', 'Limite di salita', 'L\u00edmite de ascenso'],
        'Board and fuel': ['Embarquer et faire le plein', 'Einsteigen und tanken', 'Imbarca e rifornisci', 'Embarcar y repostar'],
        'At the stand': ['Au poste', 'Auf Position', 'Al parcheggio', 'En el puesto'],
        'Open the door and the hold': ['Ouvrir la porte et la soute', 'T\u00fcr und Frachtraum \u00f6ffnen', 'Apri porta e stiva', 'Abrir puerta y bodega'],
        'See what is connected': ['Voir ce qui est branch\u00e9', 'Sehen, was angeschlossen ist', 'Vedi che cosa \u00e8 collegato', 'Vea qu\u00e9 est\u00e1 conectado'],
        'Board the passengers': ['Embarquer les passagers', 'Passagiere einsteigen lassen', 'Imbarca i passeggeri', 'Embarcar a los pasajeros'],
        '{0} of 30, at real pace or at once': ["{0} sur 30, au rythme r\u00e9el ou d'un coup", '{0} von 30, in echtem Tempo oder auf einmal', '{0} di 30, a ritmo reale o subito', '{0} de 30, a ritmo real o de una vez'],
        '{0} wanted': ['{0} demand\u00e9s', '{0} gew\u00fcnscht', 'Richiesti {0}', '{0} pedidos'],
        'Fuel on board': ['Carburant \u00e0 bord', 'Kraftstoff an Bord', 'Carburante a bordo', 'Combustible a bordo'],
        'Leave the stand': ['Quitter le poste', 'Position verlassen', 'Lascia il parcheggio', 'Salir del puesto'],
        'Doors shut': ['Portes ferm\u00e9es', 'T\u00fcren zu', 'Porte chiuse', 'Puertas cerradas'],
        'Power unit off, doors shut': ['Retirer le groupe, fermer les portes', 'Bodenstrom trennen, T\u00fcren schlie\u00dfen', "Stacca l'alimentazione, chiudi le porte", 'Quitar la planta y cerrar las puertas'],
        'The tablet tells you if something is left': ['La tablette signale ce qui reste', 'Das Tablet meldet, was noch fehlt', 'Il tablet avvisa se manca qualcosa', 'La tableta avisa si falta algo'],
        'Call the tug': ['Appeler le tracteur', 'Schlepper rufen', 'Chiama il trattore', 'Llamar al remolcador'],
        'Back, with turns': ['En arri\u00e8re, avec virages', 'R\u00fcckw\u00e4rts, auch mit Kurve', 'Indietro, con curve', 'Hacia atr\u00e1s, con giros'],
        '{0} ground chart': ['Carte sol de {0}', 'Bodenkarte {0}', 'Carta di terra di {0}', 'Carta de tierra de {0}'],
        'With the aircraft on it': ["Avec l'avion dessus", 'Mit dem Flugzeug darauf', "Con l'aereo sopra", 'Con el avi\u00f3n encima'],
        '{0} NM to {1}': ["{0} NM jusqu'\u00e0 {1}", '{0} NM bis {1}', '{0} NM a {1}', '{0} NM hasta {1}'],
        'Follow the profile': ['Suivre le profil', 'Profil verfolgen', 'Segui il profilo', 'Seguir el perfil'],
        'Position, time and fuel at destination': ['Position, temps et carburant \u00e0 destination', 'Position, Zeit und Kraftstoff am Ziel', 'Posizione, tempo e carburante a destinazione', 'Posici\u00f3n, tiempo y combustible en destino'],
        'See the systems': ['Voir les syst\u00e8mes', 'Systeme ansehen', 'Vedi i sistemi', 'Ver los sistemas'],
        'Engines, electrics, hydraulics and fuel': ['Moteurs, \u00e9lectricit\u00e9, hydraulique et carburant', 'Triebwerke, Elektrik, Hydraulik und Kraftstoff', 'Motori, elettrico, idraulico e carburante', 'Motores, el\u00e9ctrico, hidr\u00e1ulico y combustible'],
        'Prepare the descent': ['Pr\u00e9parer la descente', 'Sinkflug vorbereiten', 'Prepara la discesa', 'Preparar el descenso'],
        'Begin {0} NM before': ['Commencer {0} NM avant', '{0} NM vorher beginnen', 'Inizia {0} NM prima', 'Empiece {0} NM antes'],
        'Set the cruise level': ['Indiquez la croisi\u00e8re', 'Reiseflugh\u00f6he eingeben', 'Imposta la crociera', 'Indique el crucero'],
        '170 to 155 kt': ['170 \u00e0 155 kt', '170 bis 155 kt', 'da 170 a 155 kt', '170 a 155 kt'],
        'Turbulence': ['Turbulence', 'Turbulenz', 'Turbolenza', 'Turbulencia'],
        'In ice, minimum': ['Avec givre, mini', 'Bei Eis, minimal', 'Con ghiaccio, minima', 'Con hielo, m\u00ednima'],
        'To descent': ['Avant la descente', 'Bis zum Sinkflug', 'Alla discesa', 'Hasta el descenso'],
        'Descend and approach': ['Descendre et approcher', 'Sinken und anfliegen', 'Scendi e avvicinati', 'Descender y aproximar'],
        'Work out the descent': ['Calculer la descente', 'Sinkflug berechnen', 'Calcola la discesa', 'Calcular el descenso'],
        'Distance, speeds and cabin': ['Distance, vitesses et cabine', 'Strecke, Geschwindigkeiten und Kabine', 'Distanza, velocit\u00e0 e cabina', 'Distancia, velocidades y cabina'],
        'Fill in the landing card': ["Remplir la carte d'atterrissage", 'Landekarte ausf\u00fcllen', 'Compila la scheda di atterraggio', 'Rellenar la tarjeta de aterrizaje'],
        'VREF, wind and {0} runway': ['VREF, vent et piste de {0}', 'VREF, Wind und Piste {0}', 'VREF, vento e pista di {0}', 'VREF, viento y pista de {0}'],
        '{0} approach chart': ["Carte d'approche de {0}", 'Anflugkarte {0}', 'Carta di avvicinamento di {0}', 'Carta de aproximaci\u00f3n de {0}'],
        'Cabin': ['Cabine', 'Kabine', 'Cabina', 'Cabina'],
        'Taxi in and shut down': ['Rouler et couper', 'Abrollen und abstellen', 'Rulla e spegni', 'Rodar y apagar'],
        'Once clear of the runway': ['Une fois la piste d\u00e9gag\u00e9e', 'Nach Verlassen der Piste', 'Dopo aver liberato la pista', 'Tras liberar la pista'],
        'Door, hold and passengers': ['Porte, soute et passagers', 'T\u00fcr, Frachtraum und Passagiere', 'Porta, stiva e passeggeri', 'Puerta, bodega y pasajeros'],
        'Fuel used': ['Carburant utilis\u00e9', 'Verbraucht', 'Carburante usato', 'Combustible usado'],
        'Flight time': ['Temps de vol', 'Flugzeit', 'Tempo di volo', 'Tiempo de vuelo'],
        'Touchdown rate': ['Taux au toucher', 'Sinkrate beim Aufsetzen', 'Rateo al contatto', 'R\u00e9gimen al tocar'],
        'Start another flight': ['Commencer un autre vol', 'Neuen Flug beginnen', 'Inizia un altro volo', 'Empezar otro vuelo'],
        'Clears the plan, the checklist ticks and the figures of this flight.': ['Efface le plan, les coches des listes et les chiffres de ce vol.', 'L\u00f6scht den Plan, die Haken der Listen und die Zahlen dieses Flugs.', 'Cancella il piano, le spunte delle liste e i numeri di questo volo.', 'Borra el plan, las marcas de las listas y los datos de este vuelo.'],
        'Start another': ['Commencer', 'Beginnen', 'Inizia', 'Empezar'],
        'Figures for now': ['Chiffres du moment', 'Zahlen f\u00fcr jetzt', 'Numeri di questa fase', 'Datos de esta fase'],
        'Weather': ['M\u00e9t\u00e9o', 'Wetter', 'Meteo', 'Tiempo'],
        'Import METAR': ['Importer METAR', 'METAR holen', 'Importa METAR', 'Importar METAR'],
        'Import a flight, or tap the button and type the airport.': ["Importez un vol, ou touchez le bouton et tapez l'a\u00e9roport.", 'Flug holen oder auf den Knopf tippen und den Flughafen eingeben.', "Importa un volo, o tocca il pulsante e scrivi l'aeroporto.", 'Importe un vuelo, o toque el bot\u00f3n y escriba el aeropuerto.'],
        'Landing weight': ["Masse \u00e0 l'atterrissage", 'Landemasse', 'Peso di atterraggio', 'Peso de aterrizaje'],
        'Weight': ['Masse', 'Masse', 'Peso', 'Peso'],
        'Temperature': ['Temp\u00e9rature', 'Temperatur', 'Temperatura', 'Temperatura'],
        'Temperature (\u00b0C)': ['Temp\u00e9rature (\u00b0C)', 'Temperatur (\u00b0C)', 'Temperatura (\u00b0C)', 'Temperatura (\u00b0C)'],
        'Type the airport': ["Tapez l'a\u00e9roport", 'Flughafen eingeben', "Scrivi l'aeroporto", 'Escriba el aeropuerto'],
        'Weather here': ['M\u00e9t\u00e9o ici', 'Wetter hier', 'Meteo qui', 'Tiempo aqu\u00ed'],
        'No METAR.': ['Pas de METAR.', 'Kein METAR.', 'Nessun METAR.', 'Sin METAR.'],
        'Wind variable, {0} kt.': ['Vent variable, {0} kt.', 'Wind umlaufend, {0} kt.', 'Vento variabile, {0} kt.', 'Viento variable, {0} kt.'],
        'Runway needed, flap 15': ['Piste n\u00e9cessaire, volets 15', 'Ben\u00f6tigte Piste, Klappen 15', 'Pista necessaria, flap 15', 'Pista necesaria, flap 15'],
        'Other runway': ['Autre piste', 'Andere Piste', 'Altra pista', 'Otra pista'],
        'No airport': ["Pas d'a\u00e9roport", 'Kein Flughafen', 'Nessun aeroporto', 'Sin aeropuerto'],
        'Dry, level, bleed off, wind not counted. {0}': ['S\u00e8che, plate, sans pr\u00e9l\u00e8vement, vent non compt\u00e9. {0}', 'Trocken, eben, ohne Zapfluft, Wind nicht eingerechnet. {0}', 'Asciutta, piana, senza spillamento, vento non contato. {0}', 'Seca, plana, sin sangrado, sin contar el viento. {0}'],
        'If an engine fails after V1': ['Si un moteur l\u00e2che apr\u00e8s V1', 'Triebwerksausfall nach V1', 'Se un motore cede dopo V1', 'Si falla un motor tras V1'],
        'Rotate to 7\u00b0, gear up climbing': ['Rotation \u00e0 7\u00b0, train rentr\u00e9 en mont\u00e9e', 'Auf 7\u00b0, im Steigen Fahrwerk ein', 'Ruota a 7\u00b0, carrello su in salita', 'Rotar a 7\u00b0, tren arriba al subir'],
        'Climb at V2, nose no higher than 12\u00b0': ['Monter \u00e0 V2, nez \u00e0 12\u00b0 maxi', 'Mit V2 steigen, Nase h\u00f6chstens 12\u00b0', 'Sali a V2, muso max 12\u00b0', 'Subir a V2, morro m\u00e1x. 12\u00b0'],
        'Level off; flap 0 from V2 + 20': ['Palier\u00a0; volets 0 d\u00e8s V2 + 20', 'Horizontal; Klappen 0 ab V2 + 20', 'Livella; flap 0 da V2 + 20', 'Nivelar; flap 0 desde V2 + 20'],
        'Go on at VFS, max continuous': ['Continuer \u00e0 VFS, maxi continu', 'Weiter mit VFS, max. Dauerleistung', 'Prosegui a VFS, max continua', 'Seguir a VFS, m\u00e1x. continua'],
        'Highest weight': ['Masse maximale', 'H\u00f6chstmasse', 'Peso massimo', 'Peso m\u00e1ximo'],
        'Structure': ['Structure', 'Struktur', 'Struttura', 'Estructura'],
        'This weight': ['Cette masse', 'Diese Masse', 'Questo peso', 'Este peso'],
        'Take off {0}.': ['Retirez {0}.', '{0} ausladen.', 'Togli {0}.', 'Quite {0}.'],
        'One engine, flap 15, bleed off.': ['Un moteur, volets 15, sans pr\u00e9l\u00e8vement.', 'Ein Triebwerk, Klappen 15, ohne Zapfluft.', 'Un motore, flap 15, senza spillamento.', 'Un motor, flap 15, sin sangrado.'],
        'Speeds': ['Vitesses', 'Geschwindigkeiten', 'Velocit\u00e0', 'Velocidades'],
        'From the table, by weight, altitude and temperature. Tap to change.': ['Du tableau, selon masse, altitude et temp\u00e9rature. Toucher pour changer.', 'Aus der Tabelle, nach Masse, H\u00f6he und Temperatur. Zum \u00c4ndern tippen.', 'Dalla tabella, per peso, altitudine e temperatura. Tocca per cambiare.', 'De la tabla, por peso, altitud y temperatura. Toque para cambiar.'],
        'Typed for this weight.': ['Tap\u00e9es pour cette masse.', 'F\u00fcr diese Masse eingegeben.', 'Scritte per questo peso.', 'Escritas para este peso.'],
        'Use the table': ['Utiliser le tableau', 'Tabelle nehmen', 'Usa la tabella', 'Usar la tabla'],
        'Flap 0 from': ['Volets 0 d\u00e8s', 'Klappen 0 ab', 'Flap 0 da', 'Flap 0 desde'],
        'Climb, sea level': ['Mont\u00e9e, niveau mer', 'Steigen, Meeresh\u00f6he', 'Salita, livello mare', 'Ascenso, nivel del mar'],
        'Climb, FL200 and up': ['Mont\u00e9e, FL200 et plus', 'Steigen, ab FL200', 'Salita, da FL200 in su', 'Ascenso, FL200 y m\u00e1s'],
        'Lowest in ice': ['Mini avec givre', 'Minimum bei Eis', 'Minima con ghiaccio', 'M\u00ednima con hielo'],
        'Send V1, VR and V2 to the FMC': ['Envoyer V1, VR et V2 au FMC', 'V1, VR und V2 ans FMC', "Invia V1, VR e V2 all'FMC", 'Enviar V1, VR y V2 al FMC'],
        'Cruise altitude': ['Altitude de croisi\u00e8re', 'Reiseflugh\u00f6he', 'Quota di crociera', 'Altitud de crucero'],
        'Cruise (FL)': ['Croisi\u00e8re (FL)', 'Reiseflug (FL)', 'Crociera (FL)', 'Crucero (FL)'],
        'Start of the approach': ["D\u00e9but de l'approche", 'Beginn des Anflugs', 'Inizio avvicinamento', 'Inicio de la aproximaci\u00f3n'],
        'Altitude (ft)': ['Altitude (ft)', 'H\u00f6he (ft)', 'Quota (ft)', 'Altitud (ft)'],
        'Begin the descent at': ['Commencer la descente \u00e0', 'Sinkflug beginnen bei', 'Inizia la discesa a', 'Empiece a descender a'],
        '{0} NM to the point': ["{0} NM jusqu'au point", 'Noch {0} NM bis zum Punkt', '{0} NM al punto', 'Faltan {0} NM al punto'],
        'Thousands of feet to lose, times 3, plus 5 to slow down.': ['Milliers de pieds \u00e0 perdre, fois 3, plus 5 pour ralentir.', 'Tausend Fu\u00df H\u00f6henabbau mal 3, plus 5 zum Verlangsamen.', 'Migliaia di piedi da perdere, per 3, pi\u00f9 5 per rallentare.', 'Miles de pies por perder, por 3, m\u00e1s 5 para frenar.'],
        '{0} ft/min at {1} kt': ['{0} ft/min \u00e0 {1} kt', '{0} ft/min bei {1} kt', '{0} ft/min a {1} kt', '{0} ft/min a {1} kt'],
        'For the descent': ['Pour la descente', 'F\u00fcr den Sinkflug', 'Per la discesa', 'Para el descenso'],
        'Above 10,000 ft': ['Au-dessus de 10\u00a0000 ft', '\u00dcber 10.000 ft', 'Sopra 10.000 ft', 'Por encima de 10.000 ft'],
        'Below 10,000 ft': ['Sous 10\u00a0000 ft', 'Unter 10.000 ft', 'Sotto 10.000 ft', 'Por debajo de 10.000 ft'],
        'In ice, lowest': ['Avec givre, mini', 'Bei Eis, minimal', 'Con ghiaccio, minima', 'Con hielo, m\u00ednima'],
        'Sink near the ground': ['Taux pr\u00e8s du sol', 'Sinkrate in Bodenn\u00e4he', 'Rateo vicino al suolo', 'R\u00e9gimen cerca del suelo'],
        'to 1,000 ft/min': ["jusqu'\u00e0 1\u00a0000 ft/min", 'bis 1.000 ft/min', 'fino a 1.000 ft/min', 'hasta 1.000 ft/min'],
        'Cabin in cruise': ['Cabine en croisi\u00e8re', 'Kabine im Reiseflug', 'Cabina in crociera', 'Cabina en crucero'],
        'Cabin ALT knob': ['Bouton ALT cabine', 'Kabinenknopf ALT', 'Manopola ALT cabina', 'Mando ALT de cabina'],
        '300 ft below {0}, {1} ft.': ['300 ft sous {0}, {1} ft.', '300 ft unter {0}, {1} ft.', '300 ft sotto {0}, {1} ft.', '300 ft por debajo de {0}, {1} ft.'],
        'Choose a destination for this figure.': ['Choisissez une destination pour ce chiffre.', 'F\u00fcr diese Zahl ein Ziel w\u00e4hlen.', 'Scegli una destinazione per questo numero.', 'Elija un destino para este dato.'],
        'Open DESCENT checklist': ['Ouvrir la liste DESCENT', 'Checkliste DESCENT \u00f6ffnen', 'Apri la checklist DESCENT', 'Abrir la lista DESCENT'],
        'Runway needed, flap 45': ['Piste n\u00e9cessaire, volets 45', 'Ben\u00f6tigte Piste, Klappen 45', 'Pista necessaria, flap 45', 'Pista necesaria, flap 45'],
        'Wind on final': ['Vent en finale', 'Wind im Endanflug', 'Vento in finale', 'Viento en final'],
        'Steady, head': ['Constant, face', 'Stetig, von vorn', 'Costante, frontale', 'Constante, de cara'],
        'Gust above it': ['Rafale en plus', 'B\u00f6e dar\u00fcber', 'Raffica in pi\u00f9', 'R\u00e1faga adicional'],
        'Add to VREF': ['\u00c0 ajouter \u00e0 VREF', 'Zu VREF addieren', 'Da sommare a VREF', 'Sumar a VREF'],
        'Going around': ['En remise de gaz', 'Beim Durchstarten', 'In riattaccata', 'Al frustrar'],
        'Go-around power': ['Puissance de remise de gaz', 'Durchstartleistung', 'Potenza di riattaccata', 'Potencia de motor y al aire'],
        'Gear up once climbing': ['Train rentr\u00e9 une fois en mont\u00e9e', 'Fahrwerk ein, sobald es steigt', 'Carrello su quando sale', 'Tren arriba al subir'],
        'Flap 0 from V2 + 20': ['Volets 0 d\u00e8s V2 + 20', 'Klappen 0 ab V2 + 20', 'Flap 0 da V2 + 20', 'Flap 0 desde V2 + 20'],
        'Landing card': ["Carte d'atterrissage", 'Landekarte', 'Scheda di atterraggio', 'Tarjeta de aterrizaje'],
        'On final, flap 45': ['En finale, volets 45', 'Im Endanflug, Klappen 45', 'In finale, flap 45', 'En final, flap 45'],
        'On final, flap 25': ['En finale, volets 25', 'Im Endanflug, Klappen 25', 'In finale, flap 25', 'En final, flap 25'],
        'Bugs: VREF yellow, V2 white, VFS green.': ['Rep\u00e8res\u00a0: VREF jaune, V2 blanc, VFS vert.', 'Marken: VREF gelb, V2 wei\u00df, VFS gr\u00fcn.', 'Indici: VREF giallo, V2 bianco, VFS verde.', 'Marcas: VREF amarilla, V2 blanca, VFS verde.'],
        'Send VREF to the FMC': ['Envoyer VREF au FMC', 'VREF ans FMC senden', "Invia VREF all'FMC", 'Enviar VREF al FMC'],
        'Performance': ['Performances', 'Leistung', 'Prestazioni', 'Rendimiento'],
        'Back to the plan': ['Retour au plan', 'Zur\u00fcck zum Plan', 'Torna al piano', 'Volver al plan'],
        'Descent': ['Descente', 'Sinkflug', 'Discesa', 'Descenso'],
        'Yes': ['Oui', 'Ja', 'S\u00ec', 'S\u00ed'],
        'No': ['Non', 'Nein', 'No', 'No'],
        'Settings': ['R\u00e9glages', 'Einstellungen', 'Impostazioni', 'Ajustes'],
        'Screen': ['\u00c9cran', 'Bildschirm', 'Schermo', 'Pantalla'],
        'Automatic night': ['Nuit automatique', 'Nacht automatisch', 'Notte automatica', 'Noche autom\u00e1tica'],
        'Brightness': ['Luminosit\u00e9', 'Helligkeit', 'Luminosit\u00e0', 'Brillo'],
        'Language': ['Langue', 'Sprache', 'Lingua', 'Idioma'],
        'Place in the cockpit': ['Place dans le cockpit', 'Platz im Cockpit', 'Posto in cabina', 'Lugar en la cabina'],
        'Window': ['Fen\u00eatre', 'Fenster', 'Finestrino', 'Ventana'],
        'Folded': ['Rang\u00e9e', 'Verstaut', 'Riposto', 'Guardada'],
        'SimBrief': ['SimBrief', 'SimBrief', 'SimBrief', 'SimBrief'],
        'Type your name': ['Tapez votre nom', 'Namen eingeben', 'Scrivi il tuo nome', 'Escriba su usuario'],
        'Follow the phase by itself': ['Suivre la phase tout seul', 'Phase selbst wechseln', 'Segui la fase da solo', 'Cambiar de fase solo'],
        'Warn before the descent': ['Avertir avant la descente', 'Vor dem Sinkflug warnen', 'Avvisa prima della discesa', 'Avisar antes del descenso'],
        'Tick measured items': ['Cocher ce qui est mesur\u00e9', 'Gemessenes abhaken', 'Spunta le voci misurate', 'Marcar lo medido'],
        'Use GSX when running': ["Utiliser GSX s'il tourne", 'GSX nutzen, wenn es l\u00e4uft', 'Usa GSX se \u00e8 aperto', 'Usar GSX si est\u00e1 abierto'],
        'For the simulator only. Not for real flight.': ['Pour le simulateur seulement. Pas pour un vol r\u00e9el.', 'Nur f\u00fcr den Simulator. Nicht f\u00fcr echte Fl\u00fcge.', 'Solo per il simulatore. Non per voli reali.', 'Solo para el simulador. No para vuelo real.'],
        'Left engine': ['Moteur gauche', 'Triebwerk links', 'Motore sinistro', 'Motor izquierdo'],
        'Right engine': ['Moteur droit', 'Triebwerk rechts', 'Motore destro', 'Motor derecho'],
        'running': ['en marche', 'l\u00e4uft', 'in moto', 'en marcha'],
        'stopped': ['arr\u00eat\u00e9', 'steht', 'fermo', 'parado'],
        'Oil pr.': ['Huile, pr.', '\u00d6ldruck', 'Olio, pr.', 'P. aceite'],
        'Oil temp.': ['Huile, temp.', '\u00d6ltemp.', 'Olio, temp.', 'T. aceite'],
        'Fuel flow': ['D\u00e9bit', 'Verbrauch', 'Consumo', 'Consumo'],
        'Manual': ['Manuel', 'Manuell', 'Manuale', 'Manual'],
        'Ignition': ['Allumage', 'Z\u00fcndung', 'Accensione', 'Encendido'],
        'Autofeather': ['Mise en drapeau auto', 'Autom. Segelstellung', 'Bandiera automatica', 'Bandera autom\u00e1tica'],
        'Armed': ['Arm\u00e9', 'Scharf', 'Armato', 'Armado'],
        'Not armed': ['D\u00e9sarm\u00e9', 'Nicht scharf', 'Non armato', 'Desarmado'],
        'What feeds what': ['Qui alimente quoi', 'Was speist was', 'Chi alimenta che cosa', 'Qu\u00e9 alimenta a qu\u00e9'],
        'Emergency mode': ['Mode secours', 'Notbetrieb', 'Modo emergenza', 'Modo de emergencia'],
        'Auxiliary': ['Auxiliaire', 'Hilfs', 'Ausiliario', 'Auxiliar'],
        'External': ['Externe', 'Extern', 'Esterna', 'Externa'],
        'Battery': ['Batterie', 'Batterie', 'Batteria', 'Bater\u00eda'],
        'Emergency 1, 2': ['Secours 1, 2', 'Notbus 1, 2', 'Emergenza 1, 2', 'Emergencia 1, 2'],
        'Green: powered. Grey: off. Amber: in emergency.': ['Vert\u00a0: aliment\u00e9. Gris\u00a0: coup\u00e9. Ambre\u00a0: en secours.', 'Gr\u00fcn: versorgt. Grau: aus. Gelb: Notbetrieb.', 'Verde: alimentato. Grigio: spento. Ambra: in emergenza.', 'Verde: con energ\u00eda. Gris: apagado. \u00c1mbar: en emergencia.'],
        'Off line': ['Hors ligne', 'Getrennt', 'Non in linea', 'Fuera de l\u00ednea'],
        'Generator 1': ['G\u00e9n\u00e9ratrice 1', 'Generator 1', 'Generatore 1', 'Generador 1'],
        'Generator 2': ['G\u00e9n\u00e9ratrice 2', 'Generator 2', 'Generatore 2', 'Generador 2'],
        'Battery current': ['Courant batterie', 'Batteriestrom', 'Corrente batteria', 'Corriente de bater\u00eda'],
        'Battery temperature': ['Temp\u00e9rature batterie', 'Batterietemperatur', 'Temperatura batteria', 'Temperatura de bater\u00eda'],
        'AC buses': ['Courant alternatif', 'Wechselstrom', 'Corrente alternata', 'Corriente alterna'],
        'All': ['Toutes', 'Alle', 'Tutte', 'Todas'],
        'Emergency only': ['Secours seulement', 'Nur Notbus', 'Solo emergenza', 'Solo emergencia'],
        'No power': ['Sans courant', 'Ohne Strom', 'Senza corrente', 'Sin energ\u00eda'],
        'Ready for load': ['Pr\u00eat pour la charge', 'Bereit f\u00fcr Last', 'Pronta al carico', 'Lista para carga'],
        'Starting or stopping': ["D\u00e9marre ou s'arr\u00eate", 'Startet oder stoppt', 'In avvio o arresto', 'Arrancando o parando'],
        'Speed': ['R\u00e9gime', 'Drehzahl', 'Giri', 'R\u00e9gimen'],
        'Master switch': ['Interrupteur g\u00e9n\u00e9ral', 'Hauptschalter', 'Interruttore generale', 'Interruptor general'],
        'Generator': ['G\u00e9n\u00e9ratrice', 'Generator', 'Generatore', 'Generador'],
        'On the Central bus': ['Sur la barre Centrale', 'An der Zentralschiene', 'Sulla barra Centrale', 'En la barra Central'],
        'Bleed': ['Pr\u00e9l\u00e8vement', 'Zapfluft', 'Spillamento', 'Sangrado'],
        'Fuel valve': ['Robinet carburant', 'Kraftstoffventil', 'Valvola carburante', 'V\u00e1lvula de combustible'],
        'Fire detection': ['D\u00e9tection incendie', 'Feuermelder', 'Rivelazione incendio', 'Detecci\u00f3n de fuego'],
        'Inoperative': ['Hors service', 'Ausgefallen', 'Inoperativa', 'Inoperativa'],
        'Working': ['En marche', 'In Betrieb', 'Funzionante', 'Funcionando'],
        'Extinguisher bottle': ["Bouteille d'extincteur", 'L\u00f6schflasche', 'Bombola estintore', 'Botella del extintor'],
        'Used': ['Vide', 'Verbraucht', 'Usata', 'Usada'],
        'Full': ['Pleine', 'Voll', 'Piena', 'Llena'],
        'Takes load {0} s after 95 %. On the ground it shuts itself down for fire, low oil or an EGT over 732 \u00b0C.': ["Prend la charge {0} s apr\u00e8s 95 %. Au sol, il s'arr\u00eate seul en cas de feu, d'huile basse ou d'EGT au-dessus de 732 \u00b0C.", 'Nimmt {0} s nach 95 % Last auf. Am Boden schaltet sie sich bei Feuer, wenig \u00d6l oder EGT \u00fcber 732 \u00b0C selbst ab.', 'Accetta carico {0} s dopo il 95 %. A terra si spegne da sola con fuoco, olio basso o EGT oltre 732 \u00b0C.', 'Acepta carga {0} s despu\u00e9s del 95 %. En tierra se apaga sola con fuego, aceite bajo o EGT sobre 732 \u00b0C.'],
        'Right tank': ['R\u00e9servoir droit', 'Tank rechts', 'Serbatoio destro', 'Tanque derecho'],
        'Left tank': ['R\u00e9servoir gauche', 'Tank links', 'Serbatoio sinistro', 'Tanque izquierdo'],
        'Front pump': ['Pompe avant', 'Pumpe vorn', 'Pompa ant.', 'Bomba del.'],
        'Rear pump': ['Pompe arr.', 'Pumpe hint.', 'Pompa post.', 'Bomba tras.'],
        'From tank to engine': ['Du r\u00e9servoir au moteur', 'Vom Tank zum Triebwerk', 'Dal serbatoio al motore', 'Del tanque al motor'],
        'Crossfeed': ['Intercom.', 'Querversorg.', 'Alim. incroc.', 'Alim. cruzada'],
        'Total': ['Total', 'Gesamt', 'Totale', 'Total'],
        'Endurance as now': ['Autonomie actuelle', 'Reichdauer so', 'Autonomia cos\u00ec', 'Autonom\u00eda as\u00ed'],
        'Tank difference': ['\u00c9cart des r\u00e9servoirs', 'Tankunterschied', 'Differenza serbatoi', 'Entre tanques'],
        'Green system': ['Circuit vert', 'Gr\u00fcnes System', 'Impianto verde', 'Sistema verde'],
        'Blue system': ['Circuit bleu', 'Blaues System', 'Impianto blu', 'Sistema azul'],
        'pressurised': ['sous pression', 'unter Druck', 'in pressione', 'con presi\u00f3n'],
        'no pressure': ['sans pression', 'ohne Druck', 'senza pressione', 'sin presi\u00f3n'],
        'Pressure': ['Pression', 'Druck', 'Pressione', 'Presi\u00f3n'],
        'Reservoir': ['B\u00e2che', 'Beh\u00e4lter', 'Serbatoio', 'Dep\u00f3sito'],
        'Engine pump': ['Pompe moteur', 'Triebwerkspumpe', 'Pompa motore', 'Bomba del motor'],
        'Electric pump': ['Pompe \u00e9lectrique', 'Elektropumpe', 'Pompa elettrica', 'Bomba el\u00e9ctrica'],
        'Line': ['Ligne', 'Leitung', 'Linea', 'L\u00ednea'],
        'Electric pump switch': ['Commande pompe \u00e9lec.', 'Schalter Elektropumpe', 'Interr. pompa elettrica', 'Mando bomba el\u00e9ctrica'],
        'Rudder': ['Direction', 'Seitenruder', 'Timone', 'Tim\u00f3n'],
        'Powered': ['Aliment\u00e9e', 'Versorgt', 'Alimentato', 'Con fuerza'],
        'Outboard and nacelle': ['Externe et nacelle', 'Au\u00dfen und Gondel', 'Esterno e gondola', 'Externo y g\u00f3ndola'],
        'Inboard and nacelle': ['Interne et nacelle', 'Innen und Gondel', 'Interno e gondola', 'Interno y g\u00f3ndola'],
        'Forward door': ['Porte avant', 'Vordere T\u00fcr', 'Porta anteriore', 'Puerta delantera'],
        'In automatic, the electric pump starts when the pressure falls below 1,500 psi.': ['En automatique, la pompe \u00e9lectrique d\u00e9marre sous 1\u00a0500 psi.', 'Auf Automatik startet die Elektropumpe unter 1.500 psi.', 'In automatico la pompa elettrica parte sotto 1.500 psi.', 'En autom\u00e1tico, la bomba el\u00e9ctrica arranca por debajo de 1.500 psi.'],
        'From engine to cabin': ['Du moteur \u00e0 la cabine', 'Vom Triebwerk zur Kabine', 'Dal motore alla cabina', 'Del motor a la cabina'],
        'Pack 2': ['Climatisation 2', 'Klimaanlage 2', 'Condizionatore 2', 'Aire acond. 2'],
        'Pack 1': ['Climatisation 1', 'Klimaanlage 1', 'Condizionatore 1', 'Aire acond. 1'],
        'Crossbleed': ['Interconnexion', 'Querverbindung', 'Interconnessione', 'Interconexi\u00f3n'],
        'Dump': ['D\u00e9compression', 'Ablassen', 'Scarico', 'Aliviando'],
        'Cabin altitude': ['Altitude cabine', 'Kabinenh\u00f6he', 'Quota cabina', 'Altitud de cabina'],
        'Cabin rate': ['Variom\u00e8tre cabine', 'Kabinensteigrate', 'Rateo cabina', 'R\u00e9gimen de cabina'],
        'Pressure difference': ['Pression diff\u00e9rentielle', 'Differenzdruck', 'Pressione differenziale', 'Presi\u00f3n diferencial'],
        'Control': ['Commande', 'Regelung', 'Controllo', 'Control'],
        'Not enough air': ["Pas assez d'air", 'Zu wenig Luft', 'Aria insufficiente', 'Falta aire'],
        'What is deicing now': ['Ce qui d\u00e9givre maintenant', 'Was gerade enteist', 'Che cosa sbrina ora', 'Qu\u00e9 se deshiela ahora'],
        'Switches': ['Interrupteurs', 'Schalter', 'Interruttori', 'Interruptores'],
        'Wing boots': ['Boudins des ailes', 'Fl\u00fcgelboots', 'Guaine alari', 'Botas de las alas'],
        'Heavy': ['Fort', 'Stark', 'Forte', 'Fuerte'],
        'Light': ['L\u00e9ger', 'Leicht', 'Leggero', 'Leve'],
        'Propellers': ['H\u00e9lices', 'Propeller', 'Eliche', 'H\u00e9lices'],
        'Cold': ['Froid', 'Kalt', 'Freddo', 'Fr\u00edo'],
        'Left inlet': ['Entr\u00e9e gauche', 'Einlauf links', 'Presa sinistra', 'Entrada izq.'],
        'Right inlet': ['Entr\u00e9e droite', 'Einlauf rechts', 'Presa destra', 'Entrada der.'],
        'Windshields': ['Pare-brise', 'Frontscheiben', 'Parabrezza', 'Parabrisas'],
        'Both': ['Les deux', 'Beide', 'Entrambi', 'Ambos'],
        'Heated probes': ['Sondes chauff\u00e9es', 'Beheizte Sonden', 'Sonde riscaldate', 'Sondas calentadas'],
        '{0} of 7': ['{0} sur 7', '{0} von 7', '{0} di 7', '{0} de 7'],
        'Detector': ['D\u00e9tecteur', 'Detektor', 'Rivelatore', 'Detector'],
        'Ice': ['Givre', 'Eis', 'Ghiaccio', 'Hielo'],
        'No ice': ['Pas de givre', 'Kein Eis', 'Niente ghiaccio', 'Sin hielo'],
        'Ice on the airframe': ['Givre sur la cellule', 'Eis an der Zelle', 'Ghiaccio sulla cellula', 'Hielo en la estructura'],
        'Total temperature': ['Temp\u00e9rature totale', 'Gesamttemperatur', 'Temperatura totale', 'Temperatura total'],
        'Green: on. Pink: inflating or heating now. Grey: off.': ['Vert\u00a0: en marche. Rose\u00a0: gonfle ou chauffe. Gris\u00a0: arr\u00eat.', 'Gr\u00fcn: an. Rosa: bl\u00e4st auf oder heizt gerade. Grau: aus.', 'Verde: acceso. Rosa: gonfia o scalda ora. Grigio: spento.', 'Verde: encendido. Rosa: inflando o calentando ahora. Gris: apagado.'],
        'Down': ['Sorti', 'Unten', 'Gi\u00f9', 'Abajo'],
        'Up': ['Rentr\u00e9', 'Oben', 'Su', 'Arriba'],
        'Landing gear': ["Train d'atterrissage", 'Fahrwerk', 'Carrello', 'Tren de aterrizaje'],
        'Nose': ['Avant', 'Bug', 'Muso', 'Morro'],
        'Left': ['Gauche', 'Links', 'Sinistro', 'Izquierdo'],
        'Right': ['Droit', 'Rechts', 'Destro', 'Derecho'],
        'Brakes': ['Freins', 'Bremsen', 'Freni', 'Frenos'],
        'Parking': ['Parc', 'Parken', 'Parcheggio', 'Estacionamiento'],
        'Limits and anti-skid': ['Limites et antipatinage', 'Grenzen und Antiskid', 'Limiti e antiskid', 'L\u00edmites y antideslizante'],
        'Outboard anti-skid': ['Antipatinage externe', 'Antiskid au\u00dfen', 'Antiskid esterno', 'Antideslizante externo'],
        'Inboard anti-skid': ['Antipatinage interne', 'Antiskid innen', 'Antiskid interno', 'Antideslizante interno'],
        'Highest speed, gear': ['Vitesse maxi, train', 'H\u00f6chstens, Fahrwerk', 'Massima con carrello', 'M\u00e1xima con tren'],
        'Lever at {0}\u00b0': ['Levier \u00e0 {0}\u00b0', 'Hebel auf {0}\u00b0', 'Leva a {0}\u00b0', 'Palanca en {0}\u00b0'],
        'Outboard': ['Externe', 'Au\u00dfen', 'Esterno', 'Externo'],
        'Nacelle': ['Nacelle', 'Gondel', 'Gondola', 'G\u00f3ndola'],
        'Inboard': ['Interne', 'Innen', 'Interno', 'Interno'],
        'Trims': ['Compensateurs', 'Trimmung', 'Trim', 'Compensadores'],
        'Elevator': ['Profondeur', 'H\u00f6henruder', 'Equilibratore', 'Profundidad'],
        'down': ['piqu\u00e9', 'ab', 'gi\u00f9', 'picar'],
        'up': ['cabr\u00e9', 'auf', 'su', 'subir'],
        'Aileron': ['Aileron', 'Querruder', 'Alettone', 'Aler\u00f3n'],
        'left': ['g.', 'links', 'sin.', 'izq.'],
        'right': ['dr.', 'rechts', 'des.', 'der.'],
        'State': ['\u00c9tat', 'Zustand', 'Stato', 'Estado'],
        'Gust lock': ['Blocage gouvernes', 'B\u00f6ensicherung', 'Blocco raffica', 'Bloqueo de r\u00e1faga'],
        'Locked': ['Verrouill\u00e9', 'Gesperrt', 'Bloccato', 'Bloqueado'],
        'Free': ['Libre', 'Frei', 'Libero', 'Libre'],
        'Autopilot': ['Pilote automatique', 'Autopilot', 'Autopilota', 'Piloto autom\u00e1tico'],
        'Stall warning': ['Alarme d\u00e9crochage', '\u00dcberziehwarnung', 'Avviso di stallo', 'Aviso de p\u00e9rdida'],
        'Both on': ['Les deux actives', 'Beide an', 'Entrambi attivi', 'Ambos activos'],
        'Ailerons': ['Ailerons', 'Querruder', 'Alettoni', 'Alerones'],
        'Disconnected': ['D\u00e9saccoupl\u00e9s', 'Getrennt', 'Separati', 'Separados'],
        'Joined': ['Accoupl\u00e9s', 'Verbunden', 'Uniti', 'Unidos'],
        'Elevators': ['Profondeurs', 'H\u00f6henruder', 'Equilibratori', 'Profundidad'],
        'Systems': ['Syst\u00e8mes', 'Systeme', 'Sistemi', 'Sistemas'],
        'Open the table': ['Ouvrir le tableau', 'Tabelle \u00f6ffnen', 'Apri la tabella', 'Abrir la tabla'],
        'Needs attention': ['\u00c0 surveiller', 'Zu beachten', 'Da controllare', 'Requiere atenci\u00f3n'],
        'Nothing in this system.': ['Rien dans ce syst\u00e8me.', 'Nichts in diesem System.', 'Niente in questo sistema.', 'Nada en este sistema.'],
        'And {0} more.': ['Et {0} de plus.', 'Und {0} weitere.', 'E altri {0}.', 'Y {0} m\u00e1s.'],
        'Normal with the engines stopped.': ['Normal, moteurs arr\u00eat\u00e9s.', 'Normal bei stehenden Triebwerken.', 'Normale a motori fermi.', 'Normal con los motores parados.'],
        'Instrument ranges': ['Plages des instruments', 'Instrumentenbereiche', 'Campi degli strumenti', 'Rangos de los instrumentos'],
        'The pointers show the aircraft now': ["Les index montrent l'avion maintenant", 'Die Zeiger zeigen das Flugzeug jetzt', "Gli indici mostrano l'aereo ora", 'Los \u00edndices muestran el avi\u00f3n ahora'],
        'Highest': ['Maximales', 'H\u00f6chstwerte', 'Massime', 'M\u00e1ximas'],
        'VMO, 8,000 ft and up': ['VMO, d\u00e8s 8 000 ft', 'VMO, ab 8.000 ft', 'VMO, da 8.000 ft in su', 'VMO, 8.000 ft y m\u00e1s'],
        'VMO, below 8,000 ft': ['VMO, sous 8 000 ft', 'VMO, unter 8.000 ft', 'VMO, sotto 8.000 ft', 'VMO, bajo 8.000 ft'],
        'Gear': ['Train', 'Fahrwerk', 'Carrello', 'Tren'],
        'Manoeuvre and climb': ['Man\u0153uvre et mont\u00e9e', 'Man\u00f6ver und Steigen', 'Manovra e salita', 'Maniobra y ascenso'],
        'Climb, sea level to FL200': ['Mont\u00e9e, mer \u00e0 FL200', 'Steigen, Meer bis FL200', 'Salita, mare a FL200', 'Ascenso, hasta FL200'],
        'Short and low leg': ['\u00c9tape courte et basse', 'Kurz und niedrig', 'Tratta corta e bassa', 'Tramo corto y bajo'],
        'AP on one engine': ['PA sur un moteur', 'AP, ein Triebwerk', 'AP con un motore', 'AP con un motor'],
        'min 120 kt': ['mini 120 kt', 'min. 120 kt', 'min 120 kt', 'm\u00edn. 120 kt'],
        'Flight profiles': ['Profils de vol', 'Flugprofile', 'Profili di volo', 'Perfiles de vuelo'],
        'Two engines': ['Deux moteurs', 'Zwei Triebwerke', 'Due motori', 'Dos motores'],
        'One engine': ['Un moteur', 'Ein Triebwerk', 'Un motore', 'Un motor'],
        'Flap 15, rotate to 7\u00b0, gear up climbing, flap 0 above V2 + 20': ['Volets 15, rotation \u00e0 7\u00b0, train rentr\u00e9 en mont\u00e9e, volets 0 au-dessus de V2 + 20', 'Klappen 15, auf 7\u00b0 rotieren, Fahrwerk im Steigen ein, Klappen 0 \u00fcber V2 + 20', 'Flap 15, ruota a 7\u00b0, carrello su in salita, flap 0 oltre V2 + 20', 'Flap 15, rotar a 7\u00b0, tren arriba al subir, flap 0 por encima de V2 + 20'],
        'V2, 12\u00b0 at most, flap 0 at V2 + 20, climb at VFS, max continuous': ['V2, 12\u00b0 maxi, volets 0 \u00e0 V2 + 20, monter \u00e0 VFS, maxi continu', 'V2, h\u00f6chstens 12\u00b0, Klappen 0 bei V2 + 20, mit VFS steigen, max. Dauerleistung', 'V2, max 12\u00b0, flap 0 a V2 + 20, sali a VFS, max continua', 'V2, m\u00e1x. 12\u00b0, flap 0 a V2 + 20, subir a VFS, m\u00e1x. continua'],
        'Hold and start': ['Attente et d\u00e9but', 'Warten und Beginn', 'Attesa e inizio', 'Espera e inicio'],
        '160 kt, clean': ['160 kt, lisse', '160 kt, ohne Klappen', '160 kt, pulito', '160 kt, limpio'],
        'Same': ['Pareil', 'Gleich', 'Uguale', 'Igual'],
        'Intercept': ['Interception', 'Anschneiden', 'Intercettazione', 'Interceptaci\u00f3n'],
        'Flap 15, 140 kt': ['Volets 15, 140 kt', 'Klappen 15, 140 kt', 'Flap 15, 140 kt', 'Flap 15, 140 kt'],
        'Final descent': ['Descente finale', 'Endsinkflug', 'Discesa finale', 'Descenso final'],
        'Gear and flap 25, 130 kt': ['Train et volets 25, 130 kt', 'Fahrwerk und Klappen 25, 130 kt', 'Carrello e flap 25, 130 kt', 'Tren y flap 25, 130 kt'],
        'Gear and flap 25, the final setting': ['Train et volets 25, r\u00e9glage final', 'Fahrwerk und Klappen 25, Endstellung', 'Carrello e flap 25, gi\u00e0 definitivi', 'Tren y flap 25, ajuste final'],
        'Final': ['Finale', 'Endanflug', 'Finale', 'Final'],
        'Flap 45 or 25, VREF + wind': ['Volets 45 ou 25, VREF + vent', 'Klappen 45 oder 25, VREF + Wind', 'Flap 45 o 25, VREF + vento', 'Flap 45 o 25, VREF + viento'],
        'Flap 25 VREF + wind': ['VREF volets 25 + vent', 'VREF Klappen 25 + Wind', 'VREF flap 25 + vento', 'VREF flap 25 + viento'],
        'Circling': ['Man\u0153uvre \u00e0 vue', 'Platzrundenanflug', 'Circling', 'Circular'],
        'Flap 15 and gear, 140 kt; flap 25 on final': ['Volets 15 et train, 140 kt\u00a0; volets 25 en finale', 'Klappen 15 und Fahrwerk, 140 kt; Klappen 25 im Endanflug', 'Flap 15 e carrello, 140 kt; flap 25 in finale', 'Flap 15 y tren, 140 kt; flap 25 en final'],
        'Flap 25, 130 kt': ['Volets 25, 130 kt', 'Klappen 25, 130 kt', 'Flap 25, 130 kt', 'Flap 25, 130 kt'],
        'Go-around': ['Remise de gaz', 'Durchstarten', 'Riattaccata', 'Motor y al aire'],
        'Power, flap 15, gear up, flap 0 at V2 + 20': ['Puissance, volets 15, train rentr\u00e9, volets 0 \u00e0 V2 + 20', 'Leistung, Klappen 15, Fahrwerk ein, Klappen 0 bei V2 + 20', 'Potenza, flap 15, carrello su, flap 0 a V2 + 20', 'Potencia, flap 15, tren arriba, flap 0 a V2 + 20'],
        'Climb at approach climb speed, then VFS': ["Monter \u00e0 la vitesse d'approche, puis VFS", 'Mit Anfluggeschwindigkeit steigen, dann VFS', 'Sali alla velocit\u00e0 di avvicinamento, poi VFS', 'Subir a la velocidad de aproximaci\u00f3n, luego VFS'],
        'Landing runway, flap 45, metres': ["Piste d'atterrissage, volets 45, m\u00e8tres", 'Landestrecke, Klappen 45, Meter', 'Pista di atterraggio, flap 45, metri', 'Pista de aterrizaje, flap 45, metros'],
        'Takeoff runway, flap 15, metres': ['Piste de d\u00e9collage, volets 15, m\u00e8tres', 'Startstrecke, Klappen 15, Meter', 'Pista di decollo, flap 15, metri', 'Pista de despegue, flap 15, metros'],
        'Sea level': ['Mer', 'Meer', 'Mare', 'Mar'],
        'Climb limited weight, flap 15': ['Masse limit\u00e9e par la mont\u00e9e, volets 15', 'Steigbegrenzte Masse, Klappen 15', 'Peso limitato dalla salita, flap 15', 'Peso limitado por ascenso, flap 15'],
        'One engine, bleed off': ['Un moteur, sans pr\u00e9l\u00e8vement', 'Ein Triebwerk, ohne Zapfluft', 'Un motore, senza spillamento', 'Un motor, sin sangrado'],
        'Structural limit': ['Limite de structure', 'Strukturgrenze', 'Limite strutturale', 'L\u00edmite estructural'],
        'Your flight: {0}, {1} \u00b0C at {2} ft pressure altitude. Limit: {3}.': ["Votre vol\u00a0: {0}, {1} \u00b0C \u00e0 {2} ft d'altitude pression. Limite\u00a0: {3}.", 'Ihr Flug: {0}, {1} \u00b0C bei {2} ft Druckh\u00f6he. Grenze: {3}.', 'Il tuo volo: {0}, {1} \u00b0C a {2} ft di quota pressione. Limite: {3}.', 'Su vuelo: {0}, {1} \u00b0C a {2} ft de altitud de presi\u00f3n. L\u00edmite: {3}.'],
        'Fuel taken to Weights': ['Carburant port\u00e9 dans Masses', 'Kraftstoff in Massen \u00fcbernommen', 'Carburante portato in Pesi', 'Combustible llevado a Pesos'],
        'Payload and range, FL250': ['Charge et distance, FL250', 'Nutzlast und Reichweite, FL250', 'Carico e autonomia, FL250', 'Carga y alcance, FL250'],
        'Long range': ['Long rayon', 'Langstrecke', 'Lungo raggio', 'Largo alcance'],
        'Standard day, with reserves for an alternate at 100 NM and 45 minutes more.': ['Jour standard, avec r\u00e9serves pour un d\u00e9gagement \u00e0 100 NM et 45 minutes de plus.', 'Standardtag, mit Reserven f\u00fcr einen Ausweichplatz in 100 NM und 45 Minuten mehr.', 'Giorno standard, con riserve per un alternato a 100 NM e altri 45 minuti.', 'D\u00eda est\u00e1ndar, con reservas para un alternativo a 100 NM y 45 minutos m\u00e1s.'],
        'How much fuel to take': ['Quantit\u00e9 de carburant', 'Wie viel tanken', 'Quanto carburante', 'Cu\u00e1nto combustible llevar'],
        'Distance': ['Distance', 'Strecke', 'Distanza', 'Distancia'],
        'Passengers and bags': ['Passagers et bagages', 'Passagiere und Gep\u00e4ck', 'Passeggeri e bagagli', 'Pasajeros y equipaje'],
        'Use my flight': ['Prendre mon vol', 'Meinen Flug nehmen', 'Usa il mio volo', 'Usar mi vuelo'],
        'at takeoff, reserves included': ['au d\u00e9collage, r\u00e9serves comprises', 'beim Start, mit Reserven', 'al decollo, riserve incluse', 'al despegue, con reservas'],
        'Too far with this load': ['Trop loin avec cette charge', 'Zu weit mit dieser Last', 'Troppo lontano con questo carico', 'Demasiado lejos con esta carga'],
        'Reach with this load': ['Distance avec cette charge', 'Reichweite mit dieser Last', 'Autonomia con questo carico', 'Alcance con esta carga'],
        'At long range speed': ['En long rayon', 'Bei Langstrecke', 'A lungo raggio', 'En largo alcance'],
        'Take it to Weights': ['Porter dans Masses', 'In Massen \u00fcbernehmen', 'Porta in Pesi', 'Llevar a Pesos'],
        'Nose wheel': ['Roue avant', 'Bugrad', 'Ruota anteriore', 'Rueda de morro'],
        'Outer gear': ['Train ext\u00e9rieur', '\u00c4u\u00dferes Fahrwerk', 'Carrello esterno', 'Tren exterior'],
        'Inner gear': ['Train int\u00e9rieur', 'Inneres Fahrwerk', 'Carrello interno', 'Tren interior'],
        'Outer wing tip': ["Bout d'aile ext\u00e9rieur", '\u00c4u\u00dfere Fl\u00fcgelspitze', 'Estremit\u00e0 alare esterna', 'Punta de ala exterior'],
        'Inner wing tip': ["Bout d'aile int\u00e9rieur", 'Innere Fl\u00fcgelspitze', 'Estremit\u00e0 alare interna', 'Punta de ala interior'],
        'Tail': ['Queue', 'Heck', 'Coda', 'Cola'],
        'Turning on the ground': ['Virage au sol', 'Drehen am Boden', 'Virata a terra', 'Giro en tierra'],
        'Pink: wing tip': ["Rose\u00a0: bout d'aile", 'Rosa: Fl\u00fcgelspitze', 'Rosa: estremit\u00e0 alare', 'Rosa: punta de ala'],
        'Grey: tail': ['Gris\u00a0: queue', 'Grau: Heck', 'Grigio: coda', 'Gris: cola'],
        'Blue: nose wheel': ['Bleu\u00a0: roue avant', 'Blau: Bugrad', 'Blu: ruota anteriore', 'Azul: rueda de morro'],
        'Radii in metres': ['Rayons en m\u00e8tres', 'Radien in Metern', 'Raggi in metri', 'Radios en metros'],
        'Nose wheel angle': ['Angle de la roue avant', 'Winkel des Bugrads', 'Angolo ruota anteriore', '\u00c1ngulo de la rueda de morro'],
        'Pavement for a 180\u00b0 turn': ['Largeur pour un 180\u00b0', 'Breite f\u00fcr 180\u00b0', 'Larghezza per 180\u00b0', 'Ancho para girar 180\u00b0'],
        'Length, span': ['Longueur, envergure', 'L\u00e4nge, Spannweite', 'Lunghezza, apertura', 'Largo, envergadura'],
        'Height': ['Hauteur', 'H\u00f6he', 'Altezza', 'Altura'],
        'Tiller and pedals': ['Volant et palonnier', 'Handrad und Pedale', 'Volantino e pedali', 'Volante y pedales'],
        'What goes with each bus': ['Ce que porte chaque barre', 'Was an jeder Schiene h\u00e4ngt', 'Che cosa dipende da ogni barra', 'Qu\u00e9 depende de cada barra'],
        'powered': ['aliment\u00e9e', 'versorgt', 'alimentata', 'con energ\u00eda'],
        'dead': ['coup\u00e9e', 'tot', 'spenta', 'sin energ\u00eda'],
        'Sources': ['Sources', 'Quellen', 'Fonti', 'Fuentes'],
        'Main generator': ['G\u00e9n\u00e9ratrice principale', 'Hauptgenerator', 'Generatore principale', 'Generador principal'],
        'above FL270': ['au-dessus du FL270', '\u00fcber FL270', 'sopra FL270', 'sobre FL270'],
        'Auxiliary generator': ['G\u00e9n\u00e9ratrice auxiliaire', 'Hilfsgenerator', 'Generatore ausiliario', 'Generador auxiliar'],
        'above FL180': ['au-dessus du FL180', '\u00fcber FL180', 'sopra FL180', 'sobre FL180'],
        'On battery alone': ['Sur batterie seule', 'Nur auf Batterie', 'Solo a batteria', 'Solo con bater\u00eda'],
        'Capacity': ['Capacit\u00e9', 'Kapazit\u00e4t', 'Capacit\u00e0', 'Capacidad'],
        'Standby horizon': ['Horizon de secours', 'Notlagenhorizont', 'Orizzonte di riserva', 'Horizonte de reserva'],
        'below 19 V, 30 min': ['sous 19 V, 30 min', 'unter 19 V, 30 min', 'sotto 19 V, 30 min', 'bajo 19 V, 30 min'],
        'green to 60, red 70 to 85 \u00b0C': ["vert jusqu'\u00e0 60, rouge 70 \u00e0 85 \u00b0C", 'gr\u00fcn bis 60, rot 70 bis 85 \u00b0C', 'verde fino a 60, rosso da 70 a 85 \u00b0C', 'verde hasta 60, rojo de 70 a 85 \u00b0C'],
        'Lowest cabin possible': ['Cabine la plus basse possible', 'Niedrigste m\u00f6gliche Kabinenh\u00f6he', 'Cabina pi\u00f9 bassa possibile', 'Cabina m\u00e1s baja posible'],
        'Alarm, 10,000 ft': ['Alarme, 10\u00a0000 ft', 'Alarm, 10.000 ft', 'Allarme, 10.000 ft', 'Alarma, 10.000 ft'],
        'At 7.0 psi difference. Up to about FL170 the cabin can stay at sea level.': ['Avec 7,0 psi de diff\u00e9rence. Jusque vers FL170, la cabine peut rester au niveau de la mer.', 'Bei 7,0 psi Differenz. Bis etwa FL170 kann die Kabine auf Meeresh\u00f6he bleiben.', 'Con 7,0 psi di differenza. Fin verso FL170 la cabina pu\u00f2 restare a livello del mare.', 'Con 7,0 psi de diferencia. Hasta cerca de FL170 la cabina puede quedar a nivel del mar.'],
        'Work it out': ['Calculer', 'Berechnen', 'Calcola', 'Calcular'],
        'Flight level': ['Niveau de vol', 'Flugfl\u00e4che', 'Livello di volo', 'Nivel de vuelo'],
        'Normal difference': ['Diff\u00e9rence normale', 'Normale Differenz', 'Differenza normale', 'Diferencia normal'],
        'Highest difference': ['Diff\u00e9rence maximale', 'H\u00f6chste Differenz', 'Differenza massima', 'Diferencia m\u00e1xima'],
        'Normal cabin climb': ['Mont\u00e9e cabine normale', 'Normales Kabinensteigen', 'Salita cabina normale', 'Ascenso normal de cabina'],
        'Normal descent': ['Descente normale', 'Normales Sinken', 'Discesa normale', 'Descenso normal'],
        'Unpressurised': ['Sans pressurisation', 'Ohne Druckkabine', 'Non pressurizzato', 'Sin presurizaci\u00f3n'],
        'to 10,000 ft': ["jusqu'\u00e0 10\u00a0000 ft", 'bis 10.000 ft', 'fino a 10.000 ft', 'hasta 10.000 ft'],
        'Limiter': ['Limiteur', 'Begrenzer', 'Limitatore', 'Limitador'],
        'about 13,000 ft': ['environ 13\u00a0000 ft', 'etwa 13.000 ft', 'circa 13.000 ft', 'unos 13.000 ft'],
        'Cabin now': ['Cabine maintenant', 'Kabine jetzt', 'Cabina ora', 'Cabina ahora'],
        'When to use it': ["Quand s'en servir", 'Wann einschalten', 'Quando usarlo', 'Cu\u00e1ndo usarlo'],
        'Visible moisture and +10 \u00b0C or colder.': ['Humidit\u00e9 visible et +10 \u00b0C ou moins.', 'Sichtbare Feuchtigkeit und +10 \u00b0C oder k\u00e4lter.', 'Umidit\u00e0 visibile e +10 \u00b0C o meno.', 'Humedad visible y +10 \u00b0C o menos.'],
        'Now: {0} \u00b0C and moisture. Use it.': ['Maintenant\u00a0: {0} \u00b0C et humidit\u00e9. Allumez.', 'Jetzt: {0} \u00b0C und Feuchtigkeit. Einschalten.', 'Ora: {0} \u00b0C e umidit\u00e0. Accendi.', 'Ahora: {0} \u00b0C con humedad. \u00daselo.'],
        'Speeds in ice': ['Vitesses avec givre', 'Geschwindigkeiten bei Eis', 'Velocit\u00e0 con ghiaccio', 'Velocidades con hielo'],
        'Lowest': ['Minimale', 'Minimum', 'Minima', 'M\u00ednima'],
        'Autopilot back on': ['Remettre le pilote auto', 'Autopilot wieder an', "Reinserire l'autopilota", 'Reconectar el piloto auto'],
        'above 170 kt': ['au-dessus de 170 kt', '\u00fcber 170 kt', 'sopra 170 kt', 'sobre 170 kt'],
        'Low speed alarm': ['Alarme basse vitesse', 'Warnung zu langsam', 'Allarme bassa velocit\u00e0', 'Alarma de baja velocidad'],
        'below 160 kt': ['sous 160 kt', 'unter 160 kt', 'sotto 160 kt', 'bajo 160 kt'],
        'When': ['Quand', 'Wann', 'Quando', 'Cu\u00e1ndo'],
        'Cycle and minimums': ['Cycle et minimums', 'Zyklus und Minimum', 'Ciclo e minimi', 'Ciclo y m\u00ednimos'],
        'Engine inlets': ["Entr\u00e9es d'air", 'Triebwerkseinl\u00e4ufe', "Prese d'aria", 'Entradas de aire'],
        'In any icing conditions': ['Dans toute condition givrante', 'Bei jeder Vereisungsgefahr', 'In ogni condizione di ghiaccio', 'En toda condici\u00f3n de hielo'],
        '3 minute cycle': ['Cycle de 3 minutes', '3-Minuten-Zyklus', 'Ciclo di 3 minuti', 'Ciclo de 3 minutos'],
        'Leading edges': ["Bords d'attaque", 'Vorderkanten', "Bordi d'attacco", 'Bordes de ataque'],
        'At the first sign; after takeoff, wait for VFS': ['Au premier signe\u00a0; apr\u00e8s le d\u00e9collage, attendre VFS', 'Beim ersten Anzeichen; nach dem Start VFS abwarten', 'Ai primi segni; dopo il decollo, attendi VFS', 'A la primera se\u00f1al; tras el despegue, espere a VFS'],
        '6 s each, every 60 s; at least NH 80 % and Np 85 %': ['6 s chacun, toutes les 60 s\u00a0; NH 80 % et Np 85 % au moins', 'Je 6 s, alle 60 s; mindestens NH 80 % und Np 85 %', '6 s ciascuno, ogni 60 s; almeno NH 80 % e Np 85 %', '6 s cada uno, cada 60 s; m\u00ednimo NH 80 % y Np 85 %'],
        'Propellers, NORM': ['H\u00e9lices, NORM', 'Propeller, NORM', 'Eliche, NORM', 'H\u00e9lices, NORM'],
        'Above -10 \u00b0C': ['Au-dessus de -10 \u00b0C', '\u00dcber -10 \u00b0C', 'Sopra -10 \u00b0C', 'Por encima de -10 \u00b0C'],
        '10 s every 60 s': ['10 s toutes les 60 s', '10 s alle 60 s', '10 s ogni 60 s', '10 s cada 60 s'],
        'Propellers, COLD': ['H\u00e9lices, COLD', 'Propeller, COLD', 'Eliche, COLD', 'H\u00e9lices, COLD'],
        'Below -10 \u00b0C': ['Sous -10 \u00b0C', 'Unter -10 \u00b0C', 'Sotto -10 \u00b0C', 'Por debajo de -10 \u00b0C'],
        '20 s every 60 s': ['20 s toutes les 60 s', '20 s alle 60 s', '20 s ogni 60 s', '20 s cada 60 s'],
        'Windshield': ['Pare-brise', 'Frontscheibe', 'Parabrezza', 'Parabrisas'],
        'Below 10 \u00b0C': ['Sous 10 \u00b0C', 'Unter 10 \u00b0C', 'Sotto 10 \u00b0C', 'Por debajo de 10 \u00b0C'],
        'Off at 10 \u00b0C and above': ['Couper \u00e0 10 \u00b0C et plus', 'Ab 10 \u00b0C aus', 'Spegni da 10 \u00b0C in su', 'Apagar a 10 \u00b0C o m\u00e1s'],
        'Lights ICE CONDITION': ['Allume ICE CONDITION', 'Leuchte ICE CONDITION geht an', 'Accende ICE CONDITION', 'Enciende ICE CONDITION'],
        '60 s signal': ['Signal de 60 s', '60-s-Signal', 'Segnale di 60 s', 'Se\u00f1al de 60 s'],
        'Severe ice: freezing rain or large drops, ice on the side window or behind the boots. Leave the area, take the autopilot off while holding the wheel, and do not extend the flaps.': ['Givre s\u00e9v\u00e8re\u00a0: pluie vergla\u00e7ante ou grosses gouttes, givre sur la vitre lat\u00e9rale ou derri\u00e8re les boudins. Quittez la zone, d\u00e9branchez le pilote automatique en tenant le volant, et ne sortez pas les volets.', 'Schwere Vereisung: gefrierender Regen oder gro\u00dfe Tropfen, Eis am Seitenfenster oder hinter den Boots. Gebiet verlassen, Autopilot bei festgehaltenem Steuerhorn abschalten und keine Klappen ausfahren.', "Ghiaccio severo: pioggia gelata o gocce grandi, ghiaccio sul finestrino laterale o dietro le guaine. Lascia la zona, stacca l'autopilota tenendo il volantino e non estendere i flap.", 'Hielo severo: lluvia helada o gotas grandes, hielo en la ventana lateral o detr\u00e1s de las botas. Salga de la zona, desconecte el piloto autom\u00e1tico sujetando el mando y no extienda los flaps.'],
        'Service points': ['Points de service', 'Servicepunkte', 'Punti di servizio', 'Puntos de servicio'],
        'Measured from the nose': ['Mesur\u00e9 depuis le nez', 'Ab der Nase gemessen', 'Misurati dal muso', 'Medidos desde el morro'],
        'Aft': ['Arri\u00e8re', 'Hinten', 'Dietro', 'Atr\u00e1s'],
        'Side': ['C\u00f4t\u00e9', 'Seite', 'Lato', 'Lado'],
        'L': ['g.', 'li.', 'sin.', 'izq.'],
        'R': ['dr.', 're.', 'des.', 'der.'],
        'Time on the stand: {0} min': ['Temps au poste\u00a0: {0} min', 'Zeit auf Position: {0} min', 'Tempo al parcheggio: {0} min', 'Tiempo en el puesto: {0} min'],
        'Turnaround': ['Rotation', 'Umkehr', 'Fine tratta', 'Fin de l\u00ednea'],
        'Stop on the way': ['Escale', 'Zwischenstopp', 'Scalo', 'Escala'],
        'Fuel in each wing, litres': ['Carburant par aile, litres', 'Kraftstoff je Fl\u00fcgel, Liter', 'Carburante per ala, litri', 'Combustible por ala, litros'],
        'Reading': ['Lecture', 'Ablesung', 'Lettura', 'Lectura'],
        'Stick {0}': ['Jauge {0}', 'Stab {0}', 'Asta {0}', 'Varilla {0}'],
        'Begin with stick 4, at the tip, and move inboard to the first one that does not read zero. Aircraft level.': ["Commencez par la jauge 4, en bout d'aile, et allez vers l'emplanture jusqu'\u00e0 la premi\u00e8re qui n'indique pas z\u00e9ro. Avion \u00e0 plat.", 'Mit Stab 4 an der Spitze beginnen und nach innen gehen bis zum ersten, der nicht null zeigt. Flugzeug waagerecht.', "Comincia dall'asta 4, all'estremit\u00e0, e vai verso l'interno fino alla prima che non segna zero. Aereo livellato.", 'Empiece por la varilla 4, en la punta, y vaya hacia dentro hasta la primera que no marque cero. Avi\u00f3n nivelado.'],
        'Convert the reading': ['Convertir la lecture', 'Ablesung umrechnen', 'Converti la lettura', 'Convertir la lectura'],
        'Stick, root to tip': ["Jauge, de l'emplanture au bout", 'Stab, Wurzel bis Spitze', 'Asta, dalla radice alla punta', 'Varilla, de la ra\u00edz a la punta'],
        'Stick reading': ['Lecture de la jauge', 'Stabablesung', "Lettura dell'asta", 'Lectura de la varilla'],
        'in this wing, {0} litres': ['dans cette aile, {0} litres', 'in diesem Fl\u00fcgel, {0} Liter', "in quest'ala, {0} litri", 'en esta ala, {0} litros'],
        'Both, if the same': ['Les deux, si \u00e9gales', 'Beide, wenn gleich', 'Entrambe, se uguali', 'Ambas, si son iguales'],
        'The aircraft shows': ["L'avion indique", 'Das Flugzeug zeigt', "L'aereo indica", 'El avi\u00f3n indica'],
        'One tank full': ['Un r\u00e9servoir plein', 'Ein Tank voll', 'Un serbatoio pieno', 'Un tanque lleno'],
        'Stick 3 of each wing works on the aircraft: click it from outside.': ["La jauge 3 de chaque aile marche sur l'avion\u00a0: cliquez dessus de l'ext\u00e9rieur.", 'Stab 3 an jedem Fl\u00fcgel funktioniert am Flugzeug: von au\u00dfen anklicken.', "L'asta 3 di ogni ala funziona sull'aereo: cliccala dall'esterno.", 'La varilla 3 de cada ala funciona en el avi\u00f3n: haga clic en ella desde fuera.'],
        'Engine start': ['D\u00e9marrage moteur', 'Triebwerksstart', 'Avviamento motore', 'Arranque del motor'],
        'External power, 28 V': ['Groupe de parc, 28 V', 'Bodenstrom, 28 V', 'Alimentazione esterna, 28 V', 'Planta externa, 28 V'],
        '1,600 A peak': ['1\u00a0600 A de pointe', '1.600 A Spitze', '1.600 A di picco', '1.600 A de pico'],
        'Load before the start': ['Charge avant d\u00e9marrage', 'Last vor dem Start', "Carico prima dell'avvio", 'Carga antes del arranque'],
        'to 150 A': ["jusqu'\u00e0 150 A", 'bis 150 A', 'fino a 150 A', 'hasta 150 A'],
        'Usual bus drop': ['Chute normale de la barre', '\u00dcblicher Spannungsabfall', 'Calo normale della barra', 'Ca\u00edda normal de la barra'],
        'to 12 V': ["jusqu'\u00e0 12 V", 'bis 12 V', 'fino a 12 V', 'hasta 12 V'],
        'Oil to unfeather': ['Huile pour d\u00e9virer', '\u00d6l zum Entsegeln', 'Olio per uscire da bandiera', 'Aceite para salir de bandera'],
        '0 \u00b0C or more': ['0 \u00b0C ou plus', '0 \u00b0C oder mehr', '0 \u00b0C o pi\u00f9', '0 \u00b0C o m\u00e1s'],
        '3 min before bleed': ['3 min avant pr\u00e9l\u00e8vement', '3 min vor Zapfluft', '3 min prima dello spillamento', '3 min antes del sangrado'],
        'Abort the start if': ['Interrompre si', 'Start abbrechen, wenn', "Interrompi l'avvio se", 'Aborte el arranque si'],
        'T6 does not rise within 10 s of fuel on': ['T6 ne monte pas dans les 10 s apr\u00e8s le carburant', 'T6 binnen 10 s nach Kraftstoff nicht steigt', 'T6 non sale entro 10 s dal carburante', 'T6 no sube en 10 s tras abrir el combustible'],
        'T6 rises too fast or goes over its limit': ['T6 monte trop vite ou d\u00e9passe sa limite', 'T6 zu schnell steigt oder die Grenze \u00fcberschreitet', 'T6 sale troppo in fretta o supera il limite', 'T6 sube demasiado r\u00e1pido o pasa su l\u00edmite'],
        'There is no oil pressure at 45 % NH': ["Pas de pression d'huile \u00e0 45 % de NH", 'bei 45 % NH kein \u00d6ldruck da ist', "Non c'\u00e8 pressione olio al 45 % di NH", 'No hay presi\u00f3n de aceite al 45 % de NH'],
        'The ignition light stays off, or on after 50 %': ["Le voyant d'allumage reste \u00e9teint, ou allum\u00e9 apr\u00e8s 50 %", 'die Z\u00fcndleuchte aus bleibt oder nach 50 % an ist', 'La luce di accensione resta spenta, o accesa oltre il 50 %', 'La luz de encendido no se enciende, o sigue tras el 50 %'],
        'Oxygen, at 21 \u00b0C': ['Oxyg\u00e8ne, \u00e0 21 \u00b0C', 'Sauerstoff, bei 21 \u00b0C', 'Ossigeno, a 21 \u00b0C', 'Ox\u00edgeno, a 21 \u00b0C'],
        'Least for 2 crew': ['Mini pour 2 pilotes', 'Minimum f\u00fcr 2 Piloten', 'Minimo per 2 piloti', 'M\u00ednimo para 2 tripulantes'],
        'With an observer': ['Avec un observateur', 'Mit Beobachter', 'Con un osservatore', 'Con observador'],
        'Full bottle': ['Bouteille pleine', 'Volle Flasche', 'Bombola piena', 'Botella llena'],
        'Tyres, at 21 \u00b0C': ['Pneus, \u00e0 21 \u00b0C', 'Reifen, bei 21 \u00b0C', 'Pneumatici, a 21 \u00b0C', 'Neum\u00e1ticos, a 21 \u00b0C'],
        'Main': ['Principal', 'Hauptr\u00e4der', 'Principali', 'Principales'],
        'Brakes and steering': ['Freins et direction', 'Bremsen und Lenkung', 'Freni e sterzo', 'Frenos y direcci\u00f3n'],
        'Anti-skid': ['Antipatinage', 'Antiskid', 'Antiskid', 'Antideslizante'],
        'above 22 kt': ['au-dessus de 22 kt', '\u00fcber 22 kt', 'sopra 22 kt', 'sobre 22 kt'],
        'Steering': ['Direction', 'Lenkung', 'Sterzo', 'Direcci\u00f3n'],
        '50\u00b0 tiller, 7\u00b0 pedals': ['50\u00b0 volant, 7\u00b0 palonnier', '50\u00b0 Handrad, 7\u00b0 Pedale', '50\u00b0 volantino, 7\u00b0 pedali', '50\u00b0 volante, 7\u00b0 pedales'],
        'Rear hold': ['Soute arri\u00e8re', 'Hinterer Frachtraum', 'Stiva posteriore', 'Bodega trasera'],
        'in its aft part': ['partie arri\u00e8re', 'im hinteren Teil', 'nella parte posteriore', 'en su parte trasera'],
        'Each overhead bin': ['Chaque coffre \u00e0 bagages', 'Jedes Gep\u00e4ckfach', 'Ogni cappelliera', 'Cada compartimento superior'],
        'Autofeather arms': ['Autofeather', 'Autofeather scharf', 'Autofeather si arma', 'Autofeather se arma'],
        'torque above 62 %': ['couple au-dessus de 62 %', 'Torque \u00fcber 62 %', 'coppia oltre il 62 %', 'torque sobre 62 %'],
        'Fuel#Abastecer': ['Remplir', 'Tanken', 'Rifornisci', 'Repostar'],
        'Takeoff weight#Decolagem': ['D\u00e9collage', 'Startmasse', 'Decollo', 'Despegue'],
        'Takeoff weight': ['Masse au d\u00e9collage', 'Startmasse', 'Peso di decollo', 'Peso de despegue'],
        'Open#Abrir': ['Ouvrir', '\u00d6ffnen', 'Apri', 'Abrir'],
        'Open': ['Ouverte', 'Offen', 'Aperta', 'Abierta'],
        'On#Ligado': ['Marche', 'An', 'Acceso', 'Encendido'],
        'On': ['Marche', 'An', 'Accesa', 'Encendida'],
        'Off#Solto': ['Desserr\u00e9', 'Gel\u00f6st', 'Rilasciato', 'Suelto'],
        'Off#Desligado': ['Arr\u00eat', 'Aus', 'Spento', 'Apagado'],
        'Off': ['Arr\u00eat', 'Aus', 'Spenta', 'Apagada'],
        'Normal#Normais': ['Normales', 'Normal', 'Normali', 'Normales'],
        'Normal': ['Normal', 'Normal', 'Normale', 'Normal'],
        'Climb#Pela subida': ['Mont\u00e9e', 'Steigen', 'Salita', 'Por ascenso'],
        'Climb': ['Mont\u00e9e', 'Steigflug', 'Salita', 'Ascenso'],
        'Automatic': ['Automatique', 'Automatik', 'Automatico', 'Autom\u00e1tico'],
        'No power#Sem for\u00e7a': ['Sans \u00e9nergie', 'Ohne Kraft', 'Senza potenza', 'Sin fuerza'],
        'The FMC already holds a route, {0} to {1}. The new one replaces it.': ['Le FMC a d\u00e9j\u00e0 une route, {0} \u00e0 {1}. La nouvelle la remplace.', 'Das FMC hat schon eine Route, {0} nach {1}. Die neue ersetzt sie.', "L'FMC ha gi\u00e0 una rotta, {0} - {1}. La nuova la sostituisce.", 'El FMC ya tiene una ruta, {0} a {1}. La nueva la reemplaza.'],
        'The FMC already holds a route. The new one replaces it.': ['Le FMC a d\u00e9j\u00e0 une route. La nouvelle la remplace.', 'Das FMC hat schon eine Route. Die neue ersetzt sie.', "L'FMC ha gi\u00e0 una rotta. La nuova la sostituisce.", 'El FMC ya tiene una ruta. La nueva la reemplaza.'],
        'On {0}: {1} kt headwind and {2} kt across.': ['Sur la {0}\u00a0: {1} kt de face et {2} kt de travers.', 'Auf {0}: {1} kt Gegenwind und {2} kt Seitenwind.', 'Sulla {0}: {1} kt frontali e {2} kt al traverso.', 'En la {0}: {1} kt de cara y {2} kt cruzados.'],
        'On {0}: {1} kt tailwind and {2} kt across.': ['Sur la {0}\u00a0: {1} kt arri\u00e8re et {2} kt de travers.', 'Auf {0}: {1} kt R\u00fcckenwind und {2} kt Seitenwind.', 'Sulla {0}: {1} kt in coda e {2} kt al traverso.', 'En la {0}: {1} kt de cola y {2} kt cruzados.'],
        'Wind: {0} kt head, {1} kt across.': ['Vent\u00a0: {0} kt de face, {1} kt de travers.', 'Wind: {0} kt vorn, {1} kt seitlich.', 'Vento: {0} kt frontali, {1} kt al traverso.', 'Viento: {0} kt de cara, {1} kt cruzados.'],
        'Wind: {0} kt tail, {1} kt across.': ['Vent\u00a0: {0} kt arri\u00e8re, {1} kt de travers.', 'Wind: {0} kt hinten, {1} kt seitlich.', 'Vento: {0} kt in coda, {1} kt al traverso.', 'Viento: {0} kt de cola, {1} kt cruzados.'],
        'Dry, level runway, no wind, standard temperature (today is {0} \u00b0C off). There is no reliable figure for a wet one.': ['Piste s\u00e8che et plate, sans vent, temp\u00e9rature standard (\u00e9cart du jour\u00a0: {0} \u00b0C). Pas de chiffre fiable pour une piste mouill\u00e9e.', 'Trockene, ebene Piste, kein Wind, Standardtemperatur (heute {0} \u00b0C Abweichung). F\u00fcr nasse Pisten gibt es keine verl\u00e4ssliche Zahl.', "Pista asciutta e piana, senza vento, temperatura standard (oggi {0} \u00b0C di scarto). Per la bagnata non c'\u00e8 un numero affidabile.", 'Pista seca y plana, sin viento, temperatura est\u00e1ndar (hoy hay {0} \u00b0C de diferencia). Para mojada no hay dato fiable.'],
        'Dry, level runway, no wind, standard temperature. There is no reliable figure for a wet one.': ['Piste s\u00e8che et plate, sans vent, temp\u00e9rature standard. Pas de chiffre fiable pour une piste mouill\u00e9e.', 'Trockene, ebene Piste, kein Wind, Standardtemperatur. F\u00fcr nasse Pisten gibt es keine verl\u00e4ssliche Zahl.', "Pista asciutta e piana, senza vento, temperatura standard. Per la bagnata non c'\u00e8 un numero affidabile.", 'Pista seca y plana, sin viento, temperatura est\u00e1ndar. Para mojada no hay dato fiable.'],
        'Closed': ['Ferm\u00e9e', 'Zu', 'Chiusa', 'Cerrada'],
        'Stopped': ['Arr\u00eat\u00e9e', 'Steht', 'Fermo', 'Parado'],
        'Lever down': ['Levier en bas', 'Hebel unten', 'Leva gi\u00f9', 'Palanca abajo'],
        'Lever up': ['Levier en haut', 'Hebel oben', 'Leva su', 'Palanca arriba'],
        'Lever at {0}\u00b0, {1} kt at most': ['Levier \u00e0 {0}\u00b0, {1} kt maxi', 'Hebel auf {0}\u00b0, h\u00f6chstens {1} kt', 'Leva a {0}\u00b0, max {1} kt', 'Palanca en {0}\u00b0, m\u00e1x. {1} kt'],
        'Dry, level runway, no wind, standard temperature.': ['Piste s\u00e8che et plate, sans vent, temp\u00e9rature standard.', 'Trockene, ebene Piste, kein Wind, Standardtemperatur.', 'Pista asciutta e piana, senza vento, temperatura standard.', 'Pista seca y plana, sin viento, temperatura est\u00e1ndar.'],
        'Dry, level runway, no wind, bleed off.': ['Piste s\u00e8che et plate, sans vent, sans pr\u00e9l\u00e8vement.', 'Trockene, ebene Piste, kein Wind, ohne Zapfluft.', 'Pista asciutta e piana, senza vento, senza spillamento.', 'Pista seca y plana, sin viento, sin sangrado.'],
        'Your flight, {0}: {1}.': ['Votre vol, {0}\u00a0: {1}.', 'Ihr Flug, {0}: {1}.', 'Il tuo volo, {0}: {1}.', 'Su vuelo, {0}: {1}.'],
        'Your flight, {0}: {1} m.': ['Votre vol, {0}\u00a0: {1} m.', 'Ihr Flug, {0}: {1} m.', 'Il tuo volo, {0}: {1} m.', 'Su vuelo, {0}: {1} m.'],
        'Now: {0} \u00b0C.': ['Maintenant\u00a0: {0} \u00b0C.', 'Jetzt: {0} \u00b0C.', 'Ora: {0} \u00b0C.', 'Ahora: {0} \u00b0C.'],
        'Now: {0} \u00b0C, dry air.': ['Maintenant\u00a0: {0} \u00b0C, air sec.', 'Jetzt: {0} \u00b0C, trockene Luft.', 'Ora: {0} \u00b0C, aria secca.', 'Ahora: {0} \u00b0C, aire seco.'],
        'Now': ['Accueil', 'Jetzt', 'Ora', 'Ahora'],
        'Charts': ['Cartes', 'Karten', 'Carte', 'Cartas'],
        'Perform.': ['Perfo.', 'Leistung', 'Prestaz.', 'Rendim.'],
        'Weights': ['Masses', 'Massen', 'Pesi', 'Pesos'],
        'Lists': ['Listes', 'Listen', 'Liste', 'Listas'],
        'Tables': ['Tableaux', 'Tabellen', 'Tabelle', 'Tablas'],
        'Setup': ['R\u00e9glages', 'Einstell.', 'Impost.', 'Ajustes'],
        'Prepare': ['Pr\u00e9parer', 'Planen', 'Prepara', 'Preparar'],
        'Leave': ['Partir', 'Abrollen', 'Parti', 'Salir'],
        'Fly': ['Voler', 'Fliegen', 'Vola', 'Volar'],
        'Descend': ['Descendre', 'Sinken', 'Scendi', 'Bajar'],
        'Arrive': ['Arriver', 'Ankommen', 'Arriva', 'Llegar'],
        'Torque': ['Couple', 'Torque', 'Coppia', 'Torque'],
        'T6': ['T6', 'T6', 'T6', 'T6'],
        'NH and NL': ['NH et NL', 'NH und NL', 'NH e NL', 'NH y NL'],
        'Np, propeller': ['Np, h\u00e9lice', 'Np, Propeller', 'Np, elica', 'Np, h\u00e9lice'],
        '100 % = 1,300 rpm': ['100 % = 1\u00a0300 tr/min', '100 % = 1.300 U/min', '100 % = 1.300 giri/min', '100 % = 1.300 rpm'],
        'Oil pressure': ["Pression d'huile", '\u00d6ldruck', 'Pressione olio', 'Presi\u00f3n de aceite'],
        'Oil temperature': ["Temp\u00e9rature d'huile", '\u00d6ltemperatur', 'Temperatura olio', 'Temperatura de aceite'],
        'Hydraulics': ['Hydraulique', 'Hydraulik', 'Idraulico', 'Hidr\u00e1ulico'],
        'APU speed': ['APU, r\u00e9gime', 'APU, Drehzahl', 'APU, giri', 'APU, r\u00e9gimen'],
        'APU EGT': ['APU, EGT', 'APU, EGT', 'APU, EGT', 'APU, EGT'],
        'External power': ['Groupe de parc', 'Bodenstrom', 'Alimentazione esterna', 'Planta externa'],
        '28 V, 300 to 1,500 A': ['28 V, 300 \u00e0 1\u00a0500 A', '28 V, 300 bis 1.500 A', '28 V, da 300 a 1.500 A', '28 V, 300 a 1.500 A'],
        'Oxygen': ['Oxyg\u00e8ne', 'Sauerstoff', 'Ossigeno', 'Ox\u00edgeno'],
        'charge 1,850 psi': ['charge 1\u00a0850 psi', 'F\u00fcllung 1.850 psi', 'carica 1.850 psi', 'carga 1.850 psi'],
        'Forward toilet': ['Toilettes avant', 'Toilette vorn', 'Toilette anteriore', 'Aseo delantero'],
        'Engine oil': ['Huile moteur', 'Triebwerks\u00f6l', 'Olio motori', 'Aceite de motor'],
        '8.9 l tank': ['r\u00e9servoir de 8,9 l', '8,9-l-Tank', 'serbatoio da 8,9 l', 'tanque de 8,9 l'],
        'Pressure refuelling': ['Plein sous pression', 'Druckbetankung', 'Rifornimento a pressione', 'Repostaje a presi\u00f3n'],
        '35 to 50 psi': ['35 \u00e0 50 psi', '35 bis 50 psi', 'da 35 a 50 psi', '35 a 50 psi'],
        'Overwing refuelling': ["Plein par l'extrados", 'Betankung \u00fcber Fl\u00fcgel', "Rifornimento sull'ala", 'Repostaje sobre el ala'],
        'one filler each wing': ['un bouchon par aile', 'ein Stutzen je Fl\u00fcgel', 'un bocchettone per ala', 'una boca por ala'],
        'Air conditioning': ['Air conditionn\u00e9', 'Klimaanlage', 'Aria condizionata', 'Aire acondicionado'],
        'up to 40 kg/min': ["jusqu'\u00e0 40 kg/min", 'bis 40 kg/min', 'fino a 40 kg/min', 'hasta 40 kg/min'],
        'Aft toilet': ['Toilettes arri\u00e8re', 'Toilette hinten', 'Toilette posteriore', 'Aseo trasero'],
        'Deplane': ['D\u00e9barquement', 'Aussteigen', 'Sbarco', 'Desembarque'],
        'Unload bags': ['D\u00e9charger les bagages', 'Gep\u00e4ck ausladen', 'Scarico bagagli', 'Descargar equipaje'],
        'Cabin and galley': ['Cabine et galley', 'Kabine und Bordk\u00fcche', 'Cabina e galley', 'Cabina y galley'],
        'Load bags': ['Charger les bagages', 'Gep\u00e4ck einladen', 'Carico bagagli', 'Cargar equipaje'],
        'Toilet': ['Toilettes', 'Toilette', 'Toilette', 'Aseo'],
        'Board#Embarque': ['Embarquement', 'Einsteigen', 'Imbarco', 'Embarque'],
        'Engines': ['Moteurs', 'Triebwerke', 'Motori', 'Motores'],
        'Electrics': ['\u00c9lectricit\u00e9', 'Elektrik', 'Elettrico', 'El\u00e9ctrico'],
        'APU': ['APU', 'APU', 'APU', 'APU'],
        'Air, cabin': ['Air, cabine', 'Luft, Kabine', 'Aria, cabina', 'Aire, cabina'],
        'Controls': ['Commandes', 'Steuerung', 'Comandi', 'Mandos'],
        'left EEC in manual': ['EEC gauche en manuel', 'EEC links auf manuell', 'EEC sinistro in manuale', 'EEC izquierdo en manual'],
        'right EEC in manual': ['EEC droit en manuel', 'EEC rechts auf manuell', 'EEC destro in manuale', 'EEC derecho en manual'],
        'Generator 1 off': ['G\u00e9n\u00e9ratrice 1 coup\u00e9e', 'Generator 1 aus', 'Generatore 1 fuori', 'Generador 1 fuera'],
        'Generator 2 off': ['G\u00e9n\u00e9ratrice 2 coup\u00e9e', 'Generator 2 aus', 'Generatore 2 fuori', 'Generador 2 fuera'],
        'Aux generator 1 off': ['G\u00e9n\u00e9ratrice aux. 1 coup\u00e9e', 'Hilfsgenerator 1 aus', 'Generatore aux. 1 fuori', 'Generador aux. 1 fuera'],
        'Aux generator 2 off': ['G\u00e9n\u00e9ratrice aux. 2 coup\u00e9e', 'Hilfsgenerator 2 aus', 'Generatore aux. 2 fuori', 'Generador aux. 2 fuera'],
        'Battery off': ['Batterie coup\u00e9e', 'Batterie aus', 'Batteria fuori', 'Bater\u00eda fuera'],
        'Central bus dead': ['Barre Centrale sans courant', 'Zentralschiene ohne Strom', 'Barra Centrale senza corrente', 'Barra Central sin energ\u00eda'],
        'DC bus 1 dead': ['Barre DC 1 sans courant', 'DC-Schiene 1 ohne Strom', 'Barra DC 1 senza corrente', 'Barra DC 1 sin energ\u00eda'],
        'DC bus 2 dead': ['Barre DC 2 sans courant', 'DC-Schiene 2 ohne Strom', 'Barra DC 2 senza corrente', 'Barra DC 2 sin energ\u00eda'],
        'Emergency bus dead': ['Barre secours sans courant', 'Notschiene ohne Strom', 'Barra emergenza senza corrente', 'Barra de emergencia sin energ\u00eda'],
        'Emergency on battery only': ['Secours sur batterie seule', 'Notschiene nur auf Batterie', 'Emergenza solo a batteria', 'Emergencia solo con bater\u00eda'],
        'Inverter 1 off': ['Onduleur 1 arr\u00eat\u00e9', 'Inverter 1 aus', 'Inverter 1 fermo', 'Inversor 1 parado'],
        'Inverter 2 off': ['Onduleur 2 arr\u00eat\u00e9', 'Inverter 2 aus', 'Inverter 2 fermo', 'Inversor 2 parado'],
        'APU fire': ['Feu APU', 'APU-Feuer', 'Fuoco APU', 'Fuego en la APU'],
        'Hot air leak': ["Fuite d'air chaud", 'Hei\u00dfluftleck', 'Perdita di aria calda', 'Fuga de aire caliente'],
        'Low oil pressure': ["Pression d'huile basse", '\u00d6ldruck niedrig', 'Pressione olio bassa', 'Presi\u00f3n de aceite baja'],
        'Low fuel pressure': ['Pression carburant basse', 'Kraftstoffdruck niedrig', 'Pressione carburante bassa', 'Presi\u00f3n de combustible baja'],
        'Generator off': ['G\u00e9n\u00e9ratrice coup\u00e9e', 'Generator aus', 'Generatore fuori', 'Generador fuera'],
        'Fire detector off': ["D\u00e9tecteur d'incendie arr\u00eat\u00e9", 'Feuermelder aus', 'Rivelatore incendio fermo', 'Detector de fuego parado'],
        'Bottle used': ['Extincteur vid\u00e9', 'L\u00f6scher verbraucht', 'Estintore usato', 'Extintor usado'],
        'Low pressure, left engine': ['Pression basse, moteur gauche', 'Niedriger Druck, Triebwerk links', 'Pressione bassa, motore sinistro', 'Presi\u00f3n baja, motor izquierdo'],
        'Low pressure, right engine': ['Pression basse, moteur droit', 'Niedriger Druck, Triebwerk rechts', 'Pressione bassa, motore destro', 'Presi\u00f3n baja, motor derecho'],
        'Filter blocked, left engine': ['Filtre bouch\u00e9, moteur gauche', 'Filter verstopft, Triebwerk links', 'Filtro ostruito, motore sinistro', 'Filtro obstruido, motor izquierdo'],
        'Filter blocked, right engine': ['Filtre bouch\u00e9, moteur droit', 'Filter verstopft, Triebwerk rechts', 'Filtro ostruito, motore destro', 'Filtro obstruido, motor derecho'],
        'Cold fuel, left': ['Carburant froid, gauche', 'Kraftstoff kalt, links', 'Carburante freddo, sinistra', 'Combustible fr\u00edo, izquierdo'],
        'Cold fuel, right': ['Carburant froid, droite', 'Kraftstoff kalt, rechts', 'Carburante freddo, destra', 'Combustible fr\u00edo, derecho'],
        'Engine pump, green': ['Pompe moteur, vert', 'Triebwerkspumpe, gr\u00fcn', 'Pompa motore, verde', 'Bomba del motor, verde'],
        'Engine pump, blue': ['Pompe moteur, bleu', 'Triebwerkspumpe, blau', 'Pompa motore, blu', 'Bomba del motor, azul'],
        'No reservoir air, green': ['B\u00e2che sans air, vert', 'Beh\u00e4lter ohne Luft, gr\u00fcn', 'Serbatoio senza aria, verde', 'Dep\u00f3sito sin aire, verde'],
        'No reservoir air, blue': ['B\u00e2che sans air, bleu', 'Beh\u00e4lter ohne Luft, blau', 'Serbatoio senza aria, blu', 'Dep\u00f3sito sin aire, azul'],
        'Low level, green': ['Niveau bas, vert', 'Stand niedrig, gr\u00fcn', 'Livello basso, verde', 'Nivel bajo, verde'],
        'Low level, blue': ['Niveau bas, bleu', 'Stand niedrig, blau', 'Livello basso, blu', 'Nivel bajo, azul'],
        'Hot fluid, green': ['Fluide chaud, vert', 'Fl\u00fcssigkeit hei\u00df, gr\u00fcn', 'Fluido caldo, verde', 'Fluido caliente, verde'],
        'Hot fluid, blue': ['Fluide chaud, bleu', 'Fl\u00fcssigkeit hei\u00df, blau', 'Fluido caldo, blu', 'Fluido caliente, azul'],
        'Filter blocked, green': ['Filtre bouch\u00e9, vert', 'Filter verstopft, gr\u00fcn', 'Filtro ostruito, verde', 'Filtro obstruido, verde'],
        'Filter blocked, blue': ['Filtre bouch\u00e9, bleu', 'Filter verstopft, blau', 'Filtro ostruito, blu', 'Filtro obstruido, azul'],
        'Air leak, left': ["Fuite d'air, gauche", 'Luftleck, links', "Perdita d'aria, sinistra", 'Fuga de aire, izquierda'],
        'Air leak, right': ["Fuite d'air, droite", 'Luftleck, rechts', "Perdita d'aria, destra", 'Fuga de aire, derecha'],
        'Bleed too hot, left': ['Pr\u00e9l\u00e8vement trop chaud, gauche', 'Zapfluft zu hei\u00df, links', 'Spillamento caldo, sinistra', 'Sangrado caliente, izquierda'],
        'Bleed too hot, right': ['Pr\u00e9l\u00e8vement trop chaud, droite', 'Zapfluft zu hei\u00df, rechts', 'Spillamento caldo, destra', 'Sangrado caliente, derecha'],
        'Pack 1 failed': ['Climatisation 1 en panne', 'Klimaanlage 1 ausgefallen', 'Condizionatore 1 in avaria', 'Aire acond. 1 fallado'],
        'Pack 2 failed': ['Climatisation 2 en panne', 'Klimaanlage 2 ausgefallen', 'Condizionatore 2 in avaria', 'Aire acond. 2 fallado'],
        'Duct too hot, left': ['Conduit trop chaud, gauche', 'Kanal zu hei\u00df, links', 'Condotto caldo, sinistra', 'Conducto caliente, izquierda'],
        'Duct too hot, right': ['Conduit trop chaud, droite', 'Kanal zu hei\u00df, rechts', 'Condotto caldo, destra', 'Conducto caliente, derecha'],
        'Ice detector off': ['D\u00e9tecteur de givre arr\u00eat\u00e9', 'Eisdetektor aus', 'Rivelatore di ghiaccio fermo', 'Detector de hielo parado'],
        'Left propeller not deicing': ['H\u00e9lice gauche sans d\u00e9givrage', 'Propeller links enteist nicht', 'Elica sinistra senza sbrinamento', 'H\u00e9lice izquierda sin deshielo'],
        'Right propeller not deicing': ['H\u00e9lice droite sans d\u00e9givrage', 'Propeller rechts enteist nicht', 'Elica destra senza sbrinamento', 'H\u00e9lice derecha sin deshielo'],
        'Boots short of air': ["Boudins sans assez d'air", 'Boots mit zu wenig Luft', 'Guaine con poca aria', 'Botas con poco aire'],
        'Left inlet short of air': ["Entr\u00e9e gauche sans assez d'air", 'Einlauf links zu wenig Luft', 'Presa sinistra con poca aria', 'Entrada izquierda con poco aire'],
        'Right inlet short of air': ["Entr\u00e9e droite sans assez d'air", 'Einlauf rechts zu wenig Luft', 'Presa destra con poca aria', 'Entrada derecha con poco aire'],
        'Left windshield failed': ['Pare-brise gauche en panne', 'Frontscheibe links ausgefallen', 'Parabrezza sinistro in avaria', 'Parabrisas izquierdo fallado'],
        'Right windshield failed': ['Pare-brise droit en panne', 'Frontscheibe rechts ausgefallen', 'Parabrezza destro in avaria', 'Parabrisas derecho fallado'],
        'Pitot 1 not heated': ['Pitot 1 non chauff\u00e9', 'Pitot 1 nicht beheizt', 'Pitot 1 non riscaldato', 'Pitot 1 sin calefacci\u00f3n'],
        'Pitot 2 not heated': ['Pitot 2 non chauff\u00e9', 'Pitot 2 nicht beheizt', 'Pitot 2 non riscaldato', 'Pitot 2 sin calefacci\u00f3n'],
        'Outboard anti-skid off': ['Antipatinage externe coup\u00e9', 'Antiskid au\u00dfen aus', 'Antiskid esterno spento', 'Antideslizante externo apagado'],
        'Inboard anti-skid off': ['Antipatinage interne coup\u00e9', 'Antiskid innen aus', 'Antiskid interno spento', 'Antideslizante interno apagado'],
        'Parking brake without pressure': ['Frein de parc sans pression', 'Parkbremse ohne Druck', 'Freno di parcheggio senza pressione', 'Freno de estac. sin presi\u00f3n'],
        'Forward door open': ['Porte avant ouverte', 'Vordere T\u00fcr offen', 'Porta anteriore aperta', 'Puerta delantera abierta'],
        'Hold open': ['Soute ouverte', 'Frachtraum offen', 'Stiva aperta', 'Bodega abierta'],
        'Rudder, green off': ['Direction, vert coup\u00e9', 'Seitenruder, gr\u00fcn aus', 'Timone, verde fuori', 'Tim\u00f3n, verde fuera'],
        'Rudder, blue off': ['Direction, bleu coup\u00e9', 'Seitenruder, blau aus', 'Timone, blu fuori', 'Tim\u00f3n, azul fuera'],
        'Rudder overboost': ['Direction, surpression', 'Seitenruder, \u00dcberdruck', 'Timone, troppa forza', 'Tim\u00f3n con demasiada fuerza'],
        'Flap asymmetry': ['Volets dissym\u00e9triques', 'Klappenasymmetrie', 'Asimmetria dei flap', 'Asimetr\u00eda de flaps'],
        'Flap control fault': ['Panne de commande des volets', 'Fehler der Klappensteuerung', 'Guasto comando flap', 'Fallo del control de flaps'],
        'Flap disagreement': ['D\u00e9saccord des volets', 'Klappen weichen ab', 'Flap in disaccordo', 'Flap distinto del pedido'],
        'Limits': ['Limites', 'Grenzen', 'Limiti', 'L\u00edmites'],
        'Takeoff runway': ['Piste, d\u00e9collage', 'Startstrecke', 'Pista, decollo', 'Pista, despegue'],
        'Landing runway': ['Piste, atterrissage', 'Landestrecke', 'Pista, atterraggio', 'Pista, aterrizaje'],
        'Payload and range': ['Charge et distance', 'Last und Reichweite', 'Carico e autonomia', 'Carga y alcance'],
        'Pressurisation': ['Pressurisation', 'Kabinendruck', 'Pressurizzazione', 'Presurizaci\u00f3n'],
        'Electrical buses': ['Barres \u00e9lectriques', 'Stromschienen', 'Barre elettriche', 'Barras el\u00e9ctricas'],
        'Start and stores': ['D\u00e9marrage, charges', 'Start und Zuladung', 'Avvio e carichi', 'Arranque y cargas'],
        'Ground turning': ['Virage au sol', 'Drehen am Boden', 'Virata a terra', 'Giro en tierra'],
        'Fuel stick': ['Jauge carburant', 'Tankmessstab', 'Asta carburante', 'Varilla de combustible'],
        'Ground service': ['Service au sol', 'Bodenservice', 'Servizio a terra', 'Servicio en tierra'],
        'DC 1': ['DC 1', 'DC 1', 'DC 1', 'DC 1'],
        'DC 2': ['DC 2', 'DC 2', 'DC 2', 'DC 2'],
        'DC 3': ['DC 3', 'DC 3', 'DC 3', 'DC 3'],
        'Radio master': ['Radio master', 'Radio master', 'Radio master', 'Radio master'],
        'Emer. 1': ['Secours 1', 'Notbus 1', 'Emerg. 1', 'Emerg. 1'],
        'Emer. 2': ['Secours 2', 'Notbus 2', 'Emerg. 2', 'Emerg. 2'],
        'Hot battery': ['Batterie directe', 'Batterie direkt', 'Batteria diretta', 'Bater\u00eda directa'],
        'Left rear pump, engine 1 NH, NL, Np, oil and fuel, prop sync, strobe, stick pusher 1, aural warnings, air data 1': ['Pompe arri\u00e8re gauche, NH, NL, Np, huile et carburant du moteur 1, synchro h\u00e9lices, strobe, stick pusher 1, alarmes sonores, donn\u00e9es air 1', 'Hintere Pumpe links, NH, NL, Np, \u00d6l und Kraftstoff Triebwerk 1, Propellersynchronisierung, Strobe, Stick Pusher 1, akustische Warnungen, Luftdaten 1', 'Pompa posteriore sinistra, NH, NL, Np, olio e carburante motore 1, sincronismo eliche, strobe, stick pusher 1, avvisi sonori, dati aria 1', 'Bomba trasera izquierda, NH, NL, Np, aceite y combustible del motor 1, sincronismo de h\u00e9lices, strobe, stick pusher 1, avisos sonoros, datos de aire 1'],
        'Right rear pump, engine 2 indicators, totalizer, inverter 1, nav lights, beacon, pressurisation, pitot 2, altimeter 2': ['Pompe arri\u00e8re droite, indicateurs du moteur 2, totalisateur, onduleur 1, feux de navigation, beacon, pressurisation, pitot 2, altim\u00e8tre 2', 'Hintere Pumpe rechts, Anzeigen Triebwerk 2, Summenz\u00e4hler, Inverter 1, Positionslichter, Beacon, Kabinendruck, Pitot 2, H\u00f6henmesser 2', 'Pompa posteriore destra, indicatori motore 2, totalizzatore, inverter 1, luci di navigazione, beacon, pressurizzazione, pitot 2, altimetro 2', 'Bomba trasera derecha, indicadores del motor 2, totalizador, inversor 1, luces de navegaci\u00f3n, beacon, presurizaci\u00f3n, pitot 2, alt\u00edmetro 2'],
        'Logo light, overhead panel light, crossbleed': ['\u00c9clairage logo, \u00e9clairage du panneau sup\u00e9rieur, crossbleed', 'Logolicht, Licht des Deckenpanels, Crossbleed', 'Luce logo, luce del pannello superiore, crossbleed', 'Luz del logo, luz del panel superior, crossbleed'],
        'Airspeed and altimeter 1, EEC 1, left front pump, crossfeed, ignition 1, inverter 2, engine 1 torque and T6, green rudder, nose steering, standby horizon': ['An\u00e9mom\u00e8tre et altim\u00e8tre 1, EEC 1, pompe avant gauche, intercommunication, allumage 1, onduleur 2, couple et T6 du moteur 1, direction verte, orientation du train avant, horizon de secours', 'Fahrt- und H\u00f6henmesser 1, EEC 1, vordere Pumpe links, Crossfeed, Z\u00fcndung 1, Inverter 2, Torque und T6 Triebwerk 1, Seitenruder gr\u00fcn, Bugradlenkung, Notlagenhorizont', 'Anemometro e altimetro 1, EEC 1, pompa anteriore sinistra, crossfeed, accensione 1, inverter 2, coppia e T6 motore 1, timone verde, sterzo anteriore, orizzonte di riserva', 'Anem\u00f3metro y alt\u00edmetro 1, EEC 1, bomba delantera izquierda, crossfeed, encendido 1, inversor 2, torque y T6 del motor 1, tim\u00f3n verde, direcci\u00f3n de morro, horizonte de reserva'],
        'Airspeed 2, EEC 2, right front pump, ignition 2, gear control, engine 2 torque and T6, blue rudder, APU fire, pitot 1, left landing light': ['An\u00e9mom\u00e8tre 2, EEC 2, pompe avant droite, allumage 2, commande du train, couple et T6 du moteur 2, direction bleue, feu APU, pitot 1, phare gauche', 'Fahrtmesser 2, EEC 2, vordere Pumpe rechts, Z\u00fcndung 2, Fahrwerksteuerung, Torque und T6 Triebwerk 2, Seitenruder blau, APU-Feuer, Pitot 1, Landelicht links', 'Anemometro 2, EEC 2, pompa anteriore destra, accensione 2, comando carrello, coppia e T6 motore 2, timone blu, fuoco APU, pitot 1, faro sinistro', 'Anem\u00f3metro 2, EEC 2, bomba delantera derecha, encendido 2, mando del tren, torque y T6 del motor 2, tim\u00f3n azul, fuego de la APU, pitot 1, faro izquierdo'],
        'EADI and EHSI of both sides, MFD, radar, VOR, DME, ADF 2, VHF 2, radio altimeter. ADF 1 and transponder 1 are on the emergency one': ['EADI et EHSI des deux c\u00f4t\u00e9s, MFD, radar, VOR, DME, ADF 2, VHF 2, radioaltim\u00e8tre. ADF 1 et transpondeur 1 sont sur la barre de secours', 'EADI und EHSI beider Seiten, MFD, Radar, VOR, DME, ADF 2, VHF 2, Funkh\u00f6henmesser. ADF 1 und Transponder 1 h\u00e4ngen an der Notschiene', 'EADI ed EHSI dei due lati, MFD, radar, VOR, DME, ADF 2, VHF 2, radioaltimetro. ADF 1 e transponder 1 sono su quella di emergenza', 'EADI y EHSI de ambos lados, MFD, radar, VOR, DME, ADF 2, VHF 2, radioalt\u00edmetro. ADF 1 y transpondedor 1 est\u00e1n en la de emergencia'],
        'Clock, courtesy light, extinguishers, shut-off valves, entry door': ["Montre, \u00e9clairage de courtoisie, extincteurs, robinets coupe-feu, porte d'entr\u00e9e", 'Uhr, Einstiegslicht, L\u00f6scher, Absperrventile, Eingangst\u00fcr', "Orologio, luce di cortesia, estintori, valvole di intercettazione, porta d'ingresso", 'Reloj, luz de cortes\u00eda, extintores, v\u00e1lvulas de corte, puerta de entrada'],
        // emergencies
        'Air and cabin': ['Air et cabine', 'Luft und Kabine', 'Aria e cabina', 'Aire y cabina'],
        'Electrical': ['\u00c9lectrique', 'Elektrik', 'Elettrico', 'El\u00e9ctrico'],
        'Propeller and fuel': ['H\u00e9lice et carburant', 'Propeller, Kraftstoff', 'Elica e carburante', 'H\u00e9lice y combustible'],
        'Smoke': ['Fum\u00e9e', 'Rauch', 'Fumo', 'Humo'],
        'Flight controls': ['Commandes de vol', 'Flugsteuerung', 'Comandi di volo', 'Mandos de vuelo'],
        'Hydraulics and gear': ['Hydraulique et train', 'Hydraulik, Fahrwerk', 'Idraulico e carrello', 'Hidr\u00e1ulico y tren'],
        'Displays and autopilot': ['\u00c9crans et pilote auto', 'Anzeigen, Autopilot', 'Schermi e autopilota', 'Pantallas y autopiloto'],
        'Landing and other': ['Atterrissage, divers', 'Landung, Sonstiges', 'Atterraggio e altro', 'Aterrizaje y otros'],
        'Green': ['Vert', 'Gr\u00fcn', 'Verde', 'Verde'],
        'Blue': ['Bleu', 'Blau', 'Blu', 'Azul'],
        '1': ['1', '1', '1', '1'],
        '2': ['2', '2', '2', '2'],
        'Nose up': ['Nez haut', 'Nase hoch', 'Muso su', 'Morro arriba'],
        'Nose down': ['Nez bas', 'Nase tief', 'Muso gi\u00f9', 'Morro abajo'],
        'Forward': ['Avant', 'Vorn', 'Anteriore', 'Delantera'],
        'Cargo': ['Soute', 'Fracht', 'Merci', 'Carga'],
        'Service': ['Service', 'Service', 'Servizio', 'Servicio'],
        'The warning comes on, with its voice where it has one. The system itself goes on working.': ["L'alarme s'allume, avec sa voix si elle en a une. Le syst\u00e8me continue de fonctionner.", 'Die Warnung leuchtet, mit Stimme, wo es eine gibt. Das System selbst arbeitet weiter.', "L'avviso si accende, con la voce se esiste. Il sistema continua a funzionare.", 'El aviso se enciende, con su voz si la tiene. El sistema sigue funcionando.'],
        'The warning comes on and the system stops. The step in the list mends it, as on the aircraft.': ["L'alarme s'allume et le syst\u00e8me s'arr\u00eate. L'action de la liste le r\u00e9tablit, comme dans l'avion.", 'Die Warnung leuchtet und das System f\u00e4llt aus. Der Schritt der Liste behebt es, wie im Flugzeug.', "L'avviso si accende e il sistema si ferma. L'azione della lista lo ripristina, come sull'aereo.", 'El aviso se enciende y el sistema se para. La acci\u00f3n de la lista lo resuelve, como en el avi\u00f3n.'],
        'The system really stops and comes back only when you end the failure.': ["Le syst\u00e8me s'arr\u00eate vraiment et ne revient que lorsque vous terminez la panne.", 'Das System f\u00e4llt wirklich aus und kommt erst zur\u00fcck, wenn Sie die St\u00f6rung beenden.', 'Il sistema si ferma davvero e torna solo quando termini il guasto.', 'El sistema se para de verdad y solo vuelve cuando usted termina la falla.'],
        'The cabin altitude climbs on the gauges, with light and voice. The sim shows no passengers and no effect on the pilot.': ["L'altitude cabine monte aux instruments, avec voyant et voix. Le simulateur ne montre ni passagers ni effet sur le pilote.", 'Die Kabinenh\u00f6he steigt an den Anzeigen, mit Licht und Stimme. Der Simulator zeigt weder Passagiere noch Wirkung auf den Piloten.', 'La quota cabina sale sugli strumenti, con luce e voce. Il simulatore non mostra passeggeri n\u00e9 effetti sul pilota.', 'La altitud de cabina sube en los indicadores, con luz y voz. El simulador no muestra pasajeros ni efectos en el piloto.'],
        'The engine really stops and will not light again until you end the failure.': ["Le moteur s'arr\u00eate vraiment et ne se rallume pas avant la fin de la panne.", 'Das Triebwerk f\u00e4llt wirklich aus und z\u00fcndet erst wieder, wenn Sie die St\u00f6rung beenden.', 'Il motore si ferma davvero e non si riaccende finch\u00e9 non termini il guasto.', 'El motor se para de verdad y no vuelve a encender hasta que usted termine la falla.'],
        'The engine flames out but can be lit again in flight with the list.': ["Le moteur s'\u00e9teint mais peut \u00eatre rallum\u00e9 en vol avec la liste.", 'Das Triebwerk erlischt, l\u00e4sst sich aber mit der Liste im Flug wieder z\u00fcnden.', 'Il motore si spegne ma si pu\u00f2 riaccendere in volo con la lista.', 'El motor se apaga, pero puede reencenderse en vuelo con la lista.'],
        'Fire lights, bell and voice. No flames show outside. Pull the handle in the cockpit and tap the bottle here to discharge it.': ['Voyants, cloche et voix de feu. Pas de flammes dehors. Tirez la poign\u00e9e dans le poste et touchez la bouteille ici pour la percuter.', 'Feuerlichter, Glocke und Stimme. Au\u00dfen keine Flammen. Griff im Cockpit ziehen und hier die Flasche antippen, um sie auszul\u00f6sen.', 'Luci, campana e voce di fuoco. Nessuna fiamma fuori. Tira la maniglia in cabina e tocca qui la bombola per scaricarla.', 'Luces, campana y voz de fuego. No hay llamas por fuera. Tire de la manija en la cabina y toque aqu\u00ed la botella para descargarla.'],
        'Fire lights, bell and voice, no flames outside. The SHUTOFF/EXTG switch overhead puts it out.': ["Voyants, cloche et voix de feu, sans flammes dehors. L'interrupteur SHUTOFF/EXTG du plafond l'\u00e9teint.", 'Feuerlichter, Glocke und Stimme, au\u00dfen keine Flammen. Der Schalter SHUTOFF/EXTG im Overhead l\u00f6scht es.', "Luci, campana e voce di fuoco, senza fiamme fuori. L'interruttore SHUTOFF/EXTG sul pannello superiore lo spegne.", 'Luces, campana y voz de fuego, sin llamas por fuera. El interruptor SHUTOFF/EXTG del techo lo apaga.'],
        "Only the gauges and lights change. The sim's engine stays healthy.": ['Seuls les instruments et voyants changent. Le moteur du simulateur reste sain.', 'Nur Anzeigen und Lichter \u00e4ndern sich. Das Triebwerk im Simulator bleibt gesund.', 'Cambiano solo strumenti e luci. Il motore del simulatore resta sano.', 'Solo cambian los indicadores y las luces. El motor del simulador sigue normal.'],
        'SMOKE light and voice. The sim shows no smoke in the cockpit.': ['Voyant SMOKE et voix. Le simulateur ne montre pas de fum\u00e9e dans le poste.', 'Licht SMOKE und Stimme. Der Simulator zeigt keinen Rauch im Cockpit.', 'Luce SMOKE e voce. Il simulatore non mostra fumo in cabina.', 'Luz SMOKE y voz. El simulador no muestra humo en la cabina.'],
        'SMOKE light and voice, no smoke to be seen. Tap the extinguisher here to discharge it.': ["Voyant SMOKE et voix, sans fum\u00e9e visible. Touchez l'extincteur ici pour le percuter.", 'Licht SMOKE und Stimme, kein sichtbarer Rauch. Hier den L\u00f6scher antippen, um ihn auszul\u00f6sen.', "Luce SMOKE e voce, nessun fumo visibile. Tocca qui l'estintore per scaricarlo.", 'Luz SMOKE y voz, sin humo visible. Toque aqu\u00ed el extintor para descargarlo.'],
        'The sim cannot make this happen. Only the list of what to do is here.': ['Le simulateur ne peut pas provoquer cela. Seule la liste des actions est ici.', 'Der Simulator kann das nicht ausl\u00f6sen. Hier steht nur die Liste der Schritte.', "Il simulatore non pu\u00f2 provocarlo. Qui c'\u00e8 solo la lista di cosa fare.", 'El simulador no puede provocarlo. Aqu\u00ed est\u00e1 solo la lista de qu\u00e9 hacer.'],
        'Not a failure but a procedure. Use it when another list calls for it.': ["Ce n'est pas une panne mais une proc\u00e9dure. \u00c0 suivre quand une autre liste le demande.", 'Keine St\u00f6rung, sondern ein Verfahren. Benutzen, wenn eine andere Liste es verlangt.', "Non \u00e8 un guasto ma una procedura. Usala quando un'altra lista la richiede.", 'No es una falla sino un procedimiento. \u00daselo cuando otra lista lo pida.'],
        'The trim runs by itself until you transfer to the other autopilot computer or pull the breakers. The buttons on the wheel do not stop it.': ["Le compensateur d\u00e9file seul jusqu'au passage \u00e0 l'autre calculateur du pilote auto ou au tirage des disjoncteurs. Les boutons du volant ne l'arr\u00eatent pas.", 'Die Trimmung l\u00e4uft von selbst, bis Sie auf den anderen Autopilotrechner umschalten oder die Sicherungen ziehen. Die Tasten am Steuerhorn stoppen sie nicht.', "Il trim corre da solo finch\u00e9 non passi all'altro computer dell'autopilota o tiri gli interruttori. I pulsanti sul volantino non lo fermano.", 'El compensador corre solo hasta que pase al otro computador del autopiloto o saque los disyuntores. Los botones del volante no lo paran.'],
        'The rudder trim pulls the nose aside until you switch both RUDDER switches off.': ["Le compensateur de direction tire le nez de c\u00f4t\u00e9 jusqu'\u00e0 la coupure des deux interrupteurs RUDDER.", 'Die Seitentrimmung zieht die Nase zur Seite, bis beide RUDDER-Schalter aus sind.', 'Il trim del timone tira il muso di lato finch\u00e9 non spegni entrambi gli interruttori RUDDER.', 'El compensador del tim\u00f3n lleva el morro hacia un lado hasta apagar los dos interruptores RUDDER.'],
        'The display and lights show it. The wings of the sim stay symmetrical.': ["L'afficheur et les voyants l'indiquent. Les ailes du simulateur restent sym\u00e9triques.", 'Anzeige und Lichter zeigen es. Die Fl\u00fcgel im Simulator bleiben symmetrisch.', 'Il display e le luci lo indicano. Le ali del simulatore restano simmetriche.', 'La pantalla y las luces lo indican. Las alas del simulador siguen sim\u00e9tricas.'],
        'The gear stops obeying its lever, as with breaker B25 out. The override and the free fall work.': ["Le train n'ob\u00e9it plus au levier, comme avec le disjoncteur B25 tir\u00e9. La commande de secours et la chute libre fonctionnent.", 'Das Fahrwerk folgt dem Hebel nicht mehr, wie mit gezogener Sicherung B25. Override und Freifall funktionieren.', "Il carrello non obbedisce pi\u00f9 alla leva, come con l'interruttore B25 fuori. Override e caduta libera funzionano.", 'El tren deja de obedecer a la palanca, como con el disyuntor B25 fuera. El override y la ca\u00edda libre funcionan.'],
        'The fluid is gone and the pressure falls to zero, with all that lives on it.': ['Le liquide est perdu et la pression tombe \u00e0 z\u00e9ro, avec tout ce qui en d\u00e9pend.', 'Die Fl\u00fcssigkeit ist weg und der Druck f\u00e4llt auf null, mit allem, was daran h\u00e4ngt.', 'Il fluido finisce e la pressione va a zero, con tutto ci\u00f2 che ne dipende.', 'El fluido se acaba y la presi\u00f3n cae a cero, con todo lo que depende de ella.'],
        'One breaker overhead pops out. Find it and push it back in.': ['Un disjoncteur du plafond saute. Trouvez-le et renfoncez-le.', 'Eine Sicherung im Overhead springt heraus. Finden und wieder eindr\u00fccken.', 'Un interruttore sul pannello superiore scatta. Trovalo e rimettilo dentro.', 'Un disyuntor del techo salta. Encu\u00e9ntrelo y vuelva a empujarlo.'],
        'The bus really dies, with everything on it.': ["La barre est vraiment perdue, avec tout ce qu'elle alimente.", 'Die Schiene f\u00e4llt wirklich aus, mit allem, was daran h\u00e4ngt.', 'La barra si spegne davvero, con tutto ci\u00f2 che alimenta.', 'La barra muere de verdad, con todo lo que alimenta.'],
        'The display really fails. The transfer switches bring the picture back.': ["L'\u00e9cran tombe vraiment en panne. Les interrupteurs de transfert ram\u00e8nent l'image.", 'Die Anzeige f\u00e4llt wirklich aus. Die Umschalter bringen das Bild zur\u00fcck.', "Lo schermo si guasta davvero. Gli interruttori di trasferimento riportano l'immagine.", 'La pantalla falla de verdad. Los interruptores de transferencia devuelven la imagen.'],
        'The autopilot computer dies. Transfer to the other one and it engages again.': ["Le calculateur du pilote auto tombe en panne. Passez \u00e0 l'autre et il s'engage de nouveau.", 'Der Autopilotrechner f\u00e4llt aus. Auf den anderen umschalten, dann rastet er wieder ein.', "Il computer dell'autopilota si guasta. Passa all'altro e si inserisce di nuovo.", 'El computador del autopiloto muere. Pase al otro y vuelve a conectarse.'],
        'Rapid depressurization': ['D\u00e9pressurisation rapide', 'Schneller Druckverlust', 'Depressurizzazione rapida', 'Despresurizaci\u00f3n r\u00e1pida'],
        'Emergency descent': ["Descente d'urgence", 'Notabstieg', "Discesa d'emergenza", 'Descenso de emergencia'],
        'Automatic pressurization': ['Pressurisation automatique', 'Automatische Druckregelung', 'Pressurizzazione automatica', 'Presurizaci\u00f3n autom\u00e1tica'],
        'Cabin altitude high': ['Altitude cabine \u00e9lev\u00e9e', 'Kabinenh\u00f6he zu gro\u00df', 'Quota cabina alta', 'Altitud de cabina alta'],
        'Bleed overheat': ["Surchauffe pr\u00e9l\u00e8vement d'air", 'Zapfluft \u00fcberhitzt', 'Spillamento surriscaldato', 'Sangrado sobrecalentado'],
        'Engine bleed failure': ['Panne pr\u00e9l\u00e8vement moteur', 'Zapfluft ausgefallen', 'Guasto spillamento motore', 'Falla del sangrado del motor'],
        'Pack failure': ['Panne de pack', 'Klimaanlage ausgefallen', 'Guasto pack', 'Falla de pack'],
        'Duct leak': ["Fuite d'air chaud", 'Hei\u00dfluftleck', "Perdita d'aria calda", 'Fuga de aire caliente'],
        'Duct overheat': ['Surchauffe de conduit', 'Luftkanal \u00fcberhitzt', 'Condotto surriscaldato', 'Conducto sobrecalentado'],
        'Electronic bay hot': ['Soute \u00e9lectronique chaude', 'Elektronikraum hei\u00df', 'Vano elettronico caldo', 'Bah\u00eda electr\u00f3nica caliente'],
        'Crew oxygen leak': ["Fuite d'oxyg\u00e8ne \u00e9quipage", 'Sauerstoffleck Besatzung', 'Perdita ossigeno equipaggio', 'Fuga de ox\u00edgeno'],
        'APU duct leak': ["Fuite d'air APU", 'APU-Luftleck', "Perdita d'aria APU", 'Fuga de aire de la APU'],
        'Oil hot': ['Huile chaude', '\u00d6l hei\u00df', 'Olio caldo', 'Aceite caliente'],
        'EGT high': ['EGT \u00e9lev\u00e9e', 'EGT zu hoch', 'EGT alta', 'EGT alta'],
        'Start contactor stuck': ['Contacteur de d\u00e9marrage coll\u00e9', 'Startsch\u00fctz klemmt', 'Contattore avviamento bloccato', 'Contactor de arranque pegado'],
        'Generator off bus': ['G\u00e9n\u00e9ratrice hors barre', 'Generator nicht am Netz', 'Generatore fuori barra', 'Generador fuera de barra'],
        'Oil pressure low': ["Pression d'huile basse", '\u00d6ldruck niedrig', 'Pressione olio bassa', 'Presi\u00f3n de aceite baja'],
        'Fuel pressure low': ['Pression carburant basse', 'Kraftstoffdruck niedrig', 'Pressione carburante bassa', 'Presi\u00f3n de combustible baja'],
        'Battery overheat': ['Surchauffe batterie', 'Batterie \u00fcberhitzt', 'Batteria surriscaldata', 'Bater\u00eda sobrecalentada'],
        'Loss of all generators': ['Perte de toutes g\u00e9n\u00e9ratrices', 'Alle Generatoren aus', 'Perdita di tutti i generatori', 'P\u00e9rdida de los generadores'],
        'Breaker tripped': ['Disjoncteur saut\u00e9', 'Sicherung ausgel\u00f6st', 'Interruttore scattato', 'Disyuntor disparado'],
        'Emergency bus off': ['Barre de secours perdue', 'Notschiene aus', 'Barra di emergenza persa', 'Barra de emergencia'],
        'Inverter': ['Onduleur', 'Wechselrichter', 'Inverter', 'Inversor'],
        'Central bus short': ['Court-circuit barre centrale', 'Kurzschluss Zentralschiene', 'Corto barra centrale', 'Corto en la barra central'],
        'DC bus 1 short': ['Court-circuit barre DC 1', 'Kurzschluss DC-Schiene 1', 'Corto barra DC 1', 'Corto en la barra DC 1'],
        'DC bus 2 short': ['Court-circuit barre DC 2', 'Kurzschluss DC-Schiene 2', 'Corto barra DC 2', 'Corto en la barra DC 2'],
        'Engine failure': ['Panne moteur', 'Triebwerksausfall', 'Guasto motore', 'Falla de motor'],
        'Failure with autopilot on': ['Panne avec pilote auto', 'Ausfall mit Autopilot', 'Guasto con autopilota', 'Falla con autopiloto'],
        'Engine fire in flight': ['Feu moteur en vol', 'Triebwerksbrand im Flug', 'Fuoco motore in volo', 'Fuego en motor en vuelo'],
        'Engine fire on ground': ['Feu moteur au sol', 'Triebwerksbrand am Boden', 'Fuoco motore a terra', 'Fuego en motor en tierra'],
        'All engines out': ['Perte des deux moteurs', 'Beide Triebwerke aus', 'Perdita dei due motori', 'P\u00e9rdida de los dos motores'],
        'Airstart': ['Rallumage en vol', 'Anlassen im Flug', 'Riavviamento in volo', 'Reencendido en vuelo'],
        'Precautionary shutdown': ['Arr\u00eat pr\u00e9ventif', 'Vorsorgliches Abstellen', 'Spegnimento precauzionale', 'Corte preventivo'],
        'Driftdown': ['Descente sur un moteur', 'Sinkflug mit einem Motor', 'Discesa con un motore', 'Descenso con un motor'],
        'One-engine landing': ['Atterrissage sur un moteur', 'Landung mit einem Motor', 'Atterraggio con un motore', 'Aterrizaje con un motor'],
        'EEC failure': ['Panne EEC', 'EEC-Ausfall', 'Guasto EEC', 'Falla de EEC'],
        'Electronic control hunting': ['R\u00e9gulation instable', 'Elektronische Regelung pendelt', 'Controllo elettronico instabile', 'Control electr\u00f3nico inestable'],
        'Start stuck above 50 % NH': ['D\u00e9marrage bloqu\u00e9, NH > 50 %', 'Start h\u00e4ngt \u00fcber 50 % NH', 'Avviamento bloccato oltre 50 %', 'Arranque pegado sobre 50 %'],
        'Propeller overspeed': ['Survitesse h\u00e9lice', 'Propeller-\u00dcberdrehzahl', 'Fuorigiri elica', 'Sobrevelocidad de h\u00e9lice'],
        'BETA light in flight': ['Voyant BETA en vol', 'BETA-Licht im Flug', 'Luce BETA in volo', 'Luz BETA en vuelo'],
        'Uncommanded feathering': ['Mise en drapeau intempestive', 'Ungewollte Segelstellung', 'Bandiera non comandata', 'Embanderamiento no pedido'],
        'IDLE UNLK light': ['Voyant IDLE UNLK', 'Licht IDLE UNLK', 'Luce IDLE UNLK', 'Luz IDLE UNLK'],
        'Fuel filter': ['Filtre \u00e0 carburant', 'Kraftstofffilter', 'Filtro carburante', 'Filtro de combustible'],
        'Fuel temperature low': ['Carburant froid', 'Kraftstoff zu kalt', 'Carburante freddo', 'Combustible fr\u00edo'],
        'Cabin fire or smoke': ['Feu ou fum\u00e9e en cabine', 'Feuer oder Rauch, Kabine', 'Fuoco o fumo in cabina', 'Fuego o humo en cabina'],
        'Smoke clearing': ['\u00c9vacuer la fum\u00e9e', 'Rauch entfernen', 'Eliminare il fumo', 'Eliminar el humo'],
        'Air conditioning smoke': ['Fum\u00e9e climatisation', 'Rauch aus Klimaanlage', 'Fumo condizionamento', 'Humo del aire acondicionado'],
        'Electrical smoke': ['Fum\u00e9e \u00e9lectrique', 'Elektrischer Rauch', 'Fumo elettrico', 'Humo el\u00e9ctrico'],
        'Baggage smoke': ['Fum\u00e9e en soute', 'Rauch im Gep\u00e4ckraum', 'Fumo nel bagagliaio', 'Humo en el equipaje'],
        'Toilet smoke': ['Fum\u00e9e aux toilettes', 'Rauch in der Toilette', 'Fumo nella toilette', 'Humo en el ba\u00f1o'],
        'Trim runaway': ['Emballement du compensateur', 'Durchlaufende Trimmung', 'Trim in fuga', 'Compensador desbocado'],
        'Trim jammed': ['Compensateur bloqu\u00e9', 'Trimmung klemmt', 'Trim bloccato', 'Compensador trabado'],
        'Ailerons jammed': ['Ailerons bloqu\u00e9s', 'Querruder klemmt', 'Alettoni bloccati', 'Alerones trabados'],
        'Elevator jammed': ['Profondeur bloqu\u00e9e', 'H\u00f6henruder klemmt', 'Equilibratore bloccato', 'Elevador trabado'],
        'ADVANCED S.W.S. light': ['Voyant ADVANCED S.W.S.', 'Licht ADVANCED S.W.S.', 'Luce ADVANCED S.W.S.', 'Luz ADVANCED S.W.S.'],
        'Stall warning system': ['Avertisseur de d\u00e9crochage', '\u00dcberziehwarnung', 'Avviso di stallo', 'Aviso de p\u00e9rdida'],
        'Rudder system inoperative': ['Direction hors service', 'Seitenruder ausgefallen', 'Timone inoperativo', 'Tim\u00f3n inoperativo'],
        'Pedals jammed': ['P\u00e9dales bloqu\u00e9es', 'Pedale klemmen', 'Pedali bloccati', 'Pedales trabados'],
        'RUDDER SPEED SW light': ['Voyant RUDDER SPEED SW', 'Licht RUDDER SPEED SW', 'Luce RUDDER SPEED SW', 'Luz RUDDER SPEED SW'],
        'Unwanted yaw': ['Lacet intempestif', 'Ungewolltes Gieren', 'Imbardata indesiderata', 'Gui\u00f1ada no deseada'],
        'Green system lost': ['Perte du syst\u00e8me vert', 'Gr\u00fcnes System aus', 'Sistema verde perso', 'P\u00e9rdida del sistema verde'],
        'Blue system lost': ['Perte du syst\u00e8me bleu', 'Blaues System aus', 'Sistema blu perso', 'P\u00e9rdida del sistema azul'],
        'Both systems lost': ['Perte des deux syst\u00e8mes', 'Beide Systeme aus', 'Persi entrambi i sistemi', 'P\u00e9rdida de los dos sistemas'],
        'Main pump lost': ['Pompe moteur perdue', 'Hauptpumpe ausgefallen', 'Pompa principale persa', 'Bomba principal'],
        'Reservoir low level': ['Niveau r\u00e9servoir bas', 'Beh\u00e4lterstand niedrig', 'Livello serbatoio basso', 'Nivel bajo del dep\u00f3sito'],
        'Reservoir low pressure': ['Pression r\u00e9servoir basse', 'Beh\u00e4lterdruck niedrig', 'Pressione serbatoio bassa', 'Presi\u00f3n baja del dep\u00f3sito'],
        'Hydraulic filter': ['Filtre hydraulique', 'Hydraulikfilter', 'Filtro idraulico', 'Filtro hidr\u00e1ulico'],
        'Fluid overheat': ['Surchauffe du liquide', 'Fl\u00fcssigkeit \u00fcberhitzt', 'Fluido surriscaldato', 'Fluido sobrecalentado'],
        'Gear does not extend': ['Le train ne sort pas', 'Fahrwerk f\u00e4hrt nicht aus', 'Il carrello non esce', 'El tren no baja'],
        'Gear lights disagree': ['Voyants train en d\u00e9saccord', 'Fahrwerkslichter uneins', 'Luci carrello discordi', 'Luces del tren en desacuerdo'],
        'Gear lever will not go up': ['Levier bloqu\u00e9 en bas', 'Hebel geht nicht hoch', 'La leva non sale', 'La palanca no sube'],
        'Nose wheel steering': ['Orientation train avant', 'Bugradsteuerung', 'Sterzo ruotino', 'Direcci\u00f3n de nariz'],
        'Windshield overheat': ['Surchauffe pare-brise', 'Scheibe \u00fcberhitzt', 'Parabrezza surriscaldato', 'Parabrisas sobrecalentado'],
        'Windshield heat': ['Chauffage pare-brise', 'Scheibenheizung', 'Riscaldamento parabrezza', 'Calefacci\u00f3n del parabrisas'],
        'LOW SPEED in icing': ['LOW SPEED en givrage', 'LOW SPEED bei Vereisung', 'LOW SPEED nel ghiaccio', 'LOW SPEED con hielo'],
        'Leading edge boots': ['D\u00e9givreurs de voilure', 'Fl\u00fcgelenteisung', 'Sghiacciatori alari', 'Botas de deshielo'],
        'De-ice monitor': ['Moniteur de d\u00e9givrage', 'Enteisungsmonitor', 'Monitor antighiaccio', 'Monitor de deshielo'],
        'Propeller heat': ['D\u00e9givrage h\u00e9lice', 'Propellerenteisung', 'Antighiaccio elica', 'Deshielo de h\u00e9lice'],
        'Engine air inlet': ["Entr\u00e9e d'air moteur", 'Triebwerkseinlauf', "Presa d'aria motore", 'Toma de aire del motor'],
        'Pitot heat': ['R\u00e9chauffage pitot', 'Pitotheizung', 'Riscaldamento pitot', 'Calefacci\u00f3n del pitot'],
        'Angle of attack sensor': ["Sonde d'incidence", 'Anstellwinkelsensor', "Sensore d'incidenza", 'Sensor de \u00e1ngulo de ataque'],
        'Sideslip sensor': ['Sonde de d\u00e9rapage', 'Schiebewinkelsensor', 'Sensore di derapata', 'Sensor de derrape'],
        'TAT sensor': ['Sonde TAT', 'TAT-Sensor', 'Sensore TAT', 'Sensor TAT'],
        'AHRS': ['AHRS', 'AHRS', 'AHRS', 'AHRS'],
        'Attitudes disagree': ['Assiettes en d\u00e9saccord', 'Lageanzeigen uneins', 'Assetti discordi', 'Actitudes en desacuerdo'],
        'DPU FAIL flag': ['Drapeau DPU FAIL', 'Flagge DPU FAIL', 'Bandierina DPU FAIL', 'Bandera DPU FAIL'],
        'EADI blank': ['EADI noir', 'EADI dunkel', 'EADI spento', 'EADI apagado'],
        'XDTA flag': ['Drapeau XDTA', 'Flagge XDTA', 'Bandierina XDTA', 'Bandera XDTA'],
        'SPD flag': ['Drapeau SPD', 'Flagge SPD', 'Bandierina SPD', 'Bandera SPD'],
        'EFIS overheat': ['Surchauffe EFIS', 'EFIS \u00fcberhitzt', 'EFIS surriscaldato', 'EFIS sobrecalentado'],
        'Autopilot computer': ['Calculateur pilote auto', 'Autopilotrechner', 'Computer autopilota', 'Computador del autopiloto'],
        'Autopilot servo': ['Servo du pilote auto', 'Autopilotservo', 'Servo autopilota', 'Servo del autopiloto'],
        'Autopilot trim': ['Compensation pilote auto', 'Autopilottrimmung', 'Trim autopilota', 'Compensaci\u00f3n del autopiloto'],
        'Autopilot hardover': ['Embard\u00e9e du pilote auto', 'Autopilot schl\u00e4gt aus', 'Autopilota a fondo corsa', 'Autopiloto a fondo'],
        'GPWS failed or false alert': ['GPWS en panne ou fausse alerte', 'GPWS aus oder Fehlalarm', 'GPWS guasto o falso allarme', 'GPWS fall\u00f3 o alerta falsa'],
        'Ditching': ['Amerrissage', 'Notwasserung', 'Ammaraggio', 'Amaraje'],
        'Forced landing': ['Atterrissage forc\u00e9', 'Notlandung', 'Atterraggio forzato', 'Aterrizaje forzoso'],
        'Evacuation': ['\u00c9vacuation', 'Evakuierung', 'Evacuazione', 'Evacuaci\u00f3n'],
        'Bird strike': ['Collision aviaire', 'Vogelschlag', 'Impatto con volatili', 'Choque con ave'],
        'Cracked windshield': ['Pare-brise fissur\u00e9', 'Scheibe gerissen', 'Parabrezza incrinato', 'Parabrisas agrietado'],
        'Door light': ['Porte d\u00e9verrouill\u00e9e', 'T\u00fcr nicht verriegelt', 'Porta non bloccata', 'Puerta sin trabar'],
        'Landing below -40 \u00b0C': ['Atterrissage sous -40 \u00b0C', 'Landung unter -40 \u00b0C', 'Atterraggio sotto -40 \u00b0C', 'Aterrizaje bajo -40 \u00b0C'],
        'Structural damage': ['Dommage structurel', 'Strukturschaden', 'Danno strutturale', 'Da\u00f1o estructural'],
        'Real failure': ['Panne r\u00e9elle', 'Echte St\u00f6rung', 'Guasto reale', 'Falla real'],
        'Warnings and gauges only': ['Alarmes et cadrans seuls', 'Nur Anzeigen, Warnungen', 'Solo avvisi e strumenti', 'Solo avisos e indicadores'],
        'List only': ['Liste seule', 'Nur Liste', 'Solo lista', 'Solo la lista'],
        'tap to discharge': ['touchez pour percuter', 'antippen zum Ausl\u00f6sen', 'tocca per scaricare', 'toque para descargar'],
        'Right now': ['Maintenant', 'Sofort', 'Subito', 'Ahora'],
        'After the list': ['Apr\u00e8s la liste', 'Nach der Liste', 'Dopo la lista', 'Tras la lista'],
        'Mended': ['R\u00e9par\u00e9', 'Behoben', 'Risolto', 'Resuelto'],
        'Stays': ['Persiste', 'Bleibt', 'Resta', 'Persiste'],
        'End them all ({0})': ['Tout terminer ({0})', 'Alle beenden ({0})', 'Termina tutti ({0})', 'Terminar todas ({0})'],
        'No failure': ['Aucune panne', 'Keine St\u00f6rung', 'Nessun guasto', 'Ninguna falla'],
        'Active': ['Active', 'Aktiv', 'Attivo', 'Activa'],
        'In {0} s': ['Dans {0} s', 'In {0} s', 'Tra {0} s', 'En {0} s'],
        'End the failure': ['Terminer la panne', 'St\u00f6rung beenden', 'Termina guasto', 'Terminar la falla'],
        'Simulate': ['Simuler', 'Simulieren', 'Simula', 'Simular'],
        'Red edge: from memory, before reading the list.': ['Bord rouge : de m\u00e9moire, avant de lire la liste.', 'Roter Rand: auswendig, vor dem Lesen der Liste.', 'Bordo rosso: a memoria, prima di leggere la lista.', 'Borde rojo: de memoria, antes de leer la lista.'],
        'Pull the fire handle in the cockpit first': ["Tirez d'abord la poign\u00e9e feu dans le poste", 'Zuerst den Feuergriff im Cockpit ziehen', 'Prima tira la maniglia antincendio in cabina', 'Antes tire de la manija de fuego en la cabina'],
        'The bottle is empty': ['La bouteille est vide', 'Die Flasche ist leer', 'La bombola \u00e8 vuota', 'La botella est\u00e1 vac\u00eda'],
        'Emerg.': ['Urgence', 'Notfall', 'Emerg.', 'Emerg.'],
    };

    const PHASES = ['prep', 'board', 'out', 'fly', 'down', 'in'];
    /** Languages of the tablet, by their own names. Those after Portuguese are columns of WORDS. */
    const LANGS = [['en', 'English'], ['pt', 'Portugu\u00eas'], ['fr', 'Fran\u00e7ais'], ['de', 'Deutsch'], ['it', 'Italiano'], ['es', 'Espa\u00f1ol']];
    const THOUSANDS = { en: ',', pt: '.', fr: '\u00a0', de: '.', it: '.', es: '.' };
    const DEFAULTS = { theme: 'day', autoNight: true, unit: 'kg', lang: 'en', user: '', autoPhase: true, todWarn: true, autoTick: true, gsx: true, dim: 0, realTime: true };
    const RATE = { pax: 5, off: 8, bagKg: 150, fuelKg: 320 }; // passengers and kilograms a minute, at a small stand with one truck
    const SEATS = 30, STOP_KT = 0.5, SETTLE_MS = 10000, JUMP_NM = 5;
    /** Seat 0..29 = row * 3 + column (A alone, then B and C across the aisle) to payload station 1-based. */
    const stationOf = (seat) => { const r = Math.floor(seat / 3); return r < 3 ? 4 : r < 7 ? 5 : 6; };
    class App {
        constructor(sim, sv) {
            this.sim = sim;
            this.sv = sv;
            this.screen = 'now';
            this.phase = 'prep';
            this.keys = null;
            this.ask = null;
            this.report = null;
            /** Message at the foot of the screen and when it goes. */
            this.note = null;
            // flight
            this.ofp = null;
            this.ofpBusy = false;
            this.ofpPage = -1;
            this.ofpScroll = 0;
            this.orig = null;
            this.dest = null;
            this.altn = null;
            this.metar = {};
            this.wxBusy = false;
            this.fmc = null;
            this.sent = 'no';
            this.missing = [];
            this.rwyDep = '';
            this.rwyArr = '';
            this.perfTab = 'to';
            this.over = {}; // figures typed over the sim's on the performance screen
            this.offAt = 0;
            this.offFuel = 0;
            this.onAt = 0;
            this.touch = NaN;
            this.wasGround = true;
            this.warned = false;
            /** In the air long enough and fast enough to be a flight; the first moments of a load can look airborne. */ this.flew = false;
            this.upFor = 0;
            this.settle = 0;
            this.polled = 0;
            // charts
            this.ch = { apt: '', group: 'apt', from: 'LIDO', list: [], state: 'idle', open: null, pages: [], page: 0,
                src: '', zoom: 1, x: 0, y: 0, follow: false, full: false, map: false, nm: 20, draw: false, first: 0, night: true };
            this.pins = [];
            /** Lines drawn on a chart, by page, in fractions of it. */
            this.ink = {};
            this.asked = 0;
            // weights: what the pilot wants on board
            this.seats = Array(SEATS).fill(true);
            this.bagRear = 600;
            this.bagFwd = 100;
            this.fuelWant = 0;
            this.loading = { pax: false, fuel: false };
            this.aboard = Array(SEATS).fill(true);
            this.carry = 0;
            this.paxLb = BALANCE.paxLb;
            this.lastSim = -1;
            // checklists: "n0:3" = normal list 0, item 3
            this.list = { emerg: false, i: 0, page: 0 };
            this.ticks = {};
            // emergencies: the page open, and the failures waiting for their time (seconds of sim)
            this.em = { ch: 'air', id: 'depress', side: 1, page: 0, wait: 0 };
            this.armed = [];
            this.sysTab = 'eng';
            this.table = 'eng';
            this.tv = { nose: 45, stick: 3, read: 3, nm: 300, pay: 2500, fl: 250, zoom: 0 };
            this.push = '';
            this.nextWx = 0;
            this.nextNear = 0;
            this.nearest = '';
            // ---- words and numbers ----
            /** The words in the chosen language, {0}, {1}... replaced by the values. English stands in for a missing one. */
            this.t = (pt, en, ...v) => {
                var _a, _b, _c;
                const l = this.set.lang, w = l === 'en' ? en : l === 'pt' ? pt : (_c = (_b = ((_a = WORDS[`${en}#${pt}`]) !== null && _a !== void 0 ? _a : WORDS[en])) === null || _b === void 0 ? void 0 : _b[LANGS.findIndex((q) => q[0] === l) - 2]) !== null && _c !== void 0 ? _c : en;
                return v.length ? w.replace(/\{(\d)\}/g, (_, i) => String(v[Number(i)])) : w;
            };
            /** 12345 as 12.345 or 12,345. */
            this.n = (v, d = 0) => {
                if (!isFinite(v))
                    return '---';
                const [a, b] = Math.abs(v).toFixed(d).split('.'), s = a.replace(/\B(?=(\d{3})+$)/g, THOUSANDS[this.set.lang]);
                return (v < 0 && Number(v.toFixed(d)) !== 0 ? '-' : '') + s + (b ? (this.set.lang === 'en' ? '.' : ',') + b : '');
            };
            /** Pounds in the chosen unit, to 10. */
            this.w = (lb, unit = true) => this.n(Math.round((this.set.unit === 'kg' ? kgOf(lb) : lb) / 10) * 10) + (unit ? ' ' + this.set.unit : '');
            this.hm = (s) => { const m = Math.max(0, Math.floor(s / 60)); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
            this.set = Object.assign(Object.assign({}, DEFAULTS), this.read('SET', {}));
            this.speeds = this.read('SPD', {});
            this.pins = this.read('PINS', []);
            this.sample();
            this.syncLoad();
            sv.onRoute((r) => { this.fmc = r; });
            sv.askRoute();
            sv.onRouteResult((r) => { if (r.id !== this.asked)
                return; this.missing = r.missing; this.sent = r.ok && !r.missing.length ? 'ok' : 'part'; });
            this.settle = sim.now() + SETTLE_MS;
            this.begin();
        }
        /** A tablet started in flight, or on the ground with the engines running, begins at that phase. */
        begin() {
            const l = this.live;
            this.phase = !l.ground ? 'fly' : l.run.some(Boolean) ? 'out' : 'prep';
            this.wasGround = l.ground;
            this.flew = false;
            this.upFor = 0;
            this.offAt = l.ground ? 0 : l.sim;
            this.offFuel = l.ground ? 0 : l.fuel;
            this.onAt = 0;
            this.touch = NaN;
            this.warned = false;
        }
        /** Forgets the flight that ended: plan, places, ticks and typed figures. What is on board and the settings stay. */
        newFlight() {
            this.ofp = null;
            this.orig = this.dest = this.altn = null;
            this.rwyDep = this.rwyArr = '';
            this.sent = 'no';
            this.missing = [];
            this.over = {};
            this.ticks = {};
            this.armed = [];
            this.ofpPage = -1;
            this.metar = {};
            this.stopLoad();
            this.begin();
            this.syncLoad();
            this.nextNear = 0;
            this.screen = 'now';
        }
        tell(text, warn = false) { this.note = { text, warn, until: this.sim.now() + (warn ? 9000 : 5000) }; }
        read(k, d) { try {
            const s = this.sv.load('EMB120_EFB_' + k);
            return s ? JSON.parse(s) : d;
        }
        catch (_a) {
            return d;
        } }
        write(k, v) { this.sv.save('EMB120_EFB_' + k, JSON.stringify(v)); }
        change(k, v) { this.set[k] = v; this.write('SET', this.set); }
        go(s) {
            var _a, _b, _c, _d;
            this.screen = s;
            this.ch.full = false;
            if (s === 'charts' && !this.ch.apt)
                void this.openAirport(this.live.ground && this.phase !== 'in' ? (_b = (_a = this.orig) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : this.nearest : (_d = (_c = this.dest) === null || _c === void 0 ? void 0 : _c.id) !== null && _d !== void 0 ? _d : this.nearest);
        }
        // ---- the aircraft ----
        sample() {
            const s = this.sim, on = (n) => s.get(n, 'bool') > 0;
            this.live = {
                ground: on('SIM ON GROUND'), gs: s.get('GROUND VELOCITY', 'knots'), ias: s.get('AIRSPEED INDICATED', 'knots'), alt: s.get('INDICATED ALTITUDE', 'feet'), vs: s.get('VERTICAL SPEED', 'feet per minute'),
                lat: s.get('PLANE LATITUDE', 'degrees'), lon: s.get('PLANE LONGITUDE', 'degrees'), hdg: s.get('PLANE HEADING DEGREES TRUE', 'degrees'), utc: s.get('E:ZULU TIME', 'seconds'), sim: s.get('E:SIMULATION TIME', 'seconds'),
                tod: s.get('E:TIME OF DAY', 'enum'), run: [1, 2].map((i) => on(`GENERAL ENG COMBUSTION:${i}`)), fuel: this.fuelLb(), st: BALANCE.arm.map((_, i) => s.get(`PAYLOAD STATION WEIGHT:${i + 1}`, 'pounds')),
                weight: s.get('TOTAL WEIGHT', 'pounds'), mac: s.get('CG PERCENT', 'percent'), brake: on('BRAKE PARKING POSITION'), oat: s.get('AMBIENT TEMPERATURE', 'celsius'), qnh: s.get('SEA LEVEL PRESSURE', 'millibars') || 1013.25,
                windDir: s.get('AMBIENT WIND DIRECTION', 'degrees'), windKt: s.get('AMBIENT WIND VELOCITY', 'knots'), reg: s.getString('ATC ID') || 'PT-SLE',
            };
        }
        perGal() { return this.sim.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7; }
        fuelLb() { return (this.sim.get('FUELSYSTEM TANK QUANTITY:1', 'gallons') + this.sim.get('FUELSYSTEM TANK QUANTITY:2', 'gallons')) * this.perGal(); }
        get still() { return this.live.ground && this.live.gs < STOP_KT; }
        /** Four times a second. */
        poll() {
            const was = this.live;
            this.sample();
            const l = this.live, now = this.sim.now();
            for (const q of this.armed.filter((k) => l.sim >= k.at))
                this.startFailure(q.x, q.bit);
            this.watchSteps();
            if (this.note && now > this.note.until)
                this.note = null;
            if (this.set.autoNight && was.tod !== l.tod)
                this.set.theme = l.tod === 1 ? 'day' : 'night';
            this.load(this.lastSim < 0 ? 0 : Math.max(0, Math.min(5, l.sim - this.lastSim)));
            this.lastSim = l.sim;
            // a new flight loaded without starting the tablet again: the aircraft is suddenly somewhere else
            if (l.ground && this.polled && now - this.polled < SETTLE_MS && gc(was, l).nm > JUMP_NM) {
                this.newFlight();
                this.settle = now + SETTLE_MS;
            }
            this.polled = now;
            // while a flight loads the sim's figures come in pieces
            if (now < this.settle && !this.ofp && !this.loading.pax && !this.loading.fuel) {
                this.begin();
                this.syncLoad();
            }
            this.upFor = l.ground ? 0 : this.upFor + Math.max(0, Math.min(5, l.sim - was.sim));
            if (this.upFor > 60 && l.ias > 60)
                this.flew = true;
            if (this.wasGround && !l.ground) {
                this.offAt = l.sim;
                this.offFuel = l.fuel;
                this.onAt = 0;
                this.warned = false;
            }
            if (!this.wasGround && l.ground && this.flew) {
                this.onAt = l.sim;
                this.touch = this.sim.get('PLANE TOUCHDOWN NORMAL VELOCITY', 'feet per second') * 60;
            }
            this.wasGround = l.ground;
            if (this.set.autoPhase)
                this.follow();
            const d = this.toDest(), tod = this.tod();
            if (this.set.todWarn && !this.warned && !l.ground && this.phase === 'fly' && d > 0 && tod > 0 && d < tod + 5 && l.alt > 8000 && l.vs > -300) {
                this.warned = true;
                this.tell(this.t('Descida em 5 NM. Prepare a aproxima\u00e7\u00e3o.', 'Descent in 5 NM. Prepare the approach.'), true);
            }
            if (this.push && (!this.pushing() || !l.ground))
                this.push = '';
            if (now > this.nextNear) {
                this.nextNear = now + 60000;
                this.locate();
            }
            if (now > this.nextWx) {
                this.nextWx = now + 120000;
                this.weather();
            }
            this.sv.map.awake(this.screen === 'charts' && this.ch.map);
        }
        /** The phase follows what the aircraft does, and only forward, except after a new departure. */
        follow() {
            const l = this.live, run = l.run.some(Boolean), p = this.phase, d = this.toDest(), tod = this.tod();
            let n = p;
            if (!l.ground) {
                if (p !== 'down')
                    n = (tod > 0 && d > 0 && d < tod + 1 && (l.vs < -300 || this.offAt + 600 < l.sim)) || (l.vs < -700 && l.sim - this.offAt > 600) ? 'down' : 'fly';
            }
            else if (p === 'fly' || p === 'down')
                n = this.flew ? 'in' : run ? 'out' : 'prep';
            else if (p === 'in' && this.pushing())
                n = 'out';
            else if ((p === 'prep' || p === 'board') && (run || this.pushing()))
                n = 'out';
            else if (p === 'prep' && (this.loading.pax || this.loading.fuel))
                n = 'board';
            if (n !== p) {
                this.phase = n;
            }
        }
        pick(p) { this.phase = p; this.screen = 'now'; }
        // ---- emergencies ----
        failed(x, bit) { return !!x.fail && failing(this.sim, x.fail, bit); }
        /** Those the aircraft has now, by the first page that tells of each. */
        failures() { return TROUBLES.filter((x, i) => x.fail && failing(this.sim, x.fail, 7) && TROUBLES.findIndex((q) => q.fail === x.fail) === i); }
        /** Seconds until a failure that waits; -1 = none waits. */
        due(x, bit) { const q = this.armed.find((k) => k.x === x && k.bit === bit); return q ? Math.max(0, Math.ceil(q.at - this.live.sim)) : -1; }
        /** The side already failed, else the first. */
        sideOf(x) { var _a, _b; return (_b = (_a = (x.sides ? SIDES[x.sides].find(([b]) => this.failed(x, b)) : null)) === null || _a === void 0 ? void 0 : _a[0]) !== null && _b !== void 0 ? _b : 1; }
        failBits(x) { return Math.round(this.sim.get('L:' + failVar(x.fail), 'number')) & FAILURES[x.fail]; }
        unarm(x, bit) { this.armed = this.armed.filter((q) => q.x !== x || q.bit !== bit); }
        startFailure(x, bit, secs = 0) {
            if (!x.fail)
                return;
            this.unarm(x, bit);
            if (secs > 0) {
                this.armed.push({ x, bit, at: this.live.sim + secs });
                return;
            }
            this.clearSteps(x);
            this.sim.setL(failVar(x.fail), this.failBits(x) | bit);
        }
        endFailure(x, bit) { this.unarm(x, bit); if (x.fail)
            this.sim.setL(failVar(x.fail), this.failBits(x) & ~bit); }
        endAll() { this.armed = []; clearFailures(this.sim); }
        /** What the crew does not mend: it stays until ended here. */
        get stay() { return this.sim.get('L:EMB120_FAIL_STAY', 'bool') > 0; }
        setStay(on) { this.sim.setL('EMB120_FAIL_STAY', on ? 1 : 0); }
        /** The breaker that popped, once it has been pushed back or the list says to find it. */
        tripped(x) { const n = Math.round(this.sim.get('L:EMB120_FAIL_CB', 'number')); return x.fail === 'CB_TRIP' && this.failed(x, 1) && n > 0 ? `(${TRIPS[n - 1]})` : ''; }
        stepKey(x, i) { return `f${x.id}:${i}`; }
        /** Read from the sim itself: a dead box makes its switch look OFF to the units, not to the crew. */
        stepDone(x, i) { return !!this.ticks[this.stepKey(x, i)]; }
        /** Ticks what the aircraft has done of the open list. A lever that has to go there and back is ticked in that order. */
        watchSteps() {
            var _a;
            const x = TROUBLES.find((q) => q.id === this.em.id);
            if (!x || !this.set.autoTick || this.screen !== 'emerg')
                return;
            const s = (_a = this.sim.raw) !== null && _a !== void 0 ? _a : this.sim, side = this.em.side === 2 ? 2 : 1, last = {};
            x.steps.forEach((q, i) => {
                if (/^[#-]/.test(q))
                    return;
                const step = q.replace(/^!/, ''), item = step.split('|')[0], k = this.stepKey(x, i), f = MEASURES[step];
                if (f && last[item] !== false && !this.ticks[k] && f(s, side))
                    this.ticks[k] = true;
                if (f)
                    last[item] = !!this.ticks[k];
            });
        }
        clearSteps(x) { x.steps.forEach((_, i) => delete this.ticks[this.stepKey(x, i)]); }
        discharge(bottle) {
            if (!discharge(this.sim, bottle, this.em.side))
                this.tell(bottle !== 'BAG' && this.sim.get(`L:EMB120_FIRE_HANDLE_${this.em.side}`, 'bool') <= 0 ? this.t('Puxe antes o punho de fogo na cabine', 'Pull the fire handle in the cockpit first') : this.t('Garrafa j\u00e1 vazia', 'The bottle is empty'), true);
        }
        // ---- places ----
        locate() {
            void this.sv.nearest(this.live.lat, this.live.lon).then((id) => { this.nearest = id !== null && id !== void 0 ? id : ''; if (id && this.live.ground && !this.ofp && !this.orig)
                void this.airport(id, 'orig'); }, () => { });
        }
        async airport(id, as) {
            if (!id) {
                this[as] = null;
                return;
            }
            const a = await within(this.sv.airport(id)).catch(() => null);
            if (!a) {
                this.tell(this.t('{0} n\u00e3o est\u00e1 no banco do simulador', "{0} is not in the sim's database", id), true);
                return;
            }
            this[as] = a;
            void this.wx(id);
        }
        /** The latest report: the sim's, else the one in the SimBrief plan. */
        async wx(id) {
            var _a, _b;
            const m = await within(this.sv.metar(id)).catch(() => null), raw = (_a = this.ofp) === null || _a === void 0 ? void 0 : _a.metars[id], old = !m && raw ? parseMetar(raw) : null;
            return (this.metar[id] = m !== null && m !== void 0 ? m : (old ? Object.assign(Object.assign({}, old), { from: 'SimBrief' }) : (_b = this.metar[id]) !== null && _b !== void 0 ? _b : null));
        }
        /** "12:00Z", and a warning when that is more than two hours from the sim's clock. */
        wxTime(m) {
            const v = metarTime(m.raw);
            if (v === null)
                return { at: '', far: false };
            const d = Math.abs(v - this.live.utc / 60) % 1440;
            return { at: `${this.hm(v * 60)}Z`, far: Math.min(d, 1440 - d) > 120 };
        }
        /** Asks for an airport on the keyboard. */
        askAirport(as, then) {
            this.keys = { title: as === 'orig' ? this.t('Aeroporto de sa\u00edda (c\u00f3digo ICAO)', 'Departure airport (ICAO code)') : this.t('Aeroporto de chegada (c\u00f3digo ICAO)', 'Arrival airport (ICAO code)'), value: '', num: false, done: (v) => { const id = v.trim(); if (id)
                    void this.airport(id, as).then(() => { var _a; if (((_a = this[as]) === null || _a === void 0 ? void 0 : _a.id) !== id)
                        return; if (as === 'orig')
                        this.rwyDep = '';
                    else
                        this.rwyArr = ''; then === null || then === void 0 ? void 0 : then(); }); } };
        }
        /** The button: brings the report now and puts its temperature, QNH and wind in the runway figures of that end, over what was typed. */
        importMetar(ends) {
            const has = ends.filter((e) => (e === 'dep' ? this.orig : this.dest));
            if (!has.length) {
                const e = ends[0];
                this.askAirport(e === 'dep' ? 'orig' : 'dest', () => this.importMetar([e]));
                return;
            }
            if (this.wxBusy)
                return;
            this.wxBusy = true;
            Promise.all(has.map(async (e) => {
                const id = (e === 'dep' ? this.orig : this.dest).id, before = this.metar[id];
                this.metar[id] = null;
                const m = await this.wx(id);
                if (!m) {
                    this.metar[id] = before !== null && before !== void 0 ? before : null;
                    return { id, ok: false };
                }
                for (const [k, v] of [['T', m.temp], ['Q', m.qnh]]) {
                    if (v !== null)
                        this.over[e + k] = v;
                    else
                        delete this.over[e + k];
                }
                if (e === 'arr') {
                    delete this.over.wind;
                    delete this.over.gust;
                }
                return { id, ok: true };
            })).then((r) => {
                const good = r.filter((x) => x.ok).map((x) => x.id), none = r.filter((x) => !x.ok).map((x) => x.id), and = this.t(' e ', ' and ');
                this.tell([good.length ? this.t('METAR de {0} aplicado', '{0} METAR applied', good.join(and)) : '', none.length ? this.t('{0} n\u00e3o tem METAR agora', 'No METAR for {0} now', none.join(and)) : ''].filter(Boolean).join('. '), none.length > 0);
            }).then(() => { this.wxBusy = false; }, () => { this.wxBusy = false; });
        }
        /** Standing at the departure airport, or at one not chosen yet: the air around the aircraft is the air of the runway. */
        atOrigin() { return this.live.ground && (!this.orig || gc(this.live, this.orig).nm < JUMP_NM); }
        /** Weather around the aircraft, straight from the sim: only for the airport it stands on. */
        weatherHere() {
            const l = this.live;
            this.over.depT = Math.round(l.oat);
            this.over.depQ = Math.round(l.qnh);
            this.tell(this.t('Tempo do simulador: {0} \u00b0C, QNH {1}, vento {2}/{3} kt', 'Weather in the sim: {0} \u00b0C, QNH {1}, wind {2}/{3} kt', this.n(l.oat), this.n(l.qnh), String(Math.round(l.windDir) % 360).padStart(3, '0'), Math.round(l.windKt)));
        }
        weather() { for (const a of [this.orig, this.dest, this.altn])
            if (a)
                void this.wx(a.id); }
        /** The runway chosen, else the plan's, else the one most into the wind among the paved ones. */
        runway(which) {
            var _a, _b;
            const a = which === 'dep' ? this.orig : this.dest, want = which === 'dep' ? this.rwyDep : this.rwyArr;
            if (!a)
                return null;
            const m = this.metar[a.id], all = a.runways.filter((r) => r.paved).length ? a.runways.filter((r) => r.paved) : a.runways, same = (x) => x.replace(/^0/, '');
            const score = (r) => (m && m.dir !== null ? windOn(r.crs, m.dir, m.kt).head * 100 : 0) + r.m / 100;
            return (_b = (_a = a.runways.find((r) => want && same(r.id) === same(want))) !== null && _a !== void 0 ? _a : [...all].sort((x, y) => score(y) - score(x))[0]) !== null && _b !== void 0 ? _b : null;
        }
        /** Points of the route in order, from the FMC when it has one, else from the plan. Gaps are left out: the line runs on over them. */
        points() {
            var _a, _b, _c;
            if ((_a = this.fmc) === null || _a === void 0 ? void 0 : _a.legs.length) {
                const i = this.fmc.act;
                return this.fmc.legs.filter((p) => p.phase !== 'miss' && !p.disc && (p.lat !== 0 || p.lon !== 0)).map((p) => { var _a; return ({ ident: p.ident, lat: p.lat, lon: p.lon, act: ((_a = this.fmc) === null || _a === void 0 ? void 0 : _a.legs[i]) === p }); });
            }
            return ((_c = (_b = this.ofp) === null || _b === void 0 ? void 0 : _b.fixes) !== null && _c !== void 0 ? _c : []).map((f) => ({ ident: f.ident, lat: f.lat, lon: f.lon, act: false }));
        }
        /** Miles to go: along the FMC's route from its active point, else along the plan from the nearest leg, else straight; -1 = no destination. */
        toDest() {
            const l = this.live, end = this.dest;
            if (!end && !this.ofp)
                return -1;
            const p = this.points();
            if (p.length < 2)
                return end ? gc(l, end).nm : -1;
            let k = p.findIndex((x) => x.act);
            if (k < 0) {
                let best = Infinity;
                for (let i = 1; i < p.length; i++) {
                    const over = gc(p[i - 1], l).nm + gc(l, p[i]).nm - gc(p[i - 1], p[i]).nm;
                    if (over < best) {
                        best = over;
                        k = i;
                    }
                }
            }
            let d = gc(l, p[k]).nm;
            for (let i = k + 1; i < p.length; i++)
                d += gc(p[i - 1], p[i]).nm;
            return d + (end ? gc(p[p.length - 1], end).nm : 0);
        }
        cruise() { var _a, _b, _c; return (_a = this.over.crz) !== null && _a !== void 0 ? _a : (((_b = this.ofp) === null || _b === void 0 ? void 0 : _b.cruise) || ((_c = this.fmc) === null || _c === void 0 ? void 0 : _c.cruiseFt) || 0); }
        appAlt() { var _a, _b, _c; return (_a = this.over.app) !== null && _a !== void 0 ? _a : Math.ceil((((_c = (_b = this.dest) === null || _b === void 0 ? void 0 : _b.elev) !== null && _c !== void 0 ? _c : 0) + 2500) / 500) * 500; }
        tod() { const c = this.cruise(); return c ? descentNm(this.live.ground || this.phase === 'fly' ? c : this.live.alt, this.appAlt()) : 0; }
        // ---- the plan ----
        importOfp() {
            if (!this.set.user) {
                this.keys = { title: this.t('Usu\u00e1rio ou n\u00famero do SimBrief', 'SimBrief name or number'), value: '', num: false, done: (v) => { this.change('user', v.trim()); if (v.trim())
                        this.importOfp(); } };
                return;
            }
            this.fetchPlan((o) => { this.takePlan(o); this.report = this.takeLoad(o); });
        }
        /** Weights only, from the latest plan. When that plan is another flight, asks before it takes the whole of it. */
        importLoad() {
            if (!this.set.user) {
                this.keys = { title: this.t('Usu\u00e1rio ou n\u00famero do SimBrief', 'SimBrief name or number'), value: '', num: false, done: (v) => { this.change('user', v.trim()); if (v.trim())
                        this.importLoad(); } };
                return;
            }
            this.fetchPlan((o) => {
                const old = this.ofp, whole = () => { this.takePlan(o); this.report = this.takeLoad(o); };
                if (!old)
                    whole();
                else if (old.orig === o.orig && old.dest === o.dest) {
                    this.ofp = Object.assign(Object.assign({}, o), { fixes: old.fixes, route: old.route, sid: old.sid, sidTrans: old.sidTrans, star: old.star, starTrans: old.starTrans });
                    delete this.over.toKg;
                    delete this.over.ldKg;
                    this.report = this.takeLoad(o);
                }
                else
                    this.ask = { text: this.t('O plano mais novo do SimBrief \u00e9 {0} a {1}, e aqui est\u00e1 {2} a {3}. Trocar o voo todo?', 'The latest SimBrief plan is {0} to {1}, and this is {2} to {3}. Change the whole flight?', o.orig, o.dest, old.orig, old.dest), yes: this.t('Trocar o voo', 'Change it'), go: whole };
            });
        }
        fetchPlan(use) {
            if (this.ofpBusy)
                return;
            this.ofpBusy = true;
            within(this.sv.ofp(this.set.user), 30000).then(use).catch((e) => this.tell(e instanceof OfpError && e.message !== 'net' ? `SimBrief: ${e.message}` : this.t('Sem resposta do SimBrief', 'No answer from SimBrief'), true)).then(() => { this.ofpBusy = false; });
        }
        takePlan(o) {
            if (this.phase === 'in' && this.still && !this.live.run.some(Boolean)) {
                this.ticks = {};
                this.begin();
            } // the next flight of the day
            this.ofp = o;
            this.rwyDep = o.origRwy;
            this.rwyArr = o.destRwy;
            this.sent = 'no';
            this.over = {};
            void this.airport(o.orig, 'orig');
            void this.airport(o.dest, 'dest');
            void this.airport(o.altn, 'altn');
        }
        /** Passengers, baggage and fuel of the plan into the weights screen, as far as they fit. Nothing goes on board yet. */
        takeLoad(o) {
            var _a;
            const { t, w } = this, pax = this.pax, bag = this.bagRear + this.bagFwd, fuel = this.fuelWant, max = lbOf(LIMIT.bagRear), top = lbOf(LIMIT.fuel);
            this.seats = this.spread(Math.min(SEATS, o.pax));
            if (o.paxLb > 0)
                this.paxLb = o.paxLb;
            this.bagRear = Math.min(max, o.bagLb);
            this.bagFwd = Math.min(100, o.bagLb - this.bagRear);
            this.fuelWant = Math.min(top, o.block);
            const b = this.balance(), left = o.bagLb - this.bagRear - this.bagFwd, over = (v, kg) => (v > lbOf(kg) + 1 ? t('Passa {0} do limite de {1}', '{0} over the limit of {1}', w(v - lbOf(kg)), w(lbOf(kg))) : undefined);
            const off = o.zfw > 0 && Math.abs(o.zfw - b.zfw) > lbOf(100) && left < 1 && o.pax <= SEATS ? t('O SimBrief conta {0}: usa outro peso vazio', 'SimBrief has {0}: another empty weight', w(o.zfw)) : undefined;
            return {
                title: t('SimBrief: {0} a {1}', 'SimBrief: {0} to {1}', o.orig, o.dest),
                lines: [
                    { name: t('Passageiros', 'Passengers'), was: String(pax), now: String(this.pax), warn: o.pax > SEATS ? t('O plano tem {0}, cabem {1}', 'The plan has {0}, {1} fit', o.pax, SEATS) : undefined },
                    { name: t('Bagagem', 'Baggage'), was: w(bag), now: w(this.bagRear + this.bagFwd), warn: left > 1 ? t('{0} do plano n\u00e3o cabem', '{0} of the plan do not fit', w(left)) : undefined },
                    { name: t('Combust\u00edvel', 'Fuel'), was: w(fuel), now: w(this.fuelWant), warn: o.block > top + 1 ? t('O plano pede {0}, cabem {1}', 'The plan wants {0}, {1} fit', w(o.block), w(top)) : undefined },
                    { name: t('Zero combust\u00edvel', 'Zero fuel'), was: '', now: w(b.zfw), warn: (_a = over(b.zfw, LIMIT.mzfw)) !== null && _a !== void 0 ? _a : off }, { name: t('Decolagem', 'Takeoff'), was: '', now: w(b.tow), warn: over(b.tow, LIMIT.mtow) }, { name: t('Pouso', 'Landing'), was: '', now: w(b.ldw), warn: over(b.ldw, LIMIT.mlw) },
                ],
                foot: t('Nada subiu no avi\u00e3o ainda. Em Pesos, toque em Embarcar e em Abastecer.', 'Nothing is on board yet. In Weights, tap Board and Fuel.'),
            };
        }
        /** Reads the route of the sim's own planner (world map). */
        importSim() {
            within(this.sv.planned()).then((r) => {
                if (!r) {
                    this.tell(this.t('O simulador n\u00e3o tem rota planejada', 'The sim has no planned route'), true);
                    return;
                }
                const all = r.legs;
                let nm = 0;
                for (let i = 1; i < all.length; i++)
                    nm += gc(all[i - 1], all[i]).nm;
                this.ofp = { orig: r.orig, origName: '', origRwy: '', dest: r.dest, destName: '', destRwy: '', altn: '', route: all.map((x) => (x.via ? x.via + ' ' : '') + x.ident).join(' '), cruise: r.cruiseFt, nm, ete: 0, flight: '', made: 0,
                    block: 0, trip: 0, taxi: 0, reserve: 0, altnFuel: 0, zfw: 0, tow: 0, ldw: 0, pax: 0, paxLb: 0, bagLb: 0, metars: {}, sid: r.sid, sidTrans: '', star: r.star, starTrans: '',
                    fixes: all.map((x) => ({ ident: x.ident, type: 'wpt', via: x.via, lat: x.lat, lon: x.lon, sidStar: false, alt: r.cruiseFt, nm: 0, sec: 0, fuel: 0, windDir: 0, windKt: 0 })), pages: [] };
                this.sent = 'no';
                this.over = {};
                void this.airport(r.orig, 'orig');
                void this.airport(r.dest, 'dest');
                this.altn = null;
                this.tell(this.t('Rota do simulador lida', "The sim's route was read"));
            }, () => this.tell(this.t('O simulador n\u00e3o respondeu', 'The sim did not answer'), true));
        }
        /** Sends the route to the FMC, which drops the one it had: asked first when there is one. */
        sendRoute(sure = false) {
            const o = this.ofp;
            if (!o)
                return;
            if (this.fmc && (this.fmc.legs.length > 0 || this.fmc.orig || this.fmc.dest) && !sure) {
                const f = this.fmc;
                this.ask = { text: f.orig ? this.t('O FMC j\u00e1 tem uma rota, {0} a {1}. A nova apaga essa.', 'The FMC already holds a route, {0} to {1}. The new one replaces it.', f.orig, f.dest || '----') : this.t('O FMC j\u00e1 tem uma rota. A nova apaga essa.', 'The FMC already holds a route. The new one replaces it.'), yes: this.t('Trocar a rota', 'Replace it'), go: () => this.sendRoute(true) };
                return;
            }
            const id = (this.asked = Date.now());
            this.sent = 'wait';
            this.missing = [];
            this.sv.sendRoute({
                id, orig: o.orig, dest: o.dest, altn: o.altn, cruiseFt: o.cruise, flight: o.flight, depRwy: this.rwyDep, sid: o.sid, sidTrans: o.sidTrans, star: o.star, starTrans: o.starTrans, arrRwy: this.rwyArr, appr: '', apprTrans: '',
                legs: o.fixes.filter((f) => f.type !== 'apt' && f.ident && f.ident !== 'TOC' && f.ident !== 'TOD' && !(f.sidStar && (f.via === o.sid || f.via === o.star))).map((f) => ({ ident: f.ident, lat: f.lat, lon: f.lon, via: f.sidStar || f.via === 'DCT' ? '' : f.via })),
            });
            window.setTimeout(() => { if (this.sent === 'wait' && this.asked === id)
                this.sent = 'mute'; }, 20000);
        }
        // ---- speeds ----
        speedKey(kind, kg) { return kind + Math.round(kg / 250) * 250; }
        setSpeed(key, name, v) { this.speeds[key] = Object.assign(Object.assign({}, this.speeds[key]), { [name]: v }); if (!v)
            delete this.speeds[key][name]; this.write('SPD', this.speeds); }
        /** Speeds of a weight: the table's, and what the pilot typed over them. */
        speedsFor(kind, kg) {
            const f = this.field(kind === 'to' ? 'dep' : 'arr'), v = vTakeoff(kg, f.pa, f.oat), w = vByWeight(kg), out = { vfs: w.vfs };
            if (!('off' in v))
                Object.assign(out, kind === 'to' ? v : { v2: v.v2 });
            if (kind === 'ld')
                out.vref = w.vref;
            return Object.assign(Object.assign({}, out), this.speeds[this.speedKey(kind, kg)]);
        }
        clearSpeeds(key) { delete this.speeds[key]; this.write('SPD', this.speeds); }
        sendSpeeds(a, b) {
            var _a, _b, _c, _d, _e;
            this.sv.sendSpeeds({ v1: (_a = a.v1) !== null && _a !== void 0 ? _a : 0, vr: (_b = a.vr) !== null && _b !== void 0 ? _b : 0, v2: (_c = a.v2) !== null && _c !== void 0 ? _c : 0, vfs: (_d = a.vfs) !== null && _d !== void 0 ? _d : 0, vref: (_e = b.vref) !== null && _e !== void 0 ? _e : 0 });
            this.tell(this.t('Velocidades enviadas ao FMC', 'Speeds sent to the FMC'));
        }
        // ---- weights ----
        spread(n) {
            const s = Array(SEATS).fill(false);
            for (let k = 0; k < n; k++)
                s[Math.floor((k * SEATS) / n)] = true;
            return s;
        }
        get pax() { return this.seats.filter(Boolean).length; }
        get paxAboard() { return this.aboard.filter(Boolean).length; }
        /** Takes what is on board as the plan: at the start, or when asked. */
        syncLoad() {
            const st = this.live.st;
            this.aboard = Array(SEATS).fill(false);
            for (const k of [4, 5, 6]) {
                const seats = [...Array(SEATS).keys()].filter((i) => stationOf(i) === k), n = Math.min(seats.length, Math.round(st[k - 1] / this.paxLb));
                for (let i = 0; i < n; i++)
                    this.aboard[seats[Math.floor((i * seats.length) / n)]] = true;
            }
            this.seats = [...this.aboard];
            this.bagRear = st[6];
            this.bagFwd = st[7];
            this.fuelWant = this.live.fuel;
        }
        /** Weights and balance of the plan, or of what is on board now. */
        balance(now = false) {
            var _a;
            const z = [0, 0, 0];
            this.seats.forEach((on, i) => { if (on)
                z[stationOf(i) - 4] += this.paxLb; });
            return balance(now ? { st: this.live.st, fuel: this.live.fuel } : { st: [...BALANCE.crewLb, ...z, this.bagRear, this.bagFwd], fuel: this.fuelWant }, this.live.ground ? ((_a = this.ofp) === null || _a === void 0 ? void 0 : _a.taxi) || 100 : 0, this.tripLb());
        }
        tripLb() { var _a; return this.live.ground ? ((_a = this.ofp) === null || _a === void 0 ? void 0 : _a.trip) || 0 : this.toDest() > 0 && this.live.gs > 60 ? (this.toDest() / this.live.gs) * this.flow() : 0; }
        flow() { return this.sim.get('TURB ENG FUEL FLOW PPH:1', 'pounds per hour') + this.sim.get('TURB ENG FUEL FLOW PPH:2', 'pounds per hour'); }
        blocked() {
            if (this.still)
                return false;
            this.tell(this.t('S\u00f3 com o avi\u00e3o parado no solo', 'Only at rest on the ground'), true);
            return true;
        }
        board(real) {
            if (this.blocked())
                return;
            if (!real) {
                this.aboard = [...this.seats];
                this.loading.pax = false;
                this.writeLoad(this.bagRear, this.bagFwd);
                return;
            }
            if (this.live.run[0]) {
                this.tell(this.t('Corte o motor esquerdo antes de embarcar', 'Shut the left engine down before boarding'), true);
                return;
            }
            this.door(0, true);
            this.door(1, true);
            this.loading.pax = true;
            this.carry = 0;
        }
        refuel(real) { if (this.blocked())
            return; if (real)
            this.loading.fuel = true;
        else {
            this.loading.fuel = false;
            this.writeFuel(this.fuelWant);
        } }
        stopLoad() { this.loading = { pax: false, fuel: false }; }
        writeLoad(rear, fwd) {
            const z = [0, 0, 0];
            this.aboard.forEach((on, i) => { if (on)
                z[stationOf(i) - 4] += this.paxLb; });
            [...z, rear, fwd].forEach((lb, i) => { var _a, _b; return (_b = (_a = this.sim).setA) === null || _b === void 0 ? void 0 : _b.call(_a, `PAYLOAD STATION WEIGHT:${i + 4}`, 'pounds', Math.round(lb)); });
        }
        writeFuel(lb) { var _a, _b; const g = lb / this.perGal() / 2; for (const i of [1, 2])
            (_b = (_a = this.sim).setA) === null || _b === void 0 ? void 0 : _b.call(_a, `FUELSYSTEM TANK QUANTITY:${i}`, 'gallons', Math.min(441, g)); }
        /** A step of loading at real pace, on the sim's clock. */
        load(dt) {
            if (!this.loading.pax && !this.loading.fuel)
                return;
            if (!this.still) {
                this.stopLoad();
                this.tell(this.t('Carregamento parado: o avi\u00e3o se moveu', 'Loading stopped: the aircraft moved'), true);
                return;
            }
            if (dt <= 0)
                return;
            const toward = (v, to, step) => (v < to ? Math.min(to, v + step) : Math.max(to, v - step));
            if (this.loading.pax && this.sim.get('INTERACTIVE POINT OPEN:0', 'percent') > 90) {
                this.carry += (dt * (this.pax >= this.paxAboard ? RATE.pax : RATE.off)) / 60;
                while (this.carry >= 1) { // one passenger at a time: first off, then on, from the front
                    this.carry -= 1;
                    let i = this.aboard.findIndex((on, k) => on && !this.seats[k]);
                    if (i < 0)
                        i = this.seats.findIndex((on, k) => on && !this.aboard[k]);
                    if (i >= 0)
                        this.aboard[i] = !this.aboard[i];
                }
                const step = (dt * lbOf(RATE.bagKg)) / 60, rear = toward(this.live.st[6], this.bagRear, step), fwd = toward(this.live.st[7], this.bagFwd, step);
                this.writeLoad(rear, fwd);
                if (Math.abs(rear - this.bagRear) < 1 && Math.abs(fwd - this.bagFwd) < 1 && this.aboard.every((on, k) => on === this.seats[k])) {
                    this.loading.pax = false;
                    this.tell(this.pax ? this.t('Embarque completo', 'Boarding complete') : this.t('Desembarque completo', 'Everyone is off'));
                }
            }
            if (this.loading.fuel) {
                const f = toward(this.live.fuel, this.fuelWant, (dt * lbOf(RATE.fuelKg)) / 60);
                this.writeFuel(f);
                if (Math.abs(f - this.fuelWant) < 1) {
                    this.loading.fuel = false;
                    this.tell(this.t('Abastecimento completo', 'Fuelling complete'));
                }
            }
        }
        occupied(i) { return this.loading.pax ? this.aboard[i] : this.seats[i]; }
        // ---- on the stand ----
        doorOpen(i) { return this.sim.get(`INTERACTIVE POINT OPEN:${i}`, 'percent'); }
        /** The entry door shuts with its own motor, so it needs power. */
        door(i, open) {
            var _a, _b;
            if (this.blocked())
                return;
            if (i === 0 && !open && this.sim.get('L:EMB120_DOOR_PWR', 'bool') <= 0) {
                this.tell(this.t('Sem energia para fechar a porta', 'No power to shut the door'), true);
                return;
            }
            (_b = (_a = this.sim).setA) === null || _b === void 0 ? void 0 : _b.call(_a, `INTERACTIVE POINT GOAL:${i}`, 'percent', open ? 100 : 0);
        }
        gpu() { return { there: this.sim.get('EXTERNAL POWER AVAILABLE:1', 'bool') > 0, on: this.sim.get('L:EMB120_SW_EXT', 'number') > 0 && this.sim.get('EXTERNAL POWER ON:1', 'bool') > 0 }; }
        toggleGpu() {
            const g = this.gpu();
            if (this.blocked())
                return;
            if (!g.there) {
                this.sim.key('REQUEST_POWER_SUPPLY');
                this.tell(this.t('Fonte pedida', 'Power unit requested'));
                return;
            }
            this.sim.setL('EMB120_SW_EXT', g.on ? 0 : 1);
        }
        gsxOn() { return this.set.gsx && this.sim.get('L:FSDT_GSX_COUATL_STARTED', 'number') === 1; }
        pushing() { const s = this.sim.get('PUSHBACK STATE', 'enum'); return this.sim.get('PUSHBACK ATTACHED', 'bool') > 0 || (s >= 0 && s < 3 && this.push !== ''); }
        tug(way) {
            if (this.gsxOn()) {
                this.sim.setL('FSDT_GSX_MENU_OPEN', 1);
                return;
            }
            if (way === 'stop') {
                if (this.pushing())
                    this.sim.key('TOGGLE_PUSHBACK');
                this.push = '';
                return;
            }
            if (!this.live.ground)
                return;
            if (this.doorOpen(0) > 2 || this.doorOpen(1) > 2 || this.gpu().on) {
                this.tell(this.t('Feche as portas e tire a fonte antes', 'Shut the doors and take the power unit off first'), true);
                return;
            }
            if (this.live.brake) {
                this.tell(this.t('Solte o freio de estacionamento', 'Release the parking brake'), true);
                return;
            }
            if (!this.pushing())
                this.sim.key('TOGGLE_PUSHBACK');
            this.push = way;
            // the tug is told where the nose must point, as a fraction of a full circle in 32 bits; the tail goes the other way
            const mag = this.sim.get('PLANE HEADING DEGREES MAGNETIC', 'degrees'), to = (((mag + (way === 'left' ? 90 : way === 'right' ? -90 : 0)) % 360) + 360) % 360;
            this.sim.key('TUG_HEADING', Math.round((to / 360) * 4294967295));
        }
        // ---- charts ----
        async openAirport(id) {
            const c = this.ch, was = id;
            if (!id)
                return;
            Object.assign(c, { apt: id, list: [], open: null, pages: [], src: '', first: 0, state: 'busy' });
            const list = await within(this.sv.charts(id, c.from)).catch((e) => (e === 1 ? [] : null));
            if (c.apt !== was)
                return;
            c.list = list !== null && list !== void 0 ? list : [];
            c.state = !list ? 'fail' : list.length ? 'ok' : 'none';
            const f = c.list.find((x) => x.group === c.group);
            if (f)
                void this.openChart(f);
        }
        async openChart(x) {
            const c = this.ch;
            Object.assign(c, { open: x, group: x.group, pages: [], page: 0, src: '', zoom: 1, x: 0, y: 0, map: false });
            const p = await within(this.sv.pages(x.guid)).catch(() => null);
            if (c.open !== x)
                return;
            if (!(p === null || p === void 0 ? void 0 : p.length)) {
                this.tell(this.t('A carta n\u00e3o abriu', 'The chart did not open'), true);
                return;
            }
            c.pages = p;
            this.showPage(0);
        }
        showPage(i) {
            const c = this.ch, p = c.pages[i];
            if (!p)
                return;
            c.page = i;
            const night = c.night && this.set.theme === 'night' && p.night !== '';
            this.sv.picture(night ? p.night : p.day, (s) => { c.src = s; });
        }
        pinned() { var _a; const g = (_a = this.ch.open) === null || _a === void 0 ? void 0 : _a.guid; return !!g && this.pins.some((p) => p.c.guid === g); }
        pin() {
            const c = this.ch.open;
            if (!c)
                return;
            this.pins = this.pinned() ? this.pins.filter((p) => p.c.guid !== c.guid) : [...this.pins, { apt: this.ch.apt, c }].slice(-8);
            this.write('PINS', this.pins);
        }
        // ---- checklists ----
        lists() { return this.list.emerg ? EMERGENCY : NORMAL; }
        tickKey(i, l = this.list.i) { return `${this.list.emerg ? 'e' : 'n'}${l}:${i}`; }
        /** true = the aircraft itself shows this item done; null = it cannot tell. */
        seen(i, l = this.list.i) { var _a; if (this.list.emerg || !this.set.autoTick)
            return null; const c = NORMAL[l], q = c.lines[i]; return measured(this.sim, c.title, q[0], (_a = q[1]) !== null && _a !== void 0 ? _a : ''); }
        done(i, l = this.list.i) { return this.ticks[this.tickKey(i, l)] || this.seen(i, l) === true; }
        openList(title) { this.list = { emerg: false, i: Math.max(0, NORMAL.findIndex((c) => c.title === title)), page: 0 }; this.screen = 'lists'; }
        // ---- figures for the runway ----
        field(which) {
            var _a, _b, _c, _d, _e;
            const a = which === 'dep' ? this.orig : this.dest, m = a ? this.metar[a.id] : null, here = which === 'dep' && this.atOrigin(), k = which, elev = (_a = a === null || a === void 0 ? void 0 : a.elev) !== null && _a !== void 0 ? _a : 0;
            const oat = (_b = this.over[k + 'T']) !== null && _b !== void 0 ? _b : (here ? Math.round(this.live.oat) : (_c = m === null || m === void 0 ? void 0 : m.temp) !== null && _c !== void 0 ? _c : 15), qnh = (_e = (_d = this.over[k + 'Q']) !== null && _d !== void 0 ? _d : m === null || m === void 0 ? void 0 : m.qnh) !== null && _e !== void 0 ? _e : Math.round(this.live.qnh);
            return { oat, qnh, elev, pa: pressureAlt(elev, qnh) };
        }
        torque(i) { return readTorquePct(this.sim, i); }
    }

    const PLANE$1 = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -20 40 40"><path d="M0 -17 L2.6 -7 L15 1 L15 4.5 L2.6 1 L1.8 11 L6.5 14.5 L6.5 17 L0 15.2 L-6.5 17 L-6.5 14.5 L-1.8 11 L-2.6 1 L-15 4.5 L-15 1 L-2.6 -7 Z" fill="#f08bd0" stroke="#101418" stroke-width="1.6"/></svg>';
    /** The route: a line through its points with their names. */
    class RouteLayer extends msfsSdk.MapSyncedCanvasLayer {
        constructor() {
            super(...arguments);
            this.dirty = true;
            this.at = new Float64Array(2);
        }
        onAttached() { super.onAttached(); this.props.pts.sub(() => { this.dirty = true; }); }
        onMapProjectionChanged(p, f) { super.onMapProjectionChanged(p, f); this.dirty = true; }
        onUpdated(t, e) {
            super.onUpdated(t, e);
            if (!this.dirty)
                return;
            this.dirty = false;
            const d = this.display, c = d.context, pts = this.props.pts.get(), pr = this.props.mapProjection;
            d.clear();
            if (pts.length < 2)
                return;
            c.beginPath();
            for (const p of pts) {
                pr.project(p, this.at);
                c.lineTo(this.at[0], this.at[1]);
            }
            c.lineWidth = 4;
            c.strokeStyle = '#f08bd0';
            c.stroke();
            c.font = 'bold 16px Arial';
            c.lineWidth = 3;
            c.strokeStyle = '#0b1015';
            c.fillStyle = '#ffffff';
            for (const p of pts) {
                pr.project(p, this.at);
                c.strokeText(p.ident, this.at[0] + 8, this.at[1] - 8);
                c.fillText(p.ident, this.at[0] + 8, this.at[1] - 8);
            }
        }
    }
    function build(bus, pts, size) {
        const sys = msfsSdk.MapSystemBuilder.create(bus).withBing('emb120-efb-map')
            .withLayer('emb120route', (c) => msfsSdk.FSComponent.buildComponent(RouteLayer, { model: c.model, mapProjection: c.projection, pts }))
            .withOwnAirplaneIcon(44, `data:image/svg+xml;base64,${btoa(PLANE$1)}`, msfsSdk.Vec2Math.create(0.5, 0.5))
            .withOwnAirplanePropBindings(['position', { key: 'hdgTrue', topic: 'actual_hdg_deg_true' }], 10) // true heading, not the gyro's
            .withFollowAirplane().withProjectedSize(size).build('emb120-efb-map');
        const t = sys.context.model.getModule(msfsSdk.MapSystemKeys.TerrainColors);
        t.reference.set(EBingReference.SEA);
        t.colors.set(msfsSdk.BingComponent.createEarthColorsArray('#2f6f9a', [{ elev: 0, color: '#4f7f4b' }, { elev: 1500, color: '#7d9a55' }, { elev: 4000, color: '#a99a62' }, { elev: 8000, color: '#8a6a48' }, { elev: 14000, color: '#e8e8e8' }], 0, 14000, 60));
        t.colorsElevationRange.set(0, 14000);
        return sys;
    }
    /** The sim's terrain map around the aircraft, north up. Made when first shown, so if it cannot be, the rest of the tablet goes on. */
    function simMap(bus) {
        const size = msfsSdk.Subject.create(msfsSdk.Vec2Math.create(760, 600)), pts = msfsSdk.Subject.create([]);
        let nm = 20, made = null, awake = false;
        const zoom = () => { made === null || made === void 0 ? void 0 : made.sys.context.projection.set({ range: msfsSdk.UnitType.NMILE.convertTo(nm, msfsSdk.UnitType.GA_RADIAN) }); };
        return {
            attach: (el) => {
                try {
                    const sys = build(bus, pts, size);
                    msfsSdk.FSComponent.render(sys.map, el);
                    made = { sys, gnss: new msfsSdk.GNSSPublisher(bus), ahrs: new msfsSdk.AhrsPublisher(bus) };
                    made.gnss.startPublish();
                    made.ahrs.startPublish();
                    awake = true;
                    zoom();
                }
                catch (e) {
                    made = null;
                    el.textContent = String(e);
                }
            },
            size: (w, h) => { const s = size.get(); if (s[0] !== w || s[1] !== h)
                size.set(msfsSdk.Vec2Math.create(w, h)); },
            range: (v) => { if (v !== nm) {
                nm = v;
                zoom();
            } },
            route: (p) => pts.set(p),
            awake: (on) => { if (made && on !== awake) {
                awake = on;
                if (on)
                    made.sys.ref.instance.wake();
                else
                    made.sys.ref.instance.sleep();
            } },
            update: (now) => { if (made && awake) {
                made.gnss.onUpdate();
                made.ahrs.onUpdate();
                made.sys.ref.instance.update(now);
            } },
        };
    }

    const apt = (id) => msfsSdk.ICAO.value('A', '', '', id);
    // kinds of chart in each group; the rest goes with the airport's
    const GROUP = {
        LIDO: { SID: 'dep', SIDPT: 'dep', 'SID Initial Climb': 'dep', ObstDep: 'dep', STAR: 'arr', IAC: 'app', VAC: 'app' }, FAA: { DP: 'dep', ODP: 'dep', STAR: 'arr', IAP: 'app' },
    };
    const ORDER = { AGC: 0, APD: 0, APC: 1, HOT: 1, AFC: 2, AOI: 3, LVC: 4, MIN: 5, LAH: 6, DAU: 7, MRC: 8 };
    const NAMES = { AGC: 'Ground chart', APC: 'Parking chart', AFC: 'Facility chart', AOI: 'Operational info', LVC: 'Low visibility chart', MRC: 'Radar minimum chart' };
    const lcc = new msfsSdk.LambertConformalConicProjection(), p0 = new Float64Array(2), p1 = new Float64Array(2);
    const inside = (v, a, b) => v >= Math.min(a, b) && v <= Math.max(a, b);
    /** Where a position falls on a page with georeferenced areas. The world rectangle of an area only rules out what is far: when the area is turned, its corners do not bound it. */
    function place(areas, lat, lon, hdg) {
        for (const a of areas) {
            const w = a.worldRectangle, c = a.chartRectangle, mx = Math.abs(w.upperLeft[0] - w.lowerRight[0]) + 0.5, my = Math.abs(w.upperLeft[1] - w.lowerRight[1]) + 0.5;
            if (!inside(lon, Math.min(w.upperLeft[0], w.lowerRight[0]) - mx, Math.max(w.upperLeft[0], w.lowerRight[0]) + mx) || !inside(lat, Math.min(w.upperLeft[1], w.lowerRight[1]) - my, Math.max(w.upperLeft[1], w.lowerRight[1]) + my))
                continue;
            try {
                msfsSdk.ChartUtils.setGeoProjectionFromChartArea(lcc, a);
                lcc.project({ lat, lon }, p0);
            }
            catch (_a) {
                continue;
            }
            if (!inside(p0[0], c.upperLeft[0], c.lowerRight[0]) || !inside(p0[1], c.upperLeft[1], c.lowerRight[1]))
                continue;
            const r = (hdg * Math.PI) / 180, d = 0.01;
            lcc.project({ lat: lat + d * Math.cos(r), lon: lon + (d * Math.sin(r)) / Math.cos((lat * Math.PI) / 180) }, p1);
            return { x: p0[0], y: p0[1], deg: (Math.atan2(p1[0] - p0[0], -(p1[1] - p0[1])) * 180) / Math.PI };
        }
        return null;
    }
    /** The simulator's services. */
    function realServices() {
        const bus = new msfsSdk.EventBus(), sub = bus.getSubscriber(), pub = bus.getPublisher();
        const loader = new msfsSdk.FacilityLoader(msfsSdk.FacilityRepository.getRepository(bus));
        let session = null, view = null, put = () => { };
        const near = new Map();
        const facility = async (id, flags) => { await loader.awaitInitialization(); return loader.tryGetFacility(msfsSdk.FacilityType.Airport, apt(id), flags); };
        return {
            load: (k) => GetStoredData(k) || null, save: (k, v) => SetStoredData(k, v), ofp: fetchOfp,
            airport: async (id) => {
                const f = await facility(id, msfsSdk.AirportFacilityDataFlags.Runways);
                if (!f)
                    return null;
                const rw = msfsSdk.RunwayUtils.getOneWayRunwaysFromAirport(f), ft = 3.28084;
                return {
                    id, name: typeof Utils === 'undefined' ? f.name : Utils.Translate(f.name), lat: f.lat, lon: f.lon, elev: (rw.length ? Math.max(...rw.map((r) => r.elevation)) : f.altitude) * ft,
                    runways: rw.map((r) => ({ id: r.designation, m: r.length, thr: r.startThresholdLength, crs: r.course, elev: r.elevation * ft, paved: msfsSdk.RunwayUtils.getSurfaceCategory(r.surface) === msfsSdk.RunwaySurfaceCategory.Hard })),
                };
            },
            nearest: async (lat, lon) => {
                await loader.awaitInitialization();
                session !== null && session !== void 0 ? session : (session = loader.startNearestSearchSessionWithIcaoStructs(msfsSdk.FacilitySearchType.Airport));
                const r = await (await session).searchNearest(lat, lon, 37040, 20);
                r.removed.forEach((i) => near.delete(i.ident));
                r.added.forEach((i) => near.set(i.ident, i));
                let best = null, d = Infinity;
                for (const [id, icao] of near) {
                    const f = await loader.tryGetFacility(msfsSdk.FacilityType.Airport, icao, msfsSdk.AirportFacilityDataFlags.Minimal);
                    if (f) {
                        const n = gc({ lat, lon }, f).nm;
                        if (n < d) {
                            d = n;
                            best = id;
                        }
                    }
                }
                return best;
            },
            metar: async (id) => {
                var _a, _b, _c;
                await loader.awaitInitialization();
                const m = await loader.getMetar(id);
                if (!m)
                    return null;
                const k = m.windSpeedUnits === msfsSdk.MetarWindSpeedUnits.MeterPerSecond ? 1.94384 : m.windSpeedUnits === msfsSdk.MetarWindSpeedUnits.KilometerPerHour ? 0.539957 : 1, kt = Math.round(((_a = m.windSpeed) !== null && _a !== void 0 ? _a : 0) * k);
                return { raw: m.metarString, dir: m.vrb || m.windDir === undefined ? null : m.windDir, kt, gust: m.gust === undefined ? 0 : Math.max(0, Math.round(m.gust * k) - kt), temp: (_b = m.temp) !== null && _b !== void 0 ? _b : null, qnh: (_c = m.altimeterQ) !== null && _c !== void 0 ? _c : (m.altimeterA === undefined ? null : Math.round(m.altimeterA * 33.8639)) };
            },
            charts: async (id, from) => {
                var _a, _b;
                const out = [];
                for (const cat of (await msfsSdk.ChartsClient.getIndexForAirport(apt(id), from)).charts) {
                    const group = (_a = GROUP[from][cat.name]) !== null && _a !== void 0 ? _a : 'apt';
                    for (const c of cat.charts) {
                        const code = c.name.split(' ')[0];
                        out.push({ c: { guid: c.guid, group, name: from === 'LIDO' && NAMES[code] ? c.name.replace(code, NAMES[code]) : c.name }, o: group === 'apt' ? (_b = ORDER[cat.name]) !== null && _b !== void 0 ? _b : 9 : 0 });
                    }
                }
                return out.sort((a, b) => a.o - b.o || a.c.name.localeCompare(b.c.name)).map((x) => x.c);
            },
            pages: async (guid) => (await msfsSdk.ChartsClient.getChartPages(guid)).pages.map((p) => {
                var _a;
                const url = (n) => { var _a, _b; return (_b = (_a = p.urls.find((u) => u.name === n)) === null || _a === void 0 ? void 0 : _a.url) !== null && _b !== void 0 ? _b : ''; };
                const areas = ((_a = p.areas) !== null && _a !== void 0 ? _a : []).filter((a) => !!a.geoReferenced).sort((a, b) => Number(b.layer === 'Low') - Number(a.layer === 'Low')); // the main one before the insets
                return { day: url('light_png'), night: url('dark_png'), w: p.width, h: p.height, hasPlace: areas.length > 0, place: (lat, lon, hdg) => place(areas, lat, lon, hdg) };
            }),
            picture: (url, f) => {
                put = f;
                if (!view) {
                    view = new msfsSdk.ChartView();
                    msfsSdk.ChartsClient.initializeChartView(view).catch(() => { });
                    view.image.sub((i) => put(i.errorCode ? '' : i.imageUrl));
                }
                view.showChartImage(url);
            },
            planned: async () => {
                const r = await (await msfsSdk.FlightPlanRouteManager.getManager()).getEfbRoute(), id = (i) => i.ident.trim();
                if (!id(r.departureAirport) && !id(r.destinationAirport))
                    return null;
                const legs = [];
                for (const l of r.enroute) {
                    if (l.isPpos)
                        continue;
                    if (l.hasLatLon)
                        legs.push({ ident: (l.name || id(l.fixIcao)).trim().slice(0, 7) || 'LATLON', lat: l.lat, lon: l.lon, via: '' });
                    else if (msfsSdk.ICAO.isValueFacility(l.fixIcao)) {
                        const f = await loader.tryGetFacility(msfsSdk.ICAO.getFacilityTypeFromValue(l.fixIcao), l.fixIcao);
                        if (f)
                            legs.push({ ident: id(l.fixIcao), lat: f.lat, lon: f.lon, via: l.via });
                    }
                }
                const c = r.cruiseAltitude;
                return { orig: id(r.departureAirport), dest: id(r.destinationAirport), cruiseFt: c ? (c.isFlightLevel ? c.altitude * 100 : c.altitude) : 0, legs, sid: r.departure, star: r.arrival, appr: '' };
            },
            sendRoute: (r) => pub.pub('emb120_route_load', r, true, false), askRoute: () => pub.pub('emb120_route_get', true, true, false), sendSpeeds: (v) => pub.pub('emb120_vspeeds', v, true, false),
            onRoute: (f) => { sub.on('emb120_route').handle(f); }, onRouteResult: (f) => { sub.on('emb120_route_load_result').handle(f); },
            map: simMap(bus),
        };
    }

    const flat = (kids, out) => {
        for (const k of kids) {
            if (k === null || k === undefined || k === false)
                continue;
            if (Array.isArray(k))
                flat(k, out);
            else if (typeof k === 'object')
                out.push(k);
            else
                out.push({ tag: '#', attrs: {}, on: {}, kids: [], text: String(k) });
        }
        return out;
    };
    /** `h('div.card.wide', { style, tap }, ...)`: classes may follow the tag; attributes that are false or undefined are left out. */
    function h(sel, a, ...kids) {
        const [tag, ...cls] = sel.split('.'), attrs = {}, on = {};
        let host;
        if (a)
            for (const k of Object.keys(a)) {
                const v = a[k];
                if (v === undefined || v === null || v === false)
                    continue;
                if (k === 'tap' || k === 'drag' || k === 'wheel')
                    on[k] = v;
                else if (k === 'host')
                    host = v;
                else if (k === 'class')
                    cls.push(String(v));
                else
                    attrs[k] = v === true ? '' : String(v);
            }
        if (on.tap)
            cls.push('tap');
        if (cls.length)
            attrs.class = cls.join(' ');
        return { tag, attrs, on, kids: flat(kids, []), host };
    }
    const SVG = 'http://www.w3.org/2000/svg';
    function create(v, svg) {
        var _a;
        if (v.tag === '#') {
            const t = document.createTextNode((_a = v.text) !== null && _a !== void 0 ? _a : '');
            t.v = v;
            return t;
        }
        const s = svg || v.tag === 'svg', el = (s ? document.createElementNS(SVG, v.tag) : document.createElement(v.tag));
        for (const k of Object.keys(v.attrs))
            el.setAttribute(k, v.attrs[k]);
        for (const k of v.kids)
            el.appendChild(create(k, s));
        el.v = v;
        if (v.host)
            v.host(el);
        return el;
    }
    function patch(el, v, svg) {
        var _a, _b;
        const o = el.v;
        if (!o || o.tag !== v.tag || o.attrs.key !== v.attrs.key) {
            const n = create(v, svg);
            (_a = el.parentNode) === null || _a === void 0 ? void 0 : _a.replaceChild(n, el);
            return n;
        }
        el.v = v;
        if (v.tag === '#') {
            if (o.text !== v.text)
                el.data = (_b = v.text) !== null && _b !== void 0 ? _b : '';
            return el;
        }
        const e = el, s = svg || v.tag === 'svg';
        for (const k of Object.keys(v.attrs))
            if (o.attrs[k] !== v.attrs[k])
                e.setAttribute(k, v.attrs[k]);
        for (const k of Object.keys(o.attrs))
            if (!(k in v.attrs))
                e.removeAttribute(k);
        if (v.host)
            return el; // its inside is not ours
        while (e.childNodes.length > v.kids.length)
            e.removeChild(e.lastChild);
        v.kids.forEach((k, i) => { const c = e.childNodes[i]; if (c)
            patch(c, k, s);
        else
            e.appendChild(create(k, s)); });
        return el;
    }
    /** Shows trees in `box` and passes on what the mouse does there. `after` runs after every tap. */
    class View {
        constructor(box, after) {
            this.box = box;
            this.after = after;
            this.root = null;
            this.held = null;
            const find = (t, k) => {
                var _a;
                let e = t;
                while (e && e !== box) {
                    if ((_a = e.v) === null || _a === void 0 ? void 0 : _a.on[k])
                        return e;
                    e = e.parentNode;
                }
                return null;
            };
            const at = (el, e) => { const r = el.getBoundingClientRect(); return [(e.clientX - r.left) / (r.width || 1), (e.clientY - r.top) / (r.height || 1)]; };
            const drop = () => { if (this.held) {
                this.held.el.classList.remove('press');
                this.held = null;
            } };
            box.addEventListener('mousedown', (e) => {
                var _a, _b;
                drop();
                const t = find(e.target, 'tap'), d = t ? null : find(e.target, 'drag'), el = t !== null && t !== void 0 ? t : d;
                if (!(el === null || el === void 0 ? void 0 : el.v))
                    return;
                this.held = { el, v: el.v, tap: !!t, x: e.clientX, y: e.clientY };
                if (t)
                    el.classList.add('press');
                else {
                    const [x, y] = at(el, e);
                    (_b = (_a = el.v.on).drag) === null || _b === void 0 ? void 0 : _b.call(_a, x, y, 'down', 0, 0);
                    this.after();
                }
            });
            box.addEventListener('mousemove', (e) => {
                var _a, _b, _c;
                const p = this.held;
                if (!p || p.tap)
                    return;
                const [x, y] = at(p.el, e);
                (_c = (_a = p.el.v) === null || _a === void 0 ? void 0 : (_b = _a.on).drag) === null || _c === void 0 ? void 0 : _c.call(_b, x, y, 'move', e.clientX - p.x, e.clientY - p.y);
                p.x = e.clientX;
                p.y = e.clientY;
                this.after();
            });
            box.addEventListener('mouseup', (e) => {
                var _a, _b, _c, _d;
                const p = this.held;
                drop();
                if (!p)
                    return;
                const v = p.el.v;
                if (p.tap) {
                    if (find(e.target, 'tap') === p.el)
                        (_b = v === null || v === void 0 ? void 0 : (_a = v.on).tap) === null || _b === void 0 ? void 0 : _b.call(_a);
                }
                else {
                    const [x, y] = at(p.el, e);
                    (_d = v === null || v === void 0 ? void 0 : (_c = v.on).drag) === null || _d === void 0 ? void 0 : _d.call(_c, x, y, 'up', 0, 0);
                }
                this.after();
            });
            box.addEventListener('mouseleave', drop);
            box.addEventListener('wheel', (e) => { var _a, _b; const el = find(e.target, 'wheel'); if (el === null || el === void 0 ? void 0 : el.v) {
                const [x, y] = at(el, e);
                (_b = (_a = el.v.on).wheel) === null || _b === void 0 ? void 0 : _b.call(_a, e.deltaY < 0 ? 1 : -1, x, y);
                this.after();
            } });
        }
        show(v) {
            if (this.root)
                this.root = patch(this.root, v, false);
            else {
                this.root = create(v, false);
                this.box.appendChild(this.root);
            }
        }
    }

    /** Pieces shared by the screens. Colours and sizes are in html/efb/EMB120Efb.css. */
    const card = (title, side, ...kids) => h('section.card', null, title || side ? h('div.head', null, title ? h('h2', null, title) : h('span', null), side) : null, kids);
    const cardC = (cls, title, side, ...kids) => { const c = card(title, side, ...kids); c.attrs.class += ' ' + cls; return c; };
    const row = (a, b, cls = '') => h('div.row', { class: cls || undefined }, h('span.dim', null, a), h('span.mono', null, b));
    const btn = (text, tap, o = {}) => { var _a; return h('div.btn', { class: [o.main || o.on ? 'main' : '', o.off ? 'off' : '', (_a = o.cls) !== null && _a !== void 0 ? _a : ''].filter(Boolean).join(' ') || undefined, tap: o.off ? undefined : tap }, text); };
    const tag$1 = (text, k) => h('span.tag.' + k, null, text);
    const small = (text, cls = '') => h('p.small', { class: cls || undefined }, text);
    /** Minus, value, plus; a tap on the value types it. */
    const step = (label, value, by, type) => h('div.field', null, label ? h('span.dim', null, label) : null, h('div.step', null, h('div.pm', { tap: () => by(-1) }, '-'), h('div.val', { tap: type }, value), h('div.pm', { tap: () => by(1) }, '+')));
    /** A figure to type, dashed while empty. */
    const type = (a, label, v, title, put) => h('div.field', null, h('span', null, label), h('div.typed', { class: v ? undefined : 'empty', tap: () => { a.keys = { title, value: v ? String(v) : '', num: true, done: (s) => put(Number(s.replace(',', '.')) || 0) }; } }, v ? String(v) : '---'));
    const seg = (opts, cur, pick, cls = '') => h('div.seg', { class: cls || undefined }, opts.map(([k, n]) => btn(n, () => pick(k), { on: k === cur })));
    const title = (text, ...side) => h('div.title', null, h('h1', null, text), h('div.side', null, side));
    const svg = (box, a, ...kids) => h('svg', Object.assign({ viewBox: box, preserveAspectRatio: 'xMidYMid meet' }, a), kids);
    const p = (d, cls, a = {}) => h('path', Object.assign({ d, class: cls }, a));
    const tx = (x, y, s, cls = '', anchor = 'start', size = 16) => h('text', { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, 'text-anchor': anchor, 'font-size': size, class: 'tx ' + cls }, s);
    const box = (x, y, w, ht, cls, a = {}) => h('rect', Object.assign({ x, y, width: Math.max(0, w), height: Math.max(0, ht), class: cls }, a));
    const PLANE = 'M0 -13L4 -4L15 3V7L4 4L3 11L7 14V16L0 14L-7 16V14L-3 11L-4 4L-15 7V3L-4 -4Z';
    /** The report of an airport, where it came from and its time when that is far from the sim's clock. */
    function wxLine(a, id) {
        const m = a.metar[id];
        if (!m)
            return h('p.mono.wx', null, `${id}: ${a.t('sem METAR', 'no METAR')}`);
        const q = a.wxTime(m), more = [m.from ? a.t('do SimBrief', 'from SimBrief') : '', q.far ? a.t('das {0}, longe da hora do simulador', "of {0}, far from the sim's time", q.at) : ''].filter(Boolean).join(', ');
        return h('p.mono.wx', null, m.raw, more ? h('span.warnt', null, ` (${more})`) : null);
    }
    /** Runway seen from above with the part a takeoff or landing takes. */
    function runwayBar(a, need, there, name) {
        const x = need && there ? Math.min(760, (need / there) * 760) : 0;
        return svg('0 0 760 140', { class: 'rwy' }, box(0, 40, 760, 62, 'f-rwy'), p('M60 71H740', 's-white dash'), [46, 58, 78, 90].map((y) => box(10, y, 34, 6, 'f-white')), need ? [box(0, 40, x, 62, 'f-accent half'), p(`M${x.toFixed(0)} 28V108`, 's-mag'), tx(Math.max(40, Math.min(720, x)), 20, `${a.n(Math.round(need / 10) * 10)} m`, 'bold', 'middle', 20)] : null, tx(760, 130, there ? `${name}, ${a.n(there)} m` : name, '', 'end', 18));
    }
    /** Is there room? */
    const room = (a, need, there) => (need && there ? (need <= there ? tag$1(a.t('Sobram {0} m', '{0} m to spare', a.n(Math.floor((there - need) / 10) * 10)), 'ok') : tag$1(a.t('N\u00e3o cabe', 'Too short'), 'bad')) : null);
    const offText = (a, off) => (off === 'alt' ? a.t('Altitude acima da tabela', 'Altitude above the table') : off === 'temp' ? a.t('Temperatura acima da tabela', 'Temperature above the table') : a.t('Peso acima da tabela', 'Weight above the table'));

    const VIEW = { w: 815, h: 588 }, FULL = { w: 1135, h: 640 };
    /** The open chart: moved with a drag, enlarged with the wheel or the buttons, drawn on when asked, with the aircraft where the chart has a position. */
    function sheet(a) {
        var _a, _b;
        const { t } = a, c = a.ch, v = c.full ? FULL : VIEW, pg = c.pages[c.page], st = `width:${v.w}px;height:${v.h}px`;
        if (c.map) {
            a.sv.map.size(v.w, v.h);
            a.sv.map.range(c.nm);
            a.sv.map.route(a.points());
            return h('div.sheetbox', { style: st, key: 'map', wheel: (d) => zoom(a, d) }, h('div.mapbox', { style: st, host: (el) => a.sv.map.attach(el) }));
        }
        const say = c.state === 'busy' ? t('Buscando as cartas...', 'Fetching the charts...') : c.state === 'none' ? t('{0} n\u00e3o tem cartas de {1}. Tente a outra fonte.', '{0} has no charts for {1}. Try the other source.', c.from, c.apt) : c.state === 'fail' ? t('O simulador n\u00e3o respondeu.', 'The sim did not answer.') : !c.open ? t('Escolha uma carta na lista.', 'Choose a chart from the list.') : !c.src ? t('Abrindo a carta...', 'Opening the chart...') : '';
        if (!pg || !c.src)
            return h('div.sheetbox', { style: st, key: 'none' }, h('div.empty', null, h('p.dim', null, say)));
        const fit = Math.min(v.w / pg.w, v.h / pg.h), k = fit * c.zoom, w = pg.w * k, ht = pg.h * k, fix = pg.place(a.live.lat, a.live.lon, a.live.hdg);
        if (c.follow && fix) {
            c.x = w / 2 - fix.x * k;
            c.y = ht / 2 - fix.y * k;
        }
        const mx = Math.max(0, (w - v.w) / 2), my = Math.max(0, (ht - v.h) / 2);
        c.x = Math.max(-mx, Math.min(mx, c.x));
        c.y = Math.max(-my, Math.min(my, c.y));
        const left = (v.w - w) / 2 + c.x, top = (v.h - ht) / 2 + c.y, key = `${(_a = c.open) === null || _a === void 0 ? void 0 : _a.guid}/${c.page}`, ink = (_b = a.ink[key]) !== null && _b !== void 0 ? _b : [];
        const drag = (x, y, f, dx, dy) => {
            if (!c.draw) {
                if (f === 'move') {
                    c.x += dx;
                    c.y += dy;
                    c.follow = false;
                }
                return;
            }
            const at = [(x * v.w - left) / w, (y * v.h - top) / ht];
            if (f === 'down')
                a.ink[key] = [...ink, [at]];
            else if (f === 'move') {
                const l = a.ink[key];
                l === null || l === void 0 ? void 0 : l[l.length - 1].push(at);
            }
        };
        return h('div.sheetbox', { style: st, key: 'chart', drag, wheel: (d) => zoom(a, d) }, h('img', { src: c.src, style: `left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${w.toFixed(1)}px;height:${ht.toFixed(1)}px` }), svg(`0 0 ${v.w} ${v.h}`, { style: st }, ink.map((l) => p('M' + l.map(([x, y]) => `${(left + x * w).toFixed(1)} ${(top + y * ht).toFixed(1)}`).join('L'), 's-ink')), fix ? p(PLANE, 'own', { transform: `translate(${(left + fix.x * k).toFixed(1)} ${(top + fix.y * k).toFixed(1)}) rotate(${fix.deg.toFixed(0)}) scale(1.6)` }) : null), !pg.hasPlace ? h('div.hint', null, t('Esta carta n\u00e3o tem posi\u00e7\u00e3o', 'This chart carries no position')) : !fix ? h('div.hint', null, t('O avi\u00e3o est\u00e1 fora desta carta', 'The aircraft is off this chart')) : null);
    }
    function zoom(a, d) { const c = a.ch; if (c.map) {
        const R = [2, 5, 10, 20, 40, 80, 160], i = R.indexOf(c.nm) - d;
        c.nm = R[Math.max(0, Math.min(R.length - 1, i))];
        return;
    } const z = Math.max(1, Math.min(6, c.zoom * (d > 0 ? 1.3 : 1 / 1.3))); c.x *= z / c.zoom; c.y *= z / c.zoom; c.zoom = z; }
    function charts(a) {
        var _a, _b;
        const { t } = a, c = a.ch, G = [['apt', t('Aeroporto', 'Airport')], ['dep', t('Sa\u00edda', 'Departure')], ['arr', t('Chegada', 'Arrival')], ['app', t('Aproxim.', 'Approach')]];
        const all = c.list.filter((x) => x.group === c.group), N = 5, near = [a.orig, a.dest, a.altn].filter((x) => x).map((x) => x.id).filter((x, i, l) => l.indexOf(x) === i), key = `${(_a = c.open) === null || _a === void 0 ? void 0 : _a.guid}/${c.page}`;
        const bar = h('div.bar', null, btn(c.full ? t('Sair da tela cheia', 'Leave full screen') : t('Tela cheia', 'Full screen'), () => { c.full = !c.full; }, { on: c.full }), btn(t('Mapa', 'Map'), () => { c.map = !c.map; }, { on: c.map }), !c.map ? [btn(t('Seguir', 'Follow'), () => { c.follow = !c.follow; if (c.follow && c.zoom < 1.5)
                c.zoom = 2; }, { on: c.follow }), btn(t('Rabiscar', 'Draw'), () => { c.draw = !c.draw; }, { on: c.draw }), ((_b = a.ink[key]) === null || _b === void 0 ? void 0 : _b.length) ? btn(t('Apagar', 'Erase'), () => { delete a.ink[key]; }) : null] : null, btn('-', () => zoom(a, -1), { cls: 'sq' }), btn('+', () => zoom(a, 1), { cls: 'sq' }), c.map ? h('span.mono.dim', null, `${c.nm} NM`) : null, c.pages.length > 1 && !c.map ? btn(`${t('P\u00e1g.', 'Page')} ${c.page + 1}/${c.pages.length}`, () => a.showPage((c.page + 1) % c.pages.length)) : null, h('span.grow', null), c.open && !c.map ? btn(a.pinned() ? t('Soltar', 'Unpin') : t('Fixar', 'Pin'), () => a.pin(), { main: !a.pinned() }) : null);
        if (c.full)
            return h('div.page', null, sheet(a), bar);
        return h('div.page', null, h('div.cols.whole', null, h('div.stack.w300', null, h('div.seg.three', null, near.map((id) => btn(id, () => void a.openAirport(id), { on: id === c.apt })), !near.includes(c.apt) && c.apt ? btn(c.apt, undefined, { on: true }) : null, btn(t('Outro', 'Other'), () => { a.keys = { title: t('Aeroporto (ICAO)', 'Airport (ICAO)'), value: '', num: false, done: (v) => { if (/^[A-Za-z0-9]{3,4}$/.test(v.trim()))
                void a.openAirport(v.trim().toUpperCase()); } }; })), seg(G, c.group, (g) => { c.group = g; c.first = 0; }, 'two'), h('div.card.grow.list', null, all.slice(c.first, c.first + N).map((x) => { var _a; return btn(x.name, () => void a.openChart(x), { on: x.guid === ((_a = c.open) === null || _a === void 0 ? void 0 : _a.guid), cls: 'line' }); }), !all.length && c.state === 'ok' ? small(t('Nenhuma carta neste grupo.', 'No charts in this group.')) : null, all.length > N ? btn(`${Math.floor(c.first / N) + 1}/${Math.ceil(all.length / N)}  ${t('mais', 'more')}`, () => { c.first = c.first + N >= all.length ? 0 : c.first + N; }, { cls: 'line more' }) : null, h('div.pins', null, h('h2', null, t('Fixadas', 'Pinned')), a.pins.length ? a.pins.slice(-4).map((q) => { var _a; return btn(`${q.apt}  ${q.c.name}`, () => { if (c.apt !== q.apt)
            void a.openAirport(q.apt).then(() => a.openChart(q.c));
        else
            void a.openChart(q.c); }, { cls: 'line', on: q.c.guid === ((_a = c.open) === null || _a === void 0 ? void 0 : _a.guid) }); }) : small(t('Abra uma carta e toque em Fixar.', 'Open a chart and tap Pin.')))), seg([['LIDO', 'LIDO'], ['FAA', t('FAA (EUA)', 'FAA (US)')]], c.from, (f) => { c.from = f; void a.openAirport(c.apt); }, 'two')), h('div.grow.stack', null, sheet(a), bar)));
    }

    const PER$1 = 9;
    const KINDS = { real: ['Pane real', 'Real failure', 'ok'], show: ['S\u00f3 avisos e ponteiros', 'Warnings and gauges only', 'warn'], list: ['S\u00f3 a lista', 'List only', 'none'] };
    /** Lines to a page: a condition never stays alone at the foot, away from its first step. */
    function pagesOf(steps) {
        const out = [[]];
        steps.forEach((q, i) => { const p = out[out.length - 1]; if (p.length >= PER$1 || (p.length === PER$1 - 1 && q[0] === '#'))
            out.push([i]);
        else
            p.push(i); });
        return out;
    }
    function emerg(a) {
        const { t } = a, E = a.em, x = TROUBLES.find((q) => q.id === E.id), list = TROUBLES.filter((q) => q.ch === E.ch), n = a.failures().length, sides = x.sides ? SIDES[x.sides] : null, pages = pagesOf(x.steps), page = Math.min(E.page, pages.length - 1);
        const live = a.failed(x, E.side), due = a.due(x, E.side), pick = (q) => { E.id = q.id; E.page = 0; E.side = a.sideOf(q); };
        const line = (i) => {
            const q = x.steps[i];
            if (q[0] === '#')
                return h('div.item.slim.head', null, q.slice(1));
            if (q[0] === '-')
                return h('div.item.slim.dim', null, q.slice(1));
            const memory = q[0] === '!', s = memory ? q.slice(1) : q, [item, want] = s.split('|'), auto = !!MEASURES[s], bottle = BOTTLES[s], on = a.stepDone(x, i), k = a.stepKey(x, i);
            return h('div.item.slim', { class: [on ? 'on' : '', memory ? 'memory' : ''].filter(Boolean).join(' ') || undefined, tap: () => { if (bottle)
                    a.discharge(bottle);
                else
                    a.ticks[k] = !a.ticks[k]; } }, h('div.check', { class: on ? 'on' : undefined }, on ? h('i', null) : null), h('span.grow', null, item), bottle && !on ? h('span.auto', null, t('toque para disparar', 'tap to discharge')) : auto ? h('span.auto', null, t('mede', 'auto')) : null, h('span.mono', null, want));
        };
        const waits = [['0', t('Agora', 'Right now')], ['1', '1 min'], ['5', '5 min']];
        return h('div.page', null, h('div.cols.whole', null, h('div.stack.emch', null, CHAPTERS.map(([k, pt, en]) => btn([t(pt, en), a.failures().some((q) => q.ch === k) ? h('i.mark', null) : null], () => { E.ch = k; pick(TROUBLES.find((q) => q.ch === k)); }, { on: k === E.ch, cls: 'line fill' })), small(t('Ao fazer a lista', 'After the list')), seg([['0', t('Resolve', 'Mended')], ['1', t('Persiste', 'Stays')]], a.stay ? '1' : '0', (v) => a.setStay(v === '1'), 'two'), btn(n ? t('Encerrar todas ({0})', 'End them all ({0})', n) : t('Nenhuma pane', 'No failure'), () => a.endAll(), { off: !n && !a.armed.length, cls: 'full' })), h('div.stack.emls', { key: E.ch }, list.map((q) => btn([t(...q.name), a.failed(q, 7) ? h('i.mark', null) : null], () => pick(q), { on: q === x, cls: 'line' }))), h('div.card.grow.col.emc', null, title(t(...x.name), live ? tag$1(t('Ativa', 'Active'), 'bad') : due >= 0 ? tag$1(t('Em {0} s', 'In {0} s', due), 'warn') : null, tag$1(t(KINDS[x.kind][0], KINDS[x.kind][1]), KINDS[x.kind][2])), h('p.small.emnote', null, t(NOTES[x.note][0], NOTES[x.note][1]), a.tripped(x) ? h('b', null, ` ${a.tripped(x)}`) : null), x.fail ? h('div.bar.emgo', { class: sides && sides.length > 2 ? 'many' : undefined }, sides ? seg(sides.map(([bit, pt, en]) => [String(bit), t(pt, en)]), String(E.side), (v) => { E.side = Number(v); a.clearSteps(x); }) : null, live || due >= 0 ? null : seg(waits, String(E.wait), (v) => { E.wait = Number(v); }), h('span.grow', null), live || due >= 0 ? btn(t('Encerrar a pane', 'End the failure'), () => a.endFailure(x, E.side), { cls: 'stop' }) : btn(t('Simular', 'Simulate'), () => a.startFailure(x, E.side, E.wait * 60), { main: true })) : null, h('div.emsteps', { key: `${x.id}${page}` }, pages[page].map(line)), h('span.grow', null), h('div.bar', null, h('span.dim.grow', null, x.steps.some((q) => q[0] === '!') ? t('Faixa vermelha: de mem\u00f3ria, antes de ler a lista.', 'Red edge: from memory, before reading the list.') : ''), btn(t('Limpar', 'Clear'), () => a.clearSteps(x)), pages.length > 1 ? btn(t('P\u00e1gina {0} de {1}', 'Page {0} of {1}', page + 1, pages.length), () => { E.page = (page + 1) % pages.length; }, { main: page < pages.length - 1 }) : null))));
    }

    /** Altitudes of the plan against distance: from the navlog when it has them, else climb, cruise and the 3:1 descent. */
    function profile(a) {
        var _a, _b, _c, _d;
        const o = a.ofp, e0 = (_b = (_a = a.orig) === null || _a === void 0 ? void 0 : _a.elev) !== null && _b !== void 0 ? _b : 0, e1 = (_d = (_c = a.dest) === null || _c === void 0 ? void 0 : _c.elev) !== null && _d !== void 0 ? _d : 0;
        if (!o)
            return [];
        const f = o.fixes, out = [{ x: 0, y: e0, name: '' }];
        let d = 0;
        if (f.length > 2 && f.some((q) => q.nm > 0)) {
            f.forEach((q, i) => { d += q.nm; out.push({ x: d, y: i === f.length - 1 ? e1 : q.alt, name: q.ident }); });
            return out;
        }
        const n = Math.max(20, o.nm || 100), up = Math.min(n * 0.35, ((o.cruise - e0) / 1000) * 2.6), dn = Math.min(n * 0.4, ((o.cruise - e1) / 1000) * 3 + 5);
        return [...out, { x: up, y: o.cruise, name: 'TOC' }, { x: n - dn, y: o.cruise, name: 'TOD' }, { x: n, y: e1, name: '' }];
    }
    function chart(a) {
        var _a, _b;
        const pr = profile(a), len = pr.length ? pr[pr.length - 1].x : 1, top = Math.max(10000, ...pr.map((q) => q.y)), X = (d) => 40 + (d / len) * 1040, Y = (ft) => 180 - (Math.max(0, ft) / top) * 140;
        const tod = a.tod(), left = a.toDest(), l = a.live, crz = a.cruise(), flying = !l.ground, at = Math.max(0, Math.min(len, len - (left < 0 ? len : left)));
        const mark = pr.filter((q) => q.name === 'TOC'), marks = [];
        let lastX = -99;
        for (const q of pr)
            if (q.name && q.name !== 'TOC' && q.name !== 'TOD' && X(q.x) - lastX > 64 && X(q.x) < 1010 && X(q.x) > 110) {
                lastX = X(q.x);
                marks.push(p(`M${lastX.toFixed(0)} 180V186`, 's-muted'), tx(lastX, 204, q.name, 'dimt', 'middle', 15));
            }
        return svg('0 0 1120 216', { class: 'prof' }, p('M40 40H1080M40 110H1080M40 180H1080', 's-line'), p('M' + pr.map((q) => `${X(q.x).toFixed(1)} ${Y(q.y).toFixed(1)}`).join('L'), 's-accent'), tod && len > tod ? [p(`M${X(len - tod).toFixed(0)} 30V180`, 's-mag dash2'), tx(X(len - tod) - 8, 150, a.t('Descida, {0} NM antes', 'Descent, {0} NM before', a.n(tod)), '', 'end', 17)] : null, mark.length ? tx(X(mark[0].x) + 8, 66, a.t('Fim da subida', 'Top of climb'), '', 'start', 17) : null, marks, p(PLANE, 'f-ink', { transform: `translate(${X(flying ? at : 0).toFixed(1)} ${Y(flying ? l.alt : (_b = (_a = a.orig) === null || _a === void 0 ? void 0 : _a.elev) !== null && _b !== void 0 ? _b : 0).toFixed(1)}) rotate(90)` }), tx(40, 204, a.orig ? a.orig.id : '', 'bold', 'start', 17), tx(1080, 204, a.dest ? a.dest.id : '', 'bold', 'end', 17), tx(560, 30, crz ? `FL${a.n(crz / 100)}` : '', '', 'middle', 17));
    }
    /** The operational flight plan, page by page, dragged like paper. */
    function ofpView(a) {
        var _a, _b, _c, _d;
        const pg = (_b = (_a = a.ofp) === null || _a === void 0 ? void 0 : _a.pages) !== null && _b !== void 0 ? _b : [], i = a.ofpPage, q = pg[i];
        const turn = (k) => { if (pg[i + k]) {
            a.ofpPage = i + k;
            a.ofpScroll = 0;
        } }, max = q ? Math.max(0, q.text.split('\n').length * 19 - 520) + q.images.length * 640 : 0, roll = (d) => { a.ofpScroll = Math.max(0, Math.min(max, a.ofpScroll + d)); };
        return h('div.page', null, title('OFP', btn('<', () => turn(-1), { off: !pg[i - 1] }), h('span.mono', null, `${i + 1} / ${pg.length}`), btn('>', () => turn(1), { off: !pg[i + 1] }), btn(a.t('Fechar', 'Close'), () => { a.ofpPage = -1; }, { main: true })), h('div.paper', { key: 'p' + i, drag: (_x, _y, _f, _dx, dy) => roll(-dy), wheel: (d) => roll(-d * 90) }, h('div.sheet', { style: `transform:translateY(${-Math.round(a.ofpScroll)}px)` }, h('pre', null, (_c = q === null || q === void 0 ? void 0 : q.text) !== null && _c !== void 0 ? _c : ''), ((_d = q === null || q === void 0 ? void 0 : q.images) !== null && _d !== void 0 ? _d : []).map((s) => h('img', { src: s })))));
    }
    function flight(a) {
        var _a, _b;
        if (a.ofpPage >= 0)
            return ofpView(a);
        const { t, n, w } = a, o = a.ofp, l = a.live;
        if (!o)
            return h('div.page', null, title(t('Voo', 'Flight')), h('div.empty', null, h('h2', null, t('Nenhum plano carregado', 'No plan loaded')), h('p.dim', null, t('Traga o voo do SimBrief ou leia a rota planejada no mapa do simulador.', 'Bring the flight from SimBrief, or read the route planned on the sim map.')), h('div.seg.mid', null, btn(a.ofpBusy ? t('Buscando...', 'Fetching...') : t('Importar do SimBrief', 'Import from SimBrief'), () => a.importOfp(), { main: true }), btn(t('Ler rota do simulador', "Read the sim's route"), () => a.importSim()))));
        const left = a.toDest(), flow = a.flow(), hrs = l.gs > 60 && left > 0 ? left / l.gs : NaN, est = l.fuel - hrs * flow, f = o.fixes, mid = f.filter((q) => q.windKt > 0 && q.alt > o.cruise * 0.8);
        const wind = mid.length ? mid[Math.floor(mid.length / 2)] : null, name = (id, s) => s || id;
        // on the way: the time and fuel the plan had at the last point passed
        let ahead = '';
        if (!l.ground && f.length > 2 && f.some((q) => q.sec > 0)) {
            const tot = f.reduce((s, q) => s + q.nm, 0), gone = tot - left;
            let d = 0, k = 0;
            while (k < f.length - 1 && d + f[k].nm < gone)
                d += f[k++].nm;
            const q = f[Math.max(0, k - 1)], df = l.fuel - q.fuel;
            ahead = `${df >= 0 ? '+' : ''}${w(df)} (${q.ident})`;
        }
        const st = { no: t('O tablet preenche o FMC da cabine. Confira a rota nele antes de voar.', "The tablet fills in the cockpit's FMC. Check the route there before you fly it."), wait: t('Esperando o FMC...', 'Waiting for the FMC...'),
            ok: t('O FMC recebeu a rota inteira.', 'The FMC has the whole route.'), part: t('N\u00e3o existe no banco do simulador: {0}. O resto foi carregado.', "Not in the sim's database: {0}. The rest was loaded.", a.missing.join(', ')), mute: t('O FMC n\u00e3o respondeu. Ele precisa de energia.', 'The FMC did not answer. It needs power.') }[a.sent];
        const rw = (which) => { var _a, _b; return (_b = (_a = a.runway(which)) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : '--'; }, turnRw = (which) => () => { var _a; const ap = which === 'dep' ? a.orig : a.dest, all = (_a = ap === null || ap === void 0 ? void 0 : ap.runways) !== null && _a !== void 0 ? _a : []; if (!all.length)
            return; const nx = all[(all.findIndex((r) => r.id === rw(which)) + 1) % all.length].id; if (which === 'dep')
            a.rwyDep = nx;
        else
            a.rwyArr = nx; };
        return h('div.page', null, title(`${name(o.orig, ((_a = a.orig) === null || _a === void 0 ? void 0 : _a.name) || o.origName)} ${t('a', 'to')} ${name(o.dest, ((_b = a.dest) === null || _b === void 0 ? void 0 : _b.name) || o.destName)}`, btn(t('Ler do simulador', 'Read from sim'), () => a.importSim()), btn(a.ofpBusy ? t('Buscando...', 'Fetching...') : t('Atualizar SimBrief', 'Update SimBrief'), () => a.importOfp())), card(t('Perfil do voo', 'Flight profile'), h('span.dim', null, l.ground ? `${n(o.nm)} NM, ${a.hm(o.ete)}` : left > 0 ? t('Faltam {0} NM, {1}', '{0} NM, {1} to go', n(left), isFinite(hrs) ? a.hm(hrs * 3600) : '--:--') : ''), chart(a)), h('div.cols.top16', null, cardC('grow', t('Plano', 'Plan'), o.pages.length ? btn(t('Abrir o OFP completo', 'Open the whole OFP'), () => { a.ofpPage = 0; a.ofpScroll = 0; }) : null, h('div.cols', null, h('div.half', null, row(t('Voo', 'Flight'), o.flight || '---'), row(t('Alternativa', 'Alternate'), o.altn || '---'), row('SID', o.sid || '---'), row('STAR', o.star || '---'), row(t('Vento em rota', 'Wind on the way'), wind ? `${String(wind.windDir).padStart(3, '0')}/${wind.windKt}` : '---')), h('div.half.l', null, row(t('Bloco', 'Block fuel'), o.block ? w(o.block) : '---'), row(t('Viagem', 'Trip fuel'), o.trip ? w(o.trip) : '---'), row(t('Reserva', 'Reserve'), o.reserve ? w(o.reserve) : '---'), row(t('Decolagem', 'Takeoff weight'), o.tow ? w(o.tow) : '---'), l.ground ? row(t('Passageiros', 'Passengers'), o.pax || '---') : row(ahead ? t('Contra o plano', 'Against the plan') : t('No destino', 'At destination'), ahead || (isFinite(est) ? w(est) : '---'))))), cardC('w400', t('Mandar para o avi\u00e3o', 'Send to the aircraft'), null, h('div.seg.wide', null, btn(`${o.orig} ${rw('dep')}`, turnRw('dep')), btn(`${o.dest} ${rw('arr')}`, turnRw('arr'))), btn(a.sent === 'ok' || a.sent === 'part' ? t('Mandar de novo ao FMC', 'Send to the FMC again') : t('Mandar a rota ao FMC', 'Send the route to the FMC'), () => a.sendRoute(), { main: true, cls: 'full' }), small(st, a.sent === 'part' || a.sent === 'mute' ? 'warnt' : ''))));
    }

    /** Doors, power, tug and fuel. Only what the aircraft really has. */
    function ground(a) {
        var _a;
        const { t, w } = a, l = a.live, d0 = a.doorOpen(0), d1 = a.doorOpen(1), g = a.gpu(), gsx = a.gsxOn(), moving = (v) => v > 2 && v < 98, push = a.pushing();
        const say = (v) => (moving(v) ? t('Em movimento', 'Moving') : v >= 98 ? t('Aberta', 'Open') : t('Fechada', 'Shut'));
        const item = (name, state, warn, tap) => h('div.serv-row', { tap, class: a.still ? undefined : 'off' }, h('span', null, name), h('span', { class: warn ? 'warnt' : 'okt' }, state));
        const gs = a.sim.get('L:FSDT_GSX_DEPARTURE_STATE', 'number'), GSX = { 1: t('Pronto para chamar', 'Ready to call'), 2: t('N\u00e3o dispon\u00edvel aqui', 'Not available here'), 3: t('Dispensado', 'Skipped'), 4: t('A caminho', 'On its way'), 5: t('Empurrando', 'Pushing'), 6: t('Terminado', 'Finished') };
        const held = d0 > 2 || d1 > 2 || g.on, tug = gsx ? (_a = GSX[Math.round(gs)]) !== null && _a !== void 0 ? _a : 'GSX' : push ? (a.push === 'left' ? t('Cauda para a esquerda', 'Tail to the left') : a.push === 'right' ? t('Cauda para a direita', 'Tail to the right') : t('Empurrando para tr\u00e1s', 'Pushing back')) : !l.ground ? t('Em voo', 'In flight') : held ? t('Feche tudo e tire a fonte.', 'Shut doors, power unit off.') : l.brake && !gsx ? t('Solte o freio de estacionamento.', 'Release the parking brake.') : t('Pronto.', 'Ready.');
        const no = held || l.brake || !l.ground, run = l.run.some(Boolean), left = [d0 > 2 ? t('porta aberta', 'door open') : '', d1 > 2 ? t('bagageiro aberto', 'hold open') : '', g.on ? t('fonte ligada', 'power unit on') : '', a.sim.get('L:EMB120_FUEL_HATCH', 'bool') > 0 ? t('tampa de combust\u00edvel aberta', 'fuel hatch open') : ''].filter(Boolean);
        return h('div.page', null, title(t('Solo', 'Ground'), h('span.dim', null, a.still ? '' : l.ground ? t('Avi\u00e3o em movimento: portas e fonte travadas', 'Aircraft moving: doors and power locked') : t('S\u00f3 no solo', 'Only on the ground'))), h('div.cols.whole', null, h('div.stack.w330', null, item(t('Porta e escada', 'Door and stairs'), say(d0), d0 > 2, () => a.door(0, d0 < 50)), item(t('Bagageiro', 'Baggage hold'), say(d1), d1 > 2, () => a.door(1, d1 < 50)), item(t('Fonte externa', 'Power unit'), g.on ? t('Ligada', 'On') : g.there ? t('No lugar', 'Standing by') : t('Fora', 'Away'), g.on, () => a.toggleGpu()), h('div.serv-row.flat', null, h('span', null, t('Freio de estacionamento', 'Parking brake')), h('span', { class: l.brake ? 'okt' : 'warnt' }, l.brake ? t('Puxado', 'Set') : t('Solto', 'Off'))), cardC('grow', t('Antes de sair', 'Before leaving'), null, left.length ? h('p', { class: run ? 'warnt' : undefined }, t('Falta: ', 'Left: ') + left.join(', ') + '.') : h('p.okt', null, t('Nada ligado ao avi\u00e3o.', 'Nothing is connected.')), small(t('Cal\u00e7os, capas e pinos ainda n\u00e3o existem neste avi\u00e3o.', 'Chocks, covers and pins do not exist on this aircraft yet.')))), h('div.card.grow.plan', null, svg('-12 60 484 530', { class: 'plan' }, h('path', { class: 'plane', d: 'M208 282L22 312V336L208 350ZM252 282L438 312V336L252 350ZM118 236q14 -26 28 0V372q-14 26 -28 0ZM314 236q14 -26 28 0V372q-14 26 -28 0ZM230 522L302 540V562L230 556L158 562V540Z' }), h('path', { class: 'plane', d: 'M230 90C246 90 254 128 254 160V430C254 480 240 530 234 556H226C220 530 206 480 206 430V160C206 128 214 90 230 90Z' }), p('M88 232H176M284 232H372', 's-ink'), p('M215 140Q230 122 245 140L242 152H218Z', 'f-rwy'), p(d0 > 2 ? `M206 170H${(206 - 0.82 * d0).toFixed(0)}` : 'M206 156V184', 's-accent wide'), p(d1 > 2 ? 'M206 440H150' : 'M207 426V454', 's-accent wide'), g.on || g.there ? p('M216 120C160 120 170 96 128 96', g.on ? 's-warn' : 's-muted dash2') : null, a.loading.fuel ? p('M340 330C340 370 336 380 350 392', 's-mag') : null, push ? p('M230 574V640', 's-mag') : null, tx(112, 176, t('Porta', 'Door'), '', 'end', 17), tx(140, 446, t('Bagageiro', 'Hold'), '', 'end', 17), tx(118, 102, t('Fonte', 'Power'), '', 'end', 17), tx(350, 410, t('Combust\u00edvel', 'Fuel'), '', 'start', 17))), h('div.stack.w330', null, card(t('Rebocador', 'Tug') + (gsx ? ', GSX' : ''), null, h('p.tug', { class: push || !no ? 'okt' : l.ground ? 'warnt' : 'dim' }, tug), gsx ? btn(t('Abrir o menu do GSX', 'Open the GSX menu'), () => a.tug('back'), { main: true, cls: 'full' }) :
            [h('div.seg.two', null, btn(t('Empurrar', 'Push back'), () => a.tug('back'), { on: push && a.push === 'back', cls: 'w100', off: no && !push }), btn(t('Cauda \u00e0 esq.', 'Tail left'), () => a.tug('left'), { on: push && a.push === 'left', off: no && !push }), btn(t('Cauda \u00e0 dir.', 'Tail right'), () => a.tug('right'), { on: push && a.push === 'right', off: no && !push }), btn(t('Parar', 'Stop'), () => a.tug('stop'), { off: !push, cls: 'w100' }))]), card(t('Abastecer', 'Fuel'), null, row(t('Pedido', 'Wanted'), w(a.fuelWant)), row(t('A bordo', 'On board'), w(l.fuel)), btn(a.loading.fuel ? t('Parar', 'Stop') : Math.abs(l.fuel - a.fuelWant) < 25 ? t('Tanques no pedido', 'Tanks as wanted') : t('Abastecer agora', 'Fuel now'), () => { if (a.loading.fuel)
            a.stopLoad();
        else
            a.refuel(a.set.realTime); }, { main: true, cls: 'full', off: !a.loading.fuel && (!a.still || Math.abs(l.fuel - a.fuelWant) < 25) })), cardC('grow', t('Embarque', 'Boarding'), null, small(a.loading.pax ? t('A bordo: {0} de {1}', 'On board: {0} of {1}', a.paxAboard, a.pax) : t('{0} passageiros previstos', '{0} passengers planned', a.pax)), btn(t('Abrir Pesos', 'Open Weights'), () => a.go('load'), { cls: 'full' })))));
    }

    const PER = 16;
    function lists(a) {
        const { t } = a, all = a.lists(), L = a.list, c = all[L.i], pages = Math.ceil(c.lines.length / PER), from = L.page * PER, items = c.lines.map((q, i) => ({ q, i })), real = items.filter((x) => x.q[1] || L.emerg), n = real.filter((x) => a.done(x.i)).length;
        const next = () => { if (L.page < pages - 1)
            L.page++;
        else {
            L.page = 0;
            L.i = (L.i + 1) % all.length;
        } };
        const cell = ({ q, i }) => {
            var _a;
            if (!q[1] && !L.emerg)
                return h('div.item.head', null, q[0]);
            const auto = a.seen(i), on = a.done(i), k = a.tickKey(i);
            return h('div.item', { class: on ? 'on' : undefined, tap: () => { a.ticks[k] = !a.ticks[k]; } }, h('div.check', { class: on ? 'on' : undefined }, on ? h('i', null) : null), h('span.grow', null, q[0]), auto !== null ? h('span.auto', null, t('mede', 'auto')) : null, h('span.mono', null, (_a = q[1]) !== null && _a !== void 0 ? _a : ''));
        };
        const show = items.slice(from, from + PER);
        return h('div.page', null, h('div.cols.whole', null, h('div.stack', { class: all.length > 16 ? 'w330' : 'w250' }, seg([['n', t('Normais', 'Normal')], ['e', t('Pane', 'Trouble')]], L.emerg ? 'e' : 'n', (v) => { a.list = { emerg: v === 'e', i: 0, page: 0 }; }, 'two'), all.length > 16 ? h('div.chapters', null, all.map((x, i) => btn(x.title, () => { L.i = i; L.page = 0; }, { on: i === L.i, cls: 'line' })))
            : all.map((x, i) => btn(x.title, () => { L.i = i; L.page = 0; }, { on: i === L.i, cls: 'line fill' }))), h('div.card.grow.col', null, title(c.title, h('span.dim', null, t('{0} de {1}', '{0} of {1}', n, real.length))), h('div.cols.items', { key: `${L.emerg}${L.i}${L.page}` }, h('div.half', null, show.slice(0, PER / 2).map(cell)), h('div.half.l', null, show.slice(PER / 2).map(cell))), h('span.grow', null), h('div.bar', null, h('span.dim.grow', null, L.emerg ? t('S\u00f3 os casos que t\u00eam procedimento conhecido.', 'Only the cases with a known procedure.') : t('Os itens com "mede" o avi\u00e3o marca sozinho. Tocar marca os outros.', 'Items with "auto" are ticked by the aircraft. Tap the others.')), btn(t('Limpar', 'Clear'), () => c.lines.forEach((_, i) => delete a.ticks[a.tickKey(i)])), pages > 1 ? btn(t('P\u00e1gina {0} de {1}', 'Page {0} of {1}', L.page + 1, pages), () => { L.page = (L.page + 1) % pages; }) : null, btn(L.page < pages - 1 ? t('Continuar', 'Go on') : t('Pr\u00f3xima lista', 'Next list'), next, { main: true })))));
    }

    const X = (c) => 50 + c * 6.6, Y$1 = (lb) => 262 - ((lb - 14000) / 14000) * 234, at = (q) => `${X(q[0]).toFixed(1)} ${Y$1(q[1]).toFixed(1)}`;
    function load(a) {
        const { t, n, w } = a, b = a.balance(), seat = (i) => () => { if (!a.loading.pax)
            a.seats[i] = !a.seats[i]; }, u = a.set.unit === 'kg' ? 2.204623 : 1;
        const lim = { z: lbOf(LIMIT.mzfw), t: lbOf(LIMIT.mtow), l: lbOf(LIMIT.mlw) }, heavy = b.zfw > lim.z + 1 || b.tow > lim.t + 1 || b.ldw > lim.l + 1, ok = cgOk(b.tow, b.cgTow) && cgOk(b.zfw, b.cgZfw);
        const by = (v, d, max) => Math.max(0, Math.min(max, Math.round((v + d) / u / 10) * 10 * u)), put = (text, max, f) => () => { a.keys = { title: `${text} (${a.set.unit})`, value: '', num: true, done: (s) => { const v = Number(s) * u; if (s !== '' && v >= 0 && v <= max + 1)
                f(v);
            else
                a.tell(t('M\u00e1ximo de {0}', '{0} at most', w(max)), true); } }; };
        const line = (name, v, max) => h('div.row', null, h('span.dim', null, name), h('span.mono', { class: v > max + 1 ? 'warnt' : undefined }, `${w(v, false)} / ${w(max)}`));
        const cell = (r, c) => h('div.seat', { class: a.occupied(r * 3 + c) ? 'on' : undefined, tap: seat(r * 3 + c) }, String(r + 1)), rows = (c) => h('div.seats', null, [...Array(10).keys()].map((r) => cell(r, c)));
        const busy = a.loading.pax, max = lbOf(LIMIT.fuel);
        return h('div.page', null, title(t('Pesos e balanceamento', 'Weight and balance'), btn(a.ofpBusy ? t('Buscando...', 'Fetching...') : t('Trazer do SimBrief', 'Get from SimBrief'), () => a.importLoad(), { main: true }), btn(t('Ler do avi\u00e3o', 'Read the aircraft'), () => a.syncLoad()), btn(t('Esvaziar', 'Empty'), () => { a.seats.fill(false); a.bagRear = 0; a.bagFwd = 0; }), btn(t('Lotar', 'Fill'), () => { a.seats.fill(true); })), h('div.cols.whole', null, h('div.grow.stack', null, card(t('Cabine, {0} de 30', 'Cabin, {0} of 30', busy ? a.paxAboard : a.pax), h('span.dim', null, t('Toque num assento', 'Tap a seat')), h('div.cabin', null, rows(2), rows(1), h('div.aisle', null), rows(0))), card(null, null, h('div.fields', null, step(t('Bagagem atr\u00e1s', 'Rear baggage'), w(a.bagRear), (d) => { a.bagRear = by(a.bagRear, d * 50 * u, lbOf(LIMIT.bagRear)); }, put(t('Bagagem atr\u00e1s', 'Rear baggage'), lbOf(LIMIT.bagRear), (v) => { a.bagRear = v; })), step(t('Bagagem na frente', 'Front baggage'), w(a.bagFwd), (d) => { a.bagFwd = by(a.bagFwd, d * 10 * u, 100); }, put(t('Bagagem na frente', 'Front baggage'), 100, (v) => { a.bagFwd = v; })), step(t('Combust\u00edvel', 'Fuel'), w(a.fuelWant), (d) => { a.fuelWant = by(a.fuelWant, d * 50 * u, max); }, put(t('Combust\u00edvel', 'Fuel'), max, (v) => { a.fuelWant = v; })))), cardC('grow', a.pax >= a.paxAboard ? t('Embarque', 'Boarding') : t('Desembarque', 'Leaving'), seg([['1', t('Aos poucos', 'Real pace')], ['0', t('De uma vez', 'At once')]], a.set.realTime ? '1' : '0', (v) => a.change('realTime', v === '1')), small(busy ? t('A bordo: {0} de {1}. Bagagem atr\u00e1s: {2}.', 'On board: {0} of {1}. Rear baggage: {2}.', a.paxAboard, a.pax, w(a.live.st[6])) : a.set.realTime ? t('Abre a porta e o bagageiro, e as fileiras enchem uma pessoa por vez.', 'Opens the door and the hold; people come in one at a time.') : t('P\u00f5e tudo no avi\u00e3o na hora.', 'Puts everything on board now.')), h('span.grow', null), h('div.seg.wide', null, busy || a.loading.fuel ? btn(t('Parar', 'Stop'), () => a.stopLoad()) : null, btn(a.loading.fuel ? t('Tanques: {0}', 'Tanks: {0}', w(a.live.fuel)) : t('Abastecer', 'Fuel'), () => a.refuel(a.set.realTime), { off: a.loading.fuel }), btn(busy ? t('Em andamento...', 'Under way...') : a.pax >= a.paxAboard ? t('Embarcar', 'Board') : t('Desembarcar', 'Everyone off'), () => a.board(a.set.realTime), { main: true, off: busy })))), cardC('w430', t('Centro de gravidade', 'Centre of gravity'), heavy ? tag$1(t('Pesado demais', 'Too heavy'), 'bad') : ok ? tag$1(t('Dentro', 'Inside'), 'ok') : tag$1(t('Fora do limite', 'Out of limits'), 'bad'), svg('-16 0 406 296', { class: 'cg' }, [262, 203.5, 145, 86.5, 28].map((y) => p(`M50 ${y}H380`, 's-line')), [14000, 21000, 28000].map((v) => tx(44, Y$1(v) + 5, w(v, false), 'dimt', 'end', 15)), tx(50, 288, '0', 'dimt', 'start', 15), tx(182, 288, '20', 'dimt', 'middle', 15), tx(314, 288, '40', 'dimt', 'middle', 15), tx(382, 288, '% MAC', 'dimt', 'end', 15), p('M' + BALANCE.ground.map(at).join('L') + 'Z', 'env'), BALANCE.flight.map((s) => p('M' + s.map(at).join('L'), 's-muted dash2')), p(`M${at([b.cgZfw, b.zfw])}L${at([b.cgTow, b.tow])}`, 's-mag'), h('circle', { cx: X(b.cgZfw).toFixed(1), cy: Y$1(b.zfw).toFixed(1), r: 6, class: 'dot0' }), h('circle', { cx: X(b.cgTow).toFixed(1), cy: Y$1(b.tow).toFixed(1), r: 8, class: 'dot1' })), line(t('Zero combust\u00edvel', 'Zero fuel'), b.zfw, lim.z), line(t('Decolagem', 'Takeoff'), b.tow, lim.t), line(t('Pouso', 'Landing'), b.ldw, lim.l), h('div.row', null, h('span.dim', null, t('CG na decolagem', 'CG at takeoff')), h('span.mono', null, `${n(b.cgTow, 1)} %`)), h('div.row', null, h('span.dim', null, t('No avi\u00e3o agora', 'Aircraft now')), h('span.mono', null, `${w(a.live.weight)}, ${n(a.live.mac * (Math.abs(a.live.mac) <= 1 ? 100 : 1), 1)} %`)))));
    }

    /** Runway needed for the plan, metres: takeoff or landing; undefined outside the tables. */
    const needed = (a, which) => {
        const f = a.field(which), b = a.balance();
        return which === 'dep' ? takeoffRunway(kgOf(b.tow), f.pa, f.oat).v : landingRunway(kgOf(b.ldw), f.pa).v;
    };
    /** What to do in this phase of the flight, each a tap away. */
    function now(a) {
        var _a, _b, _c, _d, _e;
        const { t, n, w } = a, b = a.balance(), l = a.live, o = a.ofp, dep = (_b = (_a = a.orig) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : '----', arr = (_d = (_c = a.dest) === null || _c === void 0 ? void 0 : _c.id) !== null && _d !== void 0 ? _d : '----', go = (s) => () => a.go(s);
        const list = (name) => { const i = NORMAL.findIndex((c) => c.title === name), c = NORMAL[i], q = c.lines.map((x, k) => [x, k]).filter(([x]) => x[1]), d = q.filter(([, k]) => { var _a; return a.ticks[`n${i}:${k}`] || (a.set.autoTick && measured(a.sim, name, c.lines[k][0], (_a = c.lines[k][1]) !== null && _a !== void 0 ? _a : '') === true); }).length; return [`Checklist ${name}`, t('{0} de {1} itens', '{0} of {1} items', d, q.length), () => a.openList(name), d === q.length]; };
        const perf = (tab) => () => { a.perfTab = tab; a.go('perf'); }, rw = a.runway('dep'), rl = a.runway('arr'), m = (v) => (v ? n(Math.round(v / 10) * 10) + ' m' : '---');
        const cl = climbLimit(a.field('dep').pa, a.field('dep').oat), over = cl.v !== undefined && b.tow > lbOf(cl.v);
        const d = a.toDest(), tod = a.tod(), gsx = a.gsxOn();
        const F = {
            prep: [t('Preparar o voo', 'Prepare the flight'), o ? `${o.orig} - ${o.dest}` : t('Sem plano ainda', 'No plan yet'), [
                    [o ? t('Ver o plano e mandar ao FMC', 'See the plan and send it to the FMC') : t('Importar o voo do SimBrief', 'Import the flight from SimBrief'), t('Rota, combust\u00edvel e passageiros de uma vez', 'Route, fuel and passengers at once'), go('flight')],
                    [t('Conferir pesos e centro de gravidade', 'Check weights and balance'), t('{0} passageiros, CG em {1} %', '{0} passengers, CG at {1} %', a.pax, n(b.cgTow, 1)), go('load')],
                    [t('Calcular a pista de decolagem', 'Work out the takeoff runway'), rw ? `${dep} ${rw.id}, ${n(rw.m)} m` : t('Escolha o aeroporto', 'Choose the airport'), perf('to')],
                    [t('Separar as cartas', 'Get the charts ready'), t('Fixe as que vai usar neste voo', 'Pin those you will use'), go('charts')]
                ],
                [[t('Bloco', 'Block fuel'), w(a.fuelWant)], [t('Decolagem', 'Takeoff'), w(b.tow)], [t('Pista', 'Runway'), m(needed(a, 'dep'))], [t('Limite de subida', 'Climb limit'), cl.v ? w(lbOf(cl.v)) + (over ? ' !' : '') : '---']]],
            board: [t('Embarcar e abastecer', 'Board and fuel'), t('Avi\u00e3o parado', 'At the stand'), [
                    [t('Abrir porta e bagageiro', 'Open the door and the hold'), t('Veja o que est\u00e1 ligado ao avi\u00e3o', 'See what is connected'), go('ground')],
                    [t('Embarcar os passageiros', 'Board the passengers'), t('{0} de 30, aos poucos ou de uma vez', '{0} of 30, at real pace or at once', a.pax), go('load')],
                    [t('Abastecer', 'Fuel'), t('Pedido de {0}', '{0} wanted', w(a.fuelWant)), go('ground')], list('BEFORE START')
                ],
                [[t('Passageiros', 'Passengers'), `${a.loading.pax ? a.paxAboard : a.pax} / 30`], [t('A bordo', 'Fuel on board'), w(l.fuel)], [t('Zero combust\u00edvel', 'Zero fuel'), w(b.zfw)]]],
            out: [t('Sair da posi\u00e7\u00e3o', 'Leave the stand'), t('Portas fechadas', 'Doors shut'), [
                    [t('Tirar a fonte e fechar as portas', 'Power unit off, doors shut'), t('O tablet avisa se algo ficou', 'The tablet tells you if something is left'), go('ground')],
                    [t('Chamar o rebocador', 'Call the tug'), gsx ? 'GSX' : t('Para tr\u00e1s, com curva', 'Back, with turns'), go('ground')], list('BEFORE TAXI'),
                    [t('Carta de solo de {0}', '{0} ground chart', dep), t('Com o avi\u00e3o sobre a carta', 'With the aircraft on it'), () => { var _a, _b; a.screen = 'charts'; a.ch.group = 'apt'; void a.openAirport((_b = (_a = a.orig) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : ''); }]
                ],
                [[t('Pista', 'Runway'), (_e = rw === null || rw === void 0 ? void 0 : rw.id) !== null && _e !== void 0 ? _e : '---'], ['Flap', '15'], ['QNH', n(a.field('dep').qnh)], [t('Decolagem', 'Takeoff'), m(needed(a, 'dep'))]]],
            fly: [t('Em voo', 'In flight'), d > 0 ? t('{0} NM at\u00e9 {1}', '{0} NM to {1}', n(d), arr) : '', [list('AFTER T/O'),
                    [t('Acompanhar o perfil', 'Follow the profile'), t('Posi\u00e7\u00e3o, tempo e combust\u00edvel no destino', 'Position, time and fuel at destination'), go('flight')],
                    [t('Ver os sistemas', 'See the systems'), t('Motores, el\u00e9trico, hidr\u00e1ulico e combust\u00edvel', 'Engines, electrics, hydraulics and fuel'), go('sys')],
                    [t('Preparar a descida', 'Prepare the descent'), tod ? t('Comece {0} NM antes', 'Begin {0} NM before', n(tod)) : t('Diga o cruzeiro', 'Set the cruise level'), perf('des')]],
                [[t('Subida', 'Climb'), t('170 a 155 kt', '170 to 155 kt')], [t('Turbul\u00eancia', 'Turbulence'), '175 kt'], [t('Com gelo, m\u00ednima', 'In ice, minimum'), '160 kt'], [t('At\u00e9 a descida', 'To descent'), d > 0 && tod ? `${n(Math.max(0, d - tod))} NM` : '---']]],
            down: [t('Descer e aproximar', 'Descend and approach'), d > 0 ? t('{0} NM at\u00e9 {1}', '{0} NM to {1}', n(d), arr) : '', [
                    [t('Calcular a descida', 'Work out the descent'), t('Dist\u00e2ncia, velocidades e cabine', 'Distance, speeds and cabin'), perf('des')],
                    [t('Preencher o cart\u00e3o de pouso', 'Fill in the landing card'), t('VREF, vento e pista de {0}', 'VREF, wind and {0} runway', arr), perf('ld')], list('DESCENT'),
                    [t('Carta de aproxima\u00e7\u00e3o de {0}', '{0} approach chart', arr), t('Com o avi\u00e3o sobre a carta', 'With the aircraft on it'), () => { var _a, _b; a.screen = 'charts'; a.ch.group = 'app'; void a.openAirport((_b = (_a = a.dest) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : ''); }]
                ],
                [[t('Pista', 'Runway'), rl ? `${rl.id}, ${m(needed(a, 'arr'))}` : '---'], [t('Cabine', 'Cabin'), a.dest ? n(Math.round(a.dest.elev - 300)) + ' ft' : '---'], [t('Pouso', 'Landing'), w(b.ldw)]]],
            in: [t('Chegar e desligar', 'Taxi in and shut down'), t('Depois de livrar a pista', 'Once clear of the runway'), [
                    [t('Carta de solo de {0}', '{0} ground chart', arr), t('Com o avi\u00e3o sobre a carta', 'With the aircraft on it'), () => { var _a, _b; a.screen = 'charts'; a.ch.group = 'apt'; void a.openAirport((_b = (_a = a.dest) === null || _a === void 0 ? void 0 : _a.id) !== null && _b !== void 0 ? _b : ''); }],
                    list('AFTER LDG'), list('SHUTDOWN'), [t('Desembarcar', 'Everyone off'), t('Porta, bagageiro e passageiros', 'Door, hold and passengers'), go('load')]
                ],
                [[t('Combust\u00edvel gasto', 'Fuel used'), a.offFuel ? w(Math.max(0, a.offFuel - l.fuel)) : '---'], [t('Tempo de voo', 'Flight time'), a.offAt && a.onAt ? a.hm(a.onAt - a.offAt) : '---'], [t('Raz\u00e3o no toque', 'Touchdown rate'), isFinite(a.touch) ? n(Math.abs(a.touch)) + ' ft/min' : '---']]],
        };
        const f = F[a.phase], end = a.phase === 'prep' || a.phase === 'board' || a.phase === 'out' ? 'dep' : 'arr', r = a.runway(end), ap = end === 'dep' ? a.orig : a.dest, mt = ap ? a.metar[ap.id] : null;
        const x = r && mt && mt.dir !== null ? windOn(r.crs, mt.dir, mt.kt) : null;
        return h('div.page', null, title(f[0], h('span.dim', null, f[1]), a.phase === 'in' && a.still ? btn(t('Come\u00e7ar outro voo', 'Start another flight'), () => { a.ask = { text: t('Apaga o plano, as marcas das checklists e os n\u00fameros deste voo.', 'Clears the plan, the checklist ticks and the figures of this flight.'), yes: t('Come\u00e7ar outro', 'Start another'), go: () => a.newFlight() }; }) : null), h('div.cols', null, h('div.grow.stack', null, f[2].map((k, i) => h('div.task', { class: k[3] ? 'ok' : undefined, tap: k[2] }, h('span.num', null, String(i + 1)), h('div.grow', null, h('div.big', null, k[0]), h('div.dim', null, k[1])), h('span.accent', null, t('Abrir', 'Open'))))), h('div.stack.w400', null, card(t('N\u00fameros desta fase', 'Figures for now'), null, f[3].map((k) => row(k[0], k[1]))), cardC('grow', t('Tempo', 'Weather'), btn(a.wxBusy ? t('Buscando...', 'Fetching...') : t('Importar METAR', 'Import METAR'), () => a.importMetar(['dep', 'arr'])), [a.orig, a.dest].map((q) => (q ? wxLine(a, q.id) : null)), !a.orig && !a.dest ? h('p.dim', null, t('Importe um voo, ou toque no bot\u00e3o e digite o aeroporto.', 'Import a flight, or tap the button and type the airport.')) : null, x && r ? h('p.dim', null, x.head >= 0 ? t('Na {0}: {1} kt de proa e {2} kt de trav\u00e9s.', 'On {0}: {1} kt headwind and {2} kt across.', r.id, n(Math.abs(x.head)), n(Math.abs(x.cross))) : t('Na {0}: {1} kt de cauda e {2} kt de trav\u00e9s.', 'On {0}: {1} kt tailwind and {2} kt across.', r.id, n(Math.abs(x.head)), n(Math.abs(x.cross)))) : null))));
    }

    /** Kilograms on the screen: the plan's, or what the pilot set. */
    const kgStep = (a, key, base) => { var _a; return ({ v: (_a = a.over[key]) !== null && _a !== void 0 ? _a : Math.round(base / 10) * 10, by: (d) => { var _a; a.over[key] = Math.max(7500, Math.min(12000, (Math.round(((_a = a.over[key]) !== null && _a !== void 0 ? _a : base) / 50) + d) * 50)); } }); };
    const typeIn = (a, key, text, lo, hi, k = 1) => () => { a.keys = { title: text, value: '', num: true, done: (s) => { const v = Number(s) * k; if (s !== '' && v >= lo && v <= hi)
            a.over[key] = v; } }; };
    /** Weather and place of a runway: the same four figures for takeoff and landing. */
    function conditions(a, which, kgKey, base) {
        var _a;
        const { t, n } = a, end = which === 'dep' ? 'orig' : 'dest', ap = a[end], f = a.field(which), k = kgStep(a, kgKey, base), put = (key, v) => { a.over[key] = v; }, lb = a.set.unit === 'lb';
        return card(null, null, h('div.fields', null, step(which === 'dep' ? t('Peso de decolagem', 'Takeoff weight') : t('Peso de pouso', 'Landing weight'), a.w(lbOf(k.v)), k.by, typeIn(a, kgKey, t('Peso', 'Weight') + ` (${a.set.unit})`, 7500, 12000, lb ? 1 / 2.204623 : 1)), step(t('Temperatura', 'Temperature'), `${n(f.oat)} \u00b0C`, (d) => put(which + 'T', f.oat + d), typeIn(a, which + 'T', t('Temperatura (\u00b0C)', 'Temperature (\u00b0C)'), -40, 50)), step('QNH', `${n(f.qnh)} hPa`, (d) => put(which + 'Q', f.qnh + d), typeIn(a, which + 'Q', 'QNH (hPa)', 940, 1060))), h('div.wxbar', null, btn((_a = ap === null || ap === void 0 ? void 0 : ap.id) !== null && _a !== void 0 ? _a : 'ICAO', () => a.askAirport(end)), h('div.grow', null, ap ? wxLine(a, ap.id) : h('p.dim', null, t('Digite o aeroporto', 'Type the airport'))), which === 'dep' && a.atOrigin() ? btn(t('Tempo daqui', 'Weather here'), () => a.weatherHere()) : null, btn(a.wxBusy ? t('Buscando...', 'Fetching...') : t('Importar METAR', 'Import METAR'), () => a.importMetar([which]), { main: true })));
    }
    const bugs = (a, key, all, names) => names.map(([k, l]) => type(a, l, all[k], `${l} (kt)`, (v) => a.setSpeed(key, k, v >= 60 && v <= 200 ? Math.round(v) : 0)));
    /** Where the speeds come from: the table, or typed over it for this weight. */
    const source = (a, key) => { var _a; return (Object.keys((_a = a.speeds[key]) !== null && _a !== void 0 ? _a : {}).length ? h('div.side', null, h('p.warnt.small.grow', null, a.t('Digitadas para este peso.', 'Typed for this weight.')), btn(a.t('Usar a tabela', 'Use the table'), () => a.clearSpeeds(key))) : small(a.t('Da tabela, por peso, altitude e temperatura. Toque para mudar.', 'From the table, by weight, altitude and temperature. Tap to change.'))); };
    const nextRw = (a, which) => () => { var _a, _b, _c; const r = (_b = (_a = (which === 'dep' ? a.orig : a.dest)) === null || _a === void 0 ? void 0 : _a.runways) !== null && _b !== void 0 ? _b : [], cur = (_c = a.runway(which)) === null || _c === void 0 ? void 0 : _c.id; if (r.length) {
        const x = r[(r.findIndex((q) => q.id === cur) + 1) % r.length].id;
        if (which === 'dep')
            a.rwyDep = x;
        else
            a.rwyArr = x;
    } };
    function wind(a, which) {
        const r = a.runway(which), ap = a.orig , m = ap ? a.metar[ap.id] : null;
        if (!r || !m)
            return a.t('Sem METAR.', 'No METAR.');
        if (m.dir === null)
            return a.t('Vento vari\u00e1vel, {0} kt.', 'Wind variable, {0} kt.', m.kt);
        const x = windOn(r.crs, m.dir, m.kt);
        const along = Math.abs(Math.round(x.head)), across = Math.abs(Math.round(x.cross));
        return x.head >= 0 ? a.t('Vento: {0} kt de proa, {1} kt de trav\u00e9s.', 'Wind: {0} kt head, {1} kt across.', along, across) : a.t('Vento: {0} kt de cauda, {1} kt de trav\u00e9s.', 'Wind: {0} kt tail, {1} kt across.', along, across);
    }
    function takeoff(a) {
        var _a, _b, _c;
        const { t, n, w } = a, b = a.balance(), kg = kgStep(a, 'toKg', kgOf(b.tow)).v, f = a.field('dep'), r = a.runway('dep'), q = takeoffRunway(kg, f.pa, f.oat), c = climbLimit(f.pa, f.oat), key = a.speedKey('to', kg), v = a.speedsFor('to', kg), tab = vTakeoff(kg, f.pa, f.oat);
        const lim = c.v === undefined ? 11990 : Math.min(11990, c.v), heavy = kg > lim;
        return [h('div.grow.stack', null, conditions(a, 'dep', 'toKg', kgOf(b.tow)), card(t('Pista necess\u00e1ria, flap 15', 'Runway needed, flap 15'), h('div.side', null, room(a, q.v, (_a = r === null || r === void 0 ? void 0 : r.m) !== null && _a !== void 0 ? _a : 0), btn(t('Outra pista', 'Other runway'), nextRw(a, 'dep'), { off: !a.orig })), q.off ? h('p.warnt.big', null, offText(a, q.off)) : runwayBar(a, q.v, (_b = r === null || r === void 0 ? void 0 : r.m) !== null && _b !== void 0 ? _b : 0, r ? `${(_c = a.orig) === null || _c === void 0 ? void 0 : _c.id} ${r.id}` : t('Sem aeroporto', 'No airport')), small(t('Seca, plana, sem sangria e sem contar o vento. {0}', 'Dry, level, bleed off, wind not counted. {0}', wind(a, 'dep')))), h('div.cols.grow', null, cardC('half', t('Se um motor falhar depois da V1', 'If an engine fails after V1'), null, h('ol', null, [t('Rodar a 7\u00b0, trem em cima subindo', 'Rotate to 7\u00b0, gear up climbing'), t('Subir na V2, nariz at\u00e9 12\u00b0', 'Climb at V2, nose no higher than 12\u00b0'), t('Nivelar; flap 0 a partir de V2 + 20', 'Level off; flap 0 from V2 + 20'), t('Seguir na VFS, m\u00e1xima cont\u00ednua', 'Go on at VFS, max continuous')].map((s, i) => h('li', null, h('b', null, `${i + 1}`), h('span', null, s))))), cardC('half l', t('Peso m\u00e1ximo', 'Highest weight'), null, row(t('Pela estrutura', 'Structure'), w(lbOf(11990))), row(t('Pela subida', 'Climb'), c.v ? w(lbOf(Math.min(12500, c.v))) : '---'), row(t('Este peso', 'This weight'), h('span', { class: heavy ? 'warnt' : undefined }, w(lbOf(kg)))), heavy ? h('p.warnt', null, t('Tire {0}.', 'Take off {0}.', w(lbOf(kg - lim)))) : small(c.off ? offText(a, c.off) : t('Com um motor, flap 15, sem sangria.', 'One engine, flap 15, bleed off.'))))),
            cardC('w380', t('Velocidades', 'Speeds'), h('span.dim', null, w(lbOf(kg))), h('div.bugs', null, bugs(a, key, v, [['v1', 'V1'], ['vr', 'VR'], ['v2', 'V2'], ['vfs', 'VFS']])), 'off' in tab ? h('p.warnt.small', null, offText(a, tab.off)) : null, source(a, key), row(t('Flap 0 a partir de', 'Flap 0 from'), v.v2 ? `${v.v2 + 20} kt` : 'V2 + 20'), row(t('Subida, n\u00edvel do mar', 'Climb, sea level'), '170 kt'), row(t('Subida, FL200 e acima', 'Climb, FL200 and up'), '155 kt'), row(t('M\u00ednima com gelo', 'Lowest in ice'), '160 kt'), h('span.grow', null), btn(t('Mandar V1, VR e V2 ao FMC', 'Send V1, VR and V2 to the FMC'), () => a.sendSpeeds(v, a.speedsFor('ld', kgOf(b.ldw))), { main: true, cls: 'full', off: !v.v2 }))];
    }
    function descent(a) {
        const { t, n } = a, crz = a.cruise() || 16000, app = a.appAlt(), tod = Math.max(0, ((crz - app) / 1000) * 3 + 5), left = a.toDest(), gs = a.live.gs > 60 ? a.live.gs : 250, cab = a.dest ? Math.round(a.dest.elev - 300) : NaN;
        const FL = `FL${String(Math.round(crz / 100)).padStart(3, '0')}`;
        return [h('div.grow.stack', null, card(null, null, h('div.fields', null, step(t('Altitude de cruzeiro', 'Cruise altitude'), FL, (d) => { a.over.crz = Math.max(4000, Math.min(32000, crz + d * 1000)); }, typeIn(a, 'crz', t('Cruzeiro (FL)', 'Cruise (FL)'), 4000, 32000, 100)), step(t('In\u00edcio da aproxima\u00e7\u00e3o', 'Start of the approach'), `${n(app)} ft`, (d) => { a.over.app = Math.max(500, Math.min(15000, app + d * 500)); }, typeIn(a, 'app', t('Altitude (ft)', 'Altitude (ft)'), 500, 15000)))), cardC('grow', t('Comece a descer a', 'Begin the descent at'), !a.live.ground && left > 0 ? h('span.dim', null, t('Faltam {0} NM para o ponto', '{0} NM to the point', n(Math.max(0, left - tod)))) : null, h('p.huge.mono', null, `${n(tod)} NM`), h('p.dim', null, t('Diferen\u00e7a em milhares de p\u00e9s, vezes 3, mais 5 para reduzir.', 'Thousands of feet to lose, times 3, plus 5 to slow down.')), svg('0 0 700 230', { class: 'desc' }, p('M20 50H190L560 170H680', 's-accent'), p('M190 50V200M560 170V200', 's-mag dash2'), p('M190 197H560', 's-mag'), tx(20, 36, FL, '', 'start', 18), tx(680, 158, `${n(app)} ft`, '', 'end', 18), tx(375, 222, `${n(tod)} NM`, '', 'middle', 18), tx(395, 100, t('{0} ft/min a {1} kt', '{0} ft/min at {1} kt', n(Math.round(gs * 0.53) * 10), n(gs)), 'dimt', 'start', 17)))),
            cardC('w380', t('Para a descida', 'For the descent'), null, row(t('Acima de 10.000 ft', 'Above 10,000 ft'), '262 kt'), row(t('Abaixo de 10.000 ft', 'Below 10,000 ft'), '250 kt'), row(t('Turbul\u00eancia', 'Turbulence'), '175 kt'), row(t('Com gelo, m\u00ednima', 'In ice, lowest'), '160 kt'), row(t('Raz\u00e3o perto do ch\u00e3o', 'Sink near the ground'), t('at\u00e9 1.000 ft/min', 'to 1,000 ft/min')), row(t('Cabine no cruzeiro', 'Cabin in cruise'), `${n(Math.round(cabinAlt(crz) / 100) * 100)} ft`), row(t('Bot\u00e3o ALT da cabine', 'Cabin ALT knob'), isFinite(cab) ? `${n(cab)} ft` : '---'), small(a.dest ? t('300 ft abaixo da eleva\u00e7\u00e3o de {0}, {1} ft.', '300 ft below {0}, {1} ft.', a.dest.id, n(a.dest.elev)) : t('Escolha o destino para ter este n\u00famero.', 'Choose a destination for this figure.')), h('span.grow', null), btn(t('Abrir checklist DESCENT', 'Open DESCENT checklist'), () => a.openList('DESCENT'), { main: true, cls: 'full' }))];
    }
    function landing(a) {
        var _a, _b, _c, _d;
        const { t, n } = a, b = a.balance(), kg = kgStep(a, 'ldKg', kgOf(b.ldw)).v, f = a.field('arr'), r = a.runway('arr'), there = r ? r.m - r.thr : 0, q = landingRunway(kg, f.pa), key = a.speedKey('ld', kg), m = a.dest ? a.metar[a.dest.id] : null;
        const head = r && m && m.dir !== null ? windOn(r.crs, m.dir, m.kt).head : 0, st = (_a = a.over.wind) !== null && _a !== void 0 ? _a : Math.max(0, Math.round(head)), gu = (_c = (_b = a.over.gust) !== null && _b !== void 0 ? _b : m === null || m === void 0 ? void 0 : m.gust) !== null && _c !== void 0 ? _c : 0, add = windAdd(st, gu), v = a.speedsFor('ld', kg), vref = v.vref, v25 = vByWeight(kg).vref25, isa = Math.abs(f.oat - (15 - 1.98 * f.pa / 1000));
        return [h('div.grow.stack', null, conditions(a, 'arr', 'ldKg', kgOf(b.ldw)), card(t('Pista necess\u00e1ria, flap 45', 'Runway needed, flap 45'), h('div.side', null, room(a, q.v, there), btn(t('Outra pista', 'Other runway'), nextRw(a, 'arr'), { off: !a.dest })), q.off ? h('p.warnt.big', null, offText(a, q.off)) : runwayBar(a, q.v, there, r ? `${(_d = a.dest) === null || _d === void 0 ? void 0 : _d.id} ${r.id}` : t('Sem aeroporto', 'No airport')), small(isa > 5 ? t('Pista seca e plana, sem vento, temperatura padr\u00e3o (hoje s\u00e3o {0} \u00b0C de diferen\u00e7a). Molhada n\u00e3o tem n\u00famero confi\u00e1vel.', 'Dry, level runway, no wind, standard temperature (today is {0} \u00b0C off). There is no reliable figure for a wet one.', n(isa)) : t('Pista seca e plana, sem vento, temperatura padr\u00e3o. Molhada n\u00e3o tem n\u00famero confi\u00e1vel.', 'Dry, level runway, no wind, standard temperature. There is no reliable figure for a wet one.'))), h('div.cols.grow', null, cardC('half', t('Vento na final', 'Wind on final'), null, h('div.fields', null, step(t('Constante, proa', 'Steady, head'), `${st} kt`, (d) => { a.over.wind = Math.max(0, st + d); }), step(t('Rajada a mais', 'Gust above it'), `${gu} kt`, (d) => { a.over.gust = Math.max(0, gu + d); })), row(t('Somar \u00e0 VREF', 'Add to VREF'), `${add} kt`)), cardC('half l', t('Se arremeter', 'Going around'), null, h('ol', null, [t('Pot\u00eancia de arremetida', 'Go-around power'), 'Flap 15', t('Trem em cima, subindo', 'Gear up once climbing'), t('Flap 0 a partir de V2 + 20', 'Flap 0 from V2 + 20')].map((s, i) => h('li', null, h('b', null, `${i + 1}`), h('span', null, s))))))),
            cardC('w380', t('Cart\u00e3o de pouso', 'Landing card'), h('span.dim', null, a.w(lbOf(kg))), h('div.bugs.three', null, bugs(a, key, v, [['vref', 'VREF'], ['v2', 'V2'], ['vfs', 'VFS']])), source(a, key), row(t('Na final, flap 45', 'On final, flap 45'), `${vref + add} kt`), row(t('Na final, flap 25', 'On final, flap 25'), `${v25 + add} kt`), row('Flap 0', '160 kt'), row('Flap 15', '140 kt'), row('Flap 25', '130 kt'), row('Flap 45', '120 kt'), small(t('Marcadores: VREF amarelo, V2 branco, VFS verde.', 'Bugs: VREF yellow, V2 white, VFS green.')), h('span.grow', null), btn(t('Mandar a VREF ao FMC', 'Send VREF to the FMC'), () => a.sendSpeeds(a.speedsFor('to', kgOf(b.tow)), v), { main: true, cls: 'full' }))];
    }
    function perf(a) {
        const changed = Object.keys(a.over).length > 0;
        return h('div.page', null, title(a.t('Desempenho', 'Performance'), changed ? btn(a.t('Voltar ao plano', 'Back to the plan'), () => { a.over = {}; }) : null, seg([['to', a.t('Decolagem', 'Takeoff')], ['des', a.t('Descida', 'Descent')], ['ld', a.t('Pouso', 'Landing')]], a.perfTab, (v) => { a.perfTab = v; })), h('div.cols.whole', { key: a.perfTab }, a.perfTab === 'to' ? takeoff(a) : a.perfTab === 'des' ? descent(a) : landing(a)));
    }

    /** Where the tablet is: 0 on its arm by the window, 1 folded against the side wall. Moved by clicking its frame too. */
    const STOWED = 'EMB120_EFB_STOW';
    function setup(a) {
        const { t } = a, s = a.set, yes = (v, put) => seg([['1', t('Sim', 'Yes')], ['0', t('N\u00e3o', 'No')]], v ? '1' : '0', (x) => put(x === '1')), line = (n, c) => h('div.opt', null, h('span', null, n), c);
        return h('div.page', null, title(t('Ajustes', 'Settings')), h('div.cols.whole', null, cardC('half', 'Tablet', null, line(t('Tela', 'Screen'), seg([['day', t('Dia', 'Day')], ['night', t('Noite', 'Night')]], s.theme, (v) => { a.change('theme', v); a.showPage(a.ch.page); })), line(t('Noite autom\u00e1tica', 'Automatic night'), yes(s.autoNight, (v) => a.change('autoNight', v))), line(t('Brilho', 'Brightness'), h('div.seg', null, btn('-', () => a.change('dim', Math.min(6, s.dim + 1)), { cls: 'sq', off: s.dim >= 6 }), h('span.mono.pct', null, `${100 - s.dim * 13} %`), btn('+', () => a.change('dim', Math.max(0, s.dim - 1)), { cls: 'sq', off: s.dim <= 0 }))), line(t('Peso', 'Weight'), seg([['kg', 'kg'], ['lb', 'lb']], s.unit, (v) => a.change('unit', v))), h('div.opt.langs', null, h('span', null, t('Idioma', 'Language')), h('div.stack', null, [LANGS.slice(0, 3), LANGS.slice(3)].map((q) => seg(q, s.lang, (v) => a.change('lang', v))))), line(t('Lugar na cabine', 'Place in the cockpit'), seg([['0', t('Janela', 'Window')], ['1', t('Guardado', 'Folded')]], a.sim.get('L:' + STOWED, 'number') > 0 ? '1' : '0', (v) => a.sim.setL(STOWED, Number(v))))), cardC('half l16', t('Voo', 'Flight'), null, line(t('SimBrief', 'SimBrief'), btn(s.user || t('Digite seu usu\u00e1rio', 'Type your name'), () => { a.keys = { title: t('Usu\u00e1rio ou n\u00famero do SimBrief', 'SimBrief name or number'), value: s.user, num: false, done: (v) => a.change('user', v.trim()) }; })), line(t('Mudar de fase sozinho', 'Follow the phase by itself'), yes(s.autoPhase, (v) => a.change('autoPhase', v))), line(t('Avisar antes da descida', 'Warn before the descent'), yes(s.todWarn, (v) => a.change('todWarn', v))), line(t('Marcar itens medidos', 'Tick measured items'), yes(s.autoTick, (v) => a.change('autoTick', v))), line(t('Usar o GSX se aberto', 'Use GSX when running'), yes(s.gsx, (v) => a.change('gsx', v))), small(t('S\u00f3 para o simulador. N\u00e3o use em voo real.', 'For the simulator only. Not for real flight.')))));
    }

    /**
     * Systems behind the overhead switches. The levers write L:EMB120_SW_<id> (tools/overhead-switches.mjs); this sets them at load, passes them on to the sim
     * and works out the annunciators. Legends, colours and conditions unless marked [EST]; which of the blank caps carries which legend is
     * inferred from the lines and groups on the panel, since the photos only show them dark.
     */
    const is = (s, n) => s.get(n, 'bool') > 0;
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
    const pressed = (s, id, secs) => since(s, id) < (is(s, `L:EMB120_SW_${id}_DN`) ? 30 : secs);
    const nh = (s, i) => s.get(`TURB ENG N1:${i}`, 'percent');
    const np = (s, i) => s.get(`PROP RPM:${i}`, 'rpm') / 13;
    const ias = (s) => s.get('AIRSPEED INDICATED', 'knots');
    const ENG = [1, 2];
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
    const engBleed = (s, i) => sw(s, `BLD${i}`) > 0 && !is(s, `L:EMB120_FIRE_HANDLE_${i}`) && !is(s, `L:EMB120_BLEED_OVHT_${i}`);
    /** Bleed valve of the APU: open 4 s after 95 % rpm. The engines have priority: it shuts when the left engine feeds the line, and with the crossbleed open when the right one does. */
    const apuBleed = (s) => is(s, 'BLEED AIR APU') && is(s, 'L:EMB120_APU_READY') && ![1, 2].some((k) => (k === 1 || sw(s, 'XBLD') > 0) && engBleed(s, k) && is(s, `GENERAL ENG COMBUSTION:${k}`));
    const timer = (id, get, key) => ({ want: (s) => sw(s, id) !== 1, get, toggle: [key], back: (s, on) => s.setL(`EMB120_SW_${id}`, on ? 2 : 1) });
    /** The electrical feathering of a propeller is commanded and has its breaker, ELEC FEATHER, in. */
    const elecFeather = (s, i) => !cb(s, `C${6 + i}`) && (sw(s, `FTHR${i}`) > 0 || is(s, `L:EMB120_FIRE_HANDLE_${i}`) || is(s, `L:EMB120_AF_FTHR_${i}`) || failing(s, 'FEATHER', i));
    /** A hydraulic system without fluid. */
    const dry = (s, i) => failing(s, i === 1 ? 'GREEN' : 'BLUE') || failing(s, 'HYD_BOTH');
    [
        simple('BELTS', 'CABIN SEATBELTS ALERT SWITCH', 'CABIN_SEATBELTS_ALERT_SWITCH_TOGGLE'),
        ...PUMP_LIST.map(([id, eng, pumpIdx]) => ({
            want: (s) => fuelAuto(s, id, eng) && !is(s, `L:EMB120_FIRE_HANDLE_${eng}`),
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
        { want: (s) => sw(s, 'EXT') > 0 && is(s, 'EXTERNAL POWER AVAILABLE:1') && !cb(s, 'NB4'), get: 'EXTERNAL POWER ON:1', toggle: ['TOGGLE_EXTERNAL_POWER', 1] },
        { want: (s) => sw(s, 'WSH1') + sw(s, 'WSH2') > 0, get: 'WINDSHIELD DEICE SWITCH', toggle: ['WINDSHIELD_DEICE_TOGGLE'] },
        { want: (s) => antiskid(s, 'O') || antiskid(s, 'I'), get: 'ANTISKID BRAKES ACTIVE', toggle: ['ANTISKID_BRAKES_TOGGLE'] },
        timer('LETMR', 'STRUCTURAL DEICE SWITCH', 'TOGGLE_STRUCTURAL_DEICE'), timer('PRTMR', 'PROP DEICE SWITCH:1', 'TOGGLE_PROPELLER_DEICE'),
        simple('PIT1', 'PITOT HEAT', 'PITOT_HEAT_TOGGLE'), simple('AFTHR', 'PROP AUTO FEATHER ARMED:1', 'TOGGLE_AUTOFEATHER_ARM'),
        Object.assign(Object.assign({}, simple('PSYNC', 'PROP SYNC ACTIVE:1', 'TOGGLE_PROPELLER_SYNC')), { want: (s) => { const [a, b] = ENG.map((i) => np(s, i)); return sw(s, 'PSYNC') > 0 && a > 80 && b > 80 && Math.abs(a - b) <= 2.5; } }),
        { want: (s) => sw(s, 'PRSYS') === 2 && s.get('PRESSURIZATION CABIN ALTITUDE', 'feet') < 13000, get: 'PRESSURIZATION DUMP SWITCH', toggle: ['PRESSURIZATION_PRESSURE_DUMP_SWITCH'] }, // DUMP: the cabin stops at 13,000 ft
    ];
    /** The auxiliary generators turn with the propeller gearbox; on line from about 70 % Np (910 rpm). */
    const auxGen = (s, i) => sw(s, `AUXG${i}`) > 0 && s.get(`L:EMB120_AUXG${i}_TRIP`, 'bool') <= 0 && s.get(`PROP RPM:${i}`, 'rpm') > 910;
    const R = '#ff4a34', Y = '#ffb63c', G = '#63e07a', W = '#f2f1e6';
    /** Starter-generator fit to take its bus: on speed (start cycle ends at 50 % NH) and not cranking. The sim calls it active even with the engine stopped. */
    const genReady = (s, i) => nh(s, i) >= 50 && !is(s, `GENERAL ENG STARTER ACTIVE:${i}`) && !cb(s, `G${4 + i}`);
    const gen = (s, i) => genReady(s, i) && is(s, `GENERAL ENG GENERATOR ACTIVE:${i}`) && s.get(`L:EMB120_GEN${i}_TRIP`, 'bool') <= 0;
    /** The solver decides whether a bus is alive (in emergency mode the sim still has the battery on the Central bus), the sim gives its volts. */
    const busV = (s, idx) => { const v = s.get(`ELECTRICAL MAIN BUS VOLTAGE:${idx}`, 'volts'), w = s.get(`L:EMB120_ELEC_V_${idx}`, 'volts'); return w <= 0 && is(s, 'L:EMB120_ELEC_READY') ? 0 : v > 0.5 ? v : w; };
    const busDead = (s, idx) => busV(s, idx) <= 18;
    const apuOn = (s) => s.get('L:EMB120_APU_MASTER', 'number') > 0, apuRpm = (s) => s.get('APU PCT RPM', 'percent'), apuGen = (s) => is(s, 'APU GENERATOR SWITCH:1') && apuRpm(s) > 95 && !cb(s, 'C15');
    const pump = (id, i) => ['ON', W, (s) => fuelAuto(s, id, i)];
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
        LP: ['LOW|PRESS', Y, (s) => is(s, 'L:EMB120_HYD_READY') && s.get('L:EMB120_HYD_RES_PSI', 'number') < 12], // reservoir air, not the system
        LL: ['LOW|LEVEL', Y, (s) => s.get(`HYDRAULIC RESERVOIR PERCENT:${i}`, 'percent') < 18.6], // 0.8 of 4.3 litres
        OH: ['FLUID|OVHT', Y, (s) => is(s, `L:EMB120_HYD${i}_OVHT`) || is(s, `L:EMB120_HYD${i}_HOT`)],
        FL: ['FILTER', Y, (s) => s.get(`L:EMB120_HYD${i}_FILT`, 'bool') > 0],
        MP: ['MAIN PUMP|LOW PRESS', Y, (s) => (is(s, 'L:EMB120_HYD_READY') ? is(s, `L:EMB120_HYD${i}_MPL`) : nh(s, i) < 50)],
        EP: ['ELEC|PUMP', W, (s) => hydAuto(s, i)],
    });
    /** INOP: switch OFF, or that system without pressure below 120 KIAS; above it only when both are lost. */
    const rudInop = (s, i) => {
        const low = (k) => hydSidePsi(s, k) < 1500;
        return !sw(s, `RUD${i}`) || is(s, `L:EMB120_RUD${i}_INOP`) || (ias(s) < 120 ? low(i) : low(1) && low(2));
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
        const eng = (k) => engBleed(s, k) && is(s, `GENERAL ENG COMBUSTION:${k}`), apu = apuBleed(s);
        return eng(i) || (i === 1 && apu) || (sw(s, 'XBLD') > 0 && (eng(3 - i) || apu));
    };
    const air$1 = (i) => ({
        DOH: ['DUCT|OVHT', Y, (s) => s.get(`L:EMB120_DUCT_OVHT_${i}`, 'bool') > 0 || is(s, `L:EMB120_DUCT_HOT_${i}`)],
        PACK: ['PACK|FAIL', Y, (s) => (sw(s, `PACK${i}`) > 0 && !bleedOk(s, i)) || s.get(`L:EMB120_PACK_FAIL_${i}`, 'bool') > 0],
        BOH: ['BLEED|OVHT', Y, (s) => s.get(`L:EMB120_BLEED_OVHT_${i}`, 'bool') > 0],
        DLK: ['DUCT|LEAK', R, (s) => s.get(`L:EMB120_DUCT_LEAK_${i}`, 'bool') > 0],
        BCL: ['BLEED|CLOSED', W, (s) => !engBleed(s, i)],
    });
    const tag = (o, f) => { const q = {}; for (const k in o)
        q[f(k)] = o[k]; return q; };
    const TABLE = Object.assign(Object.assign(Object.assign(Object.assign(Object.assign(Object.assign({ INV1: ['INOP', Y, (s) => !sw(s, 'INV1') || busDead(s, 3)], INV2: ['INOP', Y, (s) => !sw(s, 'INV2') || busDead(s, 6)], ESS115: ['115 VAC|BUS OFF', Y, (s) => busDead(s, 10)], ESS26: ['26 VAC|BUS OFF', Y, (s) => busDead(s, 10)], EMG115: ['115 VAC|BUS OFF', Y, (s) => busDead(s, 11)], EMG26: ['26 VAC|BUS OFF', Y, (s) => busDead(s, 11)], AUXG1: ['AUX GEN|OFF BUS', Y, (s) => !auxGen(s, 1)], AUXG2: ['AUX GEN|OFF BUS', Y, (s) => !auxGen(s, 2)], EMBUS: ['EMERG|BUS OFF', Y, (s) => busDead(s, 6) || busDead(s, 7)], XFER: ['TRANSFER|FAIL', Y, (s) => s.get('L:EMB120_ELEC_XFER_FAIL', 'bool') > 0], CBUS: ['CENTRAL|BUS OFF', Y, (s) => busDead(s, 1)], BATT: ['BATT|OFF BUS', Y, (s) => !is(s, 'ELECTRICAL MASTER BATTERY:1') || is(s, 'L:EMB120_ELEC_EMERG')], BUS1: ['BUS 1|OFF', Y, (s) => busDead(s, 2)], BUS2: ['BUS 2|OFF', Y, (s) => busDead(s, 3)], GEN1: ['GEN 1|OFF BUS', Y, (s) => !gen(s, 1)], GEN2: ['GEN 2|OFF BUS', Y, (s) => !gen(s, 2)], DR_ACT: ['FWD|ACTUATOR', R, (s) => s.get('INTERACTIVE POINT OPEN:0', 'percent') > 2 && hydSidePsi(s, 1) < 1000], DR_FWD: ['FWD|DOOR', R, (s) => s.get('INTERACTIVE POINT OPEN:0', 'percent') > 2], DR_CRG: ['CARGO|DOOR', R, (s) => s.get('INTERACTIVE POINT OPEN:1', 'percent') > 2], DR_SVC: ['SERVICE', R, (s) => is(s, 'L:EMB120_FUEL_HATCH') || is(s, 'L:EMB120_ADAPTER_HATCH')], APU_START: ['START|CONTACTOR', W, (s) => (is(s, 'APU SWITCH') && apuRpm(s) < 50) || failing(s, 'APU_START')], APU_OIL: ['LOW|PRESS', Y, (s) => (apuOn(s) && apuRpm(s) < 50) || s.get('L:EMB120_APU_OIL_FAIL', 'bool') > 0], APU_FUEL: ['LOW|PRESS', Y, (s) => (apuOn(s) && (sw(s, 'APUSOV') > 0 || (s.get('L:EMB120_FUEL_READY', 'bool') > 0 && fuelLinePsi(s, 2) < 9))) || s.get('L:EMB120_APU_FUEL_FAIL', 'bool') > 0], APU_FSOV: ['CLOSED', W, (s) => is(s, 'L:EMB120_APU_PNL') && (!apuOn(s) || sw(s, 'APUSOV') > 0) || is(s, 'L:EMB120_FIRE_TEST')], APU_GEN: ['GEN|OFF BUS', Y, (s) => apuOn(s) && !apuGen(s)], APU_BLD: ['CLOSED', W, (s) => is(s, 'L:EMB120_APU_PNL') && (!apuOn(s) || !apuBleed(s))], APU_DUCT: ['DUCT|LEAK', R, (s) => s.get('L:EMB120_APU_DUCT_LEAK', 'bool') > 0], APU_FIRE: ['FIRE', R, (s) => (is(s, 'APU ON FIRE DETECTED') && !is(s, 'L:EMB120_APU_EXTG')) || is(s, 'L:EMB120_FIRE_TEST')], APU_DET: ['INOP', Y, (s) => s.get('L:EMB120_APU_DET_FAIL', 'bool') > 0 || is(s, 'L:EMB120_FIRE_TEST')], APU_BTL: ['INOP', Y, (s) => sw(s, 'APUSOV') === 2 || is(s, 'L:EMB120_FIRE_TEST')], APU_ABLE: ['ABLE', G, (s) => (apuOn(s) && apuRpm(s) > 95 && !is(s, 'APU ON FIRE DETECTED')) || is(s, 'L:EMB120_FIRE_TEST')], FILT1: ['FILTER', Y, (s) => s.get('L:EMB120_FUEL_FILT_1', 'bool') > 0], FILT2: ['FILTER', Y, (s) => s.get('L:EMB120_FUEL_FILT_2', 'bool') > 0], FTMP1: ['LOW|TEMP', Y, (s) => s.get('AMBIENT TEMPERATURE', 'celsius') < -35 && nh(s, 1) < 50 || failing(s, 'FUEL_COLD', 1)], FTMP2: ['LOW|TEMP', Y, (s) => s.get('AMBIENT TEMPERATURE', 'celsius') < -35 && nh(s, 2) < 50 || failing(s, 'FUEL_COLD', 2)], FPRS1: ['LOW|PRESS', Y, (s) => fuelLinePsi(s, 1) < 9 && !PUMPS[0].some((p) => fuelAuto(s, p, 1))], FPRS2: ['LOW|PRESS', Y, (s) => fuelLinePsi(s, 2) < 9 && !PUMPS[1].some((p) => fuelAuto(s, p, 2))], XFEED: ['CROSSFEED|OPEN', W, (s) => sw(s, 'XFEED') > 0], PMP_LF: pump('PMP_LF', 1), PMP_LR: pump('PMP_LR', 1), PMP_RR: pump('PMP_RR', 2), PMP_RF: pump('PMP_RF', 2), AFTHR: ['ARMED', G, (s) => is(s, 'L:EMB120_AFTHR_ARMED')], EEC1: ['MANUAL', W, (s) => !sw(s, 'EEC1') || is(s, 'L:EMB120_EEC_FAULT_1') || is(s, 'L:EMB120_EEC_OFF_1')], EEC2: ['MANUAL', W, (s) => !sw(s, 'EEC2') || is(s, 'L:EMB120_EEC_FAULT_2') || is(s, 'L:EMB120_EEC_OFF_2')], IGN1: ['IGNITION', W, (s) => ign(s, 1)], IGN2: ['IGNITION', W, (s) => ign(s, 2)], RUD_G: ['INOP', Y, (s) => rudInop(s, 1)], RUD_B: ['INOP', Y, (s) => rudInop(s, 2)], RUD_OB: ['OVERBOOST', Y, (s) => s.get('L:EMB120_RUD_OVB', 'bool') > 0], FLP_ASY: ['ASYMMETRY', Y, (s) => Math.abs(s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees') - s.get('TRAILING EDGE FLAPS RIGHT ANGLE', 'degrees')) > 7], FLP_CTL: ['CONTROL|FAULT', Y, (s) => s.get('L:EMB120_FLP_CTL_FAULT', 'bool') > 0 || s.get('L:EMB120_FLP_OVR_ON', 'bool') > 0 || flapBit(s) > 0], FLP_DIS: ['DISAGREE-|MENT', Y, (s) => s.get('L:EMB120_FLP_DISAGREE', 'bool') > 0], BRK_LO: ['OUTBOARD', G, (s) => brk(s, 'LEFT', 'O')], BRK_LI: ['INBOARD', G, (s) => brk(s, 'LEFT', 'I')], BRK_RI: ['INBOARD', G, (s) => brk(s, 'RIGHT', 'I')], BRK_RO: ['OUTBOARD', G, (s) => brk(s, 'RIGHT', 'O')], PARK_LP: ['LOW|PRESS', Y, (s) => is(s, 'L:EMB120_HYD_READY') && s.get('L:EMB120_BRK_ACC_PSI', 'number') < 1500], ASK_O: ['INOP', Y, (s) => !antiskid(s, 'O') && gearLever(s)], ASK_I: ['INOP', Y, (s) => !antiskid(s, 'I') && gearLever(s)], ICE_INOP: ['INOP', Y, (s) => held(s, 'ICETEST', 3) || is(s, 'L:EMB120_ICE_DET_FAIL')] }, tag(hyd(1), (k) => `HY1_${k}`)), tag(hyd(2), (k) => `HY2_${k}`)), { LE0: boot('L STAB|OUTBD'), LE1: boot('L STAB|INBD'), LE2: boot('R STAB|INBD'), LE3: boot('R STAB|OUTBD'), LE4: ['NORMAL', G, (s) => (sw(s, 'LETMR') !== 1 && boots(s))], LE5: boot('VERTICAL|FIN'), LE6: boot('L WING|OUTBD'), LE7: boot('L WING|MIDDLE'), LE8: boot('L WING|INBD'), LE9: boot('R WING|INBD'), LE10: boot('R WING|MIDDLE'), LE11: boot('R WING|OUTBD'), PRP_L: ['LEFT|INOP', Y, (s) => is(s, 'L:EMB120_PROP1_DEICE_FAIL') || is(s, 'L:EMB120_PROP_ICE_OIL_1')], PRP_R: ['RIGHT|INOP', Y, (s) => is(s, 'L:EMB120_PROP2_DEICE_FAIL') || is(s, 'L:EMB120_PROP_ICE_OIL_2')], PRP_N: ['NORMAL', G, (s) => (sw(s, 'PRTMR') !== 1 && ENG.some((i) => is(s, `GENERAL ENG COMBUSTION:${i}`)))], INL_N1: ['NORMAL', G, (s) => (sw(s, 'INL1') > 0 && nh(s, 1) >= 80)], INL_N2: ['NORMAL', G, (s) => (sw(s, 'INL2') > 0 && nh(s, 2) >= 80)], INL_F1: ['INOP', Y, (s) => (sw(s, 'INL1') > 0 && nh(s, 1) < 80 && is(s, 'GENERAL ENG COMBUSTION:1')) || failing(s, 'INLET', 1)], INL_F2: ['INOP', Y, (s) => (sw(s, 'INL2') > 0 && nh(s, 2) < 80 && is(s, 'GENERAL ENG COMBUSTION:2')) || failing(s, 'INLET', 2)], MON: ['INOP', Y, (s) => held(s, 'MON', 4) || (!held(s, 'MON', 7) && failing(s, 'MONITOR'))], TAT: off('TAT'), PIT1: off('PIT1'), PIT2: off('PIT2'), PITX: off('PITX'), SLIP: off('SLIP'), AOA1: off('AOA1'), AOA2: off('AOA2'), WS_ON1: ['ON', G, (s) => sw(s, 'WSH1') > 0], WS_ON2: ['ON', G, (s) => sw(s, 'WSH2') > 0], WS_F1: ['INOP', Y, (s) => held(s, 'WSTL', 3) || s.get('L:EMB120_WSH_FAIL_1', 'bool') > 0], WS_F2: ['INOP', Y, (s) => held(s, 'WSTR', 3) || s.get('L:EMB120_WSH_FAIL_2', 'bool') > 0] }), tag(air$1(1), (k) => `${k}1`)), tag(air$1(2), (k) => `${k}2`)), { XBLD: ['OPEN', W, (s) => sw(s, 'XBLD') > 0] });
    for (const id in DARK) {
        const [t, c, lit] = TABLE[id], out = DARK[id];
        TABLE[id] = [t, c, lit && ((s) => !cb(s, ...out) && lit(s))];
    } // indication breaker out: dark
    for (const id in TABLE)
        if (/^(LE\d+|PRP_[LRN]|INL_[NF]\d|TAT|PIT.|SLIP|AOA\d|WS_(ON|F)\d)$/.test(id))
            TABLE[id] = mon(TABLE[id]);
    const RULES = TABLE; // complete: checked by tools/test-overhead.mjs
    function ign(s, i) { const p = s.get(`TURB ENG IGNITION SWITCH EX1:${i}`, 'enum'); return !cb(s, `D${11 + i}`) && (failing(s, 'IGNITION', i) || p === 2 || (p === 1 && is(s, `GENERAL ENG STARTER:${i}`) && nh(s, i) < 50)); }

    const sides = (f) => [...f(1, 'esquerdo', 'left'), ...f(2, 'direito', 'right')];
    const grade = (v, ok, warn) => (v >= ok[0] && v <= ok[1] ? 'ok' : v >= warn[0] && v <= warn[1] ? 'warn' : 'bad');
    /** What the tabs share: the variables and the pieces drawn from them. */
    class Reader {
        constructor(a) {
            this.a = a;
            this.t = this.a.t;
            this.n = this.a.n;
            this.w = this.a.w;
            this.get = (x, unit = 'number') => this.a.sim.get(x, unit);
            this.on = (x) => this.get(x, 'bool') > 0;
            this.L = (x) => this.get('L:EMB120_' + x);
            this.sw = (x) => this.L('SW_' + x);
            this.volts = (i) => this.L('ELEC_V_' + i);
            this.lit = (id) => { var _a, _b; return Boolean((_b = (_a = RULES[id])[2]) === null || _b === void 0 ? void 0 : _b.call(_a, this.a.sim)); };
            this.open = (v) => (v ? this.t('Aberta', 'Open') : this.t('Fechada', 'Closed'));
            this.running = (v) => (v ? this.t('Ligada', 'On') : this.t('Desligada', 'Off'));
            this.bar = (name, v, max, unit, c, d = 0) => h('div.gauge', null, h('span.dim', null, name), h('div.track', null, h('div', { class: 'fill ' + c, style: `width:${Math.max(0, Math.min(100, (v / max) * 100)).toFixed(0)}%` })), h('span.mono', { class: c === 'ok' ? undefined : c === 'warn' ? 'warnt' : 'badt' }, `${this.n(v, d)} ${unit}`));
            /** A box of a diagram: solid green when it works, dashed grey when it does not. */
            this.node = (x, y, wd, name, state, sub) => [box(x, y, wd, 52, 'bus ' + (state === true ? 'green' : state === false ? 'grey' : state), { rx: 6 }), tx(x + wd / 2, y + (sub === undefined ? 32 : 22), name, '', 'middle', 17), ...(sub === undefined ? [] : [tx(x + wd / 2, y + 43, sub, 'dimt', 'middle', 16)])];
            this.wire = (d, live) => p(d, live ? 's-ok' : 's-muted dash2');
            this.onOff = (v) => (v ? this.t('Ligado', 'On') : this.t('Desligado', 'Off'));
            this.perGal = () => this.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7;
            /** Pounds in the left and right wing. */
            this.tanks = () => [1, 2].map((i) => this.get(`FUELSYSTEM TANK QUANTITY:${i}`, 'gallons') * this.perGal());
            this.pic = (...kids) => svg('0 0 760 500', { class: 'elec' }, kids);
        }
    }
    function engines(r) {
        const { t, a } = r;
        const one = (i) => {
            const run = a.live.run[i - 1], idle = (c) => (run ? c : 'ok'), g = (x, u) => r.get(`${x}:${i}`, u), q = a.torque(i), t6 = g('TURB ENG ITT', 'celsius'), nh = g('TURB ENG N1', 'percent'), np = g('PROP RPM', 'rpm') / 13, op = g('GENERAL ENG OIL PRESSURE', 'psi'), ot = g('GENERAL ENG OIL TEMPERATURE', 'celsius');
            return cardC('half' + (i === 2 ? ' l' : ''), i === 1 ? t('Motor esquerdo', 'Left engine') : t('Motor direito', 'Right engine'), h('span', { class: run ? 'okt' : 'dim' }, run ? t('funcionando', 'running') : t('parado', 'stopped')), r.bar('Torque', q, 120, '%', grade(q, [-9, 100], [100, 110])), r.bar('T6', t6, 1000, '\u00b0C', idle(grade(t6, [-99, 800], [800, 816]))), r.bar('NH', nh, 110, '%', grade(nh, [0, 100], [100, 100])), r.bar('Np', np, 110, '%', grade(np, [0, 100.5], [100, 101])), r.bar(t('\u00d3leo, pr.', 'Oil pr.'), op, 100, 'psi', idle(grade(op, [55, 65], [40, 70]))), r.bar(t('\u00d3leo, temp.', 'Oil temp.'), ot, 140, '\u00b0C', idle(grade(ot, [45, 100], [-40, 115]))), h('div.gap', null), row(t('Consumo', 'Fuel flow'), `${a.w(g('TURB ENG FUEL FLOW PPH', 'pounds per hour'))}/h`), row('EEC', r.lit(i === 1 ? 'EEC1' : 'EEC2') ? t('Manual', 'Manual') : t('Autom\u00e1tico', 'Automatic')), row(t('Igni\u00e7\u00e3o', 'Ignition'), r.running(r.lit(i === 1 ? 'IGN1' : 'IGN2'))), row(t('Embandeiramento autom\u00e1tico', 'Autofeather'), r.lit('AFTHR') ? t('Armado', 'Armed') : t('Desarmado', 'Not armed')));
        };
        return [h('div.cols.grow', null, one(1), one(2))];
    }
    function electrics(r) {
        const { t, n, volts: V, sw } = r, emg = r.L('ELEC_EMERG') > 0, ext = r.on('EXTERNAL POWER ON:1'), apu = !r.lit('APU_GEN') && r.L('APU_MASTER') > 0, bat = r.on('ELECTRICAL MASTER BATTERY:1'), gen = [!r.lit('GEN1'), !r.lit('GEN2')], aux = [!r.lit('AUXG1'), !r.lit('AUXG2')];
        const bus = (x, y, wd, name, i, warn = false) => r.node(x, y, wd, name, warn ? 'amber' : V(i) > 18, V(i) > 18 ? `${n(V(i), 1)} V` : '0 V');
        return [cardC('grow', t('Quem alimenta quem', 'What feeds what'), emg ? h('span.tag.warn', null, t('Modo de emerg\u00eancia', 'Emergency mode')) : null, r.pic(r.wire('M85 62V150', gen[0]), r.wire('M675 62V150', gen[1]), r.wire('M235 62V150', aux[0]), r.wire('M525 62V106H275V150', aux[1]), r.wire('M85 202V276H300', V(2) > 18 && sw('TIE1') > 0 && !emg), r.wire('M675 202V276H460', V(3) > 18 && sw('TIE2') > 0 && !emg), r.wire('M380 202V250', ext || apu), r.wire('M380 302V370', bat && !emg), r.wire('M200 176H184V396H160', V(5) > 18), r.wire('M675 202V370', V(3) > 18 && !emg), r.wire('M450 396H600', emg), r.node(10, 10, 150, 'GEN 1', gen[0]), r.node(180, 10, 110, 'AUX 1', aux[0]), r.node(470, 10, 110, 'AUX 2', aux[1]), r.node(600, 10, 150, 'GEN 2', gen[1]), bus(10, 150, 150, 'DC 1', 2), r.node(200, 150, 110, t('Auxiliar', 'Auxiliary'), V(5) > 18), r.node(325, 150, 110, ext ? t('Externa', 'External') : 'APU', ext || apu), bus(600, 150, 150, 'DC 2', 3), bus(300, 250, 160, 'Central', 1), bus(10, 370, 150, 'DC 3', 4), r.node(310, 370, 140, t('Bateria', 'Battery'), bat, `${n(r.get('ELECTRICAL BATTERY VOLTAGE:1', 'volts'), 1)} V`), bus(600, 370, 150, t('Emerg\u00eancia 1, 2', 'Emergency 1, 2'), 6, emg), tx(10, 476, t('Verde: com energia. Cinza: fora. \u00c2mbar: em emerg\u00eancia.', 'Green: powered. Grey: off. Amber: in emergency.'), 'dimt', 'start', 16)))];
    }
    function electricFigures(r) {
        const { t, n, volts: V } = r, amps = (i) => (r.lit(i === 1 ? 'GEN1' : 'GEN2') ? t('Fora', 'Off line') : `${n(r.get(`ELECTRICAL GENALT BUS VOLTAGE:${i}`, 'volts'), 1)} V, ${n(r.get(`ELECTRICAL GENALT BUS AMPS:${i}`, 'amperes'))} A`);
        return [row(t('Gerador 1', 'Generator 1'), amps(1)), row(t('Gerador 2', 'Generator 2'), amps(2)), row(t('Corrente da bateria', 'Battery current'), `${n(Math.abs(r.get('ELECTRICAL BATTERY LOAD:1', 'amperes')))} A`), row(t('Temperatura da bateria', 'Battery temperature'), `${n(r.L('BATT_TEMP'))} \u00b0C`), row(t('Corrente alternada', 'AC buses'), V(10) > 18 ? t('Todas', 'All') : V(11) > 18 ? t('S\u00f3 emerg\u00eancia', 'Emergency only') : t('Sem energia', 'No power'))];
    }
    function apu(r) {
        const { t, n } = r, rpm = r.get('APU PCT RPM', 'percent'), egt = r.L('APU_EGT'), master = r.L('APU_MASTER') > 0, ready = r.L('APU_READY') > 0;
        return [cardC('grow', 'APU', h('span', { class: ready ? 'okt' : 'dim' }, ready ? t('Pronta para carga', 'Ready for load') : master ? t('Partindo ou parando', 'Starting or stopping') : t('Desligada', 'Off')), r.bar(t('Rota\u00e7\u00e3o', 'Speed'), rpm, 120, '%', rpm < 1 ? 'ok' : grade(rpm, [0, 104], [104, 110])), r.bar('EGT', egt, 900, '\u00b0C', grade(egt, [-99, 680], [680, 732])), h('div.gap', null), row(t('Chave geral', 'Master switch'), r.running(master)), row(t('Gerador', 'Generator'), master && !r.lit('APU_GEN') ? t('Na barra Central', 'On the Central bus') : t('Fora', 'Off line')), row(t('Sangria', 'Bleed'), r.open(master && !r.lit('APU_BLD'))), row(t('V\u00e1lvula de combust\u00edvel', 'Fuel valve'), r.open(master && r.sw('APUSOV') === 0)), row(t('Detec\u00e7\u00e3o de fogo', 'Fire detection'), r.lit('APU_DET') ? t('Inoperante', 'Inoperative') : t('Funcionando', 'Working')), row(t('Garrafa do extintor', 'Extinguisher bottle'), r.lit('APU_BTL') ? t('Usada', 'Used') : t('Cheia', 'Full')), h('span.grow', null), small(t('Aceita carga {0} s depois de passar de 95 %. No solo, desliga sozinha com fogo, \u00f3leo baixo ou EGT acima de 732 \u00b0C.', 'Takes load {0} s after 95 %. On the ground it shuts itself down for fire, low oil or an EGT over 732 \u00b0C.', n(4))))];
    }
    function fuel(r) {
        const { t, n, w, a } = r, per = r.perGal(), q = r.tanks(), psi = [r.L('FUEL_PSI_1'), r.L('FUEL_PSI_2')], x = r.lit('XFEED');
        const tank = (i, x0) => { const f = Math.min(1, q[i] / (441 * per)); return [box(x0, 330, 250, 100, 'bus ' + (q[i] < 220 ? 'amber' : 'green'), { rx: 8 }), box(x0 + 4, 334 + 92 * (1 - f), 242, 92 * f, 'f-accent half'), tx(x0 + 125, 388, w(q[i]), 'bold', 'middle', 24), tx(x0 + 125, 458, i ? t('Tanque direito', 'Right tank') : t('Tanque esquerdo', 'Left tank'), 'dimt', 'middle', 17)]; };
        const pumps = [['PMP_LF', 10, t('Bomba diant.', 'Front pump')], ['PMP_LR', 145, t('Bomba tras.', 'Rear pump')], ['PMP_RR', 500, t('Bomba tras.', 'Rear pump')], ['PMP_RF', 635, t('Bomba diant.', 'Front pump')]];
        return [cardC('grow', t('Do tanque ao motor', 'From tank to engine'), null, r.pic([0, 1].map((i) => { const c = i ? 625 : 135; return [r.wire(`M${c} 330V62`, psi[i] >= 9), r.node(c - 85, 10, 170, i ? t('Motor direito', 'Right engine') : t('Motor esquerdo', 'Left engine'), a.live.run[i], `${n(psi[i])} psi`)]; }), r.wire('M135 130H625', x), r.node(310, 104, 140, t('Alim. cruzada', 'Crossfeed'), x, r.open(x)), pumps.map(([id, px, name]) => r.node(px, 220, 116, name, r.lit(id), r.running(r.lit(id)))), tank(0, 10), tank(1, 500)))];
    }
    function fuelFigures(r) {
        const { t, w, a } = r, q = r.tanks(), flow = a.flow(), hrs = flow > 50 ? (q[0] + q[1]) / flow : NaN, diff = Math.abs(q[0] - q[1]);
        return [row(t('Total', 'Total'), w(q[0] + q[1])), row(t('Consumo', 'Fuel flow'), `${w(flow)}/h`), row(t('Autonomia assim', 'Endurance as now'), isFinite(hrs) ? a.hm(hrs * 3600) : '---'), row(t('Entre os tanques', 'Tank difference'), h('span', { class: diff > lbOf(200) ? 'warnt' : undefined }, w(diff)))];
    }
    function hydraulics(r) {
        const { t, n, a } = r, run = a.live.run.some(Boolean);
        const one = (i) => {
            var _a;
            const g = i === 1, psi = r.L(g ? 'HYD_GRN_PSI' : 'HYD_BLU_PSI'), main = r.L(g ? 'HYD_GRN_MAIN' : 'HYD_BLU_MAIN') > 0, el = r.L(g ? 'HYD_GRN_ELEC' : 'HYD_BLU_ELEC') > 0, res = r.get(`HYDRAULIC RESERVOIR PERCENT:${i}`, 'percent'), known = res > 0 || r.L('HYD_RES_SIM') > 0, mode = (_a = [t('Desligada', 'Off'), t('Autom\u00e1tica', 'Automatic'), t('Ligada', 'On')][r.sw(`HYD${i}`)]) !== null && _a !== void 0 ? _a : '---', live = psi > 1500;
            return cardC('half' + (g ? '' : ' l'), g ? t('Sistema verde', 'Green system') : t('Sistema azul', 'Blue system'), h('span', { class: live ? 'okt' : run ? 'warnt' : 'dim' }, live ? t('com press\u00e3o', 'pressurised') : t('sem press\u00e3o', 'no pressure')), r.bar(t('Press\u00e3o', 'Pressure'), psi, 4000, 'psi', run ? grade(psi, [2700, 3100], [1000, 3800]) : 'ok'), known ? r.bar(t('Reservat\u00f3rio', 'Reservoir'), res, 100, '%', res < 18.6 ? 'warn' : 'ok') : null, svg('0 0 360 210', { class: 'elec' }, r.wire('M90 62V120H180V150', main), r.wire('M270 62V120H180V150', el), r.node(10, 10, 160, t('Bomba do motor', 'Engine pump'), main, r.running(main)), r.node(190, 10, 160, t('Bomba el\u00e9trica', 'Electric pump'), el, r.running(el)), r.node(100, 150, 160, t('Linha', 'Line'), live, `${n(psi)} psi`)), row(t('Chave da bomba el\u00e9trica', 'Electric pump switch'), mode), row(t('Leme', 'Rudder'), r.lit(g ? 'RUD_G' : 'RUD_B') ? t('Sem for\u00e7a', 'No power') : t('Com for\u00e7a', 'Powered')), row('Flap', g ? t('Externo e nacele', 'Outboard and nacelle') : t('Interno e nacele', 'Inboard and nacelle')), row(g ? t('Porta da frente', 'Forward door') : t('Freio de estacionamento', 'Parking brake'), live ? t('Com for\u00e7a', 'Powered') : t('Sem for\u00e7a', 'No power')));
        };
        return [h('div.cols.grow', null, one(1), one(2)), small(t('Em autom\u00e1tico, a bomba el\u00e9trica entra quando a press\u00e3o cai abaixo de 1.500 psi.', 'In automatic, the electric pump starts when the pressure falls below 1,500 psi.'))];
    }
    function air(r) {
        const { t, n } = r, bl = [!r.lit('BCL1'), !r.lit('BCL2')], feed = [bl[0] && r.a.live.run[0], bl[1] && r.a.live.run[1]], x = r.lit('XBLD'), ab = r.L('APU_READY') > 0 && !r.lit('APU_BLD'), left = feed[0] || ab || (x && feed[1]), right = feed[1] || (x && (feed[0] || ab)), pack = [1, 2].map((i) => r.sw(`PACK${i}`) > 0 && !r.lit(i === 1 ? 'PACK1' : 'PACK2')), alt = r.L('CAB_ALT');
        return [cardC('grow', t('Do motor \u00e0 cabine', 'From engine to cabin'), null, r.pic([0, 1].map((i) => { const c = i ? 625 : 135; return [r.wire(`M${c} 62V110`, feed[i]), r.wire(`M${c} 162V270`, i ? right : left), r.wire(`M${c} 322V400H${i ? 470 : 290}`, pack[i]), r.node(c - 85, 10, 170, i ? t('Motor direito', 'Right engine') : t('Motor esquerdo', 'Left engine'), r.a.live.run[i]), r.node(c - 85, 110, 170, t('Sangria', 'Bleed'), bl[i], r.open(bl[i])), r.node(c - 85, 270, 170, i ? t('Ar-condicionado 2', 'Pack 2') : t('Ar-condicionado 1', 'Pack 1'), pack[i], pack[i] ? t('Ligado', 'On') : t('Parado', 'Stopped'))]; }), r.wire('M135 216H625', x && (left || right)), r.node(300, 190, 160, t('Liga\u00e7\u00e3o cruzada', 'Crossbleed'), x, r.open(x)), r.wire('M380 62V86H240V216H135', ab), r.node(310, 10, 140, 'APU', ab, r.open(ab)), r.node(290, 374, 180, t('Cabine', 'Cabin'), pack[0] || pack[1], `${n(Math.round(alt / 10) * 10)} ft`)))];
    }
    function airFigures(r) {
        var _a;
        const { t, n } = r, diff = r.get('PRESSURIZATION PRESSURE DIFFERENTIAL', 'psi'), alt = r.L('CAB_ALT'), mode = (_a = [t('Autom\u00e1tico', 'Automatic'), t('Manual', 'Manual'), t('Aliviando', 'Dump')][r.sw('PRSYS')]) !== null && _a !== void 0 ? _a : '---';
        return [row(t('Altitude da cabine', 'Cabin altitude'), h('span', { class: alt > 10000 ? 'badt' : undefined }, `${n(Math.round(alt / 10) * 10)} ft`)), row(t('Subida da cabine', 'Cabin rate'), `${n(Math.round(r.get('PRESSURIZATION CABIN ALTITUDE RATE', 'feet per minute') / 10) * 10)} ft/min`), row(t('Diferen\u00e7a de press\u00e3o', 'Pressure difference'), h('span', { class: diff > 7.2 ? 'warnt' : undefined }, `${n(diff, 1)} / ${n(7, 1)} psi`)), row(t('Controle', 'Control'), mode)];
    }
    function ice$1(r) {
        const { t, n } = r, on = r.sw('LETMR') !== 1, stage = r.L('BOOT_STAGE'), full = r.lit('LE4'), prop = r.sw('PRTMR') !== 1, step = r.L('PROP_ICE_STEP'), pct = r.get('STRUCTURAL ICE PCT', 'percent'), tat = r.get('TOTAL AIR TEMPERATURE', 'celsius'), probes = ['PIT1', 'PIT2', 'PITX', 'SLIP', 'AOA1', 'AOA2', 'TAT'].filter((k) => r.sw(k) > 0).length;
        // leading edges in the order they inflate: outer wings, middle wings, inner wings with the inner tailplane, outer tailplane with the fin
        const BOOT = [[1, 'M22 312L80 303M438 312L380 303'], [2, 'M88 301L140 293M372 301L320 293'], [3, 'M148 292L205 283M312 292L255 283M224 524L198 531M236 524L262 531'], [4, 'M192 532L160 540M268 532L300 540M230 500V518']], both = r.sw('WSH1') + r.sw('WSH2');
        const seen = (v, off) => (v ? t('Ligado', 'On') : off), no = t('Desligado', 'Off'), inl = (i) => (r.sw(`INL${i}`) <= 0 ? no : r.lit(i === 1 ? 'INL_N1' : 'INL_N2') ? t('Normal', 'Normal') : t('Sem ar bastante', 'Not enough air'));
        return [h('div.cols.grow', null, cardC('grow', t('Onde est\u00e1 degelando agora', 'What is deicing now'), null, svg('10 80 440 490', { class: 'elec' }, h('path', { class: 'plane', d: 'M208 282L22 312V336L208 350ZM252 282L438 312V336L252 350ZM118 236q14 -26 28 0V372q-14 26 -28 0ZM314 236q14 -26 28 0V372q-14 26 -28 0ZM230 522L302 540V562L230 556L158 562V540Z' }), h('path', { class: 'plane', d: 'M230 90C246 90 254 128 254 160V430C254 480 240 530 234 556H226C220 530 206 480 206 430V160C206 128 214 90 230 90Z' }), BOOT.map(([k, d]) => p(d, stage === k ? 's-mag thick' : on && full ? 's-ok thick' : 's-muted thick')), p('M88 232H176', prop && (step === 1 || step === 3) ? 's-mag thick' : prop ? 's-ok thick' : 's-muted thick'), p('M284 232H372', prop && (step === 2 || step === 4) ? 's-mag thick' : prop ? 's-ok thick' : 's-muted thick'), p('M215 140Q230 122 245 140', both > 0 ? 's-ok thick' : 's-muted thick'))), cardC('w330', t('Chaves', 'Switches'), null, row(t('Botas das asas', 'Wing boots'), on ? (r.sw('LEHVY') > 0 ? t('Gelo forte', 'Heavy') : t('Gelo leve', 'Light')) : no), row(t('H\u00e9lices', 'Propellers'), prop ? (r.sw('PRCOLD') > 0 ? t('Frio', 'Cold') : t('Normal', 'Normal')) : no), row(t('Entrada motor esq.', 'Left inlet'), inl(1)), row(t('Entrada motor dir.', 'Right inlet'), inl(2)), row(t('Para-brisas', 'Windshields'), both > 1 ? t('Os dois', 'Both') : seen(both > 0, no)), row(t('Sondas aquecidas', 'Heated probes'), t('{0} de 7', '{0} of 7', probes)), row(t('Detector', 'Detector'), r.L('ICE_COND') > 0 ? t('Gelo', 'Ice') : t('Sem gelo', 'No ice')), row(t('Gelo na estrutura', 'Ice on the airframe'), `${n(pct)} %`), row(t('Temperatura total', 'Total temperature'), `${n(tat)} \u00b0C`))),
            small(t('Verde: ligado. Rosa: inflando ou aquecendo agora. Cinza: desligado.', 'Green: on. Pink: inflating or heating now. Grey: off.'))];
    }
    function gear(r) {
        const { t, n } = r, leg = (k) => r.get(`GEAR ${k} POSITION`, 'percent'), say = (v) => (v > 99 ? t('Embaixo', 'Down') : v < 1 ? t('Recolhido', 'Up') : t('Em movimento', 'Moving')), st = (v) => (v > 99 ? 'green' : v < 1 ? 'grey' : 'amber'), down = gearLever(r.a.sim), L = leg('LEFT'), C = leg('CENTER'), R = leg('RIGHT');
        const brake = (k) => r.get(`BRAKE ${k} POSITION`, 'percent'), park = r.on('BRAKE PARKING POSITION'), skid = (k) => r.onOff(r.sw(k) > 0);
        return [cardC('grow', t('Trem de pouso', 'Landing gear'), h('span.dim', null, down ? t('Alavanca embaixo', 'Lever down') : t('Alavanca em cima', 'Lever up')), svg('0 0 760 300', { class: 'elec' }, r.wire('M380 72V150H150V200', L > 99), r.wire('M380 72V150H610V200', R > 99), r.node(290, 20, 180, t('Nariz', 'Nose'), st(C), say(C)), r.node(60, 200, 180, t('Esquerdo', 'Left'), st(L), say(L)), r.node(520, 200, 180, t('Direito', 'Right'), st(R), say(R)))),
            h('div.cols', null, cardC('half', t('Freios', 'Brakes'), null, r.bar(t('Esquerdo', 'Left'), brake('LEFT'), 100, '%', 'ok'), r.bar(t('Direito', 'Right'), brake('RIGHT'), 100, '%', 'ok'), row(t('Estacionamento', 'Parking'), park ? t('Puxado', 'Set') : t('Solto', 'Off'))), cardC('half l', t('Limites e antiderrapante', 'Limits and anti-skid'), null, row(t('Antiderrapante externo', 'Outboard anti-skid'), skid('ASK_O')), row(t('Antiderrapante interno', 'Inboard anti-skid'), skid('ASK_I')), row(t('M\u00e1xima com trem', 'Highest speed, gear'), `${n(200)} kt`)))];
    }
    function controls(r) {
        var _a;
        const { t, n } = r, now = [r.L('FLP_O'), r.L('FLP_N'), r.L('FLP_I')], idx = r.get('FLAPS HANDLE INDEX'), want = (_a = [0, 15, 25, 45][Math.round(idx)]) !== null && _a !== void 0 ? _a : 0, vfe = { 15: 200, 25: 150, 45: 135 }, trim = (k) => r.get(`${k} TRIM PCT`, 'percent');
        const flap = (name, v) => r.bar(name, v, 45, '\u00b0', Math.abs(v - want) > 1 ? 'warn' : 'ok'), tr = (name, v, neg, pos) => h('div.gauge', null, h('span.dim', null, name), h('div.track', null, h('div.mid', { style: `left:${(50 + Math.max(-48, Math.min(48, v / 2))).toFixed(0)}%` })), h('span.mono', null, Math.abs(v) < 0.5 ? '0 %' : `${n(Math.abs(v))} % ${v < 0 ? neg : pos}`));
        return [cardC('', 'Flap', h('span.dim', null, vfe[want] ? t('Alavanca em {0}\u00b0, at\u00e9 {1} kt', 'Lever at {0}\u00b0, {1} kt at most', want, vfe[want]) : t('Alavanca em {0}\u00b0', 'Lever at {0}\u00b0', want)), flap(t('Externo', 'Outboard'), now[0]), flap(t('Nacele', 'Nacelle'), now[1]), flap(t('Interno', 'Inboard'), now[2])),
            cardC('', t('Compensadores', 'Trims'), null, tr(t('Profundor', 'Elevator'), trim('ELEVATOR'), t('picar', 'down'), t('cabrar', 'up')), tr(t('Aileron', 'Aileron'), trim('AILERON'), t('esq.', 'left'), t('dir.', 'right')), tr(t('Leme', 'Rudder'), trim('RUDDER'), t('esq.', 'left'), t('dir.', 'right'))),
            cardC('grow', t('Estado', 'State'), null, h('div.cols', null, h('div.half', null, row(t('Trava de rajada', 'Gust lock'), h('span', { class: r.L('GUST_LOCK') > 0 ? 'warnt' : undefined }, r.L('GUST_LOCK') > 0 ? t('Travada', 'Locked') : t('Solta', 'Free'))), row(t('Piloto autom\u00e1tico', 'Autopilot'), r.onOff(r.on('AUTOPILOT MASTER'))), row('Yaw damper', r.onOff(r.on('AUTOPILOT YAW DAMPER')))), h('div.half.l', null, row(t('Aviso de estol', 'Stall warning'), [1, 2].every((i) => r.sw(`STLS${i}`) <= 0) ? t('Os dois ligados', 'Both on') : t('Desligado', 'Off')), row(t('Ailerons', 'Ailerons'), r.L('AIL_DISC') > 0 ? t('Separados', 'Disconnected') : t('Juntos', 'Joined')), row(t('Profundores', 'Elevators'), r.L('ELEV_DISC') > 0 ? t('Separados', 'Disconnected') : t('Juntos', 'Joined')))))];
    }
    const TABS = [
        { id: 'eng', pt: 'Motores', en: 'Engines', table: 'eng', draw: engines, watch: sides((i, pt, en) => [[`EEC${i}`, `EEC ${pt} em manual`, `${en} EEC in manual`]]) },
        { id: 'elec', pt: 'El\u00e9trico', en: 'Electrics', table: 'bus', draw: electrics, side: electricFigures, watch: [['GEN1', 'Gerador 1 fora', 'Generator 1 off'], ['GEN2', 'Gerador 2 fora', 'Generator 2 off'], ['AUXG1', 'Gerador auxiliar 1 fora', 'Aux generator 1 off'], ['AUXG2', 'Gerador auxiliar 2 fora', 'Aux generator 2 off'], ['BATT', 'Bateria fora', 'Battery off'], ['CBUS', 'Barra Central sem energia', 'Central bus dead'], ['BUS1', 'Barra DC 1 sem energia', 'DC bus 1 dead'], ['BUS2', 'Barra DC 2 sem energia', 'DC bus 2 dead'], ['EMBUS', 'Emerg\u00eancia sem energia', 'Emergency bus dead'], ['XFER', 'Emerg\u00eancia s\u00f3 na bateria', 'Emergency on battery only'], ['INV1', 'Inversor 1 parado', 'Inverter 1 off'], ['INV2', 'Inversor 2 parado', 'Inverter 2 off']] },
        { id: 'apu', pt: 'APU', en: 'APU', table: 'sta', draw: apu, watch: [['APU_FIRE', 'Fogo na APU', 'APU fire'], ['APU_DUCT', 'Vazamento de ar quente', 'Hot air leak'], ['APU_OIL', '\u00d3leo com press\u00e3o baixa', 'Low oil pressure'], ['APU_FUEL', 'Combust\u00edvel com press\u00e3o baixa', 'Low fuel pressure'], ['APU_GEN', 'Gerador fora', 'Generator off'], ['APU_DET', 'Detector de fogo parado', 'Fire detector off'], ['APU_BTL', 'Extintor usado', 'Bottle used']] },
        { id: 'fuel', pt: 'Combust\u00edvel', en: 'Fuel', table: 'stk', draw: fuel, side: fuelFigures, watch: sides((i, pt, en) => [[`FPRS${i}`, `Press\u00e3o baixa, motor ${pt}`, `Low pressure, ${en} engine`], [`FILT${i}`, `Filtro sujo, motor ${pt}`, `Filter blocked, ${en} engine`], [`FTMP${i}`, `Combust\u00edvel frio, ${pt}`, `Cold fuel, ${en}`]]) },
        { id: 'hyd', pt: 'Hidr\u00e1ulico', en: 'Hydraulics', table: 'eng', draw: hydraulics, watch: [[1, 'verde', 'green'], [2, 'azul', 'blue']].reduce((o, [i, pt, en]) => [...o, [`HY${i}_MP`, `Bomba do motor, ${pt}`, `Engine pump, ${en}`], [`HY${i}_LP`, `Reservat\u00f3rio sem ar, ${pt}`, `No reservoir air, ${en}`], [`HY${i}_LL`, `N\u00edvel baixo, ${pt}`, `Low level, ${en}`], [`HY${i}_OH`, `Fluido quente, ${pt}`, `Hot fluid, ${en}`], [`HY${i}_FL`, `Filtro sujo, ${pt}`, `Filter blocked, ${en}`]], []) },
        { id: 'air', pt: 'Ar e cabine', en: 'Air, cabin', table: 'prs', draw: air, side: airFigures, watch: sides((i, pt, en) => [[`DLK${i}`, `Vazamento de ar, ${pt}`, `Air leak, ${en}`], [`BOH${i}`, `Sangria quente, ${pt}`, `Bleed too hot, ${en}`], [`PACK${i}`, `Ar-condicionado ${i} parado`, `Pack ${i} failed`], [`DOH${i}`, `Duto quente, ${pt}`, `Duct too hot, ${en}`]]) },
        { id: 'ice', pt: 'Gelo', en: 'Ice', table: 'ice', draw: ice$1, watch: [['ICE_INOP', 'Detector de gelo parado', 'Ice detector off'], ['PRP_L', 'H\u00e9lice esquerda sem degelo', 'Left propeller not deicing'], ['PRP_R', 'H\u00e9lice direita sem degelo', 'Right propeller not deicing'], ['LE6', 'Botas sem ar bastante', 'Boots short of air'], ['INL_F1', 'Entrada esquerda sem ar', 'Left inlet short of air'], ['INL_F2', 'Entrada direita sem ar', 'Right inlet short of air'], ['WS_F1', 'Para-brisa esquerdo parado', 'Left windshield failed'], ['WS_F2', 'Para-brisa direito parado', 'Right windshield failed'], ['PIT1', 'Pitot 1 sem aquecimento', 'Pitot 1 not heated'], ['PIT2', 'Pitot 2 sem aquecimento', 'Pitot 2 not heated']] },
        { id: 'gear', pt: 'Trem', en: 'Gear', table: 'sta', draw: gear, watch: [['ASK_O', 'Antiderrapante externo desligado', 'Outboard anti-skid off'], ['ASK_I', 'Antiderrapante interno desligado', 'Inboard anti-skid off'], ['PARK_LP', 'Freio de estacionamento sem press\u00e3o', 'Parking brake without pressure'], ['DR_FWD', 'Porta da frente aberta', 'Forward door open'], ['DR_CRG', 'Bagageiro aberto', 'Hold open']] },
        { id: 'ctl', pt: 'Comandos', en: 'Controls', table: 'spd', draw: controls, watch: [['RUD_G', 'Leme, verde sem for\u00e7a', 'Rudder, green off'], ['RUD_B', 'Leme, azul sem for\u00e7a', 'Rudder, blue off'], ['RUD_OB', 'Leme com for\u00e7a demais', 'Rudder overboost'], ['FLP_ASY', 'Flap assim\u00e9trico', 'Flap asymmetry'], ['FLP_CTL', 'Falha no controle do flap', 'Flap control fault'], ['FLP_DIS', 'Flap fora do pedido', 'Flap disagreement']] },
    ];
    TABS.map((q) => q.id);
    const RED = RULES.APU_FIRE[1];
    /** The aircraft's systems as they are, one to a tab, with the lights of the overhead that belong to each. */
    function sys(a) {
        var _a;
        const { t } = a, r = new Reader(a), cur = (_a = TABS.find((q) => q.id === a.sysTab)) !== null && _a !== void 0 ? _a : TABS[0], lit = (q) => q.watch.filter(([id]) => r.lit(id)), busy = a.live.run.some(Boolean) || !a.live.ground;
        const mine = lit(cur), most = cur.side ? 5 : 11, quiet = !a.live.run.some(Boolean) && a.live.ground;
        return h('div.page', null, title(t('Sistemas', 'Systems'), cur.table ? btn(t('Abrir a tabela', 'Open the table'), () => { a.table = cur.table; a.go('tables'); }) : null), h('div.seg.tabs', null, TABS.map((q) => { const w = q.id === cur.id ? [] : lit(q), red = w.some(([id]) => RULES[id][1] === RED); return btn([red || (busy && w.length) ? h('i.dot', { class: red ? 'bad' : 'warn' }) : null, h('span', null, t(q.pt, q.en))], () => { a.sysTab = q.id; }, { on: q.id === cur.id }); })), h('div.cols.whole', { key: cur.id }, h('div.stack.grow', null, cur.draw(r)), h('div.stack.' + (cur.side ? 'w330' : 'w300'), null, cur.side ? card(null, null, cur.side(r)) : null, cardC('grow', t('Pede aten\u00e7\u00e3o', 'Needs attention'), null, mine.length ? mine.slice(0, most).map(([id, pt, en]) => h('div.lamp', null, h('i.dot', { class: RULES[id][1] === RED ? 'bad' : 'warn' }), h('span', null, t(pt, en)))) : h('p.okt', null, t('Nada neste sistema.', 'Nothing in this system.')), mine.length > most ? small(t('E mais {0}.', 'And {0} more.', mine.length - most)) : null, h('span.grow', null), quiet && mine.length ? small(t('Normal com os motores parados.', 'Normal with the engines stopped.')) : null))));
    }

    const grid = (head, lines, cls = '') => h('div.table', { class: cls || undefined }, h('div.tr.th', null, head.map((x) => h('span', null, x))), lines.map((l) => h('div.tr', { class: l.on ? 'on' : undefined }, l.c.map((x, i) => h('span', { class: i ? undefined : 'dim' }, x)))));
    const live = (a, id) => {
        const s = a.sim, two = (n, u) => [1, 2].map((i) => s.get(`${n}:${i}`, u));
        return id === 'trq' ? [a.torque(1), a.torque(2)] : id === 't6' ? two('TURB ENG ITT', 'celsius') : id === 'nh' ? two('TURB ENG N1', 'percent') : id === 'np' ? two('PROP RPM', 'rpm').map((v) => v / 13) : id === 'oilp' ? two('GENERAL ENG OIL PRESSURE', 'psi') : id === 'oilt' ? two('GENERAL ENG OIL TEMPERATURE', 'celsius')
            : id === 'hyd' ? [s.get('L:EMB120_HYD_GRN_PSI', 'number'), s.get('L:EMB120_HYD_BLU_PSI', 'number')] : id === 'apur' ? [s.get('APU PCT RPM', 'percent')] : [s.get('L:EMB120_APU_EGT', 'number')];
    };
    /** Limits as bars with their colours, and where the aircraft is now. */
    function limits(a) {
        const { t, n } = a;
        return card(t('Faixas dos instrumentos', 'Instrument ranges'), h('span.dim', null, t('Os tri\u00e2ngulos mostram o avi\u00e3o agora', 'The pointers show the aircraft now')), DIALS.map((d) => {
            var _a;
            const X = (v) => 250 + ((Math.max(d.min, Math.min(d.max, v)) - d.min) / (d.max - d.min)) * 800, seen = [], marks = [];
            d.bands.forEach((b) => [b[0], b[1]].forEach((v) => { if (v !== d.min && v !== d.max && !seen.includes(v)) {
                seen.push(v);
            } }));
            seen.sort((x, y) => x - y);
            let last = -99;
            seen.forEach((v) => { const x = Math.max(X(v), last + 44); last = x; marks.push(tx(x, 52, n(v), '', 'middle', 16)); });
            return svg('0 0 1060 60', { class: 'dial' }, tx(0, 26, t(d.pt, d.en), 'bold', 'start', 18), tx(0, 48, d.unit + (d.notePt ? ', ' + t(d.notePt, (_a = d.noteEn) !== null && _a !== void 0 ? _a : '') : ''), 'dimt', 'start', 15), box(250, 14, 800, 18, 'f-panel2'), d.bands.map((b) => box(X(b[0]), 14, X(b[1]) - X(b[0]), 18, 'b-' + b[2])), marks, live(a, d.id).map((v) => p(`M${X(v).toFixed(0)} 13L${(X(v) - 7).toFixed(0)} 1H${(X(v) + 7).toFixed(0)}Z`, 'f-ink')));
        }));
    }
    function speeds(a) {
        const { t } = a;
        return h('div.cols.whole', null, h('div.stack.w330', null, card(t('M\u00e1ximas', 'Highest'), null, row(t('VMO, 8.000 ft e acima', 'VMO, 8,000 ft and up'), '272 kt'), row(t('VMO, abaixo de 8.000 ft', 'VMO, below 8,000 ft'), '250 kt'), row('MMO', a.n(0.52, 2)), row(t('Trem', 'Gear'), '200 kt'), row('Flap 15', '200 kt'), row('Flap 25', '150 kt'), row('Flap 45', '135 kt'), row(t('Turbul\u00eancia', 'Turbulence'), '175 kt')), cardC('grow', t('Manobra e subida', 'Manoeuvre and climb'), null, row('Flap 0', '160 kt'), row('Flap 15', '140 kt'), row('Flap 25', '130 kt'), row('Flap 45', '120 kt'), row(t('Subida, mar a FL200', 'Climb, sea level to FL200'), '170-155 kt'), row(t('Etapa curta e baixa', 'Short and low leg'), '190 kt'), row(t('AP com um motor', 'AP on one engine'), t('m\u00edn. 120 kt', 'min 120 kt')))), cardC('grow', t('Perfis de voo', 'Flight profiles'), null, grid(['', t('Dois motores', 'Two engines'), t('Um motor', 'One engine')], [
            { c: [t('Decolagem', 'Takeoff'), t('Flap 15, girar at\u00e9 7\u00b0, trem em cima subindo, flap 0 acima de V2 + 20', 'Flap 15, rotate to 7\u00b0, gear up climbing, flap 0 above V2 + 20'), t('V2, no m\u00e1ximo 12\u00b0, flap 0 a V2 + 20, subir na VFS com m\u00e1xima cont\u00ednua', 'V2, 12\u00b0 at most, flap 0 at V2 + 20, climb at VFS, max continuous')] },
            { c: [t('Espera e in\u00edcio', 'Hold and start'), t('160 kt, limpo', '160 kt, clean'), t('Igual', 'Same')] }, { c: [t('Intercepta\u00e7\u00e3o', 'Intercept'), t('Flap 15, 140 kt', 'Flap 15, 140 kt'), t('Igual', 'Same')] },
            { c: [t('Descida final', 'Final descent'), t('Trem e flap 25, 130 kt', 'Gear and flap 25, 130 kt'), t('Trem e flap 25, j\u00e1 \u00e9 o final', 'Gear and flap 25, the final setting')] }, { c: [t('Final', 'Final'), t('Flap 45 ou 25, VREF + vento', 'Flap 45 or 25, VREF + wind'), t('VREF de flap 25 + vento', 'Flap 25 VREF + wind')] },
            { c: [t('Circular', 'Circling'), t('Flap 15 e trem, 140 kt; flap 25 na final', 'Flap 15 and gear, 140 kt; flap 25 on final'), t('Flap 25, 130 kt', 'Flap 25, 130 kt')] }, { c: [t('Arremetida', 'Go-around'), t('Pot\u00eancia, flap 15, trem em cima, flap 0 a V2 + 20', 'Power, flap 15, gear up, flap 0 at V2 + 20'), t('Subir na velocidade de aproxima\u00e7\u00e3o, depois VFS', 'Climb at approach climb speed, then VFS')] }
        ], 'text')));
    }
    function runwayTable(a, land) {
        var _a;
        const { t, n, w } = a, hot = ((_a = a.tv.isa) !== null && _a !== void 0 ? _a : 0) > 0, f = a.field(land ? 'arr' : 'dep'), b = a.balance(), kg = kgOf(land ? b.ldw : b.tow);
        const alts = land ? LAND.alt : TKOF.alt, ws = land ? [8000, 8500, 9000, 9500, 10000, 10500, 11000, 11500, 12000] : TKOF.isa[0].map((_, i) => TKOF.kg0 + i * TKOF.step), rows = ws.map((q) => ({ c: [w(lbOf(q)), ...alts.map((_, k) => n(Math.round(land ? LAND.m[k][0] + ((LAND.m[k][1] - LAND.m[k][0]) * (q - 8000)) / 4000 : (hot ? TKOF.isa15 : TKOF.isa)[k][(q - TKOF.kg0) / TKOF.step])))], on: Math.abs(q - kg) <= (land ? 250 : 125) }));
        const now = land ? landingRunway(kg, f.pa) : takeoffRunway(kg, f.pa, f.oat);
        return cardC('grow', land ? t('Pista de pouso, flap 45, em metros', 'Landing runway, flap 45, metres') : t('Pista de decolagem, flap 15, em metros', 'Takeoff runway, flap 15, metres'), land ? null : seg([['0', 'ISA'], ['1', 'ISA + 15']], hot ? '1' : '0', (v) => { a.tv.isa = Number(v); }), grid([t('Peso', 'Weight'), ...alts.map((q) => (q ? `${n(q)} ft` : t('Mar', 'Sea level')))], rows, land ? 'tall' : 'dense'), small((land ? t('Pista seca e plana, sem vento, temperatura padr\u00e3o.', 'Dry, level runway, no wind, standard temperature.') : t('Pista seca e plana, sem vento, sem sangria.', 'Dry, level runway, no wind, bleed off.')) + ' ' + (now.off ? t('O seu voo, {0}: {1}.', 'Your flight, {0}: {1}.', w(lbOf(kg)), offText(a, now.off)) : t('O seu voo, {0}: {1} m.', 'Your flight, {0}: {1} m.', w(lbOf(kg)), n(Math.round(now.v / 10) * 10)))));
    }
    function climb(a) {
        const { t, n, w } = a, f = a.field('dep'), c = climbLimit(f.pa, f.oat), b = a.balance(), X = (v) => 80 + ((v + 10) / 65) * 940, Y = (k) => 440 - ((k - 8500) / 4000) * 400;
        return cardC('grow', t('Peso limitado pela subida, flap 15', 'Climb limited weight, flap 15'), h('span.dim', null, t('Um motor, sem sangria', 'One engine, bleed off')), svg('0 0 1060 490', { class: 'big' }, [8500, 9500, 10500, 11500, 12500].map((k) => [p(`M80 ${Y(k)}H1020`, 's-line'), tx(72, Y(k) + 5, w(lbOf(k), false), 'dimt', 'end', 16)]), [-10, 0, 10, 20, 30, 40, 50].map((v) => [p(`M${X(v)} 40V440`, 's-line'), tx(X(v), 462, `${n(v)} \u00b0C`, 'dimt', 'middle', 16)]), p(`M${X(-10)} ${Y(11990)}H${X(55)}`, 's-warn dash2'), tx(X(55), Y(11990) - 8, t('M\u00e1ximo da estrutura', 'Structural limit'), '', 'end', 15), CLIMB.map((q) => [p('M' + [[-10, q.pts[0][1]], ...q.pts].map(([x, y]) => `${X(x).toFixed(0)} ${Y(y).toFixed(0)}`).join('L'), 's-accent'), tx(X(q.pts[q.pts.length - 1][0]) + 6, Y(q.pts[q.pts.length - 1][1]) + 5, q.alt ? `${n(q.alt)} ft` : t('Mar', 'Sea level'), '', 'start', 16)]), [h('circle', { cx: X(Math.max(-10, Math.min(55, f.oat))), cy: Y(Math.max(8500, kgOf(b.tow))), r: 9, class: 'dot1' })]), small(t('Seu voo: {0}, {1} \u00b0C a {2} ft de altitude press\u00e3o. Limite: {3}.', 'Your flight: {0}, {1} \u00b0C at {2} ft pressure altitude. Limit: {3}.', w(b.tow), n(f.oat), n(f.pa), c.off ? offText(a, c.off).toLowerCase() : w(lbOf(c.v)))));
    }
    function range(a) {
        const { t, n, w } = a, nm = a.tv.nm, pay = a.tv.pay, X = (v) => 90 + (v / 1800) * 590, Y = (k) => 560 - (k / 3500) * 520, line = (q) => 'M' + [[0, RANGE.maxPayload], ...q].map(([x, y]) => `${X(x).toFixed(0)} ${Y(y).toFixed(0)}`).join('L'), f = fuelFor(nm, pay), use = () => { a.fuelWant = lbOf(Math.min(LIMIT.fuel, Math.ceil(f / 10) * 10) + 45); a.tell(t('Combust\u00edvel levado para Pesos', 'Fuel taken to Weights')); };
        return h('div.cols.whole', null, cardC('grow', t('Carga e alcance, FL250', 'Payload and range, FL250'), null, svg('0 0 700 610', { class: 'big fit' }, [0, 1000, 2000, 3000].map((k) => [p(`M90 ${Y(k)}H690`, 's-line'), tx(72, Y(k) + 5, w(lbOf(k), false), 'dimt', 'end', 15)]), [0, 500, 1000, 1500].map((v) => [p(`M${X(v)} 40V560`, 's-line'), tx(X(v), 594, v ? n(v) : '0 NM', 'dimt', 'middle', 15)]), p(line(RANGE.long), 's-muted dash2'), p(line(RANGE.fast), 's-accent'), tx(X(860), Y(3000), t('Longo alcance', 'Long range'), 'dimt', 'start', 15), h('circle', { cx: X(nm).toFixed(0), cy: Y(pay).toFixed(0), r: 8, class: 'dot1' })), small(t('Dia padr\u00e3o, com reserva para alternativa a 100 NM e mais 45 minutos.', 'Standard day, with reserves for an alternate at 100 NM and 45 minutes more.'))), cardC('w400', t('Quanto combust\u00edvel levar', 'How much fuel to take'), null, step(t('Dist\u00e2ncia', 'Distance'), `${n(nm)} NM`, (d) => { a.tv.nm = Math.max(50, Math.min(1700, nm + d * 25)); }), step(t('Passageiros e bagagem', 'Passengers and bags'), w(lbOf(pay)), (d) => { a.tv.pay = Math.max(0, Math.min(3272, Math.round((pay + d * 100) / 100) * 100)); }), h('div.seg.wide', null, btn(t('Usar o meu voo', 'Use my flight'), () => { const st = a.balance(); a.tv.pay = Math.min(3270, Math.round(kgOf(st.zfw) - RANGE.bow + 0)); if (a.ofp)
            a.tv.nm = Math.round(a.ofp.nm); }, { off: !a.ofp })), isFinite(f) ? [h('p.huge.mono', null, w(lbOf(f))), h('p.dim', null, t('na decolagem, j\u00e1 com as reservas', 'at takeoff, reserves included')), row(t('Peso de decolagem', 'Takeoff weight'), w(lbOf(RANGE.bow + pay + f)))] : h('p.warnt.big', null, t('Longe demais com esta carga', 'Too far with this load')), row(t('Alcance com esta carga', 'Reach with this load'), `${n(reach(pay, false))} NM`), row(t('Em longo alcance', 'At long range speed'), `${n(reach(pay, true))} NM`), h('span.grow', null), btn(t('Levar para Pesos', 'Take it to Weights'), use, { main: true, cls: 'full', off: !isFinite(f) })));
    }
    function turning(a) {
        const { t, n } = a, g = a.tv.nose, r = turnRadii(g), k = 16, cx = 350, cy = 400, names = [t('Nariz', 'Nose'), t('Roda do nariz', 'Nose wheel'), t('Trem de fora', 'Outer gear'), t('Trem de dentro', 'Inner gear'), t('Ponta da asa de fora', 'Outer wing tip'), t('Ponta da asa de dentro', 'Inner wing tip'), t('Cauda', 'Tail')];
        const off = (r[2] + r[3]) / 2; // the turn centre lies on the line of the main gear
        return h('div.cols.whole', null, cardC('grow', t('Giro no solo', 'Turning on the ground'), null, svg('0 0 700 710', { class: 'big fit' }, [[4, 's-mag'], [6, 's-muted'], [1, 's-accent']].map(([i, c]) => h('circle', { cx, cy, r: (r[i] * k).toFixed(0), class: 'ring ' + c })), h('circle', { cx, cy, r: 5, class: 'f-ink' }), h('g', { transform: `translate(${(cx - off * k).toFixed(0)} ${cy}) scale(${k})` }, h('path', { class: 'plane', d: 'M0 -9.8C.9 -9.8 1.1 -8 1.1 -6.5V6C1.1 8 .4 9.8 0 10.2C-.4 9.8 -1.1 8 -1.1 6V-6.5C-1.1 -8 -.9 -9.8 0 -9.8ZM1 -1.6L9.9 -.3V.8L1 1.4ZM-1 -1.6L-9.9 -.3V.8L-1 1.4ZM.4 8.2L3.4 9V9.9L.4 10ZM-.4 8.2L-3.4 9V9.9L-.4 10Z' })), tx(16, 28, t('Rosa: ponta da asa', 'Pink: wing tip'), 'dimt'), tx(16, 60, t('Cinza: cauda', 'Grey: tail'), 'dimt'), tx(16, 92, t('Azul: roda do nariz', 'Blue: nose wheel'), 'dimt'))), cardC('w400', t('Raios em metros', 'Radii in metres'), null, step(t('\u00c2ngulo da roda do nariz', 'Nose wheel angle'), `${g}\u00b0`, (d) => { a.tv.nose = Math.max(30, Math.min(50, g + d)); }), names.map((x, i) => row(x, n(r[i], 1))), h('span.gap', null), row(t('Pista para dar 180\u00b0', 'Pavement for a 180\u00b0 turn'), `${n(TURN.pavement180, 1)} m`), row(t('Tamanho', 'Length, span'), `${n(SIZE.length, 1)} x ${n(SIZE.span, 1)} m`), row(t('Altura', 'Height'), `${n(SIZE.height, 1)} m`), row(t('Manche lateral e pedais', 'Tiller and pedals'), '50\u00b0 + 7\u00b0')));
    }
    /** Electrical buses: name, number of its voltage, what it feeds. */
    const BUSES = [
        ['DC 1', 'DC 1', 2, 'Bomba traseira esquerda, NH, NL, Np, \u00f3leo e combust\u00edvel do motor 1, sincronismo, strobe, stick pusher 1, avisos sonoros, dados de ar 1', 'Left rear pump, engine 1 NH, NL, Np, oil and fuel, prop sync, strobe, stick pusher 1, aural warnings, air data 1'],
        ['DC 2', 'DC 2', 3, 'Bomba traseira direita, indicadores do motor 2, totalizador, inversor 1, luz de navega\u00e7\u00e3o, beacon, pressuriza\u00e7\u00e3o, pitot 2, alt\u00edmetro 2', 'Right rear pump, engine 2 indicators, totalizer, inverter 1, nav lights, beacon, pressurisation, pitot 2, altimeter 2'],
        ['DC 3', 'DC 3', 4, 'Luz do logo, luz do painel de teto, crossbleed', 'Logo light, overhead panel light, crossbleed'],
        ['Emerg. 1', 'Emer. 1', 6, 'Veloc\u00edmetro e alt\u00edmetro 1, EEC 1, bomba dianteira esquerda, crossfeed, igni\u00e7\u00e3o 1, inversor 2, torque e T6 do motor 1, leme verde, dire\u00e7\u00e3o da bequilha, horizonte reserva', 'Airspeed and altimeter 1, EEC 1, left front pump, crossfeed, ignition 1, inverter 2, engine 1 torque and T6, green rudder, nose steering, standby horizon'],
        ['Emerg. 2', 'Emer. 2', 7, 'Veloc\u00edmetro 2, EEC 2, bomba dianteira direita, igni\u00e7\u00e3o 2, comando do trem, torque e T6 do motor 2, leme azul, fogo do APU, pitot 1, farol esquerdo', 'Airspeed 2, EEC 2, right front pump, ignition 2, gear control, engine 2 torque and T6, blue rudder, APU fire, pitot 1, left landing light'],
        ['Radio master', 'Radio master', 12, 'EADI e EHSI dos dois lados, MFD, radar, VOR, DME, ADF 2, VHF 2, r\u00e1dio-alt\u00edmetro. ADF 1 e transponder 1 ficam na de emerg\u00eancia', 'EADI and EHSI of both sides, MFD, radar, VOR, DME, ADF 2, VHF 2, radio altimeter. ADF 1 and transponder 1 are on the emergency one'],
        ['Bateria direta', 'Hot battery', 8, 'Rel\u00f3gio, luz de cortesia, extintores, v\u00e1lvulas de corte, porta de entrada', 'Clock, courtesy light, extinguishers, shut-off valves, entry door']
    ];
    function buses(a) {
        const { t } = a, v = (i) => a.sim.get(`L:EMB120_ELEC_V_${i}`, 'number') > 18;
        return h('div.stack.whole', null, cardC('grow', t('O que se perde com cada barra', 'What goes with each bus'), null, h('div.table.text.bus', null, BUSES.map(([kp, ke, i, pt, en]) => h('div.tr', null, h('span', null, h('b', null, t(kp, ke)), h('em', { class: v(i) ? 'okt' : 'dim' }, v(i) ? t('com energia', 'powered') : t('sem energia', 'dead'))), h('span', null, t(pt, en)))))), h('div.cols', null, card(t('Fontes', 'Sources'), null, row(t('Gerador principal', 'Main generator'), '400 A'), row(t('acima do FL270', 'above FL270'), '380 A'), row(t('Gerador auxiliar', 'Auxiliary generator'), '150 A'), row(t('acima do FL180', 'above FL180'), '140 A')), cardC('grow l16', t('Bateria', 'Battery'), null, row(t('S\u00f3 na bateria', 'On battery alone'), '30 min'), row(t('Capacidade', 'Capacity'), '24 V, 36 Ah'), row(t('Horizonte reserva', 'Standby horizon'), t('abaixo de 19 V, 30 min', 'below 19 V, 30 min')), row(t('Temperatura', 'Temperature'), t('verde at\u00e9 60, vermelha de 70 a 85 \u00b0C', 'green to 60, red 70 to 85 \u00b0C')))));
    }
    function press(a) {
        const { t, n } = a, fl = a.tv.fl, X = (v) => 92 + (v / 32) * 540, Y = (v) => 560 - (v / 10) * 510, pts = [...Array(33).keys()].map((k) => `${X(k).toFixed(0)} ${Y(cabinAlt(k * 1000) / 1000).toFixed(1)}`).join('L');
        return h('div.cols.whole', null, cardC('grow', t('Cabine mais baixa poss\u00edvel', 'Lowest cabin possible'), null, svg('-16 0 696 610', { class: 'big fit' }, [0, 2, 4, 6, 8, 10].map((k) => [p(`M92 ${Y(k)}H650`, 's-line'), tx(72, Y(k) + 5, n(k * 1000), 'dimt', 'end', 15)]), [0, 80, 160, 240, 320].map((k) => tx(X(k / 10), 594, `FL${k}`, 'dimt', 'middle', 15)), p(`M92 ${Y(10)}H650`, 's-warn dash2'), tx(650, Y(10) - 8, t('Alarme, 10.000 ft', 'Alarm, 10,000 ft'), '', 'end', 15), p('M' + pts, 's-accent'), h('circle', { cx: X(fl / 10).toFixed(0), cy: Y(cabinAlt(fl * 100) / 1000).toFixed(0), r: 8, class: 'dot1' })), small(t('Com 7,0 psi de diferen\u00e7a. At\u00e9 perto do FL170 a cabine pode ficar no n\u00edvel do mar.', 'At 7.0 psi difference. Up to about FL170 the cabin can stay at sea level.'))), cardC('w400', t('Calcular', 'Work it out'), null, step(t('N\u00edvel de voo', 'Flight level'), `FL${String(fl).padStart(3, '0')}`, (d) => { a.tv.fl = Math.max(0, Math.min(320, fl + d * 10)); }), h('p.huge.mono', null, `${n(Math.round(cabinAlt(fl * 100) / 50) * 50)} ft`), row(t('Diferen\u00e7a normal', 'Normal difference'), `${n(7, 1)} psi`), row(t('Diferen\u00e7a m\u00e1xima', 'Highest difference'), `${n(7.2, 1)} psi`), row(t('Subida normal da cabine', 'Normal cabin climb'), '650 ft/min'), row(t('Descida normal', 'Normal descent'), '450 ft/min'), row(t('Sem pressuriza\u00e7\u00e3o', 'Unpressurised'), t('at\u00e9 10.000 ft', 'to 10,000 ft')), row(t('Limitador', 'Limiter'), t('perto de 13.000 ft', 'about 13,000 ft')), row(t('Cabine agora', 'Cabin now'), `${n(a.sim.get('PRESSURIZATION CABIN ALTITUDE', 'feet'))} ft`)));
    }
    function ice(a) {
        const { t, n } = a, c = a.sim.get('TOTAL AIR TEMPERATURE', 'celsius'), wet = a.sim.get('AMBIENT IN CLOUD', 'bool') > 0 || a.sim.get('AMBIENT PRECIP STATE', 'mask') > 2, bad = c <= 10 && wet;
        return h('div.stack.whole', null, h('div.cols', null, cardC('half', t('Quando ligar', 'When to use it'), null, h('p', null, t('Umidade vis\u00edvel e temperatura de +10 \u00b0C ou menos.', 'Visible moisture and +10 \u00b0C or colder.')), h('p.big', { class: bad ? 'warnt' : 'okt' }, bad ? t('Agora: {0} \u00b0C com umidade. Ligue.', 'Now: {0} \u00b0C and moisture. Use it.', n(c)) : wet ? t('Agora: {0} \u00b0C.', 'Now: {0} \u00b0C.', n(c)) : t('Agora: {0} \u00b0C, sem umidade.', 'Now: {0} \u00b0C, dry air.', n(c)))), cardC('half l', t('Velocidades com gelo', 'Speeds in ice'), null, row(t('M\u00ednima', 'Lowest'), '160 kt'), row(t('Religar o piloto autom\u00e1tico', 'Autopilot back on'), t('acima de 170 kt', 'above 170 kt')), row(t('Alarme de baixa velocidade', 'Low speed alarm'), t('abaixo de 160 kt', 'below 160 kt')))), cardC('grow', t('Sistemas', 'Systems'), null, grid(['', t('Quando', 'When'), t('Ciclo e m\u00ednimos', 'Cycle and minimums')], [
            { c: [t('Entradas de ar', 'Engine inlets'), t('Em toda condi\u00e7\u00e3o de gelo', 'In any icing conditions'), t('Ciclo de 3 minutos', '3 minute cycle')] }, { c: [t('Bordos de ataque', 'Leading edges'), t('Aos primeiros sinais; na decolagem, espere a VFS', 'At the first sign; after takeoff, wait for VFS'), t('6 s cada, a cada 60 s; NH 80 % e Np 85 % no m\u00ednimo', '6 s each, every 60 s; at least NH 80 % and Np 85 %')] },
            { c: [t('H\u00e9lices, NORM', 'Propellers, NORM'), t('Acima de -10 \u00b0C', 'Above -10 \u00b0C'), t('10 s a cada 60 s', '10 s every 60 s')] }, { c: [t('H\u00e9lices, COLD', 'Propellers, COLD'), t('Abaixo de -10 \u00b0C', 'Below -10 \u00b0C'), t('20 s a cada 60 s', '20 s every 60 s')] },
            { c: [t('Para-brisa', 'Windshield'), t('Abaixo de 10 \u00b0C', 'Below 10 \u00b0C'), t('Desligar de 10 \u00b0C para cima', 'Off at 10 \u00b0C and above')] }, { c: [t('Detector', 'Detector'), t('Acende a luz ICE CONDITION', 'Lights ICE CONDITION'), t('Sinal de 60 s', '60 s signal')] }
        ], 'text')), card(null, null, small(t('Gelo severo: chuva ou gotas grandes congelando, gelo na janela lateral ou atr\u00e1s dos bordos. Saia da \u00e1rea, desengate o piloto autom\u00e1tico segurando o manche e n\u00e3o estenda o flap.', 'Severe ice: freezing rain or large drops, ice on the side window or behind the boots. Leave the area, take the autopilot off while holding the wheel, and do not extend the flaps.'))));
    }
    function service(a) {
        var _a;
        const { t, n } = a, stop = ((_a = a.tv.stop) !== null && _a !== void 0 ? _a : 0) > 0, X = (m) => 40 + m * 25.5 + (m === SERVICE[1].x ? -14 : m === SERVICE[2].x ? 14 : 0), list = TURNAROUND.filter((q) => (stop ? q.stop : q.full)[1] > 0), end = Math.max(...list.map((q) => { const v = stop ? q.stop : q.full; return v[0] + v[1]; }));
        return h('div.stack.whole', null, h('div.cols', null, cardC('grow', t('Pontos de servi\u00e7o', 'Service points'), null, svg('0 0 600 330', { class: 'serv fit' }, h('path', { class: 'plane', transform: 'translate(40 165) scale(25.5)', d: 'M0 0C.3 -.7 1.6 -1.1 3 -1.1H15.5C17.5 -1.1 19.4 -.4 20 0C19.4 .4 17.5 1.1 15.5 1.1H3C1.6 1.1 .3 .7 0 0ZM8 -1L8.7 -6.2H10L10.8 -1ZM8 1L8.7 6.2H10L10.8 1ZM17.8 -.4L18.8 -3H19.6L19.8 -.3ZM17.8 .4L18.8 3H19.6L19.8 .3Z' }), SERVICE.map((q, i) => { const y = 165 + (q.left ? 1 : -1) * Math.min(6, q.side) * 25.5; return [h('circle', { cx: X(q.x), cy: y, r: 19, class: 'pin' }), tx(X(q.x), y + 9, i + 1, 'onacc', 'middle', 16)]; }))), cardC('w560', t('Medidas a partir do nariz', 'Measured from the nose'), null, grid(['', t('Tr\u00e1s', 'Aft'), t('Lado', 'Side'), t('Altura', 'Height')], SERVICE.map((q, i) => ({ c: [`${i + 1}  ${t(q.pt, q.en)}`, `${n(q.x, 1)} m`, `${n(q.side, 1)} ${q.left ? t('esq.', 'L') : t('dir.', 'R')}`, `${n(q.h, 1)} m`] })), 'serv'))), cardC('grow', t('Tempo no p\u00e1tio: {0} min', 'Time on the stand: {0} min', end), seg([['0', t('Fim da linha', 'Turnaround')], ['1', t('Escala', 'Stop on the way')]], stop ? '1' : '0', (v) => { a.tv.stop = Number(v); }), svg(`0 0 1080 ${list.length * 30 + 10}`, { class: 'gantt' }, list.map((q, i) => { const v = stop ? q.stop : q.full, S = 800 / 10; return [tx(0, i * 30 + 20, t(q.pt, q.en), '', 'start', 16), box(230 + v[0] * S, i * 30 + 4, v[1] * S, 18, 'f-accent'), tx(236 + (v[0] + v[1]) * S, i * 30 + 20, `${v[1]} min`, 'dimt', 'start', 15)]; }))));
    }
    function stick(a) {
        const { t, n, w } = a, i = a.tv.stick, top = STICK[i - 1][2], r = Math.min(top, a.tv.read), l = stickLitres(i, r), dens = (a.sim.get('FUEL WEIGHT PER GALLON', 'pounds') || 6.7) / 3.785412, lb = l * dens;
        const col = [0.1, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9.5];
        return h('div.cols.whole', null, cardC('grow', t('Combust\u00edvel em cada asa, litros', 'Fuel in each wing, litres'), null, grid([t('Leitura', 'Reading'), ...[1, 2, 3, 4].map((k) => t('Vareta {0}', 'Stick {0}', k))], col.map((q) => ({ c: [n(q, 1), ...[1, 2, 3, 4].map((k) => (q <= STICK[k - 1][2] + 0.01 ? n(stickLitres(k, q)) : '-'))], on: Math.abs(q - r) < 0.5 })), 'tall'), small(t('Comece pela vareta 4, na ponta, e venha para a raiz at\u00e9 achar a primeira que n\u00e3o marca zero. Avi\u00e3o nivelado.', 'Begin with stick 4, at the tip, and move inboard to the first one that does not read zero. Aircraft level.'))), cardC('w400', t('Converter a leitura', 'Convert the reading'), null, h('span.dim', null, t('Vareta, da raiz para a ponta', 'Stick, root to tip')), seg([['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], String(i), (v) => { a.tv.stick = Number(v); }, 'four'), step(t('Leitura', 'Reading'), n(r, 1), (d) => { a.tv.read = Math.max(0.1, Math.min(top, Math.round((r + d * 0.1) * 10) / 10)); }, () => { a.keys = { title: t('Leitura da vareta', 'Stick reading'), value: '', num: true, done: (s) => { const v = Number(s.replace(',', '.')); if (v > 0)
                a.tv.read = Math.min(top, v); } }; }), h('p.huge.mono', null, w(lb)), h('p.dim', null, t('nesta asa, {0} litros', 'in this wing, {0} litres', n(l))), row(t('Nas duas, se iguais', 'Both, if the same'), w(lb * 2)), row(t('O avi\u00e3o indica', 'The aircraft shows'), `${w(a.sim.get('FUELSYSTEM TANK QUANTITY:1', 'gallons') * dens * 3.785412, false)} + ${w(a.sim.get('FUELSYSTEM TANK QUANTITY:2', 'gallons') * dens * 3.785412)}`), row(t('Um tanque cheio', 'One tank full'), w(441 * dens * 3.785412)), small(t('A vareta 3 de cada asa funciona no avi\u00e3o: clique nela do lado de fora.', 'Stick 3 of each wing works on the aircraft: click it from outside.'))));
    }
    function start(a) {
        const { t } = a;
        return h('div.cols.whole', null, h('div.stack.half', null, card(t('Partida', 'Engine start'), null, row(t('Fonte externa, 28 V', 'External power, 28 V'), t('1.600 A de pico', '1,600 A peak')), row(t('Carga antes da partida', 'Load before the start'), t('at\u00e9 150 A', 'to 150 A')), row(t('Queda normal da barra', 'Usual bus drop'), t('at\u00e9 12 V', 'to 12 V')), row(t('\u00d3leo para tirar do embandeirado', 'Oil to unfeather'), t('0 \u00b0C ou mais', '0 \u00b0C or more')), row('APU', t('3 min antes da sangria', '3 min before bleed'))), cardC('grow', t('Aborte a partida se', 'Abort the start if'), null, h('ol', null, [t('A T6 n\u00e3o subir em 10 s depois do combust\u00edvel', 'T6 does not rise within 10 s of fuel on'), t('A T6 subir r\u00e1pido demais ou passar do limite', 'T6 rises too fast or goes over its limit'), t('N\u00e3o houver press\u00e3o de \u00f3leo com NH em 45\u00a0%', 'There is no oil pressure at 45 % NH'), t('A luz de igni\u00e7\u00e3o n\u00e3o acender, ou ficar acesa depois de 50 %', 'The ignition light stays off, or on after 50 %')].map((s, i) => h('li', null, h('b', null, `${i + 1}`), h('span', null, s)))))), h('div.stack.half.l', null, card(t('Oxig\u00eanio, a 21 \u00b0C', 'Oxygen, at 21 \u00b0C'), null, row(t('M\u00ednimo com 2 tripulantes', 'Least for 2 crew'), a.n(1270) + ' psi'), row(t('Com observador', 'With an observer'), a.n(1780) + ' psi'), row(t('Garrafa cheia', 'Full bottle'), a.n(1850) + ' psi')), card(t('Pneus, a 21 \u00b0C', 'Tyres, at 21 \u00b0C'), null, row(t('Nariz', 'Nose'), '78 psi'), row(t('Principais', 'Main'), '132 psi')), card(t('Freios e dire\u00e7\u00e3o', 'Brakes and steering'), null, row(t('Antiderrapante', 'Anti-skid'), t('acima de 22 kt', 'above 22 kt')), row(t('Dire\u00e7\u00e3o', 'Steering'), t('50\u00b0 no manche lateral, 7\u00b0 no pedal', '50\u00b0 tiller, 7\u00b0 pedals'))), cardC('grow', t('Bagagem', 'Baggage'), null, row(t('Bagageiro traseiro', 'Rear hold'), a.w(lbOf(550))), row(t('na parte de tr\u00e1s dele', 'in its aft part'), a.w(lbOf(258))), row(t('Cada bagageiro de teto', 'Each overhead bin'), a.set.unit === 'kg' ? '18 kg' : '40 lb'), row(t('Autofeather arma', 'Autofeather arms'), t('torque acima de 62 %', 'torque above 62 %')))));
    }
    const ALL = [
        ['eng', 'Limites', 'Limits', limits], ['spd', 'Velocidades', 'Speeds', speeds], ['to', 'Pista, decolagem', 'Takeoff runway', (a) => runwayTable(a, false)], ['ld', 'Pista, pouso', 'Landing runway', (a) => runwayTable(a, true)], ['clb', 'Limite de subida', 'Climb limit', climb], ['rng', 'Carga e alcance', 'Payload and range', range],
        ['prs', 'Pressuriza\u00e7\u00e3o', 'Pressurisation', press], ['ice', 'Gelo', 'Ice', ice], ['bus', 'Barras el\u00e9tricas', 'Electrical buses', buses], ['sta', 'Partida e cargas', 'Start and stores', start], ['trn', 'Giro no solo', 'Ground turning', turning], ['stk', 'Vareta de combust\u00edvel', 'Fuel stick', stick], ['srv', 'Servi\u00e7o no p\u00e1tio', 'Ground service', service],
    ];
    ALL.map((q) => q[0]);
    function tables(a) {
        var _a;
        const q = (_a = ALL.find((x) => x[0] === a.table)) !== null && _a !== void 0 ? _a : ALL[0];
        return h('div.page', null, h('div.cols.whole', null, h('div.stack.w220', null, ALL.map(([k, pt, en]) => btn(a.t(pt, en), () => { a.table = k; }, { on: k === q[0], cls: 'line fill' }))), h('div.grow.stack', { key: q[0] }, q[3](a))));
    }

    const NAV = [
        ['now', 'Agora', 'Now', 'M12 3v9l6 3M12 21a9 9 0 1 1 0-18a9 9 0 0 1 0 18', now], ['flight', 'Voo', 'Flight', 'M4 19L20 5M4 19h5M20 5v5M4 5h4M16 19h4', flight], ['charts', 'Cartas', 'Charts', 'M4 5l5-2l6 2l5-2v16l-5 2l-6-2l-5 2ZM9 3v16M15 5v16', charts],
        ['perf', 'Desemp.', 'Perform.', 'M8 3L4 21M16 3l4 18M12 4v3M12 10v4M12 17v4', perf], ['load', 'Pesos', 'Weights', 'M12 4v16M5 20h14M4 8h16M4 8l-2 6h5ZM20 8l-2 6h5Z', load], ['lists', 'Listas', 'Lists', 'M4 6l2 2l3-4M4 14l2 2l3-4M12 6h8M12 14h8M12 20h8', lists],
        ['emerg', 'Emerg.', 'Emerg.', 'M12 3L2 20h20ZM12 9v5M12 16v2', emerg],
        ['tables', 'Tabelas', 'Tables', 'M4 4h16v16H4ZM4 9h16M4 14h16M10 4v16', tables], ['ground', 'Solo', 'Ground', 'M3 17h13V7H3ZM16 11h4l2 3v3h-6M7 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4M18 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4', ground], ['sys', 'Sistemas', 'Systems', 'M3 12h4l2-6l4 12l3-9l2 3h3', sys], ['set', 'Ajustes', 'Setup', 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6', setup],
    ];
    const PH = { prep: ['Preparar', 'Prepare'], board: ['Embarcar', 'Board'], out: ['Sair', 'Leave'], fly: ['Voar', 'Fly'], down: ['Descer', 'Descend'], in: ['Chegar', 'Arrive'] };
    function keyboard(a) {
        const k = a.keys;
        if (!k)
            return null;
        const add = (c) => () => { if (k.value.length < 24)
            k.value += c; }, rows = k.num ? ['123', '456', '789', '-0.'] : ['1234567890', 'QWERTYUIOP', 'ASDFGHJKL_', 'ZXCVBNM-.'];
        return h('div.veil', null, h('div.keys', { class: k.num ? 'num' : undefined }, h('div.head', null, h('h2', null, k.title)), h('div.entry.mono', null, k.value || ' '), rows.map((r) => h('div.krow', null, r.split('').map((c) => btn(c, add(c))))), h('div.krow', null, btn(a.t('Cancelar', 'Cancel'), () => { a.keys = null; }), btn(a.t('Apagar', 'Delete'), () => { k.value = k.value.slice(0, -1); }), btn('OK', () => { a.keys = null; k.done(k.value); }, { main: true }))));
    }
    /** What an import brought, with what does not fit. */
    function report(a) {
        const q = a.report;
        if (!q)
            return null;
        return h('div.veil', null, h('div.ask.report', null, h('p.big', null, q.title), h('div.lines', null, q.lines.map((l) => h('div.rep', null, h('div.row', null, h('span.dim', null, l.name), h('span.mono', { class: l.warn ? 'warnt' : undefined }, l.was && l.was !== l.now ? a.t('{0} (era {1})', '{0} (was {1})', l.now, l.was) : l.now)), l.warn ? h('p.small.warnt', null, l.warn) : null))), h('p.small', null, q.foot), h('div.seg.wide', null, btn(a.t('Fechar', 'Close'), () => { a.report = null; }), a.screen !== 'load' ? btn(a.t('Abrir Pesos', 'Open Weights'), () => { a.report = null; a.go('load'); }, { main: true }) : null)));
    }
    /** The whole tablet. */
    function shell(a) {
        var _a;
        const { t } = a, at = PHASES.indexOf(a.phase), q = (_a = NAV.find((n) => n[0] === a.screen)) !== null && _a !== void 0 ? _a : NAV[0], wide = a.screen === 'charts' && a.ch.full;
        return h('div.efb.' + a.set.theme, null, h('nav', null, NAV.map(([k, pt, en, d]) => h('div.nav', { class: k === a.screen ? 'cur' : undefined, tap: () => a.go(k) }, svg('0 0 24 24', { width: 26, height: 26 }, p(d, 'icon')), h('span', null, t(pt, en))))), h('header', null, h('div.phases', null, PHASES.map((k, i) => h('div.phase', { class: i === at ? 'cur' : undefined, tap: () => a.pick(k) }, h('i', { class: i < at ? 'past' : i === at ? 'here' : undefined }), h('span', null, t(...PH[k]))))), h('div.side', null, h('span.dim', null, a.live.reg), h('span.mono.clock', null, `${a.hm(a.live.utc)} UTC`), btn(a.set.theme === 'day' ? t('Noite', 'Night') : t('Dia', 'Day'), () => { a.change('theme', a.set.theme === 'day' ? 'night' : 'day'); a.showPage(a.ch.page); }))), h('main', { key: a.screen + (wide ? '1' : '') }, q[4](a)), a.note ? h('div.note', { class: a.note.warn ? 'warn' : undefined, tap: () => { a.note = null; } }, a.note.text) : null, a.ask ? h('div.veil', null, h('div.ask', null, h('p.big', null, a.ask.text), h('div.seg.wide', null, btn(t('Cancelar', 'Cancel'), () => { a.ask = null; }), btn(a.ask.yes, () => { var _a; const g = (_a = a.ask) === null || _a === void 0 ? void 0 : _a.go; a.ask = null; g === null || g === void 0 ? void 0 : g(); }, { main: true })))) : null, a.report ? report(a) : null, keyboard(a), a.set.dim ? h('div.dimmer', { style: `opacity:${(a.set.dim * 0.13).toFixed(2)}` }) : null);
    }

    /** The tablet by the captain's window: a page of its own, so the sim repaints it only when it changes and an error in it stays in it. It has its own battery and needs no power from the aircraft. */
    class Tablet {
        constructor(instrument) {
            this.instrument = instrument;
            this.services = realServices();
            this.last = 0;
            this.errors = 0;
            this.app = new App(withFailures(realSim), this.services);
            this.view = new View(instrument.querySelector('#EMB120EfbRoot'), () => this.show());
            this.show();
        }
        /** Draws the page; an error shows on it, to be found in the sim, and does not stop the next try. */
        show() {
            var _a;
            try {
                this.view.show(shell(this.app));
            }
            catch (e) {
                if (this.errors++ < 3)
                    console.error('EMB120 EFB', e);
                this.view.show(h('div.efb.day', null, h('p.fail', null, String((_a = e === null || e === void 0 ? void 0 : e.message) !== null && _a !== void 0 ? _a : e))));
            }
        }
        Update() {
            const now = Date.now();
            this.services.map.update(now);
            if (now - this.last < 250)
                return;
            this.last = now;
            try {
                this.app.poll();
            }
            catch (e) {
                if (this.errors++ < 3)
                    console.error('EMB120 EFB', e);
            }
            this.show();
        }
        onInteractionEvent() { }
        onFlightStart() { }
        onGameStateChanged() { }
        onSoundEnd() { }
    }
    class EMB120Efb extends msfsSdk.FsBaseInstrument {
        get templateID() { return 'EMB120_EFB'; }
        get isInteractive() { return true; }
        constructInstrument() { return new Tablet(this); }
    }
    registerInstrument('emb120-efb', EMB120Efb);

})(msfssdk);
