import type { Vec3 } from '../scene/dimensions';

export type RecordPose = {
  position: Vec3;
  /** π/2 on the shelf (spine towards the room), 0 when the cover faces the camera. */
  rotationY: number;
  /** Tilt back towards the camera once in front of it. */
  rotationX: number;
  /** How far the sleeve's open edge flares, radians around the spine-side hinge. */
  coverAngle: number;
  /** How far the vinyl has slid out of the sleeve, in metres. */
  vinylSlide: number;
};

/**
 * Progress windows (0..1) of each step of taking a record out: it slides off the shelf, flies to
 * the camera while turning to show its cover, holds a beat, then the sleeve's open edge flares
 * slightly (the cover stays face on) and the vinyl slides out.
 */
export const PICK_PHASES = {
  pull: [0, 0.2],
  fly: [0.15, 0.6],
  open: [0.62, 0.78],
  slide: [0.7, 1],
} as const;

const PULL = 0.14;
const TILT = 0.16;
/** Sleeve edge opening and vinyl travel when only looking at the record. */
export const COVER_FLARE = 0.14;
export const VINYL_OUT = 0.2;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2);
/** Eased 0..1 progress of a step whose window is [start, end] within the overall progress `t`. */
export const phase = ([start, end]: readonly [number, number], t: number) =>
  easeInOut(clamp01((t - start) / (end - start)));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/**
 * Pose of the record at progress `t` (0: standing on the shelf at `from`, 1: in front of the
 * camera at `to`, cover facing it and vinyl out). Playing `t` backwards puts it away again.
 */
export function recordPose(t: number, from: Vec3, to: Vec3): RecordPose {
  const pull = phase(PICK_PHASES.pull, t);
  const fly = phase(PICK_PHASES.fly, t);
  const pulled = [from[0], from[1], from[2] + PULL * pull];
  return {
    position: [
      lerp(pulled[0], to[0], fly),
      lerp(pulled[1], to[1], fly),
      lerp(pulled[2], to[2], fly),
    ],
    rotationY: lerp(Math.PI / 2, 0, fly),
    rotationX: lerp(0, TILT, fly),
    coverAngle: COVER_FLARE * phase(PICK_PHASES.open, t),
    vinylSlide: VINYL_OUT * phase(PICK_PHASES.slide, t),
  };
}
