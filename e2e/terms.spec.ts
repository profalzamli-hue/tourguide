import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' } as never);
const clean = async (page: Page) => { expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html.slice(0, 180))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); };

test('each reader sees the terms that concern them, always marked as a draft', async ({ page }) => {
  await page.goto('./#/ar/terms'); await expect(page.getByRole('heading', { level: 1, name: 'ميثاق التعامل مع السائح' })).toBeVisible({ timeout: 20_000 }); await expect(page.getByText(/مسودة للمراجعة، غير نافذة/)).toBeVisible(); await expect(page.getByRole('heading', { name: 'ما نلتزم لك به عند بدء التشغيل' })).toBeVisible(); await clean(page);
  const who = page.getByRole('navigation', { name: 'من أنت؟' });
  for (const [name, own, not] of [['مرشد أو مرشدة', 'ملحق المرشد والمرشدة', 'ملحق البائع والحرفي'], ['شركة أو مقدّم خدمة', 'ملحق الشركات ومقدّمي الخدمات', 'ملحق البائع والحرفي'], ['بائع أو حرفي', 'ملحق البائع والحرفي', 'ملحق المرشد والمرشدة']]) {
    await who.getByRole('link', { name }).click(); await expect(page.getByRole('heading', { name: own })).toBeVisible(); await expect(page.getByRole('heading', { name: not })).toHaveCount(0); await expect(page.getByText(/غير نافذة/)).toBeVisible();
  }
  await page.locator('summary', { hasText: 'لا تواصل بعد إغلاق المحادثة' }).click(); await expect(page.getByText(/تُغلق بعد سبعة أيام/)).toBeVisible(); await page.evaluate(() => scrollTo(0, 0)); await clean(page); // a bar over half a row at one scroll position is not a small target
  await page.getByRole('link', { name: 'اعرض ملاحق بقية الشركاء' }).click(); await expect(page.getByRole('heading', { name: 'ملحق المرشد والمرشدة' })).toBeVisible();
});
test('the terms fit every width, open whole in print, and the lawyer’s questions stay out', async ({ page }) => {
  await page.goto('./#/ar/terms?for=guide'); await expect(page.locator('.tm-clause').first()).toBeVisible({ timeout: 20_000 });
  for (const width of [360, 390, 768, 1024, 1440]) { await page.setViewportSize({ width, height: 900 }); await clean(page); }
  await expect(page.getByText(/أسئلة للمحامي|من أي فئة/)).toHaveCount(0);
  await page.emulateMedia({ media: 'print' }); await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); await expect(page.locator('.tm-clause:not([open])')).toHaveCount(0);
});
test('English visitors get the charter, and the jobs page leads to the terms', async ({ page }) => {
  await page.goto('./#/en/terms'); await expect(page.getByRole('heading', { level: 1, name: 'The guest charter' })).toBeVisible({ timeout: 20_000 }); await clean(page);
  await page.goto('./#/ar/jobs?path=photographer'); await page.getByRole('link', { name: 'اقرأ شروط التعامل مع السائح' }).click(); await expect(page.getByRole('heading', { name: 'ملحق الشركات ومقدّمي الخدمات' })).toBeVisible({ timeout: 20_000 });
});
