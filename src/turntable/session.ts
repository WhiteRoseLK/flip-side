import type { YoutubeSource } from '../data/collection';
import type { YoutubePlayer } from '../player/youtube';
import {
  armTarget,
  deckTransition,
  initialDeck,
  platterTarget,
  type Deck,
  type DeckEvent,
} from './deck';
import type { Turntable } from './turntable';

export type TurntableControls = Pick<Turntable, 'setArm' | 'setSpeed' | 'onArmArrived'>;

export type DeckSession = {
  readonly deck: Deck;
  placeRecord: (source: YoutubeSource) => void;
  toggleArm: () => void;
  removeRecord: () => void;
};

/**
 * Runs the turntable: the deck state decides where the arm goes and how fast the platter turns,
 * and the arm drives the YouTube player (down = play, lifted = pause).
 */
export function createDeckSession(
  turntable: TurntableControls,
  player: YoutubePlayer,
  onChange: (deck: Deck) => void,
): DeckSession {
  let deck: Deck = initialDeck;

  const send = (event: DeckEvent) => {
    const next = deckTransition(deck, event);
    if (next === deck) return;
    const previous = deck;
    deck = next;
    if (next.phase === 'playing') player.play();
    if (next.phase === 'paused') player.pause();
    if (next.phase === 'empty' && previous.phase !== 'empty') player.stop();
    turntable.setSpeed(platterTarget(next));
    turntable.setArm(armTarget(next));
    onChange(next);
  };

  turntable.onArmArrived((position) => {
    if (position === 'down') send({ type: 'armLanded' });
  });
  player.onEvent((event) => {
    if (event.type === 'ended') send({ type: 'trackEnded' });
    if (event.type === 'paused') send({ type: 'playerPaused' });
    if (event.type === 'playing') send({ type: 'playerPlaying' });
    if (event.type === 'error') send({ type: 'failed', message: event.message });
  });

  return {
    get deck() {
      return deck;
    },
    placeRecord(source) {
      player.cue(source);
      send({ type: 'recordPlaced' });
    },
    toggleArm: () => send({ type: 'toggleArm' }),
    removeRecord: () => send({ type: 'recordRemoved' }),
  };
}
