export type YoutubeSource = { type: 'video' | 'playlist'; id: string };

export type Album = {
  id: string;
  artist: string;
  album: string;
  year: number;
  genre: string;
  /** MusicBrainz release-group ID, used to fetch the cover from Cover Art Archive. */
  mbid: string;
  youtube: YoutubeSource;
  /** Overrides the Cover Art Archive URL; must be https on an allowed host. */
  cover?: string;
  /** Spine and fallback cover tint, `#rrggbb`. */
  color?: string;
};

/** Hosts a `cover` URL may point to (every visitor's browser fetches it). */
export const COVER_HOSTS = ['coverartarchive.org', 'archive.org'];

const MAX_TEXT = 200;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const YOUTUBE_ID = { video: /^[A-Za-z0-9_-]{11}$/, playlist: /^[A-Za-z0-9_-]{10,64}$/ };
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const isText = (v: unknown): v is string =>
  typeof v === 'string' && v.trim() !== '' && v.length <= MAX_TEXT;
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function isAllowedCover(v: unknown): v is string {
  if (typeof v !== 'string') return false;
  try {
    const url = new URL(v);
    return (
      url.protocol === 'https:' &&
      COVER_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    );
  } catch {
    return false;
  }
}

/**
 * Validates raw collection data and returns albums rebuilt from the known fields only.
 * Throws one error listing every problem, prefixed with the album index.
 */
export function parseCollection(raw: unknown): Album[] {
  if (!Array.isArray(raw)) throw new Error('collection: expected an array of albums');

  const errors: string[] = [];
  const seen = new Set<string>();
  const albums: Album[] = [];

  raw.forEach((item: unknown, i) => {
    const fail = (field: string, why: string) => errors.push(`[${i}] ${field} ${why}`);
    if (!isObject(item)) return fail('album', 'must be an object');

    const { id, artist, album, genre, year, mbid, youtube, cover, color } = item;
    if (!isText(id)) fail('id', `must be a non-empty string of at most ${MAX_TEXT} characters`);
    else if (seen.has(id)) fail('id', `"${id}" is a duplicate`);
    else seen.add(id);
    if (!isText(artist))
      fail('artist', `must be a non-empty string of at most ${MAX_TEXT} characters`);
    if (!isText(album))
      fail('album', `must be a non-empty string of at most ${MAX_TEXT} characters`);
    if (!isText(genre))
      fail('genre', `must be a non-empty string of at most ${MAX_TEXT} characters`);
    if (typeof year !== 'number' || !Number.isInteger(year) || year < 1900 || year > 2100)
      fail('year', 'must be an integer between 1900 and 2100');
    if (typeof mbid !== 'string' || !UUID.test(mbid)) fail('mbid', 'must be a UUID');

    let source: YoutubeSource | undefined;
    if (!isObject(youtube)) fail('youtube', 'must be an object');
    else if (youtube.type !== 'video' && youtube.type !== 'playlist')
      fail('youtube.type', 'must be "video" or "playlist"');
    else if (typeof youtube.id !== 'string' || !YOUTUBE_ID[youtube.type].test(youtube.id))
      fail('youtube.id', `must be a YouTube ${youtube.type} ID`);
    else source = { type: youtube.type, id: youtube.id };

    if (cover !== undefined && !isAllowedCover(cover))
      fail('cover', `must be an https URL on ${COVER_HOSTS.join(' or ')}`);
    if (color !== undefined && !(typeof color === 'string' && HEX_COLOR.test(color)))
      fail('color', 'must be #rrggbb');

    if (errors.length === 0 && source) {
      albums.push({
        id: id as string,
        artist: artist as string,
        album: album as string,
        year: year as number,
        genre: genre as string,
        mbid: mbid as string,
        youtube: source,
        ...(cover !== undefined && { cover: cover as string }),
        ...(color !== undefined && { color: color as string }),
      });
    }
  });

  if (errors.length) throw new Error(`collection: invalid data\n${errors.join('\n')}`);
  return albums;
}

/** Startup variant: never throws, returns the albums or the validation error. */
export function loadCollection(raw: unknown): { albums: Album[]; error?: Error } {
  try {
    return { albums: parseCollection(raw) };
  } catch (error) {
    return { albums: [], error: error as Error };
  }
}
