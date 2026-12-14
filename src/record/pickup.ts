import type { Texture } from 'three';
import type { Album } from '../data/collection';
import type { Stage } from '../scene/stage';
import type { Shelf } from '../shelf/shelf';
import { initialRecordState, transition, type RecordEvent, type RecordState } from './machine';
import type { Vec3 } from '../scene/dimensions';
import { UNSLEEVED, playPose } from './playPose';
import { recordPose } from './pose';
import { createRecordRig, type RecordRig } from './rig';

/** Where the record is held, in front of the camera, a little left so the vinyl fits. */
const HELD_AT: Vec3 = [-0.17, 0.17, 0.55];
const DURATION = 2.4;
const PLAY_DURATION = 3.2;
const REDUCED_DURATION = 0.5;

export type Pickup = {
  readonly state: RecordState;
  pick: (index: number) => void;
  putBack: () => void;
  /** Plays the record in hand: open the sleeve wide and carry the vinyl to the turntable. */
  play: () => void;
};

/** Where the vinyl goes to play, and the turntable hand-off. */
export type DeckSlot = {
  platter: Vec3;
  /** The vinyl has landed on the platter. */
  onPlaced: (vinyl: RecordRig['vinyl'], index: number) => void;
  /** The vinyl is about to leave the platter. */
  onRemoving: () => void;
};

/** Takes a record out of the shelf, shows its cover to the camera, slides the vinyl out, and back. */
export function createPickup(
  stage: Stage,
  shelf: Shelf,
  albums: Album[],
  getCover: (album: Album) => Promise<Texture>,
  deck: DeckSlot,
  onChange: (state: RecordState) => void,
): Pickup {
  let state = initialRecordState;
  /** Progress of looking at the record (shelf ↔ held), then of playing it (held ↔ platter). */
  let progress = 0;
  let playProgress = 0;
  let from: Vec3 = [0, 0, 0];
  let rig: RecordRig | null = null;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const send = (event: RecordEvent) => {
    const next = transition(state, event);
    if (next === state) return;
    const previous = state;
    state = next;
    if (next.phase === 'picked') takeOut(next.index);
    if (next.phase === 'onDeck' && rig) deck.onPlaced(rig.vinyl, next.index);
    if (next.phase === 'unplacing' && previous.phase === 'onDeck') deck.onRemoving();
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
    playProgress = 0;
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

  const advance = (value: number, target: number, duration: number, dt: number) => {
    const step = dt / (reducedMotion.matches ? REDUCED_DURATION : duration);
    return target > value ? Math.min(target, value + step) : Math.max(target, value - step);
  };

  /** Progress each moving phase heads for; reaching it ends that phase. */
  const PLAY_TARGETS: Partial<Record<RecordState['phase'], number>> = {
    unsleeving: UNSLEEVED,
    placing: 1,
    onDeck: 1,
    unplacing: 0,
  };

  stage.onFrame((dt) => {
    if (!rig || state.phase === 'shelf') return false;
    const playTarget = PLAY_TARGETS[state.phase];
    if (playTarget === undefined) {
      const target = state.phase === 'returning' ? 0 : 1;
      progress = advance(progress, target, DURATION, dt);
      rig.apply(recordPose(progress, from, HELD_AT));
      stage.shadowsChanged();
      if (progress !== target) return true;
    } else {
      if (state.phase === 'onDeck') return false; // the turntable owns the vinyl now
      playProgress = advance(playProgress, playTarget, PLAY_DURATION, dt);
      rig.applyPlay(playPose(playProgress, HELD_AT, deck.platter, from), stage.scene);
      stage.shadowsChanged();
      if (playProgress !== playTarget) return true;
    }
    if (state.phase !== 'open') send({ type: 'animationEnd' });
    return false;
  });

  return {
    get state() {
      return state;
    },
    pick: (index) => send({ type: 'pick', index }),
    putBack: () => send({ type: 'putBack' }),
    play: () => send({ type: 'play' }),
  };
}
