/**
 * Horizontal swipe to browse the shelf: one step per `threshold` pixels dragged, a drag to the
 * left meaning the next record (like turning pages).
 */
export function createSwipe(threshold = 40) {
  let origin: number | null = null;
  let stepsSoFar = 0;
  let dragged = false;

  return {
    start(x: number) {
      origin = x;
      stepsSoFar = 0;
      dragged = false;
    },
    /** Steps to move since the previous call (positive: next record). */
    move(x: number): number {
      if (origin === null) return 0;
      const dx = origin - x;
      if (Math.abs(dx) > threshold / 4) dragged = true;
      const steps = Math.trunc(dx / threshold);
      const delta = steps - stepsSoFar;
      stepsSoFar = steps;
      return delta;
    },
    /** Ends the gesture; true if it was a drag (so the tap that follows must be ignored). */
    end(): boolean {
      const wasDrag = origin !== null && dragged;
      origin = null;
      return wasDrag;
    },
  };
}
