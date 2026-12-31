// Writes the EMB-120ER SimObject's configuration from tools/dims.mjs and tools/cockpit-layout.mjs, so geometry, weights and
// positions stay consistent with the proxy model: aircraft.cfg, flight_model.cfg, engines.cfg, systems.cfg, cockpit.cfg,
// cameras.cfg, gameplay.cfg, model/model.cfg + XML behaviours, panel/panel.cfg, sound/sound.cfg, texture/texture.cfg.
//
// Value tags in the comments: (sources, see dims.mjs) or [EST] (our estimate, to tune in flight tests).
// The turbine tables come from tools/data/engine-tables.txt (0.8.34).
//
// Usage: node tools/make-cfgs.mjs <aircraft dir>
import * as FP from './fuel-logic.mjs';
import { APU_MASTER, SWITCH_LOGIC, PUSH, hold } from './overhead-switches.mjs';
import { LIST } from './lib/breaker-nodes.mjs';
import { generateSound } from './make-sound.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as D from './dims.mjs';
import * as FFL from './lib/gear-free-fall.mjs';
import * as OPN from './lib/cockpit-openings.mjs';
import { CDU, CHPK, EFSW, LIGHT_KNOBS, MASK_TEST, O2_KNOBS, O2_SWITCHES, PAX_OXY, UNITS } from './cockpit-layout.mjs';
import { MFD_KEYS } from './lib/mfd-keys.mjs';
import { PAGE } from './lib/page.mjs';

/**
 * "Power:min W,max W,min V" of a circuit that takes `watts` at 28 V. The sim reads the watts at the minimum voltage and keeps the resistance, so the 28 V
 * figure written as it is (until 0.8.7) took 2.8 times more: some 1,400 A with a starter on, a flat battery in a minute and a half, and then, every circuit
 * getting less than its min W, all of them off at once. The min is 2 %: a weak bus dims the aircraft, it does not switch it off.
 */
const circuitPower = (watts, minV) => { const w = watts * (minV / 28) ** 2; return `${(w * 0.02).toFixed(2)},${w.toFixed(1)},${minV}`; };
import { FMC_KEYS } from './fmc.mjs';
import { RPM } from './lib/prop.mjs';

const [, , dir] = process.argv;
if (!dir) { console.error('usage: node tools/make-cfgs.mjs <aircraft dir>'); process.exit(2); }
const here = dirname(fileURLToPath(import.meta.url));
const P = (a) => D.cfgPos(a).join(', ');
const f2 = (v) => Math.round(v * 100) / 100;
const lb = (kg) => Math.round(kg * D.KG_LB);
// cfg/xml files are written in plain ASCII (accents stripped), CRLF, as the sim's own files
const ascii = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x00-\x7f]/g, '?');
const out = (rel, text) => { const p = join(dir, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, ascii(text).replace(/\n/g, '\r\n')); console.log('wrote', rel); };
const tables = Object.fromEntries(readFileSync(join(here, 'data/engine-tables.txt'), 'utf8').trim().split('\n').map((l) => l.split(' = ').map((s) => s.trim())));

const W = D.WING;
const ft2 = (m2) => f2(m2 * D.FT * D.FT);
const ftv = (m) => f2(m * D.FT);
const finMid = { x: D.FIN.rootLE - 0.5 * D.FIN.height * Math.tan((D.FIN.leSweepDeg * Math.PI) / 180) - 0.25 * (D.FIN.rootChord + D.FIN.tipChord) / 2, z: D.FIN.rootZ + D.FIN.height / 2 };
const htQc = { x: D.HT.rootLE - 0.25 * (D.HT.rootChord + D.HT.tipChord) / 2 - (D.HT.span / 6) * Math.tan((D.HT.leSweepDeg * Math.PI) / 180), z: D.FIN.rootZ + D.FIN.height + 0.06 };
const fuelGal = Math.round((D.WEIGHTS.fuelLitresPerWing / 3.78541) * 10) / 10, unusableGal = Math.round((D.WEIGHTS.unusableLitres / 2 / 3.78541) * 10) / 10;
// mass properties of the empty aircraft from Roskam radii of gyration for twin turboprops (Rx 0.25, Ry 0.38, Rz 0.39) [EST]
const slug = lb(D.WEIGHTS.empty) / 32.174, bFt = D.WING.span * D.FT, lFt = D.LENGTH * D.FT;
const moi = { roll: Math.round(slug * ((bFt * 0.25) / 2) ** 2), pitch: Math.round(slug * ((lFt * 0.38) / 2) ** 2), yaw: Math.round(slug * (((bFt + lFt) / 2) * 0.39 / 2) ** 2) };
const groundFt = D.GROUND_Z * D.FT;

// =====================================================================================================================================
out('aircraft.cfg', `[VERSION]
major = 1
minor = 0

[GENERAL]
atc_type = "EMBRAER"
atc_model = "E120"
Category = "airplane"
performance = "Protótipo: desempenho ainda não validado em voo."
icao_type_designator = "E120"
icao_manufacturer = "EMBRAER"
icao_model = "EMB-120 Brasilia"
icao_engine_type = "Turboprop"
icao_engine_count = 2
icao_WTC = "M"
icao_generic = 0

[PILOT]
pilot = "Pilot_Male_Uniform"
copilot = "Pilot_Female_Uniform"
instructor = "Pilot_Male_Uniform"
pilot_default_animation = "Idle1_PoseAirliner"
copilot_default_animation = "Idle2_PoseAirliner"
pilot_attach_node = "PILOT_0"
copilot_attach_node = "PILOT_1"

[SERVICES]
FUELTRUCK = 1
BAGGAGE_LOADER = 1
CATERING_TRUCK = 0
BOARDING_RAMP = 0
GROUND_POWER_UNIT = 1
PUSHBACK = 1
SMALL_PUSHBACK = 0
MARSHALLER = 1
JETWAY = 0

[EFFECTS]
wake = fx_wake
water = fx_spray
dirt = fx_tchdrt
concrete = fx_sparks
touchdown = fx_tchdwn_s, 1

[FLTSIM.0]
title = "Embraer EMB-120ER Brasilia (protótipo)"
model = ""
panel = ""
sound = ""                                 ; native PW118 twin-turboprop soundpack in sound/ (tools/make-sound.mjs)
texture = ""
kb_checklists = ""
kb_reference = ""
description = "EMB-120ER Brasilia, protótipo voável: modelo 3D provisório com as dimensões reais, aviônica Collins EFIS-85."
wip_indicator = 2
ui_manufacturer = "Embraer"
ui_type = "EMB-120ER Brasilia"
ui_variation = "Passaredo (PT-SLE)"
ui_typerole = "Twin Engine Prop"
ui_createdby = "Gustavo De Conti"
ui_thumbnailfile = ""
ui_certified_ceiling = 32000
ui_max_range = 940
ui_autonomy = 4
ui_fuel_burn_rate = 1150
atc_id = "PT-SLE"
atc_id_enable = 0
atc_airline = "PASSAREDO"
atc_flight_number = ""
atc_heavy = 0
atc_parking_types = "RAMP"
atc_parking_codes = ""
atc_id_color = ""
atc_id_font = ""
isAirTraffic = 0
isUserSelectable = 1
`);

// =====================================================================================================================================
const empty = D.cfgPos([D.MAC * 0.25 - 0.23 * D.MAC, 0, -0.30]); // empty CG at ~23 % MAC [EST]
const st = (name, x, y, z, w) => `${w}, ${P([x, y, z])}, ${name}`;
out('flight_model.cfg', `[VERSION]
major = 1
minor = 0

; Positions in feet from the datum (datum = nose tip; LEMAC 314.45 in behind it). Model origin = 25 % MAC.
[WEIGHT_AND_BALANCE]
max_gross_weight = ${lb(D.WEIGHTS.mtow)}                 ; ${D.WEIGHTS.mtow} kg
empty_weight = ${lb(D.WEIGHTS.empty)}                    ; ${D.WEIGHTS.empty} kg, equipped empty
reference_datum_position = ${f2(D.DATUM_X * D.FT)}, 0, 0
empty_weight_CG_position = ${empty.join(', ')}
CG_forward_limit = 0.195                  ; 19.5 % MAC
CG_aft_limit = 0.435                      ; 43.5 % MAC
empty_weight_pitch_MOI = ${moi.pitch}
empty_weight_roll_MOI = ${moi.roll}
empty_weight_yaw_MOI = ${moi.yaw}
empty_weight_coupled_MOI = 0
activate_mach_limit_based_on_cg = 0
activate_cg_limit_based_on_mach = 0
max_number_of_stations = 8
; weight (lb), lon, lat, vert, name, type (1 pilot, 2 copilot, 3 passenger... 5 cargo) -- cabin: 30 seats in 10 rows of 1+2 at 31 in
station_load.0 = ${st('TT:MENU.PAYLOAD.PILOT, 1', D.EYE.x - 0.25, -D.EYE.y, -0.35, 190)}
station_load.1 = ${st('TT:MENU.PAYLOAD.COPILOT, 2', D.EYE.x - 0.25, D.EYE.y, -0.35, 190)}
station_load.2 = ${st('Comissaria, 3', 4.25, -0.6, -0.35, 150)}
station_load.3 = ${st('Passageiros fileiras 1-3, 3', 2.21, 0, -0.35, 9 * 170)}
station_load.4 = ${st('Passageiros fileiras 4-7, 3', -0.15, 0, -0.35, 12 * 170)}
station_load.5 = ${st('Passageiros fileiras 8-10, 3', -2.51, 0, -0.35, 9 * 170)}
station_load.6 = ${st('Bagageiro traseiro, 5', -4.8, 0, -0.30, 600)}
station_load.7 = ${st('Bagageiro dianteiro, 5', 4.75, 0.6, -0.30, 100)}

[CONTACT_POINTS]
static_pitch = 0
static_cg_height = ${f2(-groundFt - 0.3 * D.FT)}
gear_system_type = 1
tailwheel_lock = 0
max_number_of_points = 10
gear_locked_on_ground = 1
gear_locked_above_speed = -1
emergency_extension_type = 2 ; free fall
max_speed_full_steering = 10
max_speed_decreasing_steering = 30
min_available_steering_angle_pct = 0.15
max_speed_full_steering_castering = 20
max_speed_decreasing_steering_castering = 40
min_castering_angle = 0.05236
max_castering_angle = 3.14159265358979
; class, lon, lat, vert, impact, brake map, wheel radius, steer, static compression, max/static, damping, ext time, retr time,
; sound, airspeed limit retraction, airspeed damage, spring exponent (4 made the last inches as hard as a stop). The points are the wheels with the struts fully out: one static compression below the parked
; ground, so a new travel does not change the parked height. Travel and damping [EST]. Tyres 18 x 5.5 / 24 x 7.25; tiller +-50 deg; VLO 200 kt
point.0 = 1, ${P([D.GEAR.noseX, 0, D.GROUND_Z - D.STRUT.nose])}, 1600, 0, ${f2(D.GEAR.noseTyre / 2 * D.FT)}, 50, ${f2(D.STRUT.nose * D.FT)}, ${D.STRUT.noseRatio}, 0.45, 7, 7, 0, 200, 230, 1
point.1 = 1, ${P([D.GEAR.mainX, -D.NACELLE_Y, D.GROUND_Z - D.STRUT.main])}, 1800, 1, ${f2(D.GEAR.mainTyre / 2 * D.FT)}, 0, ${f2(D.STRUT.main * D.FT)}, ${D.STRUT.mainRatio}, 0.45, 7, 7, 2, 200, 230, 1
point.2 = 1, ${P([D.GEAR.mainX, D.NACELLE_Y, D.GROUND_Z - D.STRUT.main])}, 1800, 2, ${f2(D.GEAR.mainTyre / 2 * D.FT)}, 0, ${f2(D.STRUT.main * D.FT)}, ${D.STRUT.mainRatio}, 0.45, 7, 7, 3, 200, 230, 1
point.3 = 2, ${P([D.wingLE(W.semi) - 0.6, -W.semi, D.wingZ(W.semi)])}, 300, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0
point.4 = 2, ${P([D.wingLE(W.semi) - 0.6, W.semi, D.wingZ(W.semi)])}, 300, 0, 0, 0, 0, 0, 0, 0, 0, 6, 0, 0
point.5 = 2, ${P([D.NOSE_X, 0, -0.28])}, 300, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0
point.6 = 2, ${P([-8.6, 0, 0.05])}, 300, 0, 0, 0, 0, 0, 0, 0, 0, 7, 0, 0
point.7 = 2, ${P([-5.0, 0, -1.05])}, 300, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0
point.8 = 2, ${P([-10.6, 0, D.FIN.rootZ + D.FIN.height + 0.1])}, 300, 0, 0, 0, 0, 0, 0, 0, 0, 7, 0, 0
point.9 = 2, ${P([2.0, 0, -1.14])}, 300, 0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0

; Modern MSFS [FUEL_SYSTEM]: 437 US gal usable per wing (3,340 L total, 28 L unusable),
; 2 electric boost pumps per wing (Front/Rear) + 2 engine-driven motive jet pumps, shutoff/fire valves, crossfeed & APU feed.
[FUEL_SYSTEM]
Version = Latest
FuelType = JetA
Engine.1 = Name:LeftEngine#Index:1
Engine.2 = Name:RightEngine#Index:2
APU.1 = Name:APU
Tank.1 = Name:LeftMain#Title:TT:MENU.FUEL.LEFT_MAIN#Capacity:${fuelGal}#UnusableCapacity:${unusableGal}#Position:${P([-0.1, -3.6, D.wingZ(3.6)])}#OutputOnlyLines:LMainToLPumpF,LMainToLPumpR,LMainToLJet
Tank.2 = Name:RightMain#Title:TT:MENU.FUEL.RIGHT_MAIN#Capacity:${fuelGal}#UnusableCapacity:${unusableGal}#Position:${P([-0.1, 3.6, D.wingZ(3.6)])}#OutputOnlyLines:RMainToRPumpF,RMainToRPumpR,RMainToRJet
Pump.1 = Name:LeftFrontPump#Pressure:18#DestinationLine:LPumpFToLJunc#TankFuelRequired:LeftMain#Type:Electric#Index:1
Pump.2 = Name:LeftRearPump#Pressure:18#DestinationLine:LPumpRToLJunc#TankFuelRequired:LeftMain#Type:Electric#Index:2
Pump.3 = Name:RightFrontPump#Pressure:18#DestinationLine:RPumpFToRJunc#TankFuelRequired:RightMain#Type:Electric#Index:3
Pump.4 = Name:RightRearPump#Pressure:18#DestinationLine:RPumpRToRJunc#TankFuelRequired:RightMain#Type:Electric#Index:4
Pump.5 = Name:LeftJetPump#Pressure:14#DestinationLine:LJetToLJunc#TankFuelRequired:LeftMain#Type:EngineDriven#Index:1
Pump.6 = Name:RightJetPump#Pressure:14#DestinationLine:RJetToRJunc#TankFuelRequired:RightMain#Type:EngineDriven#Index:2
Junction.1 = Name:LeftManifold#InputOnlyLines:LPumpFToLJunc,LPumpRToLJunc,LJetToLJunc#OutputOnlyLines:LJuncToValve1
Junction.2 = Name:RightManifold#InputOnlyLines:RPumpFToRJunc,RPumpRToRJunc,RJetToRJunc#OutputOnlyLines:RJuncToValve2,RJuncToAPUValve
Valve.1 = Name:Eng1Shutoff#DestinationLine:Valve1ToEng1#OpeningTime:0.5
Valve.2 = Name:Eng2Shutoff#DestinationLine:Valve2ToEng2#OpeningTime:0.5
Valve.3 = Name:CrossfeedValve#OpeningTime:0.5
Valve.4 = Name:APUShutoff#DestinationLine:APUValveToAPU#OpeningTime:0.5
Line.1 = Name:LMainToLPumpF#Source:LeftMain#Destination:LeftFrontPump
Line.2 = Name:LPumpFToLJunc#Source:LeftFrontPump#Destination:LeftManifold
Line.3 = Name:LMainToLPumpR#Source:LeftMain#Destination:LeftRearPump
Line.4 = Name:LPumpRToLJunc#Source:LeftRearPump#Destination:LeftManifold
Line.5 = Name:LMainToLJet#Source:LeftMain#Destination:LeftJetPump
Line.6 = Name:LJetToLJunc#Source:LeftJetPump#Destination:LeftManifold
Line.7 = Name:RMainToRPumpF#Source:RightMain#Destination:RightFrontPump
Line.8 = Name:RPumpFToRJunc#Source:RightFrontPump#Destination:RightManifold
Line.9 = Name:RMainToRPumpR#Source:RightMain#Destination:RightRearPump
Line.10 = Name:RPumpRToRJunc#Source:RightRearPump#Destination:RightManifold
Line.11 = Name:RMainToRJet#Source:RightMain#Destination:RightJetPump
Line.12 = Name:RJetToRJunc#Source:RightJetPump#Destination:RightManifold
Line.13 = Name:LJuncToValve1#Source:LeftManifold#Destination:Eng1Shutoff
Line.14 = Name:Valve1ToEng1#Source:Eng1Shutoff#Destination:LeftEngine
Line.15 = Name:RJuncToValve2#Source:RightManifold#Destination:Eng2Shutoff
Line.16 = Name:Valve2ToEng2#Source:Eng2Shutoff#Destination:RightEngine
Line.17 = Name:LJuncToXFeed#Source:LeftManifold#Destination:CrossfeedValve
Line.18 = Name:XFeedToRJunc#Source:CrossfeedValve#Destination:RightManifold
Line.19 = Name:RJuncToAPUValve#Source:RightManifold#Destination:APUShutoff
Line.20 = Name:APUValveToAPU#Source:APUShutoff#Destination:APU

[AIRPLANE_GEOMETRY]
wing_area = ${f2(424.46)}                       ;
wing_span = ${ftv(W.span)}
wing_root_chord = ${ftv(W.rootChord)}             ;
wing_camber = 2
wing_thickness_ratio = 0.15               ; NACA 23018 root, 23012 tip
wing_dihedral = ${W.dihedralDeg}                     ;
wing_incidence = ${W.incidenceDeg}                      ; [EST]
wing_twist = ${W.twistDeg}                         ; [EST]
oswald_efficiency_factor = 0.66           ; [EST], with drag_coef_zero_lift: from the one-engine level-off altitudes
wing_winglets_flag = 0
wing_sweep = ${f2((Math.atan2(D.wingLE(0) - 0.25 * W.rootChord - (D.wingLE(W.semi) - 0.25 * W.tipChord), W.semi) * 180) / Math.PI)}                       ; quarter chord, from 0 deg at 66 % chord
wing_pos_apex_lon = ${f2((D.wingLE(0) - D.DATUM_X) * D.FT)}
wing_pos_apex_vert = ${ftv(W.rootZ)}
htail_area = 107.65                       ; gross
htail_span = 22.77                        ;
htail_pos_lon = ${f2((htQc.x - D.DATUM_X) * D.FT)}
htail_pos_vert = ${ftv(htQc.z)}                   ; T-tail
htail_incidence = -1                      ; [EST]
htail_sweep = ${D.HT.leSweepDeg - 3}
htail_thickness_ratio = 0.12
vtail_area = 74.23                        ; exposed, without the dorsal fin
vtail_span = ${ftv(D.FIN.height)}
vtail_sweep = ${D.FIN.leSweepDeg - 4}
vtail_pos_lon = ${f2((finMid.x - D.DATUM_X) * D.FT)}
vtail_pos_vert = ${ftv(finMid.z)}
vtail_thickness_ratio = 0.12
fuselage_length = ${ftv(D.LENGTH)}
fuselage_diameter = ${ftv(2 * D.FUS_RADIUS)}
fuselage_center_pos = ${P([(D.NOSE_X + D.TAIL_X) / 2, 0, 0])}
elevator_area = 41.98                     ;
aileron_area = 31.0                       ;
rudder_area = 22.88                       ;
elevator_up_limit = 25                    ; [EST]
elevator_down_limit = 15                  ; [EST]
aileron_up_limit = 20                     ; [EST]
aileron_down_limit = 20                   ; [EST]
rudder_limit = 30                         ; [EST]
rudder_trim_limit = 15
elevator_trim_limit = 12
spoiler_limit = 0
spoilerons_available = 0
aileron_to_spoileron_gain = 0
min_ailerons_for_spoilerons = 0
min_flaps_for_spoilerons = 0
spoiler_extension_time = 0
spoiler_handle_available = 0
auto_spoiler_available = 0
auto_spoiler_min_speed = 0
positive_g_limit_flaps_up = 2.8
positive_g_limit_flaps_down = 2.0
negative_g_limit_flaps_up = -1.0
negative_g_limit_flaps_down = 0
load_safety_factor = 1.5
elevator_trim_neutral = 0
aileron_to_rudder_scale = 0
flap_to_aileron_scale = 0
fly_by_wire = 0
elevator_elasticity_table = 0:1, 60:1, 272:0.45
aileron_elasticity_table = 0:1, 60:1, 272:0.45
rudder_elasticity_table = 0:1, 60:1, 272:0.4
elevator_trim_elasticity_table = 0:1, 60:1, 272:0.45

; Derivatives: the SDK's turboprop defaults as a starting point [EST]; to tune in flight against the AFM numbers.
[AERODYNAMICS]
lift_coef_pitch_rate = -23
lift_coef_daoa = 0.0
lift_coef_delta_elevator = -1.2
lift_coef_horizontal_incidence = 0.0
lift_coef_flaps = 1.02                    ; stall 11,700 kg: clean 119, flap 15 96, flap 25 90, flap 45 88 KCAS
lift_coef_spoilers = 0.0
drag_coef_zero_lift = 0.030               ; [EST] goes with the torque table: one engine at 11,500 kg levels off near 13,800 ft
drag_coef_flaps = 0.12
drag_coef_gear = 0.025
drag_coef_spoilers = 0.0
side_force_slip_angle = -4.1
side_force_roll_rate = 0.96
side_force_yaw_rate = 4.8
side_force_delta_rudder = -4.4
pitch_moment_horizontal_incidence = 0.0
pitch_moment_delta_elevator = -5.4
pitch_moment_delta_trim = -5.4
pitch_moment_pitch_damping = -380
pitch_moment_aoa_0 = -0.08
pitch_moment_daoa = 0.0
pitch_moment_flaps = -0.05
pitch_moment_gear = 0.008
pitch_moment_spoilers = 0.0
pitch_moment_delta_elevator_propwash = 0.0             ; T-tail: elevator out of the propwash
pitch_moment_pitch_propwash = 0.0
roll_moment_slip_angle = 0.55
roll_moment_roll_damping = -1.5
roll_moment_yaw_rate = -0.6
roll_moment_spoilers = 0.0
roll_moment_delta_aileron = -0.24
roll_moment_delta_rudder = 0.55
roll_moment_delta_aileron_trim_scalar = -0.24
yaw_moment_slip_angle = 1.6
yaw_moment_roll = 0.28
yaw_moment_yaw_damping = -9.0
yaw_moment_yaw_propwash = 0.0
yaw_moment_delta_aileron = 0.0
yaw_moment_delta_rudder = 1.8
yaw_moment_delta_rudder_propwash = 0.3
yaw_moment_delta_rudder_trim_scalar = 1.8
compute_aero_center = 0
aero_center_lift = -0.1
; CL x alpha (rad): NACA 230xx, CLmax ~1.55 clean at ~16 deg, soft stall [EST]
lift_coef_aoa_table = -3.15:0, -0.8:-1.3, -0.4:-1.1, -0.2:-0.85, -0.1:-0.45, 0:0.20, 0.1:0.82, 0.16:1.13, 0.2:1.26, 0.21:1.27, 0.25:1.22, 0.31:1.10, 0.4:1.05, 0.8:1.30, 3.15:0
lift_coef_ground_effect_mach_table = 0.054:1.25
lift_coef_mach_table = 0:1
lift_coef_delta_elevator_mach_table = 0:0
lift_coef_daoa_mach_table = 0:0
lift_coef_pitch_rate_mach_table = 0:0
lift_coef_horizontal_incidence_mach_table = 0:0
drag_coef_zero_lift_mach_tab = 0:0, 0.5:0, 0.55:0.003, 0.6:0.01, 0.65:0.03, 0.7:0.08, 0.8:0.2, 1.0:0.45
side_force_slip_angle_mach_table = 0:0
side_force_delta_rudder_mach_table = 0:0
side_force_yaw_rate_mach_table = 0:0
side_force_roll_rate_mach_table = 0:0
pitch_moment_aoa_table = -3.15:0, -0.8:-2.6, -0.4:-2.0, -0.2:-1.1, -0.1:-0.55, 0:0, 0.2:1.15, 0.25:1.35, 0.28:1.5, 0.31:1.75, 0.4:2.2, 0.8:2.9, 3.15:0
pitch_moment_delta_elevator_aoa_table = -180:-1, -40:0.08, -20:0.6, -10:0.95, -5:1.05, 0:1, 5:0.83, 10:0.66, 20:0.34, 40:-0.11, 180:-1
pitch_moment_horizontal_incidence_aoa_table = 0:1
pitch_moment_daoa_aoa_table = 0:1
pitch_moment_pitch_alpha_table = 0:1
pitch_moment_delta_elevator_mach_table = 0:0
pitch_moment_daoa_mach_table = 0:0
pitch_moment_pitch_rate_mach_table = 0:0
pitch_moment_horizontal_incidence_mach_table = 0:0
pitch_moment_aoa_0_mach_table = 0:0
roll_moment_aoa_table = 0:0
roll_moment_slip_angle_aoa_table = 0:1
roll_moment_roll_rate_aoa_table = 0:1
roll_moment_delta_aileron_aoa_table = 0:1
roll_moment_slip_angle_mach_table = 0:0
roll_moment_delta_rudder_mach_table = 0:0
roll_moment_delta_aileron_mach_table = 0:0
roll_moment_yaw_rate_mach_table = 0:0
roll_moment_roll_rate_mach_table = 0:0
yaw_moment_aoa_table = 0:0
yaw_moment_slip_angle_aoa_table = 0:1
yaw_moment_yaw_rate_aoa_table = 0:1
yaw_moment_delta_rudder_aoa_table = 0:1
yaw_moment_slip_angle_mach_table = 0:0
yaw_moment_delta_rudder_mach_table = 0:0
yaw_moment_delta_aileron_mach_table = 0:0
yaw_moment_yaw_rate_mach_table = 0:0
yaw_moment_roll_rate_mach_table = 0:0
elevator_scaling_table = 0:1
aileron_scaling_table = 0:1
rudder_scaling_table = 0:1
aileron_load_factor_effectiveness_table = 0:1
lift_coef_at_drag_zero = 0.15
lift_coef_at_drag_zero_flaps = 0.65

[FLIGHT_TUNING]
cruise_lift_scalar = 1
parasite_drag_scalar = 1
induced_drag_scalar = 1
flap_induced_drag_scalar = 1
elevator_effectiveness = 1
elevator_maxangle_scalar = 1
aileron_effectiveness = 1
rudder_effectiveness = 1
rudder_maxangle_scalar = 0.7
pitch_stability = 1
roll_stability = 1
yaw_stability = 1
elevator_trim_effectiveness = 1
aileron_trim_effectiveness = 1
rudder_trim_effectiveness = 1
hi_alpha_on_roll = 0
hi_alpha_on_yaw = 0
p_factor_on_yaw = 1
torque_on_roll = 1
gyro_precession_on_roll = 1
gyro_precession_on_yaw = 1
engine_wash_on_roll = 0.3
rudder_engine_wash_on_roll = 1
wingflex_scalar = 1
wingflex_offset = 0

[REFERENCE SPEEDS]
full_flaps_stall_speed = 90               ; CAS, flap 45, MTOW
flaps_up_stall_speed = 120                ; MTOW
cruise_speed = 290                        ; TAS [SKYbrary]
max_mach = 0.52                           ; MMO
max_indicated_speed = 272                 ; VMO
max_flaps_extended = 200                  ; VFE 15
normal_operating_speed = 272
airspeed_indicator_max = 300
rotation_speed_min = 105                  ; [EST]
climb_speed = 170                         ; KIAS at sea level, 155 from 20,000 ft up
cruise_alt = 25000
takeoff_speed = 115                       ; [EST]
spawn_cruise_altitude = 15000
spawn_descent_altitude = 7000
best_angle_climb_speed = 150              ; one engine, MTOW
approach_speed = 120                      ; Vapp [SKYbrary]
best_glide = 150                          ; [EST]

[INTERACTIVE POINTS]
number_of_interactive_points = 2
; rate, position ft from the datum, type 0 = main exit, spare x2, heading and size of the jetway/stairs. Forward door with airstair, lib/main-door.mjs; about 9 s [EST]
interactive_point.0 = 0.11, -15.80, -3.50, -1.84, 0, 0, 0, -90, 70, 70, 70, 70, 70, 70
; type 1 = cargo door: aft baggage door on the left, lib/baggage-door.mjs; about 8 s with its lever [EST]
interactive_point.1 = 0.125, -43.08, -3.52, -1.31, 1, 0, 0, -90

; Double-slotted flaps 0/15/25/45; VFE 200/150/135 kt; normal landing 25
[FLAPS.0]
type = 1
system_type = 0
span-outboard = 0.65
extending-time = 12
damaging-speed = 215
blowout-speed = 250
maneuvering_flaps = 0
lift_scalar = 1.0
drag_scalar = 1.0
pitch_scalar = 1.0
max_on_ground_position = 4
; angle, speed limit, DRAG scalar, LIFT scalar
flaps-position.0 = 0, -1, 0, 0
flaps-position.1 = 15, 200, 0.45, 0.65
flaps-position.2 = 25, 150, 0.75, 0.90
flaps-position.3 = 45, 135, 1, 1
`);

// =====================================================================================================================================
const engPos = (s) => P([D.PROP.x, s * D.NACELLE_Y, D.PROP.axisZ]);
out('engines.cfg', `[VERSION]
major = 1
minor = 0

; 2 x P&WC PW118: 1,800 shp takeoff (100 % torque = 7,272 lb.ft), 1,512 shp MCT. Hamilton Standard 14RF-9, 4 blades,
; 3.20 m, 1,300 rpm; feather +79.2, flight idle 17.6, ground idle -4.5, reverse -15 deg. Both turn clockwise.
[GENERALENGINEDATA]
engine_type = 5
fuel_flow_scalar = 1
min_throttle_limit = -0.25
master_ignition_switch = 0
starter_type = 2
max_contrail_temperature = -1
Engine.0 = ${engPos(-1)}
Engine.1 = ${engPos(1)}
ThrustAnglesPitchHeading.0 = 0, 0
ThrustAnglesPitchHeading.1 = 0, 0

[PROPELLER]
thrust_scalar = 1.0
propeller_diameter = ${ftv(D.PROP.diameter)}
propeller_blades = ${D.PROP.blades}
propeller_moi = 70                        ; [EST]
propeller_type = 0
use_propeller_rpm = 1
beta_max = 60
beta_cruise = 40
beta_min = 17.6                           ; flight idle
min_gov_rpm = ${Math.round(0.80 * D.PROP.maxRpm * D.ENGINE.ratio)}                   ; 80 % NP minimum in flight, at the free turbine
prop_tc = 0.04
gear_reduction_ratio = ${D.ENGINE.ratio}               ; 20,000 rpm free turbine = 1,300 rpm prop
fixed_pitch_beta = 0
low_speed_theory_limit = 80               ; ft/s: static thrust from the low-speed theory, not from power x efficiency / speed (the two other legacy-table turboprops installed here do the same)
prop_mod_use_modern = 0
prop_uselegacytables = 0                  ; the simulator works out the propeller from its geometry
prop_sync_available = 1                   ; synchrophaser
prop_deice_available = 1
prop_feathering_available = 1
prop_auto_feathering_available = 1
min_n1_for_autofeather_armed = 80         ; real logic is torque based (62 % arm, 23.6 % trigger): own code later
max_n1_for_autofeather_actuated = 60
min_rpm_for_feather = 0
beta_feather = 79.2
power_absorbed_cf = 1.0
defeathering_accumulators_available = 0
prop_reverse_available = 1
minimum_on_ground_beta = 12              ; fine stop with the levers at or above ground idle: always forward thrust. The real -4.5 deg ground idle
                                          ; is a reversing angle to this simulation; below it only with the levers behind idle [EST, tune in the sim]
minimum_reverse_beta = -15
prop_reverse_max_vel = 12
prop_governor_p = 5.0
prop_governor_i = 3.0
prop_governor_d = 15.0
prop_governor_iboundary = 100.0
prop_governor_dboundary = 1000.0
prop_cx_min = 0.30
prop_cx_at_cruise_beta = 1.0
advance_ratio_on_effective_beta = 0.2
prop_cx_parabol = 1
power_propeller_absorbed_cf = 0.75
rotation = 1, 1

[TURBINEENGINEDATA]
fuel_flow_gain = 0.05
use_commanded_Ne_table = 0
use_corrected_N2_from_FF_table = 0
use_n2_to_n1_table = 0
inlet_area = 1.6
rated_N2_rpm = ${Math.round((D.PROP.maxRpm * D.ENGINE.ratio) / 10) * 10}                      ; free turbine at 1,300 propeller rpm: what the governor holds. Was 31000 (2,015 rpm, never reached: the governor
                                          ; drove the blades to the ground fine stop, -4.5 deg, at full power and the aircraft ran backwards)
static_thrust = 400
reverser_available = 0
reverser_mach_controlled = 0
afterburner_available = 0
afterburner_throttle_threshold = 0
ThrustSpecificFuelConsumption = 0.011
AfterBurnThrustSpecificFuelConsumption = 0.011
n1_and_mach_on_thrust_table = ${tables.n1_and_mach_on_thrust_table}
corrected_airflow_table = ${tables.corrected_airflow_table}
epr_max = 0
epr_tc = 14
epr_tuning_constant = 1
oil_temp_cooling_constant = 0.21
oil_temp_heating_constant = 600
oil_temp_tc = 0.03
oil_temp_tuning_constant = 1
oil_press_max = 9360                      ; psf: 65 psi top of the green band
oil_press_tc = 0.8
oil_press_tuning_constant = 1
itt_peak_temperature = 1740               ; [EST]: 1950 read 930 C at 100 % torque in the sim; scaled to ~ 800 C (T6 limit 816 C)
itt_tc = 2
itt_tuning_constant = 1
egt_peak_temperature = 1285
egt_tc = 2
egt_tuning_constant = 1
fuel_press_max = 2160
fuel_press_tc = 2
fuel_press_tuning_constant = 1
variable_inlet = 0
primary_nozzle_available = 0
primary_nozzle_afterburner_offset = 0
density_on_torque_table = ${tables.density_on_torque_table}
starter_N1_max_pct = 22
starter_N1_rate = 0.3
ignition_auto_type = "Starter"
min_condition_lever_for_combustion = 0.01
min_n1_for_combustion = 10                ; fuel at 10 % NH
min_n2_for_combustion = 15
min_n1_for_starter_cutoff = 50            ; start cycle ends at 50 % NH
min_n2_for_starter_cutoff = 70
n1_normal_tc = 0.5
n1_start_max_rate = 1.0
n1_start_combustion_max_rate = 2.0
idle_fuel_flow = 210                      ; [EST]
idle_high_fuel_flow = 270
low_idle_n1 = 58                          ; NH with the EEC off; tp_idle_range adds up to 8 with the mixture, which overhead-sys.ts moves as the EEC would: 62 % is the ground idle, 66 to hold 65 % Np [EST]
low_idle_n2 = 65
high_n1 = 100
high_n2 = 100
high_fuel_flow = ${Math.round(D.ENGINE.shp * D.ENGINE.psfc)}                    ; 1,800 shp x 0.498 lb/hp.h
min_n2_for_fuel_flow = 15
fuel_flow_max = 950
fuel_flow_controller_p = 0.1
fuel_flow_controller_i = 0.01
fuel_flow_controller_d = 0.1
fuel_flow_controller_iboundary = 3
fuel_flow_controller_dboundary = 100
n2_from_bleed_air_psi_table = 0:0, 4:8, 10:18, 18:25
bleed_air_on_n2_tc = 0
N1_to_oil_pressure_table = 0:0, 0.1:0.44, 0.25:0.77, 0.62:0.9, 0.9:0.97, 1:1
max_torque_protection = 110

[TURBOPROP_ENGINE]
power_scalar = 1.0
maximum_torque = ${D.ENGINE.torque100}                    ; 100 % torque
engine_friction_table = -10:-0.2, 0:0, 10:0.01, 70:0.5, 105:0.5
n1_to_shaft_torque_table = 0:0, 58:0.035, 62:0.045, 72:0.20, 87:0.75, 100:1.1, 110:1.15
tp_idle_range = 8                         ; see low_idle_n1; was 12 with a 62 % idle: the sim adds it to the idle with the mixture open, so the engines idled at 74 % NH and the aircraft reached 30 kt with the levers at 0 [recorded 22/12/2026]
tp_high_idle_throttle_pos = 0
rated_shaft_hp = ${D.ENGINE.shp}
PowerSpecificFuelConsumption = ${D.ENGINE.psfc}
free_turbine = 1

[JET_ENGINE]
thrust_scalar = 1
`);

// =====================================================================================================================================
const L = (type, pos, rot, effect, pot, extra = '', index = 0) => `Type:${type}#Index:${index}#LocalPosition:${P(pos)}#LocalRotation:${rot}#EffectFile:${effect}#PotentiometerIndex:${pot}${extra}`;
const tipX = D.wingLE(W.semi) - 0.3, tipZ = D.wingZ(W.semi);
let CIRCUIT_COUNT = 0, CIRCUIT_BUS = [];
const CABIN_LT = { pot: 37, circuit: 8 };   // the dimmers of the glareshield use 31..36 and panel circuits 2..7
const LAMP_AT = { FLOOD: [[5.56, 0.42, 0.36], '40,0,0'], CHART: [[4.66, 0.80, 0.62], '90,0,0'], MAP: [[5.03, 0.50, 0.92], '82,0,0'] };
// our own light effects, in the package's effects folder: warm bulbs; range in metres, cone in degrees
const lightFx = (range, intensity, inner, outer, col = '255, 192, 128', vol = 0, size = 0.1) => `[Library Effect]
Lifetime=5
Version=2.00
Radius=-1

[Properties]
Spot=1
Tower=1
Map=1

[Emitter.0]
Lifetime=1.00, 1.00
Delay=0.00, 0.00
Bounce=0.00
Light=1
No Interpolate=1
Rate=1.00, 1.00
${['X Emitter Velocity', 'Y Emitter Velocity', 'Z Emitter Velocity', 'Drag', 'X Particle Velocity', 'Y Particle Velocity', 'Z Particle Velocity', 'X Rotation', 'Y Rotation', 'Z Rotation', 'X Offset', 'Y Offset', 'Z Offset'].map((k) => `${k}=0.00, 0.00`).join('\n')}

[Particle.0]
Lifetime=0.00, 0.00
Type=19
X Scale=0.75, 0.75
Y Scale=0.75, 0.75
Z Scale=0.00, 0.00
${['X Scale Rate', 'Y Scale Rate', 'Z Scale Rate', 'Drag', 'Color Rate', 'X Offset', 'Y Offset', 'Z Offset'].map((k) => `${k}=0.00, 0.00`).join('\n')}
Fade In=0.50, 0.50
Fade Out=0.50, 0.50
Rotation=0.00, 0.00
Static=1
Face=1, 1, 1

[ParticleAttributes.0]
Blend Mode=2
Bounce=0.00
Color Start=${col}, 255
Color End=${col}, 255
Jitter Distance=0.00
Jitter Time=0.00
uv1=0.00, 0.00
uv2=1.0, 1.0
X Scale Goal=0.00
Y Scale Goal=0.00
Z Scale Goal=0.00
Extrude Length=0.00
Extrude Pitch Max=0.00
Extrude Heading Max=0.00

[LightAttributes.0]
Type=spot
Size=${size}
Range=${range}
Intensity=${intensity}
Softness=0.5
SpotInner=${inner}
SpotOuter=${outer}
Volumetric=${vol}
ScatDir=0.0
`;
for (const [id, a] of [['FLOOD', [1.35, 90, 36, 106]], ['CHART', [1.05, 85, 24, 52]], ['MAP', [1.45, 105, 15, 38]], ['DOME', [2.6, 75, 60, 145]], ['CABIN', [1.75, 45, 60, 140, '255, 214, 170']],
  // emergency lights (lights and circuit: tools/finish/func53.py): the lamps behind the wing fillets, and those of the ceiling [EST]
  ['EMERG', [9, 160, 34, 88, '255, 240, 214']], ['EMERG_CABIN', [1.9, 7, 60, 140, '255, 240, 214']],
  // intensity in candela. The sim's own landing and taxi effects lit only the ground just ahead; these are in the range of the filament lamps of other
  // aircraft for the 2024 sim (100,000 to 150,000 cd landing, 15,000 to 50,000 cd taxi), a tight beam and a wide one [EST]
  ['LANDING', [1000, 130000, 5, 22, '255, 238, 208', 0.5]], ['TAXI', [500, 24000, 16, 54, '255, 238, 208', 0.3]]]) out(`../../../effects/EMB120_LIGHT_${id}.fx`, lightFx(...a));
const lights = [
  // places as in apply-tripo-model.mjs (glTF x, y, z = left, up, forward), read on photos; tail light [EST]. The only red beacon is the one under the belly: the one on the crown was a guess, and the owner says it is not there
  L(3, [-0.23, -9.70, 0.205], '0,0,0', 'LIGHT_ASOBO_NavigationRed', 1), L(3, [-0.23, 9.70, 0.205], '0,0,0', 'LIGHT_ASOBO_NavigationGreen', 1),
  L(3, [-11.70, 0, 4.03], '0,0,180', 'LIGHT_ASOBO_NavigationWhite', 1),
  L(2, [-0.38, -9.84, 0.21], '0,0,0', 'LIGHT_ASOBO_StrobeSimple', 1) + '#EmMesh:LENS_STROBE_L', L(2, [-0.38, 9.84, 0.21], '0,0,0', 'LIGHT_ASOBO_StrobeSimple', 1) + '#EmMesh:LENS_STROBE_R',
  L(1, [-0.60, 0, -1.20], '0,0,0', 'LIGHT_ASOBO_BeaconBelly', 1) + '#EmMesh:LENS_BEACON_B',
  L(5, [0.36, -4.13, -0.405], '3,0,0', 'EMB120_LIGHT_LANDING', 2, '', 1), L(5, [0.36, 4.13, -0.405], '3,0,0', 'EMB120_LIGHT_LANDING', 2, '', 2),   // 3 deg down: along the glide path
  ...[-1, 1].map((s) => L(8, [2.10, s * 1.13, -0.36], `0,0,${s * -125}`, 'LIGHT_ASOBO_Taxi', 1)),   // wing inspection, ahead of the wing: aim [EST]
  ...[-1, 1].map((s) => L(6, [6.45, s * 0.18, -1.27], `4,0,${s * -4}`, 'EMB120_LIGHT_TAXI', 2)),
  ...[-1, 1].map((s) => L(9, [-10.20, s * 1.10, 3.84], `50,0,${s * 90}`, 'LIGHT_ASOBO_LogoLight', 1)),   // under the tailplane, at the fin: positive heading = left, as on other add-ons; aim [EST]
  // dome lights (CKPT switch): weak, aft of the seats. The sim's own CockpitSpot and CabinBounce, 20 cm from the lining, burnt every light surface out at night (21/12/2026)
  ...[-1, 1].map((s) => L(10, [4.45, s * 0.35, 0.88], '75,0,0', 'EMB120_LIGHT_DOME', 5)),
  // passenger cabin: five ceiling lamps, INTERNAL LIGHTS / CABIN, BRT 100 % and DIM 35 % [EST] (CabinLights)
  ...[2.6, 1.2, -0.2, -1.6, -2.9].map((x) => L(4, [x, 0, 1.02], '90,0,0', 'EMB120_LIGHT_CABIN', CABIN_LT.pot, '', CABIN_LT.circuit)),
  // dimmers on the glareshield, one lamp per knob and side, pointing down or down and forward (90 = straight down) [EST: places, cones and strength]
  ...LIGHT_KNOBS.filter((k) => k.pot).map((k) => { const [pos, rot] = LAMP_AT[k.id]; return L(4, [pos[0], k.side * pos[1], pos[2]], rot, `EMB120_LIGHT_${k.id}`, k.pot, '', k.circuit); }),
];
out('systems.cfg', `[VERSION]
major = 1
minor = 0

[LIGHTS]
${lights.map((l, i) => `lightdef.${i} = ${l}`).join('\n')}

; 28 VDC multi-bus architecture: 2 x 400 A starter-generators (DC Bus 1/2), identical APU generator (Central Bus),
; 24 V 36 Ah NiCd main battery (Central Bus), 24 V 5 Ah backup battery (Backup Bus -> standby horizon), 2 x 250 VA 115/26 VAC
; static inverters (AC Essential / AC Emergency). Bus-to-bus ties and inverter transfer are driven by ElecLogic in the interior XML.
; Equipment-to-bus mapping: circuit loads (min W, max W, min V) are [EST].
; Emergency buses 1 and 2 are one network, fed by one contactor at a time; the auxiliary bus has no link to DC 1 or DC 2 (it used to bridge them past the ties).
; The sim takes the watts AT THE MINIMUM VOLTAGE (a fixed resistance) and cuts a circuit that gets less than its min W: see circuitPower in make-cfgs.mjs.
[ELECTRICAL]
bus.1 = Name:CENTRAL_BUS
bus.2 = Connections:bus.1#Name:DC_BUS_1
bus.3 = Connections:bus.1#Name:DC_BUS_2
bus.4 = Connections:bus.3#Name:DC_BUS_3
bus.5 = Name:AUX_BUS
bus.6 = Connections:bus.1, bus.2#Name:EMERG_BUS_1
bus.7 = Connections:bus.3, bus.6#Name:EMERG_BUS_2
bus.8 = Connections:bus.1#Name:HOT_BATT_BUS
bus.9 = Name:BACKUP_BUS
bus.10 = Connections:bus.3, bus.6#Name:AC_ESS_BUS
bus.11 = Connections:bus.6, bus.10#Name:AC_EMERG_BUS
bus.12 = Connections:bus.2#Name:RADIO_MASTER_BUS
battery.1 = Connections:bus.1#Capacity:36#Voltage:curve.1#Name:Main_Battery
battery.2 = Connections:bus.9#Capacity:5#Voltage:curve.4#Name:Backup_Battery
alternator.1 = Connections:bus.2#iEng:0#RatedVoltage:28.5#Load:curve.2#Name:Gen_1
alternator.2 = Connections:bus.3#iEng:1#RatedVoltage:28.5#Load:curve.2#Name:Gen_2
alternator.3 = Connections:bus.1#IsOnAPU:True#RatedVoltage:28.5#Load:curve.3#Name:Gen_APU
externalpower.1 = Connections:bus.1#RatedVoltage:28.5#Load:1000#Name:External_power
curve.1 = 0:20.0, 0.1:22.0, 0.5:24.0, 0.9:25.0, 1:25.5
curve.2 = 0:0, 0.15:0, 0.30:400, 1:400
curve.3 = 0:0, 0.94:0, 0.95:400, 1:400
curve.4 = 0:21.0, 0.2:23.0, 0.8:24.5, 1:25.0
${[
  // bus.1 CENTRAL_BUS: engine & APU starters
  ['STARTER:1', 5800, 6000, 'bus.1'], ['STARTER:2', 5800, 6000, 'bus.1'], ['APU_STARTER:1', 3500, 4000, 'bus.1'],
  // the order is the circuit number (7 and 20 are the sim's own hydraulic switches, a token load: it puts them back ON while HYDRAULIC SWITCH is on); the headings give the bus of most of a group, the exceptions are per circuit
  ['PFD:1', 60, 80, 'bus.2'], ['FUEL_PUMP:1', 80, 120, 'bus.6'], ['FUEL_PUMP:2', 80, 120, 'bus.2'], ['HYDRAULIC_PUMP:1', 5, 10, 'bus.3'],
  ['GEAR_MOTOR:1', 30, 50, 'bus.7'], ['AUTO_FEATHER:1', 10, 15, 'bus.2'], ['PITOT_HEAT:1', 150, 200, 'bus.7'],
  ['LIGHT_NAV:1', 40, 50, 'bus.3'], ['LIGHT_BEACON:1', 40, 50, 'bus.3'], ['LIGHT_LANDING:1', 225, 300, 'bus.7'], ['LIGHT_TAXI:1', 200, 250, 'bus.2'],
  // bus.3 DC_BUS_2: right EFIS DC, MFD, AP, right front/rear fuel pumps, flap, prop sync/deice, right/strobe/panel lights [EST]
  ['PFD:2', 60, 80, 'bus.3'], ['MFD:1', 60, 80, 'bus.2'], ['AUTOPILOT:1', 60, 100, 'bus.2'],
  ['FUEL_PUMP:3', 80, 120, 'bus.7'], ['FUEL_PUMP:4', 80, 120, 'bus.3'], ['HYDRAULIC_PUMP:2', 5, 10, 'bus.2'], ['FLAP_MOTOR:1', 30, 50, 'bus.3'],
  ['PROP_SYNC:1', 10, 15, 'bus.2'], ['PROP_DEICE:1', 400, 600, 'bus.3'],
  ['LIGHT_STROBE:1', 60, 80, 'bus.2'], ['LIGHT_LANDING:2', 225, 300, 'bus.3'], ['LIGHT_WING:1', 40, 50, 'bus.3'],
  ['LIGHT_RECOGNITION:1', 40, 50, 'bus.3'], ['LIGHT_PANEL:1', 20, 40, 'bus.3'], ['LIGHT_GLARESHIELD:1', 10, 20, 'bus.3'], ['LIGHT_PEDESTAL:1', 10, 20, 'bus.3'],
  // bus.4 DC_BUS_3: non-essential cabin & logo lights [EST]
  ['LIGHT_LOGO:1', 80, 100, 'bus.4'], ['LIGHT_CABIN:1', 80, 120, 'bus.4'],
  // bus.6 EMERG_BUS_1: essential engine/aux/overhead panel, gear/stall warnings, COM 1 & NAV 1 [EST]
  ['GENERAL_PANEL:1', 60, 80, 'bus.6'], ['GEAR_WARNING:1', 3, 5, 'bus.6'], ['STALL_WARNING:1', 5, 10, 'bus.6'],
  ['COM:1', 15, 25, 'bus.6'], ['NAV:1', 10, 15, 'bus.6'],
  // bus.7 EMERG_BUS_2: essential avionics & gyro references [EST]
  ['AVIONICS:1', 200, 250, 'bus.7'], ['DIRECTIONAL_GYRO:1', 15, 20, 'bus.7'], ['TURN_COORDINATOR:1', 5, 8, 'bus.7'],
  // bus.9 BACKUP_BUS: standby horizon on 5 Ah backup battery
  ['ATTITUDE_INDICATOR:1', 15, 20, 'bus.9'],
  // bus.10 AC_ESS_BUS: 115/26 VAC essential instruments & AHRS
  ['ADC_AHRS:1', 40, 60, 'bus.10'],
  // bus.12 RADIO_MASTER_BUS: secondary COM/NAV, ADF/DME, GPS/FMC, transponder, audio [EST]
  ['COM:2', 15, 25, 'bus.3'], ['NAV:2', 10, 15, 'bus.3'], ['ADF_DME:1', 10, 15, 'bus.6'],
  ['GPS:1', 20, 30, 'bus.12'], ['XPNDR:1', 15, 25, 'bus.6'], ['MARKER_BEACON:1', 3, 5, 'bus.12'], ['AUDIO:1', 10, 15, 'bus.12'],
  // the electric hydraulic pumps' real load, switched by ElecLogic (circuits 50 and 51); on 7 and 20 the sim undid it every 2 s and the ammeters swung
  ['XML:1', 800, 1200, 'bus.3'], ['XML:2', 800, 1200, 'bus.2'],
  // flood, chart holder and map lights: the captain's on EMERG_BUS_1, the copilot's on DC_BUS_2 [EST: the load tables do not list them]; switched by CockpitLights
  ...LIGHT_KNOBS.filter((k) => k.pot).map((k) => [`LIGHT_PANEL:${k.circuit}`, 8, 10, k.side < 0 ? 'bus.6' : 'bus.3']),
  // passenger cabin lights: DC_BUS_3 with the other non-essential loads [EST]; last, so that the numbers above stay
  [`LIGHT_PANEL:${CABIN_LT.circuit}`, 100, 140, 'bus.4'],
].map(([t, , b, bus], k, all) => { CIRCUIT_COUNT = all.length; CIRCUIT_BUS = all.map((q) => Number(q[3].slice(4))); return `circuit.${k + 1} = Type:CIRCUIT_${t}#Connections:${bus}#Power:${circuitPower(b, /STARTER/.test(t) ? 16 : 17)}#Name:${t.replace(':', '_')}`; }).join('\n')}
max_battery_voltage = 24.0
battery_max_capacity_amph = 36.0
generator_alternator_voltage = 28.5
max_generator_alternator_amps = 400.0
apu_pct_rpm_per_second = 0.03             ; [EST] some 33 s to 100 %

; Garrett GTCP 36-150(AA), 25 shp: starter-generator as on the engines, bleed air 4 s after 95 % rpm
[AUXILIARY POWER UNIT]
Available = 1

; green and blue systems, 3,000 psi, pumps on the propeller gearboxes + electric standby pumps
[HYDRAULIC_SYSTEM]
normal_pressure = 3000.0
electric_pumps = 2
engine_map = 1,1,0,0

[PNEUMATIC_SYSTEM]
max_pressure = 58
apu_max_pressure = 40                     ; [EST]
bleed_air_scalar = 0.15

[PRESSURIZATION]
max_pressure_differential = 7.0           ;
cabin_altitude_climb_rate = 650
cabin_altitude_descent_rate = 450

[BRAKES]
parking_brake = 1
auto_brakes = 0
toe_brakes_scale = 0.8
differential_braking_scale = 0
hydraulic_system_scalar = 1

[PITOT_STATIC]
vertical_speed_time_constant = 1
pitot_heat = 1

[VACUUM_SYSTEM]
max_pressure = 0
vacuum_type = 0
electric_backup_pressure = 0
engine_map = 0,0,0,0

[STALL_WARNING]
type = 2
stick_shaker = 1                          ; shaker + pusher: the pusher is own code later

[DEICE_SYSTEM]
structural_deice_type = 2                 ; pneumatic boots

[RADIOS]
Audio.1 = 1
Com.1 = 1, 1
Com.2 = 1, 1
Nav.1 = 1, 1, 1
Nav.2 = 1, 1, 1
Adf.1 = 1
Adf.2 = 1
Transponder.1 = 1
Marker.1 = 1
DME.1 = 1
DME.2 = 1

[GEAR_WARNING_SYSTEM]
gear_warning_available = 1
pct_throttle_limit = 0.1
flap_limit_idle = 20
flap_limit_power = 20

; Collins APS-65 class autopilot (2 FGCs, 4 servos): the sim's autopilot carries the modes; EFIS-85 shows them
[AUTOPILOT]
autopilot_available = 1
flight_director_available = 1
default_vertical_speed = 1000
autothrottle_available = 0
pitch_takeoff_ga = 7                      ; go-around: wings level, 7 deg up
max_pitch = 15
max_pitch_acceleration = 1
max_pitch_velocity_lo_alt = 2
max_pitch_velocity_hi_alt = 1.5
max_pitch_velocity_lo_alt_breakpoint = 20000
max_pitch_velocity_hi_alt_breakpoint = 28000
max_bank = 25, 12.5
max_bank_acceleration = 3
max_bank_velocity = 6
max_throttle_rate = 0.1
yaw_damper_gain = 1
default_pitch_mode = 1                    ; basic mode: holds the pitch attitude when no vertical mode is on
default_bank_mode = 0
use_no_default_bank = 1
use_no_default_pitch = 0
alt_mode_slot_index = 1
attitude_indicator = 0                    ; cockpit.cfg [ATTITUDE_INDICATORS]
`);

// =====================================================================================================================================
const range = (name, o) => `[${name}]\n` + Object.entries(o).map(([k, v]) => `${k} = ${v}`).join('\n') + '\n';
out('cockpit.cfg', `[VERSION]
major = 1
minor = 0

; Instrument ranges  (used by the sim's own gauges/UI; the EFIS code reads its own copy)
${range('TURBINE_ITT', { min: 0, lowLimit: 0, green_start: 400, green_end: 800, yellow_start: 800, yellow_end: 816, red_start: 816, red_end: 1000, highLimit: 816, max: 1000 })}
${range('TORQUE', { min: 0, lowLimit: 0, green_start: 0, green_end: 100, yellow_start: 100, yellow_end: 110, red_start: 110, red_end: 120, highLimit: 110, max: 120 })}
${range('PROPELLER_RPM', { min: 0, lowLimit: 0, green_start: 650, green_end: 1300, red_start: 1300, red_end: 1400, highLimit: 1300, max: 1400 })}
${range('ENGINE_OIL_PRESSURE', { min: 0, lowLimit: 40, low_red_start: 0, low_red_end: 40, green_start: 55, green_end: 65, red_start: 70, red_end: 100, highLimit: 70, max: 100 })}
${range('ENGINE_OIL_TEMPERATURE', { min: -40, lowLimit: -40, green_start: 45, green_end: 100, red_start: 115, red_end: 140, highLimit: 115, max: 140 })}
; Gyros behind the sim's own attitude, which its autopilot flies by. Without this section the gyro has no drive: it topples to 29 deg of bank and 20 of
; pitch and stays there, and the autopilot engages but holds nothing (read live on 21/12/2026). 2 = electric, on CIRCUIT_ATTITUDE_INDICATOR:1.
[ATTITUDE_INDICATORS]
attitude_indicator.0 = 2

[AIRSPEED]
white_start = 87
white_end = 135
green_start = 112
green_end = 272
yellow_start = 272
yellow_end = 272
red_start = 272
red_end = 300
max = 300
`);

// =====================================================================================================================================
const eyeFt = D.cfgPos([D.CAM_EYE.x, -D.CAM_EYE.y, D.CAM_EYE.z]);
const cam = (i, title, guid, sub, item, xyz, pbh, ui) => `[CAMERADEFINITION.${i}]
Title = "${title}"
Guid = "${guid}"
Description = ""
Origin = "Virtual Cockpit"
MomentumEffect = 1
SnapPbhAdjust = "Swivel"
SnapPbhReturn = 0
PanPbhAdjust = "Swivel"
PanPbhReturn = 0
Track = "None"
ShowAxis = "NO"
AllowZoom = 1
InitialZoom = 0.45
SmoothZoomTime = 2
ZoomPanScalar = 1
ShowWeather = 1
XyzAdjust = 1
ShowLensFlare = 0
Category = "Cockpit"
SubCategory = "${sub}"
SubCategoryItem = "${item}"
PitchPanRate = 20
HeadingPanRate = 60
InitialXyz = ${xyz}
InitialPbh = ${pbh}
NodesToHide = ""
ClipMode = "Normal"
BoundingBoxRadius = 0.1
UITitle = "${ui}"
TargetCategory = "None"
CycleHidden = 0
CycleHideRadius = 0
ShowPanel = 0
InstancedBased = 0
NoSortTitle = 0
Transition = 0
PanAcceleratorTime = 5
XYZRate = 0.25
XYZAcceleratorTime = 0
`;
const m = (v) => f2(v);
// the FMC camera: 0.30 m from the unit, square to its face (initial xyz = right, up, forward of the pilot's eye)
const fmcEye = (() => { const p = CDU.F.at(0, 0, 0.30), e = D.CAM_EYE; return [Math.abs(e.y) + p[1], p[2] - e.z, p[0] - e.x].map(m).join(', '); })();
// the other views stay where they were: offsets [right, up, forward] measured from the old eye D.EYE, given from the new one
const from = (r, u, f) => [r + D.CAM_EYE.y - D.EYE.y, u + D.EYE.z - D.CAM_EYE.z, f + D.EYE.x - D.CAM_EYE.x].map(m).join(', ');
out('cameras.cfg', `[VERSION]
major = 1
minor = 0

[VIEWS]
eyepoint = ${eyeFt.join(', ')}

${cam(0, 'Pilot', '{6B2D4E61-2A1F-4C8B-9E31-120E120A0001}', 'Pilot', 'DefaultPilot', '0, 0, 0', '6, 0, 0', 'TT:GAME.PANEL_CAMERA_PILOT_VFR')}
${cam(1, 'ClosePilot', '{6B2D4E61-2A1F-4C8B-9E31-120E120A0002}', 'Pilot', 'ClosePilot', from(0, -0.11, 0.25), '14, 0, 0', 'TT:GAME.PANEL_CAMERA_PILOT_IFR')}
${cam(2, 'Copilot', '{6B2D4E61-2A1F-4C8B-9E31-120E120A0003}', 'Pilot', 'Copilot', `${m(2 * D.CAM_EYE.y)}, 0, 0`, '6, 0, 0', 'TT:GAME.PANEL_CAMERA_COPILOT')}
${cam(3, 'Pedestal', '{6B2D4E61-2A1F-4C8B-9E31-120E120A0004}', 'Instrument', 'Instrument01', from(D.EYE.y, -0.21, 0.15), '55, 0, 0', 'Pedestal (AP, manetes)')}
${cam(4, 'Glareshield', '{6B2D4E61-2A1F-4C8B-9E31-120E120A0005}', 'Instrument', 'Instrument02', from(D.EYE.y, -0.06, 0.35), '18, 0, 0', 'Painel central (motores, radar)')}
${cam(5, 'Overhead', '{6B2D4E61-2A1F-4C8B-9E31-120E120A0006}', 'Instrument', 'Instrument03', from(D.EYE.y, -0.21, -0.30), '-75, 0, 0', 'Overhead e disjuntores')}
${cam(6, 'Fmc', '{6B2D4E61-2A1F-4C8B-9E31-120E120A0007}', 'Instrument', 'Instrument04', fmcEye, '42, 0, 0', 'FMC')}
`);

out('gameplay.cfg', `[VERSION]
major = 1
minor = 0

[KEYBOARD_RESPONSE]
elevator = 100, 180
aileron = 200, 1000
rudder = 200, 1000
`);

// =====================================================================================================================================
// model: exterior + interior XML behaviours
const anim = (id, node, code, extra = '', length = 100) => `\t\t<Component ID="${id}" Node="${node}">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>${node}</ANIM_NAME>
\t\t\t\t<ANIM_CODE>${code}</ANIM_CODE>
\t\t\t\t<ANIM_LENGTH>${length}</ANIM_LENGTH>${extra}
\t\t\t</UseTemplate>
\t\t</Component>`;
const vis = (id, node, code) => `\t\t<Component ID="${id}" Node="${node}">
\t\t\t<UseTemplate Name="ASOBO_GT_Visibility_Code">
\t\t\t\t<VISIBILITY_CODE>${code}</VISIBILITY_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`;
const ext = [];
// wheels: roll by the sim's own wheel angle, nose fork by its steering angle (degrees, right positive); the fork is centred off the ground, as by the cams of the strut
for (const [n, side] of [['NOSE', 'CENTER'], ['MAIN_L', 'LEFT'], ['MAIN_R', 'RIGHT']]) ext.push(anim(`GearRoll_${n}`, `GEAR_${n}_ROLL`, `(A:${side} WHEEL ROTATION ANGLE, degrees) dnor`, '\n\t\t\t\t<ANIM_WRAP>1</ANIM_WRAP>', 360));
ext.push(anim('GearSteer', 'GEAR_NOSE_STEER', '(A:GEAR STEER ANGLE:0, degrees) (A:SIM ON GROUND, bool) * -75 max 75 min 75 +', '\n\t\t\t\t<ANIM_LAG>200</ANIM_LAG>', 150));
ext.push(anim('GearNose', 'GEAR_NOSE', '(A:GEAR CENTER POSITION, percent)', '\n\t\t\t\t<ANIM_LAG>40</ANIM_LAG>'));
ext.push(anim('GearMainL', 'GEAR_MAIN_L', '(A:GEAR LEFT POSITION, percent)', '\n\t\t\t\t<ANIM_LAG>40</ANIM_LAG>'));
ext.push(anim('GearMainR', 'GEAR_MAIN_R', '(A:GEAR RIGHT POSITION, percent)', '\n\t\t\t\t<ANIM_LAG>40</ANIM_LAG>'));
// Shock struts (tools/finish/strut47.py): 0 fully out, 100 fully in, as the sim counts the compression of each contact point; parked = 100 / ratio. They come out over the end of the extension
// (80..100 %, the leg is down by then), so in the well they are no longer than before; parked where the sim runs no springs (hangar) they stay at the parked frame.
for (const [n, i, side, tags] of [['NOSE', 0, 'CENTER', ['SLIDE', 'LINK_UP', 'LINK_LOW']], ...[['MAIN_L', 1, 'LEFT'], ['MAIN_R', 2, 'RIGHT']].map((q) => [...q, ['SLIDE', 'LINK_UP', 'LINK_LOW', 'HOSE_UP', 'HOSE_LOW']])]) {
  const c = (k) => `(A:CONTACT POINT COMPRESSION:${k}, percent)`;
  const park = f2(100 / (i ? D.STRUT.mainRatio : D.STRUT.noseRatio));
  const code = `(A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and ${c(0)} ${c(1)} + ${c(2)} + 1 &lt; and if{ ${park} } els{ ${c(i)} 0 max 100 min ${park} - (A:GEAR ${side} POSITION, percent) 80 - 20 / 0 max 1 min * ${park} + }`;
  for (const t of tags) ext.push(anim(`Strut_${n}_${t}`, `GEAR_${n}_${t}`, code));
}
// Cowl doors on both sides of each nacelle (lib/cowl.mjs): open on the ground with that engine stopped; they close on their own when it starts.
// The oil door in the cowl on each engine's left side (port outboard, starboard inboard) opens on its own and rides with that cowl.
/** What is seen inside an open compartment or cowl: [node, its hatch's variable, engine (0: none)]. */
const BLOCKERS = [['ELEC_BAY_WALL', 'ELEC_HATCH', 0], ['HYD_BAY_WALL', 'HYD_HATCH', 0], ['HYD_BAY_LIME', 'HYD_HATCH', 0], ...[['L', 1], ['R', 2]].flatMap(([t, i]) => [[`ENGINE_${t}_OUT`, `COWL_${t}`, i], [`ENGINE_${t}_IN`, `COWL_IN_${t}`, i], [`ENGINE_${t}_WALLS`, `COWL_${t}`, i]])];
const openClose = (v, i) => `(L:${v}, bool) if{ 0 (&gt;L:${v}, bool) 2 (&gt;L:EMB120_SND_EXT, number) } els{ (A:SIM ON GROUND, bool) (A:GENERAL ENG COMBUSTION:${i}, bool) ! and if{ 1 (&gt;L:${v}, bool) 1 (&gt;L:EMB120_SND_EXT, number) } }`;
const clickOn = (id, node, code) => `\t\t<Component ID="${id}" Node="${node}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<LEFT_SINGLE_CODE>${code}</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`;
for (const [t, i] of [['L', 1], ['R', 2]]) {
  for (const [node, v] of [[`COWL_${t}`, `EMB120_COWL_${t}`], [`COWL_IN_${t}`, `EMB120_COWL_IN_${t}`], [`OIL_DOOR_${t}`, `EMB120_OIL_DOOR_${t}`]]) {
    ext.push(anim(node.replace(/_/g, ''), node, `(L:${v}, bool) (A:SIM ON GROUND, bool) and (A:GENERAL ENG COMBUSTION:${i}, bool) ! and 100 *`, '\n\t\t\t\t<ANIM_LAG>60</ANIM_LAG>'));
    if (node.startsWith('OIL')) ext.push(clickOn(`OilHit${t}`, `OIL_HIT_${t}`, openClose(v, i)));
    for (const p of node.startsWith('OIL') ? ['SKIN', 'LINER', 'RIM', 'SEAM', 'LATCH', 'HOLE'] : ['SKIN', 'LINER', 'RIM', 'LATCH']) ext.push(clickOn(`${node.replace(/_/g, '')}${p}Click`, `${node}_${p}`, openClose(v, i)));
  }
}
// FUEL LEVEL STICK No. 3 under each wing: a click on the cap unlocks it (on the ground) and the rod drops to the float: the more fuel, the less shows [EST scale]; a click locks it back
for (const [t, i] of [['L', 1], ['R', 2]]) {
  ext.push(anim(`FuelStick${t}`, `FUEL_STICK_${t}`, `(L:EMB120_FUEL_STICK_${t}, bool) (A:SIM ON GROUND, bool) and if{ 100 (A:FUELSYSTEM TANK LEVEL:${i}, percent) 0.85 * - } els{ 0 }`, '\n\t\t\t\t<ANIM_LAG>60</ANIM_LAG>'));
  for (const p of ['CAP', 'KNOB']) ext.push(`\t\t<Component ID="FuelStick${t}${p}" Node="FUEL_STICK_${t}_${p}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<LEFT_SINGLE_CODE>(A:SIM ON GROUND, bool) if{ (L:EMB120_FUEL_STICK_${t}, bool) ! (&gt;L:EMB120_FUEL_STICK_${t}, bool) (L:EMB120_FUEL_STICK_${t}, bool) if{ 4 } els{ 3 } (&gt;L:EMB120_SND_EXT, number) }</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
}
// DEFUELING VALVE under each inboard tank: a quarter turn by hand lets the fuel out by gravity. 10 gallons a minute [EST]; it shuts by itself when the
// airplane moves, so a forgotten click cannot empty a tank in flight
const DEFUEL_GPM = 10;
for (const [t, i] of [['L', 1], ['R', 2]]) {
  const v = `L:EMB120_DEFUEL_VALVE_${t}`, q = `(A:FUELSYSTEM TANK QUANTITY:${i}, gallons)`;
  ext.push(anim(`DefuelValve${t}`, `DEFUEL_VALVE_${t}`, `(${v}, bool) 100 *`, '\n\t\t\t\t<ANIM_LAG>200</ANIM_LAG>'));
  for (const p of ['RIM', 'CUP', 'BAR']) ext.push(clickOn(`DefuelValve${t}${p}`, `DEFUEL_VALVE_${t}_${p}`, `(${v}, bool) if{ 0 (&gt;${v}, bool) 4 (&gt;L:EMB120_SND_EXT, number) } els{ (A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 1 (&gt;${v}, bool) 3 (&gt;L:EMB120_SND_EXT, number) } }`));
  ext.push(vis(`DefuelJet${t}`, `DEFUEL_JET_${t}`, `(${v}, bool) ${q} 0.1 &gt; and`));
  ext.push(`\t\t<Component ID="DefuelFlow${t}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Update">\n\t\t\t\t<FREQUENCY>4</FREQUENCY>\n\t\t\t\t<UPDATE_CODE>(A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and ! if{ 0 (&gt;${v}, bool) } (${v}, bool) if{ ${q} ${(DEFUEL_GPM / 240).toFixed(4)} - 0 max (&gt;A:FUELSYSTEM TANK QUANTITY:${i}, gallons) }</UPDATE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
}
// gear doors: same code and lag as their leg, so they stay in step; the sequence "doors open, leg moves, forward
// doors shut" is in the keyframes (apply-tripo-model.mjs). The AFT_ doors stay open with the gear down.
for (const [node, pos] of [['NOSE_#L', 'CENTER'], ['NOSE_#R', 'CENTER'], ['MAIN_#L1', 'LEFT'], ['MAIN_#L2', 'LEFT'], ['MAIN_#R1', 'RIGHT'], ['MAIN_#R2', 'RIGHT']]) {
  for (const name of [node.replace('#', ''), node.replace('#', 'AFT_')]) {
    const held = name.includes('AFT_') ? '' : ` ${FFL.DOOR_HELD(['CENTER', 'LEFT', 'RIGHT'].indexOf(pos))} max`;   // after a free fall the forward doors stay open
    ext.push(anim(`GearDoor_${name}`, `GEAR_DOOR_${name}`, `(A:GEAR ${pos} POSITION, percent) (L:EMB120_GEAR_DOOR_POS, number)${held} 18 * (A:GEAR ${pos} POSITION, percent) 50 &gt; if{ - } els{ + }`, '\n\t\t\t\t<ANIM_LAG>40</ANIM_LAG>'));
  }
}
for (const [tag, i] of [['L', 1], ['R', 2]]) {
  ext.push(anim(`Prop${tag}`, `PROP_${tag}`, `(A:PROP ROTATION ANGLE:${i}, degrees)`, '\n\t\t\t\t<ANIM_WRAP>True</ANIM_WRAP>', 360));
  for (let b = 0; b < D.PROP.blades; b++) ext.push(anim(`Blade${tag}${b}`, `BLADE_${tag}_${b}`, `(A:PROP BETA:${i}, degrees) 15 + 95 / 100 * 0 max 100 min`, '\n\t\t\t\t<ANIM_LAG>60</ANIM_LAG>'));
  // solid blades, then smeared blades, then the see-through disc (lib/prop.mjs)
  const rpm = `(A:PROP RPM:${i}, rpm)`;
  ext.push(vis(`PropBlades${tag}`, `BLADES_${tag}`, `${rpm} ${RPM.slow} &lt;`));
  ext.push(vis(`PropSlow${tag}`, `PROP_SLOW_${tag}`, `${rpm} ${RPM.slow} &gt;= ${rpm} ${RPM.disc} &lt; and`));
  ext.push(vis(`PropDisc${tag}`, `PROP_DISC_${tag}`, `${rpm} ${RPM.disc} &gt;=`));
  // the inboard and the outboard flap are apart: the OVERRIDE switches move one pair (overhead-sys.ts)
  for (const [part, v] of [['IN', 'I'], ['OUT', 'O']]) ext.push(anim(`Flap${tag}${part}`, `FLAP_${tag}_${part}`, `(L:EMB120_FLP_OVR_SHOW, bool) if{ (L:EMB120_FLP_${v}, number) } els{ (A:TRAILING EDGE FLAPS ${tag === 'L' ? 'LEFT' : 'RIGHT'} ANGLE, degrees) } 45 / 100 *`));
  ext.push(anim(`NacelleFlap${tag}`, `NACELLE_FLAP_${tag}`, `(L:EMB120_FLP_OVR_SHOW, bool) if{ (L:EMB120_FLP_I, number) } els{ (A:TRAILING EDGE FLAPS ${tag === 'L' ? 'LEFT' : 'RIGHT'} ANGLE, degrees) } 45 / 100 *`));
  const own = (k, code, rest) => (tag === 'R' ? `(L:EMB120_${k}_DISC, bool) if{ ${rest} } els{ ${code} }` : code);   // disconnected: the right side rests at neutral
  ext.push(anim(`Aileron${tag}`, `AILERON_${tag}`, own('AIL', `(A:AILERON ${tag === 'L' ? 'LEFT' : 'RIGHT'} DEFLECTION, degrees) 20 + 40 / 100 *`, 50)));
  ext.push(anim(`Elevator${tag}`, `ELEVATOR_${tag}`, own('ELEV', '(A:ELEVATOR DEFLECTION, degrees) 15 + 40 / 100 *', 37.5)));
}
ext.push(anim('Rudder', 'RUDDER', '(A:RUDDER DEFLECTION, degrees) 30 + 60 / 100 *'));
// hatch of the electrical compartment, left of the nose: a click on it (outside, walkaround) opens or closes it; it opens only when stopped on the ground and is shut in flight
// What is seen inside an open compartment or an open cowl takes the mouse, with the plain cursor and no action: nothing there was clickable, so the pointer went on to the hatch or
// the cowl on the far side. tools/check-clicks.mjs casts the rays. The nearest clickable node wins [EST, the SDK does not say].
// Should the sim pick one of them through a shut hatch, the click opens that hatch, so a hatch can never be locked by what is behind it.
// It does so in the sim: the shut hatch opened but never turned blue. So they light up the hatch they belong to.
// Emergency power supply in the electrical compartment (overhead-sys.ts, emergencySupply): lamps, sprung TEST lever (5 s a click) and the cell switches. Written before the walls behind
// them; behind a shut hatch they open it, like the walls.
{ const V = '(L:EMB120_EPS_V, number)', TM = '(E:SIMULATION TIME, second)', T = '(L:EMB120_SW_EPST_T, number)', C = 'L:EMB120_SW_EPSC, number';
  for (const [k, code] of [['V27', `${V} 27 &gt;=`], ['V25', `${V} 25 &gt;=`], ['V24', `${V} 24 &gt;=`], ['V20', `${V} 20 &gt;=`], ['HOT', '(L:EMB120_EPS_HOT, bool)'], ['HEAT', '(L:EMB120_EPS_HEAT, bool)'], ['CELLS', '(L:EMB120_EPS_CELLS, bool)']])
    ext.push(`\t\t<Component ID="Eps${k}" Node="ELEC_BAY_EPS_${k}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">\n\t\t\t\t<EMISSIVE_CODE>${code} 5 *</EMISSIVE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
  ext.push(anim('EpsLever', 'EPS_LEVER', `${T} 0 &gt; ${TM} ${T} - 5 &lt; and 100 *`, '\n\t\t\t\t<ANIM_LAG>600</ANIM_LAG>'), anim('EpsDips', 'EPS_DIPS', `(${C}) 100 *`, '\n\t\t\t\t<ANIM_LAG>600</ANIM_LAG>'));
  /** Click inside the open compartment. */
  const inBay = (id, node, lit, code) => clickOn(id, node, `(L:EMB120_ELEC_HATCH, bool) if{ ${code} } els{ (A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 1 (&gt;L:EMB120_ELEC_HATCH, bool) 1 (&gt;L:EMB120_SND_EXT, number) } }`).replace('<LEFT_SINGLE_CODE>', `<HIGHLIGHT_NODE_ID>${lit}</HIGHLIGHT_NODE_ID>\n\t\t\t\t<LEFT_SINGLE_CODE>`);
  ext.push(inBay('EpsTESTClick', 'ELEC_BAY_EPS_HIT_TEST', 'ELEC_BAY_EPS_LEVER', `${TM} (&gt;L:EMB120_SW_EPST_T, number)`), inBay('EpsCELLSClick', 'ELEC_BAY_EPS_HIT_CELLS', 'ELEC_BAY_EPS_DIPS', `(${C}) ! (&gt;${C})`));
  // its six breakers: 1 DOOR EXT PWR, 2 BATT, 3 BATT EMER CNTOR, 4 EXT PWR CONTROL, 5 HOT BATT BUS, 6 DOOR CNTOR BATT (overhead-sys.ts, syncElec)
  for (let k = 1; k <= 6; k++) ext.push(anim(`NoseCb${k}`, `NOSE_CB_${k}`, `(L:EMB120_CB_NB${k}, bool) 100 *`, '\n\t\t\t\t<ANIM_LAG>900</ANIM_LAG>'), inBay(`NoseCb${k}Click`, `ELEC_BAY_CB_HIT_${k}`, `ELEC_BAY_CB_${k}`, `(L:EMB120_CB_NB${k}, bool) ! (&gt;L:EMB120_CB_NB${k}, bool)`)); }
for (const [node, v, i] of BLOCKERS) ext.push(`\t\t<Component ID="Block_${node}" Node="${node}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<CURSOR>Normal</CURSOR>\n\t\t\t\t<HIGHLIGHT_NODE_ID>${v}_SKIN</HIGHLIGHT_NODE_ID>\n\t\t\t\t<LEFT_SINGLE_CODE>(L:EMB120_${v}, bool) ! (A:SIM ON GROUND, bool) and ${i ? `(A:GENERAL ENG COMBUSTION:${i}, bool) !` : '(A:GROUND VELOCITY, knots) 1 &lt;'} and if{ 1 (&gt;L:EMB120_${v}, bool) 1 (&gt;L:EMB120_SND_EXT, number) }</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
ext.push(anim('ElecHatch', 'ELEC_HATCH', '(L:EMB120_ELEC_HATCH, bool) (A:SIM ON GROUND, bool) and 100 *', '\n\t\t\t\t<ANIM_LAG>70</ANIM_LAG>'));
ext.push(`\t\t<Component ID="ElecHatchClick" Node="ELEC_HATCH_SKIN">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(L:EMB120_ELEC_HATCH, bool) if{ 0 (&gt;L:EMB120_ELEC_HATCH, bool) 2 (&gt;L:EMB120_SND_EXT, number) } els{ (A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 1 (&gt;L:EMB120_ELEC_HATCH, bool) 1 (&gt;L:EMB120_SND_EXT, number) } }</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// hydraulic compartment, right of the nose: the hatch works like the electrical one; with it open, a click on the striped lever moves the ground valve of the gear
// doors (OPERATION / MAINTENANCE on its plate). In MAINTENANCE, stopped on the ground with the gear down, all the doors open (frame 82 of their clip); leaving the ground puts it back.
ext.push(anim('HydHatch', 'HYD_HATCH', '(L:EMB120_HYD_HATCH, bool) (A:SIM ON GROUND, bool) and 100 *', '\n\t\t\t\t<ANIM_LAG>70</ANIM_LAG>'));
ext.push(anim('HydLever', 'HYD_LEVER', '(L:EMB120_GEAR_DOOR_VALVE, bool) 100 *', '\n\t\t\t\t<ANIM_LAG>200</ANIM_LAG>'));
ext.push(`\t\t<Component ID="HydHatchClick" Node="HYD_HATCH_SKIN">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(L:EMB120_HYD_HATCH, bool) if{ 0 (&gt;L:EMB120_HYD_HATCH, bool) 2 (&gt;L:EMB120_SND_EXT, number) } els{ (A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 1 (&gt;L:EMB120_HYD_HATCH, bool) 1 (&gt;L:EMB120_SND_EXT, number) } }</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
for (const part of ['YELLOW', 'BLACK', 'PIN']) ext.push(`\t\t<Component ID="HydLever${part}Click" Node="HYD_LEVER_${part}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(L:EMB120_HYD_HATCH, bool) if{ (L:EMB120_GEAR_DOOR_VALVE, bool) ! (&gt;L:EMB120_GEAR_DOOR_VALVE, bool) }</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// baggage door: exit 1 of the simulator, so CARGO DOOR, the DOORS warning and the ground services follow it. A click on the lever or anywhere on the door opens it (stopped on the ground)
//; a second click or, with the door out of reach under the ceiling, the net behind it closes it. One animation for the three parts: lever, way in, slide up (lib/baggage-door.mjs)
const BAG_OPEN = '(A:INTERACTIVE POINT OPEN:1, percent)', BAG_GOAL = '(A:INTERACTIVE POINT GOAL:1, percent)';
for (const [id, node] of [['BagDoor', 'BAG_DOOR'], ['BagDoorRail', 'BAG_DOOR_RAIL'], ['BagLever', 'BAG_LEVER']]) ext.push(anim(id, node, BAG_OPEN));
for (const [id, node, open] of [...['LEVER_RED', 'LEVER_PIN', 'DOOR_SKIN', 'DOOR_BAND', 'DOOR_SLOT', 'DOOR_SLOT_RED', 'DOOR_PRINTS', 'DOOR_INNER'].map((n) => [`Bag${n.replace(/_/g, '')}`, `BAG_${n}`, true]), ['BagNet', 'BAG_BAY_STRAP', false]]) ext.push(`\t\t<Component ID="${id}Click" Node="${node}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<LEFT_SINGLE_CODE>${BAG_GOAL} 50 &gt; if{ 0 (&gt;A:INTERACTIVE POINT GOAL:1, percent) 2 (&gt;L:EMB120_SND_EXT, number) }${open ? ' els{ (A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 100 (&gt;A:INTERACTIVE POINT GOAL:1, percent) 1 (&gt;L:EMB120_SND_EXT, number) } }' : ''}</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
// hatch of the fueling panel under the right wing: click on the walkaround, stopped on the ground
// and the round door of the oxygen service panel on the starboard side; its gauge reads the crew bottle (overhead-sys.ts)
for (const [id, node, v, hit] of [['FuelHatch', 'FUEL_HATCH', 'EMB120_FUEL_HATCH', ['SKIN', 'INNER']], ['AdapterHatch', 'ADAPTER_HATCH', 'EMB120_ADAPTER_HATCH', ['SKIN', 'INNER', 'YELLOW']], ['OxyDoor', 'OXY_DOOR', 'EMB120_OXY_DOOR', ['SKIN', 'ORANGE', 'CARD', 'STEEL']]]) {
  ext.push(anim(id, node, `(L:${v}, bool) (A:SIM ON GROUND, bool) and 100 *`, `\n\t\t\t\t<ANIM_LAG>70</ANIM_LAG>`));
  for (const p of hit) ext.push(`\t\t<Component ID="${id}${p}Click" Node="${node}_${p}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">\n\t\t\t\t<LEFT_SINGLE_CODE>(L:${v}, bool) if{ 0 (&gt;L:${v}, bool) 2 (&gt;L:EMB120_SND_EXT, number) } els{ (A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 1 (&gt;L:${v}, bool) 1 (&gt;L:EMB120_SND_EXT, number) } }</LEFT_SINGLE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
}
ext.push(anim('OxyNeedle', 'OXY_NEEDLE', '(L:EMB120_OXY_PSI, number) 20 / 0 max 100 min'));
// lamp of the fueling panel: no manual describes it; it is taken to come on with the hatch, as long as one of the DC buses that feed the panel is alive
for (const [id, node, k] of [['Lamp', 'BLUE', 6], ['Plate', 'PLATE', 1], ['Print', 'FACE', 1]]) ext.push(`\t\t<Component ID="FuelPanel${id}" Node="FUEL_PANEL_${node}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">\n\t\t\t\t<EMISSIVE_CODE>${FP.FUEL_LAMP.replace(/>/g, "&gt;").replace(/</g, "&lt;")} ${k} *</EMISSIVE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
ext.push(`\t\t<Component ID="GearDoorValve">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>10</FREQUENCY>
\t\t\t\t<UPDATE_CODE>
\t\t\t\t\t(A:SIM ON GROUND, bool) ! if{ 0 (&gt;L:EMB120_GEAR_DOOR_VALVE, bool) }
\t\t\t\t\t(L:EMB120_GEAR_DOOR_VALVE, bool) (A:GROUND VELOCITY, knots) 1 &lt; and (A:GEAR CENTER POSITION, percent) 99 &gt; and (L:EMB120_GEAR_OVRD, number) 0 &gt; (L:EMB120_CB_B26, bool) ! and ${FP.xmlSafe(FFL.DOWN)} and or if{ (L:EMB120_GEAR_DOOR_POS, number) 0.04 + 1 min (&gt;L:EMB120_GEAR_DOOR_POS, number) } els{ (L:EMB120_GEAR_DOOR_POS, number) 0.04 - 0 max (&gt;L:EMB120_GEAR_DOOR_POS, number) }
\t\t\t\t</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// forward door: exit 0 of the simulator, so the DOORS warning, the overhead lights, the sound and the ground services follow it. Outside, a click on the handle opens it (stopped on the
// ground); the orange lid gives access to PRESS CLOSE DOOR, and IN TRANSIT is lit while the door moves: it hangs on the HOT BATTERY BUS [ELECTRICAL_POWER, list of the bus: FORWARD ENTRY DOOR], alive with BATTERY off.
const DOOR_OPEN = '(A:INTERACTIVE POINT OPEN:0, percent)', DOOR_GOAL = '(A:INTERACTIVE POINT GOAL:0, percent)';
for (const n of ['', '_RAIL_A', '_RAIL_F', '_LINK1_A', '_LINK1_F', '_LINK2_A', '_LINK2_F', '_LINK3_A', '_LINK3_F', '_STEP_1', '_STEP_2', '_STEP_3', '_STEP_4']) ext.push(anim(`FwdDoor${n}`, `FWD_DOOR${n}`, DOOR_OPEN));
ext.push(anim('FwdDoorHandle', 'FWD_DOOR_HANDLE', `${DOOR_GOAL} 50 &gt; ${DOOR_OPEN} 45 &lt; and 100 *`, '\n\t\t\t\t<ANIM_LAG>200</ANIM_LAG>'));
ext.push(anim('FwdDoorLid', 'FWD_DOOR_LID', '(L:EMB120_FWD_DOOR_LID, bool) (A:SIM ON GROUND, bool) and 100 *', '\n\t\t\t\t<ANIM_LAG>150</ANIM_LAG>'));
for (const [id, node] of [['Handle', 'FWD_DOOR_HANDLE_MAROON'], ['Grab', 'FWD_DOOR_REDOUT']]) ext.push(`\t\t<Component ID="FwdDoor${id}Click" Node="${node}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and ${DOOR_OPEN} 5 &lt; and if{ 100 (&gt;A:INTERACTIVE POINT GOAL:0, percent) }</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
for (const part of ['SKIN', 'ORANGE', 'DARK', 'METAL']) ext.push(`\t\t<Component ID="FwdDoorLid${part}Click" Node="FWD_DOOR_LID_${part}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(L:EMB120_FWD_DOOR_LID, bool) if{ 0 (&gt;L:EMB120_FWD_DOOR_LID, bool) 2 (&gt;L:EMB120_SND_EXT, number) } els{ (A:SIM ON GROUND, bool) (A:GROUND VELOCITY, knots) 1 &lt; and if{ 1 (&gt;L:EMB120_FWD_DOOR_LID, bool) 1 (&gt;L:EMB120_SND_EXT, number) } }</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
ext.push(`\t\t<Component ID="FwdDoorClose" Node="FWD_DOOR_PANEL_BUTTON">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(L:EMB120_FWD_DOOR_LID, bool) (L:EMB120_DOOR_PWR, bool) and if{ 0 (&gt;A:INTERACTIVE POINT GOAL:0, percent) }</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
ext.push(`\t\t<Component ID="FwdDoorTransit" Node="FWD_DOOR_PANEL_LAMP">
\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">
\t\t\t\t<EMISSIVE_CODE>${DOOR_OPEN} 2 &gt; ${DOOR_OPEN} 98 &lt; and (L:EMB120_DOOR_PWR, bool) and 8 *</EMISSIVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// passenger cabin lights seen through the windows: ceiling and walls glow with INTERNAL LIGHTS / CABIN
const CABIN_ON = '(L:EMB120_SW_CABLT, number) 2 == if{ 1 } els{ (L:EMB120_SW_CABLT, number) 1 == if{ 0.35 } els{ 0 } } (L:EMB120_ELEC_V_4, number) 18 &gt; * (L:EMB120_CB_A31, bool) ! *';
for (const k of ['CEIL', 'WALL', 'BIN']) ext.push(`\t\t<Component ID="CabinGlow${k}" Node="CABIN_${k}">
\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">
\t\t\t\t<EMISSIVE_CODE>${CABIN_ON}</EMISSIVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// Windshield wipers: phase 0..1 of one there-and-back sweep, worked out by the arm's own animation, so it runs at every frame drawn (as a separate update it ran late and looked slow; Gustavo, 23/12/2026). OFF finishes the sweep and parks; without power (breaker B10 / B11, DC bus 1 / 2) the blade
// stays where it is. About 80 strokes a minute in LOW and 140 in HI, a cycle being two strokes, and 8 s between the cycles of TIMER; ours run faster on purpose, 80 and 125 whole cycles, because he found them slow. TIMER sweeps without any pause, at the rate of LOW: Gustavo's decision, 23/12/2026 (it used to wait 6 s, then 3 s).
for (const [t, i, brk, bus] of [['L', 1, 'B10', 2], ['R', 2, 'B11', 3]]) {
  const sw = `(L:EMB120_SW_WIP${i}, number)`, ph = `L:EMB120_WIPER_PH_${i}, number`, was = `L:EMB120_WIPER_T_${i}, number`, T = '(E:SIMULATION TIME, second)';
  const step = `${T} (${was}) - 0 max 0.5 min sp0 ${T} (&gt;${was})
\t\t\t\t\t(L:EMB120_CB_${brk}, bool) ! (L:EMB120_ELEC_V_${bus}, number) 18 &gt; and if{
\t\t\t\t\t(${ph}) 0 &gt; ${sw} 0 &gt; or if{
\t\t\t\t\t(${ph}) ${sw} 3 == if{ 2.083 } els{ 1.333 } l0 * + (&gt;${ph})
\t\t\t\t\t(${ph}) 1 &gt;= if{ ${sw} 0 &gt; if{ (${ph}) 1 % } els{ 0 } (&gt;${ph}) }
\t\t\t\t\t} }`, turn = `1 (${ph}) 360 * dgrd cos - 50 *`;
  ext.push(anim(`WiperARM${t}`, `WIPER_ARM_${t}`, `${step}\n\t\t\t\t\t${turn}`), anim(`WiperBLADE${t}`, `WIPER_BLADE_${t}`, turn));
}
// exterior lamps: the steady ones follow their light, the flashing ones are the EmMesh of theirs (systems.cfg)
for (const [node, light] of [['NAV_L', 'NAV'], ['NAV_R', 'NAV'], ['NAV2_L', 'NAV'], ['NAV2_R', 'NAV'], ['NAV_T', 'NAV'], ['LDG_L', 'LANDING'], ['LDG_R', 'LANDING'], ['TAXI_L', 'TAXI'], ['TAXI_R', 'TAXI'], ['INSP_L', 'WING'], ['INSP_R', 'WING'], ['LOGO_L', 'LOGO'], ['LOGO_R', 'LOGO']]) ext.push(`\t\t<Component ID="Lens_${node}" Node="LENS_${node}">
\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">
\t\t\t\t<EMISSIVE_CODE>(A:LIGHT ${light} ON, bool)</EMISSIVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
const xml = (guid, lods, body) => `<?xml version="1.0" encoding="utf-8"?>
<ModelInfo guid="${guid}" version="1.1">
\t<LODS>
${lods.map(([minSize, file]) => `\t\t<LOD minSize="${minSize}" ModelFile="${file}"/>`).join('\n')}
\t</LODS>
\t<Behaviors>
\t\t<Include ModelBehaviorFile="Asobo\\Generic.xml"/>
${body.join('\n')}
\t</Behaviors>
</ModelInfo>
`;
// All levels come from the same model (tools/make-lods.mjs, which explains the sim's vertex allowance); the farther ones carry a frozen cockpit (tools/add-cockpit-proxy.mjs).
const CLK = { switch: 1, push: 2, rotary: 3, guard: 4, lever: 5, breaker: 6 }, clk = (k) => `${CLK[k]} (&gt;L:EMB120_SND_CLK, number)`;   // click sounds, see ClickSound
const mouse = ({ up, down, press = '', drag = '', release = '' }) => `\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_WheelLeftDrag_Axis">
\t\t\t\t<AXIS>Y</AXIS>
\t\t\t\t<DOWN_CODE>${press}</DOWN_CODE>${release ? `\n\t\t\t\t<RELEASE_CODE>${release}</RELEASE_CODE>` : ''}
\t\t\t\t<DRAG_CODE>${drag}</DRAG_CODE>
\t\t\t\t<POSITIVE_AXIS_CODE>${up}</POSITIVE_AXIS_CODE>
\t\t\t\t<NEGATIVE_AXIS_CODE>${down}</NEGATIVE_AXIS_CODE>
\t\t\t</UseTemplate>`;
// fueling panel under the right wing (lib/fuel-panel.mjs, logic in fuel-logic.mjs)
{ const X = FP.xmlSafe, left = (id, node, code) => ext.push(clickOn(id, node, X(code)));
  for (const [k, code] of Object.entries(FP.ANIM)) ext.push(anim(`Fuel_${k}`, `FUEL_${k}`, X(code), `\n\t\t\t\t<ANIM_LAG>${/NEEDLE/.test(k) ? 60 : 400}</ANIM_LAG>`));
  for (const k of ['MASTER', 'SOV_L', 'SOV_R', 'DEF_L', 'DEF_R']) { left(`FuelBase_${k}`, `FUEL_BASE_${k}`, FP.CLICK[k]); left(`FuelLever_${k}`, `FUEL_${k}_METAL`, FP.CLICK[k]); }
  for (const [t] of FP.SIDES) { left(`FuelGuard_${t}`, `FUEL_GRD_${t}_RED`, FP.CLICK[`GRD_${t}`]); const b = FP.BUG[t]; ext.push(`\t\t<Component ID="FuelDial_${t}" Node="FUEL_DIAL_${t}">\n${mouse({ up: X(b.up), down: X(b.down), press: X(b.press) })}\n\t\t</Component>`); }
  left('FuelTest', 'FUEL_TEST', FP.CLICK.TEST);
  for (const [k, code] of Object.entries(FP.LAMPS)) ext.push(`\t\t<Component ID="FuelLight_${k}" Node="FUEL_LAMP_${k}">\n\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">\n\t\t\t\t<EMISSIVE_CODE>${X(code)} 4 *</EMISSIVE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
  ext.push(`\t\t<Component ID="FuelingLogic">\n\t\t\t<UseTemplate Name="ASOBO_GT_Update">\n\t\t\t\t<FREQUENCY>${FP.HZ}</FREQUENCY>\n\t\t\t\t<UPDATE_CODE>\n${X(FP.update(+(fuelGal - unusableGal).toFixed(1)))}\n\t\t\t\t</UPDATE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
}
ext.push(vis('CockpitProxy', 'CKPROXY', '(A:CAMERA STATE, enum) 2 !='));   // frozen cockpit of the farther levels: never together with the real one
const int = [];
int.push('\t\t<!-- EFIS-85 tubes, analog instruments and touch panels: the F27-proven form, an emissive component on every screen node -->');
for (const id of [...UNITS.map((u) => u.id), 'AUX_CHR_L', 'AUX_CHR_R', 'AUX_CMP', 'AUX_GSL', 'AUX_BKB', 'AUX_FLP', 'OVH_FLAP']) {   // windows of the page AUX: yoke clocks, standby compass; of OVH: the flap computer's bars
  int.push(`\t\t<Component ID="Screen_${id}" Node="SCREEN_${id}">
\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">
\t\t\t\t<EMISSIVE_CODE>(E:TIME OF DAY, enum) 3 == if{ 0.68 } els{ (E:TIME OF DAY, enum) 2 == if{ 0.82 } els{ 1 } }</EMISSIVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
}
// PANEL LT on the overhead has the overhead; the PANEL knobs of the glareshield have the rest, the centre with the left one
const LEGEND_KNOB = (n) => (/^OV_|OVERHEAD/.test(n) ? 'L:EMB120_PANEL_BRT' : `L:EMB120_LT_PANEL_${/^CK_CONSOLE_R/.test(n) ? 'R' : 'L'}`);
const legendEmis = (knob) => `(L:EMB120_ELEC_V_6, number) 18 &gt; if{ (${knob}, number) (E:TIME OF DAY, enum) 1 == if{ 0.08 * } els{ (E:TIME OF DAY, enum) 3 == if{ 0.88 * } els{ 0.55 * } } } els{ 0 }`;
int.push('\t\t<!-- legends lit from behind (EMB120_COCKPIT_EMIS) on isolated *_EMIS atlas nodes only, with power on EMERG BUS 1; by day nearly out, so the white print shows -->');
for (const n of ['CK_CONSOLE_L_EMIS', 'CK_CONSOLE_R_EMIS', 'CK_GLARESHIELD_EMIS', 'CK_MAIN_PANEL_EMIS', 'CK_OVERHEAD_EMIS', 'CK_PEDESTAL_EMIS', 'OV_APUSOV_LID_MESH_EMIS', 'OV_EMERG_LID_MESH_EMIS', 'OV_FTHR1_LID_MESH_EMIS', 'OV_FTHR2_LID_MESH_EMIS', 'OV_FLPOVR_LID_MESH_EMIS', 'O2_PRESS_MESH']) {
  int.push(`\t\t<Component ID="Legends_${n}" Node="${n}">
\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">
\t\t\t\t<EMISSIVE_CODE>${legendEmis(LEGEND_KNOB(n))}</EMISSIVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
}
// Mouse on a knob or lever: wheel, or hold and drag up / down. ASOBO_GT_Interaction_Wheel_Code, used here until 0.8.11, does not exist in the sim:
// nothing happened and nothing was reported. `drag` may use s0 = (O:DragScale), the signed travel in half thousandths of the window's height.
const dimKnob = (id, node, lvar) => `\t\t<Component ID="${id}" Node="${node}">
${mouse({
  press: `(${lvar}, number) 0.75 &gt; if{ 0.6 } els{ (${lvar}, number) 0.45 &gt; if{ 0.3 } els{ (${lvar}, number) 0.15 &gt; if{ 0 } els{ 1 } } } (&gt;${lvar}, number)`,
  up: `(${lvar}, number) 0.1 + 1 min (&gt;${lvar}, number)`, down: `(${lvar}, number) 0.1 - 0 max (&gt;${lvar}, number)` })}
\t\t</Component>`;
int.push(dimKnob('PanelLt', 'PANEL_LT_HIT', 'L:EMB120_PANEL_BRT'));
// the eight dimmers at the ends of the glareshield: click and wheel as on PANEL LT; the pointer turns from OFF (0) to BRT (100)
for (const k of LIGHT_KNOBS) int.push(anim(`Dim_${k.node}`, k.node, `(${k.lvar}, number) 100 *`, '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'), dimKnob(`DimHit_${k.node}`, `${k.node}_HIT`, k.lvar));
const circuitNo = (k) => CIRCUIT_COUNT - 1 - LIGHT_KNOBS.filter((q) => q.pot).length + LIGHT_KNOBS.filter((q) => q.pot).indexOf(k) + 1;
int.push(`\t\t<Component ID="CockpitLights">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>10</FREQUENCY>
\t\t\t\t<UPDATE_CODE>
${LIGHT_KNOBS.filter((k) => k.pot).map((k) => `\t\t\t\t\t(A:LIGHT POTENTIOMETER:${k.pot}, percent) (${k.lvar}, number) 100 * - abs 1 &gt; if{ (${k.lvar}, number) 100 * ${k.pot} (&gt;K:2:LIGHT_POTENTIOMETER_SET) }
\t\t\t\t\t(A:CIRCUIT SWITCH ON:${circuitNo(k)}, bool) (${k.lvar}, number) 0.01 &gt; != if{ ${circuitNo(k)} (&gt;K:ELECTRICAL_CIRCUIT_TOGGLE) }`).join('\n')}
\t\t\t\t\t(L:EMB120_SW_CABLT, number) 2 == if{ 100 } els{ 35 } sp0 (A:LIGHT POTENTIOMETER:${CABIN_LT.pot}, percent) l0 - abs 1 &gt; if{ l0 ${CABIN_LT.pot} (&gt;K:2:LIGHT_POTENTIOMETER_SET) }
\t\t\t\t\t(A:CIRCUIT SWITCH ON:${CIRCUIT_COUNT}, bool) (L:EMB120_SW_CABLT, number) 0 &gt; != if{ ${CIRCUIT_COUNT} (&gt;K:ELECTRICAL_CIRCUIT_TOGGLE) }
\t\t\t\t</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
int.push('\t\t<!-- FMC keys: a click sends H:EMB120_FMC_<id> to the instrument and dips the key for 0.25 s (instruments/src/units/fmc.ts) -->');
for (const { id } of FMC_KEYS) {
  const node = `FMC_KEY_${id}_TEX`, T = `L:EMB120_FMC_T_${id}`, t = `(E:SIMULATION TIME, second) (${T}, number) -`;
  int.push(`\t\t<Component ID="FmcKey_${id}" Node="${node}">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>${node}</ANIM_NAME>
\t\t\t\t<ANIM_CODE>${t} 25 * 1 min 0.18 ${t} - 25 * min 0 max 100 *</ANIM_CODE>
\t\t\t\t<ANIM_LAG>1500</ANIM_LAG>
\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>
\t\t\t</UseTemplate>
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(E:SIMULATION TIME, second) (&gt;${T}, number) (&gt;H:EMB120_FMC_${id})</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t\t<UseTemplate Name="ASOBO_GT_Material_Emissive_Code">
\t\t\t\t<EMISSIVE_CODE>${legendEmis('L:EMB120_LT_PANEL_L')}</EMISSIVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
}
for (const [tag] of [['L'], ['R']]) {
  // with a disconnect handle pulled the captain's side keeps the controls; the other column, wheel and surfaces rest at neutral
  const own = (k, code, rest) => (tag === 'R' ? `(L:EMB120_${k}_DISC, bool) if{ ${rest} } els{ ${code} }` : code);
  int.push(anim(`YokeColumn${tag}`, `YOKE_COLUMN_${tag}`, own('ELEV', '(A:YOKE Y POSITION, percent) 2 / 50 +', 50)));
  int.push(anim(`YokeWheel${tag}`, `YOKE_WHEEL_${tag}`, own('AIL', '(A:YOKE X POSITION, percent) 2 / 50 +', 50)));
  // pedals: frame 0 = full left rudder, 100 = full right; the toe part tips forward with its wheel brake
  for (const [s, side] of [['L', 'LEFT'], ['R', 'RIGHT']]) {
    int.push(anim(`Pedal${tag}${s}`, `PEDAL_${tag}_${s}`, '(A:RUDDER PEDAL POSITION, percent) 2 / 50 +'));
    int.push(anim(`PedalToe${tag}${s}`, `PEDAL_${tag}_${s}_TOE`, `(A:BRAKE ${side} POSITION, percent)`, '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'));
  }
}
// Power levers: 0 = flight idle, down to -25 % = REV, which opens only on the ground. Condition levers: 0 = FEATHER, 100 = MAX RPM; a pull at FEATHER goes on to
// FUEL CUT only with the red stop released, and a push out of FUEL CUT gives fuel again.
const lever = (pos, set, lo, pre = '', post = '') => {
  const go = (d) => `${pre}(A:${pos}, percent) ${d} + ${lo} max 100 min 163.83 * near (&gt;K:${set})${post}`;
  return { up: go('4'), down: go('-4'), drag: go('(O:DragScale) 0.15 *') };
};
const power = (i) => lever(`GENERAL ENG THROTTLE LEVER POSITION:${i}`, `THROTTLE${i}_SET`, '(A:SIM ON GROUND, bool) if{ -25 } els{ 0 }');
const condition = (i) => {
  const q = lever(`GENERAL ENG PROPELLER LEVER POSITION:${i}`, `PROP_PITCH${i}_SET`, '0'), cut = `(A:GENERAL ENG MIXTURE LEVER POSITION:${i}, percent) 1 &lt;`, open = `(&gt;K:MIXTURE${i}_RICH) 0 (&gt;L:EMB120_FEATHER_STOP, bool)`;
  const atStop = `(A:GENERAL ENG PROPELLER LEVER POSITION:${i}, percent) 0.5 &lt; (L:EMB120_FEATHER_STOP, bool) and`, lean = `(&gt;K:MIXTURE${i}_LEAN)`;
  return { up: `${cut} if{ ${open} } els{ ${q.up} }`, down: `${cut} ! if{ ${atStop} if{ ${lean} } els{ ${q.down} } }`,
    drag: `${cut} if{ (O:DragScale) 8 &gt; if{ ${open} } } els{ (O:DragScale) -8 &lt; ${atStop} and if{ ${lean} } els{ ${q.drag} } }` };
};
for (const i of [1, 2]) {
  int.push(`\t\t<Component ID="Power${i}" Node="POWER_LEVER_${i}">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>POWER_LEVER_${i}</ANIM_NAME>
\t\t\t\t<ANIM_CODE>(A:GENERAL ENG THROTTLE LEVER POSITION:${i}, percent) 25 + 125 / 100 *</ANIM_CODE>
\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>
\t\t\t</UseTemplate>
${mouse(power(i))}
\t\t</Component>`);
  // frame 0 = FUEL CUT, 20 = FEATHER, 28 = MIN RPM, 100 = MAX RPM (make-cockpit.mjs)
  int.push(`\t\t<Component ID="Condition${i}" Node="CONDITION_LEVER_${i}">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>CONDITION_LEVER_${i}</ANIM_NAME>
\t\t\t\t<ANIM_CODE>(A:GENERAL ENG MIXTURE LEVER POSITION:${i}, percent) 1 &lt; (A:GENERAL ENG COMBUSTION:${i}, bool) ! and if{ 0 } els{ (A:GENERAL ENG PROPELLER LEVER POSITION:${i}, percent) 0.8 * 20 + }</ANIM_CODE>
\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>
\t\t\t</UseTemplate>
${mouse(condition(i))}
\t\t</Component>`);
}
// wheel or a drag moves the flap lever one detent at a time: forward = up. L:EMB120_FLAP_DRAG keeps the time of the last step, so one drag does not run through all of them.
{
  const step = (cmp, ev) => `(O:DragScale) ${cmp} (E:SIMULATION TIME, second) (L:EMB120_FLAP_DRAG, number) - 0.35 &gt; and if{ (&gt;K:${ev}) (E:SIMULATION TIME, second) (&gt;L:EMB120_FLAP_DRAG, number) }`;
  int.push(`\t\t<Component ID="FlapLever" Node="FLAP_LEVER">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>FLAP_LEVER</ANIM_NAME>
\t\t\t\t<ANIM_CODE>(A:FLAPS HANDLE INDEX, number) 100 * 3 /</ANIM_CODE>
\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>
\t\t\t\t<ANIM_LAG>300</ANIM_LAG>
\t\t\t</UseTemplate>
${mouse({ up: '(&gt;K:FLAPS_DECR)', down: '(&gt;K:FLAPS_INCR)', drag: `${step('4 &gt;', 'FLAPS_DECR')} ${step('-4 &lt;', 'FLAPS_INCR')}` })}
\t\t</Component>`);
}
int.push(anim('TrimPointer', 'TRIM_POINTER', '(A:ELEVATOR TRIM PCT, percent) 0.667 * 33.3 + 0 max 100 min'));   // unit 4 (middle of the green band) = neutral, 8 units per full travel: an assumption
// MASTER WARNING / CAUTION caps on the glareshield: a push puts both out until something new comes on (aux-page.ts). The AUX page also
// takes clicks on its own canvas, but those do not reach it from the glareshield caps in the sim.
// ALARM CANCEL on the glareshield does the same: 'aural and visual warnings may be cancelled by pressing one of the ALARM CANCEL buttons' [Landing Gear and Brakes]
for (const id of ['ALARM_CANCEL', 'MASTER_ACK_WL', 'MASTER_ACK_WR', 'MASTER_ACK_CL', 'MASTER_ACK_CR']) int.push(`\t\t<Component ID="${id}" Node="${id}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(E:SIMULATION TIME, second) (&gt;L:EMB120_MASTER_ACK, number)${id === 'ALARM_CANCEL' ? ' (E:SIMULATION TIME, second) (&gt;L:EMB120_ATTMON_T, number)' : ''}</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// TEST in the middle of the glareshield = fire detection test; baggage smoke test; the two stall warning tests of the aft pedestal
for (const [id, lvar] of [['LAMP_TEST_GEAR_A', 'GEARTEST_A_T'], ['LAMP_TEST_GEAR_B', 'GEARTEST_B_T'], ['DOWN_LOCK_REL', 'DNLOCK_T'], ['ATTMON_HIT', 'ATTMON_T'], ['BAG_TEST_HIT', 'SW_BAGTEST_T'], ['STALL_TEST_1', 'SW_STLT1_T'], ['STALL_TEST_2', 'SW_STLT2_T'], ['GS_INH_HIT', 'SW_GSINH_T'], ['CAB_CALL_L', 'SW_CABCALL_T'], ['CAB_CALL_R', 'SW_CABCALL_T'], ['ATD_CALL_L', 'SW_ATDCALL_T'], ['ATD_CALL_R', 'SW_ATDCALL_T']]) int.push(`\t\t<Component ID="${id}" Node="${id}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(E:SIMULATION TIME, second) (&gt;L:EMB120_${lvar}, number)</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// MFD bezel: every key sends its H event; INT turns with click or wheel (instruments/src/units/mfd.ts)
for (const id of [...MFD_KEYS.map(([k]) => k), 'PWR', 'JU', 'JD', 'JL', 'JR']) int.push(`\t\t<Component ID="MFD_HIT_${id}" Node="MFD_HIT_${id}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>(&gt;H:EMB120_MFD_${id})</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
int.push(`\t\t<Component ID="MfdInt" Node="MFD_HIT_INT">\n${mouse({ press: '(&gt;H:EMB120_MFD_INTC)', up: '(&gt;H:EMB120_MFD_INTU)', down: '(&gt;H:EMB120_MFD_INTD)' })}\n\t\t</Component>`);
// Landing gear lever: animates with GEAR HANDLE POSITION (with breaker B25 out, on its own) and toggles gear on click. On the ground its latch keeps it DOWN unless DOWN LOCK REL was pushed within 5 s
int.push(`\t\t<Component ID="GearLever" Node="GEAR_LEVER">
\t\t\t<UseTemplate Name="ASOBO_GT_Anim_Code">
\t\t\t\t<ANIM_NAME>GEAR_LEVER</ANIM_NAME>
\t\t\t\t<ANIM_CODE>${FP.xmlSafe(FFL.LEVER_ANIM)}</ANIM_CODE>
\t\t\t\t<ANIM_LENGTH>100</ANIM_LENGTH>
\t\t\t\t<ANIM_LAG>400</ANIM_LAG>
\t\t\t</UseTemplate>
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>${FP.xmlSafe(FFL.LEVER_CLICK)}</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// Landing gear emergency extension, compartment in the floor by the copilot's seat; code in lib/gear-free-fall.mjs. Shutting the lid puts the lever back on its clips.
{ const X = FP.xmlSafe, at = (id, node, code) => int.push(clickOn(id, node, X(code)));
  for (const [node, code] of Object.entries(FFL.ANIM)) int.push(anim(`Ff_${node}`, node, X(code), `\n\t\t\t\t<ANIM_LAG>${node === 'FF_LID' ? 250 : 200}</ANIM_LAG>`));
  for (const [node, code] of Object.entries(FFL.SHOW)) int.push(vis(`FfShow_${node}`, node, X(code)));
  for (const [node, code] of Object.entries(FFL.CLICK)) at(node, `${node}_MESH`, code);
  int.push(`\t\t<Component ID="GearFreeFall">\n\t\t\t<UseTemplate Name="ASOBO_GT_Update">\n\t\t\t\t<FREQUENCY>20</FREQUENCY>\n\t\t\t\t<UPDATE_CODE>\n${X(FFL.UPDATE)}\n\t\t\t\t</UPDATE_CODE>\n\t\t\t</UseTemplate>\n\t\t</Component>`);
}
// APU. Master OFF / ON (wakes the panel, opens the fuel valve) / START (momentary, springs back to ON): code in overhead-switches.mjs.
// STOP shuts the APU down but leaves the master ON, so rpm and EGT can be watched while it spools down.
const click = (id, code) => `\t\t<Component ID="${id}" Node="${id}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>${code}</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`;
const LAG = '\n\t\t\t\t<ANIM_LAG>600</ANIM_LAG>';
int.push(anim('ApuMaster', 'APU_SW_MASTER', APU_MASTER.state, LAG));
int.push(anim('ApuGen', 'APU_SW_GEN', '(A:APU GENERATOR SWITCH:1, bool) 50 *', LAG));
int.push(anim('ApuBleed', 'APU_SW_BLEED', '(A:BLEED AIR APU, bool) 100 *', LAG));
// flap computer on the overhead: RST clears the faults, CFD stops the flashing, BIT tests (lever at 0), BRT dims the bars
int.push(click('FLP_RST_HIT', '0 (&gt;L:EMB120_FLP_CTL_FAULT, bool) 0 (&gt;L:EMB120_FLP_DISAGREE, bool) 0 (&gt;L:EMB120_FLP_CFD, bool) 0 (&gt;L:EMB120_SW_FLPBIT_T, number) 1 (&gt;L:EMB120_FLP_OVR_RST, bool)'));
int.push(click('FLP_CFD_HIT', '1 (&gt;L:EMB120_FLP_CFD, bool)'), click('FLP_BIT_HIT', '(E:SIMULATION TIME, second) (&gt;L:EMB120_SW_FLPBIT_T, number)'));
int.push(click('FLP_BRT_HIT', '(L:EMB120_FLP_BRT_SET, bool) ! if{ 1 (&gt;L:EMB120_FLP_BRT, number) } 1 (&gt;L:EMB120_FLP_BRT_SET, bool) (L:EMB120_FLP_BRT, number) 0.75 &gt; if{ 0.6 } els{ (L:EMB120_FLP_BRT, number) 0.45 &gt; if{ 0.3 } els{ 1 } } (&gt;L:EMB120_FLP_BRT, number)'));
// fire handles: a pull shuts fuel, hydraulics and bleed of that engine, a push opens them again
for (const i of [1, 2]) int.push(anim(`FireHandle${i}`, `FIRE_HANDLE_${i}`, `(L:EMB120_FIRE_HANDLE_${i}, bool) 100 *`, '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'), click(`FIRE_HANDLE_${i}_HIT`, `(L:EMB120_FIRE_HANDLE_${i}, bool) ! (&gt;L:EMB120_FIRE_HANDLE_${i}, bool)`));
// circuit breakers: a click pulls or resets one (what each feeds: instruments/src/breakers.ts)
for (const { id } of LIST) int.push(anim(`Brk_${id}`, `CB_${id}`, `(L:EMB120_CB_${id}, bool) 100 *`, '\n\t\t\t\t<ANIM_LAG>900</ANIM_LAG>'), click(`CB_${id}`, `(L:EMB120_CB_${id}, bool) ! (&gt;L:EMB120_CB_${id}, bool)`));
// EMERG / PARK BRAKE handle of the pedestal: pull and turn = set, push = release (one-page.mjs makes the node)
int.push(anim('ParkBrake', 'PARK_BRAKE', '(A:BRAKE PARKING POSITION, bool) 100 *', '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'));
int.push(click('PARK_BRAKE_HIT', '(&gt;K:PARKING_BRAKES)'));
// SET ALTITUDE knob: 100 ft a notch of the wheel, 1,000 ft up a click; the pointer turns once per 1,000 ft
// It turns the preselector (L:EMB120_ALT_PRE); instruments/src/autoflight.ts hands the altitude to the sim once ALT SEL is armed
const ALTSEL = '(L:EMB120_ALT_PRE, number)', altSet = (d) => `${ALTSEL} 100 / near 100 * ${d} + 100 max 32000 min (&gt;L:EMB120_ALT_PRE, number)`;
int.push(anim('AltKnob', 'ALT_KNOB', `${ALTSEL} 1000 % 10 /`, '\n\t\t\t\t<ANIM_WRAP>True</ANIM_WRAP>'));
const turnKnob = (id, node, up, down, press, release) => `\t\t<Component ID="${id}" Node="${node}">
${mouse({ up, down, press, release })}
\t\t</Component>`;
// FUEL TOTALIZER: FCTN changes between fuel used and fuel remaining; the knob held for 3 s sets, turned in FR it corrects by 10 lb a notch (instruments/src/units/totalizer.ts)
{ const T = (k) => `(L:EMB120_TOT_${k}, number)`, to = (k) => `(&gt;L:EMB120_TOT_${k}, number)`, turn = (d) => `${T('KN')} ${d} + ${to('KN')} ${T('FR_ON')} if{ ${T('FR')} ${d * 10} + 0 max 9990 min ${to('FR')} }`;
  int.push(click('TOT_FCTN_HIT', `${T('FR_ON')} ! ${to('FR_ON')}`), turnKnob('TotKnobHit', 'TOT_KNOB_HIT', turn(1), turn(-1), `(E:SIMULATION TIME, second) ${to('PULL_T')}`, `0 ${to('PULL_T')}`)); }
int.push(turnKnob('AltKnobHit', 'ALT_KNOB_HIT', altSet('100'), altSet('-100'), altSet('1000')));
// autopilot panel of the aft pedestal and the switches on the control wheels; the modes themselves are in instruments/src/autoflight.ts
{ const whl = (d) => `(L:EMB120_AP_WHL, number) ${d} + (&gt;L:EMB120_AP_WHL, number)`, W = [whl(1), whl(-1)];
  int.push(click('AP_YAW_HIT', '(A:AUTOPILOT YAW DAMPER, bool) if{ (&gt;K:YAW_DAMPER_OFF) } els{ (&gt;K:YAW_DAMPER_ON) }'),
    // a second push of ENGAGE leaves the rudder servo on
    click('AP_ENG_HIT', '(A:AUTOPILOT MASTER, bool) if{ (A:AUTOPILOT YAW DAMPER, bool) (&gt;K:AUTOPILOT_OFF) if{ (&gt;K:YAW_DAMPER_ON) } } els{ (&gt;K:AUTOPILOT_ON) }'), click('AP_SR_HIT', '(L:EMB120_AP_SR, number) 0 == (&gt;L:EMB120_AP_SR, number)'),
    click('AP_HB_HIT', '(A:AUTOPILOT MAX BANK ID, number) 0 &gt; if{ (&gt;K:AP_MAX_BANK_DEC) } els{ (&gt;K:AP_MAX_BANK_INC) }'), ...[['Up', 1], ['Dn', -1]].map(([n, d]) => turnKnob(`ApWheel${n}`, `AP_${n.toUpperCase()}_HIT`, W[0], W[1], `${W[d > 0 ? 0 : 1]} ${d} (&gt;L:EMB120_AP_HOLD, number)`, '0 (&gt;L:EMB120_AP_HOLD, number)')));   // held: a constant pitch rate
  // TURN: 5 deg of bank a notch, up to 30; a click puts it back in its detent, and it takes two notches within a second to leave it: one stray notch took HDG off. Transfer: either cap gives the autopilot to the other computer
  const T = '(L:EMB120_AP_TURN, number)', NOW = '(E:SIMULATION TIME, second)', tn = (d) => `${T} 0 == ${NOW} (L:EMB120_AP_TURN_T, number) - 1 &gt; and if{ ${NOW} (&gt;L:EMB120_AP_TURN_T, number) } els{ ${T} ${d} + -30 max 30 min (&gt;L:EMB120_AP_TURN, number) }`; int.push(anim('ApTurn', 'AP_TURN', `${T} 30 + 60 / 100 *`, '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'), turnKnob('ApTurnKnob', 'AP_TURN_KNOB', tn(5), tn(-5), '0 (&gt;L:EMB120_AP_TURN, number) 0 (&gt;L:EMB120_AP_TURN_T, number)'));
  for (const s of ['L', 'R']) int.push(click(`AP_XFR${s}_HIT`, '(L:EMB120_AP_XFR, number) 0 == (&gt;L:EMB120_AP_XFR, number)'));
  // go-around switch on each power lever: the autopilot stays only in APPR, in any other mode the flight director alone flies it; a second push does nothing
  for (const i of [1, 2]) int.push(click(`GA_HIT_${i}`, '(A:AUTOPILOT TAKEOFF POWER ACTIVE, bool) ! if{ (A:AUTOPILOT MASTER, bool) (A:AUTOPILOT APPROACH HOLD, bool) ! and if{ (A:AUTOPILOT YAW DAMPER, bool) (&gt;K:AUTOPILOT_OFF) if{ (&gt;K:YAW_DAMPER_ON) } } (&gt;K:AUTO_THROTTLE_TO_GA) }'));
  for (const i of [1, 2]) int.push(click(`CAT2_HIT_${i}`, `(L:EMB120_CAT2_${i}, number) 0 == (&gt;L:EMB120_CAT2_${i}, number)`));
  // course heading panel CHP-85D of the pedestal: its keys go to the DCP of the instruments
  const H = (k) => `(&gt;H:EMB120_DCP_${k})`; for (const [k] of CHPK.knobs) int.push(turnKnob(`DcpKnob_${k}`, `DCP_KNOB_${k}`, H(`${k}U`), H(`${k}D`), ''), click(`DCP_HIT_${k}P`, H(`${k}P`)));
  for (const [k] of CHPK.keys) int.push(click(`DCP_HIT_${k}`, H(k)));
  // EFIS control panels: COMPOSITE EADI / OFF / EHSI, the others two positions; up = XFR, and ANG on the last one
  for (const i of [1, 2]) for (const [k, , three] of EFSW.keys) {
    const V = `L:EMB120_SW_${k}_${i}`, v = `(${V}, number)`; int.push(anim(`Efs_${k}_${i}`, `EFS_${k}_${i}`, three ? `${v} 1 == if{ 100 } els{ ${v} 0 == if{ 50 } els{ 0 } }` : k === 'DEVLIN' ? `${v} 0 == if{ 100 } els{ 0 }` : `${v} 100 *`, '\n\t\t\t\t<ANIM_LAG>600</ANIM_LAG>'));
    if (three) int.push(click(`SW_${k}${i}_U_HIT`, `${v} 2 == if{ 0 } els{ 1 } (&gt;${V}, number)`), click(`SW_${k}${i}_D_HIT`, `${v} 1 == if{ 0 } els{ 2 } (&gt;${V}, number)`)); else int.push(click(`SW_${k}${i}_HIT`, `${v} 0 == (&gt;${V}, number)`));
  }
  for (const t of ['L', 'R']) int.push(click(`YK_${t}_TRIM_U`, '(&gt;K:ELEV_TRIM_DN)'), click(`YK_${t}_TRIM_D`, '(&gt;K:ELEV_TRIM_UP)'),   // the hat pushed forward trims the nose down
    click(`YK_${t}_APDISC`, '(A:AUTOPILOT MASTER, bool) if{ (&gt;K:AUTOPILOT_OFF) } (&gt;K:YAW_DAMPER_OFF) 0 (&gt;L:EMB120_AP_SYNC, number)'),
    click(`YK_${t}_APSYNC`, '(L:EMB120_AP_SYNC, number) 0 == (&gt;L:EMB120_AP_SYNC, number)')); }
// trim wheels of the aft pedestal: mouse wheel or drag; the position comes back from the sim, so a key or the yaw damper turns them too
for (const [id, node, v] of [['RudTrim', 'RUD_TRIM', 'RUDDER'], ['AilTrim', 'AIL_TRIM', 'AILERON']])
  int.push(anim(id, node, `(A:${v} TRIM PCT, percent) ${v === 'RUDDER' ? '(L:EMB120_RUDTRIM_KEPT, number) + ' : ''}2 / 50 + 0 max 100 min`, '\n\t\t\t\t<ANIM_LAG>200</ANIM_LAG>'), turnKnob(`${id}Hit`, `${node}_HIT`, `(&gt;K:${v}_TRIM_RIGHT)`, `(&gt;K:${v}_TRIM_LEFT)`, ''));
// Cockpit door and the pilots' side windows (lib/cockpit-openings.mjs): each is drawn half in the outside and half in the inside model, both on the same variable
{ const X = FP.xmlSafe; for (const [L, id, node] of [[int, 'CkptDoor', 'CKPT_DOOR'], [ext, 'CkptDoorAft', 'CKPT_DOOR_AFT']]) L.push(anim(id, node, X(OPN.DOOR_ANIM), '\n\t\t\t\t<ANIM_LAG>90</ANIM_LAG>'));
  int.push(clickOn('CkptDoor', 'CKPT_DOOR_MESH', X(OPN.DOOR_CLICK)));   // one node after the bake (tools/cockpit/s6_export.py)
  for (const t of ['L', 'R']) { int.push(anim(`SideWin${t}`, `SIDE_WIN_${t}`, X(OPN.WIN_ANIM(t)), '\n\t\t\t\t<ANIM_LAG>70</ANIM_LAG>'), anim(`WinSign${t}`, `WIN_SIGN_${t}`, X(OPN.WIN_ANIM(t)), '\n\t\t\t\t<ANIM_LAG>70</ANIM_LAG>'), clickOn(`SideWin${t}Hit`, `SIDE_WIN_${t}_HIT`, X(OPN.WIN_CLICK(t)))); ext.push(anim(`SidePane${t}`, `SIDE_PANE_${t}`, X(OPN.WIN_ANIM(t)), '\n\t\t\t\t<ANIM_LAG>70</ANIM_LAG>')); } }
// Gust lock: locks only on the ground with both power levers at flight idle or below, and then holds them there; aileron and elevator
// are held at neutral, so the aircraft cannot take off locked [EST: the sim has no gust lock of its own].
const LOCK = '(L:EMB120_GUST_LOCK, bool)', PWR = (i) => `(A:GENERAL ENG THROTTLE LEVER POSITION:${i}, percent)`;
int.push(anim('GustLock', 'GUST_LOCK', `${LOCK} 100 *`, '\n\t\t\t\t<ANIM_LAG>250</ANIM_LAG>').replace('\n\t\t</Component>', `
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Code">
\t\t\t\t<LEFT_SINGLE_CODE>${LOCK} if{ 0 (&gt;L:EMB120_GUST_LOCK, bool) } els{ (A:SIM ON GROUND, bool) ${PWR(1)} 1 &lt; and ${PWR(2)} 1 &lt; and if{ 1 (&gt;L:EMB120_GUST_LOCK, bool) } }</LEFT_SINGLE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`));
int.push(`\t\t<Component ID="GustLockLogic">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>10</FREQUENCY>
\t\t\t\t<UPDATE_CODE>${LOCK} if{ (A:SIM ON GROUND, bool) ! if{ 0 (&gt;L:EMB120_GUST_LOCK, bool) } els{ ${[1, 2].map((i) => `${PWR(i)} 0.5 &gt; if{ 0 (&gt;K:THROTTLE${i}_SET) }`).join(' ')} (A:AILERON POSITION, position) abs 0.02 &gt; if{ 0 (&gt;K:AILERON_SET) } (A:ELEVATOR POSITION, position) abs 0.02 &gt; if{ 0 (&gt;K:ELEVATOR_SET) } } }</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// Red feather stop: a click releases it, and only then a condition lever goes to FUEL CUT; it comes back when a lever leaves FUEL CUT and no other is there
const CUT = (i) => `(A:GENERAL ENG MIXTURE LEVER POSITION:${i}, percent) 1 &lt;`;
int.push(anim('FeatherStop', 'FEATHER_STOP', `(L:EMB120_FEATHER_STOP, bool) ${CUT(1)} or ${CUT(2)} or 100 *`, '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'));
int.push(click('FEATHER_STOP_HIT', '(L:EMB120_FEATHER_STOP, bool) ! (&gt;L:EMB120_FEATHER_STOP, bool)'));
// OXYGEN / MIC panel on the left console. The manuals at hand do not show it: names from the drawing, effects in overhead-sys.ts [EST]
for (const k of O2_KNOBS) int.push(anim(`Turn_${k.node}`, k.node, `(${k.lvar}, number) 100 *`, '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'), dimKnob(`Hit_${k.node}`, `${k.node}_HIT`, k.lvar));
for (const k of O2_SWITCHES) int.push(anim(`Flip_${k.node}`, k.node, `(${k.lvar}, bool) 100 *`, '\n\t\t\t\t<ANIM_LAG>900</ANIM_LAG>'), click(`${k.node}_HIT`, `(${k.lvar}, bool) ! (&gt;${k.lvar}, bool)`));
// PAX OXYGEN on the right side wall: -1 OFF, 0 AUTO, 1 MAN, so that a new flight starts in AUTO; a click goes on to the next position, the wheel turns it. No passenger masks are modelled: it feeds nothing.
// The RESET/TEST slides of both mask boxes do what PRESS TO TEST does.
{ const V = PAX_OXY.lvar, step = clk('rotary');
  int.push(anim('Turn_PAX_OXY', 'PAX_OXY', `(${V}, number) 50 * 50 +`, '\n\t\t\t\t<ANIM_LAG>400</ANIM_LAG>'), `\t\t<Component ID="Hit_PAX_OXY" Node="PAX_OXY_HIT">\n${mouse({
    press: `(${V}, number) 0.5 &gt; if{ -1 } els{ (${V}, number) 1 + } (&gt;${V}, number) ${step}`, up: `(${V}, number) 1 + 1 min (&gt;${V}, number) ${step}`, down: `(${V}, number) 1 - -1 max (&gt;${V}, number) ${step}` })}\n\t\t</Component>`); }
for (const k of MASK_TEST) int.push(click(`${k.node}_HIT`, '(E:SIMULATION TIME, second) (&gt;L:EMB120_O2_PRESS_T, number)'));
int.push(anim('O2Press', 'O2_PRESS', '(E:SIMULATION TIME, second) (L:EMB120_O2_PRESS_T, number) - 0.5 &lt; 100 *', '\n\t\t\t\t<ANIM_LAG>900</ANIM_LAG>'), click('O2_PRESS_HIT', '(E:SIMULATION TIME, second) (&gt;L:EMB120_O2_PRESS_T, number)'));
int.push(click('OH_APU_SW_MASTER_U', APU_MASTER.up), click('OH_APU_SW_MASTER_D', APU_MASTER.down));
int.push(click('OH_APU_STOP', '(&gt;K:APU_OFF_SWITCH)'));
int.push(click('OH_APU_SW_GEN', '1 (&gt;K:APU_GENERATOR_SWITCH_TOGGLE)'));
int.push(click('OH_APU_SW_BLEED', '1 (&gt;K:APU_BLEED_AIR_SOURCE_TOGGLE)'));
// An APU started by a key binding or already running at load puts the master ON; alternator.3 (the APU's) follows the generator switch.
int.push(`\t\t<Component ID="ApuLogic">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>2</FREQUENCY>
\t\t\t\t<UPDATE_CODE>
\t\t\t\t\t(A:APU SWITCH, bool) (L:EMB120_APU_PREV, bool) ! and if{ 1 (&gt;L:EMB120_APU_MASTER, bool) }
\t\t\t\t\t(A:APU SWITCH, bool) (&gt;L:EMB120_APU_PREV, bool)
\t\t\t\t\t(A:APU GENERATOR SWITCH:1, bool) (A:GENERAL ENG MASTER ALTERNATOR:3, bool) != if{ (A:APU GENERATOR SWITCH:1, bool) if{ 3 (&gt;K:ALTERNATOR_ON) } els{ 3 (&gt;K:ALTERNATOR_OFF) } }
\t\t\t\t</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// The valves have motors: with their breaker out (E30, E31, C12) they stay where they are.
// Fuel shutoff & APU valves: engine SOVs (Valve.1/2) & APU SOV (Valve.4) start OPEN unless shut by fire handle / APUSOV.
int.push(`\t\t<Component ID="FuelLogic">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>4</FREQUENCY>
\t\t\t\t<UPDATE_CODE>
\t\t\t\t\t(L:EMB120_CB_E30, bool) ! (A:FUELSYSTEM VALVE SWITCH:1, bool) (L:EMB120_FIRE_HANDLE_1, bool) ! != and if{ 1 (&gt;K:FUELSYSTEM_VALVE_TOGGLE) }
\t\t\t\t\t(L:EMB120_CB_E31, bool) ! (A:FUELSYSTEM VALVE SWITCH:2, bool) (L:EMB120_FIRE_HANDLE_2, bool) ! != and if{ 2 (&gt;K:FUELSYSTEM_VALVE_TOGGLE) }
\t\t\t\t\t(L:EMB120_CB_C12, bool) ! (A:FUELSYSTEM VALVE SWITCH:4, bool) (L:EMB120_SW_APUSOV, number) 0 == != and if{ 4 (&gt;K:FUELSYSTEM_VALVE_TOGGLE) }
\t\t\t\t</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// Multi-bus electrical contactors: OverheadSys computes desired contactor states in L:EMB120_BUS_*_CMD, and this RPN
// reconciles the sim's bus-to-bus connections (2-arg K events) once OverheadSys sets L:EMB120_ELEC_READY. Backup battery (battery.2) stays on.
const busSync = (a, b, lvar) => `\t\t\t\t\t${a} (&gt;A:BUS LOOKUP INDEX, Number) (A:BUS CONNECTION ON:${b}, Bool) (L:${lvar}, bool) != if{ ${a} ${b} (&gt;K:2:ELECTRICAL_BUS_TO_BUS_CONNECTION_TOGGLE) }`;
// Generator contactors (GCU): the sim's own alternators follow the free turbine, 56 % with the engine only cranking at 22 % NH, and then fed the whole aircraft.
const genSync = (gen, bus) => `\t\t\t\t\t${bus} (&gt;A:BUS LOOKUP INDEX, Number) (A:ALTERNATOR CONNECTION ON:${gen}, Bool) (L:EMB120_GEN${gen}_LINE, bool) != if{ ${gen} ${bus} (&gt;K:2:ELECTRICAL_BUS_TO_ALTERNATOR_CONNECTION_TOGGLE) }`;
// Breakers of what the sim itself runs: the circuit leaves its bus, whatever the pilot's switch says (ELECTRICAL_CIRCUIT_TOGGLE would move that switch). Only when a
// breaker changes, so nothing is ever toggled in normal flight. circuit: [breakers]; 'A+B' = all of them, 'A|B' = any of them
const BRK_CUT = { 1: 'G5', 2: 'G6', 3: 'C14', 8: 'B25', 11: 'A18', 12: 'A21', 13: 'B20', 14: 'B22', 17: 'D19|D20|D21+D22|D23|D24', 21: 'F26+F27+F28', 24: 'A19', 25: 'B21', 26: 'A22', 31: 'A20', 32: 'A26', 35: 'D27+D28', 36: 'H11', 37: 'J27|J29', 43: 'H12', 44: 'J28|J30', 45: 'H21', 46: 'J18', 47: 'H25', [CIRCUIT_COUNT]: 'A31' };
const pulled = (e) => { const any = (q) => q.split('|').map((k) => `(L:EMB120_CB_${k}, bool)`).join(' ') + ' or'.repeat(q.split('|').length - 1), all = e.split('+'); return all.map(any).join(' ') + ' and'.repeat(all.length - 1); };
// The two starter circuits hang on the battery bus only while a start is commanded: always connected, the sim drew their load with the engines at rest and the battery ran flat
const NEED = Object.fromEntries([1, 2].map((i) => [i, `(A:GENERAL ENG STARTER:${i}, bool) (E:SIMULATION TIME, second) (L:EMB120_SW_START${i}_T, number) - 2 &lt; or`]));
const cut = (n, e) => { const bus = CIRCUIT_BUS[n - 1], P = pulled(e) + (NEED[n] ? ` ${NEED[n]} ! or` : ''), was = `L:EMB120_CBS_${n}`; return `\t\t\t\t\t${P} (${was}, bool) != if{ ${bus} (&gt;A:BUS LOOKUP INDEX, Number) (A:CIRCUIT CONNECTION ON:${n}, Bool) ${P} == if{ ${n} ${bus} (&gt;K:2:ELECTRICAL_BUS_TO_CIRCUIT_CONNECTION_TOGGLE) } ${P} (&gt;${was}, bool) }`; };
int.push(`\t\t<Component ID="Breakers">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>4</FREQUENCY>
\t\t\t\t<UPDATE_CODE>
\t\t\t\t\t(L:EMB120_ELEC_READY, bool) if{
${Object.entries(BRK_CUT).map(([n, e]) => cut(Number(n), e)).join('\n')}
\t\t\t\t\t}
\t\t\t\t</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
int.push(`\t\t<Component ID="ElecLogic">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>4</FREQUENCY>
\t\t\t\t<UPDATE_CODE>
\t\t\t\t\t(A:ELECTRICAL MASTER BATTERY:2, bool) ! if{ 2 (&gt;K:TOGGLE_MASTER_BATTERY) }
\t\t\t\t\t(A:CIRCUIT SWITCH ON:50, bool) (L:EMB120_HYD_GRN_ELEC, bool) != if{ 50 (&gt;K:ELECTRICAL_CIRCUIT_TOGGLE) }
\t\t\t\t\t(A:CIRCUIT SWITCH ON:51, bool) (L:EMB120_HYD_BLU_ELEC, bool) != if{ 51 (&gt;K:ELECTRICAL_CIRCUIT_TOGGLE) }
\t\t\t\t\t(L:EMB120_ELEC_READY, bool) if{
${[
  genSync(1, 2),
  // breaker BATT in the nose: like the other breakers, only when it changes, so nothing is toggled in normal use
  `\t\t\t\t\t(L:EMB120_CB_NB2, bool) (L:EMB120_CBS_NB2, bool) != if{ 1 (&gt;A:BUS LOOKUP INDEX, Number) (A:BATTERY CONNECTION ON:1, Bool) (L:EMB120_CB_NB2, bool) == if{ 1 1 (&gt;K:2:ELECTRICAL_BUS_TO_BATTERY_CONNECTION_TOGGLE) } (L:EMB120_CB_NB2, bool) (&gt;L:EMB120_CBS_NB2, bool) }`,
  genSync(2, 3),
  genSync(3, 1),
  busSync(1, 2, 'EMB120_BUS_TIE1_CMD'),
  busSync(1, 3, 'EMB120_BUS_TIE2_CMD'),
  busSync(2, 6, 'EMB120_BUS_EM1_NORM_CMD'),
  busSync(1, 6, 'EMB120_BUS_EM1_BATT_CMD'),
  busSync(3, 7, 'EMB120_BUS_EM2_NORM_CMD'),
  busSync(3, 10, 'EMB120_BUS_INV1_CMD'),
  busSync(6, 10, 'EMB120_BUS_INV2_ESS_CMD'),
  busSync(6, 11, 'EMB120_BUS_INV2_EMG_CMD'),
  busSync(10, 11, 'EMB120_BUS_AC_TIE_CMD'),
  busSync(2, 12, 'EMB120_BUS_RM_CMD'),   // RADIO MASTER NORMAL: GPS, marker and audio on the sim's radio master bus
].join('\n')}
\t\t\t\t\t}
\t\t\t\t</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// every other switch of the overhead: tools/overhead-switches.mjs
// BACK-UP BATT of the main panel: OFF, ARM and a sprung TEST, held 3 s by a click
{ const B = '(L:EMB120_SW_BKB, number)', T = '(L:EMB120_SW_BKBT_T, number)', TM = '(E:SIMULATION TIME, second)';
  int.push(anim('BackupBatt', 'BKB_SW', `${T} 0 &gt; ${TM} ${T} - 3 &lt; and if{ 100 } els{ ${B} 50 * }`, '\n\t\t\t\t<ANIM_LAG>600</ANIM_LAG>'));
  int.push(click('BKB_HIT_U', `${B} 0 &gt; if{ ${TM} (&gt;L:EMB120_SW_BKBT_T, number) } els{ 1 (&gt;L:EMB120_SW_BKB, number) }`), click('BKB_HIT_D', '0 (&gt;L:EMB120_SW_BKB, number) 0 (&gt;L:EMB120_SW_BKBT_T, number)')); }
// ELEV and AIL DISC handles [Flight controls]: pulled, the two columns or wheels are apart and stay so in flight; pushed back on the ground only (a maintenance action)
for (const k of ['ELEV', 'AIL']) { const v = `(L:EMB120_${k}_DISC, bool)`; int.push(anim(`Disc_${k}`, `${k}_DISC`, `${v} 100 *`, '\n\t\t\t\t<ANIM_LAG>300</ANIM_LAG>'), click(`${k}_DISC_HIT`, `${v} if{ (A:SIM ON GROUND, bool) if{ 0 (&gt;L:EMB120_${k}_DISC, bool) } } els{ 1 (&gt;L:EMB120_${k}_DISC, bool) }`)); }
for (const [id, q] of Object.entries(SWITCH_LOGIC)) {
  int.push(anim(`Ovh_${id}`, `OV_${id}`, q.state, `\n\t\t\t\t<ANIM_LAG>${id.endsWith('_LID') ? 300 : 600}</ANIM_LAG>`));
  if (q.click) int.push(click(`OH_${id}`, q.click)); else int.push(click(`OH_${id}_U`, q.up), click(`OH_${id}_D`, q.down));
}
// held buttons: fire detection TEST, LOW SPEED ALARM TEST, GPWS TEST, the TEST of the battery temperature and the two of the brakes
for (const [node, id] of [['LAMP_TEST_GLARE', 'FIRETEST'], ['LS_TEST_HIT', 'LSTEST'], ['GPWS_TEST_HIT', 'GPWST'], ['OH_BATTT', 'BATTT'], ['OH_BRKT_O', 'BRKT_O'], ['OH_BRKT_I', 'BRKT_I']]) int.push(`\t\t<Component ID="${node}" Node="${node}">
\t\t\t<UseTemplate Name="ASOBO_GT_Interaction_LeftSingle_Leave_Code">
\t\t\t\t<LEFT_SINGLE_CODE>${hold(id).down}</LEFT_SINGLE_CODE>
\t\t\t\t<LEFT_LEAVE_CODE>${hold(id).up}</LEFT_LEAVE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// pressurization controls of the aft pedestal; the sim keeps the cabin controller, these turn its settings
{ const V = 'L:EMB120_SW_PRSYS', M = 'L:EMB120_SW_PRMAN';
  int.push(anim('PressSys', 'PRESS_SYS', `(${V}, number) 50 *`, '\n\t\t\t\t<ANIM_LAG>900</ANIM_LAG>'), click('PRESS_SYS_HIT_U', `(${V}, number) 1 - 0 max (&gt;${V}, number)`), click('PRESS_SYS_HIT_D', `(${V}, number) 1 + 2 min (&gt;${V}, number)`));
  int.push(click('PRESS_DN_HIT', `(${M}, number) 1 - -1 max (&gt;${M}, number)`), click('PRESS_UP_HIT', `(${M}, number) 1 + 1 min (&gt;${M}, number)`));
  // RATE: 650 fpm at the detent, 1,450 fully clockwise, 200 fully counterclockwise; steps of 50 fpm [EST], counted from the detent, where every flight starts
  const R = 'L:EMB120_SW_PRATE', K = 'PRESSURIZATION_CLIMB_RATE', rate = (lim, op, step, dir) => `(${R}, number) ${lim} ${op} if{ (${R}, number) 1 ${step} (&gt;${R}, number) (&gt;K:${K}_${dir}) }`;
  const up = rate(16, '&lt;', '+', 'INC'), dn = rate(-9, '&gt;', '-', 'DEC'), A = 'PRESSURIZATION_PRESSURE_ALT';
  for (const [id, u, d] of [['PRESS_ALT', `(&gt;K:${A}_INC)`, `(&gt;K:${A}_DEC)`], ['PRESS_RATE', up, dn]]) int.push(`\t\t<Component ID="${id}_HIT" Node="${id}_HIT">\n${mouse({ press: u, up: u, down: d })}\n\t\t</Component>`); }
for (const id in PUSH) if (!/^(BATTT|BRKT_[OI])$/.test(id)) int.push(click(`OH_${id}`, PUSH[id]));
// RADIO MASTER on the main panel, EMERG on the left and NORMAL on the right, ON up
for (const k of ['E', 'N']) { int.push(anim(`RadioMaster${k}`, `RM_SW_${k}`, `(L:EMB120_SW_RM${k}, bool) 100 *`, '\n\t\t\t\t<ANIM_LAG>600</ANIM_LAG>')); int.push(click(`RM_HIT_${k}`, `(L:EMB120_SW_RM${k}, bool) ! (&gt;L:EMB120_SW_RM${k}, bool)`)); }
// Click sounds: every click point of the cockpit sets L:EMB120_SND_CLK to its kind, sound.xml plays it (same order in make-sound.mjs) and ClickSound clears it within 0.15 s, so the next
// click plays again. Dimmers and power levers turn without a notch: silent. Condition levers sound at the stop of FUEL CUT only, the gust lock only when it moves.
const ROTARY = new Set(['VSEL', 'EEC1', 'EEC2', 'SMKDET', 'WIP1', 'WIP2', 'TEMP1', 'TEMP2']);   // the ones overhead.mjs turns about axis 'w'
const clickKind = (id) => {
  if (/^CB_/.test(id)) return 'breaker';
  if (/_LID$|^FF_GUARD$/.test(id)) return 'guard';
  if (/^(FmcKey_|MFD_HIT_|ALARM_CANCEL$|MASTER_ACK_|LAMP_TEST_|DOWN_LOCK_REL$|STALL_TEST_|FLP_\w+_HIT|BAG_TEST_HIT|LS_TEST_HIT|GPWS_TEST_HIT|GS_INH_HIT|(CAB|ATD)_CALL_[LR]|O2_PRESS_HIT|MASK_TEST_[LR]_HIT|AP_\w+_HIT|DCP_HIT_\w+|CAT2_HIT_\d|GA_HIT_\d|ATTMON_HIT|YK_[LR]_|OH_APU_STOP$|TOT_FCTN_HIT$)/.test(id) || (id.startsWith('OH_') && id.slice(3) in PUSH)) return 'push';
  if (id === 'FF_SW') return 'switch';
  if (/^(FF_(SOCK|LEV)\w*|GearLever|GustLock|FIRE_HANDLE_\d_HIT|PARK_BRAKE_HIT|FEATHER_STOP_HIT|(ELEV|AIL)_DISC_HIT|CkptDoor|SideWin[LR]Hit)$/.test(id)) return 'lever';
  if (id.startsWith('OH_') && ROTARY.has(id.slice(3).replace(/_[UD]$/, ''))) return 'rotary';
  if (/^PRESS_(DN|UP)_HIT$/.test(id)) return 'rotary';
  if (/^(OH_|PRESS_SYS_HIT_[UD]$|RM_HIT_|BKB_HIT_|SW_\w+_HIT)/.test(id)) return 'switch';
  throw new Error(`no click sound for ${id}`);
};
const withClicks = int.map((c) => {
  const id = /<Component ID="([^"]+)"/.exec(c)?.[1]; if (!id) return c;
  const before = (tag, code) => { if (!c.includes(`<${tag}>`)) throw new Error(`${id}: no ${tag}`); c = c.replace(`<${tag}>`, () => `<${tag}>${code} `); };
  if (id === 'GustLock') return c.replace(/<LEFT_SINGLE_CODE>.*<\/LEFT_SINGLE_CODE>/, (m) => m.replaceAll('(&gt;L:EMB120_GUST_LOCK, bool)', (v) => `${v} ${clk('lever')}`));
  if (/^Condition\d$/.test(id)) return c.replace(/\(&gt;K:MIXTURE\d_(RICH|LEAN)\)/g, (v) => `${v} ${clk('lever')}`);
  if (id === 'FlapLever') return c.replace(/\(&gt;K:FLAPS_(INCR|DECR)\)/g, (v) => `${v} ${clk('lever')}`);
  if (id === 'AltKnobHit') { before('POSITIVE_AXIS_CODE', clk('rotary')); before('NEGATIVE_AXIS_CODE', clk('rotary')); before('DOWN_CODE', clk('rotary')); return c; }
  if (/^PRESS_(ALT|RATE)_HIT$/.test(id)) { for (const k of ['POSITIVE_AXIS_CODE', 'NEGATIVE_AXIS_CODE', 'DOWN_CODE']) before(k, clk('rotary')); return c; }
  if (/^(DcpKnob_|ApTurnKnob|TotKnobHit)/.test(id)) { for (const t of ['POSITIVE_AXIS_CODE', 'NEGATIVE_AXIS_CODE']) before(t, clk('rotary')); return c; }
  if (/^ApWheel/.test(id)) { for (const t of ['POSITIVE_AXIS_CODE', 'NEGATIVE_AXIS_CODE', 'DOWN_CODE']) before(t, clk('rotary')); return c; }
  if (/^(Rud|Ail)TrimHit$/.test(id)) { before('POSITIVE_AXIS_CODE', clk('rotary')); before('NEGATIVE_AXIS_CODE', clk('rotary')); return c; }
  if (c.includes('<LEFT_SINGLE_CODE>')) before('LEFT_SINGLE_CODE', clk(clickKind(id)));
  return c;
});
withClicks.push(`\t\t<Component ID="ClickSound">
\t\t\t<UseTemplate Name="ASOBO_GT_Update">
\t\t\t\t<FREQUENCY>20</FREQUENCY>
\t\t\t\t<UPDATE_CODE>(L:EMB120_SND_CLK, number) 0 &gt; if{ (L:EMB120_SND_CLK_N, number) 1 + (&gt;L:EMB120_SND_CLK_N, number) (L:EMB120_SND_CLK_N, number) 2 &gt; if{ 0 (&gt;L:EMB120_SND_CLK, number) 0 (&gt;L:EMB120_SND_CLK_N, number) } }</UPDATE_CODE>
\t\t\t</UseTemplate>
\t\t</Component>`);
// written here, after the parts that both models share (cockpit door, side windows): what is pushed later would be lost, so the list is closed
out('model/EMB120ER.xml', xml('{A4E12001-7B2C-4E12-90B1-E12000000001}', [[50, 'EMB120ER.gltf'], [20, 'EMB120ER_LOD1.gltf'], [6, 'EMB120ER_LOD2.gltf'], [0, 'EMB120ER_LOD3.gltf']], ext));
Object.freeze(ext);
// One level only: the last level is always shown, so the sim cannot swap the cockpit for a plain one (430 000 vertices are over its allowance). INTERIOR_LOD1 only feeds the frozen cockpit of the far exterior levels.
out('model/EMB120ER_INTERIOR.xml', xml('{A4E12002-7B2C-4E12-90B1-E12000000002}', [[0, 'EMB120ER_INTERIOR.gltf']], withClicks));
// The cockpit has no windshield/frames of its own (they belong to the exterior), so each model must be drawn with the other.
out('model/model.cfg', `[model.options]
withExterior_showInterior=true
withExterior_showInterior_hideFirstLod=false
withInterior_forceFirstLod=true
withInterior_showExterior=true

[models]
normal = EMB120ER.xml
interior = EMB120ER_INTERIOR.xml
`);

// =====================================================================================================================================
// panel.cfg: ONE [VCockpit] with every screen of the panel on it (lib/page.mjs), and the tablet on its own. With one per screen (21, until 0.8.6) the sim kept only the first one refreshing.
out('panel/panel.cfg', `[VERSION]
major = 1
minor = 0

[VCockpit01]
size_mm = ${PAGE.w}, ${PAGE.h}
pixel_size = ${PAGE.w}, ${PAGE.h}
texture = ${PAGE.texture}
background_color = 0, 0, 0
emissive = 1
htmlgauge00 = EMB120/EFIS85/EMB120Efis85.html?Index=1&unit=ALL&w=${PAGE.w}&h=${PAGE.h}, 0, 0, ${PAGE.w}, ${PAGE.h}

[VCockpit02]
size_mm = 1280, 800
pixel_size = 1280, 800
texture = $EMB120_EFB
background_color = 0, 0, 0
emissive = 1
htmlgauge00 = EMB120/EFB/EMB120Efb.html, 0, 0, 1280, 800
`);

out('texture/texture.cfg', `[fltsim]
fallback.1 = ..\\..\\..\\..\\texture\\DetailMap
fallback.2 = ..\\..\\..\\..\\texture
`);

// =====================================================================================================================================
// Flight presets (.flt): apron.flt = Cold & Dark (gate/ramp spawn, everything OFF), runway/taxi/climb/cruise/approach/final = engines & systems ON
// Only the key names of the SDK page "FLT File Properties" count: the sim skips the others without a word (MasterAlternator, Combustion and TurbineIgnSwitch did nothing).
// The engine-driven jet pumps 5 and 6 have no switch in the cockpit, and a pump that is not listed starts OFF: with the boost pumps at AUTO the engines then ran dry.
// L:EMB120_START tells overhead-sys.ts how to set its switches: 1 cold and dark, 2 ready for flight.
const mkFlt = (on, { air = false, gearUp = false, flaps = '000.00', park = false, thr = 0.05 } = {}) => {
  const b = (v) => (v ? 'True' : 'False');
  const eng = (i) => `[Engine Parameters.${i}.0]
ThrottleLeverPct=${on ? thr : 0}
PropellerLeverPct=${on ? 1.0 : 0}
MixtureLeverPct=${on ? 1.0 : 0}
Pct Engine RPM=${on ? (air ? 0.95 : 0.62) : 0}
Pct N1=${on ? (air ? 88 : 66) : 0}
Pct N2=${on ? (air ? 95 : 65) : 0}
${on && !air ? 'CorrectedFF=250\n' : ''}LeftMagneto=${b(on)}
RightMagneto=${b(on)}
GeneratorSwitch=${b(on)}
EngineMasterSwitch=${b(on)}
Afterburner=0
CowlFlapPct=0
FuelPumpSwitch=False
FuelValveOpen=True
CarbHeat/DeiceSwitch=False
StarterSwitch=False
IgnitionSwitch=${on ? 1 : 0}`;
  return `[SimVars.0]
SimOnGround=${b(!air)}

[Avionics.0]
Comm1Active=124.850
Comm1Standby=122.800
Comm2Active=121.900
Comm2Standby=118.000
Nav1Active=113.70
Nav1Standby=110.50
Nav2Active=112.10
Nav2Standby=110.60
Transponder=1200
AvionicsSwitch=${b(on)}

[Systems.0]
BatterySwitch=${b(on)}
StructuralDeiceSwitch=False
PropDeiceSwitch=False
AutopilotMaster=False
AutoFeatherSwitch=${b(on)}
FlightDirector=False
PanelLights=${b(on)}
PitotHeat=${b(on)}
EngineAntiIce=False

[Switches.0]
PitotHeat=${b(on)}
BeaconLights=${b(on)}
LandingLights=${b(on && !park)}
LogoLights=${b(on)}
NavLights=${b(on)}
PanelLights=${b(on)}
RecognitionLights=${b(on)}
StrobeLights=${b(on && !park)}
TaxiLights=${b(on && park)}
WingLights=${b(on)}
CabinLights=False

[Controls.0]
ParkingBrake=${park ? '100.00' : '000.00'}
FlapsHandle=${flaps}
LeftFlap=${flaps}
RightFlap=${flaps}
${air ? `GearsHandle=${gearUp ? '000.00' : '000.01'}\n${[1, 2, 3].map((i) => `Gear${i}=${gearUp ? '000.00' : '100.00'}\n`).join('')}` : ''}
[FuelSystem.0]
Valve.1=True
Valve.2=True
Valve.3=False
Valve.4=True
${[1, 2, 3, 4].map((i) => `Pump.${i}=${b(on)}`).join('\n')}
Pump.5=True
Pump.6=True

[LocalVars.0]
EMB120_START=${on ? 2 : 1}
${['FIRE_HANDLE_1', 'FIRE_HANDLE_2', 'COND_CUT_1', 'COND_CUT_2', 'GUST_LOCK'].map((n) => `EMB120_${n}=0`).join('\n')}

${eng(1)}

${eng(2)}
`;
};
out('apron.flt', mkFlt(false, { park: true }));
out('runway.flt', mkFlt(true, { flaps: '033.33', park: false, thr: 0.05 }));
out('taxi.flt', mkFlt(true, { flaps: '033.33', park: true, thr: 0.03 }));
out('climb.flt', mkFlt(true, { air: true, gearUp: true, flaps: '000.00', thr: 0.75 }));
out('cruise.flt', mkFlt(true, { air: true, gearUp: true, flaps: '000.00', thr: 0.65 }));
out('approach.flt', mkFlt(true, { air: true, gearUp: false, flaps: '066.67', thr: 0.35 }));
out('final.flt', mkFlt(true, { air: true, gearUp: false, flaps: '066.67', thr: 0.25 }));
generateSound(dir);
