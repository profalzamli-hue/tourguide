// The second study, with an invented text. The real one is never in the code.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const px = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const inp = (k: string, v: number[], max = 100000) => ({ k, g: 'أ', label: `افتراض ${k}`, unit: 'ر.س', min: 0, max, step: 1, tag: 'est', why: 'سبب', v });
const checks = (a: boolean) => ['المرجعية؟', 'الطلب؟', 'القناة؟'].map((q) => [q, a, 'جواب']);
const fixture = { v: 'blocks', updated: '2026-01-01', logo: px, title: 'سؤال الدراسة الثانية', name: 'اسم تجريبي', answer: 'جواب ثانٍ', lead: 'مدخل', reasons: [{ n: '1', title: 'سبب', text: 'نص[1].' }], must: [{ what: 'شرط', how: 'كيف', by: '2026-02-01' }], risk: { title: 'خطر', text: 'نص', do: 'علاج' }, options: [{ name: 'خيار', why: 'لأن', pick: true }], ask: ['قرار'],
  sections: [
    { id: 'one', name: 'أول', title: 'القسم الأول', lead: 'مدخل', blocks: [
      { t: 'p', text: 'نص **مهم**.' }, { t: 'pull', text: 'عبارة' }, { t: 'h', text: 'عنوان فرعي' }, { t: 'note', text: 'تنبيه', warm: true }, { t: 'list', items: ['بند'] }, { t: 'cards', items: [{ k: '1', title: 'بطاقة', text: 'نص' }] }, { t: 'table', label: 'جدول', head: ['أ', 'ب'], rows: [['س', { tag: 'src' }]] }, { t: 'ticks', id: 't', items: ['سؤال'] }, { t: 'stairs', items: [{ q: 'س', name: 'درجة', who: 'من', miss: 'ما' }] }, { t: 'cols', items: [{ title: 'عمود', list: ['بند'] }] }, { t: 'bill', title: 'فاتورة', rows: [['بند', 5]], total: 'المجموع', note: 'ملاحظة' }, { t: 'clauses', items: [{ name: 'بند أول', text: 'نص البند', why: 'سببه' }] },
      { t: 'cases', intro: 'جرّب', items: [{ from: 'مرسل', via: 'بريد', text: 'طلب سليم', truth: 'go', checks: checks(true), lesson: 'درس أول' }, { from: 'مرسل', via: 'بريد', text: 'طلب محتال', truth: 'stop', checks: checks(false), lesson: 'درس ثانٍ' }] },
      { t: 'score', criteria: [{ k: 'a', name: 'معيار أ', w: 5 }, { k: 'b', name: 'معيار ب', w: 1 }], items: [{ name: 'جهة أولى', s: { a: 5, b: 0 }, why: 'لأن' }, { name: 'جهة ثانية', s: { a: 0, b: 5 }, why: 'لأن' }], note: 'ملاحظة' },
      { t: 'gates', start: '2026-02-01', phases: [{ days: 14, name: 'مرحلة', goal: 'هدف', steps: [['ما', 'من', 'متى']], gate: 'بوابة' }], events: [{ name: 'موسم', from: '2026-02-05', to: '2026-02-08', note: 'أثره' }], note: 'ملاحظة' }, { t: 'sample', sd: 20, gain: 10, done: 100, note: 'ملاحظة' }] },
    { id: 'two', name: 'ثانٍ', title: 'القسم الثاني', lead: 'مدخل', blocks: [{ t: 'model', names: ['الشركة', 'الشريك'], scenarios: ['متحفظ', 'أساسي', 'قوي'].map((name) => ({ name, story: 'قصة' })), inputs: [inp('contracts', [1, 4, 8], 24), inp('price', [10000, 10000, 10000]), inp('collect', [100, 100, 100], 100), inp('deliver', [1000, 1000, 1000]), inp('coach', [1000, 1000, 1000]), inp('people', [10, 10, 10]), inp('seat', [0, 0, 0]), inp('sell', [0, 0, 0], 100), inp('dev', [14000, 14000, 14000]), inp('devfee', [0, 0, 0]), inp('fixed', [0, 0, 0]), inp('advice', [0, 0, 0]), inp('mine', [100, 100, 100], 100), inp('share', [10, 10, 10], 100), inp('base', [0, 0, 0], 1)], offers: [{ name: 'كما هو', patch: {}, note: 'ن' }, { name: 'بلا حصة', patch: { share: 0 }, note: 'ن' }], notes: ['ملاحظة'] }] }],
  open: ['سؤال مفتوح'], method: 'منهج', sources: [{ n: 1, title: 'مصدر', url: 'https://example.org', date: '2026', note: 'حد' }] };
const dir = mkdtempSync(join(tmpdir(), 'study-')), seal = (n: string, key: string, data: unknown) => { writeFileSync(join(dir, `${n}.json`), JSON.stringify(data)); execFileSync('node', ['scripts/seal-plan.mjs', join(dir, `${n}.json`), join(dir, `${n}.sealed`)], { env: { ...process.env, PLAN_KEY: key, PLAN_TEST: '1' } }); };
test.beforeAll(() => { seal('a', '4321', { title: 'غير هذه' }); seal('b', '8765', fixture); });
test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' } as never);
const clean = async (page: Page) => { await page.evaluate(() => scrollTo(0, 0)); expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()).violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html.slice(0, 180))}`)).toEqual([]); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true); };
const h1 = (page: Page) => page.getByRole('heading', { level: 1 }).filter({ hasText: /سؤال الدراسة الثانية|جواب ثانٍ/ });
const open = async (page: Page) => { for (const [f, n] of [['plan', 'a'], ['study-b', 'b']]) await page.route(`**/${f}.sealed.json`, (r) => r.fulfill({ contentType: 'application/json', body: readFileSync(join(dir, `${n}.sealed`), 'utf8') })); await page.goto('./#/ar/trust'); await page.getByRole('button', { name: 'سبر: إدارة المشروع' }).click(); await page.getByLabel('الرمز، أربعة أرقام').fill('٨٧٦٥'); await expect(h1(page)).toBeVisible({ timeout: 30_000 }); };

test('its own code opens the second study from the same gate, and closing it clears it', async ({ page }) => {
  await open(page); await expect(page).toHaveURL(/study/); await clean(page);
  await page.getByRole('button', { name: 'أقفل الصفحة' }).click(); await expect(page.getByText('جواب ثانٍ')).toHaveCount(0);
});
test('the trial counts both kinds of mistake', async ({ page }) => {
  await open(page); await page.getByRole('button', { name: 'أوقفه وأبلّغ' }).click(); await expect(page.getByText('درس أول').first()).toBeVisible(); await clean(page);
  await page.getByRole('button', { name: 'الحالة التالية' }).click(); await page.getByRole('button', { name: 'أنفّذ الطلب' }).click(); await expect(page.getByText('درس ثانٍ').first()).toBeVisible(); await page.getByRole('button', { name: 'أرني نتيجتي' }).click(); await expect(page.getByRole('button', { name: 'أعد التجربة' })).toBeVisible(); await clean(page);
});
test('the partnership model, the weights and the sample follow what is entered', async ({ page }) => {
  await open(page); const v = page.locator('.st-verdict');
  // 4 contracts × 10,000 − 4 × 2,000 − 14,000 − 10% = 14,000 for the firm; the partner has 4,000 + 4,000 of workshops
  await expect(v).toContainText('14,000'); await expect(v).toContainText('8,000'); await expect(v).toContainText('عقدين');
  await page.getByRole('button', { name: 'متحفظ' }).click(); await expect(v).toContainText('عجز'); await expect(v).toContainText('7,000'); await expect(v).toContainText('عقد واحد');
  await expect(page.getByRole('table', { name: 'مقارنة العروض' }).getByRole('row', { name: /بلا حصة/ })).toContainText('6,000'); await expect(page.getByText('63', { exact: true }).first()).toBeVisible();
});
test('it fits every width and prints whole', async ({ page }) => {
  await open(page); for (const width of [360, 390, 768, 1024, 1440]) { await page.setViewportSize({ width, height: 900 }); await clean(page); }
  await page.emulateMedia({ media: 'print' }); await page.evaluate(() => dispatchEvent(new Event('beforeprint'))); for (const n of ['القسم الأول', 'القسم الثاني']) await expect(page.getByRole('heading', { name: n })).toBeVisible(); await expect(page.getByText('نص البند')).toBeVisible();
});
test('on a phone every section is reached, by its tab and by scrolling, and the page never jumps back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 }); await open(page); const top = () => page.evaluate(() => Math.round(scrollY)), tab = (n: string) => page.getByRole('navigation', { name: 'أقسام الدراسة' }).getByRole('button', { name: n, exact: true });
  for (const [n, h] of [['ثانٍ', 'القسم الثاني'], ['المصادر', /المصادر/], ['أول', 'القسم الأول']] as const) {
    await tab(n).click(); await page.waitForTimeout(500); await expect(page.getByRole('heading', { level: 2, name: h }).first()).toBeInViewport(); await expect(tab(n)).toHaveAttribute('aria-current', 'true'); await expect(tab(n)).toBeInViewport();
  }
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = await top(); y < end - 400;) { await page.evaluate(() => scrollBy(0, 350)); await page.waitForTimeout(120); const now = await top(); expect(now).toBeGreaterThan(y + 200); y = now; }
});
