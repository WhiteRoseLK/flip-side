import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// Software rendering in CI is slow and the arm moves frame by frame: leave it time to land.
const LANDING = 30_000;

const fakeYoutube = readFileSync(new URL('./fake-youtube.js', import.meta.url), 'utf8');
const body = (page: Page, key: 'record' | 'deck') =>
  page.locator('body').getAttribute(`data-${key}`);
const ytCalls = (page: Page) =>
  page.evaluate(() => (window as unknown as { __yt?: { calls: string[] } }).__yt?.calls ?? []);

/** The arm is down and the (fake) player has really been asked to play. */
async function untilPlaying(page: Page) {
  await expect.poll(() => body(page, 'deck'), { timeout: LANDING }).toBe('playing');
  await expect.poll(async () => (await ytCalls(page)).at(-1), { timeout: LANDING }).toBe('play');
}

test.describe.configure({ timeout: 90_000 });

test.beforeEach(async ({ page }) => {
  await page.route('https://www.youtube.com/iframe_api', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: fakeYoutube }),
  );
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});

async function playFirstRecord(page: Page) {
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect.poll(() => body(page, 'record')).toBe('open');
  await page.keyboard.press('Enter');
  await expect.poll(() => body(page, 'record'), { timeout: LANDING }).toBe('onDeck');
}

test('plays a record: sleeve opens, vinyl on the platter, arm down, music starts', async ({
  page,
}) => {
  await expect(page.getByTestId('screen-message')).toHaveText('Pose un disque sur la platine');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect.poll(() => body(page, 'record')).toBe('open');
  await page.keyboard.press('Enter');
  // The invitation goes away as soon as the vinyl heads for the platter.
  await expect.poll(() => body(page, 'record')).toBe('placing');
  await expect(page.getByTestId('screen-message')).toBeHidden();
  await expect.poll(() => body(page, 'record'), { timeout: LANDING }).toBe('onDeck');

  await expect(page.getByRole('button', { name: /Lever le bras/ })).toBeDisabled(); // landing
  await untilPlaying(page);
  await expect(page.getByRole('button', { name: /Lever le bras/ })).toBeEnabled();
  expect(await ytCalls(page)).toEqual([
    'create:https://www.youtube-nocookie.com',
    'cuePlaylist:OLAK5uy_kQdrECE-ozwNQzDlLQT2vsgVQp8DfHElE',
    'play',
  ]);
  await expect(page.getByTestId('screen-message')).toBeHidden();
  await expect(page.getByTestId('deck-status')).toHaveText('Lecture');
});

test('the player on the screen is at least 200 px tall, as YouTube requires', async ({ page }) => {
  await playFirstRecord(page);
  await untilPlaying(page);
  // Let the camera settle on the turntable.
  await page.waitForTimeout(2500);
  const box = await page.locator('.screen iframe').boundingBox();
  expect(box!.height).toBeGreaterThanOrEqual(200);
  expect(box!.width).toBeGreaterThanOrEqual(200);
  // Its own controls can be clicked: over the screen, the iframe is what the pointer reaches.
  const center = { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
  await page.mouse.move(center.x, center.y);
  const reached = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.tagName,
    center,
  );
  expect(reached).toBe('IFRAME');
});

test('pausing from the player itself lifts the arm', async ({ page }) => {
  await playFirstRecord(page);
  await untilPlaying(page);
  await page.evaluate(() =>
    (window as unknown as { __yt: { pauseFromPlayer: () => void } }).__yt.pauseFromPlayer(),
  );
  await expect.poll(() => body(page, 'deck')).toBe('paused');
  await expect(page.getByRole('button', { name: /Poser le bras/ })).toBeEnabled();
});

test('lifting the arm pauses, lowering it plays again', async ({ page }) => {
  await playFirstRecord(page);
  await untilPlaying(page);

  await page.keyboard.press(' ');
  await expect.poll(() => body(page, 'deck')).toBe('paused');
  expect((await ytCalls(page)).at(-1)).toBe('pause');

  await page.getByRole('button', { name: /Poser le bras/ }).click();
  await untilPlaying(page);
});

test('the arm returns at the end and the record can be put back', async ({ page }) => {
  await playFirstRecord(page);
  await untilPlaying(page);

  await page.evaluate(() => (window as unknown as { __yt: { end: () => void } }).__yt.end());
  await expect.poll(() => body(page, 'deck')).toBe('ended');
  await expect(page.getByTestId('deck-status')).toHaveText('Fin du disque');

  await page.keyboard.press('Escape');
  await expect.poll(() => body(page, 'deck')).toBe('empty');
  await expect.poll(() => body(page, 'record'), { timeout: LANDING }).toBe('shelf');
  expect((await ytCalls(page)).at(-1)).toBe('stop');
  await expect(page.getByTestId('screen-message')).toHaveText('Pose un disque sur la platine');
});

test('shows on the screen why a video cannot play', async ({ page }) => {
  await playFirstRecord(page);
  // The player is created once the record lands; wait for it before making it fail.
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __yt?: unknown }).__yt !== undefined))
    .toBe(true);
  await page.evaluate(() =>
    (window as unknown as { __yt: { fail: (c: number) => void } }).__yt.fail(150),
  );
  await expect.poll(() => body(page, 'deck')).toBe('error');
  await expect(page.getByTestId('screen-message')).toContainText('intégrer');
  await expect(page.getByTestId('deck-status')).toContainText('intégrer');
});
