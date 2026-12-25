import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
test('prices, the gift that follows the trip, and the bag', async ({ page }) => {
  await page.goto('/#/ar/shop'); const panel = page.locator('.shop-card', { hasText: 'لوحة القط العسيري' }), bag = page.getByRole('complementary');
  await expect(panel).toContainText('240 ر.س'); await expect(panel).toContainText('192 ر.س'); await expect(panel).toContainText('هدية لك مع رحلة من 6,000 ر.س');
  await page.getByRole('slider').fill('6000'); await panel.getByRole('button', { name: /اخترها هديتي/ }).click(); await expect(bag).toContainText('لوحة القط العسيري');
  await page.locator('.shop-card', { hasText: 'عسل السدر' }).getByRole('button', { name: /أضف إلى حقيبتي/ }).click();
  await expect(bag).toContainText('385 ر.س'); await expect(bag).toContainText('116 ر.س'); await expect(bag).toContainText('269 ر.س');
  await page.getByRole('slider').fill('1500'); await expect(bag).toContainText('لم تختر هديتك بعد');
  await page.getByRole('slider').fill('6000'); await page.reload(); await expect(bag).toContainText('عسل السدر');
  await page.goto('/#/ar/shop/house'); await expect(page.getByRole('heading', { level: 1 })).toHaveText('بيت من رجال ألمع');
});
test('a plan with a stay, a car and an experience is a whole trip; anything less says what is missing', async ({ page }) => {
  await page.goto('/#/ar/day'); const add = (door: RegExp) => async () => { await page.getByRole('button', { name: door }).click(); await page.getByRole('button', { name: /^أضف/ }).first().click(); };
  await add(/الإقامة/)(); await expect(page.getByLabel('هدية رحلتك')).toContainText('ينقصها: التنقّل والتجربة'.replace('و', ' و').replace('  ', ' '));
  await add(/التنقل/)(); await add(/الطبيعة والمغامرة/)(); await expect(page.getByLabel('هدية رحلتك')).toContainText('رحلتك كاملة');
});
for (const p of ['ar/shop', 'en/shop', 'ar/shop/bowl']) test(`no accessibility faults: ${p}`, async ({ page }) => { await page.goto(`/#/${p}`); await page.locator('.shop-prices').first().waitFor(); expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([]); });
