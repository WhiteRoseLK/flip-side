import { describe, expect, it, vi } from 'vitest';
import type { Album } from './collection';
import { createCoverLoader } from './loadCover';

const album: Album = {
  id: 'portishead-dummy',
  artist: 'Portishead',
  album: 'Dummy',
  year: 1994,
  genre: 'Trip-hop',
  mbid: '48140466-cff6-3222-bd55-63c27e43190d',
  youtube: { type: 'playlist', id: 'OLAK5uy_ml6FroEsQ8i3oiTjJNgpTbb-DzmOtxFvU' },
};

describe('createCoverLoader', () => {
  it('loads the Cover Art Archive image', async () => {
    const load = vi.fn(async (url: string) => `image:${url}`);
    const get = createCoverLoader(load, () => 'fallback');
    expect(await get(album)).toBe(
      `image:https://coverartarchive.org/release-group/${album.mbid}/front-500`,
    );
  });

  it('falls back to a generated cover when the image fails', async () => {
    const get = createCoverLoader(
      async () => {
        throw new Error('404');
      },
      (a) => `fallback:${a.id}`,
    );
    expect(await get(album)).toBe('fallback:portishead-dummy');
  });

  it('loads each album only once', async () => {
    const load = vi.fn(async () => 'image');
    const get = createCoverLoader(load, () => 'fallback');
    await Promise.all([get(album), get(album)]);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
