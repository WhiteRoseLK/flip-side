/** Exponential smoothing toward `target`; `lambda` is the speed (higher = faster), `dt` in seconds. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

/** True when `value` is close enough to `target` to stop animating. */
export function settled(value: number, target: number, epsilon = 1e-4): boolean {
  return Math.abs(value - target) < epsilon;
}
