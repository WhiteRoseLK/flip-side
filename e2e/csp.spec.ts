import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const fakeYoutube = readFileSync(new URL('./fake-youtube.js', import.meta.url), 'utf8');

test.describe.configure({ timeout: 90_000 });

test('the built site ships a Content-Security-Policy and nothing breaks it (#9)', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const violations: string[] = [];
    (window as unknown as { __csp: string[] }).__csp = violations;
    document.addEventListener('securitypolicyviolation', (e) =>
      violations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: fakeYoutube }),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const policy = await page
    .locator('meta[http-equiv="Content-Security-Policy"]')
    .getAttribute('content');
  expect(policy).toContain("default-src 'self'");

  // Browse, take a record out (its cover loads from Cover Art Archive), play it.
  const coverLoaded = page.waitForResponse(
    (r) => /archive\.org\//.test(r.url()) && r.status() === 200,
    { timeout: 60_000 },
  );
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.locator('body').getAttribute('data-record')).toBe('open');
  await page.keyboard.press('Enter');
  await expect
    .poll(() => page.locator('body').getAttribute('data-deck'), { timeout: 30_000 })
    .toBe('playing');
  // Make sure the cover really came in (after its redirects) before checking.
  await coverLoaded;

  expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
});
