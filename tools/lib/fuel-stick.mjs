// FUEL LEVEL STICK No. 3 under each wing, outboard of the nacelle: a flush cap turned from LOCKED
// to UNLOCKED, then the red rod drops until its magnet meets the float, so the length that shows is the fuel in that wing. glTF metres, port wing;
// the starboard one is the mirror. Place and length read from the photos [EST].
import { Soup } from './details.mjs';

export const STICK = { x: 4.30, y: -0.592, z: -0.10, travel: 0.30, r: 0.0055 };

export function fuelStick(sg = 1) {
  const { x, y, z, travel, r } = STICK, X = sg * x, cap = new Soup(), ring = new Soup(), rod = new Soup(), knob = new Soup();
  ring.rod([X, y + 0.004, z], [X, y - 0.003, z], 0.030, 0.028, 28);           // flush ring in the skin
  cap.rod([X, y - 0.002, z], [X, y - 0.0045, z], 0.022, 0.022, 28);           // the cap with its slot (turned to unlock)
  cap.rod([X - 0.016, y - 0.0046, z], [X + 0.016, y - 0.0046, z], 0.0018, 0.0018, 8);
  rod.rod([X, y - 0.005, z], [X, y + travel - 0.01, z], r, r, 14);            // stowed up inside the wing; the node lowers it
  knob.rod([X, y - 0.0015, z], [X, y + 0.011, z], 0.013, 0.010, 16);        // red flange above the cap: hidden while stowed
  return { ring: ring.part(), cap: cap.part(), rod: rod.part(), knob: knob.part(), at: [X, y, z] };
}
