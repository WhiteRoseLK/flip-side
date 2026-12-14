import { describe, expect, it } from 'vitest';
import { armTarget, deckTransition, initialDeck, platterTarget, type Deck } from './deck';

const deck = (phase: Deck['phase']): Deck =>
  phase === 'empty' ? { phase } : phase === 'error' ? { phase, message: 'oops' } : { phase };

describe('deck', () => {
  it('starts empty, arm at rest and platter still', () => {
    expect(initialDeck).toEqual({ phase: 'empty' });
    expect(armTarget(initialDeck)).toBe('rest');
    expect(platterTarget(initialDeck)).toBe(0);
  });

  it('spins up and swings the arm in when a record lands, then plays once the arm is down', () => {
    const starting = deckTransition(initialDeck, { type: 'recordPlaced' });
    expect(starting).toEqual({ phase: 'starting' });
    expect(platterTarget(starting)).toBeGreaterThan(0);
    expect(armTarget(starting)).toBe('down');
    expect(deckTransition(starting, { type: 'armLanded' })).toEqual({ phase: 'playing' });
  });

  it('pauses when the arm is lifted and plays again when it is lowered', () => {
    const paused = deckTransition(deck('playing'), { type: 'toggleArm' });
    expect(paused).toEqual({ phase: 'paused' });
    expect(armTarget(paused)).toBe('lifted');
    expect(platterTarget(paused)).toBeGreaterThan(0); // the motor keeps turning
    expect(deckTransition(paused, { type: 'toggleArm' })).toEqual({ phase: 'starting' });
  });

  it('returns the arm and stops the platter at the end of the track', () => {
    const ended = deckTransition(deck('playing'), { type: 'trackEnded' });
    expect(ended).toEqual({ phase: 'ended' });
    expect(armTarget(ended)).toBe('rest');
    expect(platterTarget(ended)).toBe(0);
    expect(deckTransition(ended, { type: 'toggleArm' })).toEqual({ phase: 'starting' });
  });

  it('shows an error and parks the arm when the video cannot play', () => {
    const error = deckTransition(deck('starting'), { type: 'failed', message: 'Lecture refusée' });
    expect(error).toEqual({ phase: 'error', message: 'Lecture refusée' });
    expect(armTarget(error)).toBe('rest');
    expect(platterTarget(error)).toBe(0);
    expect(deckTransition(error, { type: 'toggleArm' })).toEqual(error);
  });

  it('empties when the record is taken off, whatever it was doing', () => {
    for (const phase of ['starting', 'playing', 'paused', 'ended', 'error'] as const) {
      expect(deckTransition(deck(phase), { type: 'recordRemoved' })).toEqual({ phase: 'empty' });
    }
  });

  it('follows a pause or a resume made from the player itself', () => {
    expect(deckTransition(deck('playing'), { type: 'playerPaused' })).toEqual({ phase: 'paused' });
    expect(deckTransition(deck('paused'), { type: 'playerPlaying' })).toEqual({ phase: 'playing' });
    expect(deckTransition(deck('ended'), { type: 'playerPlaying' })).toEqual({ phase: 'playing' });
    // Our own pause echoes back from the player: nothing more to do.
    expect(deckTransition(deck('paused'), { type: 'playerPaused' })).toEqual(deck('paused'));
    // While the arm is landing, the player starting on its own changes nothing.
    expect(deckTransition(deck('starting'), { type: 'playerPlaying' })).toEqual(deck('starting'));
  });

  it('ignores the arm while empty and stray player events', () => {
    expect(deckTransition(initialDeck, { type: 'toggleArm' })).toEqual(initialDeck);
    expect(deckTransition(deck('paused'), { type: 'trackEnded' })).toEqual(deck('paused'));
    expect(deckTransition(deck('playing'), { type: 'armLanded' })).toEqual(deck('playing'));
  });
});
