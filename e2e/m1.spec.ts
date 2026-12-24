import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string, fullPage = true) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage }) : null);
const enter = async (page: Page, who: string | RegExp) => { await page.goto('./#/ar/login'); await page.getByRole('button', { name: who }).click(); await expect(page).toHaveURL(/#\/ar\/account/); };
const leave = async (page: Page) => { await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await expect(page).toHaveURL(/#\/ar$/); };
const refusals = /schedule_conflict|reason_required|lead_required|guide_assigned/; // provoked on purpose below
const problems: string[] = [];
test.beforeEach(({ page }) => { problems.length = 0; page.on('console', (m) => { if (m.type() === 'error' && !refusals.test(m.text())) problems.push(m.text()); }); page.on('pageerror', (e) => { if (e.name !== 'ErrnoError') problems.push(e.message); }); });
test.afterEach(() => expect(problems).toEqual([]));

async function fill(page: Page, title: string) {
  await page.getByLabel('العنوان بالعربية').fill(title); await page.getByLabel('العنوان بالإنجليزية').fill('Evening walk');
  for (const [k, v] of [['الوصف بالعربية', 'جولة مسائية هادئة.'], ['الوصف بالإنجليزية', 'A quiet evening walk.'], ['مكان اللقاء بالعربية', 'وسط أبها'], ['مكان اللقاء بالإنجليزية', 'Central Abha'], ['السلامة بالعربية', 'لا قيود'], ['السلامة بالإنجليزية', 'None']]) await page.getByLabel(k).fill(v);
  await page.getByLabel('السعر بالريال').fill('120.50');
}

test('T05 guide creates an experience, schedules it without clashes, and it is published after review', async ({ page }) => {
  await enter(page, /سالم/); await page.getByRole('link', { name: 'افتح مكتبك' }).click();
  await expect(page.getByText('ملفك ظاهر للزوار')).toBeVisible(); await expect(page.getByText('شركة الحجر (تجريبية)').first()).toBeVisible(); await shot(page, 'm1-overview');
  await page.getByRole('navigation', { name: 'أقسام المكتب' }).getByRole('link', { name: 'التجارب', exact: true }).click(); await page.getByRole('link', { name: 'أنشئ تجربة' }).click();
  await page.getByRole('button', { name: 'احفظ المسودة' }).click(); await expect(page.getByText('اكتب سعرًا صحيحًا')).toBeVisible();
  await fill(page, 'مشي المساء'); await page.getByRole('button', { name: 'احفظ المسودة' }).click();
  await expect(page.getByRole('heading', { name: 'مشي المساء' })).toBeVisible(); await expect(page).toHaveURL(/experiences\/[0-9a-f-]{36}/); await shot(page, 'm1-editor');
  await page.getByRole('button', { name: 'أرسل للمراجعة' }).click(); await expect(page.getByText('النسخة قيد المراجعة')).toBeVisible();
  await expect(page.getByLabel('العنوان بالعربية')).toBeDisabled();

  await page.goto('./#/ar/work/calendar'); await page.getByText('أضف موعدًا أسبوعيًا').click();
  await page.getByLabel('التجربة', { exact: true }).selectOption({ label: 'مشي المساء' }); await page.getByRole('checkbox', { name: 'الأحد' }).check(); await page.getByLabel('وقت البدء').fill('09:00');
  await page.getByRole('button', { name: 'أضف الموعد' }).click(); await expect(page.getByText(/يتعارض هذا الموعد.*صباح في أبها القديمة/)).toBeVisible();
  await page.getByLabel('وقت البدء').fill('17:00'); await page.getByRole('button', { name: 'أضف الموعد' }).click(); await expect(page.getByText('أُضيف الموعد')).toBeVisible();
  await expect(page.getByRole('button', { name: 'أزل الموعد: مشي المساء، الأحد 17:00' }).or(page.getByRole('button', { name: /مشي المساء, الأحد 17:00/ }))).toBeVisible();
  await page.getByRole('button', { name: 'الشهر التالي' }).click(); await page.waitForTimeout(400); await shot(page, 'm1-calendar');
  await leave(page);

  await page.goto('./#/ar/search?q=مشي المساء'); await expect(page.getByText('عدد النتائج: 0')).toBeVisible();
  await enter(page, /مدير المنصة/); await page.goto('./#/ar/admin'); await page.getByRole('link', { name: /مشي المساء/ }).click();
  await expect(page.getByText('تجربة جديدة لم تُنشر من قبل')).toBeVisible(); await page.getByLabel('اعتمد وانشر').check(); await page.getByRole('button', { name: 'سجّل القرار' }).click();
  await expect(page).toHaveURL(/admin$/); await page.goto('./#/ar/search?q=مشي المساء'); await page.getByRole('link', { name: /مشي المساء/ }).click();
  await expect(page.getByText('241 ر.س').first()).toBeVisible(); await expect(page.locator('.slot').first()).toContainText('الأحد');
});

test('visitors see an edit only after the admin compares and approves it', async ({ page }) => {
  await page.goto('./#/ar/experiences/stone-houses'); await expect(page.getByText('600 ر.س').first()).toBeVisible();
  await enter(page, /مدير المنصة/); await page.goto('./#/ar/admin'); await page.getByRole('link', { name: /بيوت رجال ألمع/ }).click();
  await expect(page.getByText('650 ر.س')).toBeVisible(); await expect(page.getByText('600 ر.س')).toBeVisible(); await expect(page.getByText('العنوان بالعربية')).toHaveCount(0); await shot(page, 'm1-compare');
  await page.getByLabel('أعد للتعديل').check(); await page.getByRole('button', { name: 'سجّل القرار' }).click(); await expect(page.getByText('اكتب السبب.')).toBeVisible();
  await page.getByLabel('سبب الإعادة').fill('أوضح سبب رفع السعر'); await page.getByRole('button', { name: 'سجّل القرار' }).click(); await expect(page).toHaveURL(/admin$/); await leave(page);
  await enter(page, /ريم/); await page.goto('./#/ar/work/experiences'); await page.getByRole('link', { name: /بيوت رجال ألمع/ }).click(); await expect(page.getByText('أوضح سبب رفع السعر')).toBeVisible();
  await expect(page.getByLabel('السعر بالريال')).toHaveValue('650');
  await page.goto('./#/ar/experiences/stone-houses'); await expect(page.getByText('600 ر.س').first()).toBeVisible();
});

test('days off, reminder and renewal', async ({ page }) => {
  await enter(page, /فارس/); await page.goto('./#/ar/work'); await expect(page.getByText('الأيام الباقية على انتهاء الرخصة')).toBeVisible(); await expect(page.getByText('45', { exact: true })).toBeVisible(); await expect(page.getByText('قدّم طلب التجديد قبل انتهائها')).toBeVisible();
  await page.getByRole('button', { name: 'اقبل الدعوة' }).click(); await expect(page.getByRole('button', { name: 'أنهِ الارتباط' })).toBeVisible();
  await page.goto('./#/ar/work/calendar'); const d = await page.getByLabel('من', { exact: true }).getAttribute('min');
  await page.getByLabel('من', { exact: true }).fill(d!); await page.getByRole('button', { name: 'أضف الإجازة' }).click(); await expect(page.getByText('أُضيفت الإجازة')).toBeVisible();
  await expect(page.locator('p', { hasText: /^إجازة$/ })).toBeVisible(); await leave(page);
  await page.goto('./#/ar/guides/majed'); await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible();
  await enter(page, /مسؤول الامتثال/); await page.goto('./#/ar/admin'); await page.getByRole('link', { name: /تاريخ الانتهاء الجديد/ }).click();
  await page.getByLabel('اعتماد').check(); await page.getByLabel('مرجع التحقق').fill('تجربة'); await page.getByRole('button', { name: 'سجّل القرار' }).click(); await expect(page).toHaveURL(/admin$/);
  await page.goto('./#/ar/guides/majed'); await expect(page.getByRole('heading', { name: 'ماجد' })).toBeVisible();
});

test('company owner invites staff; the code works and view-only staff cannot edit', async ({ page }) => {
  await enter(page, /مالك شركة الحجر/); await page.goto('./#/ar/work/team'); await page.getByRole('button', { name: 'أنشئ الرمز' }).click();
  const code = (await page.locator('bdi.select-all').first().textContent())!; expect(code).toMatch(/^[0-9A-F]{10}$/);
  await page.getByRole('listitem').filter({ hasText: 'سالم' }).getByRole('button', { name: 'أنهِ الارتباط' }).click(); await expect(page.getByText('المرشد مكلّف بتجربة')).toBeVisible(); await shot(page, 'm1-team'); await leave(page);
  await page.goto('./#/ar/login'); await page.getByLabel('الاسم').fill('موظف جديد'); await page.getByRole('button', { name: 'أنشئ الحساب' }).click();
  await page.getByLabel('رمز الدعوة').fill(code); await page.getByRole('button', { name: 'انضم' }).click();
  await expect(page.getByText('عضويتك للاطلاع فقط')).toBeVisible(); await page.goto('./#/ar/work/experiences'); await expect(page.getByText('سوق خميس مشيط')).toBeVisible(); await expect(page.getByRole('link', { name: 'أنشئ تجربة' })).toHaveCount(0);
  await page.goto('./#/ar/work/experiences/new'); await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible();
});

test('T24 offices fit phone, tablet and desktop in both languages', async ({ page }) => {
  test.setTimeout(150_000); await enter(page, /مالك شركة الحجر/);
  for (const [width, height] of [[320, 640], [375, 700], [768, 1000], [1440, 900]]) { await page.setViewportSize({ width, height });
    for (const l of ['ar', 'en']) for (const p of ['', '/calendar', '/experiences', '/experiences/new', '/profile', '/team']) {
      await page.goto(`./#/${l}/work${p}`); await page.locator('h1').first().waitFor(); await page.waitForTimeout(200);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${l}${p} at ${width}`).toBeLessThanOrEqual(0);
      if (width === 1440 && l === 'ar' && (p === '/calendar')) await shot(page, 'm1-desktop-calendar'); if (width === 375 && l === 'en' && p === '/experiences/new') await shot(page, 'm1-en-editor');
    } }
});
