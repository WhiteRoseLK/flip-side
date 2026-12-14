import { COVER_HOSTS } from '../data/collection.ts';
import { YOUTUBE_API_URL, YOUTUBE_PLAYER_HOST, YOUTUBE_WIDGET_PATH } from '../player/youtube.ts';

/**
 * Content-Security-Policy of the built site. Only what the app really loads is allowed:
 * its own files, cover images from the Cover Art Archive hosts, and YouTube (the IFrame API
 * script, the widget script it loads, and the privacy-enhanced player frame). No inline
 * script, no eval.
 */
export function contentSecurityPolicy(): string {
  const coverHosts = COVER_HOSTS.flatMap((host) => [`https://${host}`, `https://*.${host}`]);
  return [
    "default-src 'self'",
    // Exact script paths rather than the whole of youtube.com, which hosts endpoints known to
    // be usable to get around a host-wide allowance.
    `script-src 'self' ${YOUTUBE_API_URL} ${YOUTUBE_WIDGET_PATH}`,
    `frame-src ${YOUTUBE_PLAYER_HOST}`,
    // data: for the film grain drawn as an inline SVG in the stylesheet.
    `img-src 'self' data: ${coverHosts.join(' ')}`,
    "style-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}
