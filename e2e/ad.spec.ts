import { expect, test } from '@playwright/test';
for (const width of [360, 390, 768, 1440]) test(`the advertisement fits ${width} and a click anywhere opens the site`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 }); await page.goto('/ad/');
  await expect(page.getByRole('heading', { name: 'بقي مكانٌ لك.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  await page.mouse.click(width / 2, 330); await expect(page).toHaveURL(/\/(#\/.*)?$/); await expect(page).not.toHaveURL(/\/ad\//);
  await expect(page.locator('header').first()).toBeVisible();
});
