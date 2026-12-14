import { describe, expect, it } from 'vitest';
import { atTurntable, initialRecordState, transition, type RecordState } from './machine';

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

describe('playing the record', () => {
  it('opens the sleeve wide when asked to play an open record', () => {
    expect(transition(at('open'), { type: 'play' })).toEqual(at('unsleeving'));
  });

  it('then carries the vinyl to the turntable', () => {
    expect(transition(at('unsleeving'), { type: 'animationEnd' })).toEqual(at('placing'));
    expect(transition(at('placing'), { type: 'animationEnd' })).toEqual(at('onDeck'));
  });

  it('brings the vinyl back into its sleeve, then the sleeve to the shelf', () => {
    expect(transition(at('onDeck'), { type: 'putBack' })).toEqual(at('unplacing'));
    expect(transition(at('placing'), { type: 'putBack' })).toEqual(at('unplacing'));
    expect(transition(at('unsleeving'), { type: 'putBack' })).toEqual(at('unplacing'));
    expect(transition(at('unplacing'), { type: 'animationEnd' })).toEqual(at('returning'));
  });

  it.each<RecordState['phase']>([
    'shelf',
    'picked',
    'unsleeving',
    'placing',
    'onDeck',
    'returning',
  ])('ignores play while %s', (phase) => {
    expect(transition(at(phase), { type: 'play' })).toEqual(at(phase));
  });
});

describe('atTurntable', () => {
  it('is true from the flight to the platter until the vinyl leaves it', () => {
    const phases: RecordState['phase'][] = [
      'shelf',
      'picked',
      'open',
      'unsleeving',
      'placing',
      'onDeck',
      'unplacing',
      'returning',
    ];
    expect(phases.filter(atTurntable)).toEqual(['placing', 'onDeck', 'unplacing']);
  });
});
