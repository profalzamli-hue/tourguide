import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
const line = 'نصلك بمقدّم الخدمة المرخّص، وهو من ينفّذها.';
const shot = (page: import('@playwright/test').Page, name: string, fullPage = false) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage }) : null);

test('who runs the service is said before choosing, before paying and in the booking document', async ({ page }) => {
  await page.goto('./#/ar'); await page.waitForTimeout(3500); await expect(page.locator('.hero-body').getByText(line)).toBeVisible(); await expect(page.locator('footer').getByText(line)).toBeAttached(); await shot(page, 'mid-home');
  const who = page.locator('section', { has: page.getByRole('heading', { name: 'من يفعل ماذا؟' }) }); await who.scrollIntoViewIfNeeded(); await expect(who.getByText('نصل بينكما')).toBeVisible(); if (process.env.SHOTS) await who.screenshot({ path: `${process.env.SHOTS}/mid-who.png` });
  await page.goto('./#/ar/search'); await expect(page.locator('.card', { hasText: 'صباح في أبها القديمة' }).first()).toContainText('ينفّذها سالم'); await shot(page, 'mid-cards');
  await page.goto('./#/ar/login'); await page.getByRole('button', { name: /نورة/ }).click(); await expect(page).toHaveURL(/account/);
  await page.goto('./#/ar/experiences/old-abha-morning'); const box = page.getByRole('complementary'); await page.locator('.slot').first().click(); await expect(box.getByText(/ينفّذها سالم.*رخصة DEMO-101/)).toBeVisible(); await expect(box.getByText('الحجز عبر tour guide من سبر')).toBeVisible(); if (process.env.SHOTS) await box.screenshot({ path: `${process.env.SHOTS}/mid-box.png` });
  await page.getByRole('button', { name: 'احجز المقاعد' }).click(); await expect(page.getByRole('heading', { name: 'إتمام الحجز' })).toBeVisible(); await expect(page.getByText('DEMO-101')).toBeVisible(); await expect(page.locator('main').getByText(line)).toBeVisible(); await shot(page, 'mid-checkout', true);
  await page.locator('input[name=terms]').check(); await page.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await expect(page.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible(); await expect(page.locator('main').getByText('الحجز عبر')).toBeVisible();
});
test('the pages that explain it fit a phone and a laptop, pass the checks, and the shop names its seller', async ({ page }) => {
  for (const p of ['ar', 'en', 'ar/jobs', 'en/jobs', 'ar/invest', 'ar/trust', 'en/trust', 'ar/shop/panel']) for (const width of [360, 1366]) {
    await page.setViewportSize({ width, height: 800 }); await page.goto(`./#/${p}`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(400);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${p} ${width}`).toBe(true);
    if (width === 360) expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${p} ${v.id}`)).toEqual([]);
  }
  await page.goto('./#/ar/jobs'); const who = page.locator('section', { has: page.getByRole('heading', { name: 'من يفعل ماذا؟' }) }); await expect(who.getByText('تنفّذ', { exact: true })).toBeVisible(); await expect(who.getByText('السائح', { exact: true })).toBeVisible();
  await page.goto('./#/ar/shop/panel'); await expect(page.getByText('سبر، عند بدء البيع')).toBeVisible();
});
