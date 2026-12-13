import { describe, expect, it } from 'vitest';
import raw from './collection.json';
import { loadCollection, parseCollection } from './collection';

const valid = {
  id: 'portishead-dummy',
  artist: 'Portishead',
  album: 'Dummy',
  year: 1994,
  genre: 'Trip-hop',
  mbid: '48140466-cff6-3222-bd55-63c27e43190d',
  youtube: { type: 'playlist', id: 'OLAK5uy_ml6FroEsQ8i3oiTjJNgpTbb-DzmOtxFvU' },
  color: '#7a1f2b',
};

describe('parseCollection', () => {
  it('accepts the bundled collection', () => {
    expect(parseCollection(raw).length).toBeGreaterThan(0);
  });

  it('keeps only known fields', () => {
    const [album] = parseCollection([{ ...valid, colour: '#000000' }]);
    expect(album).not.toHaveProperty('colour');
    expect(album).toEqual(valid);
  });

  it('returns typed albums', () => {
    const [album] = parseCollection([valid]);
    expect(album.youtube).toEqual({ type: 'playlist', id: valid.youtube.id });
    expect(album.year).toBe(1994);
  });

  it('accepts a cover on an allowed host', () => {
    const cover = 'https://archive.org/download/x/front.jpg';
    expect(parseCollection([{ ...valid, cover }])[0].cover).toBe(cover);
  });

  it('accepts an album without optional cover and color', () => {
    const noColor: Partial<typeof valid> = { ...valid };
    delete noColor.color;
    expect(parseCollection([noColor])[0].color).toBeUndefined();
  });

  it('rejects a non-array', () => {
    expect(() => parseCollection({})).toThrow(/array/);
  });

  it.each([
    ['missing artist', { ...valid, artist: '' }, /\[0\] artist/],
    ['non-object album', 'Dummy', /\[0\] album must be an object/],
    ['too long artist', { ...valid, artist: 'x'.repeat(201) }, /\[0\] artist/],
    ['non-integer year', { ...valid, year: 1994.5 }, /\[0\] year/],
    ['year before 1900', { ...valid, year: 1899 }, /\[0\] year/],
    ['year after 2100', { ...valid, year: 2101 }, /\[0\] year/],
    ['missing youtube', { ...valid, youtube: undefined }, /\[0\] youtube must/],
    [
      'video id of wrong length',
      { ...valid, youtube: { type: 'video', id: 'abc' } },
      /\[0\] youtube\.id/,
    ],
    ['bad mbid', { ...valid, mbid: 'nope' }, /\[0\] mbid/],
    [
      'bad youtube type',
      { ...valid, youtube: { type: 'channel', id: 'x' } },
      /\[0\] youtube\.type/,
    ],
    ['bad youtube id', { ...valid, youtube: { type: 'video', id: 'a b<' } }, /\[0\] youtube\.id/],
    ['non-https cover', { ...valid, cover: 'http://coverartarchive.org/a.jpg' }, /\[0\] cover/],
    ['cover on another host', { ...valid, cover: 'https://example.com/a.jpg' }, /\[0\] cover/],
    [
      'cover on a look-alike host',
      { ...valid, cover: 'https://evilarchive.org/a.jpg' },
      /\[0\] cover/,
    ],
    ['bad color', { ...valid, color: 'red' }, /\[0\] color/],
  ])('rejects %s', (_name, album, error) => {
    expect(() => parseCollection([album])).toThrow(error);
  });

  it('rejects duplicate ids', () => {
    expect(() => parseCollection([valid, valid])).toThrow(/\[1\] id .*duplicate/);
  });
});

describe('loadCollection', () => {
  it('returns the albums when the data is valid', () => {
    expect(loadCollection([valid])).toEqual({ albums: [valid] });
  });

  it('returns no albums and the error when the data is invalid', () => {
    const { albums, error } = loadCollection([{ ...valid, year: 'soon' }]);
    expect(albums).toEqual([]);
    expect(error?.message).toMatch(/\[0\] year/);
  });
});
