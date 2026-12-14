import { expect, test } from '@playwright/test';
import collection from '../src/data/collection.json' with { type: 'json' };
import { parseCollection } from '../src/data/collection';
import { coverUrl } from '../src/data/cover';

// Hits Cover Art Archive for real: checks every cover loads with CORS, as a WebGL texture needs,
// and that the site's Content-Security-Policy lets them all through (redirects included).
test('every cover loads cross-origin in the browser', async ({ page }) => {
  const urls = parseCollection(collection).map((album) => coverUrl(album));
  await page.addInitScript(() => {
    const violations: string[] = [];
    (window as unknown as { __csp: string[] }).__csp = violations;
    document.addEventListener('securitypolicyviolation', (e) =>
      violations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await page.goto('/');
  const results = await page.evaluate(
    (list) =>
      Promise.all(
        list.map(
          (url) =>
            new Promise<string>((resolve) => {
              const img = new Image();
              img.crossOrigin = 'anonymous';
              img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = canvas.height = 1;
                const ctx = canvas.getContext('2d')!;
                ctx.drawImage(img, 0, 0, 1, 1);
                try {
                  ctx.getImageData(0, 0, 1, 1);
                  resolve('ok');
                } catch {
                  resolve(`tainted: ${url}`);
                }
              };
              img.onerror = () => resolve(`error: ${url}`);
              img.src = url;
            }),
        ),
      ),
    urls,
  );
  expect(results).toEqual(urls.map(() => 'ok'));
  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
});
