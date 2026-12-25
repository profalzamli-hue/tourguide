import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string, fullPage = true) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage }) : null);
const enter = async (page: Page, who: string | RegExp) => { await page.goto('./#/ar/login'); await page.getByRole('button', { name: who }).click(); await expect(page).toHaveURL(/#\/ar\/account/); };
const leave = async (page: Page) => { await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await expect(page).toHaveURL(/#\/ar$/); };
// verification_required: a refusal T04 provokes on purpose.
// ErrnoError: PGlite probes for its files on the first run and handles the "not found" itself.
const problems: string[] = [];
test.beforeEach(({ page }) => { problems.length = 0; page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('error: verification_required')) problems.push(m.text()); }); page.on('pageerror', (e) => { if (e.name !== 'ErrnoError') problems.push(e.message); }); });
test.afterEach(() => expect(problems).toEqual([]));

test('T01 Arabic visitor searches by destination and date, opens an experience and sees the final price', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'من سيستقبلك' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await shot(page, '1-home', false); await shot(page, '1-home-full');
  await page.getByRole('search').getByLabel('الوجهة').selectOption('abha');
  await page.getByRole('button', { name: 'اعرض التجارب' }).click();
  await expect(page).toHaveURL(/dest=abha/);
  await expect(page.getByText('عدد النتائج: 13')).toBeVisible();
  await shot(page, '2-search', false);
  await page.getByRole('link', { name: /صباح في أبها القديمة/ }).click();
  await expect(page.getByText('360 ر.س').first()).toBeVisible();
  await page.getByRole('button', { name: 'شخص إضافي' }).click();
  await expect(page.getByText('540 ر.س').first()).toBeVisible();
  await page.locator('.slot').first().click();
  await expect(page.getByRole('button', { name: 'عندي حساب' })).toBeVisible();
  await shot(page, '3-experience');
  await page.goBack();
  await expect(page.getByLabel('الوجهة')).toHaveValue('abha');
  await page.getByRole('list', { name: 'أقسام التجارب والخدمات' }).getByRole('link', { name: 'المائدة والضيافة' }).click();
  await expect(page.getByText('عدد النتائج: 2')).toBeVisible();
  await page.getByRole('button', { name: 'غيّر البحث' }).click(); await page.getByText('مزيد من خيارات البحث').click(); await page.getByLabel('كلمة البحث').fill('لا يوجد');
  await expect(page.getByText('لا نتائج بهذه الخيارات.')).toBeVisible();
});

test('T02 English visitor takes the same path left to right, and the language is remembered', async ({ page }) => {
  await page.goto('./#/ar/search?dest=rijal-almaa');
  await page.getByRole('link', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.getByRole('link', { name: /stone houses/ }).click();
  await expect(page.getByText('SAR 600').first()).toBeVisible();
  await expect(page.getByText('for the whole group').first()).toBeVisible();
  await page.goto('./'); await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { name: 'Who will welcome you' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready); await shot(page, '4-home-en', false);
});

test('T03 an expired or suspended guide cannot be opened by a direct link', async ({ page }) => {
  for (const p of ['guides/majed', 'guides/hani', 'experiences/expired-walk', 'experiences/village-draft', 'companies/salem', 'nothing']) {
    await page.goto(`./#/ar/${p}`); await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible();
  }
});

test('T04 a new user applies, compliance approves, visitors see the guide, then suspension hides them', async ({ page }) => {
  await page.goto('./#/ar/login');
  await page.getByLabel('الاسم').fill('مرشد جديد'); await page.getByRole('button', { name: 'أنشئ الحساب' }).click();
  await page.getByRole('link', { name: 'أنا مرشد' }).click();
  await page.getByLabel('رقم الرخصة').fill('x'); await page.getByLabel('فئة الرخصة').fill('عام'); await page.getByLabel('تاريخ انتهاء الرخصة').fill('2099-01-01');
  await page.getByLabel('الوجهة الرئيسة').selectOption('tanomah'); await page.getByLabel('الإنجليزية').check();
  await page.getByRole('button', { name: 'أرسل الطلب' }).click();
  await expect(page.getByText('اكتب من 4 إلى 30')).toBeVisible(); await expect(page.getByText('يلزم هذا الإقرار')).toBeVisible(); await page.getByLabel(/أقرّ بأنني من يقدّم الخدمة/).check();
  await expect(page.getByLabel('الإنجليزية')).toBeChecked(); await expect(page.getByLabel('الوجهة الرئيسة')).toHaveValue('tanomah');
  await page.getByLabel('رقم الرخصة').fill('demo-900'); await page.getByRole('button', { name: 'أرسل الطلب' }).click();
  await expect(page.getByText('طلبك قيد المراجعة')).toBeVisible();
  await leave(page); await enter(page, /مسؤول الامتثال/);
  await page.getByRole('link', { name: 'افتح لوحة الإدارة' }).click();
  await page.getByRole('link', { name: /مرشد جديد/ }).click();
  await expect(page.getByText('أقرّ به عند التقديم')).toBeVisible(); await page.getByLabel('اعتماد').check(); await page.getByRole('button', { name: 'سجّل القرار' }).click();
  await expect(page.getByText('حدّد مصدر التحقق')).toBeVisible();
  await page.getByLabel('مرجع التحقق').fill('مراجعة تجريبية'); await page.getByRole('button', { name: 'سجّل القرار' }).click();
  await expect(page.getByText('اعتماد طلب', { exact: true })).toBeVisible();
  await shot(page, '5-admin');
  await page.goto('./#/ar/search?type=guides&dest=tanomah'); await expect(page.getByRole('link', { name: /مرشد جديد/ })).toBeVisible();
  await page.goto('./#/ar/admin'); await page.getByRole('link', { name: /مرشد جديد/ }).click();
  await page.getByLabel('سبب الإجراء').fill('تجربة'); await page.getByRole('button', { name: 'علّق الرخصة' }).click();
  await expect(page.getByRole('button', { name: 'أعد تفعيل الرخصة' })).toBeVisible();
  await page.goto('./#/ar/search?type=guides&dest=tanomah'); await expect(page.getByText(/عدد النتائج/)).toBeVisible(); await expect(page.getByRole('link', { name: /مرشد جديد/ })).toHaveCount(0);
});

test('accounts see only their own workspace; admin can view but not decide', async ({ page }) => {
  await enter(page, /مالك شركة الحجر/); await page.goto('./#/ar/work'); await expect(page.getByText('0000000202')).toBeVisible(); await page.goto('./#/ar/work/experiences'); await expect(page.getByText('مسودة: قرية تراثية')).toBeVisible();
  await page.goto('./#/ar/admin'); await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible(); await leave(page);
  await enter(page, /رخصته منتهية/); await page.goto('./#/ar/work'); await expect(page.getByText('انتهت الرخصة')).toBeVisible(); await leave(page);
  await enter(page, /مدير المنصة/); await page.goto('./#/ar/admin'); await expect(page.getByText('أما القرار في الرخص فلمسؤول الامتثال وحده')).toBeVisible();
  await page.goto('./#/ar/admin'); await page.getByRole('link', { name: /لمى/ }).click(); await expect(page.getByRole('button', { name: 'سجّل القرار' })).toHaveCount(0);
});

test('data survives a reload, a second tab works, and erasing starts again', async ({ page, context }) => {
  await page.goto('./#/ar/login'); await page.getByLabel('الاسم').fill('زائر دائم'); await page.getByRole('button', { name: 'أنشئ الحساب' }).click();
  await expect(page.getByRole('heading', { name: 'زائر دائم' })).toBeVisible(); await page.waitForTimeout(1500);
  await page.reload(); await expect(page.getByRole('heading', { name: 'زائر دائم' })).toBeVisible();
  const second = await context.newPage(); await second.goto('./#/ar/account'); await expect(second.getByRole('heading', { name: 'زائر دائم' })).toBeVisible();
  await page.close(); await second.goto('./#/ar/search'); await expect(second.getByText('عدد النتائج: 27')).toBeVisible();
  await second.goto('./#/ar/trust'); await shot(second, '6-trust');
  await second.getByRole('button', { name: 'امسح بياناتي' }).click(); await second.getByRole('button', { name: 'نعم، امسح' }).click();
  await expect(second.getByRole('heading', { name: 'من سيستقبلك' })).toBeVisible();
  await second.goto('./#/ar/account'); await expect(second.getByRole('heading', { name: 'الدخول' })).toBeVisible();
});

test('T24 no sideways scrolling at phone, tablet and desktop widths in both languages', async ({ page }) => {
  test.setTimeout(180_000);
  await enter(page, /مسؤول الامتثال/);
  for (const [width, height] of [[320, 640], [375, 700], [768, 1000], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    for (const l of ['ar', 'en']) for (const p of ['', '/search', '/search?type=companies', '/experiences/two-summits', '/guides/reem', '/login', '/account', '/admin', '/trust']) {
      await page.goto(`./#/${l}${p}`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(120);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${l}${p} at ${width}`).toBeLessThanOrEqual(0);
      if (width === 1440 && l === 'ar' && ['', '/experiences/two-summits', '/guides/reem'].includes(p)) { await page.waitForTimeout(500); await shot(page, `7-desktop${p.replaceAll('/', '-')}`); }
    }
  }
});

test('Sabr logo and link to its X account are in the footer', async ({ page }) => {
  await page.goto('./#/ar'); const f = page.locator('footer');
  await expect(f.getByText('أحد منتجات شركة سبر')).toBeVisible();
  await expect(f.getByRole('link', { name: 'حساب سبر على منصة إكس' })).toHaveAttribute('href', 'https://x.com/sabrconsults');
  expect(await f.locator('img').evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  await f.scrollIntoViewIfNeeded(); await shot(page, '8-footer', false);
});

test('opens with no connection after the first visit', async ({ page, context }) => {
  await page.goto('./#/ar'); await expect(page.getByRole('heading', { name: 'من سيستقبلك' })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(1500);
  await context.setOffline(true); await page.reload();
  await expect(page.getByRole('heading', { name: 'من سيستقبلك' })).toBeVisible();
});
