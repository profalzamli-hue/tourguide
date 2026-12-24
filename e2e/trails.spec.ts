import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
const shot = (page: import('@playwright/test').Page, name: string) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null);
test('Asir page leads to trails that state distance, climb and level, and photos name their photographer', async ({ page }) => {
  for (const lang of ['ar', 'en']) for (const p of ['aseer', 'credits', 'experiences/ridge-hike']) {
    await page.goto(`./#/${lang}/${p}`); await page.locator('h1').waitFor(); if (p === 'aseer') await expect(page.locator('.card')).toHaveCount(6); await page.waitForTimeout(500);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${lang}/${p} ${v.id} ${v.nodes.map((n) => n.html.slice(0, 120))}`)).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await expect(page.locator('a[href*="commons.wikimedia.org"], a[href*="unsplash.com"], a.by').first()).toBeVisible(); await shot(page, `h-${lang}-${p.split('/')[0]}`);
  }
  await page.goto('./#/ar/aseer'); await page.getByRole('link', { name: /هايكنق على حافة السروات/ }).click(); await expect(page.getByRole('heading', { level: 1, name: /هايكنق/ })).toBeVisible(); await expect(page.getByText('المسافة: 7 كم')).toBeVisible(); await expect(page.getByText('الصعود: 380 م')).toBeVisible(); await expect(page.getByText('يُلغى المسير عند الضباب الكثيف')).toBeVisible();
});
test('a guide cannot publish a hike without its distance', async ({ page }) => {
  await page.goto('./#/ar/login'); await page.getByRole('button', { name: /فارس/ }).click(); await expect(page).toHaveURL(/account/); await page.goto('./#/ar/work/experiences'); await page.getByRole('link', { name: /هايكنق على حافة السروات/ }).click();
  await expect(page.locator('#distance_km')).toHaveValue('7'); await page.locator('#distance_km').fill(''); await page.getByRole('button', { name: 'احفظ المسودة' }).click(); await expect(page.locator('#distance_km-error')).toBeVisible();
  await page.locator('#distance_km').fill('8.5'); await page.getByRole('button', { name: 'احفظ المسودة' }).click(); await expect(page.getByText('حُفظت المسودة')).toBeVisible();
});
