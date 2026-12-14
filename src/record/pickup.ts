import type { Texture } from 'three';
import type { Album } from '../data/collection';
import type { Stage } from '../scene/stage';
import type { Shelf } from '../shelf/shelf';
import { initialRecordState, transition, type RecordEvent, type RecordState } from './machine';
import type { Vec3 } from '../scene/dimensions';
import { recordPose } from './pose';
import { createRecordRig, type RecordRig } from './rig';

/** Where the record is held, in front of the camera, a little left so the vinyl fits. */
const HELD_AT: Vec3 = [-0.17, 0.17, 0.55];
const DURATION = 2.4;
const REDUCED_DURATION = 0.5;

export type Pickup = {
  readonly state: RecordState;
  pick: (index: number) => void;
  putBack: () => void;
};

/** Takes a record out of the shelf, shows its cover to the camera, slides the vinyl out, and back. */
export function createPickup(
  stage: Stage,
  shelf: Shelf,
  albums: Album[],
  getCover: (album: Album) => Promise<Texture>,
  onChange: (state: RecordState) => void,
): Pickup {
  let state = initialRecordState;
  let progress = 0;
  let from: Vec3 = [0, 0, 0];
  let rig: RecordRig | null = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const send = (event: RecordEvent) => {
    const next = transition(state, event);
    if (next === state) return;
    const previous = state;
    state = next;
    if (next.phase === 'picked') takeOut(next.index);
    // Only `returning` leads back to the shelf; the check narrows `previous` to get its index.
    if (next.phase === 'shelf' && previous.phase === 'returning') putAway(previous.index);
    onChange(state);
    stage.invalidate();
  };

  const takeOut = (index: number) => {
    const album = albums[index];
    // Start from the pulled-out spot even if the spine had no time to slide out (click without
    // hover), so the record comes back to where the spine then stands.
    from = shelf.pulledOutPosition(index);
    rig = createRecordRig(album);
    rig.apply(recordPose(0, from, HELD_AT));
    stage.scene.add(rig.group);
    shelf.setSleeveVisible(index, false);
    progress = 0;
    void getCover(album).then((cover) => {
      if (state.phase !== 'shelf' && state.index === index) {
        rig?.setCover(cover);
        stage.invalidate();
      }
    });
  };

  const putAway = (index: number) => {
    rig?.dispose();
    rig = null;
    shelf.setSleeveVisible(index, true);
  };

  stage.onFrame((dt) => {
    if (!rig || state.phase === 'shelf') return false;
    const target = state.phase === 'returning' ? 0 : 1;
    const step = dt / (reducedMotion.matches ? REDUCED_DURATION : DURATION);
    progress =
      target > progress ? Math.min(target, progress + step) : Math.max(target, progress - step);
    rig.apply(recordPose(progress, from, HELD_AT));
    if (progress === target) {
      if (state.phase === 'picked' || state.phase === 'returning') send({ type: 'animationEnd' });
      return false;
    }
    return true;
  });

  return {
    get state() {
      return state;
    },
    pick: (index) => send({ type: 'pick', index }),
    putBack: () => send({ type: 'putBack' }),
  };
}
