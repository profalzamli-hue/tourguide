import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Browser, type Page } from '@playwright/test';

const shot = (page: Page, name: string) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null);
/** A separate context keeps nothing in common with the others: a different person on a different device. */
const device = async (browser: Browser) => (await browser.newContext()).newPage();
const mark = Date.now().toString(36);
/** The forms are folded away on the login page; the first thing there is one tap. */
const unfold = async (page: Page) => { await page.getByText('لدي حساب').waitFor(); await page.waitForTimeout(500); await page.locator('main details').evaluateAll((ds) => ds.forEach((d) => { (d as HTMLDetailsElement).open = true; })); };
const fill = async (page: Page, name: string, username: string, password = 'mountain-fog-22') => {
  const f = page.locator('form', { has: page.locator('#new_username') });
  await f.locator('#name').fill(name); await f.locator('#new_username').fill(username); await f.locator('#new_password').fill(password); await f.getByRole('button').click();
};
const join = async (page: Page, name: string, username: string) => { await page.goto('./#/ar/login'); await unfold(page); await fill(page, name, username); await expect(page).toHaveURL(/#\/ar\/account/); await expect(page.getByRole('heading', { name })).toBeVisible(); };
const role = async (page: Page, who: RegExp, code = 'local-code') => { await page.goto('./#/ar/login'); await unfold(page); const o = await page.locator('#account option').filter({ hasText: who }).getAttribute('value'); await page.locator('#account').selectOption(o!); await page.locator('#code').fill(code); await page.getByRole('button', { name: 'ادخل بهذا الدور' }).click(); };
const free = async (page: Page, i: number) => Number(/المتاح: (\d+)/.exec((await page.locator('.slot').nth(i).textContent())!)![1]);

test('two people on two devices want more seats than remain: one gets them, and the guide sees it on a third', async ({ browser }) => {
  const [a, b, g] = await Promise.all([device(browser), device(browser), device(browser)]);
  await join(a, 'زائر أول', `a-${mark}`); await join(b, 'زائرة ثانية', `b-${mark}`);
  for (const p of [a, b]) { await p.goto('./#/ar/experiences/old-abha-morning'); await p.locator('.slot').first().waitFor(); }
  const seats = await free(a, 0); expect(await free(b, 0)).toBe(seats);
  for (const p of [a, b]) { for (let i = 0; i < Math.floor(seats / 2); i++) await p.getByRole('button', { name: 'شخص إضافي' }).click(); await p.locator('.slot').first().click(); }
  await Promise.all([a, b].map((p) => p.getByRole('button', { name: 'احجز المقاعد' }).click()));
  await expect.poll(async () => (await Promise.all([a, b].map((p) => p.getByRole('heading', { name: 'إتمام الحجز' }).count()))).reduce((x, y) => x + y)).toBe(1);
  const won = (await a.getByRole('heading', { name: 'إتمام الحجز' }).count()) ? a : b, lost = won === a ? b : a;
  await expect(lost.getByRole('alert')).toBeVisible(); await shot(lost, 's-lost');
  await expect(won.getByRole('timer')).toHaveText(/^(10:00|9:5\d)$/); await won.getByRole('checkbox').check(); await won.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await expect(won.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible();
  const url = won.url(); await lost.goto(url); await expect(lost.getByText('هذه الصفحة غير موجودة')).toBeVisible();
  await role(g, /سالم/); await expect(g).toHaveURL(/account/); await g.goto('./#/ar/work/bookings'); await expect(g.getByText(won === a ? 'زائر أول' : 'زائرة ثانية')).toBeVisible(); await shot(g, 's-guide');
  // The two sides talk and start the trip, each on their own device.
  await won.goto(url); const code = (await won.locator('section', { has: won.getByRole('heading', { name: 'رمز بدء الرحلة' }) }).locator('p').first().textContent())!;
  await won.getByText('للتجربة: حاكِ يوم الرحلة').click(); await won.getByRole('button', { name: 'قرّب الموعد' }).click(); await won.getByLabel('رسالتك').fill('وصلنا'); await won.getByRole('button', { name: 'أرسل الرسالة' }).click(); await expect(won.getByLabel('رسالتك')).toHaveValue('');
  await g.goto('./#/ar/notices'); await g.getByRole('link', { name: /وصلتك رسالة/ }).first().click(); await expect(g.getByText('وصلنا')).toBeVisible(); await g.getByLabel('رمز السائح').fill(code); await g.getByRole('button', { name: 'ابدأ الرحلة' }).click(); await expect(g.getByRole('button', { name: 'أنهِ الرحلة' })).toBeVisible();
  await won.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await expect(won.getByText('رحلتك جارية الآن')).toBeVisible();
});

test('the same account opens on another device, wrong passwords and codes are refused, and leaving ends the session', async ({ browser }) => {
  const a = await device(browser), b = await device(browser), name = `c-${mark}`;
  await join(a, 'مسافر', name); await b.goto('./#/ar/login'); await shot(b, 's-login'); await unfold(b);
  await b.locator('#username').fill(name); await b.locator('#password').fill('not-this-one'); await b.getByRole('button', { name: 'ادخل', exact: true }).click(); await expect(b.getByText('اسم المستخدم أو كلمة المرور غير صحيحة')).toBeVisible(); await expect(b.locator('#password')).toHaveValue('');
  await b.locator('#username').fill(name); await b.locator('#password').fill('mountain-fog-22'); await b.getByRole('button', { name: 'ادخل', exact: true }).click(); await expect(b.getByRole('heading', { name: 'مسافر' })).toBeVisible();
  await b.reload(); await expect(b.getByRole('heading', { name: 'مسافر' })).toBeVisible();
  await b.getByRole('button', { name: 'خروج' }).click(); await expect(b).toHaveURL(/#\/ar$/); await b.goto('./#/ar/trips'); await expect(b.getByRole('heading', { name: 'الدخول' })).toBeVisible(); await unfold(b);
  await fill(b, 'آخر', name); await expect(b.getByText('اسم المستخدم محجوز')).toBeVisible(); await fill(b, 'آخر', 'x y', 'short'); await expect(b.getByText('اكتب 10 أحرف على الأقل')).toBeVisible();
  await role(b, /الامتثال/, 'guess'); await expect(b.getByText('رمز التجربة غير صحيح')).toBeVisible();
});

test('a person can delete their account', async ({ page }) => {
  const name = `d-${mark}`; await join(page, 'عابر', name);
  await page.getByRole('button', { name: 'احذف حسابي' }).click(); await page.getByRole('button', { name: 'نعم، احذف حسابي' }).click(); await expect(page).toHaveURL(/#\/ar$/);
  await page.goto('./#/ar/login'); await unfold(page); await page.locator('#username').fill(name); await page.locator('#password').fill('mountain-fog-22'); await page.getByRole('button', { name: 'ادخل', exact: true }).click(); await expect(page.getByText('اسم المستخدم أو كلمة المرور غير صحيحة')).toBeVisible();
});

test('a lost connection is announced and heals by itself', async ({ page }) => {
  await page.goto('./#/ar/search'); await expect(page.getByText('عدد النتائج')).toBeVisible();
  await page.route('**/rest/v1/**', (r) => r.abort()); await page.goto('./#/ar/search?dest=abha'); await expect(page.getByText('لا اتصال بالخادم')).toBeVisible();
  await page.unroute('**/rest/v1/**'); await expect(page.getByText('لا اتصال بالخادم')).toHaveCount(0); await expect(page.getByText('عدد النتائج')).toBeVisible();
});

test('login and safety pages pass the automated accessibility checks, and claim nothing about the browser copy', async ({ page }) => {
  for (const p of ['ar/login', 'en/login', 'ar/trust', 'en/trust']) {
    await page.goto(`./#/${p}`); await page.locator('h1').waitFor(); await page.waitForTimeout(400); await page.locator('main details').evaluateAll((ds) => ds.forEach((d) => { (d as HTMLDetailsElement).open = true; })); await page.evaluate(() => scrollTo(0, 0));
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${p} ${v.id}`)).toEqual([]);
    expect(await page.locator('body').textContent()).not.toMatch(/داخل متصفحك|inside your browser|this browser only|هذا المتصفح وحده/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('a guest goes on with one tap, and comes back to what was being booked', async ({ page }) => {
  await page.goto('./#/ar/experiences/old-abha-morning'); await page.locator('.slot').nth(1).click(); await page.getByRole('button', { name: 'عندي حساب' }).click(); await page.getByRole('button', { name: 'ابدأ الآن' }).click();
  await expect(page).toHaveURL(/old-abha-morning/); await page.getByRole('button', { name: 'احجز المقاعد' }).click(); await page.getByText('أوافق').first().waitFor(); await page.locator('form,main').getByRole('checkbox').last().check(); await page.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await expect(page.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible(); await page.reload(); await expect(page.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible();
});
test('any role opens with one tap in a copy of the visitor’s own, and nothing done there reaches the site', async ({ page, browser }) => {
  test.setTimeout(120_000); await page.goto('./#/ar/login'); await expect(page.getByLabel('رمز التجربة')).toBeHidden(); await page.waitForTimeout(3500); await shot(page, 's-try');
  await page.getByRole('button', { name: /يدير تجاربه وتقويمه/ }).click(); const bar = page.getByRole('note'); await expect(bar).toContainText('نسختك الخاصة: مرشد', { timeout: 60_000 }); await expect(page).toHaveURL(/work/); await expect(page.getByRole('heading', { level: 1, name: 'سالم' })).toBeVisible(); await shot(page, 's-try-guide');
  await bar.getByRole('link', { name: 'بدّل الدور' }).click(); await page.getByRole('button', { name: /يراجع الرخص/ }).click(); await expect(bar).toContainText('مسؤول الامتثال'); await page.goto('./#/ar/admin'); await page.getByRole('link', { name: /سالم/ }).first().click();
  const url = page.url(); await page.getByRole('button', { name: /علّق/ }).first().waitFor(); await page.getByLabel('سبب الإجراء').fill('تجربة في نسختي'); await page.getByRole('button', { name: 'علّق الرخصة' }).click(); await expect(page.getByRole('button', { name: 'علّق الرخصة' })).toHaveCount(0); await page.goto('./#/ar/guides/salem'); await expect(page.getByText('هذه الصفحة غير موجودة')).toBeVisible(); expect(url).toContain('providers');
  const other = await device(browser); await other.goto('./#/ar/guides/salem'); await expect(other.getByRole('heading', { level: 1 })).toContainText('سالم');
  await bar.getByRole('button', { name: 'عد إلى الموقع' }).click(); await expect(page.getByRole('note')).toHaveCount(0); await page.goto('./#/ar/guides/salem'); await expect(page.getByRole('heading', { level: 1 })).toContainText('سالم');
});

test('a guest books in one step, and the recovery code opens the trip on another phone', async ({ browser }) => {
  const a = await device(browser), b = await device(browser); await a.goto('./#/ar/experiences/old-abha-morning'); await a.locator('.slot').nth(4).click(); await a.getByRole('button', { name: 'احجز كضيف' }).click(); await expect(a.getByRole('heading', { name: 'إتمام الحجز' })).toBeVisible(); await a.getByRole('checkbox').check(); await a.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await expect(a.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible();
  const code = (await a.getByText(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/).textContent())!, url = a.url(); await shot(a, 's-guest-trip');
  await b.goto('./#/ar/login'); await unfold(b); await b.locator('#recovery').fill('ABCD'); await b.getByRole('button', { name: 'استرجع رحلاتي' }).click(); await expect(b.getByText('الرمز 16 حرفًا ورقمًا')).toBeVisible(); await b.locator('#recovery').fill(code.toLowerCase().replace(/-/g, ' ')); await b.getByRole('button', { name: 'استرجع رحلاتي' }).click(); await expect(b).toHaveURL(/account/); await b.goto(url); await expect(b.getByRole('heading', { name: 'رحلتك مؤكدة' })).toBeVisible();
  await a.route('**/rest/v1/**', (r) => r.abort()); await a.goto('./#/ar'); await a.goto(url); await expect(a.getByText('هذه بيانات رحلتك المحفوظة')).toBeVisible();
});

test('the board opens with its code from the logo, shows sums only, and needs the code again after a reload', async ({ page }) => {
  await page.goto('./#/ar/trust'); await page.getByRole('button', { name: 'سبر: إدارة المشروع' }).click(); await page.getByLabel('الرمز، أربعة أرقام').fill('4826'); await expect(page).toHaveURL(/#\/ar\/board/); await expect(page.getByRole('heading', { level: 1, name: 'لوحة المؤشرات' })).toBeVisible(); await expect(page.getByText('مجاميع فقط: لا أسماء ولا حجوزات')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'ما يحتاج تدخلًا الآن' })).toHaveCount(0); await expect(page.getByRole('heading', { name: 'الآن', exact: true })).toBeVisible(); await shot(page, 's-board'); await page.reload(); await expect(page.getByRole('dialog')).toBeVisible();
});
