import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
test.use({ reducedMotion: 'reduce' } as never);
const enter = async (page: Page, who: RegExp) => { await page.goto('./#/ar/login'); await page.getByRole('button', { name: who }).click(); await expect(page).toHaveURL(/#\/ar\/account/); };
const leave = async (page: Page) => { await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await expect(page).toHaveURL(/#\/ar$/); };
const clean = async (page: Page) => { await page.evaluate(() => scrollTo(0, 0)); const size = page.viewportSize()!; await page.setViewportSize({ width: size.width, height: 4600 }); await page.waitForTimeout(400); expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${page.url()} ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize(size); };

test('the traveller allows pictures, says what matters for safety and reports; the guide and the staff each see their part', async ({ page }) => {
  test.setTimeout(90_000); page.setDefaultTimeout(12_000);
  await enter(page, /نورة/); await page.goto('./#/ar/experiences/old-abha-morning'); await page.locator('.slot').nth(1).click(); await page.getByRole('button', { name: 'احجز المقاعد' }).click(); await expect(page.getByRole('heading', { name: 'إتمام الحجز' })).toBeVisible(); await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await expect(page.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible(); const trip = page.url();
  const hand = page.getByRole('region', { name: 'رحلتك في يدك' }); await expect(hand.getByText('لم تأذن بالتصوير')).toBeVisible();
  await hand.getByRole('button', { name: /لسلامتك/ }).click(); await page.getByRole('checkbox', { name: 'حساسية من المكسرات' }).check(); await page.getByRole('button', { name: 'احفظ', exact: true }).click(); await expect(page.getByText('وافق على اطلاع مقدّم الخدمة أولًا.')).toBeVisible();
  await page.getByRole('checkbox', { name: /أوافق على أن يطّلع/ }).check(); await page.getByRole('button', { name: 'احفظ', exact: true }).click(); await expect(page.getByText('حُفظت، ويراها مقدّم الخدمة.').first()).toBeVisible();
  await hand.getByRole('button', { name: /إذن التصوير/ }).click(); await page.getByRole('radio', { name: /أوافق على نشر/ }).check(); await page.getByRole('button', { name: 'احفظ الإذن' }).click(); await expect(page.getByText('اختر أين تُنشر الصور ومدة النشر.')).toBeVisible();
  await page.getByRole('checkbox', { name: 'حسابات مقدّم الخدمة' }).check(); await page.getByRole('button', { name: 'احفظ الإذن' }).click(); await expect(page.getByText(/أذن بنشر ما يختاره: حسابات مقدّم الخدمة/)).toBeVisible(); await clean(page); await leave(page);

  await enter(page, /سالم/); await page.getByRole('link', { name: /الإشعارات/ }).click(); await page.getByRole('link', { name: /أذن السائح بالتصوير/ }).click(); const guest = page.url();
  await expect(page.getByRole('heading', { name: 'لسلامة السائح' })).toBeVisible(); await expect(page.getByText('حساسية من المكسرات')).toBeVisible(); await expect(page.getByText('لا إذن لتصوير الأطفال')).toBeVisible(); await expect(page.getByRole('button', { name: 'أرسل الرسالة' })).toBeVisible(); await clean(page); await leave(page);

  await enter(page, /نورة/); await page.goto(trip); await hand.getByRole('button', { name: /إذن التصوير/ }).click(); await page.locator('summary', { hasText: 'اسحب الإذن' }).click(); await page.getByRole('button', { name: 'اسحب الإذن' }).click(); await expect(page.getByText('سحبتَ إذنك. على مقدّم الخدمة حذف الصور قبل')).toBeVisible();
  await hand.getByRole('button', { name: /بلاغ عاجل/ }).click(); const box = page.getByRole('region', { name: 'بلاغ عاجل' }); await expect(box.getByRole('link', { name: /997/ })).toHaveAttribute('href', 'tel:997'); await clean(page);
  await box.getByRole('radio', { name: 'تحرش أو إساءة' }).check(); await box.getByRole('checkbox', { name: /أوقف رسائل/ }).check(); await box.getByRole('button', { name: 'أرسل البلاغ' }).click(); await expect(box.getByText('أُرسل، ولم يُقرأ بعد')).toBeVisible(); await expect(box.getByText('أوقفتَ رسائل مقدّم الخدمة')).toBeVisible(); await leave(page);

  await enter(page, /سالم/); await page.goto(guest); await expect(page.getByText(/سحب السائح إذنه/)).toBeVisible(); await expect(page.getByRole('button', { name: 'أرسل الرسالة' })).toHaveCount(0); await expect(page.getByText('تحرش أو إساءة')).toHaveCount(1); await expect(page.getByText('بلاغاتك')).toHaveCount(0); await leave(page); // the one on the page is the choice in his own form

  await enter(page, /إدارة المنصة|مدير/); await page.goto('./#/ar/admin'); const queue = page.locator('section', { has: page.getByRole('heading', { name: 'البلاغات العاجلة' }) }); await expect(queue.getByText('تحرش أو إساءة')).toBeVisible(); await expect(queue.getByText('أوقف السائح رسائل مقدّم الخدمة')).toBeVisible(); await clean(page);
  await queue.locator('summary').click(); await queue.getByLabel('الرد').fill('وصلنا بلاغك، وهذا رد تجريبي.'); await queue.getByRole('button', { name: 'أغلق البلاغ' }).click(); await expect(queue.getByText('لا بلاغات مفتوحة.')).toBeVisible(); await leave(page);
  await enter(page, /نورة/); await page.goto(trip); await expect(page.getByText('وصلنا بلاغك، وهذا رد تجريبي.')).toBeVisible();
});
test('the charter on the home page: curtains open, the picture is covered until allowed, and data is hidden', async ({ page }) => {
  await page.goto('./#/ar'); const vow = page.locator('.vow'); await expect(vow.getByRole('button', { name: /الصدق/ })).toHaveAttribute('aria-expanded', 'true'); await vow.getByRole('button', { name: /الخصوصية/ }).click(); await expect(vow.getByText('البيوت لها أبواب')).toBeVisible(); await expect(vow.getByText('ما تراه هو ما تجده')).toBeHidden();
  await page.getByRole('link', { name: 'اقرأ الميثاق وجرّبه' }).click(); const veil = page.locator('.veil'); await expect(veil).toHaveAttribute('data-state', 'none'); await page.getByRole('button', { name: 'لي أنا فقط' }).click(); await expect(veil).toHaveAttribute('data-state', 'mine');
  await expect(page.locator('.pass').getByText('محجوب')).toHaveCount(3); await page.getByRole('button', { name: 'بعد الرحلة بيوم' }).click(); await expect(page.locator('.pass').getByText('حُذف')).toHaveCount(1); await page.getByRole('button', { name: 'قبل الحجز' }).click(); await expect(page.locator('.pass').getByText('محجوب')).toHaveCount(6);
  for (const width of [360, 397, 768, 1024, 1440]) { await page.setViewportSize({ width, height: 900 }); await clean(page); }
});
