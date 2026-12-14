/**
 * Life of the record the user takes out:
 * shelf → picked (leaves the shelf, turns to the camera) → open (sleeve ajar, vinyl peeking out)
 * → returning (goes back) → shelf.
 * To play it: open → unsleeving (sleeve opens wide, vinyl fully out) → placing (vinyl to the
 * platter, empty sleeve back to the shelf) → onDeck; putting it back runs unplacing → returning.
 */
export type RecordPhase =
  'picked' | 'open' | 'unsleeving' | 'placing' | 'onDeck' | 'unplacing' | 'returning';

export type RecordState = { phase: 'shelf' } | { phase: RecordPhase; index: number };

export type RecordEvent =
  | { type: 'pick'; index: number }
  /** The current animation reached its end: in front of the camera, or back on the shelf. */
  | { type: 'animationEnd' }
  | { type: 'putBack' }
  | { type: 'play' };

export const initialRecordState: RecordState = { phase: 'shelf' };

/** Phases where the record is going to, on, or leaving the turntable (the camera frames it). */
export function atTurntable(phase: RecordState['phase']): boolean {
  return phase === 'placing' || phase === 'onDeck' || phase === 'unplacing';
}

export function transition(current: RecordState, event: RecordEvent): RecordState {
  if (current.phase === 'shelf')
    return event.type === 'pick' ? { phase: 'picked', index: event.index } : current;

  const to = (phase: RecordPhase): RecordState => ({ phase, index: current.index });
  const AFTER_ANIMATION: Partial<Record<RecordPhase, RecordState>> = {
    picked: to('open'),
    unsleeving: to('placing'),
    placing: to('onDeck'),
    unplacing: to('returning'),
    returning: { phase: 'shelf' },
  };
  switch (event.type) {
    case 'animationEnd':
      return AFTER_ANIMATION[current.phase] ?? current;
    case 'putBack':
      if (current.phase === 'picked' || current.phase === 'open') return to('returning');
      if (current.phase === 'unsleeving' || atTurntable(current.phase)) return to('unplacing');
      return current;
    case 'play':
      return current.phase === 'open' ? to('unsleeving') : current;
    default:
      return current;
  }
}
