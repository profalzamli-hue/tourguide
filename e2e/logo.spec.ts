import { expect, test } from '@playwright/test';
const arrow = (p: import('@playwright/test').Page) => p.locator('header svg[viewBox="0 0 1475 314"] path').first();
test('the compass arrow flies once and the logo comes to rest exactly as approved', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.goto('/#/ar');
  await expect(arrow(page)).toHaveAttribute('transform', /rotate/); await expect(arrow(page)).not.toHaveAttribute('transform', /./, { timeout: 6000 });
  await page.goto('/#/ar/search'); await page.waitForTimeout(900); await expect(arrow(page)).not.toHaveAttribute('transform', /./);
});
test('with reduced motion the arrow stays home', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/#/ar'); await arrow(page).waitFor({ state: 'attached' }); await page.waitForTimeout(1000); await expect(arrow(page)).not.toHaveAttribute('transform', /./);
});
