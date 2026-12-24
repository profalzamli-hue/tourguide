import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { mag } from '../src/guide-text';
import photos from '../src/photos.json' with { type: 'json' };

test('the magazine opens in both languages, its contents jump, and its links lead somewhere', async ({ page }) => {
  test.setTimeout(180_000);
  for (const l of ['ar', 'en'] as const) for (const w of [390, 1440]) {
    await page.setViewportSize({ width: w, height: 900 }); await page.goto(`./#/${l}/guide`); await expect(page.getByRole('heading', { level: 1, name: mag[l].name })).toBeVisible(); await expect(page.locator('.mag-piece')).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.getByRole('link', { name: mag[l].chapters[4].title }).first().click(); await expect(page.locator('#mag-day h2')).toBeInViewport(); await expect(page).toHaveURL(new RegExp(`#/${l}/guide$`));
    if (w === 390) { await page.setViewportSize({ width: w, height: 5000 }); await page.waitForTimeout(300); expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html.slice(0, 160))}`)).toEqual([]); }
    expect(existsSync(`public/guide/asir-${l}.pdf`)).toBe(true);
  }
  for (const to of new Set(mag.ar.chapters.map((c) => c.go[1]))) { await page.goto(`./#/ar/${to}`); await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); await expect(page.getByText('هذه الصفحة غير موجودة')).toHaveCount(0); }
});
test('every photograph in the site has a name, a page and a licence', () => {
  const files = readdirSync('public/photos').filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort();
  expect(Object.keys(photos).sort()).toEqual(files);
  const made = Object.entries(photos).filter(([, p]) => !p.page).map(([n]) => n); expect(made.sort()).toEqual(['coffee', 'houses', 'path', 'sunrise']); // the owner’s own illustrations, labelled as such
  for (const [n, p] of Object.entries(photos)) if (!made.includes(n)) for (const k of ['author', 'page', 'licence', 'licence_url', 'ar', 'en'] as const) expect(p[k], `${n} ${k}`).toBeTruthy();
  expect(readFileSync('src/guide-text.ts', 'utf8')).not.toMatch(/—/);
});
