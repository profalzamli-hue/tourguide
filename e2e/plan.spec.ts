import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixture } from './plan.fixture';
const clean = async (page: Page) => { expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html.slice(0, 180))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); };
const dir = mkdtempSync(join(tmpdir(), 'plan-'));
test.beforeAll(() => { writeFileSync(join(dir, 'p.json'), JSON.stringify(fixture)); execFileSync('node', ['scripts/seal-plan.mjs', join(dir, 'p.json'), join(dir, 's.json')], { env: { ...process.env, PLAN_KEY: '4321', PLAN_TEST: '1' } }); });
test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' } as never);

const open = async (page: Page) => {
  await page.route('**/plan.sealed.json', (r) => r.fulfill({ contentType: 'application/json', body: readFileSync(join(dir, 's.json'), 'utf8') }));
  await page.goto('./#/ar/plan'); await page.getByLabel('الرمز، أربعة أرقام').fill('4321'); await expect(page.getByRole('heading', { level: 1, name: 'سؤال للاختبار' })).toBeVisible({ timeout: 20_000 });
};

test('the logo asks for a code, a wrong one opens nothing, and the right one opens the study', async ({ page }) => {
  await page.route('**/plan.sealed.json', (r) => r.fulfill({ contentType: 'application/json', body: readFileSync(join(dir, 's.json'), 'utf8') }));
  await page.goto('./#/ar/trust'); await page.getByRole('button', { name: 'سبر: إدارة المشروع' }).click(); const gate = page.getByRole('dialog'); await expect(gate).toBeVisible(); await clean(page); if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/p-gate.png` });
  await page.getByLabel('الرمز، أربعة أرقام').fill('1111'); await expect(gate.getByText('الرمز غير صحيح')).toBeVisible({ timeout: 20_000 }); await expect(page).toHaveURL(/trust/);
  await page.getByLabel('الرمز، أربعة أرقام').fill('٤٣٢١'); await expect(page.getByRole('heading', { level: 1, name: 'سؤال للاختبار' })).toBeVisible({ timeout: 20_000 }); await clean(page);
  await page.getByRole('button', { name: 'أقفل الصفحة' }).click(); await expect(page.getByText('جواب تجريبي')).toHaveCount(0); await page.reload(); await expect(gate).toBeVisible();
});

test('the model follows its assumptions, keeps edits on this device, and goes back to the study', async ({ page }) => {
  await open(page); const verdict = page.locator('.st-verdict'), row = (n: string) => page.getByRole('table', { name: 'مقارنة السيناريوهات' }).getByRole('row', { name: new RegExp(`^${n}`) });
  await expect(verdict).toContainText('التعادل عند 100 حجزًا، وهو ضمن السعة'); await expect(verdict).toContainText('200 ر.س'); await expect(verdict).toContainText('10,000 ر.س');
  await expect(row('قيمة الحجوزات المنفّذة').getByRole('cell').nth(1)).toHaveText('60,000'); await expect(row('إيراد العمولة').getByRole('cell').nth(1)).toHaveText('15,000');
  await page.getByLabel('افتراض mkt', { exact: true }).fill('١٤٧'); await expect(verdict).toContainText('التعادل عند 200 حجزًا، وهو فوق السعة');
  await page.getByLabel('افتراض mkt', { exact: true }).fill('247'); await expect(verdict).toContainText('كل حجز يخسر'); await expect(row('حجوزات التعادل').getByRole('cell').nth(1)).toHaveText('لا يوجد'); await clean(page);
  await page.getByRole('button', { name: 'متحفظ' }).click(); await expect(verdict).toContainText('كل حجز يخسر'); await page.getByRole('button', { name: 'قوي' }).click(); await expect(verdict).toContainText('ضمن السعة'); await expect(page.getByRole('button', { name: 'أعد أرقام الدراسة' })).toHaveCount(0);
  await page.reload(); await open(page); await expect(verdict).toContainText('كل حجز يخسر'); await page.getByRole('button', { name: 'أعد أرقام الدراسة' }).click(); await expect(verdict).toContainText('التعادل عند 100 حجزًا');
  await page.getByLabel(/جرّب عددًا آخر/).fill('100'); await expect(page.getByText(/عند 100 حجزًا يبلغ مجموع الهامش 20,000/)).toBeVisible();
});

test('the study fits every width and prints whole', async ({ page }) => {
  await open(page); await page.getByText('أوافق بشرط').click();
  for (const width of [360, 390, 768, 1024, 1440]) { await page.setViewportSize({ width, height: 900 }); await clean(page); }
  await page.emulateMedia({ media: 'print' }); await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
  for (const n of ['من العميل الأول؟', 'متى تغطي الرحلات تكاليفها؟', 'المصادر وما لم يُحسم']) await expect(page.getByRole('heading', { name: n })).toBeVisible();
  await expect(page.getByRole('table', { name: 'إشغال عسير' })).toBeVisible(); await expect(page.getByRole('navigation').filter({ visible: true })).toHaveCount(0); await expect(page.getByRole('radio', { name: 'أوافق بشرط' })).toBeChecked();
});
