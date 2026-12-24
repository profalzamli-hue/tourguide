import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
const shot = (page: Page, name: string, fullPage = true) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage }) : null);
const enter = async (page: Page, who: RegExp) => { await page.goto('./#/ar/login'); await page.getByRole('button', { name: who }).click(); await expect(page).toHaveURL(/#\/ar\/account/); };
const clean = async (page: Page) => { const size = page.viewportSize()!; await page.setViewportSize({ width: size.width, height: 3600 }); await page.waitForTimeout(300); expect((await new AxeBuilder({ page }).exclude('iframe').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${page.url()} ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize(size); };

test('an investor reads the facts, asks, and is answered in the app', async ({ page }) => {
  for (const l of ['en', 'ar']) { await page.goto(`./#/${l}/invest`); await page.locator('h1').waitFor(); await clean(page); await shot(page, `i-${l}`); }
  await expect(page.getByRole('link', { name: /افتح الدليل الرسمي/ })).toHaveAttribute('href', 'https://tourism.sa/ar/investor-hub');
  await enter(page, /نورة/); await page.goto('./#/ar/invest'); await page.getByRole('link', { name: 'أرسل فكرة مشروعك' }).first().click(); await page.locator('#about').fill('قصير'); await page.getByRole('button', { name: 'أرسل الطلب' }).click(); await expect(page.getByText('اكتب 20 حرفًا على الأقل')).toBeVisible();
  await page.getByLabel('المجال').selectOption('food'); await page.locator('#about').fill('مطعم صغير يقدّم الحنيذ والعريكة قرب السوق.'); await clean(page); await page.getByRole('button', { name: 'أرسل الطلب' }).click(); await expect(page.getByText('وصل طلبك، وسنجيبك هنا')).toBeVisible();
  await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await enter(page, /مدير المنصة/); await page.goto('./#/ar/admin'); await expect(page.getByText('مطعم صغير يقدّم')).toBeVisible(); await page.getByText('اكتب الرد').first().click(); await page.getByLabel('الرد', { exact: true }).first().fill('ابدأ بترخيص النشاط لدى وزارة السياحة'); await clean(page); await page.getByRole('button', { name: 'أرسل الجواب' }).click(); await expect(page.getByText('مطعم صغير يقدّم')).toBeHidden();
  await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await enter(page, /نورة/); await page.goto('./#/ar/invest/request'); await expect(page.getByText('ابدأ بترخيص النشاط')).toBeVisible();
});
test('videos load from X only when asked, and only as its embedded post', async ({ page }) => {
  const asked: string[] = []; await page.route(/twitter\.com|x\.com|twimg/, (r) => { asked.push(r.request().url()); return r.fulfill({ contentType: 'text/html', body: "<script>parent.postMessage({'twttr.embed':{method:'twttr.private.resize',params:[{height:777}]}},'*')</script>" }); });
  await page.goto('./#/ar'); await expect(page.getByRole('heading', { name: 'العالم يصعد إلى أبها' })).toBeVisible(); await page.waitForTimeout(500); await shot(page, 'i-home'); expect(asked).toEqual([]);
  await page.getByRole('button', { name: /شغّل المقطع.*العالم/ }).click(); const f = page.locator('iframe'); await expect(f).toHaveAttribute('src', /platform\.twitter\.com\/embed\/Tweet\.html\?id=2134936561989071047/); await expect(f).toHaveCSS('height', '777px');
  await page.goto('./#/ar/search?category=hiking'); await expect(page.getByRole('heading', { name: 'قرية الصعّاق في بلقرن' })).toBeVisible(); await page.goto('./#/ar/aseer'); await expect(page.getByRole('heading', { name: 'سوق الثلاثاء يعود لأهله' })).toBeVisible();
});
