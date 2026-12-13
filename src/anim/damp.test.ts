import { describe, expect, it } from 'vitest';
import { damp, settled } from './damp';

describe('damp', () => {
  it('moves toward the target without overshooting', () => {
    const v = damp(0, 1, 10, 1 / 60);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(1);
  });

  it('is frame-rate independent', () => {
    const once = damp(0, 1, 8, 0.1);
    const twice = damp(damp(0, 1, 8, 0.05), 1, 8, 0.05);
    expect(twice).toBeCloseTo(once, 10);
  });

  it('reaches the target eventually', () => {
    let v = 0;
    for (let i = 0; i < 120; i++) v = damp(v, 1, 10, 1 / 60);
    expect(settled(v, 1)).toBe(true);
  });
});
