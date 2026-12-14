import { expect, test } from '@playwright/test';
import collection from '../src/data/collection.json' with { type: 'json' };
import { parseCollection } from '../src/data/collection';
import { coverUrl } from '../src/data/cover';

// 1×1 PNG: stands in for the real covers, so the test does not depend on the archive.
const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

// The archive takes seconds per cover (two redirects): fetching a cover only once its record is
// focused left the sleeve blank when it came out. Every cover must be on its way at startup.
test('every cover is requested at startup, before any record is focused', async ({ page }) => {
  const urls = parseCollection(collection).map((album) => coverUrl(album));
  const requested = new Set<string>();
  await page.route(/coverartarchive\.org|archive\.org/, (route) => {
    requested.add(route.request().url());
    return route.fulfill({
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: PIXEL,
    });
  });
  await page.goto('/');
  await expect.poll(() => [...requested].sort()).toEqual([...urls].sort());
  await expect(page.getByTestId('caption')).toHaveText('');
});
