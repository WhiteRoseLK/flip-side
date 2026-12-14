import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const fakeYoutube = readFileSync(new URL('./fake-youtube.js', import.meta.url), 'utf8');
const LANDING = 30_000;
const body = (page: Page, key: 'record' | 'deck') =>
  page.locator('body').getAttribute(`data-${key}`);
const caption = (page: Page) => page.getByTestId('caption');

/** A finger dragging horizontally across the screen (real touch events, via CDP). */
async function swipe(page: Page, fromX: number, toX: number, y: number) {
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
  await touch('touchStart', fromX);
  for (let i = 1; i <= 8; i++) await touch('touchMove', fromX + ((toX - fromX) * i) / 8);
  await touch('touchEnd');
}

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: fakeYoutube }),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});

test('shows touch help on a phone', async ({ page }) => {
  await expect(page.getByText('Glisse pour parcourir')).toBeVisible();
  await expect(page.getByText('← → ou survol')).toBeHidden();
});

test('swiping left browses to the next records, without taking one out', async ({ page }) => {
  const { width, height } = page.viewportSize()!;
  await swipe(page, width * 0.8, width * 0.2, height * 0.45);
  await expect(caption(page)).toContainText('—');
  const first = await caption(page).textContent();
  await swipe(page, width * 0.8, width * 0.4, height * 0.45);
  await expect(caption(page)).not.toHaveText(first!);
  expect(await body(page, 'record')).toBe('shelf');
});

test('tapping a spine takes the record out, Jouer plays it on a large enough screen', async ({
  page,
}) => {
  const { width, height } = page.viewportSize()!;
  for (let x = width * 0.15; x < width * 0.9; x += 12) {
    await page.touchscreen.tap(x, height * 0.45);
    if ((await body(page, 'record')) !== 'shelf') break;
  }
  await expect.poll(() => body(page, 'record')).toBe('open');

  const panel = page.getByTestId('record-panel');
  await expect(panel).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: /Jouer/ }).tap();
  await expect.poll(() => body(page, 'deck'), { timeout: LANDING }).toBe('playing');

  // The camera settles on the turntable; YouTube requires a player at least 200 px tall.
  await page.waitForTimeout(1500);
  const box = await page.locator('.screen iframe').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(200);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(width);
  // Taps reach the player directly.
  const center = { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName, center)).toBe(
    'IFRAME',
  );

  await page.getByRole('button', { name: /Lever le bras/ }).tap();
  await expect.poll(() => body(page, 'deck')).toBe('paused');
  await page.getByRole('button', { name: /Ranger/ }).tap();
  await expect.poll(() => body(page, 'record'), { timeout: LANDING }).toBe('shelf');
});

test('turning the phone while a record plays keeps the player at least 200 px tall', async ({
  page,
}) => {
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width * 0.3, height * 0.45);
  await expect.poll(() => body(page, 'record')).toBe('open');
  await page.getByRole('button', { name: /Jouer/ }).tap();
  await expect.poll(() => body(page, 'deck'), { timeout: LANDING }).toBe('playing');

  await page.setViewportSize({ width: height, height: width }); // landscape
  await page.waitForTimeout(2500); // the camera glides to its new framing
  const box = await page.locator('.screen iframe').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(200);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(width);
  await expect(page.getByRole('button', { name: /Ranger/ })).toBeInViewport();
});
