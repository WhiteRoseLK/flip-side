import { describe, expect, it } from 'vitest';
import { recordPose, PICK_PHASES } from './pose';

const from = [-0.3, 0.16, 0.1] as const;
const to = [-0.1, 0.2, 0.7] as const;

describe('recordPose', () => {
  it('starts exactly where the sleeve stands on the shelf, spine out', () => {
    const pose = recordPose(0, from, to);
    expect(pose.position).toEqual([...from]);
    expect(pose.rotationY).toBeCloseTo(Math.PI / 2);
    expect(pose.coverAngle).toBe(0);
    expect(pose.vinylSlide).toBe(0);
  });

  it('ends in front of the camera, cover facing it and vinyl out', () => {
    const pose = recordPose(1, from, to);
    pose.position.forEach((v, i) => expect(v).toBeCloseTo(to[i]));
    expect(pose.rotationY).toBeCloseTo(0);
    expect(pose.vinylSlide).toBeGreaterThan(0);
  });

  it('shows the cover face on before the sleeve opens', () => {
    const pose = recordPose(PICK_PHASES.open[0], from, to);
    expect(pose.rotationY).toBeCloseTo(0);
    expect(pose.coverAngle).toBe(0);
    pose.position.forEach((v, i) => expect(v).toBeCloseTo(to[i]));
    expect(pose.vinylSlide).toBe(0);
  });

  it('opens the sleeve only a little, so the cover stays face on', () => {
    const { coverAngle } = recordPose(1, from, to);
    expect(coverAngle).toBeGreaterThan(0);
    expect(coverAngle).toBeLessThan(0.3);
  });

  it('starts sliding the vinyl once the sleeve has begun to open', () => {
    const pose = recordPose(PICK_PHASES.slide[0], from, to);
    expect(pose.coverAngle).toBeGreaterThan(0);
    expect(pose.vinylSlide).toBe(0);
  });

  it('slides the vinyl out gradually', () => {
    const [start, end] = PICK_PHASES.slide;
    const mid = recordPose((start + end) / 2, from, to).vinylSlide;
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(recordPose(1, from, to).vinylSlide);
  });

  it('clamps progress outside 0..1', () => {
    expect(recordPose(-1, from, to)).toEqual(recordPose(0, from, to));
    expect(recordPose(2, from, to)).toEqual(recordPose(1, from, to));
  });
});
