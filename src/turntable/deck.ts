/**
 * What the turntable is doing with the record on its platter. The arm drives playback:
 * lowered = playing, lifted = paused; at the end of the track it returns to its rest.
 */
export type Deck =
  | { phase: 'empty' | 'starting' | 'playing' | 'paused' | 'ended' }
  | { phase: 'error'; message: string };

export type DeckEvent =
  | { type: 'recordPlaced' }
  /** The arm reached the record: sound can start. */
  | { type: 'armLanded' }
  /** Click on the arm (or Space): lift it if it plays, lower it otherwise. */
  | { type: 'toggleArm' }
  | { type: 'trackEnded' }
  /** Paused or resumed from the player itself (its controls, media keys, the OS). */
  | { type: 'playerPaused' }
  | { type: 'playerPlaying' }
  | { type: 'failed'; message: string }
  | { type: 'recordRemoved' };

export const initialDeck: Deck = { phase: 'empty' };

/** 33⅓ rpm in radians per second. */
export const PLAY_SPEED = ((100 / 3) * 2 * Math.PI) / 60;

export function deckTransition(deck: Deck, event: DeckEvent): Deck {
  if (event.type === 'recordRemoved') return deck.phase === 'empty' ? deck : { phase: 'empty' };
  if (event.type === 'failed' && deck.phase !== 'empty')
    return { phase: 'error', message: event.message };

  switch (deck.phase) {
    case 'empty':
      return event.type === 'recordPlaced' ? { phase: 'starting' } : deck;
    case 'starting':
      return event.type === 'armLanded' ? { phase: 'playing' } : deck;
    case 'playing':
      if (event.type === 'toggleArm' || event.type === 'playerPaused') return { phase: 'paused' };
      if (event.type === 'trackEnded') return { phase: 'ended' };
      return deck;
    case 'paused':
    case 'ended':
      if (event.type === 'toggleArm') return { phase: 'starting' };
      // Music already started from the player: the arm just follows.
      if (event.type === 'playerPlaying') return { phase: 'playing' };
      return deck;
    case 'error':
      return deck;
  }
}

export type ArmPosition = 'rest' | 'lifted' | 'down';

export function armTarget(deck: Deck): ArmPosition {
  if (deck.phase === 'starting' || deck.phase === 'playing') return 'down';
  return deck.phase === 'paused' ? 'lifted' : 'rest';
}

/** The motor runs while a record is being played or paused. */
export function motorOn(deck: Deck): boolean {
  return deck.phase === 'starting' || deck.phase === 'playing' || deck.phase === 'paused';
}

/** Platter speed the motor aims for, in radians per second. */
export function platterTarget(deck: Deck): number {
  return motorOn(deck) ? PLAY_SPEED : 0;
}
