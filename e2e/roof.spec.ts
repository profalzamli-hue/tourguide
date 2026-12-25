import { expect, test } from '@playwright/test';
test.use({ reducedMotion: 'reduce' } as never);
test('the strip stays on top, whole on a phone, and the page melts under it only once it moves', async ({ page }) => {
  for (const width of [360, 397]) {
    await page.setViewportSize({ width, height: 800 }); await page.goto('./#/ar/search'); const roof = page.locator('.roof'), strip = roof.getByRole('navigation', { name: 'كل التجارب والخدمات' }); await expect(strip).toBeVisible();
    expect(await strip.evaluate((n) => n.scrollWidth <= n.clientWidth + 1)).toBe(true); await expect(roof).not.toHaveAttribute('data-over');
    await page.evaluate(() => scrollTo(0, 900)); await expect(roof).toHaveAttribute('data-over', ''); expect(Math.round((await strip.boundingBox())!.y)).toBe(0); await expect(strip.getByRole('link', { name: 'للشركاء' })).toBeInViewport({ ratio: 1 });
    const real = (await strip.boundingBox())!.height, said = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--roof')) * 16); expect(Math.abs(real - said)).toBeLessThan(6);
    await strip.getByRole('link', { name: 'متجر عسير' }).click(); await expect(page).toHaveURL(/shop/); // the paper under it takes no taps
  }
  await page.setViewportSize({ width: 1280, height: 800 }); await page.goto('./#/ar/trust'); await page.evaluate(() => scrollTo(0, 300)); await expect(page.locator('.roof')).toHaveAttribute('data-over', ''); expect(Math.abs((await page.locator('.roof').boundingBox())!.height - 60)).toBeLessThan(9);
});
