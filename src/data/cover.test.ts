import { describe, expect, it } from 'vitest';
import type { Album } from './collection';
import { coverUrl, drawFallbackCover, fallbackColor, inkFor } from './cover';

const album: Album = {
  id: 'air-moon-safari',
  artist: 'Air',
  album: 'Moon Safari',
  year: 1998,
  genre: 'Électronique',
  mbid: 'b0bf2b77-b8cf-32f6-8893-9741d757b400',
  youtube: { type: 'playlist', id: 'OLAK5uy_muokP2ArFXF_yuj0Qnh_5_QmfFMpwqFj4' },
};

describe('coverUrl', () => {
  it('derives a Cover Art Archive URL from the release-group MBID', () => {
    expect(coverUrl(album)).toBe(
      'https://coverartarchive.org/release-group/b0bf2b77-b8cf-32f6-8893-9741d757b400/front-500',
    );
    expect(coverUrl(album, 250)).toMatch(/front-250$/);
  });

  it('prefers an explicit cover', () => {
    const cover = 'https://archive.org/download/x/front.jpg';
    expect(coverUrl({ ...album, cover })).toBe(cover);
  });
});

describe('fallbackColor', () => {
  it('uses the album color when set', () => {
    expect(fallbackColor({ ...album, color: '#123456' })).toBe('#123456');
  });

  it('is stable per album otherwise', () => {
    expect(fallbackColor(album)).toBe(fallbackColor({ ...album }));
    expect(fallbackColor(album)).not.toBe(fallbackColor({ ...album, id: 'other' }));
  });
});

describe('inkFor', () => {
  it('writes dark on light tints and cream on dark ones', () => {
    expect(inkFor('#e8e0cf')).toBe('#1a120c');
    expect(inkFor('#1f3a5f')).toBe('#f1e4cf');
    expect(inkFor('hsl(10, 35%, 35%)')).toBe('#f1e4cf');
  });
});

describe('drawFallbackCover', () => {
  it('paints a flat color and writes the album and artist', () => {
    const calls: string[] = [];
    const ctx = {
      canvas: { width: 512, height: 512 },
      set fillStyle(v: string) {
        calls.push(`fill:${v}`);
      },
      set font(_v: string) {},
      set textAlign(_v: string) {},
      fillRect: () => calls.push('rect'),
      fillText: (t: string, _x: number, _y: number, maxWidth?: number) =>
        calls.push(`text:${t}:${maxWidth}`),
    };
    drawFallbackCover(ctx as unknown as CanvasRenderingContext2D, { ...album, color: '#123456' });
    expect(calls).toContain('fill:#123456');
    expect(calls).toContain('rect');
    // Text is capped to the canvas so long titles shrink instead of overflowing.
    expect(calls).toContain(`text:Moon Safari:${512 * 0.85}`);
    expect(calls).toContain(`text:Air:${512 * 0.85}`);
  });
});
