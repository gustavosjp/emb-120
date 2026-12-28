/**
 * Data pages of the MFD (keys PGE and EMG): chapters of lines, 20 characters at most, item to 12, response from column 14. A line without a response is a remark: shown, never the
 * current one. Normal: the items of the EMB-120 Standard Operating Procedures, 7.7.1 to 7.7.13, passenger airplane, shortened to fit. Emergency: ONLY what the manuals at hand describe; they have
 * no quick reference handbook, so there is no engine fire, smoke or emergency descent chapter.
 */
export type Chapter = { title: string; lines: [string, string?][] };
const L = (t: string): [string, string?][] => t.trim().split('\n').map((q) => q.trim().split('|') as [string, string?]);

export const NORMAL: Chapter[] = [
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

export const EMERGENCY: Chapter[] = [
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
    CLIMB|VFS`) },                       // SOP patterns, p. 6-8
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
    FINAL|VREF25`) },                    // SOP patterns, p. 6-9
  { title: 'OEI GO ARND', lines: L(`ROTATE|GA ATT
    GO-ARND PWR|SET
    FLAPS|15
    POS CLIMB|GEAR UP
    CLIMB|APP CLB
    LEVEL OFF ALT
    ACCELERATE|VFS
    V2+20 FLAPS|0
    CLIMB|VFS`) },                       // SOP patterns, p. 6-9
  { title: 'GEAR FREE F', lines: L(`FF LEVER|IN SEL
    SELECTOR|EMERG
    FF LEVER|IN SOCK
    EACH GEAR|ACTUATE`) },               // Landing gear and brakes, p. 7
  { title: 'START ABORT', lines: L(`NO IGN LIGHT
    NO T6 IN 10 SEC
    T6 FAST OR OVER LIM
    NO OIL PRESSURE
    SMOKE OR VIBRATION
    START SWITCH|ABORT`) },              // SOP, p. 5-41
  { title: 'ELEC EMERG', lines: L(`EMERG SWITCH|EMERG
    MAIN GENS|OFF
    BACK TO NORMAL
    MAIN GENS|OFF
    EMERG SWITCH|NORMAL`) },             // Electrical power, emergency mode: the switch goes to EMERG before the generators go off
];
