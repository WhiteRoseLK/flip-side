import type { Album } from './collection';

export type CoverSize = 250 | 500;

/** Cover image URL: explicit `cover`, else the Cover Art Archive front for the release group. */
export function coverUrl(album: Album, size: CoverSize = 500): string {
  return album.cover ?? `https://coverartarchive.org/release-group/${album.mbid}/front-${size}`;
}

/** Album tint: its `color`, else a muted hue derived from its id. */
export function fallbackColor(album: Album): string {
  if (album.color) return album.color;
  let hash = 0;
  for (const ch of album.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return `hsl(${hash % 360}, 35%, 35%)`;
}

/** Text colour that stays readable on `tint`: dark on light tints, cream otherwise. */
export function inkFor(tint: string): string {
  const m = /^#(..)(..)(..)$/.exec(tint);
  if (!m) return '#f1e4cf';
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1a120c' : '#f1e4cf';
}

/** Paints a plain cover (flat tint, album and artist) for when the image can't load. */
export function drawFallbackCover(ctx: CanvasRenderingContext2D, album: Album): void {
  const { width, height } = ctx.canvas;
  const tint = fallbackColor(album);
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = inkFor(tint);
  ctx.textAlign = 'center';
  ctx.font = `bold ${Math.round(width / 12)}px Georgia, serif`;
  ctx.fillText(album.album, width / 2, height * 0.45, width * 0.85);
  ctx.font = `${Math.round(width / 18)}px Georgia, serif`;
  ctx.fillText(album.artist, width / 2, height * 0.58, width * 0.85);
}
