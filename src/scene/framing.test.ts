import { describe, expect, it } from 'vitest';
import { SCREEN } from './dimensions';
import { cameraPose, fitDistance, FOV } from './framing';

const half = Math.tan(((FOV / 2) * Math.PI) / 180);
const visible = (distance: number, aspect: number) => ({
  height: 2 * distance * half,
  width: 2 * distance * half * aspect,
});

describe('fitDistance', () => {
  it('backs off until both the width and the height fit', () => {
    const d = fitDistance(1, 0.5, 1.6);
    const v = visible(d, 1.6);
    expect(v.width).toBeGreaterThanOrEqual(1 - 1e-9);
    expect(v.height).toBeGreaterThanOrEqual(0.5 - 1e-9);
    // and no further than needed: one of the two fits exactly
    expect(Math.min(v.width - 1, v.height - 0.5)).toBeCloseTo(0);
  });

  it('is limited by the width on a narrow portrait screen', () => {
    const d = fitDistance(0.5, 0.5, 0.45);
    expect(visible(d, 0.45).width).toBeCloseTo(0.5);
  });
});

describe('cameraPose', () => {
  it('keeps the original desktop framing of the shelf', () => {
    const { position, target } = cameraPose('shelf', 1280, 800);
    expect(target).toEqual([0, 0.08, 0]);
    expect(position[0]).toBeCloseTo(0);
    expect(position[1]).toBeCloseTo(0.32, 2);
    expect(position[2]).toBeCloseTo(1.45, 2);
  });

  it('holds the record without moving the camera on a landscape screen', () => {
    expect(cameraPose('held', 1280, 800)).toEqual(cameraPose('shelf', 1280, 800));
  });

  it('frames the spines rather than the whole shelf in portrait', () => {
    const { target, position } = cameraPose('shelf', 412, 915);
    expect(target[0]).toBeLessThan(0); // the left compartment
    const distance = Math.hypot(...position.map((v, i) => v - target[i]));
    expect(visible(distance, 0.45).width).toBeCloseTo(0.5);
  });

  /** On-screen height of the YouTube player, in pixels, for a viewport of w × h. */
  const playerPx = (w: number, h: number) => {
    const { position } = cameraPose('deck', w, h);
    const toScreen = Math.hypot(
      position[0] - SCREEN.x,
      position[1] - SCREEN.y,
      position[2] - SCREEN.z,
    );
    return (SCREEN.height / visible(toScreen, w / h).height) * h;
  };

  it.each([
    ['phone, portrait', 412, 915],
    ['phone, landscape', 915, 412],
    ['small phone, landscape', 667, 375],
    ['tablet', 1180, 820],
    ['desktop', 1280, 800],
  ])('keeps the YouTube player at least 200 px tall (%s)', (_name, w, h) => {
    expect(playerPx(w, h)).toBeGreaterThanOrEqual(200);
  });

  it('blends portrait and landscape framings instead of jumping at a square screen', () => {
    const a = cameraPose('shelf', 999, 1000).position;
    const b = cameraPose('shelf', 1001, 1000).position;
    a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 2));
  });

  it('keeps the original desktop framing of the turntable', () => {
    const { position, target } = cameraPose('deck', 1280, 800);
    expect(target).toEqual([0.1, 0.55, -0.1]);
    [0.1, 0.78, 0.92].forEach((v, i) => expect(position[i]).toBeCloseTo(v, 2));
  });
});
