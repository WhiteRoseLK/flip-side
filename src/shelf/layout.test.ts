import { describe, expect, it } from 'vitest';
import { PULL_OUT, sleevePosition, spineOffsets, stepFocus } from './layout';

describe('spineOffsets', () => {
  it('centres the row of spines around 0', () => {
    const xs = spineOffsets(3, 0.02, 0.005);
    expect(xs).toHaveLength(3);
    expect(xs[1]).toBeCloseTo(0);
    expect(xs[0]).toBeCloseTo(-0.025);
    expect(xs[2]).toBeCloseTo(0.025);
  });

  it('returns nothing for an empty shelf', () => {
    expect(spineOffsets(0, 0.02, 0.005)).toEqual([]);
  });
});

describe('stepFocus', () => {
  it('starts on the first spine when nothing is focused', () => {
    expect(stepFocus(null, 1, 12)).toBe(0);
    expect(stepFocus(null, -1, 12)).toBe(11);
  });

  it('moves and stops at the ends', () => {
    expect(stepFocus(3, 1, 12)).toBe(4);
    expect(stepFocus(3, -1, 12)).toBe(2);
    expect(stepFocus(11, 1, 12)).toBe(11);
    expect(stepFocus(0, -1, 12)).toBe(0);
  });

  it('returns null on an empty shelf', () => {
    expect(stepFocus(null, 1, 0)).toBeNull();
  });
});

describe('sleevePosition', () => {
  it('stands the sleeve on the shelf at its resting depth', () => {
    expect(sleevePosition(0.1, -0.05)).toEqual([0.1, 0.1575, -0.05]);
  });

  it('puts a pulled-out sleeve exactly PULL_OUT in front of its resting spot', () => {
    const [x, y, z] = sleevePosition(0.1, -0.05, PULL_OUT);
    expect([x, y]).toEqual([0.1, 0.1575]);
    expect(z).toBeCloseTo(-0.05 + PULL_OUT);
  });
});
