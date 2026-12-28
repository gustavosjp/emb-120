// Cockpit door and the pilots' side windows: how they move. One description for the outside and the inside model, which each hold half of every part.
// Windows: the handle at the front lower corner, lock button pressed, pulls the window in and
// then back on its track along the sill. Lengths are [EST]: 5 cm in, clear of the trim, then 24 cm back, until it stands behind the locker column.
// Door: one cream leaf hinged on the aluminium post between the
// stowage and the galley, so open it lies along the galley, clear of the stowage, and shows its inner face to the aisle. Shut it runs slantwise to the port jamb, ahead of the
// entrance: slant, width and angles are [EST], no picture shows it shut.
const N = [0.9180, 0.3809, 0.1100], B = [0.1021, 0.0424, -0.9939], IN = 0.05, BACK = 0.24;   // glTF, port pane: outward normal of the glass; backwards in its plane
/** Offsets (glTF) of the window of side s (+1 port) at frames 0, 20, 100. */
export const SLIDE = { frames: [0, 20, 100], at: (s) => [[0, 0], [IN, 0], [IN, BACK]].map(([i, b]) => [s, 1, 1].map((m, k) => m * (B[k] * b - N[k] * i))) };
/** Doorway u -half..half (glTF x), up to y top. Leaf: hinge line at x, z, width w, up to leafTop; drawn square across the aisle, `shut` and `deg` are its angles from there (glTF, aft positive);
 * its two halves: outside z[0]..z[1], inside z[2]..z[3]. */
export const CKDOOR = { half: 0.322, top: 0.868, hinge: [-0.335, 3.757], w: 0.738, leafTop: 0.975, z: [3.743, 3.759, 3.761, 3.783], shut: -26.7, deg: 83.5, frames: [0, 25, 50, 75, 100] };
export const DOOR_AT = (k) => CKDOOR.shut + ((CKDOOR.deg - CKDOOR.shut) * k) / 100;
export const DOOR_ANIM = '(L:EMB120_CKPT_DOOR, bool) 100 *', DOOR_CLICK = '(L:EMB120_CKPT_DOOR, bool) ! (>L:EMB120_CKPT_DOOR, bool)';
/** The window stays shut while the cabin is pressurised, as it bears on its frame from inside, and in flight above 140 kt [EST]. */
export const WIN_ANIM = (t) => `(L:EMB120_SIDE_WIN_${t}, bool) 100 *`;
export const WIN_CLICK = (t) => `(L:EMB120_SIDE_WIN_${t}, bool) if{ 0 (>L:EMB120_SIDE_WIN_${t}, bool) } els{ (A:PRESSURIZATION PRESSURE DIFFERENTIAL, psi) 0.2 < (A:AIRSPEED INDICATED, knots) 140 < and if{ 1 (>L:EMB120_SIDE_WIN_${t}, bool) } }`;
