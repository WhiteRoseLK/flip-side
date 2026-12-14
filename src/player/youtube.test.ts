import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createYoutubePlayer, errorMessage, type YTNamespace } from './youtube';

type Handlers = {
  onReady?: () => void;
  onStateChange?: (e: { data: number }) => void;
  onError?: (e: { data: number }) => void;
};

/** Minimal stand-in for the YouTube IFrame API. */
function mockYT() {
  const calls: string[] = [];
  let handlers: Handlers = {};
  let options: Record<string, unknown> = {};
  const YT = {
    PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
    Player: vi.fn(function (_el: HTMLElement, opts: Record<string, unknown>) {
      options = opts;
      handlers = opts.events as Handlers;
      return {
        cueVideoById: (id: string) => calls.push(`cueVideo:${id}`),
        cuePlaylist: (o: { list: string }) => calls.push(`cuePlaylist:${o.list}`),
        playVideo: () => calls.push('play'),
        pauseVideo: () => calls.push('pause'),
        stopVideo: () => calls.push('stop'),
        destroy: () => calls.push('destroy'),
      };
    }),
  };
  return {
    YT: YT as unknown as YTNamespace,
    calls,
    handlers: () => handlers,
    options: () => options,
  };
}

const el = {} as HTMLElement;

describe('youtube player wrapper', () => {
  let yt: ReturnType<typeof mockYT>;
  beforeEach(() => {
    yt = mockYT();
    vi.stubGlobal('window', { location: { origin: 'https://flip.example' } });
  });

  it('uses the privacy-enhanced host and inline playback', async () => {
    const player = createYoutubePlayer(el, async () => yt.YT);
    player.cue({ type: 'video', id: 'dQw4w9WgXcQ' });
    await vi.waitFor(() => expect(yt.YT.Player).toHaveBeenCalled());
    expect(yt.options().host).toBe('https://www.youtube-nocookie.com');
    expect(yt.options().playerVars).toMatchObject({ playsinline: 1, rel: 0 });
  });

  it('queues commands until the player is ready', async () => {
    const player = createYoutubePlayer(el, async () => yt.YT);
    player.cue({ type: 'playlist', id: 'OLAK5uy_abcdefghij' });
    player.play();
    await vi.waitFor(() => expect(yt.YT.Player).toHaveBeenCalled());
    expect(yt.calls).toEqual([]);
    yt.handlers().onReady!();
    expect(yt.calls).toEqual(['cuePlaylist:OLAK5uy_abcdefghij', 'play']);
  });

  it('runs commands straight away once ready', async () => {
    const player = createYoutubePlayer(el, async () => yt.YT);
    player.cue({ type: 'video', id: 'dQw4w9WgXcQ' });
    await vi.waitFor(() => expect(yt.YT.Player).toHaveBeenCalled());
    yt.handlers().onReady!();
    player.pause();
    player.play();
    player.stop();
    expect(yt.calls).toEqual(['cueVideo:dQw4w9WgXcQ', 'pause', 'play', 'stop']);
  });

  it('creates the iframe only once', async () => {
    const player = createYoutubePlayer(el, async () => yt.YT);
    player.cue({ type: 'video', id: 'dQw4w9WgXcQ' });
    player.cue({ type: 'video', id: 'aaaaaaaaaaa' });
    await vi.waitFor(() => expect(yt.YT.Player).toHaveBeenCalledTimes(1));
  });

  it('reports playing, paused, ended and errors', async () => {
    const events: string[] = [];
    const player = createYoutubePlayer(el, async () => yt.YT);
    player.onEvent((e) => events.push(e.type === 'error' ? `error:${e.message}` : e.type));
    player.cue({ type: 'video', id: 'dQw4w9WgXcQ' });
    await vi.waitFor(() => expect(yt.YT.Player).toHaveBeenCalled());
    const { onStateChange, onError } = yt.handlers();
    onStateChange!({ data: 1 });
    onStateChange!({ data: 3 });
    onStateChange!({ data: 2 });
    onStateChange!({ data: 0 });
    onError!({ data: 150 });
    expect(events).toEqual(['playing', 'paused', 'ended', `error:${errorMessage(150)}`]);
  });

  it('does not try to load YouTube just to stop or pause', async () => {
    const load = vi.fn(async () => yt.YT);
    const player = createYoutubePlayer(el, load);
    player.stop();
    player.pause();
    expect(load).not.toHaveBeenCalled();
  });

  it('passes its origin to the player', async () => {
    const player = createYoutubePlayer(el, async () => yt.YT);
    player.cue({ type: 'video', id: 'dQw4w9WgXcQ' });
    await vi.waitFor(() => expect(yt.YT.Player).toHaveBeenCalled());
    expect(yt.options().playerVars).toMatchObject({ origin: 'https://flip.example' });
  });

  it('reports an error when the API cannot load', async () => {
    const events: string[] = [];
    const player = createYoutubePlayer(el, () => Promise.reject(new Error('blocked')));
    player.onEvent((e) => events.push(e.type));
    player.cue({ type: 'video', id: 'dQw4w9WgXcQ' });
    await vi.waitFor(() => expect(events).toEqual(['error']));
    player.stop(); // putting the record back after the failure does not retry
    await new Promise((r) => setTimeout(r, 0));
    expect(events).toEqual(['error']);
  });
});

describe('errorMessage', () => {
  it('explains videos that cannot be embedded', () => {
    expect(errorMessage(101)).toMatch(/intégr/);
    expect(errorMessage(150)).toBe(errorMessage(101));
  });

  it('has a message for unknown codes', () => {
    expect(errorMessage(999)).toMatch(/lecture/i);
  });
});
