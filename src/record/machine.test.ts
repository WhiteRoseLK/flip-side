import { describe, expect, it } from 'vitest';
import { initialRecordState, transition, type RecordState } from './machine';

const at = (phase: RecordState['phase'], index = 2): RecordState =>
  phase === 'shelf' ? { phase } : { phase, index };

describe('record state machine', () => {
  it('starts on the shelf', () => {
    expect(initialRecordState).toEqual({ phase: 'shelf' });
  });

  it('picks a record from the shelf', () => {
    expect(transition(at('shelf'), { type: 'pick', index: 4 })).toEqual({
      phase: 'picked',
      index: 4,
    });
  });

  it('opens once the record has arrived in front of the camera', () => {
    expect(transition(at('picked'), { type: 'animationEnd' })).toEqual(at('open'));
  });

  it('puts the record back from picked or open', () => {
    expect(transition(at('picked'), { type: 'putBack' })).toEqual(at('returning'));
    expect(transition(at('open'), { type: 'putBack' })).toEqual(at('returning'));
  });

  it('is back on the shelf once the return animation ends', () => {
    expect(transition(at('returning'), { type: 'animationEnd' })).toEqual(at('shelf'));
  });

  it.each<[RecordState['phase'], Parameters<typeof transition>[1]]>([
    ['picked', { type: 'pick', index: 1 }],
    ['open', { type: 'pick', index: 1 }],
    ['returning', { type: 'pick', index: 1 }],
    ['open', { type: 'animationEnd' }],
    ['shelf', { type: 'animationEnd' }],
    ['shelf', { type: 'putBack' }],
    ['returning', { type: 'putBack' }],
  ])('ignores events that make no sense (%s + %o)', (phase, event) => {
    expect(transition(at(phase), event)).toEqual(at(phase));
  });
});
