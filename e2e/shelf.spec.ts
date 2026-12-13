import { expect, test } from '@playwright/test';

test('arrow keys browse the spines and caption the focused album', async ({ page }) => {
  await page.goto('/');
  const caption = page.getByTestId('caption');
  await expect(caption).toBeEmpty();

  await page.keyboard.press('ArrowRight');
  await expect(caption).toContainText('Miles Davis — Kind of Blue');
  await page.keyboard.press('ArrowRight');
  await expect(caption).toContainText('Daft Punk — Random Access Memories');
  await page.keyboard.press('ArrowLeft');
  await expect(caption).toContainText('Miles Davis');
  await page.keyboard.press('ArrowLeft');
  await expect(caption).toContainText('Miles Davis'); // stops at the first spine
});

test('hovering a spine focuses it', async ({ page }) => {
  await page.goto('/');
  const caption = page.getByTestId('caption');
  const { width, height } = page.viewportSize()!;
  // Sweep across the left compartment, where the spines stand.
  for (let x = width * 0.2; x < width * 0.55; x += 8) {
    await page.mouse.move(x, height * 0.5);
    if ((await caption.textContent()) !== '') break;
  }
  await expect(caption).toContainText('—');
});

test('shelf still works when covers cannot load', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/coverartarchive\.org|archive\.org/, (route) => route.abort());
  await page.goto('/');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('caption')).toContainText('Miles Davis');
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});
