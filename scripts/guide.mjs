// Makes the pictures and the PDFs of the guest's magazine from the site itself. Usage: with npx vite preview --port 4300 running: npm run build; node scripts/guide.mjs shots; npm run build; node scripts/guide.mjs pdf; npm run build
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
const base = process.env.BASE ?? 'http://localhost:4300/', out = 'public/guide', what = process.argv[2] ?? 'all', live = 'https://profalzamli-hue.github.io/tourguide/';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome' });
if (what !== 'pdf') {
  const c = await b.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }), p = await c.newPage();
  const url = {}, at = async (l, path) => { await p.goto(`${base}#/${l}/${path}`); await p.waitForTimeout(1500); };
  const take = async (l, name) => { await p.waitForTimeout(700); await p.screenshot({ path: '/tmp/g.png' }); execFileSync('python3', ['-c', `from PIL import Image; Image.open('/tmp/g.png').convert('RGB').resize((585,1140), Image.LANCZOS).save('${out}/${l}-${name}.webp', quality=80, method=6)`]); };
  await at('ar', 'login'); await p.getByRole('button', { name: /نورة/ }).click({ timeout: 60000 }); await p.waitForURL(/account/);
  await at('ar', ''); await p.getByRole('button', { name: 'أضف إلى رحلتي' }).click(); await p.waitForTimeout(500);
  await at('ar', 'experiences/ridge-hike'); await p.getByRole('button', { name: 'شخص إضافي' }).click(); await p.locator('.slot').nth(1).click(); await p.getByRole('checkbox', { name: /مصوّر مرافق/ }).check(); await p.getByRole('button', { name: 'احجز المقاعد' }).click(); await p.waitForURL(/checkout/); url.checkout = p.url().split('#/ar/')[1];
  for (const l of ['ar', 'en']) { await at(l, url.checkout); await take(l, 'checkout'); }
  await at('ar', url.checkout); await p.getByRole('checkbox').check(); await p.getByRole('button', { name: 'ادفع تجريبيًا' }).click(); await p.getByRole('heading', { name: 'رحلتك مؤكدة' }).waitFor(); url.trip = p.url().split('#/ar/')[1];
  for (const l of ['ar', 'en']) {
    await at(l, url.trip); await p.getByText(l === 'ar' ? 'رمز بدء الرحلة' : 'Trip start code').first().evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 260)); await take(l, 'trip');
    await at(l, ''); await take(l, 'home'); await at(l, 'experiences/ridge-hike'); await take(l, 'trail');
    await at(l, 'day'); await p.locator('.day-line').evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 170)); await take(l, 'day');
    await at(l, 'studio'); await p.locator('canvas').evaluate((e) => scrollBy(0, e.getBoundingClientRect().top - 90)); await take(l, 'studio');
  }
  await c.close();
}
if (what !== 'shots') for (const l of ['ar', 'en']) {
  const c = await b.newContext({ serviceWorkers: 'block', deviceScaleFactor: 2, viewport: { width: 794, height: 1123 }, reducedMotion: 'reduce' }), p = await c.newPage();
  // Pictures go into the file as JPEG, which keeps it small enough to send.
  await p.route(/\/(photos|guide)\/.*\.webp$/, async (r) => { const q = r.request().url().split('/').pop(), dir = r.request().url().split('/tourguide/').pop().replace(/^https?:\/\/[^/]+\//, '').replace(/\/[^/]+$/, ''); execFileSync('python3', ['-c', `from PIL import Image; Image.open('public/${dir}/${q}').convert('RGB').save('/tmp/g.jpg', quality=78)`]); await r.fulfill({ contentType: 'image/jpeg', body: readFileSync('/tmp/g.jpg') }); });
  await p.goto(`${base}#/${l}/guide`); await p.locator('.mag-cover').waitFor({ timeout: 60000 });
  await p.emulateMedia({ media: 'print' });
  // In the file, the contents still jump inside it, and the other links open the published site.
  await p.evaluate(async (live) => { document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }); await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); await document.fonts.ready; document.querySelectorAll('.mag a').forEach((a) => { const h = a.getAttribute('href') ?? ''; if (h.startsWith('#/')) a.href = live + h; }); }, live);
  await p.waitForTimeout(800);
  const over = await p.evaluate(() => [...document.querySelectorAll('.mag > .mag-page, .mag-piece')].filter((e) => e.scrollHeight > e.clientHeight + 2).map((e) => `${e.id || e.className} ${e.scrollHeight - e.clientHeight}px`)); if (over.length) console.log(l, 'does not fit:', over);
  const raw = `/tmp/asir-${l}.pdf`; await p.pdf({ path: raw, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
  execFileSync('cp', [raw, `${out}/asir-${l}.pdf`]);
  console.log(l, (statSync(`${out}/asir-${l}.pdf`).size / 1e6).toFixed(1), 'MB'); await c.close();
}
await b.close(); rmSync('/tmp/g.png', { force: true });
