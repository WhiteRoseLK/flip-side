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
