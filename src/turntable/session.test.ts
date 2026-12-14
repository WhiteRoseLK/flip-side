import { describe, expect, it } from 'vitest';
import type { YoutubeSource } from '../data/collection';
import type { PlayerEvent, YoutubePlayer } from '../player/youtube';
import type { ArmPosition } from './deck';
import { PLAY_SPEED } from './deck';
import { createDeckSession, type TurntableControls } from './session';

function fakes() {
  const log: string[] = [];
  let armListener: (p: ArmPosition) => void = () => {};
  let playerListener: (e: PlayerEvent) => void = () => {};
  const turntable: TurntableControls = {
    setArm: (p) => log.push(`arm:${p}`),
    setSpeed: (s) => log.push(`speed:${s === PLAY_SPEED ? '33' : s}`),
    onArmArrived: (fn) => (armListener = fn),
  };
  const player: YoutubePlayer = {
    cue: (s: YoutubeSource) => log.push(`cue:${s.id}`),
    play: () => log.push('play'),
    pause: () => log.push('pause'),
    stop: () => log.push('stop'),
    onEvent: (fn) => (playerListener = fn),
  };
  return {
    log,
    turntable,
    player,
    armArrives: (p: ArmPosition) => armListener(p),
    playerSays: (e: PlayerEvent) => playerListener(e),
  };
}

const source: YoutubeSource = { type: 'playlist', id: 'OLAK5uy_abcdefghij' };

describe('deck session', () => {
  it('cues the record, spins up, lowers the arm and plays when it lands', () => {
    const f = fakes();
    const phases: string[] = [];
    const session = createDeckSession(f.turntable, f.player, (d) => phases.push(d.phase));
    session.placeRecord(source);
    expect(f.log).toEqual(['cue:OLAK5uy_abcdefghij', 'speed:33', 'arm:down']);
    f.armArrives('down');
    expect(f.log[3]).toBe('play');
    expect(phases).toEqual(['starting', 'playing']);
  });

  it('lifting the arm pauses, lowering it plays again', () => {
    const f = fakes();
    const session = createDeckSession(f.turntable, f.player, () => {});
    session.placeRecord(source);
    f.armArrives('down');
    f.log.length = 0;
    session.toggleArm();
    expect(f.log).toEqual(['pause', 'speed:33', 'arm:lifted']);
    session.toggleArm();
    f.armArrives('down');
    expect(f.log).toContain('play');
    expect(session.deck).toEqual({ phase: 'playing' });
  });

  it('parks the arm and stops the platter when the track ends', () => {
    const f = fakes();
    const session = createDeckSession(f.turntable, f.player, () => {});
    session.placeRecord(source);
    f.armArrives('down');
    f.playerSays({ type: 'ended' });
    expect(session.deck).toEqual({ phase: 'ended' });
    expect(f.log.slice(-2)).toEqual(['speed:0', 'arm:rest']);
  });

  it('shows player errors and parks the arm', () => {
    const f = fakes();
    const session = createDeckSession(f.turntable, f.player, () => {});
    session.placeRecord(source);
    f.playerSays({ type: 'error', message: 'Intégration refusée' });
    expect(session.deck).toEqual({ phase: 'error', message: 'Intégration refusée' });
    expect(f.log.slice(-2)).toEqual(['speed:0', 'arm:rest']);
  });

  it('stops the video and parks everything when the record is removed', () => {
    const f = fakes();
    const session = createDeckSession(f.turntable, f.player, () => {});
    session.placeRecord(source);
    f.armArrives('down');
    session.removeRecord();
    expect(session.deck).toEqual({ phase: 'empty' });
    expect(f.log.slice(-3)).toEqual(['stop', 'speed:0', 'arm:rest']);
  });

  it('lifts the arm when the player is paused from its own controls, and lowers it on resume', () => {
    const f = fakes();
    const session = createDeckSession(f.turntable, f.player, () => {});
    session.placeRecord(source);
    f.armArrives('down');
    f.log.length = 0;
    f.playerSays({ type: 'paused' });
    expect(session.deck).toEqual({ phase: 'paused' });
    expect(f.log).toContain('arm:lifted');
    f.playerSays({ type: 'playing' });
    expect(session.deck).toEqual({ phase: 'playing' });
    expect(f.log.at(-1)).toBe('arm:down');
  });

  it('ignores a late arm arrival or a playing event that no longer applies', () => {
    const f = fakes();
    const session = createDeckSession(f.turntable, f.player, () => {});
    session.placeRecord(source);
    session.removeRecord();
    f.log.length = 0;
    f.armArrives('down');
    f.playerSays({ type: 'ended' });
    expect(f.log).toEqual([]);
  });
});
