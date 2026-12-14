import type { YoutubeSource } from '../data/collection';

/** The parts of the YouTube IFrame API this app uses. */
export type YTNamespace = {
  PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
  Player: new (
    element: HTMLElement,
    options: {
      host: string;
      width: string;
      height: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady: () => void;
        onStateChange: (event: { data: number }) => void;
        onError: (event: { data: number }) => void;
      };
    },
  ) => YTPlayer;
};

type YTPlayer = {
  cueVideoById: (id: string) => void;
  cuePlaylist: (options: { list: string; listType: 'playlist' }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
};

export type PlayerEvent =
  { type: 'playing' | 'paused' | 'ended' } | { type: 'error'; message: string };

export type YoutubePlayer = {
  /** Loads a video or playlist without playing it, so it is buffered when the arm lands. */
  cue: (source: YoutubeSource) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  onEvent: (fn: (event: PlayerEvent) => void) => void;
};

/** The IFrame API script, and the path its own widget script is loaded from. */
export const YOUTUBE_API_URL = 'https://www.youtube.com/iframe_api';
export const YOUTUBE_WIDGET_PATH = 'https://www.youtube.com/s/player/';
/** Privacy-enhanced host serving the player iframe. */
export const YOUTUBE_PLAYER_HOST = 'https://www.youtube-nocookie.com';

/** Human message for a YouTube player error code. */
export function errorMessage(code: number): string {
  switch (code) {
    case 2:
      return 'Identifiant de vidéo invalide.';
    case 5:
      return 'Ce navigateur ne peut pas lire cette vidéo.';
    case 100:
      return 'Vidéo introuvable ou privée.';
    case 101:
    case 150:
      return "L'éditeur ne permet pas d'intégrer cette vidéo ailleurs que sur YouTube.";
    default:
      return 'La lecture a échoué.';
  }
}

/** Loads the IFrame API script once and resolves with the `YT` namespace. */
export function loadYoutubeApi(): Promise<YTNamespace> {
  const w = window as unknown as {
    YT?: YTNamespace & { loaded?: number };
    onYouTubeIframeAPIReady?: () => void;
  };
  if (w.YT?.Player) return Promise.resolve(w.YT);
  return new Promise((resolve, reject) => {
    w.onYouTubeIframeAPIReady = () => resolve(w.YT!);
    const script = document.createElement('script');
    script.src = YOUTUBE_API_URL;
    script.onerror = () => reject(new Error('YouTube IFrame API unavailable'));
    document.head.append(script);
  });
}

/**
 * Thin wrapper over the YouTube IFrame API: one iframe, created on first use inside `element`,
 * on the privacy-enhanced host. Commands sent before the player is ready are queued.
 */
export function createYoutubePlayer(
  element: HTMLElement,
  loadApi: () => Promise<YTNamespace> = loadYoutubeApi,
): YoutubePlayer {
  const listeners: ((event: PlayerEvent) => void)[] = [];
  const emit = (event: PlayerEvent) => listeners.forEach((fn) => fn(event));
  let player: YTPlayer | null = null;
  let ready = false;
  let creating = false;
  const queue: ((p: YTPlayer) => void)[] = [];

  /** Runs `command` now, or once the player is ready; only loading a record creates the player. */
  const run = (command: (p: YTPlayer) => void, create = false) => {
    if (player && ready) return command(player);
    if (!creating && !create) return; // Nothing loaded (or the API failed): nothing to control.
    queue.push(command);
    if (creating) return;
    creating = true;
    loadApi().then(
      (YT) => {
        const states: Record<number, PlayerEvent['type']> = {
          [YT.PlayerState.PLAYING]: 'playing',
          [YT.PlayerState.PAUSED]: 'paused',
          [YT.PlayerState.ENDED]: 'ended',
        };
        player = new YT.Player(element, {
          host: YOUTUBE_PLAYER_HOST,
          width: '100%',
          height: '100%',
          // `origin` lets the player check who it talks to over postMessage.
          playerVars: { playsinline: 1, rel: 0, iv_load_policy: 3, origin: window.location.origin },
          events: {
            onReady: () => {
              ready = true;
              queue.splice(0).forEach((c) => c(player!));
            },
            onStateChange: ({ data }) => {
              const type = states[data];
              if (type === 'playing' || type === 'paused' || type === 'ended') emit({ type });
            },
            onError: ({ data }) => emit({ type: 'error', message: errorMessage(data) }),
          },
        });
      },
      () => {
        creating = false;
        queue.length = 0;
        emit({ type: 'error', message: 'Impossible de joindre YouTube.' });
      },
    );
  };

  return {
    cue: (source) =>
      run(
        (p) =>
          source.type === 'video'
            ? p.cueVideoById(source.id)
            : p.cuePlaylist({ list: source.id, listType: 'playlist' }),
        true,
      ),
    play: () => run((p) => p.playVideo()),
    pause: () => run((p) => p.pauseVideo()),
    stop: () => run((p) => p.stopVideo()),
    onEvent: (fn) => listeners.push(fn),
  };
}
