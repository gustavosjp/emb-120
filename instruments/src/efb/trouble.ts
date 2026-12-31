import type { Sim } from '../sim';

/** The screen Emergencies: what can go wrong, what the aircraft then does, and what the crew does about it. The effects are in ../failures.ts under the same names. */
export type Kind = 'real' | 'show' | 'list';   // the aircraft suffers it | gauges, lights and voices only | steps only
export type Two = [pt: string, en: string];
export interface Trouble { id: string; ch: string; name: Two; kind: Kind; /** The failure it sets off; absent = none. */ fail?: string; sides?: keyof typeof SIDES; note: keyof typeof NOTES; /** "!" from memory, "#" a condition, "-" a remark; else ITEM|ACTION. */ steps: string[] }

export const CHAPTERS: [string, ...Two][] = [
  ['air', 'Ar e cabine', 'Air and cabin'], ['apu', 'APU', 'APU'], ['elec', 'Elétrica', 'Electrical'], ['eng', 'Motores', 'Engines'], ['fuel', 'Hélice e combustível', 'Propeller and fuel'], ['smoke', 'Fumaça', 'Smoke'],
  ['ctl', 'Comandos de voo', 'Flight controls'], ['hyd', 'Hidráulico e trem', 'Hydraulics and gear'], ['ice', 'Gelo', 'Ice'], ['nav', 'Painéis e piloto autom.', 'Displays and autopilot'], ['land', 'Pouso e diversos', 'Landing and other'],
];
/** The side a failure is on: its bit in the variable, and its name. */
export const SIDES: Record<string, [number, ...Two][]> = {
  LR: [[1, 'Esquerdo', 'Left'], [2, 'Direito', 'Right']], LRA: [[1, 'Esquerdo', 'Left'], [2, 'Direito', 'Right'], [4, 'Auxiliar', 'Auxiliary']], GB: [[1, 'Verde', 'Green'], [2, 'Azul', 'Blue']], N12: [[1, '1', '1'], [2, '2', '2']],
  UD: [[1, 'Nariz sobe', 'Nose up'], [2, 'Nariz desce', 'Nose down']], IO: [[1, 'Externo', 'Outboard'], [2, 'Interno', 'Inboard']], DOOR: [[1, 'Dianteira', 'Forward'], [2, 'Carga', 'Cargo'], [4, 'Serviço', 'Service']], AER: [[1, 'Aileron', 'Aileron'], [2, 'Profundor', 'Elevator'], [4, 'Leme', 'Rudder']],
};
export const NOTES = {
  lamp: ['Acende o aviso no painel, com a voz quando existe. O sistema segue funcionando.', 'The warning comes on, with its voice where it has one. The system itself goes on working.'],
  mend: ['O aviso acende e o sistema para. A ação da lista resolve, como no avião.', 'The warning comes on and the system stops. The step in the list mends it, as on the aircraft.'],
  lost: ['O sistema para de verdade no avião e só volta quando você encerrar a pane.', 'The system really stops and comes back only when you end the failure.'],
  cabin: ['A altitude da cabine sobe nos ponteiros, com luz e voz. O simulador não mostra passageiros nem efeitos no piloto.', 'The cabin altitude climbs on the gauges, with light and voice. The sim shows no passengers and no effect on the pilot.'],
  engine: ['O motor para de verdade e não volta a acender até você encerrar a pane.', 'The engine really stops and will not light again until you end the failure.'],
  relight: ['O motor apaga, mas pode ser reaceso em voo com a lista.', 'The engine flames out but can be lit again in flight with the list.'],
  fire: ['Luzes, sino e voz de fogo. Não há chamas por fora. Puxe o punho na cabine e dispare a garrafa tocando no item dela aqui.', 'Fire lights, bell and voice. No flames show outside. Pull the handle in the cockpit and tap the bottle here to discharge it.'],
  apufire: ['Luzes, sino e voz de fogo, sem chamas por fora. A chave SHUTOFF/EXTG do teto apaga.', 'Fire lights, bell and voice, no flames outside. The SHUTOFF/EXTG switch overhead puts it out.'],
  gauge: ['Muda só o que os ponteiros e as luzes mostram. O motor do simulador segue normal.', "Only the gauges and lights change. The sim's engine stays healthy."],
  smoke: ['Luz SMOKE e voz. O simulador não mostra fumaça na cabine.', 'SMOKE light and voice. The sim shows no smoke in the cockpit.'],
  bag: ['Luz SMOKE e voz. O simulador não mostra fumaça. Para disparar o extintor, toque no item dele aqui.', 'SMOKE light and voice, no smoke to be seen. Tap the extinguisher here to discharge it.'],
  list: ['O simulador não consegue provocar isto. Aqui fica só a lista do que fazer.', 'The sim cannot make this happen. Only the list of what to do is here.'],
  normal: ['Não é uma pane, é um procedimento. Use quando outra lista mandar.', 'Not a failure but a procedure. Use it when another list calls for it.'],
  trim: ['O compensador corre sozinho até você passar para o outro computador do piloto automático ou puxar os disjuntores. Botões do manche não param.', 'The trim runs by itself until you transfer to the other autopilot computer or pull the breakers. The buttons on the wheel do not stop it.'],
  yaw: ['O compensador do leme puxa o nariz para o lado até você desligar as duas chaves RUDDER.', 'The rudder trim pulls the nose aside until you switch both RUDDER switches off.'],
  flap: ['O mostrador e as luzes acusam a pane. As asas do simulador seguem simétricas.', 'The display and lights show it. The wings of the sim stay symmetrical.'],
  gear: ['O trem deixa de obedecer à alavanca, como com o disjuntor B25 fora. O override e a queda livre funcionam.', 'The gear stops obeying its lever, as with breaker B25 out. The override and the free fall work.'],
  hyd: ['O fluido acaba e a pressão vai a zero, com tudo o que depende dela.', 'The fluid is gone and the pressure falls to zero, with all that lives on it.'],
  breaker: ['Um disjuntor do teto salta. Ache qual foi e empurre de volta.', 'One breaker overhead pops out. Find it and push it back in.'],
  elec: ['O barramento morre de verdade, com tudo o que ele alimenta.', 'The bus really dies, with everything on it.'],
  display: ['A tela falha de verdade. As chaves de transferência trazem a imagem de volta.', 'The display really fails. The transfer switches bring the picture back.'],
  ap: ['O computador do piloto automático morre. Com a transferência para o outro, ele engata de novo.', 'The autopilot computer dies. Transfer to the other one and it engages again.'],
} satisfies Record<string, Two>;

const S = (t: string): string[] => t.split('\n').map((q) => q.trim()).filter(Boolean);
const T = (ch: string, id: string, pt: string, en: string, kind: Kind, note: keyof typeof NOTES, fail: string | [string, keyof typeof SIDES] | null, steps: string): Trouble =>
  ({ id, ch, name: [pt, en], kind, note, fail: Array.isArray(fail) ? fail[0] : fail ?? undefined, sides: Array.isArray(fail) ? fail[1] : undefined, steps: S(steps) });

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

export const TROUBLES: Trouble[] = [
  T('air', 'depress', 'Despressurização rápida', 'Rapid depressurization', 'show', 'cabin', 'DEPRESS', `!OXYGEN MASKS|DON
    !CREW COMM|ESTABLISH
    PAX OXYGEN|MAN ABOVE 14000 FT
    EMERG DESCENT|IF REQUIRED
    NO SMOKING|ON`),
  T('air', 'descent', 'Descida de emergência', 'Emergency descent', 'list', 'normal', null, `!POWER LEVERS|FLT IDLE
    !AIRSPEED|VMO OR 200 KT, LOWER
    !LANDING GEAR|DOWN
    !CONDITION LEVERS|MAX RPM
    MINIMUM ALTITUDE|CHECK
    ATC|NOTIFY
    SEAT BELTS|ON
    CABIN CREW|NOTIFY
    LEVEL OFF|10000 FT OR MEA`),
  T('air', 'autopress', 'Pressurização automática', 'Automatic pressurization', 'show', 'cabin', 'AUTO_PRESS', `${MANUAL}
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
  T('air', 'ebay', 'Baia eletrônica quente', 'Electronic bay hot', 'show', 'lamp', 'EBAY', `SPARE EQUIPMENT|TURN OFF
    ELEC BAY LIGHT|MONITOR
    #IF THE LIGHT STAYS ON
    LAND|AS SOON AS PRACTICAL`),
  T('air', 'oxygen', 'Vazamento de oxigênio', 'Crew oxygen leak', 'real', 'lost', 'OXYGEN', `CREW OXY PRESSURE|CHECK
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
  T('apu', 'apuoilhot', 'Óleo quente', 'Oil hot', 'show', 'lamp', 'APU_OIL_HOT', 'APU|SHUT DOWN\n-ON GROUND IT STOPS BY ITSELF'),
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
  T('apu', 'apuoil', 'Pressão de óleo baixa', 'Oil pressure low', 'show', 'lamp', 'APU_OIL', 'APU|MONITOR\n#IF ABNORMAL OR NOT NEEDED\nAPU|SHUT DOWN'),
  T('apu', 'apufuel', 'Combustível com pressão baixa', 'Fuel pressure low', 'show', 'lamp', 'APU_FUEL', 'APU|MONITOR\n#IF ABNORMAL OR NOT NEEDED\nAPU|SHUT DOWN'),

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
  T('elec', 'emergbus', 'Barra de emergência', 'Emergency bus off', 'real', 'elec', 'EMERG_BUS', `ELEC EMERGENCY|EMERG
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
  T('eng', 'engap', 'Falha com piloto automático', 'Failure with autopilot on', 'real', 'engine', ['ENGINE', 'LR'], `AUTOPILOT|OFF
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
  T('eng', 'oilhot', 'Óleo quente', 'Oil hot', 'show', 'gauge', ['OIL_HOT', 'LR'], `POWER LEVER|FLT IDLE
    CONDITION LEVER|MIN RPM
    OIL TEMP|CHECK 115 C MAX
    #IF IT STAYS HIGH
    ENG SHUTDOWN LIST|PERFORM`),
  T('eng', 'oillow', 'Pressão de óleo baixa', 'Oil pressure low', 'show', 'gauge', ['OIL_LOW', 'LR'], `OIL PRESSURE|CHECK 40 PSI MIN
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
  T('eng', 'fuelctl', 'Controle eletrônico instável', 'Electronic control hunting', 'show', 'gauge', ['FUEL_CTL', 'LR'], `POWER LEVER|FLT IDLE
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

  T('fuel', 'overspeed', 'Disparo de hélice', 'Propeller overspeed', 'show', 'gauge', ['OVERSPEED', 'LR'], `!POWER LEVER|FLT IDLE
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
  T('fuel', 'feather', 'Hélice embandeirou sozinha', 'Uncommanded feathering', 'real', 'mend', ['FEATHER', 'LR'], `!POWER LEVER|FLT IDLE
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
  T('fuel', 'filter', 'Filtro de combustível', 'Fuel filter', 'show', 'lamp', ['FILTER', 'LR'], `ENG PARAMETERS|MONITOR
    #IF THE OTHER COMES ON TOO
    LAND|AS SOON AS PRACTICAL`),
  T('fuel', 'fuellow', 'Combustível com pressão baixa', 'Fuel pressure low', 'show', 'lamp', ['FUEL_LOW', 'LR'], `FUEL PUMP|ONE ON
    #BOTH ON AND THE LIGHT STAYS
    ALTITUDE|15000 FT OR BELOW
    -OR
    OPPOSITE FUEL PUMP|ON
    CROSSFEED|OPEN
    FUEL BALANCE|MONITOR`),
  T('fuel', 'fuelcold', 'Combustível frio', 'Fuel temperature low', 'show', 'lamp', ['FUEL_COLD', 'LR'], 'ALTITUDE|DESCEND TO WARMER AIR\nFUEL FILTER LIGHT|MONITOR'),

  T('smoke', 'smokecabin', 'Fogo ou fumaça na cabine', 'Cabin fire or smoke', 'show', 'smoke', 'SMOKE_CABIN', `!OXYGEN MASKS|DON, 100 %
    !RECIRC + GASPER|OFF
    !SMOKE GOGGLES|DON
    !CREW COMM|ESTABLISH
    FIRE EXTINGUISHER|AS REQUIRED
    SMOKE CLEARING LIST|IF REQUIRED
    LAND|NEAREST SUITABLE AIRPORT`),
  T('smoke', 'evacuate', 'Retirar a fumaça', 'Smoke clearing', 'list', 'normal', null, `#IF PRESSURIZED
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
  T('smoke', 'smokeair', 'Fumaça do ar-condicionado', 'Air conditioning smoke', 'show', 'smoke', ['SMOKE_AIR', 'LR'], `T6 + NH + NL|CHECK BOTH ENGINES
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
  T('smoke', 'smokeelec', 'Fumaça elétrica', 'Electrical smoke', 'show', 'smoke', 'SMOKE_ELEC', `APU GEN|OFF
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
  T('smoke', 'smokebag', 'Fumaça no bagageiro', 'Baggage smoke', 'show', 'bag', 'SMOKE_BAG', `!BAGGAGE BOTTLE|DISCHARGE
    RECIRC + GASPER|OFF
    ALTITUDE|MAINTAIN
    LAND|WITHIN 60 MIN`),
  T('smoke', 'smokewc', 'Fumaça no banheiro', 'Toilet smoke', 'show', 'smoke', 'SMOKE_TOILET', `RECIRC FANS|OFF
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
  T('ctl', 'flapasym', 'Flap assimétrico', 'Flap asymmetry', 'show', 'flap', 'FLAP_ASYM', `FLAP RST + LEVER|DO NOT USE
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
  T('hyd', 'level', 'Nível baixo', 'Reservoir low level', 'show', 'lamp', ['HYD_LEVEL', 'GB'], 'HYD QUANTITY|MONITOR\n#IF EMPTY\nELEC PUMP (AFFECTED)|OFF\nSYSTEM LOST LIST|PERFORM'),
  T('hyd', 'resair', 'Reservatório sem ar', 'Reservoir low pressure', 'show', 'lamp', 'HYD_AIR', '#IN FLIGHT\nHYD PRESSURE|MONITOR\n#ON GROUND\nENG OR APU BLEED|OPEN\n-STAYS ON: DO NOT TAKE OFF'),
  T('hyd', 'hydfilter', 'Filtro hidráulico', 'Hydraulic filter', 'show', 'lamp', ['HYD_FILT', 'GB'], 'FLIGHT|CONTINUE\nAFTER LANDING|REPORT'),
  T('hyd', 'hydhot', 'Fluido superaquecido', 'Fluid overheat', 'show', 'lamp', ['HYD_OVHT', 'GB'], 'LAND|AS SOON AS PRACTICAL'),
  T('hyd', 'gearno', 'Trem não desce', 'Gear does not extend', 'real', 'gear', 'GEAR_CTL', `GEAR LEVER|DOWN
    OVERRIDE SWITCH|DOORS
    -WAIT 3 S
    OVERRIDE SWITCH|GEAR/DOORS
    GEAR LIGHTS|CHECK 3 GREEN
    OVERRIDE SWITCH|NORMAL
    #IF IT STILL DOES NOT EXTEND
    ${FREEFALL}`),
  T('hyd', 'gearind', 'Luzes do trem em desacordo', 'Gear lights disagree', 'show', 'lamp', 'GEAR_IND', 'GEAR LIGHTS|TEST\nGEAR LEVER|CYCLE\nGEAR LIGHTS|TRUST THE RIGHT SEQUENCE'),
  T('hyd', 'gearup', 'Alavanca não sobe', 'Gear lever will not go up', 'list', 'list', null, '!DOWNLOCK REL|PRESS\n!GEAR LEVER|UP'),
  T('hyd', 'antiskid', 'Antiderrapante', 'Anti-skid', 'real', 'lost', ['ANTISKID', 'IO'], `-INOP SHOWS WITH THE GEAR LEVER DOWN
    ANTI-SKID (AFFECTED)|OFF
    AFTER TOUCHDOWN|REVERSE FIRST
    BRAKES|LIGHT, ON AND OFF
    LANDING DISTANCE|X 1.80, FLAPS 45`),
  T('hyd', 'steer', 'Direção do nariz', 'Nose wheel steering', 'real', 'lost', 'STEER', `ANTI-SKID|CHECK ON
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
  T('ice', 'propice', 'Degelo da hélice', 'Propeller heat', 'show', 'lamp', ['PROP_ICE', 'LR'], 'PROP DE-ICE|OTHER TIMER\n#IF THE LIGHT STAYS ON\nICING|EXIT / AVOID'),
  T('ice', 'inlet', 'Entrada de ar do motor', 'Engine air inlet', 'real', 'mend', ['INLET', 'LR'], 'ENG BLEEDS|LOW OR AUTO\nINLET DE-ICE (AFFECTED)|OFF\nICING|EXIT / AVOID'),
  T('ice', 'pitot', 'Aquecimento do pitot', 'Pitot heat', 'real', 'lost', ['PITOT', 'LRA'], 'AIRSPEED + ALTITUDE|CROSSCHECK\nICING|EXIT / AVOID'),
  T('ice', 'aoa', 'Sensor de ângulo de ataque', 'Angle of attack sensor', 'show', 'lamp', ['AOA', 'LR'], 'AOA HEAT (AFFECTED)|OFF\n#IF BOTH ARE LOST\nAIRSPEED|APPROACH SPEED + 5 KT\nLANDING DISTANCE|+ 5 %'),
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
  T('nav', 'apcomp', 'Computador do piloto automático', 'Autopilot computer', 'real', 'ap', ['AP_COMP', 'N12'], 'AP TRANSFER|OTHER COMPUTER\nAUTOPILOT|ENGAGE\n#IF IT DROPS AGAIN\nAUTOPILOT|OFF'),
  T('nav', 'apservo', 'Servo do piloto automático', 'Autopilot servo', 'show', 'lamp', ['AP_SERVO', 'AER'], 'AUTOPILOT|OFF\nAP TRANSFER|OTHER COMPUTER\nAUTOPILOT|ENGAGE\n#IF THE LIGHT RETURNS\nAUTOPILOT|OFF'),
  T('nav', 'aptrim', 'Compensação do piloto autom.', 'Autopilot trim', 'show', 'lamp', 'AP_TRIM', 'CONTROL WHEEL|HOLD FIRMLY\nAUTOPILOT|OFF\nAP TRANSFER|OTHER COMPUTER\nAUTOPILOT|ENGAGE'),
  T('nav', 'hardover', 'Piloto automático puxa forte', 'Autopilot hardover', 'list', 'list', null, 'AUTOPILOT|OFF\nAIRPLANE|RECOVER BY HAND'),
  T('nav', 'gpws', 'GPWS falhou ou alarme falso', 'GPWS failed or false alert', 'list', 'list', null, 'FLIGHT|CONTINUE\n#IF THE ALERT IS FALSE\nGPWS BREAKER J25|PULL'),

  T('land', 'ditching', 'Pouso na água', 'Ditching', 'list', 'normal', null, `ATC + CABIN CREW|NOTIFY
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
  T('land', 'forced', 'Pouso forçado', 'Forced landing', 'list', 'normal', null, `AIRSPEED|1.3 VS MIN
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
  T('land', 'evac', 'Evacuação', 'Evacuation', 'list', 'normal', null, `!PARK BRAKE|SET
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
  T('land', 'bird', 'Colisão com pássaro', 'Bird strike', 'list', 'list', null, `#COCKPIT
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
  T('land', 'cold', 'Pouso abaixo de -40 °C', 'Landing below -40 °C', 'list', 'normal', null, 'DESCENT RATE|BELOW 300 FPM\nAFTER LANDING|REPORT'),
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
const get = (s: Sim, n: string): number => s.get(n, 'number'), on = (s: Sim, n: string): boolean => s.get(n, 'bool') > 0, sw = (s: Sim, id: string): number => get(s, 'L:EMB120_SW_' + id), out = (s: Sim, id: string): boolean => on(s, 'L:EMB120_CB_' + id);
const pct = (s: Sim, n: string): number => s.get(n, 'percent'), two = (f: (i: number) => boolean): boolean => f(1) && f(2), kt = (s: Sim): number => s.get('AIRSPEED INDICATED', 'knots'), ft = (s: Sim): number => s.get('INDICATED ALTITUDE', 'feet');
const flap = (s: Sim): number => s.get('TRAILING EDGE FLAPS LEFT ANGLE', 'degrees'), legs = (s: Sim, f: (v: number) => boolean): boolean => ['LEFT', 'CENTER', 'RIGHT'].every((g) => f(pct(s, `GEAR ${g} POSITION`)));
const alt = (s: Sim, i: number): boolean => on(s, `GENERAL ENG MASTER ALTERNATOR:${i}`), pumps = (i: number): string[] => (i === 1 ? ['PMP_LF', 'PMP_LR'] : ['PMP_RF', 'PMP_RR']);
export const MEASURES: Record<string, (s: Sim, i: number) => boolean> = {
  'POWER LEVER|FLT IDLE': (s, i) => pct(s, `GENERAL ENG THROTTLE LEVER POSITION:${i}`) < 3, 'POWER LEVERS|FLT IDLE': (s) => two((k) => pct(s, `GENERAL ENG THROTTLE LEVER POSITION:${k}`) < 3),
  'CONDITION LEVER|FEATHER': (s, i) => pct(s, `GENERAL ENG PROPELLER LEVER POSITION:${i}`) < 3, 'CONDITION LEVER|FUEL CUTOFF': (s, i) => pct(s, `GENERAL ENG MIXTURE LEVER POSITION:${i}`) < 1, 'CONDITION LEVERS|FUEL CUTOFF': (s) => two((k) => pct(s, `GENERAL ENG MIXTURE LEVER POSITION:${k}`) < 1),
  'CONDITION LEVERS|MAX RPM': (s) => two((k) => pct(s, `GENERAL ENG PROPELLER LEVER POSITION:${k}`) > 97), 'ELEC FEATHER|FEATHER': (s, i) => sw(s, `FTHR${i}`) > 0, 'ELEC FEATHER|FEATHER IF NEEDED': (s, i) => sw(s, `FTHR${i}`) > 0 || on(s, `PROP FEATHERED:${i}`),
  'FIRE HANDLE|PULL': (s, i) => on(s, `L:EMB120_FIRE_HANDLE_${i}`), 'FIRE HANDLES|PULL BOTH': (s) => two((k) => on(s, `L:EMB120_FIRE_HANDLE_${k}`)), 'BOTTLE A|DISCHARGE': (s, i) => get(s, 'L:EMB120_AGENT_A') === i, 'BOTTLE B|DISCHARGE': (s, i) => get(s, 'L:EMB120_AGENT_B') === i, 'BOTTLE B|IF REQUIRED': (s, i) => get(s, 'L:EMB120_AGENT_B') === i, 'BAGGAGE BOTTLE|DISCHARGE': (s) => get(s, 'L:EMB120_AGENT_BAG') > 0,
  'MAIN GEN (AFFECTED)|OFF': (s, i) => !alt(s, i), 'MAIN GEN (AFFECTED)|ON': (s, i) => alt(s, i), 'MAIN GENS|OFF': (s) => two((k) => !alt(s, k)), 'MAIN GENS|ON': (s) => two((k) => alt(s, k)), 'MAIN GEN 1|ON': (s) => alt(s, 1), 'MAIN GEN 2|ON': (s) => alt(s, 2), 'MAIN GEN 2|OFF': (s) => !alt(s, 2),
  'AUX GEN (AFFECTED)|OFF': (s, i) => sw(s, `AUXG${i}`) === 0, 'AUX GENS|OFF': (s) => two((k) => sw(s, `AUXG${k}`) === 0), 'AUX GENS|ON': (s) => two((k) => sw(s, `AUXG${k}`) > 0), 'AUX GEN 1|ON': (s) => sw(s, 'AUXG1') > 0, 'AUX GEN 1|OFF': (s) => sw(s, 'AUXG1') === 0,
  'ELEC EMERGENCY|EMERG': (s) => sw(s, 'EMERG') > 0, 'ELEC EMERGENCY|NORMAL': (s) => sw(s, 'EMERG') === 0, 'PWR SELECT|OFF': (s) => !on(s, 'ELECTRICAL MASTER BATTERY:1') && sw(s, 'EXT') === 0, 'PWR SELECT|BATT': (s) => on(s, 'ELECTRICAL MASTER BATTERY:1'), 'BUS TIES|OFF': (s) => two((k) => sw(s, `TIE${k}`) === 0), 'BUS TIE 1|OFF': (s) => sw(s, 'TIE1') === 0, 'BUS TIE 1|ON': (s) => sw(s, 'TIE1') > 0, 'BUS TIE 2|OFF': (s) => sw(s, 'TIE2') === 0,
  'INVERTER (AFFECTED)|OFF': (s, i) => sw(s, `INV${i}`) === 0, 'INVERTERS|OFF': (s) => two((k) => sw(s, `INV${k}`) === 0), 'RADIO MASTER NORMAL|OFF': (s) => sw(s, 'RMN') === 0, 'RADIO MASTER NORMAL|CHECK ON': (s) => sw(s, 'RMN') > 0, 'BACKUP BATT|OFF': (s) => sw(s, 'BKB') === 0,
  'APU + APU GEN|START / ON': (s) => pct(s, 'APU PCT RPM') > 95 && on(s, 'APU GENERATOR SWITCH:1'), 'APU GEN|OFF': (s) => !on(s, 'APU GENERATOR SWITCH:1'), 'APU|SHUT DOWN': (s) => pct(s, 'APU PCT RPM') < 50, 'APU MASTER|OFF': (s) => get(s, 'L:EMB120_APU_MASTER') === 0, 'APU BLEED|CLOSE': (s) => !on(s, 'BLEED AIR APU'), 'APU BLEED (IF LEFT)|CLOSE': (s) => !on(s, 'BLEED AIR APU'),
  'APU SHUTOFF/EXTG|CLOSE': (s) => sw(s, 'APUSOV') > 0, 'APU SHUTOFF/EXTG|EXTG': (s) => sw(s, 'APUSOV') === 2, 'BREAKER C15|PULL': (s) => out(s, 'C15'),
  'AUTOFEATHER|OFF': (s) => sw(s, 'AFTHR') === 0, 'PROP SYNC|OFF': (s) => sw(s, 'PSYNC') === 0, 'FUEL PUMPS (AFFECTED)|OFF': (s, i) => pumps(i).every((k) => sw(s, k) === 0), 'RIGHT FUEL PUMPS|OFF': (s) => pumps(2).every((k) => sw(s, k) === 0), 'FUEL PUMP|ONE ON': (s, i) => pumps(i).some((k) => sw(s, k) === 2), 'OPPOSITE FUEL PUMP|ON': (s, i) => pumps(3 - i).some((k) => sw(s, k) === 2), 'CROSSFEED|OPEN': (s) => sw(s, 'XFEED') > 0, 'CROSSFEED|CLOSE': (s) => sw(s, 'XFEED') === 0,
  'EEC (AFFECTED)|MAN': (s, i) => sw(s, `EEC${i}`) === 0, 'BETA BREAKER C2 / C3|PULL AFFECTED': (s, i) => out(s, `C${1 + i}`), 'IGNITION|AUTO': (s, i) => get(s, `TURB ENG IGNITION SWITCH EX1:${i}`) === 1, 'IGNITION|OFF': (s, i) => get(s, `TURB ENG IGNITION SWITCH EX1:${i}`) === 0,
  'ENG BLEED (AFFECTED)|CLOSE': (s, i) => sw(s, `BLD${i}`) === 0, 'ENG BLEED (AFFECTED)|LOW': (s, i) => sw(s, `BLD${i}`) === 1, 'ENG BLEED (AFFECTED)|AUTO': (s, i) => sw(s, `BLD${i}`) === 2, 'ENG BLEEDS|LOW OR AUTO': (s) => two((k) => sw(s, `BLD${k}`) > 0), 'ENG BLEEDS|CLOSE': (s) => two((k) => sw(s, `BLD${k}`) === 0), 'CROSSBLEED|OPEN': (s) => sw(s, 'XBLD') > 0, 'CROSSBLEED|CLOSE': (s) => sw(s, 'XBLD') === 0,
  'PACK (AFFECTED)|OFF': (s, i) => sw(s, `PACK${i}`) === 0, 'PACK (AFFECTED)|LOW': (s, i) => sw(s, `PACK${i}`) === 1, 'PACK (AFFECTED)|NORM': (s, i) => sw(s, `PACK${i}`) === 2, 'PACK (AFFECTED)|LOW OR NORM': (s, i) => [1, 2].includes(sw(s, `PACK${i}`)), 'PACKS|OFF': (s) => two((k) => sw(s, `PACK${k}`) === 0), 'TEMP KNOB (AFFECTED)|FULL COLD': (s, i) => sw(s, `TEMP${i}`) <= 5, 'RAM AIR|OPEN': (s) => sw(s, 'RAM') > 0,
  'PRESS MODE|MAN': (s) => sw(s, 'PRSYS') === 1, 'PRESS MODE|DUMP': (s) => sw(s, 'PRSYS') === 2, 'RECIRC + GASPER|OFF': (s) => two((k) => sw(s, `RECIRC${k}`) === 0) && sw(s, 'GASP') === 0, 'RECIRC FANS|OFF': (s) => two((k) => sw(s, `RECIRC${k}`) === 0), 'ALTITUDE|25000 FT OR BELOW': (s) => ft(s) <= 25200, 'ALTITUDE|15000 FT OR BELOW': (s) => ft(s) <= 15200,
  'LANDING GEAR|DOWN': (s) => legs(s, (v) => v > 99), 'LANDING GEAR|UP': (s) => legs(s, (v) => v < 1), 'FLAPS|15': (s) => Math.abs(flap(s) - 15) < 1, 'FLAPS|25': (s) => Math.abs(flap(s) - 25) < 1, 'FLAPS|45': (s) => Math.abs(flap(s) - 45) < 1,
  'FREE FALL SELECTOR|EMERGENCY': (s) => on(s, 'L:EMB120_FF_SEL'), 'NOSE GEAR|PULL, WAIT GREEN': (s) => pct(s, 'GEAR CENTER POSITION') > 99, 'LEFT GEAR|PULL, WAIT GREEN': (s) => pct(s, 'GEAR LEFT POSITION') > 99, 'RIGHT GEAR|PULL, WAIT GREEN': (s) => pct(s, 'GEAR RIGHT POSITION') > 99, 'GEAR LIGHTS|CHECK 3 GREEN': (s) => legs(s, (v) => v > 99),
  'OVERRIDE SWITCH|DOORS': (s) => get(s, 'L:EMB120_GEAR_OVRD') >= 1, 'OVERRIDE SWITCH|GEAR/DOORS': (s) => get(s, 'L:EMB120_GEAR_OVRD') === 2, 'AILERON DISCONNECT|PULL': (s) => on(s, 'L:EMB120_AIL_DISC'), 'ELEVATOR DISCONNECT|PULL': (s) => on(s, 'L:EMB120_ELEV_DISC'),
  'AUTOPILOT|OFF': (s) => !on(s, 'AUTOPILOT MASTER'), 'AUTOPILOT|ENGAGE': (s) => on(s, 'AUTOPILOT MASTER'), 'YAW DAMPER|OFF': (s) => !on(s, 'AUTOPILOT YAW DAMPER'), 'RUDDER SW (AFFECTED)|OFF': (s, i) => sw(s, `RUD${i}`) === 0, 'GREEN RUDDER SW|OFF': (s) => sw(s, 'RUD1') === 0, 'GREEN RUDDER SW|ON': (s) => sw(s, 'RUD1') > 0, 'BLUE RUDDER SW|OFF': (s) => sw(s, 'RUD2') === 0, 'BOTH RUDDER SW|OFF': (s) => two((k) => sw(s, `RUD${k}`) === 0), 'BOTH RUDDER SW|ON': (s) => two((k) => sw(s, `RUD${k}`) > 0),
  'BREAKERS D19 D20 D21|PULL FOR COMPUTER 1': (s) => ['D19', 'D20', 'D21'].every((b) => out(s, b)), 'BREAKERS D22 D23 D24|PULL FOR COMPUTER 2': (s) => ['D22', 'D23', 'D24'].every((b) => out(s, b)), 'AHRS BREAKERS|PULL BOTH': (s, i) => (i === 1 ? ['G18', 'G19'] : ['G20', 'G21']).every((b) => out(s, b)), 'BREAKERS H8 + J25|PULL': (s) => out(s, 'H8') && out(s, 'J25'), 'GPWS BREAKER H27|PULL IF REQUIRED': (s) => out(s, 'H27'), 'GPWS BREAKER J25|PULL': (s) => out(s, 'J25'),
  'GREEN ELEC PUMP|OFF': (s) => sw(s, 'HYD1') === 0, 'BLUE ELEC PUMP|OFF': (s) => sw(s, 'HYD2') === 0, 'ELEC HYD PUMPS|OFF': (s) => two((k) => sw(s, `HYD${k}`) === 0), 'ELEC PUMP (AFFECTED)|ON': (s, i) => sw(s, `HYD${i}`) === 2, 'ELEC PUMP (AFFECTED)|OFF': (s, i) => sw(s, `HYD${i}`) === 0,
  'EMERG LIGHTS|OFF, ON FOR APPROACH': (s) => sw(s, 'EMLT') === 0, 'ELT|ON': (s) => sw(s, 'ELT') > 0,
  'ANTI-SKID|OFF': (s) => sw(s, 'ASK_O') + sw(s, 'ASK_I') === 0, 'ANTI-SKID|CHECK ON': (s) => sw(s, 'ASK_O') > 0 && sw(s, 'ASK_I') > 0, 'ANTI-SKID (AFFECTED)|OFF': (s, i) => sw(s, i === 1 ? 'ASK_O' : 'ASK_I') === 0, 'W/S HEAT (AFFECTED)|OFF': (s, i) => sw(s, `WSH${i}`) === 0, 'R WINDSHIELD HEAT|OFF': (s) => sw(s, 'WSH2') === 0, 'INLET DE-ICE (AFFECTED)|OFF': (s, i) => sw(s, `INL${i}`) === 0, 'AOA HEAT (AFFECTED)|OFF': (s, i) => sw(s, `AOA${i}`) === 0, 'SLIP HEAT|OFF': (s) => sw(s, 'SLIP') === 0, 'STALL SWITCH (AFFECTED)|OFF': (s, i) => sw(s, `STLS${i}`) > 0,
  'DE-ICE BOOTS|OFF': (s) => sw(s, 'LETMR') === 1, 'DE-ICE BOOTS|TIMER 1 OR 2': (s) => sw(s, 'LETMR') !== 1, 'AIRSPEED|ABOVE 165 KT': (s) => kt(s) > 165, 'AIRSPEED|BELOW 200 KT': (s) => kt(s) < 200, 'AIRSPEED|BELOW 140 KT': (s) => kt(s) < 140, 'AIRSPEED|125 KT MIN': (s) => kt(s) >= 125, 'AIRSPEED|110 KT OR MORE': (s) => kt(s) >= 110,
  'DSPL XFR (AFFECTED)|PRESS': (s, i) => sw(s, `DSPX_${i}`) > 0, 'ATT + HDG XFR (AFFECTED)|PRESS': (s, i) => sw(s, `ATTX_${i}`) > 0 && sw(s, `HDGX_${i}`) > 0, 'COMPOSITE (AFFECTED)|EHSI': (s, i) => sw(s, `COMP_${i}`) === 2, 'PARK BRAKE|SET': (s) => on(s, 'BRAKE PARKING POSITION'), 'SEAT BELTS|ON': (s) => sw(s, 'BELTS') > 0, 'NO SMOKING|ON': (s) => sw(s, 'NOSMK') === 2, 'EMERG LIGHTS|ON': (s) => sw(s, 'EMLT') === 2, 'TRANSPONDER|7700': (s) => s.get('TRANSPONDER CODE:1', 'number') === 7700,
};
/** Steps done by a tap here, since the cockpit has no way to do them: the bottles. */
export const BOTTLES: Record<string, string> = { 'BOTTLE A|DISCHARGE': 'A', 'BOTTLE B|DISCHARGE': 'B', 'BOTTLE B|IF REQUIRED': 'B', 'BAGGAGE BOTTLE|DISCHARGE': 'BAG' };
