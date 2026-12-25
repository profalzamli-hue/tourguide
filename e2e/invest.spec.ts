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
  await page.goto('./#/ar/invest'); const film = page.locator('.cinema'), frames = film.locator('.frame'); await film.scrollIntoViewIfNeeded(); await page.waitForTimeout(500); expect(asked).toEqual([]);
  // One tap sets our own pictures moving inside the frame; the next video stops the first.
  await film.getByRole('button', { name: /مقطع: أبها وواديها/ }).first().click(); await expect(frames.nth(0)).toHaveAttribute('data-live', 'true'); await film.getByRole('button', { name: 'المقطع التالي' }).click(); await expect(film.locator('[data-live]')).toHaveCount(0); await film.getByRole('button', { name: /حرّك المشهد. مقطع: سوق الثلاثاء/ }).click(); await expect(film.locator('[data-live]')).toHaveCount(1); await expect(frames.nth(1)).toHaveAttribute('data-live', 'true');
  await page.evaluate(() => scrollTo(0, 0)); await expect(film.locator('[data-live]')).toHaveCount(0); expect(asked).toEqual([]);
  await film.getByRole('button', { name: /شاهد المقطع كاملًا.*سوق الثلاثاء/ }).click(); const f = page.locator('iframe'); await expect(f).toHaveCount(1); await expect(f).toHaveAttribute('src', /platform\.twitter\.com\/embed\/Tweet\.html\?id=2130050415060541666/); await expect(f).toHaveCSS('height', '777px'); await page.getByRole('button', { name: 'أغلق المقطع' }).click(); await expect(f).toHaveCount(0);
  await expect(film).not.toContainText('@');
});
test('three questions lead to experiences, and the answers carry over to search', async ({ page }) => {
  await page.goto('./#/en/choose'); await page.locator('.card').first().waitFor(); await clean(page); await page.goto('./#/ar/search'); await page.getByRole('main').getByRole('link', { name: 'ساعدني أختار' }).click(); await expect(page.locator('.card').first()).toBeVisible(); await clean(page); await shot(page, 'i-choose');
  await page.getByLabel('الطبيعة والمغامرة').check(); await page.getByLabel('عائلة من 4').check(); await expect(page.getByText(/تجارب تناسبك: \d/)).toBeVisible(); await page.getByRole('link', { name: /اعرض الكل/ }).click(); await expect(page).toHaveURL(/category=outdoors&party=4/); await expect(page.getByText(/عدد النتائج: [1-9]/)).toBeVisible();
  await page.goto('./#/ar/search?type=companies'); await expect(page.getByRole('heading', { name: 'المرشدون', exact: true })).toBeVisible(); await expect(page.getByRole('heading', { name: 'الشركات', exact: true })).toBeVisible();
});
