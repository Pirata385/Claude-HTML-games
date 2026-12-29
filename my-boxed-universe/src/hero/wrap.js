// How a hand closes round something, and by what everything there is to hold is held. Plain numbers, metres.
// The hand is a right one, palm down: x to the right across the knuckles, y towards its back, z towards the wrist.
import { G } from '../creatures/human.js';
import { clamp } from '../core/noise.js';
// Each finger: where it starts across the knuckles, and how long its two parts are.
export const FINGERS = [[-0.031, 0.036, 0.031], [-0.0105, 0.041, 0.037], [0.0105, 0.039, 0.034], [0.031, 0.031, 0.026]], KNUCKLE = -0.044, THUMB = [-0.036, -0.006, 0.014];
export const THICK = [0.0098, 0.0083]; // half a finger, first part and second
const PALM = 0.0142, LONG = [0.034, 0.03], angle = (y, z) => { const a = Math.atan2(-y, -z); return a < -1 ? a + Math.PI * 2 : a; }, off = (need, d) => Math.asin(Math.min(1, need / Math.max(d, 1e-6)));
// Where the middle of a shaft of radius r lies in a closed hand: [y, z]. Against the palm, just before the knuckles.
export const seat = (r) => [-(PALM + r - 0.0012), KNUCKLE + 0.005 - r * 0.3];
// How far each joint bends so that the finger lies on the shaft and round it: [[first, second], ...] and the same for the thumb,
// which goes round below and over the finger tips. slant: how far from square the shaft crosses the palm.
export function close(r, slant = 0) {
  const [cy, cz] = seat(r), f = FINGERS.map(([x, a, b]) => { const z = cz + clamp(x * Math.tan(slant), -0.022, 0.022), p = clamp(angle(cy, z - KNUCKLE) - off(r + THICK[0], Math.hypot(cy, z - KNUCKLE)), 0, 1.75), ey = -Math.sin(p) * a, ez = KNUCKLE - Math.cos(p) * a, q = angle(cy - ey, z - ez) - off(r + THICK[1], Math.hypot(cy - ey, z - ez)); void b; return [p, clamp(q - p, 0, 2)]; });
  const ty = THUMB[1] - 0.007, tz = THUMB[2] - 0.004, z = cz - 0.5 * clamp(0.031 * Math.tan(slant), -0.022, 0.022), over = r + 0.019, a = clamp(angle(cy - ty, z - tz) + off(over, Math.hypot(cy - ty, z - tz)), 0.2, 1.35), ey = ty - Math.sin(a) * LONG[0], ez = tz - Math.cos(a) * LONG[0], b = angle(cy - ey, z - ez) + off(over, Math.hypot(cy - ey, z - ez)); return { f, thumb: [a, clamp(b - a, -1, 0.5)] };
}
// By what a thing is held, in its own measure: c the middle of its shaft beside the origin [x, z], r its radius, lean: how far the
// shaft leans forward, low: how far it goes on below the hand. A gun: at [along the barrel, up] of its grip, fore: where the other
// hand goes [along, up, radius]. y: how high on the thing the hand sits; on a bow a little below the middle, for the arrow goes over the fist.
const stick = (r, low, c = [0.0015, -0.03], y = 0) => ({ c, r, low, lean: 0, y }), gun = (at, r, fore = null) => ({ c: [0, 0], r, low: 0, lean: 0, y: 0, gun: at, fore });
export const HOLDS = {
  [G.AXE]: stick(0.0125, 0.3), [G.PICK]: stick(0.0125, 0.3), [G.HAMMER]: stick(0.0125, 0.3), [G.HOE]: stick(0.0125, 0.3), [G.SWORD]: stick(0.015, 0.07), [G.CSWORD]: stick(0.015, 0.07), [G.CLUB]: stick(0.0165, 0.12, [0, -0.03]), [G.SPEAR]: stick(0.0125, 0.8), [G.CSPEAR]: stick(0.0135, 0.8), [G.STAFF]: stick(0.0145, 0.85), [G.TORCH]: stick(0.0165, 0.2), [G.LIGHT]: stick(0.0165, 0.2),
  [G.ROD]: { ...stick(0.0135, 0.4, [0, -0.1025]), lean: -0.546 }, [G.BOW]: stick(0.0165, 0, [0, -0.075], -0.062), [G.CBOW]: stick(0.02, 0, [0, -0.078], -0.062), [G.SHIELD]: stick(0.015, 0, [0.028, 0]) /* a bar of its own, see grip.js */,
  [G.PISTOL]: gun([0.0025, -0.047], 0.0195), [G.REVOLVER]: gun([-0.0175, -0.047], 0.0195), [G.RIFLE]: gun([-0.002, -0.066], 0.0215, [0.34, -0.012, 0.021]), [G.SHOTGUN]: gun([-0.022, -0.064], 0.0215, [0.3, -0.025, 0.022]),
};
// The weapons of the classes (creatures/regalia.js).
export const PIECE_HOLDS = { knife: stick(0.0145, 0.09, [0, -0.03]), greatsword: stick(0.0155, 0.29), rapier: stick(0.012, 0.12), greatbow: stick(0.0195, 0, [0.001, -0.0925], -0.062), shortbow: stick(0.017, 0, [0, -0.0735], -0.06), scythe: stick(0.016, 0.9, [0, -0.03]), chain: stick(0.0155, 0.22), warstaff: stick(0.0165, 0.86, [0, -0.03]), grimoire: stick(0.0165, 0.07, [0, -0.03]), maul: stick(0.018, 0.42, [0, -0.03]), assault: gun([-0.003, -0.062], 0.0205, [0.37, 0.004, 0.024]), marksman: gun([-0.006, -0.064], 0.0205, [0.36, -0.01, 0.025]), spanner: stick(0.0195, 0.3, [0, -0.03]), sidearm: gun([0.0015, -0.03], 0.0215) };
