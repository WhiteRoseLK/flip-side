import { MIN_PLAYER_PX, SCREEN, type Vec3 } from './dimensions';

/** Vertical field of view of the camera, in degrees. */
export const FOV = 35;
const HALF = Math.tan(((FOV / 2) * Math.PI) / 180);

export type View = 'shelf' | 'held' | 'deck';

/** What a view looks at and how much of it (metres) must fit, for one screen orientation. */
type Framing = { target: Vec3; fitWidth: number; fitHeight: number };

const normalize = (v: Vec3): Vec3 => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: Vec3, b: Vec3, k: number): Vec3 => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
  lerp(a[2], b[2], k),
];

const FROM_SHELF = normalize([0, 0.24, 1.45]);
const FROM_DECK = normalize([0, 0.23, 1.02]);
const WHOLE_SHELF: Framing = { target: [0, 0.08, 0], fitWidth: 1, fitHeight: 0.927 };

/**
 * Camera framings. Landscape keeps the original desktop shots. Portrait frames tighter subjects:
 * the spines rather than the whole unit, the held record on its own, the turntable screen wide.
 */
const VIEWS: Record<View, { from: Vec3; landscape: Framing; portrait: Framing }> = {
  shelf: {
    from: FROM_SHELF,
    landscape: WHOLE_SHELF,
    portrait: { target: [-0.17, 0.16, 0], fitWidth: 0.5, fitHeight: 0.5 },
  },
  held: {
    from: FROM_SHELF,
    landscape: WHOLE_SHELF,
    // The sleeve held at x -0.17 with its vinyl slid out to the right: centred on both.
    portrait: { target: [-0.075, 0.17, 0.55], fitWidth: 0.6, fitHeight: 0.45 },
  },
  deck: {
    from: FROM_DECK,
    landscape: { target: [0.1, 0.55, -0.1], fitWidth: 0.7, fitHeight: 0.66 },
    portrait: { target: [0.12, 0.6, -0.1], fitWidth: 0.42, fitHeight: 0.5 },
  },
};

/** Between these aspect ratios the framing blends from portrait to landscape, without a jump. */
const PORTRAIT_UP_TO = 0.8;
const LANDSCAPE_FROM = 1.2;

/** Distance at which a `width` × `height` area fills the frame without being cut. */
export function fitDistance(width: number, height: number, aspect: number): number {
  return Math.max(height / (2 * HALF), width / (2 * HALF * aspect));
}

/**
 * Camera position and look-at target for a view on a screen of `width` × `height` pixels.
 * On the turntable, the camera never stands so far that the YouTube player drops under its
 * minimum height; if it has to come closer, it centres on the screen.
 */
export function cameraPose(
  view: View,
  width: number,
  height: number,
): { position: Vec3; target: Vec3 } {
  const aspect = width / height;
  const { from, portrait, landscape } = VIEWS[view];
  const k = Math.min(1, Math.max(0, (aspect - PORTRAIT_UP_TO) / (LANDSCAPE_FROM - PORTRAIT_UP_TO)));
  let target = lerp3(portrait.target, landscape.target, k);
  let d = fitDistance(
    lerp(portrait.fitWidth, landscape.fitWidth, k),
    lerp(portrait.fitHeight, landscape.fitHeight, k),
    aspect,
  );
  if (view === 'deck') {
    // Farthest distance (to the screen, a little behind the target) keeping the player tall enough.
    const farthest = (SCREEN.height * height) / (MIN_PLAYER_PX * 2 * HALF) - (target[2] - SCREEN.z);
    if (d > farthest) {
      d = farthest;
      target = [SCREEN.x, SCREEN.y, target[2]];
    }
  }
  return {
    position: [target[0] + from[0] * d, target[1] + from[1] * d, target[2] + from[2] * d],
    target,
  };
}
