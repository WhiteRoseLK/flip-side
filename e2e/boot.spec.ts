import { expect, test } from '@playwright/test';

test('page boots with a canvas and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  await expect(page).toHaveTitle('Flip Side');
  await expect(page.locator('canvas')).toBeVisible();
  expect(errors).toEqual([]);
});
