import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }) : null);
const enter = async (page: Page, who: RegExp) => { await page.goto('./#/ar/login'); await page.getByRole('button', { name: who }).click(); await expect(page).toHaveURL(/#\/ar\/account/); };
const leave = async (page: Page) => { await page.goto('./#/ar/account'); await page.getByRole('button', { name: 'خروج' }).click(); await expect(page).toHaveURL(/#\/ar$/); };
const problems: string[] = [];
test.beforeEach(({ page }) => { problems.length = 0; page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); }); page.on('pageerror', (e) => { if (e.name !== 'ErrnoError') problems.push(e.message); }); });
test.afterEach(() => expect(problems).toEqual([]));
// A tall window, so the floating bar covers nothing while targets are measured.
const clean = async (page: Page) => { const size = page.viewportSize()!; await page.setViewportSize({ width: size.width, height: 3200 }); expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${page.url()} ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize(size); };

test('a trip from booking to finish: date moved, messages, start with the code, finish, notices on both sides', async ({ page }) => {
  await enter(page, /James/); await page.goto('./#/ar/trips'); await page.getByRole('link', { name: /صباح في أبها القديمة/ }).click();
  const code = (await page.locator('section', { has: page.getByRole('heading', { name: 'رمز بدء الرحلة' }) }).locator('p').first().textContent())!; expect(code).toMatch(/^\d{6}$/); const trip = page.url();
  await page.getByText('غيّر الموعد', { exact: true }).click(); await page.getByLabel('الموعد الجديد').selectOption({ index: 1 }); const to = await page.getByLabel('الموعد الجديد').locator('option:checked').textContent(); await shot(page, 't-trip');
  await page.getByRole('button', { name: 'انقل الحجز' }).click(); await expect(page.getByText('غُيّر الموعد')).toBeVisible(); await expect(page.locator('dl')).toContainText(to!);
  await page.getByLabel('رسالتك').fill('السلام عليكم، نحن شخصان.'); await page.getByRole('button', { name: 'أرسل الرسالة' }).click(); await expect(page.getByRole('listitem').filter({ hasText: 'نحن شخصان' })).toBeVisible(); await expect(page.getByLabel('رسالتك')).toHaveValue(''); await clean(page);
  await page.getByText('للتجربة: حاكِ يوم الرحلة').click(); await page.getByRole('button', { name: 'قرّب الموعد' }).click(); await expect(page.getByText('غيّر الموعد', { exact: true })).toHaveCount(0); await leave(page);

  await enter(page, /سالم/); await page.getByRole('link', { name: /الإشعارات/ }).click(); await expect(page.getByText('غيّر السائح موعد حجزه')).toBeVisible(); await clean(page); await shot(page, 't-notices');
  await page.getByRole('link', { name: /وصلتك رسالة/ }).click(); await expect(page.getByText('نحن شخصان')).toBeVisible(); await expect(page.locator('body')).not.toContainText(code);
  await page.getByLabel('رسالتك').fill('أهلًا بكم، نلتقي عند البيت الطيني.'); await page.getByRole('button', { name: 'أرسل الرسالة' }).click(); await expect(page.getByText('نلتقي عند البيت الطيني')).toBeVisible();
  await page.getByLabel('رمز السائح').fill(code === '111111' ? '222222' : '111111'); await page.getByRole('button', { name: 'ابدأ الرحلة' }).click(); await expect(page.getByText('الرمز غير صحيح')).toBeVisible();
  await page.getByLabel('رمز السائح').fill([...code].map((d) => '٠١٢٣٤٥٦٧٨٩'[+d]).join('')); await clean(page); await shot(page, 't-office'); await page.getByRole('button', { name: 'ابدأ الرحلة' }).click();
  await page.getByRole('button', { name: 'أنهِ الرحلة' }).click(); await expect(page.getByText('مكتملة')).toBeVisible(); await expect(page.getByRole('link', { name: 'الإشعارات', exact: true })).toBeVisible(); await leave(page);

  await enter(page, /James/); await page.getByRole('link', { name: /الإشعارات/ }).click(); await expect(page.getByText('انتهت رحلتك')).toBeVisible(); await expect(page.getByText('وصلتك رسالة')).toBeVisible();
  await page.goto(trip); await expect(page.getByText('بدأت الرحلة برمز السائح')).toBeVisible(); await expect(page.getByText('نلتقي عند البيت الطيني')).toBeVisible(); await expect(page.getByText('رمز بدء الرحلة')).toHaveCount(0);
  await page.goto('./#/en/notices'); await expect(page.getByText('Your trip has finished')).toBeVisible(); await clean(page);
});
