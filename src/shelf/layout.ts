import { SLEEVE, type Vec3 } from '../scene/dimensions';

/** How far a focused spine slides out of the shelf, in metres. */
export const PULL_OUT = 0.05;

/** X offset of each spine, the row centred on 0. */
export function spineOffsets(count: number, thickness: number, gap: number): number[] {
  const pitch = thickness + gap;
  const start = (-(count - 1) * pitch) / 2;
  return Array.from({ length: count }, (_, i) => start + i * pitch);
}

/** Next focused spine after moving by `delta`, clamped to the shelf ends. */
export function stepFocus(current: number | null, delta: number, count: number): number | null {
  if (count === 0) return null;
  if (current === null) return delta >= 0 ? 0 : count - 1;
  return Math.min(count - 1, Math.max(0, current + delta));
}

/**
 * Centre of a sleeve standing in the shelf (shelf-local coordinates), `pull` metres out of its
 * resting depth `restZ`. The record taken out starts from, and comes back to, the pulled-out spot.
 */
export function sleevePosition(x: number, restZ: number, pull = 0): Vec3 {
  return [x, SLEEVE / 2, restZ + pull];
}
