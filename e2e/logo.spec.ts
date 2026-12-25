import { expect, test } from '@playwright/test';
const arrow = (p: import('@playwright/test').Page) => p.locator('header svg[viewBox="0 0 1475 314"] path').first();
test('opening: the logo waits on glass, its arrow flies, and it takes its seat in the header', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.goto('/#/ar'); const seat = page.locator('[data-seat] svg');
  await expect(page.locator('.opening-mark path').first()).toHaveAttribute('transform', /rotate/); await expect(seat).toHaveCSS('opacity', '0');
  await expect(page.locator('.opening')).toHaveCount(0, { timeout: 5000 }); await expect(seat).toHaveCSS('opacity', '1'); await expect(arrow(page)).not.toHaveAttribute('transform', /./);
});
test('the arrow flies again on every page and when the logo is pointed at; a touch ends the opening', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' }); await page.goto('/#/ar'); await page.locator('.opening').waitFor(); await page.mouse.click(300, 500); await expect(page.locator('.opening')).toHaveCount(0, { timeout: 400 });
  for (const act of [() => page.goto('/#/ar/shop'), () => page.goto('/#/ar/studio'), async () => { await page.mouse.move(5, 500); await page.locator('[data-seat]').hover(); }]) { await act(); await expect(arrow(page)).toHaveAttribute('transform', /rotate/); await expect(arrow(page)).not.toHaveAttribute('transform', /./, { timeout: 4000 }); }
});
test('with reduced motion the arrow stays home', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/#/ar'); await arrow(page).waitFor({ state: 'attached' }); await expect(page.locator('.opening')).toHaveCount(0); await page.waitForTimeout(1000); await expect(arrow(page)).not.toHaveAttribute('transform', /./);
});
