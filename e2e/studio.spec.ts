import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
const shot = (page: Page, name: string, fullPage = true) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage }) : null);
const clean = async (page: Page) => { const size = page.viewportSize()!; await page.setViewportSize({ width: size.width, height: 3600 }); await page.waitForTimeout(900); expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${page.url()} ${v.id} ${v.nodes.map((n) => n.html.slice(0, 160))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); await page.setViewportSize(size); };

test('the studio: a wall, a show, and a card to keep', async ({ page }) => {
  await page.goto('./#/en/studio'); await expect(page.locator('li button img')).toHaveCount(11); await clean(page); await shot(page, 's-en');
  await page.goto('./#/ar'); await page.getByRole('main').getByRole('link', { name: /استديو عسير/ }).click(); await expect(page.getByRole('heading', { level: 1, name: 'استديو عسير' })).toBeVisible(); await clean(page); await shot(page, 's-ar');
  await page.getByRole('button', { name: 'القرى', exact: true }).click(); await expect(page.locator('li button img')).toHaveCount(3);
  await page.getByRole('button', { name: 'شغّل العرض' }).click(); const show = page.getByRole('dialog'); await expect(show.getByRole('img')).toHaveAttribute('src', 'photos/village.webp'); await expect(show.getByRole('img')).toHaveAttribute('src', 'photos/namas.webp', { timeout: 8000 });
  await show.getByRole('button', { name: 'أوقف العرض' }).click(); await page.keyboard.press('ArrowLeft'); await expect(show.getByRole('img')).toHaveAttribute('src', 'photos/dhahran.webp'); await expect(show.getByRole('link', { name: 'Richard Mortel' })).toBeVisible(); await clean(page); await shot(page, 's-show', false);
  await page.keyboard.press('Escape'); await expect(show).toBeHidden(); await page.getByRole('button', { name: /ظهران الجنوب/ }).click(); await show.getByRole('button', { name: 'اصنع منها بطاقة' }).click();
  await expect(page.getByRole('img', { name: /معاينة البطاقة.*ظهران الجنوب/ })).toBeInViewport();
  const picture = () => page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL('image/jpeg', 0.5)); await page.waitForTimeout(600); const before = await picture();
  await page.getByLabel('العبارة').fill('هنا جلس جدي يحكي لنا عن الضباب'); await expect.poll(picture).not.toBe(before);
  await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined })); const wait = page.waitForEvent('download'); await page.getByRole('button', { name: 'احفظ البطاقة' }).click(); const file = await wait; expect(file.suggestedFilename()).toBe('asir-card.jpg'); if (process.env.SHOTS) await file.saveAs(`${process.env.SHOTS}/s-card.jpg`); await expect(page.getByText('البطاقة جاهزة')).toBeVisible();
  const sent: string[] = []; page.on('request', (r) => { if (r.method() !== 'GET') sent.push(r.url()); });
  await page.locator('input[type=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('no') }); await expect(page.getByRole('alert')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles('public/icon-512.png'); await expect(page.getByRole('img', { name: /صورة من جهازك/ })).toBeVisible(); await expect(page.getByRole('alert')).toBeHidden(); expect(sent).toEqual([]);
});
