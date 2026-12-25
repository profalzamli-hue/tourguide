import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string, fullPage = true) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage }) : null);
const enter = async (page: Page, who: string | RegExp) => { await page.goto('./#/ar/login'); await page.getByRole('button', { name: who }).click(); await expect(page).toHaveURL(/#\/ar\/account/); };
const leave = async (page: Page) => { await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await expect(page).toHaveURL(/#\/ar$/); };
const problems: string[] = [];
test.beforeEach(({ page }) => { problems.length = 0; page.on('console', (m) => { if (m.type() === 'error' && !/terms_required|own_booking|booked_days/.test(m.text())) problems.push(m.text()); }); page.on('pageerror', (e) => { if (e.name !== 'ErrnoError') problems.push(e.message); }); });
test.afterEach(() => expect(problems).toEqual([]));

test('visitor chooses, logs in, sees a declined payment, pays, and cancels with the stated refund', async ({ page }) => {
  await page.goto('./#/ar/experiences/old-abha-morning');
  await page.getByRole('button', { name: 'شخص إضافي' }).click();
  const chosen = await page.locator('.slot').nth(3).locator('span').first().textContent(), seats = await page.locator('.slot').nth(3).textContent();
  await page.locator('.slot').nth(3).click(); await page.getByRole('button', { name: 'عندي حساب' }).click();
  await expect(page.getByText('ادخل بحساب سائح لإكمال حجزك')).toBeVisible(); await page.getByRole('button', { name: /نورة/ }).click();
  await expect(page.locator('.slot:has(:checked)')).toContainText(chosen!); await expect(page.getByText('540 ر.س').first()).toBeVisible();
  await page.getByRole('button', { name: 'احجز المقاعد' }).dblclick(); // an impatient double tap
  await expect(page.getByRole('heading', { name: 'إتمام الحجز' })).toBeVisible(); await expect(page.getByRole('timer')).toHaveText(/^(10:00|9:5\d)$/); await shot(page, 'b-checkout');
  await page.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await expect(page.getByText('وافق على السعر وشروط الإلغاء أولًا')).toBeVisible();
  await page.getByRole('checkbox').check(); await page.getByText('لفريق سبر').click(); await page.getByRole('button', { name: 'جرّب دفعًا مرفوضًا' }).click(); await expect(page.getByText('رُفض الدفع. مقاعدك ما زالت محفوظة')).toBeVisible();
  await page.goto('./#/ar/trips'); await expect(page.getByRole('link', { name: /أكمل الدفع/ })).toHaveCount(1); await page.getByRole('link', { name: /أكمل الدفع/ }).click();
  await page.getByRole('checkbox').check(); await page.getByRole('button', { name: 'ادفع تجريبيًا' }).click();
  await expect(page.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible(); await expect(page.getByText('DEMO-101')).toBeVisible(); await expect(page.getByText('وصل تأكيد الدفع')).toBeVisible(); await shot(page, 'b-trip');
  await page.goto('./#/ar/experiences/old-abha-morning'); const n = Number(/المتاح: (\d+)/.exec(seats!)![1]);
  await expect(page.locator('.slot', { hasText: chosen! })).toContainText(`المتاح: ${n - 3}`);
  await page.goto('./#/ar/trips'); await page.getByRole('link', { name: /صباح في أبها القديمة/ }).first().click();
  await page.getByText('إلغاء الحجز').click(); await expect(page.getByText('إن ألغيت الآن فالمبلغ المسترد: 540 ر.س')).toBeVisible(); await page.getByRole('button', { name: 'ألغِ الحجز' }).click();
  await expect(page.getByText('بانتظار تأكيد مزود الدفع')).toBeVisible(); await page.getByRole('button', { name: 'حاكِ تأكيد مزود الدفع' }).click(); await expect(page.getByText('استرداد: اكتمل')).toBeVisible();
});

test('guide sees the confirmed booking, cannot take that day off, and cancelling explains itself to the traveller', async ({ page }) => {
  await enter(page, /سالم/); await page.goto('./#/ar/experiences/old-abha-morning'); await page.locator('.slot').first().click(); await page.getByRole('button', { name: 'احجز المقاعد' }).click(); await expect(page.getByText('لا يمكنك حجز تجربة تديرها')).toBeVisible();
  await page.goto('./#/ar/work/bookings'); await expect(page.getByText('James (demo traveller)')).toBeVisible(); await shot(page, 'b-office');
  await page.goto('./#/ar/work/calendar'); const now = (await page.getByLabel('من', { exact: true }).getAttribute('min'))!; const end = new Date(Date.parse(now) + 12 * 864e5).toISOString().slice(0, 10);
  await page.getByLabel('من', { exact: true }).fill(now); await page.getByLabel('إلى', { exact: true }).fill(end); await page.getByRole('button', { name: 'أضف الإجازة' }).click(); await expect(page.getByText('في هذه الأيام حجوزات مؤكدة')).toBeVisible();
  await page.goto('./#/ar/work/bookings'); await page.getByText('ألغِ هذا الحجز').click(); await page.getByLabel('سبب الإلغاء').fill('ضباب كثيف على الطريق'); await page.getByRole('button', { name: 'ألغِ الحجز' }).click(); await expect(page.getByText('ألغاه مقدّم الخدمة')).toBeVisible(); await leave(page);
  await enter(page, /James/); await page.goto('./#/en/trips'); await page.getByRole('link', { name: /old Abha/ }).click(); await expect(page.getByText('ضباب كثيف على الطريق')).toBeVisible(); await expect(page.getByText('Refund: Waiting')).toBeVisible();
});

test('one account cannot open another account’s booking by its address', async ({ page }) => {
  await enter(page, /James/); await page.goto('./#/ar/trips'); await page.getByRole('link', { name: /صباح في أبها القديمة/ }).click(); await expect(page.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible(); const url = page.url(); await leave(page);
  await enter(page, /نورة/); await page.goto(url); await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible(); await page.goto(url.replace('trips', 'checkout')); await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible();
});

test('an empty search says which condition was relaxed, and filters can be removed one by one', async ({ page }) => {
  await page.goto('./#/ar/search?dest=tanomah&category=craft'); await expect(page.getByText('لا شيء في هذه الوجهة')).toBeVisible(); await expect(page.getByRole('link', { name: /ورشة القط/ })).toBeVisible(); await shot(page, 'b-alternatives');
  await page.getByRole('button', { name: 'أزل: تنومة' }).click(); await expect(page.getByText('عدد النتائج: 1')).toBeVisible(); await expect(page).not.toHaveURL(/dest=/);
  await page.goto('./#/ar/search?dest=abha&date=2099-01-01'); await expect(page.getByText('لا شيء في هذا التاريخ')).toBeVisible();
});

test('English pages carry no stray Arabic', async ({ page }) => {
  await enter(page, /James/);
  for (const p of ['', '/search', '/search?type=guides', '/experiences/khamis-market', '/companies/al-dabab', '/guides/salem', '/trust', '/trips']) {
    await page.goto(`./#/en${p}`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(300);
    expect(await page.evaluate(() => { const o: string[] = [], w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const n = w.currentNode as Text; if (/[\u0600-\u06ff]/.test(n.data) && !n.parentElement!.closest('[lang=ar]')) o.push(n.data); } return o; }), p).toEqual([]);
  }
});

test('automated WCAG 2.2 AA checks find nothing', async ({ page }) => {
  test.setTimeout(120_000); await enter(page, /James/); await page.goto('./#/ar/trips'); const trip = (await page.getByRole('link', { name: /صباح في أبها القديمة/ }).getAttribute('href'))!.replace('#/ar/', '');
  const scan = async (paths: string[]) => { for (const l of ['ar', 'en']) for (const p of paths) { await page.goto(`./#/${l}/${p}`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(400);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze(); expect(r.violations.map((v) => `${l}/${p} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target + ' ' + (n.any[0]?.message ?? '')).join(' | ')}`)).toEqual([]); } };
  await scan(['', 'search', 'experiences/stone-houses', 'guides/reem', 'trust', 'account', 'trips', trip]); await leave(page);
  await enter(page, /مالك شركة الحجر/); await scan(['work', 'work/calendar', 'work/bookings', 'work/experiences/new', 'work/team']); await leave(page);
  await scan(['login']); await enter(page, /مدير المنصة/); await scan(['admin']);
});

test('booking pages fit every width in both languages', async ({ page }) => {
  test.setTimeout(120_000); await enter(page, /James/); await page.goto('./#/ar/trips'); const trip = (await page.getByRole('link', { name: /صباح في أبها القديمة/ }).getAttribute('href'))!.replace('#/ar/', '');
  await page.goto('./#/ar/experiences/stone-houses'); await page.locator('.slot').nth(2).click(); await page.getByRole('button', { name: 'احجز المقاعد' }).click(); await expect(page).toHaveURL(/checkout/); const pay = page.url().split('#/ar/')[1];
  for (const w of [320, 375, 390, 768, 1440]) { await page.setViewportSize({ width: w, height: 800 }); for (const l of ['ar', 'en']) for (const p of ['', 'search?dest=abha&party=2', 'experiences/stone-houses', 'trips', trip, pay]) {
    await page.goto(`./#/${l}/${p}`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(150); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${l}/${p} at ${w}`).toBeLessThanOrEqual(0);
    if (w === 390 && l === 'ar' && (p === '' || p.startsWith('exp'))) await shot(page, `b-390-${p ? 'exp' : 'home'}`, false); if (w === 1440 && l === 'en' && p === trip) await shot(page, 'b-desktop-trip'); } }
});
