import { describe, expect, it } from 'vitest';
import { PLAY_PHASES, playPose } from './playPose';
import { recordPose } from './pose';

const held = [-0.17, 0.17, 0.55] as const;
const platter = [0.1, 0.52, -0.03] as const;
const shelfSpot = [-0.3, 0.16, 0.1] as const;

describe('playPose', () => {
  it('starts exactly where the look-at pose ends', () => {
    const look = recordPose(1, [0, 0, 0], held);
    const pose = playPose(0, held, platter, shelfSpot);
    expect(pose.sleeve.position).toEqual([...held]);
    expect(pose.sleeve.coverAngle).toBeCloseTo(look.coverAngle);
    expect(pose.vinylSlide).toBeCloseTo(look.vinylSlide);
  });

  it('opens the sleeve wide and takes the vinyl fully out before it leaves', () => {
    const pose = playPose(PLAY_PHASES.carry[0], held, platter, shelfSpot);
    expect(pose.sleeve.coverAngle).toBeGreaterThan(Math.PI / 2);
    expect(pose.vinylSlide).toBeGreaterThanOrEqual(0.3);
    expect(pose.vinyl).toBeNull(); // still riding with the sleeve
  });

  it('ends with the vinyl flat on the platter and the empty sleeve back in the shelf', () => {
    const pose = playPose(1, held, platter, shelfSpot);
    pose.vinyl!.position.forEach((v, i) => expect(v).toBeCloseTo(platter[i]));
    expect(pose.vinyl!.flat).toBeCloseTo(1);
    pose.sleeve.position.forEach((v, i) => expect(v).toBeCloseTo(shelfSpot[i]));
    expect(pose.sleeve.coverAngle).toBeCloseTo(0);
    expect(pose.sleeve.rotationY).toBeCloseTo(Math.PI / 2); // spine out, like on the shelf
  });

  it('clamps progress outside 0..1', () => {
    expect(playPose(-1, held, platter, shelfSpot)).toEqual(playPose(0, held, platter, shelfSpot));
    expect(playPose(2, held, platter, shelfSpot)).toEqual(playPose(1, held, platter, shelfSpot));
  });
});
