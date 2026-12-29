// Single source of the EMB-120ER's numbers, used by make-model.mjs (proxy 3D) and make-cfgs.mjs (flight_model, engines, systems...).
//
// Frame "A" used everywhere in the tools: metres, x FORWARD, y RIGHT, z UP. Origin: 25 % of the MAC, on the fuselage centreline.
// The glTF frame (MSFS) is x LEFT, y UP, z FORWARD:  gltf = (-y, z, x).
// The cfg files use feet from the datum: lon = forward, lat = right, vert = up.
//
// EST marks our own estimates.

export const FT = 3.28084;

// ---- fuselage ----
export const LENGTH = 20.07;              // ER overall; 20.00 for the 120 standard
export const FUS_RADIUS = 2.28 / 2;       // fuselage OD 2.28 m
export const GROUND_Z = -2.15;            // EST: fuselage centreline 2.15 m above ground (gives 6.35 m to the fin top)

// ---- wing ----
export const MAC = 2.0;                   // 78.74 in
export const LEMAC_FROM_DATUM = 7.987;    // 314.45 in
export const WING = {
  span: 19.78, area: 39.43, rootChord: 2.81, // 424.46 ft2
  dihedralDeg: 6.5,                        // 6 deg 30' (at 66 % chord)
  sweep66: 0,                              // 0 deg at 66 % chord
  rootZ: -0.80,                            // EST: low wing, mid-thickness of the root below the centreline
  rootThick: 0.18, tipThick: 0.12,         // NACA 23018 mod / 23012
  incidenceDeg: 2, twistDeg: -3,           // EST
};
WING.tipChord = (2 * WING.area) / WING.span - WING.rootChord; // trapezoid of the same area: 1.177 m
WING.semi = WING.span / 2;
/** Leading edge x at spanwise y (>= 0): the 66 % chord line is straight and passes 66 % behind LEMAC (x = +0.5). */
export const chordAt = (y) => WING.rootChord - (WING.rootChord - WING.tipChord) * (y / WING.semi);
const X66 = MAC * 0.25 - 0.66 * MAC;      // LEMAC is 0.25 MAC ahead of the origin
export const wingLE = (y) => X66 + 0.66 * chordAt(y);
export const wingZ = (y) => WING.rootZ + y * Math.tan((WING.dihedralDeg * Math.PI) / 180);

export const NOSE_X = MAC * 0.25 + LEMAC_FROM_DATUM; // the datum falls at the nose tip (LEMAC 7.987 m behind it)
export const TAIL_X = NOSE_X - LENGTH;
export const DATUM_X = NOSE_X;

// ---- engines, propellers ----
export const NACELLE_Y = 6.58 / 2;        // main gear track 6.58 m, the mains retract into the nacelles
export const PROP = { diameter: 3.20, blades: 4, x: 2.55, axisZ: -0.10, maxRpm: 1300 }; // 14RF-9; x, axisZ EST
export const ENGINE = { shp: 1800, mctShp: 1512, torque100: 7272, psfc: 0.498, ratio: 15.38 }; // PW118

// ---- tail: T-tail ----
export const FIN = { rootChord: 3.18, tipChord: 3.18 * 0.65, rootLE: -7.0, rootZ: 0.95, height: 3.2, leSweepDeg: 37 };
export const HT = { span: 6.94, rootChord: 1.83, tipChord: 1.11, rootLE: -9.40, leSweepDeg: 15 };

// ---- landing gear ----
export const GEAR = { track: 6.58, wheelbase: 6.98, mainX: -0.75 /* EST: 0.4 m behind the aft CG limit */, mainTyre: 24 * 0.0254, noseTyre: 18 * 0.0254 };
GEAR.noseX = GEAR.mainX + GEAR.wheelbase;
// shock struts: metres from parked at the highest weight to fully out, and the whole travel over that. EST: no manual gives the stroke. Out: the reach of the torque links in photos of the
// real leg; in: the main piston shows some 13 cm parked, so it cannot go in further than that
export const STRUT = { main: 0.1524, nose: 0.0914, mainRatio: 1.62, noseRatio: 2 };

// ---- weights (empty = equipped empty, passenger version) ----
export const KG_LB = 2.20462;
export const WEIGHTS = { empty: 7177, mtow: 11990, mlw: 11700, mzfw: 10900, fuelLitresPerWing: 1670, unusableLitres: 28 };

// ---- cockpit (aligned with Tripo cockpit interior & exterior windshield sill) ----
export const EYE = { x: 5.08, y: 0.41, z: 0.70 };   // captain eyepoint; 0.64 until 0.8.6: the coaming hid everything more than 13 deg below the horizon, now 17 deg, with 0.26 m to the ceiling
/** Where the pilot camera starts: the pilot eye (3.51 m from the nose, 0.61 up, 0.45 out). EYE stays the reference the cockpit was built round. */
export const CAM_EYE = { x: 4.977, y: 0.45, z: 0.61 };
export const FLOOR_Z = -0.60;                       // cockpit floor: eyes 1.30 m above it (the skin is at -1.07)

/** A-frame metres -> cfg feet from the datum (lon, lat, vert). */
export const cfgPos = ([x, y, z]) => [(x - DATUM_X) * FT, y * FT, z * FT].map((v) => Math.round(v * 100) / 100);
/** A-frame -> glTF. */
export const toG = ([x, y, z]) => [-y, z, x];
