import { expect, test, type Page } from '@playwright/test';

const recordState = (page: Page) => page.locator('body').getAttribute('data-record');

test.beforeEach(async ({ page }) => {
  // Short animations keep the test fast; the full-length motion is checked by hand (GIF).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
});

test('Enter takes the focused record out, Escape puts it back', async ({ page }) => {
  const panel = page.getByTestId('record-panel');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');

  await expect.poll(() => recordState(page)).toBe('open');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Daft Punk');
  await expect(panel).toContainText('Random Access Memories');
  await expect(panel).toContainText('2013 · Électronique');

  // Browsing is paused while a record is out.
  await page.keyboard.press('ArrowRight');
  await expect(panel).toContainText('Daft Punk');

  await page.keyboard.press('Escape');
  await expect.poll(() => recordState(page)).toBe('shelf');
  await expect(panel).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('caption')).toContainText('Fleetwood Mac');
});

test('clicking a spine takes it out and the button puts it back', async ({ page }) => {
  const { width, height } = page.viewportSize()!;
  for (let x = width * 0.2; x < width * 0.55; x += 8) {
    await page.mouse.move(x, height * 0.5);
    if ((await page.getByTestId('caption').textContent()) !== '') break;
  }
  await page.mouse.down();
  await page.mouse.up();

  await expect.poll(() => recordState(page)).toBe('open');
  await page.getByRole('button', { name: /Ranger/ }).click();
  await expect.poll(() => recordState(page)).toBe('shelf');
});

test('Escape during the pick sends the record straight back', async ({ page }) => {
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect.poll(() => recordState(page)).toBe('picked');
  await page.keyboard.press('Escape');
  await expect.poll(() => recordState(page)).toBe('shelf');
  await expect(page.getByTestId('record-panel')).toBeHidden();
  await expect(page.getByTestId('caption')).toBeVisible();
});

test('announces the record in hand to screen readers', async ({ page }) => {
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('record-status')).toHaveText(
    'Disque sorti : Miles Davis, Kind of Blue',
  );
});
