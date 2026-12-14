// Stand-in for https://www.youtube.com/iframe_api in e2e tests: same surface as the parts of the
// IFrame API the app uses, with hooks (window.__yt) to drive and inspect it.
(() => {
  const calls = [];
  let handlers = {};
  window.__yt = {
    calls,
    end: () => handlers.onStateChange({ data: 0 }),
    fail: (code) => handlers.onError({ data: code }),
    // As if paused from the player's own controls or a media key.
    pauseFromPlayer: () => handlers.onStateChange({ data: 2 }),
  };
  window.YT = {
    PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
    Player: function (element, options) {
      handlers = options.events;
      const frame = document.createElement('iframe');
      frame.title = 'fake YouTube player';
      frame.style.width = frame.style.height = '100%';
      element.replaceWith(frame);
      calls.push(`create:${options.host}`);
      setTimeout(() => handlers.onReady(), 50);
      const log = (name, fire) => (arg) => {
        calls.push(
          arg === undefined ? name : `${name}:${typeof arg === 'string' ? arg : arg.list}`,
        );
        if (fire !== undefined)
          setTimeout(() => {
            window.__yt.state = fire;
            handlers.onStateChange({ data: fire });
          }, 20);
      };
      return {
        cueVideoById: log('cueVideo'),
        cuePlaylist: log('cuePlaylist'),
        playVideo: log('play', 1),
        pauseVideo: log('pause', 2),
        stopVideo: log('stop'),
      };
    },
  };
  setTimeout(() => window.onYouTubeIframeAPIReady?.(), 0);
})();
