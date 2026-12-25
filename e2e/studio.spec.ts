import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
const shot = (page: Page, name: string, fullPage = true) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage }) : null);
const clean = async (page: Page) => { const size = page.viewportSize()!; await page.setViewportSize({ width: size.width, height: 3600 }); await page.waitForTimeout(900); expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${page.url()} ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize(size); };

test('the studio: curtains with stories, a show, and a card to keep', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); const at = page.locator('.curtain[data-open]');
  await page.goto('./#/en/studio'); await expect(page.locator('.curtain')).toHaveCount(4); await expect(page.locator('.curtain[data-open]')).toHaveCount(1); await clean(page); await shot(page, 's-en');
  await page.goto('./#/ar/aseer'); await page.getByRole('main').getByRole('link', { name: /استديو عسير/ }).click(); await expect(page.getByRole('heading', { level: 1, name: 'استديو عسير' })).toBeVisible(); await clean(page); await shot(page, 's-ar');
  await page.getByRole('button', { name: 'القرى', exact: true }).click(); await expect(page.locator('.curtain')).toHaveCount(4); const first = await at.getByRole('heading').textContent(); await page.locator('.curtain').nth(2).locator('> button').click(); await expect(page.locator('.curtain').nth(2)).toHaveAttribute('data-open', 'true'); await expect(at.getByRole('heading')).not.toHaveText(first!);
  await expect(at.getByRole('link', { name: 'تجارب من هذا النوع' })).toHaveAttribute('href', /search\?category=/); await page.locator('.curtain').nth(2).locator('> button').focus(); await page.keyboard.press('ArrowDown'); await expect(page.locator('.curtain').nth(3)).toHaveAttribute('data-open', 'true');
  await page.getByRole('button', { name: 'ملء الشاشة', exact: true }).click(); const show = page.getByRole('dialog'), src = () => show.getByRole('img').getAttribute('src'), one = await src(); await expect.poll(src, { timeout: 8000 }).not.toBe(one);
  await show.getByRole('button', { name: 'أوقف العرض' }).click(); const two = await src(); await page.keyboard.press('ArrowRight'); await expect.poll(src).not.toBe(two); await page.keyboard.press('ArrowLeft'); await expect.poll(src).toBe(two); await clean(page); await shot(page, 's-show', false);
  await show.getByRole('button', { name: 'اصنع منها بطاقة' }).click();
  await expect(page.getByRole('img', { name: /معاينة البطاقة/ })).toBeInViewport();
  const picture = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL('image/jpeg', 0.5)); await page.waitForTimeout(600); const before = await picture();
  await page.getByLabel('العبارة').fill('هنا جلس جدي يحكي لنا عن الضباب'); await expect.poll(picture).not.toBe(before);
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined })); const wait = page.waitForEvent('download'); await page.getByRole('button', { name: 'احفظ البطاقة' }).click(); const file = await wait; expect(file.suggestedFilename()).toBe('asir-card.jpg'); if (process.env.SHOTS) await file.saveAs(`${process.env.SHOTS}/s-card.jpg`); await expect(page.getByText('البطاقة جاهزة')).toBeVisible();
  const sent: string[] = []; page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.url()); });
  await page.locator('input[type=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('no') }); await expect(page.getByRole('alert')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles('public/icon-512.png'); await expect(page.getByRole('img', { name: /صورة من جهازك/ })).toBeVisible(); await expect(page.getByRole('alert')).toBeHidden(); expect(sent).toEqual([]);
});
test('on a wide screen the pointer opens a curtain once it rests, and a passing pointer does not', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('./#/ar/studio'); const c = page.locator('.curtain'); await expect(c).toHaveCount(4); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await c.nth(2).hover(); await page.waitForTimeout(60); await page.mouse.move(5, 5); await page.waitForTimeout(400); await expect(c.nth(0)).toHaveAttribute('data-open', 'true'); await c.nth(2).hover(); await expect(c.nth(2)).toHaveAttribute('data-open', 'true'); await page.waitForTimeout(3000); await expect(c.nth(2)).toHaveAttribute('data-open', 'true');
});
