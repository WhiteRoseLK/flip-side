import type { Vec3 } from '../scene/dimensions';
import { COVER_FLARE, VINYL_OUT, lerp, phase } from './pose';

export type PlayPose = {
  sleeve: { position: Vec3; coverAngle: number; rotationX: number; rotationY: number };
  /** Vinyl travel out of the sleeve while it still rides with it. */
  vinylSlide: number;
  /** Once it leaves the sleeve: its own world pose; `flat` goes 0 (facing camera) → 1 (lying). */
  vinyl: { position: Vec3; flat: number; spin: number } | null;
};

/**
 * Progress windows of playing the record held in front of the camera: the sleeve opens wide and
 * the vinyl comes fully out, then the vinyl is carried to the platter while the empty sleeve
 * closes and goes back to its place in the shelf, spine out.
 */
export const PLAY_PHASES = {
  unsleeve: [0, 0.35],
  carry: [0.35, 1],
  closeSleeve: [0.4, 0.65],
  parkSleeve: [0.5, 1],
} as const;

/** Progress at which the sleeve is wide open and the vinyl fully out, ready to leave. */
export const UNSLEEVED = PLAY_PHASES.unsleeve[1];

const COVER_WIDE = Math.PI * 0.6;
const VINYL_FULLY_OUT = 0.33;
const HELD_TILT = 0.16;
const CARRY_ARC = 0.18;

const lerp3 = (a: Vec3, b: Vec3, k: number): Vec3 => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
  lerp(a[2], b[2], k),
];

/**
 * Pose at progress `t` (0: held and ajar, as `recordPose(1)` leaves it; 1: vinyl on the platter and
 * sleeve back at `shelfSpot`, the pulled-out spot it was taken from).
 */
export function playPose(t: number, held: Vec3, platter: Vec3, shelfSpot: Vec3): PlayPose {
  const unsleeve = phase(PLAY_PHASES.unsleeve, t);
  const carry = phase(PLAY_PHASES.carry, t);
  const close = phase(PLAY_PHASES.closeSleeve, t);
  const park = phase(PLAY_PHASES.parkSleeve, t);

  const vinylSlide = lerp(VINYL_OUT, VINYL_FULLY_OUT, unsleeve);
  const opened = lerp(COVER_FLARE, COVER_WIDE, unsleeve);
  const sleeve = {
    position: lerp3(held, shelfSpot, park),
    coverAngle: lerp(opened, 0, close),
    rotationX: lerp(HELD_TILT, 0, park),
    rotationY: lerp(0, Math.PI / 2, park),
  };

  if (t <= PLAY_PHASES.carry[0]) return { sleeve, vinylSlide, vinyl: null };

  const start: Vec3 = [held[0] + VINYL_FULLY_OUT, held[1], held[2] + 0.002];
  const path = lerp3(start, platter, carry);
  return {
    sleeve,
    vinylSlide,
    vinyl: {
      position: [path[0], path[1] + CARRY_ARC * Math.sin(Math.PI * carry), path[2]],
      flat: carry,
      spin: carry * Math.PI,
    },
  };
}
