/**
 * Life of the record the user takes out:
 * shelf → picked (leaves the shelf, turns to the camera) → open (sleeve open, vinyl out)
 * → returning (goes back) → shelf.
 */
export type RecordState =
  { phase: 'shelf' } | { phase: 'picked' | 'open' | 'returning'; index: number };

export type RecordEvent =
  | { type: 'pick'; index: number }
  /** The current animation reached its end: in front of the camera, or back on the shelf. */
  | { type: 'animationEnd' }
  | { type: 'putBack' };

export const initialRecordState: RecordState = { phase: 'shelf' };

export function transition(current: RecordState, event: RecordEvent): RecordState {
  switch (current.phase) {
    case 'shelf':
      return event.type === 'pick' ? { phase: 'picked', index: event.index } : current;
    case 'picked':
      if (event.type === 'animationEnd') return { phase: 'open', index: current.index };
      if (event.type === 'putBack') return { phase: 'returning', index: current.index };
      return current;
    case 'open':
      return event.type === 'putBack' ? { phase: 'returning', index: current.index } : current;
    case 'returning':
      return event.type === 'animationEnd' ? { phase: 'shelf' } : current;
  }
}
