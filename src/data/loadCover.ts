import type { Album } from './collection';
import { coverUrl } from './cover';

/**
 * Returns a cached cover getter: loads the cover image once per album and resolves to a
 * generated fallback when the image is unavailable.
 */
export function createCoverLoader<T>(
  load: (url: string) => Promise<T>,
  fallback: (album: Album) => T,
): (album: Album) => Promise<T> {
  const cache = new Map<string, Promise<T>>();
  return (album) => {
    let cover = cache.get(album.id);
    if (!cover) {
      cover = load(coverUrl(album)).catch(() => fallback(album));
      cache.set(album.id, cover);
    }
    return cover;
  };
}
