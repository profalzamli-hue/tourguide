import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixture } from './plan.fixture';
const clean = async (page: Page) => { expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html.slice(0, 180))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); };
const dir = mkdtempSync(join(tmpdir(), 'plan-'));
test.beforeAll(() => { writeFileSync(join(dir, 'p.json'), JSON.stringify(fixture)); execFileSync('node', ['scripts/seal-plan.mjs', join(dir, 'p.json'), join(dir, 's.json')], { env: { ...process.env, PLAN_CODE: '4321' } }); });
test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' } as never);

test('the logo asks for a code, a wrong one opens nothing, and the right one opens the plan', async ({ page }) => {
  await page.route('**/plan.sealed.json', (r) => r.fulfill({ contentType: 'application/json', body: readFileSync(join(dir, 's.json'), 'utf8') }));
  await page.goto('./#/ar/trust'); await page.getByRole('button', { name: 'سبر: إدارة المشروع' }).click(); const gate = page.getByRole('dialog'); await expect(gate).toBeVisible(); await clean(page); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/p-gate.png` });
  await page.getByLabel('الرمز، أربعة أرقام').fill('1111'); await expect(gate.getByText('الرمز غير صحيح')).toBeVisible({ timeout: 20_000 }); await expect(page).toHaveURL(/trust/);
  await page.getByLabel('الرمز، أربعة أرقام').fill('٤٣٢١'); await expect(page.getByRole('heading', { level: 1, name: 'خطة للاختبار' })).toBeVisible({ timeout: 20_000 }); await clean(page);
  await page.getByRole('button', { name: /^3 ?: مرحلة 3/ }).click(); await expect(page.getByRole('heading', { name: '3. مرحلة 3' })).toBeVisible(); await page.getByRole('button', { name: /^1 ?: مرحلة 1/ }).click(); await page.getByLabel('شرط أول').check(); await expect(page.getByText('1 من 2')).toBeVisible();
  await expect(page.getByText(/فائض الشهر|عجز الشهر/)).toContainText('عجز الشهر 18,087'); await page.getByLabel('مورد مفترض: الضريبة على السعر كله').check(); await expect(page.getByText(/عجز الشهر/)).toContainText('26,435');
  await page.getByRole('button', { name: '2: خطر ثانٍ' }).click(); await expect(page.getByText('استجابة ثانية')).toBeVisible();
  await page.reload(); await expect(gate).toBeVisible(); await expect(page.getByText('خطة للاختبار')).toHaveCount(0);
});
