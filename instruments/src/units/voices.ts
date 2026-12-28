/** Words of the aural warning unit, in the order of their number in L:EMB120_SND_VOICE (1 = the first). Named in the manuals: TAKEOFF FLAPS / TRIM / BRAKES / AUTOFEATHER,
 * LANDING GEAR, TRIM FAIL, AUTO PILOT, OIL, ENGINE CONTROL, DUCT LEAK; the rest follow the red legends of the alarm panel [EST]. Read by tools/make-sound.mjs. */
export const VOICE_WORDS = ['FIRE', 'OIL', 'CABIN', 'SMOKE', 'LANDING GEAR', 'WINDSHIELD', 'TRIM FAIL', 'DUCT LEAK', 'DOORS', 'AUTO PILOT', 'BATTERY', 'ELECTRONIC BAY', 'INSTRUMENTS',
  'ENGINE CONTROL', 'TAKEOFF FLAPS', 'TAKEOFF TRIM', 'TAKEOFF BRAKES', 'TAKEOFF AUTOFEATHER'] as const;
export type VoiceWord = (typeof VOICE_WORDS)[number];
