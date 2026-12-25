import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
test.use({ reducedMotion: 'reduce' } as never);
const enter = async (page: Page, who: RegExp) => { await page.goto('./#/ar/login'); await page.getByRole('button', { name: who }).click(); await expect(page).toHaveURL(/#\/ar\/account/); };
const leave = async (page: Page) => { await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await expect(page).toHaveURL(/#\/ar$/); };
const clean = async (page: Page) => { await page.evaluate(() => scrollTo(0, 0)); const size = page.viewportSize()!; await page.setViewportSize({ width: size.width, height: 4600 }); await page.waitForTimeout(400); expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${page.url()} ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize(size); };

test('question, exact place, finished trip, review and reply; a guide writes who they are', async ({ page }) => {
  test.setTimeout(150_000); page.setDefaultTimeout(12_000); const exp = './#/ar/experiences/old-abha-morning';
  await page.goto(exp); await expect(page.getByRole('heading', { name: 'ماذا ستفعل' })).toBeVisible(); await expect(page.getByText(/لا توجد تقييمات بعد/)).toBeVisible(); await clean(page); await expect(page.getByText('نقطة تجريبية')).toHaveCount(0);
  await enter(page, /نورة/); await page.goto(exp); await page.getByLabel('سؤالك').fill('هل تناسب طفلًا في الخامسة؟'); await page.getByRole('button', { name: 'أرسل السؤال' }).click(); await expect(page.getByText('وصل سؤالك')).toBeVisible();
  await page.locator('.slot').nth(1).click(); await page.getByRole('button', { name: 'احجز المقاعد' }).click(); await page.waitForURL(/checkout/); await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await expect(page.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible(); const trip = page.url();
  await expect(page.getByRole('link', { name: 'افتحه في الخرائط' })).toHaveAttribute('href', /18\.2164,42\.5053/); const send = decodeURIComponent((await page.getByRole('link', { name: 'أرسلها إلى أهلك' }).getAttribute('href'))!), code = (await page.locator('section', { has: page.getByRole('heading', { name: 'رمز بدء الرحلة' }) }).locator('p').first().textContent())!;
  expect(send).toContain('صباح في أبها القديمة'); expect(send).not.toContain(code); await clean(page); await page.getByText('للتجربة: حاكِ يوم الرحلة').click(); await page.getByRole('button', { name: 'قرّب الموعد' }).click(); await page.waitForTimeout(500); await leave(page);

  await enter(page, /سالم/); await page.goto('./#/ar/work/bookings'); await page.getByLabel('جوابك').fill('نعم، والمشي قصير'); await page.getByRole('button', { name: 'أرسل الجواب' }).click(); await expect(page.getByText('نعم، والمشي قصير')).toBeVisible(); await clean(page);
  await page.goto('./#/ar/notices'); await page.getByRole('link', { name: /وصلك حجز جديد/ }).first().click(); await page.getByLabel('رمز السائح').fill(code); await page.getByRole('button', { name: 'ابدأ الرحلة' }).click(); await page.getByRole('button', { name: 'أنهِ الرحلة' }).click(); await page.waitForTimeout(600); await leave(page);

  await enter(page, /نورة/); await page.goto('./#/ar/notices'); await expect(page.getByText('نعم، والمشي قصير')).toBeVisible(); await clean(page);
  await page.goto(trip); await page.getByRole('radio', { name: 'جيدة', exact: true }).check(); await page.getByLabel('كلمة لمن يأتي بعدك').fill('القهوة في الحارة تستحق الصباح'); await page.getByRole('button', { name: 'انشر التقييم' }).click(); await expect(page.getByRole('heading', { name: 'تقييمك' })).toBeVisible(); await expect(page.getByRole('link', { name: 'احجز مع المقدّم نفسه' })).toBeVisible(); await clean(page); await leave(page);

  await enter(page, /سالم/); await page.goto('./#/ar/work/bookings'); await page.getByText('اكتب ردك').click(); await page.getByLabel('رد مقدّم الخدمة').fill('أهلًا بك دائمًا'); await page.getByRole('button', { name: 'انشر الرد' }).click(); await expect(page.getByText('أهلًا بك دائمًا')).toBeVisible();
  await page.goto('./#/ar/work/profile'); await page.locator('#face').setInputFiles('public/photos/hero.webp'); await expect(page.getByLabel(/هذه صورتي/)).toBeVisible(); await page.getByRole('button', { name: 'احفظ', exact: true }).first().click(); await expect(page.getByText('وافق على ظهور صورتك أولًا')).toBeVisible(); await page.getByLabel(/هذه صورتي/).check(); await page.getByRole('button', { name: 'احفظ', exact: true }).first().click(); await expect(page.getByText('حُفظ، ويظهر في صفحتك الآن')).toBeVisible(); await clean(page); await leave(page);

  await page.goto('./#/ar/guides/salem'); await expect(page.getByRole('img', { name: 'سالم' })).toBeVisible(); await expect(page.getByText('القهوة في الحارة')).toBeVisible(); await expect(page.getByText('أهلًا بك دائمًا')).toBeVisible(); await clean(page);
  await enter(page, /إدارة المنصة|مدير/); await page.goto('./#/ar/admin'); await expect(page.getByRole('heading', { name: 'إلى أين يصل الزوار' })).toBeVisible(); await page.getByText('أخفِ التقييم', { exact: true }).first().click(); await page.getByLabel('السبب').last().fill('تجربة الإخفاء'); await page.getByRole('button', { name: 'أخفِ التقييم' }).click(); await expect(page.getByText('لا تقييمات بعد.')).toBeVisible(); await clean(page);
});
test('a guest books without an account form', async ({ page }) => {
  await page.goto('./#/ar/experiences/old-abha-morning'); await page.locator('.slot').nth(2).click(); await page.getByRole('button', { name: 'احجز كضيف' }).click(); await expect(page.getByRole('heading', { name: 'إتمام الحجز' })).toBeVisible();
});
